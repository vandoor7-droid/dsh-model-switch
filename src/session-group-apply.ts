/**
 * Applying a session's stored group to its live agent.
 *
 * The stored state (`sessionGroupState`) is the intent; this module makes the
 * live agent match it. A session with a live agent is switched immediately
 * through the public `agent.model.select`; a cold session has no agent yet, so
 * the intent is recorded and applied the first time an agent event arrives
 * (`agent/status` or `agent/pre-step`). Hidden group routes cannot be chosen
 * through the model catalog, so this is the only path into a group.
 *
 * @module
 */

import type { Context } from '@deepseek-ai/cordis'
import type { Session } from '@deepseek-ai/dsh-session'
import { configGroupOf, dropSessionGroupState, type ConfigGroup, type SessionGroupHome, type SessionGroupStateEntry } from './config-group.js'
import { MODEL_SWITCH_CONFIG_ID } from './client-contract.js'
import { groupIdOfTwinRoute, twinRouteOf } from './twin-route.js'
import { shouldReleaseGroupOnPick } from './group-pick-policy.js'
import type { GroupProviderRuntime } from './twin-adapter.js'
import { answerConfigGroupView } from './config-group-view.js'
import type { ModelSwitchSettings } from './host-settings.js'
import { modelSelectionStateOf, prepareModelSelectionProjection } from './session-route.js'
import { noteMemoryRouteTarget } from './memory-route-target.js'

/** What one apply attempt did. */
export type GroupApplyStatus =
  /** The live agent was switched to the group's route. */
  | 'applied'
  /** No live agent: the stored intent is applied on the next agent event. */
  | 'queued'
  /** The agent already runs what the state asks for. */
  | 'unchanged'
  /** The state names something this Host cannot serve; `reason` says what. */
  | 'unavailable'
  /** The switch would overflow the group's window; compact first. */
  | 'blocked'
  /** The state names a group that is not configured. */
  | 'unknown-group'

/** One apply attempt's outcome. */
export interface GroupApplyResult {
  readonly status: GroupApplyStatus
  readonly reason?: string
}

/** The selection shape `agent.model.select` takes. */
export interface GroupSelection {
  readonly provider: string
  readonly model: string
  readonly reasoningEffort?: string
}

/** The agent slice this module reads and writes. */
interface AgentFace {
  readonly session?: { readonly id?: unknown }
  readonly model?: {
    current?(): { provider?: unknown; model?: unknown; reasoningEffort?: unknown } | undefined
    select?(selection: GroupSelection): void
  }
}

