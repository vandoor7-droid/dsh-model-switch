/**
 * Group provider routes: one hidden provider per global configuration group.
 *
 * A group that names a main model materializes as the provider route
 * `ms-<groupId>`. Its adapter delegates to the SOURCE provider's own adapter
 * with the model id untouched, so the wire request is the source model's; the
 * only difference is what the route declares — the effective context window
 * and the output cap the official engine prices from `resolveModelInfo`.
 *
 * `listModels` advertises the group's main model under the source model's own
 * id, so the official model seat can resolve a session that runs on the route
 * (it looks the current selection up in the catalog). The client projection
 * (`client/model-directory-projection.ts`) keeps the route out of the picker
 * and shows the source model instead; pickers that read the catalog directly
 * (Settings › 子代理, the liveshare viewer) still list it. A session enters the group
 * through `agent.model.select` (see `session-group-apply.ts`).
 *
 * Reaching the source adapter needs `ctx.llm.registration(provider).adapter`,
 * which the official type declarations mark private. That one seam is the
 * whole price of this design: when it is absent, or the source provider has no
 * adapter, the route is NOT registered and the group reports why — nothing is
 * faked and nothing silently degrades.
 *
 * @module
 */

import { compactionUsesWholeWindow } from './compatibility.js'
import type { Context } from '@deepseek-ai/cordis'
// Type-only: declares `llm/adapters-updated` on the Context events map.
import type {} from '@deepseek-ai/dsh-llm'
import { configGroupOf, type ConfigGroup } from './config-group.js'
import { deriveTwinCapacity, twinRouteOf, type TwinCapacityResult } from './twin-route.js'
import { autoHeadroomPolicy, resolveEnginePolicy, type PolicyBearingConfig, type RouteCapacity } from './context-window-sync.js'
import { effectiveCompactionConfig, forwardedConfig, officialCompactionEntry } from './compaction.js'
import { redirectTimelineReport, type ReportLlmFace, type ReportModelInfo, type TimelineReportRoute } from './timeline-report.js'
import { timelineReportRouteOf } from './session-route.js'
import type { ModelSwitchSettings } from './host-settings.js'

/** Model metadata one adapter resolves; the fields this module rewrites plus the adapter's own. */
export interface NativeModelInfo {
  readonly provider?: string
  readonly id?: string
  readonly name?: string
  readonly context?: { readonly contextWindow: number }
  readonly defaultMaxTokens?: number
  readonly [key: string]: unknown
}

/** The request shape an adapter stream receives. */
export interface NativeStreamOptions {
  readonly provider: string
  readonly model: string
  readonly messages?: unknown
  readonly signal?: AbortSignal
  readonly [key: string]: unknown
}

/** One adapter generation bound to its eventual stream call. */
export interface NativePreparedCall {
  readonly model: NativeModelInfo
  stream(options: NativeStreamOptions): AsyncIterable<unknown>
}

/** The slice of an `LlmAdapter` a group route delegates to. */
export interface NativeAdapterFace {
  providerInfo(provider: string): { id: string; name: string }
  providerRetryPolicy?(provider: string): unknown
  imageRequestPricing?(provider: string, model: string): unknown
  imageRequestTarget?(provider: string, model: string, image: unknown): unknown
  listModels(provider: string): Promise<readonly unknown[]>
  resolveModel(provider: string, model: string, signal?: AbortSignal): Promise<NativeModelInfo>
  prepareCall?(provider: string, model: string, signal?: AbortSignal): Promise<NativePreparedCall>
  stream(options: NativeStreamOptions): AsyncIterable<unknown>
}

/** The slice of `ctx.llm` this module uses, including the one private accessor. */
interface LlmRegistryFace {
  registerAdapter(providers: string[], adapter: unknown): (() => void) | { (): void; replace?(providers: string[]): void }
  resolveModelInfo(provider: string, model: string, signal?: AbortSignal): Promise<NativeModelInfo>
  registration?(provider: string): { adapter?: unknown } | undefined
  /**
   * Prepare one call against the named provider.
   *
   * A redirected Timeline report is prepared here rather than on the pinned
   * adapter directly: the service validates the controls against the pinned
   * model's capabilities and owns the one-shot handle's own check that the
   * dispatched request still matches. A Host without this method simply cannot
   * * redirect a report, and the report stays on its ordinary route.
   */
  prepareCall?(
    config: { provider: string; model: string; maxTokens?: number; reasoningEffort?: string },
    signal?: AbortSignal,
    configure?: (controls: { maxTokens?: number; reasoningEffort?: string }, model: ReportModelInfo) => { maxTokens?: number; reasoningEffort?: string },
  ): Promise<{ config: Record<string, unknown>; stream(options: Record<string, unknown>): AsyncIterable<unknown> }>
}

