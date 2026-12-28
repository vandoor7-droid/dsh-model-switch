/**
 * Recording and applying a session's manual capability-group selection.
 *
 * Entering or leaving a manual group never changes the session's main model on
 * an ordinary provider: `sessionGroupState` is the first capability-route layer
 * resolved by `session-route.ts` on every call. Legacy sessions that still run
 * on an `ms-<group>` twin route are migrated back to a recoverable ordinary
 * model through `agent.model.select` (or flagged for manual re-selection when
 * no ordinary source pair is recoverable).
 *
 * @module
 */

import type { Context } from '@deepseek-ai/cordis'
import type { Session } from '@deepseek-ai/dsh-session'
import { configGroupOf, dropSessionGroupState, type ConfigGroup, type SessionGroupHome, type SessionGroupStateEntry } from './config-group.js'
import { MODEL_SWITCH_CONFIG_ID } from './client-contract.js'
import { groupIdOfTwinRoute } from './twin-route.js'
import type { GroupProviderRuntime } from './twin-adapter.js'
import { answerConfigGroupView } from './config-group-view.js'
import type { ModelSwitchSettings } from './host-settings.js'
import { modelSelectionStateOf, prepareModelSelectionProjection, sessionProviderOf } from './session-route.js'
import { noteMemoryRouteTarget, resetMemoryRouteTarget } from './memory-route-target.js'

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

/**
 * The ordinary supplier a manual group was selected on, for cross-supplier release.
 * `state.home.provider` is the recorded origin; legacy entries without one fall
 * back to the last consumed request's supplier, then the request header.
 */
function originProviderOf(ctx: Context, sessionId: string, sessionFallback: object | undefined, state: { home?: { provider?: unknown } }): string {
  const fromHome = textOf(state.home?.provider)
  if (fromHome !== '') return fromHome
  const session = sessionObjectOf(ctx, sessionId) ?? sessionFallback
  if (session === undefined) return ''
  const last = lastUsedProviderOf(ctx, session)
  if (last !== '' && groupIdOfTwinRoute(last) === undefined) return last
  const header = textOf(sessionProviderOf(ctx, session as unknown as Session))
  return header !== '' && groupIdOfTwinRoute(header) === undefined ? header : ''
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
  void ctx
  void runtime
  // Ordinary provider routes never move on a group switch or state reconcile.
  const aliasId = groupIdOfTwinRoute(currentProvider)
  if (aliasId === undefined) return { kind: 'none' }
  const state = settings?.sessionGroupState?.[sessionId]
  // Legacy sessions recorded on an ms-<group> alias are migrated back to an
  // ordinary model only when the exact source pair is recoverable. Otherwise
  // leave the selection untouched and ask the user to re-select a model.
  const ordinary = (candidate: SessionGroupHome | undefined): GroupSelection | undefined => {
    if (candidate === undefined) return undefined
    const provider = textOf(candidate.provider)
    const model = textOf(candidate.model)
    if (provider === '' || model === '' || groupIdOfTwinRoute(provider) !== undefined) return undefined
    const effort = textOf(candidate.reasoningEffort)
    return effort === '' ? { provider, model } : { provider, model, reasoningEffort: effort }
  }
  const aliasGroup = configGroupOf(settings?.configGroups, aliasId)
  const selectedGroup = state?.groupId ? configGroupOf(settings?.configGroups, state.groupId) : undefined
  const mainCandidate = (group: ConfigGroup | undefined): SessionGroupHome | undefined => group?.main
  const home =
    (state?.groupId === '' ? ordinary(state?.home) : undefined) ??
    ordinary(mainCandidate(selectedGroup)) ??
    ordinary(mainCandidate(aliasGroup)) ??
    ordinary(state?.groupId !== '' ? state?.home : undefined)
  if (home === undefined) return { kind: 'unavailable', reason: 'needs-model-reselect' }
  return { kind: 'target', selection: home }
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
  const session = face.session !== null && typeof face.session === 'object' ? (face.session as object) : undefined
  let currentProvider = ''
  let currentModel = ''
  let currentEffort = ''
  try {
    const current = face.model?.current?.()
    currentProvider = textOf(current?.provider)
    currentModel = textOf(current?.model)
    currentEffort = textOf(current?.reasoningEffort)
  } catch {
    return { status: 'unchanged' }
  }
  const desired = desiredSelection(ctx, settings, runtime, sessionId, currentProvider)
  if (desired.kind === 'none') return { status: 'unchanged' }
  const select = face.model?.select
  if (typeof select !== 'function') return { status: 'unavailable', reason: 'select-unavailable' }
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
  // Entering or clearing a group never rewrites the session's main model; it
  // only selects the first capability-route layer (or automatic mode).
  const session = sessionObjectOf(ctx, sessionId)
  if (session !== undefined) left.delete(session)
  const agent = agentOf(ctx, sessionId)
  const agentProvider = agentProviderOf(agent)
  if (groupId === '') {
    resetMemoryRouteTarget()
    try { (ctx as unknown as { emit?: (name: string) => void }).emit?.('model-switch/memory-route-target') } catch {}
  } else {
    recordMemoryTarget(ctx, settings, sessionId, groupId, agent, session)
  }
  // Only a legacy ms- alias session still needs a model selection (recovery to
  // its recorded ordinary model). On ordinary routes applyAgentGroup is a no-op.
  if (agentProvider !== '' && groupIdOfTwinRoute(agentProvider) !== undefined) {
    return applyAgentGroup(ctx, settings, runtime, agent)
  }
  void agent
  return { status: 'applied' }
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
  // Manual groups stay selected across model changes on the same supplier and
  // release back to automatic mode on a cross-supplier pick, regardless of any
  // legacy main fields still stored on the group.
  if (nextProvider === '' || groupIdOfTwinRoute(nextProvider) !== undefined) return { status: 'kept' }
  const origin = originProviderOf(ctx, sessionId, undefined, stored)
  if (origin !== '' && origin === nextProvider) return { status: 'kept' }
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
  resetMemoryRouteTarget()
  try { (ctx as unknown as { emit?: (name: string) => void }).emit?.('model-switch/memory-route-target') } catch {}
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
    if (groupIdOfTwinRoute(provider) !== undefined) return
    // Manual groups stay on a same-supplier model pick and release to automatic
    // selection on a cross-supplier pick; leaving never changes the main model.
    const origin = originProviderOf(ctx, sessionId, session as object, state)
    if (origin === '' || origin !== provider) {
      left.add(session)
      void dropStoredGroup(ctx, settings, sessionId)
    }
  })
}
