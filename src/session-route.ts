/**
 * Per-session capability route derivation.
 *
 * Model Switch stores one deployment-wide route per capability (the flat
 * settings fields) plus, per provider, a saved provider group. Nothing is
 * written when a session changes provider: this module DERIVES the route a
 * capability should use for one session from (a) the session's own provider and
 * (b) the stored group table. Two sessions on different providers therefore
 * resolve independently, and no session's actions rewrite another session's
 * route.
 *
 * The session's provider is read from durable, official state in this order:
 * the `modelSelection` session projection (`pending` before `lastUsed`, so a
 * selection the user just made counts), then the latest logged request-context
 * route, then the latest `request/header` route. Every read is optional: a
 * session with no observable provider, an unregistered projection, or a
 * profile without the projection package all resolve to the deployment default,
 * which is exactly the pre-derivation behavior.
 *
 * All functions are pure except the readers, which never throw and never write.
 */

import type { Context } from '@deepseek-ai/cordis'
import type { Session } from '@deepseek-ai/dsh-session'
import type {} from '@deepseek-ai/dsh-session-projection'
import type { ModelSelection } from '@deepseek-ai/dsh-api-session-controller/types'
import { groupOfCanonical, type ProviderGroupConfig, type ProviderGroupExtras, type ProviderGroups } from './provider-group.js'
import { configGroupOf, type ConfigGroup, type SessionGroupState } from './config-group.js'
import { groupIdOfTwinRoute } from './twin-route.js'
import { routesOnlyGroupApplies } from './group-pick-policy.js'

/** Capabilities whose route can be derived per session. */
export type CapabilityId = 'compaction' | 'autoReview' | 'title' | 'subagent' | 'memory' | 'vision' | 'timelineReport'

/** A complete pinned route; either half missing means "follow the default". */
export interface CapabilityRoute {
  readonly provider: string
  readonly model: string
}

/**
 * Settings fields a route can be derived from. Structurally satisfied by
 * {@link ModelSwitchSettings}; declared separately so the resolver stays pure
 * and testable without a host runtime.
 */
export interface RouteBearingSettings {
  readonly subagentMode?: string
  readonly subagentProvider?: string
  readonly subagentModel?: string
  readonly subagentReasoningEffort?: string
  readonly autoReviewProvider?: string
  readonly autoReviewModel?: string
  readonly compactProvider?: string
  readonly compactModel?: string
  readonly titleProvider?: string
  readonly titleModel?: string
  readonly memoryProvider?: string
  readonly memoryModel?: string
  /** Distillation reasoning effort; blank keeps the memory plugin's auto resolution. */
  readonly memoryReasoningEffort?: string
  readonly visionProvider?: string
  readonly visionModel?: string
  /** Report route for the official Timeline plugin; unset keeps the conversation route. */
  readonly timelineReportProvider?: string
  readonly timelineReportModel?: string
  /** Report reasoning effort; blank keeps the pinned model's own default. */
  readonly timelineReportReasoningEffort?: string
  readonly providerGroups?: ProviderGroups
  /**
   * Additional groups per provider.
   * @deprecated Frozen with the per-provider multi-group feature; nothing reads it.
   */
  readonly providerGroupExtras?: ProviderGroupExtras
  /**
   * Session → pinned group; absent means the provider's default group.
   * @deprecated Frozen with the per-provider multi-group feature; nothing reads it.
   */
  readonly sessionGroupPins?: Readonly<Record<string, { readonly provider: string; readonly groupId: string }>>
  /** Global configuration groups; a group route or the session state selects one. */
  readonly configGroups?: readonly ConfigGroup[]
  /** Session → desired group; absent means the provider's default group. */
  readonly sessionGroupState?: Readonly<Record<string, SessionGroupState>>
}