/** Why one group has no route of its own. */
export type TwinRouteSkip =
  | 'disabled'
  | 'llm-unavailable'
  | 'no-main-model'
  | 'source-provider-missing'
  | 'adapter-seam-missing'
  | 'route-taken'
  | 'registration-failed'

/** One group's route state, as the switcher and the settings page report it. */
export interface TwinRouteStatus {
  readonly groupId: string
  readonly route: string
  readonly registered: boolean
  readonly reason?: TwinRouteSkip
}

/** The live group-route registry. */
export interface GroupProviderRuntime {
  /** Every configured group's route state, in stored order. */
  status(): readonly TwinRouteStatus[]
  /** One group's route state, or undefined when no such group is configured. */
  statusOf(groupId: string): TwinRouteStatus | undefined
  /** What one group's route declares, derived from live capacities. */
  capacityOf(groupId: string): Promise<TwinCapacityResult>
  /** Re-read settings and topology; resolves when every route is settled. */
  sync(): Promise<void>
  /** Unregister every route. */
  dispose(): void
}

/** A registered route and what it was registered for. */
interface TwinRegistration {
  readonly handle: () => void
  readonly groupId: string
  readonly sourceProvider: string
  readonly model: string
  readonly label: string
}

/** The kept result every absent route reports until a capacity is derived. */
const KEPT_NO_MAIN: TwinCapacityResult = Object.freeze({ kind: 'kept', reason: 'no-main-capacity' })

/** Whether one value is an adapter this module can delegate to. */
function isNativeAdapter(value: unknown): value is NativeAdapterFace {
  if (value === null || typeof value !== 'object') return false
  const candidate = value as Partial<NativeAdapterFace>
  return typeof candidate.resolveModel === 'function' && typeof candidate.stream === 'function'
}

/** One optional Host service by name; structural so an undeclared service never breaks the build. */
function serviceOf<T>(ctx: Context, name: string): T | undefined {
  try {
    return (ctx as unknown as { get(name: string, strict?: boolean): unknown }).get(name, false) as T | undefined
  } catch {
    return undefined
  }
}

/** The registry behind `ctx.llm`, when one is reachable. */
function registryOf(ctx: Context): LlmRegistryFace | undefined {
  const llm = serviceOf<LlmRegistryFace>(ctx, 'llm')
  return llm !== undefined && typeof llm.registerAdapter === 'function' ? llm : undefined
}

/**
 * The config the routed policy is priced from, or undefined when the row is absent.
 *
 * The official row's own config with this plugin's threshold overrides applied —
 * the same composition the engine is constructed with, so the window badge and the
 * "compact before switching" gate price exactly what the engine will use.
 */
function officialConfig(ctx: Context): PolicyBearingConfig | undefined {
  const loader = serviceOf<Parameters<typeof officialCompactionEntry>[0]>(ctx, 'loader')
  const entry = officialCompactionEntry(loader)
  if (entry === undefined) return undefined
  const host = serviceOf<{ currentSettings?(): ModelSwitchSettings | undefined }>(ctx, 'modelSwitch')
  const settings = host?.currentSettings?.()
  return effectiveCompactionConfig(forwardedConfig(entry), {
    headroomTokens: settings?.compactionHeadroomTokens,
    maxTokens: settings?.compactionMaxTokens,
  })
}

/** One route's adapter capacity, or undefined when it declares none. */
async function capacityOfRoute(llm: LlmRegistryFace, provider: string, model: string): Promise<RouteCapacity | undefined> {
  try {
    const info = await llm.resolveModelInfo(provider, model)
    if (info.context === undefined || !Number.isSafeInteger(info.context.contextWindow) || info.context.contextWindow <= 0) return undefined
    return typeof info.defaultMaxTokens === 'number'
      ? { contextWindow: info.context.contextWindow, reservedCompletionTokens: info.defaultMaxTokens }
      : { contextWindow: info.context.contextWindow }
  } catch {
    return undefined
  }
}

/**
 * Rewrite a request for the source adapter.
 *
 * The source adapter selects its profile by `options.provider` and reads the
 * replay state of assistant messages whose `source.provider` it owns, so both
 * name the source route here. The runtime kept the replay state of messages
 * this route authored (same adapter instance) and already stripped the state
 * of messages other adapters authored; this only restores the provenance the
 * source adapter expects.
 */