/** A trimmed string from an untrusted field, or ''. */
function textOf(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/**
 * Per-process markers, keyed by the Session object.
 *
 * `selecting` is set while this module itself selects, so its own
 * `model/selection` events are never read as a user's pick. `applied` remembers
 * the sessions this process moved onto a group route. `left` remembers the
 * sessions a user took out of their group through the official model seat:
 * their stored state is not applied again until they enter a group on purpose.
 */
const selecting = new WeakSet<object>()
const applied = new WeakSet<object>()
const left = new WeakSet<object>()

/** The Session object behind one id, when the Host still has it. */
function sessionObjectOf(ctx: Context, sessionId: string): object | undefined {
  if (sessionId === '') return undefined
  try {
    const session = serviceOf<{ get?(id: string): unknown }>(ctx, 'sessions')?.get?.(sessionId)
    return session !== null && typeof session === 'object' ? (session as object) : undefined
  } catch {
    return undefined
  }
}

/** The provider of the selection the session's last request consumed. */
function lastUsedProviderOf(ctx: Context, session: object): string {
  const state = modelSelectionStateOf(ctx, session as unknown as Session)
  return textOf(state?.lastUsed?.provider)
}

/** The live agent behind one session id, when one is mounted. */
function serviceOf<T>(ctx: Context, name: string): T | undefined {
  try {
    return (ctx as unknown as { get(name: string, strict?: boolean): unknown }).get(name, false) as T | undefined
  } catch {
    return undefined
  }
}

/** The live agent behind one session id, when one is mounted. */
function agentOf(ctx: Context, sessionId: string): AgentFace | undefined {
  if (sessionId === '') return undefined
  try {
    const agent = serviceOf<{ get?(id: string): unknown }>(ctx, 'agents')?.get?.(sessionId)
    return agent !== null && typeof agent === 'object' ? (agent as AgentFace) : undefined
  } catch {
    return undefined
  }
}

/** The deployment-wide default selection, used when a session left no home model. */
function defaultSelection(ctx: Context): GroupSelection | undefined {
  try {
    const service = serviceOf<{ currentSelection?(): { provider?: unknown; model?: unknown; reasoningEffort?: unknown } | undefined }>(ctx, 'agentDefaultModel')
    const selection = service?.currentSelection?.()
    const provider = textOf(selection?.provider)
    const model = textOf(selection?.model)
    if (provider === '' || model === '') return undefined
    const effort = textOf(selection?.reasoningEffort)
    return effort === '' ? { provider, model } : { provider, model, reasoningEffort: effort }
  } catch {
    return undefined
  }
}

/** One group's target selection, or why it has none. */
function groupSelection(group: ConfigGroup): GroupSelection | undefined {
  if (group.main === undefined) return undefined
  return group.main.reasoningEffort === undefined
    ? { provider: twinRouteOf(group.groupId), model: group.main.model }
    : { provider: twinRouteOf(group.groupId), model: group.main.model, reasoningEffort: group.main.reasoningEffort }
}

/** Whether the agent already runs one selection (effort is optional on both sides). */
function sameSelection(current: { provider: string; model: string; effort: string }, target: GroupSelection): boolean {
  if (current.provider !== target.provider || current.model !== target.model) return false
  return target.reasoningEffort === undefined || current.effort === target.reasoningEffort
}

/**
 * The selection one session's stored state asks for.
 * @param ctx - the Host context.
 * @param settings - live Model Switch settings.
 * @param runtime - the group-route registry.
 * @param sessionId - the session being applied.
 * @param currentProvider - the provider the agent runs right now.
 * @returns the target selection, `none` when nothing should change, or a reason.
 */
export function desiredSelection(
  ctx: Context,
  settings: ModelSwitchSettings | undefined,
  runtime: GroupProviderRuntime,
  sessionId: string,
  currentProvider: string,
): { readonly kind: 'none' } | { readonly kind: 'target'; readonly selection: GroupSelection } | { readonly kind: 'unavailable'; readonly reason: string } {
  const state = settings?.sessionGroupState?.[sessionId]
  if (state === undefined) return { kind: 'none' }
  const onTwin = groupIdOfTwinRoute(currentProvider) !== undefined
  if (state.groupId === '') {
    // Leaving a group only means something while the session still sits on a
    // group route; a session the user moved elsewhere by hand stays there.
    if (!onTwin) return { kind: 'none' }
    const home: SessionGroupHome | undefined = state.home ?? defaultSelection(ctx)
    if (home === undefined) return { kind: 'unavailable', reason: 'no-home-selection' }
    return { kind: 'target', selection: home.reasoningEffort === undefined ? { provider: home.provider, model: home.model } : { provider: home.provider, model: home.model, reasoningEffort: home.reasoningEffort } }
  }
  const group = configGroupOf(settings?.configGroups, state.groupId)
  if (group === undefined) return { kind: 'unavailable', reason: 'unknown-group' }
  const selection = groupSelection(group)
  if (selection === undefined) return { kind: 'none' }
  const status = runtime.statusOf(group.groupId)
  if (status?.registered !== true) return { kind: 'unavailable', reason: status?.reason ?? 'route-unavailable' }
  return { kind: 'target', selection }
}

/**
 * Make one live agent match its stored group.
 * @param ctx - the Host context.
 * @param settings - live Model Switch settings.
 * @param runtime - the group-route registry.
 * @param agent - the live agent (or anything shaped like one).
 * @returns what happened; `unchanged` when the agent is not one this Host can switch.
 */
export function applyAgentGroup(
  ctx: Context,
  settings: ModelSwitchSettings | undefined,
  runtime: GroupProviderRuntime,
  agent: unknown,
): GroupApplyResult {
  if (agent === null || typeof agent !== 'object') return { status: 'unchanged' }
  const face = agent as AgentFace
  const sessionId = textOf(face.session?.id)
  if (sessionId === '') return { status: 'unchanged' }
  const select = face.model?.select
  if (typeof select !== 'function') return { status: 'unchanged' }
  const session = face.session !== null && typeof face.session === 'object' ? (face.session as object) : undefined
  // The user picked a model through the official seat: that choice wins over a
  // stored group until the session enters one again.
  if (session !== undefined && left.has(session)) return { status: 'unchanged' }
  let currentProvider = ''
  let currentModel = ''
  let currentEffort = ''
  try {
    const current = face.model?.current?.()
    currentProvider = textOf(current?.provider)
    currentModel = textOf(current?.model)
    currentEffort = textOf(current?.reasoningEffort)
  } catch {
    return { status: 'unavailable', reason: 'model-state-unreadable' }
  }
  const desired = desiredSelection(ctx, settings, runtime, sessionId, currentProvider)
  if (desired.kind === 'none') return { status: 'unchanged' }
  if (desired.kind === 'unavailable') return desired.reason === 'unknown-group' ? { status: 'unknown-group', reason: desired.reason } : { status: 'unavailable', reason: desired.reason }
  if (sameSelection({ provider: currentProvider, model: currentModel, effort: currentEffort }, desired.selection)) return { status: 'unchanged' }
  try {
    if (session !== undefined) selecting.add(session)
    select.call(face.model, desired.selection)
    if (session !== undefined) {
      if (groupIdOfTwinRoute(desired.selection.provider) !== undefined) applied.add(session)
      else applied.delete(session)
    }
  } catch (cause) {
    return { status: 'unavailable', reason: cause instanceof Error ? cause.message : String(cause) }
  } finally {
    if (session !== undefined) selecting.delete(session)
  }
  return { status: 'applied' }
}

/** The provider a live agent runs, or '' when it is not readable. */
function agentProviderOf(agent: AgentFace | undefined): string {
  try {
    return textOf(agent?.model?.current?.()?.provider)
  } catch {
    return ''
  }
}

/**
 * Record which session's group the deployment-wide memory route follows.
 *
 * `dsh-prime-memory` owns one live route for the whole process, so a dialog
 * switch cannot be per session; the contract shipped here is "the group switched
 * to most recently". The provider decides how that group resolves: the agent's
 * live route once it moved, else the stored home, else whatever the session last
 * ran, and `''` for a cold session (a stored group resolves without a provider).
 * @param ctx - the Host context.
 * @param settings - live Model Switch settings.
 * @param sessionId - the session the switch happened in.
 * @param agent - that session's live agent, when mounted.
 * @param session - the session object, when the Host still has it.
 */
function recordMemoryTarget(
  ctx: Context,
  settings: ModelSwitchSettings | undefined,
  sessionId: string,
  groupId: string,
  agent: AgentFace | undefined,
  session: object | undefined,
): void {
  const provider = agentProviderOf(agent)
    || textOf(settings?.sessionGroupState?.[sessionId]?.home?.provider)
    || (session === undefined ? '' : lastUsedProviderOf(ctx, session))
  noteMemoryRouteTarget(sessionId, provider, groupId)
  try {
    (ctx as unknown as { emit?: (name: string) => void }).emit?.('model-switch/memory-route-target')
  } catch { /* a host without emit keeps the recorded target for the next pass */ }
}

/**
 * Answer one `switch-group` request: the client has already written the
 * session's state, and this applies it to the live agent at once when there is
 * one. The block decision is re-priced here, because the session's context may
 * have grown since the menu was opened.
 * @param ctx - the Host context.
 * @param settings - live Model Switch settings.
 * @param runtime - the group-route registry.
 * @param request - the untrusted request body: `{ sessionId, groupId }`.
 * @returns what happened.
 */
export async function answerSwitchGroup(
  ctx: Context,
  settings: ModelSwitchSettings | undefined,
  runtime: GroupProviderRuntime,
  request: unknown,
): Promise<GroupApplyResult> {
  const body = (request !== null && typeof request === 'object' ? request : {}) as { sessionId?: unknown; groupId?: unknown }
  const sessionId = textOf(body.sessionId)
  const groupId = textOf(body.groupId)
  if (sessionId === '') return { status: 'unavailable', reason: 'no-session' }
  if (groupId !== '' && configGroupOf(settings?.configGroups, groupId) === undefined) return { status: 'unknown-group', reason: 'unknown-group' }
  const view = await answerConfigGroupView(ctx, settings, runtime, { sessionId })
  const option = view.groups.find(row => row.id === groupId)
  if (option === undefined) return { status: 'unknown-group', reason: 'unknown-group' }
  if (option.blocked !== undefined && option.blocked !== 'already-active') return { status: 'blocked', reason: option.detail ?? option.blocked }
  // Entering a group on purpose clears a previous "the user picked a model" mark.
  const session = sessionObjectOf(ctx, sessionId)
  if (session !== undefined) left.delete(session)
  const agent = agentOf(ctx, sessionId)
  const result = agent === undefined ? { status: 'queued' as const } : applyAgentGroup(ctx, settings, runtime, agent)
  recordMemoryTarget(ctx, settings, sessionId, groupId, agent, session)
  return result
}

/** What one release attempt did. */
export type GroupReleaseStatus =
  /** The session's stored group was removed. */
  | 'released'
  /** The session had no stored group to remove. */
  | 'absent'
  /** The stored group pins no main model: an ordinary provider is its normal state, so nothing was written. */
  | 'kept'
  /** The state could not be read or written; `reason` says what. */
  | 'unavailable'

/** One release attempt's outcome. */
export interface GroupReleaseResult {
  readonly status: GroupReleaseStatus
  readonly reason?: string
}

/** The settings seam one release writes through. */
interface SettingsFormsFace {
  update?(name: string, patch: unknown, expectedRevision?: number): Promise<void>
}

/** The durable entry list a settings write patches back. */
function sessionGroupEntries(settings: ModelSwitchSettings | undefined): SessionGroupStateEntry[] {
  return Object.entries(settings?.sessionGroupState ?? {}).map(([session, row]) => ({
    session,
    groupId: row.groupId,
    homeProvider: row.home?.provider ?? '',
    homeModel: row.home?.model ?? '',
    homeReasoningEffort: row.home?.reasoningEffort ?? '',
  }))
}

/**
 * The live settings, falling back to the caller's view.
 *
 * Both write paths below derive a whole table from what they read, and the caller's
 * view is a snapshot: another session switching or releasing between that read and
 * this write would be overwritten by the restart of the older table.
 * @param ctx - the Host context.
 * @param fallback - the settings the caller already holds.
 * @returns the freshest readable settings.
 */
function liveSettingsOf(ctx: Context, fallback: ModelSwitchSettings | undefined): ModelSwitchSettings | undefined {
  try {
    const service = ctx.get('modelSwitch', false) as { currentSettings?: () => ModelSwitchSettings | undefined } | undefined
    return service?.currentSettings?.() ?? fallback
  } catch {
    return fallback
  }
}

/** Sessions whose stored group is being dropped right now, so events never stack writes. */
const droppingGroups = new Set<string>()

/**
 * Drop one session's stored group without asking the release policy.
 *
 * Used when the Host itself observed the user leaving (an official `model/selection`
 * on another supplier): the decision is already made, only the durable write is
 * left. `left` alone would not survive a restart or a hot reload, and the stale
 * entry would put the session back into the group on the next agent event.
 * @param ctx - the Host context.
 * @param settings - live Model Switch settings (read again by the caller on retry).
 * @param sessionId - the session whose entry is removed.
 * @returns Whether the entry was written away.
 */
async function dropStoredGroup(ctx: Context, settings: ModelSwitchSettings | undefined, sessionId: string): Promise<boolean> {
  if (settings?.sessionGroupState?.[sessionId] === undefined) return false
  if (droppingGroups.has(sessionId)) return false
  droppingGroups.add(sessionId)
  try {
    const next = dropSessionGroupState(sessionGroupEntries(liveSettingsOf(ctx, settings)), sessionId)
    const forms = serviceOf<SettingsFormsFace>(ctx, 'settings')
    if (typeof forms?.update !== 'function') return false
    await forms.update(MODEL_SWITCH_CONFIG_ID, { sessionGroupState: next })
    return true
  } catch (cause) {
    ctx.logger?.debug?.('model-switch: failed to drop a stored configuration group: ' + (cause instanceof Error ? cause.message : String(cause)))
    return false
  } finally {
    droppingGroups.delete(sessionId)
  }
}

/**
 * Forget one session's stored group.
 *
 * The official model seat cannot resolve a hidden route, so a user who picks a
 * model there has left the group without the switcher knowing. The client asks
 * for this write instead of making it: its own settings snapshot can be older
 * than the state (another window, a script or a TUI wrote it), while here the
 * read and the write are both against the live settings. Other sessions keep
 * their state; the session is also marked as having left, so a state that
 * reappears cannot be applied before the user enters a group again.
 * @param ctx - the Host context.
 * @param settings - live Model Switch settings.
 * @param request - the untrusted request body: `{ sessionId }`.
 * @returns what happened.
 */
export async function releaseStoredGroup(
  ctx: Context,
  settings: ModelSwitchSettings | undefined,
  request: unknown,
): Promise<GroupReleaseResult> {
  const body = (request !== null && typeof request === 'object' ? request : {}) as { sessionId?: unknown; provider?: unknown }
  const sessionId = textOf(body.sessionId)
  const nextProvider = textOf(body.provider)
  if (sessionId === '') return { status: 'unavailable', reason: 'no-session' }
  const stored = settings?.sessionGroupState?.[sessionId]
  if (stored === undefined || stored.groupId === '') return { status: 'absent' }
  // A group that pins no main model stays on the ordinary provider, so a fresh
  // pick of the SAME supplier is not leaving it. Switching the main model to
  // another supplier does leave it: that supplier's default group is the new
  // home. The shared policy also decides this on the client; the Host must
  // honour the same rule here instead of keeping every routes-only pick.
  const group = configGroupOf(settings?.configGroups, stored.groupId)
  if (group !== undefined && group.main === undefined) {
    if (nextProvider === '' || groupIdOfTwinRoute(nextProvider) !== undefined) return { status: 'kept' }
    if (!shouldReleaseGroupOnPick(stored, group, nextProvider)) return { status: 'kept' }
  }
  const next = dropSessionGroupState(sessionGroupEntries(liveSettingsOf(ctx, settings)), sessionId)
  const forms = serviceOf<SettingsFormsFace>(ctx, 'settings')
  if (typeof forms?.update !== 'function') return { status: 'unavailable', reason: 'settings-seam-missing' }
  try {
    await forms.update(MODEL_SWITCH_CONFIG_ID, { sessionGroupState: next })
  } catch (cause) {
    return { status: 'unavailable', reason: cause instanceof Error ? cause.message : String(cause) }
  }
  const session = sessionObjectOf(ctx, sessionId)
  if (session !== undefined) left.add(session)
  return { status: 'released' }
}

/**
 * Apply stored groups as agents come and go.
 *
 * Both listeners are the ones the official compaction engine already uses, so
 * they fire for every agent in the process. Applying is idempotent: an agent
 * that already matches its state is left alone.
 */
export function installSessionGroupApply(
  ctx: Context,
  readSettings: () => ModelSwitchSettings | undefined,
  runtime: GroupProviderRuntime,
): void {
  const apply = (agent: unknown): void => {
    try {
      applyAgentGroup(ctx, readSettings(), runtime, agent)
    } catch (cause) {
      ctx.logger.warn('model-switch: failed to apply a stored configuration group')
      ctx.logger.warn(cause)
    }
  }
  // Warm the durable read once, so the first session event already reads through
  // the awaited registration handle instead of the deprecated registry read.
  void prepareModelSelectionProjection(ctx)
  const on = ctx.on.bind(ctx) as unknown as (
    event: string,
    handler: (payload: { agent?: unknown }, next?: () => unknown) => unknown,
  ) => unknown
  on('agent/status', payload => { apply(payload?.agent) })
  on('agent/pre-step', (payload, next) => {
    apply(payload?.agent)
    return typeof next === 'function' ? next() : undefined
  })
  const onSession = ctx.on.bind(ctx) as unknown as (
    event: string,
    handler: (session: unknown, event: unknown) => void,
  ) => unknown
  onSession('session/event', (session, event) => {
    if (session === null || typeof session !== 'object') return
    if (selecting.has(session)) return
    const record = event !== null && typeof event === 'object' ? (event as { type?: unknown; data?: unknown }) : undefined
    if (record?.type !== 'model/selection') return
    const data = record.data !== null && typeof record.data === 'object' ? (record.data as { provider?: unknown; model?: unknown }) : undefined
    const provider = textOf(data?.provider)
    const model = textOf(data?.model)
    if (provider === '' || model === '') return
    const sessionId = textOf((session as { id?: unknown }).id)
    if (sessionId === '') return
    const settings = readSettings()
    const state = settings?.sessionGroupState?.[sessionId]
    if (state === undefined || state.groupId === '') return
    const group = configGroupOf(settings?.configGroups, state.groupId)
    // Leaving is both a process mark and a durable write: the mark alone covers
    // this process only, and the stored entry is what puts the session back into
    // the group after a restart, a hot reload or another client.
    const leave = (): void => {
      left.add(session)
      void dropStoredGroup(ctx, settings, sessionId)
    }
    if (group?.main === undefined) {
      // A routes-only group follows the supplier the session ran before entering
      // it. A pick on another supplier is the user leaving; the same supplier
      // keeps the capabilities routed through the group.
      if (group === undefined) return
      const home = (state.home?.provider ?? '').trim()
      if (home !== '') {
        if (provider === home) return
        leave()
        return
      }
      // Entered before a home was recorded. The provider this session last ran on
      // stands in for it: a pick on that supplier is a model change inside the
      // same group, while any other supplier means the main provider changed —
      // and that supplier's default group is the session's new home, which is the
      // picker state the user reported as stuck on an older group.
      const previous = lastUsedProviderOf(ctx, session)
      if (previous === '' || previous === provider) return
      leave()
      return
    }
    // Still the group's own route (or its vision twin): nothing left the group.
    if (groupIdOfTwinRoute(provider) === group.groupId) return
    // Only a session that actually ran on the group's route can leave it; a
    // queued cold session must still get its group on the first step.
    if (!applied.has(session) && groupIdOfTwinRoute(lastUsedProviderOf(ctx, session)) !== group.groupId) return
    leave()
  })
}