/** Flat deployment-default fields per capability, in group-storage field names. */
const CAPABILITY_FIELDS: Readonly<Record<CapabilityId, { readonly provider: string; readonly model: string }>> = Object.freeze({
  compaction: { provider: 'compactProvider', model: 'compactModel' },
  autoReview: { provider: 'autoReviewProvider', model: 'autoReviewModel' },
  title: { provider: 'titleProvider', model: 'titleModel' },
  subagent: { provider: 'subagentProvider', model: 'subagentModel' },
  memory: { provider: 'memoryProvider', model: 'memoryModel' },
  timelineReport: { provider: 'timelineReportProvider', model: 'timelineReportModel' },
  vision: { provider: 'visionProvider', model: 'visionModel' },
})

/** A non-blank string; blank values behave exactly like an absent field. */
function present(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

/** Read one capability's pair from a flat route record; undefined unless both halves are present. */
function pairOf(source: object | undefined, fields: { readonly provider: string; readonly model: string }): CapabilityRoute | undefined {
  if (source === undefined) return undefined
  const record = source as Record<string, unknown>
  const provider = record[fields.provider]
  const model = record[fields.model]
  if (!present(provider) || !present(model)) return undefined
  return { provider, model }
}

/**
 * The deployment-wide route for one capability: the flat settings pair.
 * @param settings - live Model Switch settings; undefined means none are reachable.
 * @param capability - capability whose flat pair is read.
 * @returns The complete pair, or undefined when the capability stays at its official/derived default.
 */
export function deploymentRoute(settings: RouteBearingSettings | undefined, capability: CapabilityId): CapabilityRoute | undefined {
  return pairOf(settings, CAPABILITY_FIELDS[capability])
}

/** The distillation route plus the reasoning effort a distillation call carries. */
export interface MemoryRoute extends CapabilityRoute {
  readonly reasoningEffort?: string
}

/**
 * The distillation route one deployment should use.
 *
 * Distillation is a background pipeline with no session of its own, so a caller
 * without a session resolves through the deployment default provider (the
 * provider the profile starts sessions on). A caller that knows the session
 * passes both: the session's group then outranks that provider's default group,
 * which is what makes the dialog group switch move the distillation route. A
 * group without a memory pin falls back to the flat memory pair; an empty pair
 * leaves the memory plugin at its own default. The reasoning effort rides the
 * same layering: the group's effort, else the flat effort, else the memory
 * plugin's own auto resolution.
 * @param settings - live Model Switch settings.
 * @param provider - the session's provider (or the deployment default, without a session).
 * @param sessionId - the session whose stored group should win, when known.
 * @returns The complete route, or undefined when nothing is pinned.
 */
export function memoryRouteOf(settings: RouteBearingSettings | undefined, provider: string | undefined, sessionId?: string): MemoryRoute | undefined {
  const group = groupRoute(settings, provider, 'memory', sessionId)
  if (group !== undefined) {
    // The effort belongs to the group the route came from: a stored session group
    // outranks the provider default, exactly like the pair above.
    const effort = sessionGroupOf(settings, provider, sessionId)?.memoryReasoningEffort
    return present(effort) ? { ...group, reasoningEffort: effort } : group
  }
  const flat = deploymentRoute(settings, 'memory')
  if (flat === undefined) return undefined
  const flatEffort = settings?.memoryReasoningEffort
  return present(flatEffort) ? { ...flat, reasoningEffort: flatEffort } : flat
}

/**
 * The distillation route one explicit group asks for.
 *
 * A dialog switch names the group outright, which outranks any stored session
 * state: the pick has to move the route even when the state write has not
 * reached the Host yet, or the two seats disagree for as long as that write
 * takes. A group without a memory pin falls back to the provider's default
 * group (and then the flat pair), exactly like the session form.
 * @param settings - live Model Switch settings.
 * @param groupId - the group named by the switch; `''` asks for the default group.
 * @param provider - the provider that session runs, when one is observable.
 * @returns The complete route, or undefined when nothing is pinned.
 */
export function memoryRouteForGroup(
  settings: RouteBearingSettings | undefined,
  groupId: string,
  provider: string | undefined,
): MemoryRoute | undefined {
  const group = groupId === '' ? undefined : configGroupOf(settings?.configGroups, groupId)
  const pair = group === undefined ? undefined : pairOf(group.routes, CAPABILITY_FIELDS.memory)
  if (pair !== undefined) {
    const effort = group?.routes.memoryReasoningEffort
    return present(effort) ? { ...pair, reasoningEffort: effort } : pair
  }
  return memoryRouteOf(settings, provider)
}

/**
 * The vision backend route one deployment should use.
 *
 * dsh-vision-router's backend chain is deployment-wide with no session of its
 * own, so the group key is the deployment default provider — the same key the
 * memory route uses. A provider without a group falls back to the flat vision
 * pair; an empty pair leaves the vision plugin on its own chain.
 * @param settings - live Model Switch settings.
 * @param provider - the deployment default provider, when one is observable.
 * @returns The complete pair, or undefined when nothing is pinned.
 */
export function visionRouteOf(settings: RouteBearingSettings | undefined, provider: string | undefined): CapabilityRoute | undefined {
  return groupRoute(settings, provider, 'vision') ?? deploymentRoute(settings, 'vision')
}

/** One capability's route plus the reasoning effort a subagent spawn also carries. */
export interface SubagentRoute extends CapabilityRoute {
  readonly reasoningEffort?: string
}

/**
 * The route a subagent spawn should use for one parent-session provider.
 *
 * A saved group for that provider pins the spawn; otherwise the flat Subagent
 * card pins it, but only in `fixed` mode — `follow-main` IS the official inherit
 * path, expressed by leaving the request untouched rather than by naming it.
 * @param settings - live Model Switch settings.
 * @param provider - the delegating session's provider, when one is observable.
 * @returns The complete route, or undefined for official inherit.
 */
export function subagentRouteOf(settings: RouteBearingSettings | undefined, provider: string | undefined, sessionId?: string): SubagentRoute | undefined {
  // sessionId carries the per-session group pin, so the reasoning effort is read from
  // that same group rather than from whichever group the provider defaults to.
  const group = groupRoute(settings, provider, 'subagent', sessionId)
  if (group !== undefined) {
    // The effort belongs to the group the session actually runs, not to
    // whichever group the provider defaults to.
    const effort = sessionGroupOf(settings, provider, sessionId)?.subagentReasoningEffort
    return present(effort) ? { ...group, reasoningEffort: effort } : group
  }
  if (settings?.subagentMode !== 'fixed') return undefined
  const fixed = deploymentRoute(settings, 'subagent')
  if (fixed === undefined) return undefined
  return present(settings.subagentReasoningEffort) ? { ...fixed, reasoningEffort: settings.subagentReasoningEffort } : fixed
}

/**
 * One provider's saved route for one capability.
 * @param settings - live Model Switch settings carrying the group table.
 * @param provider - the session's provider; blank or unknown resolves to undefined.
 * @param capability - capability whose group pin is read.
 * @returns The complete group pair, or undefined when the group pins nothing here.
 */
export function groupRoute(
  settings: RouteBearingSettings | undefined,
  provider: string | undefined,
  capability: CapabilityId,
  sessionId?: string,
): CapabilityRoute | undefined {
  // No early return on a blank provider: a caller that knows only the session
  // id (the reviewer request) still resolves through its stored group state.
  const group = sessionGroupOf(settings, provider, sessionId)
  return pairOf(group, CAPABILITY_FIELDS[capability])
}

/**
 * Title routing may observe only the real supplier when an older host folds a
 * twin selection into its logged request header. The stored full group's main
 * supplier is then additional public evidence that this session still runs it.
 * Routes-only groups keep the stricter ownership rule in sessionGroupOf.
 */
export function titleGroupRouteOf(
  settings: RouteBearingSettings | undefined,
  provider: string | undefined,
  sessionId?: string,
): { readonly route: CapabilityRoute; readonly groupId: string } | undefined {
  const observed = provider ?? ''
  const twin = groupIdOfTwinRoute(observed)
  if (twin !== undefined) {
    const route = pairOf(configGroupOf(settings?.configGroups, twin)?.routes, CAPABILITY_FIELDS.title)
    return route === undefined ? undefined : { route, groupId: twin }
  }
  if (present(observed) && sessionId !== undefined) {
    const state = settings?.sessionGroupState?.[sessionId]
    const group = state === undefined || state.groupId === '' ? undefined : configGroupOf(settings?.configGroups, state.groupId)
    if (group?.main !== undefined && group.main.provider === observed) {
      const route = pairOf(group.routes, CAPABILITY_FIELDS.title)
      if (route !== undefined) return { route, groupId: group.groupId }
    }
  }
  const route = groupRoute(settings, provider, 'title', sessionId)
  if (route === undefined) return undefined
  const state = sessionId === undefined ? undefined : settings?.sessionGroupState?.[sessionId]
  return state?.groupId === undefined ? { route, groupId: 'provider-default' } : { route, groupId: state.groupId }
}

/**
 * The group a session actually runs.
 *
 * The session's provider decides it: a group route (`ms-<groupId>`) names its
 * global group, and any real provider resolves that provider's single default
 * group. The stored state only fills the two cases the provider cannot answer:
 * a caller that knows the session but not its provider (the reviewer request
 * carries only the session id), and a group that pins no main model at all —
 * entering such a group swaps capability routes and leaves the main model
 * where it is.
 * @param settings - live Model Switch settings.
 * @param provider - the session's provider; blank means "not known".
 * @param sessionId - the session whose stored state is read.
 * @returns the resolved group, or undefined when nothing names one.
 */
export function sessionGroupOf(
  settings: RouteBearingSettings | undefined,
  provider: string | undefined,
  sessionId?: string,
): ProviderGroupConfig | undefined {
  const twinGroupId = groupIdOfTwinRoute(provider ?? '')
  if (twinGroupId !== undefined) return configGroupOf(settings?.configGroups, twinGroupId)?.routes
  const state = sessionId === undefined ? undefined : settings?.sessionGroupState?.[sessionId]
  const group = state === undefined || state.groupId === '' ? undefined : configGroupOf(settings?.configGroups, state.groupId)
  if (!present(provider)) return group?.routes
  // A real provider outranks a stale state: the user moved the session by hand.
  // A routes-only group belongs to the supplier the session ran before entering
  // it; another supplier is a new default group, not the old group's routes.
  if (group !== undefined && group.main === undefined && routesOnlyGroupApplies(state, provider)) return group.routes
  return groupOfCanonical(settings?.providerGroups, provider)
}

/**
 * One provider group's pin for one capability, as the settings page shows it.
 */
export interface CapabilityGroupPin {
  /** The provider whose sessions this group applies to. */
  readonly provider: string
  /** The pinned route. */
  readonly route: CapabilityRoute
  /** A subagent spawn's effort; only meaningful for `subagent`. */
  readonly reasoningEffort?: string
}

/**
 * Every provider group that overrides one capability, provider-sorted.
 *
 * Reads the stored table only and never attributes a session, so a caller can
 * describe the layering ("this is the default; these groups override it")
 * without claiming which layer a given session receives.
 * @param groups - the normalized provider → group map.
 * @param capability - capability whose group pins are collected.
 * @returns The complete pins, ordered by provider id; empty when no group pins it.
 */
export function capabilityGroupPins(groups: ProviderGroups | undefined, capability: CapabilityId): readonly CapabilityGroupPin[] {
  const pins: CapabilityGroupPin[] = []
  if (groups === undefined) return pins
  for (const provider of Object.keys(groups).sort()) {
    const group = groups[provider]
    const route = pairOf(group, CAPABILITY_FIELDS[capability])
    if (route === undefined) continue
    const effort = capability === 'subagent' ? group?.subagentReasoningEffort : undefined
    pins.push(present(effort) ? { provider, route, reasoningEffort: effort } : { provider, route })
  }
  return pins
}

/**
 * The route one capability should use for one session.
 *
 * A saved provider group for the session's provider wins; otherwise the flat
 * deployment default applies. An unknown session provider skips every group, so
 * a session Model Switch cannot attribute keeps the deployment default.
 * @param settings - live Model Switch settings.
 * @param provider - the session's provider, when one is observable.
 * @param capability - capability being resolved.
 * @returns The complete pair, or undefined for the capability's official default.
 */
export function resolveCapabilityRoute(
  settings: RouteBearingSettings | undefined,
  provider: string | undefined,
  capability: CapabilityId,
  sessionId?: string,
): CapabilityRoute | undefined {
  return groupRoute(settings, provider, capability, sessionId) ?? deploymentRoute(settings, capability)
}

/**
 * The route one Timeline interval report should run on.
 *
 * Four layers, highest first: the global group the session actually runs, that
 * provider's own default group, the deployment-wide report pair, then the
 * conversation route (undefined). The second layer is what a session outside any
 * group receives, which is why an ordinary provider's group now reaches reports
 * too — the group table is read for the provider a report is about to use, not
 * only for the group routes this plugin registers adapters for.
 *
 * Only the pair is answered. The report's controls — reasoning effort, output
 * budget — belong to the official Timeline row that builds the request, and this
 * plugin never supplies them: a pin decides which model answers, nothing else.
 * @param settings - live Model Switch settings.
 * @param provider - the provider the report would otherwise use (the session's).
 * @param sessionId - the session the report belongs to, when known.
 * @returns The complete route, or undefined to keep the conversation route.
 */
export function timelineReportRouteOf(
  settings: RouteBearingSettings | undefined,
  provider: string | undefined,
  sessionId?: string,
): CapabilityRoute | undefined {
  const globalGroup = timelineReportGlobalGroup(settings, provider, sessionId)
  const fromGroup = pairOf(globalGroup?.routes, CAPABILITY_FIELDS.timelineReport)
  if (fromGroup !== undefined) return fromGroup
  // A group route names its own main provider, so that provider's default group is
  // the next layer; an ordinary provider is its own key.
  const groupProvider = globalGroup?.main?.provider ?? provider ?? ''
  const fromProvider = pairOf(groupOfCanonical(settings?.providerGroups, groupProvider), CAPABILITY_FIELDS.timelineReport)
  if (fromProvider !== undefined) return fromProvider
  return deploymentRoute(settings, 'timelineReport')
}

/**
 * The global group whose report pin outranks everything for one session.
 *
 * Mirrors {@link sessionGroupOf}: a group route names its group outright, and a
 * stored state only counts for a real provider when that group pins no main model
 * (a stale state after the user moved the session by hand names no group).
 * @param settings - live Model Switch settings.
 * @param provider - the provider a report would otherwise use.
 * @param sessionId - the session the report belongs to, when known.
 * @returns The group, or undefined when no global group applies.
 */
function timelineReportGlobalGroup(
  settings: RouteBearingSettings | undefined,
  provider: string | undefined,
  sessionId?: string,
): ConfigGroup | undefined {
  const twinGroupId = groupIdOfTwinRoute(provider ?? '')
  if (twinGroupId !== undefined) return configGroupOf(settings?.configGroups, twinGroupId)
  if (sessionId === undefined) return undefined
  const state = settings?.sessionGroupState?.[sessionId]
  if (state === undefined || state.groupId === '') return undefined
  const group = configGroupOf(settings?.configGroups, state.groupId)
  if (group?.main !== undefined) return undefined
  // A routes-only report pin follows the same supplier ownership as every
  // other capability: a state left behind after changing suppliers is stale.
  return routesOnlyGroupApplies(state, provider) ? group : undefined
}

/** The `modelSelection` projection state this module reads. */
interface ModelSelectionState {
  readonly lastUsed?: ModelSelection | null
  readonly pending?: ModelSelection | null
  /**
   * The official wire view of the same state: `{ lastUsed, next }`, where
   * `next` is the selection a request has not consumed yet (internally
   * `pending`). Some `stateOf` faces hand back this wire shape instead of the
   * internal fold, so both fields are read; without this fallback the freshest
   * supplier was invisible and the view fell back to the previous request header.
   */
  readonly next?: ModelSelection | null
}

/**
 * The subset of the projection registry this module reads.
 *
 * Both faces are optional: a registry without the handle API keeps the
 * deprecated registry-level read, and a profile without the projection package
 * exposes no registry at all.
 */
interface ModelSelectionReader {
  /** Handle API: an awaitable yielding one reader for this unit. */
  register?(definition: unknown): unknown
  /** Deprecated registry-level read; the only face before the handle is ready. */
  stateOf?(session: Session, key: 'modelSelection'): unknown
}

/** The awaited registration: reads this unit's state for one Session. */
interface ModelSelectionHandle {
  stateOf(session: Session): unknown
}

/** One registry's retained handle and the preparation that yields it. */
interface ProjectionBinding {
  /** Retained handle; absent while preparation runs or after it gave up. */
  handle?: ModelSelectionHandle
  /** Preparation result; false when this host has no usable handle API. */
  ready: Promise<boolean>
}

/** Per-registry bindings, keyed by the registry object so one process registers once. */
const projectionBindings = new WeakMap<object, ProjectionBinding>()

/**
 * Whether a value is awaitable.
 *
 * Cordis registration results are callable thenables rather than native
 * promises, so `instanceof Promise` would miss them.
 * @param value - the value a registration returned.
 * @returns whether awaiting it yields a result.
 */
function isThenable(value: unknown): value is PromiseLike<unknown> {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return false
  return typeof (value as { then?: unknown }).then === 'function'
}

/**
 * Load the durable model-selection definition from its owning package.
 *
 * The definition is the owner's own fold, so registering it joins the existing
 * unit instead of defining a second one; the import stays optional because a
 * profile that does not mount the owning package keeps the legacy read.
 * @returns The definition, or undefined when no installed package exports one.
 */
async function loadModelSelectionDefinition(): Promise<unknown> {
  try {
    const module = await import('@deepseek-ai/dsh-agent')
    const exported = module as unknown as Record<string, unknown>
    return exported['modelSelectionProjectionDefinition'] ?? exported['modelSelectionProjection']
  } catch {
    return undefined
  }
}

/**
 * Retain one handle for the model-selection projection of one registry.
 *
 * DSH deprecated `registry.stateOf(session, key)`: it answers nothing once no
 * plugin holds the key and warns on first use. Registering the owner's own
 * definition shares the unit (registrations are reference counted), so the
 * retained handle reads the same fold the Agent writes. A host whose `register`
 * is absent, not awaitable (an old disposer-shaped API), or that rejects keeps
 * the deprecated read, so both are feature probes rather than requirements.
 * @param registry - the `sessionProjections` service.
 * @returns The binding; its `ready` settles once preparation finished.
 */
function bindingOf(registry: object): ProjectionBinding {
  const existing = projectionBindings.get(registry)
  if (existing !== undefined) return existing
  const reader = registry as ModelSelectionReader
  const binding: ProjectionBinding = { ready: Promise.resolve(false) }
  projectionBindings.set(registry, binding)
  if (typeof reader.register !== 'function') return binding
  binding.ready = (async (): Promise<boolean> => {
    try {
      const definition = await loadModelSelectionDefinition()
      if (definition === undefined) return false
      const registration = reader.register!(definition)
      if (!isThenable(registration)) return false
      const handle = await registration
      if (handle === null || typeof handle !== 'object') return false
      if (typeof (handle as { stateOf?: unknown }).stateOf !== 'function') return false
      binding.handle = handle as ModelSelectionHandle
      return true
    } catch {
      return false
    }
  })()
  return binding
}

/** Narrow one untrusted projection read to the shape this module reads. */
function asModelSelectionState(value: unknown): ModelSelectionState | undefined {
  if (value === null || typeof value !== 'object') return undefined
  return value as ModelSelectionState
}

/**
 * Read the state of the durable model-selection projection.
 *
 * Prefers the retained handle and falls back to the deprecated registry-level
 * read while preparation runs, or on a host that never had the handle API. Both
 * faces are synchronous, so every caller keeps its synchronous contract; a
 * profile without the projection package resolves to undefined, which callers
 * already treat as "no observable provider".
 * @param ctx - context that may expose `sessionProjections`.
 * @param session - the session whose selection is read.
 * @returns The projection state, or undefined when none is readable.
 */
export function modelSelectionStateOf(ctx: Context, session: Session): ModelSelectionState | undefined {
  let registry: object | undefined
  try {
    registry = ctx.get('sessionProjections', false) as unknown as object | undefined
  } catch {
    registry = undefined
  }
  if (registry === undefined || registry === null) return undefined
  const binding = bindingOf(registry)
  if (binding.handle !== undefined) {
    try {
      return asModelSelectionState(binding.handle.stateOf(session))
    } catch {
      return undefined
    }
  }
  try {
    return asModelSelectionState((registry as ModelSelectionReader).stateOf?.(session, 'modelSelection'))
  } catch {
    return undefined
  }
}

/**
 * Start (or reuse) the handle registration behind {@link modelSelectionStateOf}.
 *
 * Callers may await this to install the handle before the first read; readers
 * that do not await it simply keep using the deprecated face until it settles.
 * @param ctx - context that may expose `sessionProjections`.
 * @returns Whether a handle was retained once preparation settled.
 */
export function prepareModelSelectionProjection(ctx: Context): Promise<boolean> {
  let registry: object | undefined
  try {
    registry = ctx.get('sessionProjections', false) as unknown as object | undefined
  } catch {
    registry = undefined
  }
  if (registry === undefined || registry === null) return Promise.resolve(false)
  return bindingOf(registry).ready
}

/**
 * Read the provider from the durable model-selection projection.
 * @param ctx - context that may expose `sessionProjections`.
 * @param session - the session whose selection is read.
 * @returns The pending provider, else the last-used provider, else undefined.
 */
function projectionProvider(ctx: Context, session: Session): string | undefined {
  const state = modelSelectionStateOf(ctx, session)
  if (state === undefined) return undefined
  const next = state.pending ?? state.next ?? undefined
  if (present(next?.provider)) return next.provider
  if (present(state.lastUsed?.provider)) return state.lastUsed.provider
  return undefined
}

/**
 * The provider one session is using, from official durable state.
 *
 * Preferred source is the session's own model selection (it covers a switch the
 * client has sent but no request has consumed yet); the logged request-context
 * and request-header routes cover profiles without the projection package and
 * replayed sessions that never emitted a selection.
 * @param ctx - context used for the optional projection read.
 * @param session - the session to resolve; undefined resolves to undefined.
 * @returns The provider, or undefined when nothing durable names one.
 */
export function sessionProviderOf(ctx: Context, session: Session | undefined, fallbackProvider?: string): string | undefined {
  const fallback = present(fallbackProvider) ? fallbackProvider.trim() : undefined
  if (session === undefined) return fallback
  const selected = projectionProvider(ctx, session)
  if (selected !== undefined) return selected
  // Each seam is probed on its own: a session stand-in may expose only one of
  // them, and a missing `requestContext` must not hide a usable request header.
  try {
    const context = session.requestContext?.()?.provider
    if (present(context)) return context
  } catch { /* try the next seam */ }
  try {
    const header = session.requestHeader?.()?.config?.provider
    if (present(header)) return header
  } catch { /* fall through to the caller's hint */ }
  return fallback
}

/**
 * The subagent route one exact session's spawns should use.
 * @param ctx - context used for the optional session reads.
 * @param session - the delegating session; undefined keeps official inherit.
 * @param settings - live Model Switch settings.
 * @returns The complete route, or undefined for official inherit.
 */
export function sessionSubagentRouteOf(
  ctx: Context,
  session: Session | undefined,
  settings: RouteBearingSettings | undefined,
): SubagentRoute | undefined {
  return subagentRouteOf(settings, sessionProviderOf(ctx, session), session?.id)
}