export function delegateOptions(options: NativeStreamOptions, route: string, sourceProvider: string): NativeStreamOptions {
  const messages = options.messages
  if (!Array.isArray(messages)) return { ...options, provider: sourceProvider }
  let changed = false
  const rebound = messages.map(message => {
    if (message === null || typeof message !== 'object') return message
    const record = message as { role?: unknown; source?: unknown }
    if (record.role !== 'assistant' || record.source === null || typeof record.source !== 'object') return message
    const source = record.source as { kind?: unknown; provider?: unknown }
    if (source.kind !== 'model' || source.provider !== route) return message
    changed = true
    return { ...(message as Record<string, unknown>), source: { ...(source as Record<string, unknown>), provider: sourceProvider } }
  })
  return changed
    ? { ...options, provider: sourceProvider, messages: rebound }
    : { ...options, provider: sourceProvider }
}

/** The model metadata one group route declares for its main model. */
function declaredInfo(native: NativeModelInfo, route: string, model: string, group: ConfigGroup, capacity: TwinCapacityResult): NativeModelInfo {
  const info: NativeModelInfo = { ...native, provider: route }
  if (capacity.kind !== 'narrowed' || group.main === undefined || group.main.model !== model) return info
  return { ...info, context: { contextWindow: capacity.capacity.contextWindow }, defaultMaxTokens: capacity.capacity.maxOutput }
}

/** Whether one source model entry can be advertised under the group route. */
function isAdvertisable(entry: unknown, model: string): entry is NativeModelInfo {
  if (entry === null || typeof entry !== 'object') return false
  const candidate = entry as { id?: unknown; name?: unknown; description?: unknown }
  if (candidate.id !== model) return false
  if (typeof candidate.name !== 'string' || candidate.name.length === 0) return false
  return candidate.description === undefined || typeof candidate.description === 'string'
}

/** The adapter one group route registers. */
function createTwinAdapter(input: {
  readonly route: string
  readonly sourceProvider: string
  readonly group: ConfigGroup
  readonly native: NativeAdapterFace
  readonly capacityOf: () => Promise<TwinCapacityResult>
  /** Pinned Timeline report route for one session; undefined keeps the conversation route. */
  readonly reportRoute: (sessionId: string | undefined) => TimelineReportRoute | undefined
  /** The llm service, used to prepare a redirected report with the pinned model's own controls. */
  readonly llm: ReportLlmFace
}): NativeAdapterFace {
  const { route, sourceProvider, group, native, capacityOf, reportRoute, llm } = input
  // A Timeline report is background work on the conversation route; when the group
  // pins another model, the report goes there and nothing else moves. The request
  // carries the session id, so the pin is read per call and a settings change lands
  // on the next report. Any failure keeps the ordinary dispatch: losing a summary to
  // save tokens would be the wrong trade.
  const reportOr = (options: NativeStreamOptions, fallback: () => AsyncIterable<unknown>): AsyncIterable<unknown> => {
    const sessionId = typeof options['sessionId'] === 'string' ? options['sessionId'] : undefined
    const pinned = reportRoute(sessionId)
    if (llm.prepareCall === undefined) return fallback()
    return redirectTimelineReport({
      options,
      ...(pinned === undefined ? {} : { route: pinned }),
      fallback,
      llm,
    })
  }
  const resolve = async (model: string, signal?: AbortSignal): Promise<NativeModelInfo> => {
    const info = signal === undefined ? await native.resolveModel(sourceProvider, model) : await native.resolveModel(sourceProvider, model, signal)
    return declaredInfo(info, route, model, group, await capacityOf())
  }
  return {
    providerInfo: provider => ({ id: provider, name: '配置组 · ' + (group.label === '' ? group.groupId : group.label) }),
    providerRetryPolicy: () => native.providerRetryPolicy?.(sourceProvider),
    imageRequestPricing: (_provider, model) => native.imageRequestPricing?.(sourceProvider, model),
    imageRequestTarget: (_provider, model, image) => native.imageRequestTarget?.(sourceProvider, model, image),
    // The route's main model, mirrored from the source catalog: same id, name
    // and badge, declared under the route. Anything the Host would reject is
    // answered empty instead, because one invalid entry fails the whole catalog.
    listModels: async () => {
      const main = group.main
      if (main === undefined) return []
      let models: readonly unknown[]
      try {
        models = await native.listModels(sourceProvider)
      } catch {
        return []
      }
      const entry = models.find(model => isAdvertisable(model, main.model))
      return entry === undefined ? [] : [declaredInfo(entry, route, main.model, group, await capacityOf())]
    },
    resolveModel: (_provider, model, signal) => resolve(model, signal),
    prepareCall: async (_provider, model, signal) => {
      const prepared: NativePreparedCall = native.prepareCall === undefined
        ? { model: await native.resolveModel(sourceProvider, model, signal), stream: options => native.stream(options) }
        : await native.prepareCall(sourceProvider, model, signal)
      const info = declaredInfo(prepared.model, route, model, group, await capacityOf())
      return {
        model: info,
        stream: options => reportOr(options, () => prepared.stream(delegateOptions(options, route, sourceProvider))),
      }
    },
    stream: options => reportOr(options, () => native.stream(delegateOptions(options, route, sourceProvider))),
  }
}

/**
 * Keep one hidden provider route per configured group in step with settings.
 *
 * Routes are reconciled on `model-switch/settings-update` and on
 * `llm/adapters-updated` (a source provider can appear or disappear), and
 * every route is unregistered with the fiber. A group whose source provider
 * has no adapter, or whose route name another adapter already owns, is
 * reported with its reason instead of being retried in a loop.
 */
export function installGroupProviders(ctx: Context, readSettings: () => ModelSwitchSettings | undefined): GroupProviderRuntime {
  const registrations = new Map<string, TwinRegistration>()
  const skipped = new Map<string, TwinRouteSkip>()
  const capacities = new Map<string, { version: number; value: Promise<TwinCapacityResult> }>()
  let version = 0
  let chain: Promise<void> = Promise.resolve()
  let disposed = false

  const liveSettings = (): ModelSwitchSettings | undefined => {
    try {
      return readSettings()
    } catch {
      return undefined
    }
  }

  const capacityOf = (groupId: string): Promise<TwinCapacityResult> => {
    const cached = capacities.get(groupId)
    if (cached !== undefined && cached.version === version) return cached.value
    const value = (async (): Promise<TwinCapacityResult> => {
      const settings = liveSettings()
      const group = configGroupOf(settings?.configGroups, groupId)
      const llm = registryOf(ctx)
      if (group === undefined || group.main === undefined || llm === undefined) return KEPT_NO_MAIN
      const main = await capacityOfRoute(llm, group.main.provider, group.main.model)
      const compactOwner = group.routes.compactProvider ?? ''
      const compactModel = group.routes.compactModel ?? ''
      const compact = compactOwner === '' || compactModel === '' ? undefined : await capacityOfRoute(llm, compactOwner, compactModel)
      // The engine resolves modelPolicies by the session's route, which is the group route.
      const basePolicy = resolveEnginePolicy(officialConfig(ctx), twinRouteOf(group.groupId), group.main.model, compactionUsesWholeWindow())
      let policy = basePolicy
      const input = {
        main,
        ...(compact === undefined ? {} : { compact }),
        ...(group.contextWindow === undefined ? {} : { contextWindow: group.contextWindow }),
        ...(group.maxOutputTokens === undefined ? {} : { maxOutputTokens: group.maxOutputTokens }),
      }
      const first = deriveTwinCapacity({ ...input, policy: basePolicy })
      if (first.kind === 'narrowed' && liveSettings()?.compactionAutoHeadroom === true) {
        const auto = autoHeadroomPolicy({
          windowTokens: first.capacity.contextWindow,
          reservedCompletionTokens: first.capacity.maxOutput,
          thresholdRatio: basePolicy.thresholdRatio,
          ...(basePolicy.wholeWindowPressure === true ? { wholeWindowPressure: true } : {}),
        })
        if (auto !== undefined) policy = { ...basePolicy, headroomTokens: auto.headroomTokens }
      }
      return deriveTwinCapacity({ ...input, policy })
    })()
    capacities.set(groupId, { version, value })
    return value
  }

  const unregister = (route: string): void => {
    const registration = registrations.get(route)
    if (registration === undefined) return
    registrations.delete(route)
    try {
      registration.handle()
    } catch (cause) {
      ctx.logger.warn(`model-switch: failed to unregister the group route ${route}`)
      ctx.logger.warn(cause)
    }
  }

  const register = (group: ConfigGroup, route: string): void => {
    const llm = registryOf(ctx)
    if (llm === undefined) {
      skipped.set(route, 'llm-unavailable')
      return
    }
    if (typeof llm.registration !== 'function') {
      skipped.set(route, 'adapter-seam-missing')
      return
    }
    let native: NativeAdapterFace | undefined
    try {
      native = llm.registration(group.main!.provider)?.adapter as NativeAdapterFace | undefined
    } catch {
      native = undefined
    }
    if (native === undefined) {
      skipped.set(route, 'source-provider-missing')
      return
    }
    if (!isNativeAdapter(native)) {
      skipped.set(route, 'adapter-seam-missing')
      return
    }
    try {
      const handle = llm.registerAdapter([route], createTwinAdapter({
        route,
        sourceProvider: group.main!.provider,
        group,
        native,
        capacityOf: () => capacityOf(group.groupId),
        // The pin is read per report, so changing it takes effect on the next one.
        // The resolver owns the whole chain (this group, then the source provider's
        // default group, then the deployment pair), so a group that pins no report
        // model still redirects to the layers below it.
        // The report's own call arrives on this twin route, so resolution must be
    // told the twin name: passing the group's source provider makes the
    // stored-state layer treat a group with a main model as stale and drop the
    // pin entirely (rc.2 lab: reports kept following the group main model).
    reportRoute: sessionId => timelineReportRouteOf(liveSettings(), route, sessionId),
        // The service, not the adapter: the service validates controls against the
        // pinned model's capabilities and owns the one-shot handle's own check.
        llm: llm as unknown as ReportLlmFace,
        // A Host whose llm service cannot prepare a call cannot redirect a report;
        // the report then stays on the conversation route, unchanged.
      }))
      registrations.set(route, { handle: () => { handle() }, groupId: group.groupId, sourceProvider: group.main!.provider, model: group.main!.model, label: group.label })
      skipped.delete(route)
    } catch (cause) {
      const code = (cause as { code?: unknown } | null)?.code
      skipped.set(route, code === 'DUPLICATE_ADAPTER' ? 'route-taken' : 'registration-failed')
      ctx.logger.warn(`model-switch: the group route ${route} was not registered`)
      ctx.logger.warn(cause)
    }
  }

  const reconcile = (): void => {
    if (disposed) return
    version += 1
    const settings = liveSettings()
    const groups = settings?.configGroups ?? []
    const enabled = settings?.configGroupsEnabled !== false
    const wanted = new Map<string, ConfigGroup>()
    if (enabled) {
      for (const group of groups) {
        if (group.main !== undefined) wanted.set(twinRouteOf(group.groupId), group)
      }
    }
    for (const route of [...registrations.keys()]) {
      const registration = registrations.get(route)!
      const group = wanted.get(route)
      if (group === undefined || group.main === undefined
        || group.main.provider !== registration.sourceProvider
        || group.main.model !== registration.model
        || group.label !== registration.label) {
        unregister(route)
      }
    }
    for (const [route, group] of wanted) {
      if (registrations.has(route)) {
        skipped.delete(route)
        continue
      }
      register(group, route)
    }
    for (const route of [...skipped.keys()]) {
      if (!wanted.has(route)) skipped.delete(route)
    }
  }

  const sync = (): Promise<void> => {
    chain = chain.then(() => { reconcile() }).catch(cause => {
      ctx.logger.warn('model-switch: group route reconcile failed')
      ctx.logger.warn(cause)
    })
    return chain
  }

  const statusOf = (groupId: string): TwinRouteStatus | undefined => {
    const group = configGroupOf(liveSettings()?.configGroups, groupId)
    if (group === undefined) return undefined
    const route = twinRouteOf(groupId)
    const registration = registrations.get(route)
    if (group.main === undefined) return { groupId, route, registered: false, reason: 'no-main-model' }
    if (registration !== undefined && registration.groupId === groupId) return { groupId, route, registered: true }
    const reason = skipped.get(route) ?? (liveSettings()?.configGroupsEnabled === false ? 'disabled' : 'source-provider-missing')
    return { groupId, route, registered: false, reason }
  }

  ctx.on('model-switch/settings-update', () => { void sync() }, { global: true })
  ctx.on('llm/adapters-updated', () => { void sync() }, { global: true })
  ctx.effect(() => () => {
    disposed = true
    for (const route of [...registrations.keys()]) unregister(route)
  }, 'model-switch: group provider routes')
  void sync()

  return {
    status: () => (liveSettings()?.configGroups ?? []).map(group => statusOf(group.groupId)!).filter(status => status !== undefined),
    statusOf,
    capacityOf,
    sync,
    dispose: () => {
      disposed = true
      for (const route of [...registrations.keys()]) unregister(route)
    },
  }
}
