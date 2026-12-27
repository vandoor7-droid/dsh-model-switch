/**
 * The global-group switch view: what a session can switch to, and why not.
 *
 * One row is the session's own default (the blank id, back to the provider's
 * default group), one row per configured global group. A group whose route is
 * not registered is listed as unavailable with the reason the runtime reports,
 * so a broken seam is visible instead of being a switch that silently does
 * nothing. A group whose declared window is already below the session's
 * measured context is blocked until the session is compacted.
 *
 * The pure function is browser-safe and shared with the client; the host
 * wrapper adds the live facts (measured tokens, route state, capacities).
 *
 * @module
 */

import type { Context } from '@deepseek-ai/cordis'
import { configGroupOf, type ConfigGroup } from './config-group.js'
import { groupIdOfTwinRoute } from './twin-route.js'
import { routesOnlyGroupApplies } from './group-pick-policy.js'
import { sessionProviderOf } from './session-route.js'
import type { GroupProviderRuntime } from './twin-adapter.js'
import type { ModelSwitchSettings } from './host-settings.js'
import type { EffectiveContextPlan } from './context-window-sync.js'

/** Why one row cannot be chosen right now. */
export type GroupSwitchBlock = 'already-active' | 'over-threshold' | 'unavailable' | 'no-window'

/** One switchable row. */
export interface GroupOption {
  /** Blank for the session's default; otherwise the global group id. */
  readonly id: string
  /** Display name; blank on the default row. */
  readonly label: string
  readonly active: boolean
  /** The window the group declares for its main model, when it declares one. */
  readonly windowTokens?: number
  readonly blocked?: GroupSwitchBlock
  /** Human-readable detail for a block, e.g. why a route is unavailable. */
  readonly detail?: string
  /** The source provider the group's main model belongs to, when it pins one. */
  readonly mainProvider?: string
  /** The source model id the group runs, when it pins one. */
  readonly mainModel?: string
}

/** The whole menu for one session. */
export interface GroupSwitchView {
  /** The provider the session currently runs; a group route while it is in a group. */
  readonly provider: string
  readonly activeId: string
  readonly groups: readonly GroupOption[]
  /** Host-priced effective window and trigger for this session, when available. */
  readonly effective?: EffectiveContextPlan | undefined
}

/** The settings slice the pure view reads. */
export interface ConfigGroupSwitchSettings {
  readonly configGroups?: readonly ConfigGroup[] | undefined
  readonly sessionGroupState?: Readonly<Record<string, { readonly groupId: string }>> | undefined
}

/** What a group's route declares, as far as the pure view is concerned. */
export interface GroupWindow {
  readonly contextWindow: number
  readonly thresholdTokens: number
}

/** The live facts the pure view cannot read itself. */
export interface ConfigGroupSwitchInput {
  /** The provider the session runs (a group route while it is in a group). */
  readonly provider: string
  readonly sessionId?: string | undefined
  /** The session's measured context, when the Host can price it. */
  readonly usedTokens?: number | undefined
  readonly windowOf?: ((groupId: string) => GroupWindow | undefined) | undefined
  /** Why one group's route is unavailable, when it is. */
  readonly unavailableOf?: ((groupId: string) => string | undefined) | undefined
}

/**
 * The group a session is in: its provider's group route when it runs on one,
 * else the group its stored state names when that group pins no main model
 * (entering such a group only swaps capability routes), else the default.
 */
export function activeGroupId(settings: ConfigGroupSwitchSettings | undefined, provider: string, sessionId?: string): string {
  const twin = groupIdOfTwinRoute(provider)
  if (twin !== undefined) return configGroupOf(settings?.configGroups, twin) === undefined ? '' : twin
  const state = sessionId === undefined ? undefined : settings?.sessionGroupState?.[sessionId]
  if (state === undefined || state.groupId === '') return ''
  const group = configGroupOf(settings?.configGroups, state.groupId)
  return group !== undefined && group.main === undefined && routesOnlyGroupApplies(state, provider) ? group.groupId : ''
}

/**
 * The source model a group runs.
 *
 * The group route keeps the source model id, so this is also what the wire
 * sees. The switcher shows it next to the group name: the official model seat
 * cannot resolve a hidden route and falls back to its placeholder.
 */
function mainOf(group: ConfigGroup): { readonly mainProvider?: string; readonly mainModel?: string } {
  return group.main === undefined ? {} : { mainProvider: group.main.provider, mainModel: group.main.model }
}

/** Build one session's menu. */
export function configGroupSwitchView(settings: ConfigGroupSwitchSettings | undefined, input: ConfigGroupSwitchInput): GroupSwitchView {
  const activeId = activeGroupId(settings, input.provider, input.sessionId)
  const groups: GroupOption[] = [{ id: '', label: '', active: activeId === '' }]
  for (const group of settings?.configGroups ?? []) {
    const label = group.label === '' ? group.groupId : group.label
    if (group.groupId === activeId) {
      const window = input.windowOf?.(group.groupId)
      groups.push({
        id: group.groupId,
        label,
        active: true,
        blocked: 'already-active',
        ...mainOf(group),
        ...(window === undefined ? {} : { windowTokens: window.contextWindow }),
      })
      continue
    }
    const unavailable = input.unavailableOf?.(group.groupId)
    if (unavailable !== undefined) {
      groups.push({ id: group.groupId, label, active: false, blocked: 'unavailable', detail: unavailable, ...mainOf(group) })
      continue
    }
    const window = input.windowOf?.(group.groupId)
    const over = window !== undefined && input.usedTokens !== undefined && input.usedTokens >= window.thresholdTokens
    groups.push({
      id: group.groupId,
      label,
      active: false,
      ...mainOf(group),
      ...(window === undefined ? {} : { windowTokens: window.contextWindow }),
      ...(over ? { blocked: 'over-threshold' as const } : {}),
    })
  }
  return { provider: input.provider, activeId, groups }
}

/**
 * Merge the Host menu with the menu the client can build by itself.
 *
 * The Host prices a switch, so its rows win: they carry the window, the block
 * and the route availability. Its snapshot can still predate a settings write —
 * a group saved a moment ago is absent there — so a row only the local view
 * knows is kept rather than dropped. Without this, a group saved a moment ago
 * could stay missing from the composer menu until a remount.
 * @param host - the Host answer, when one arrived.
 * @param local - the answer built from the client settings, always at least the default row.
 * @returns the union, or whichever side exists.
 */
export function mergeSwitchViews(
  host: GroupSwitchView | undefined,
  local: GroupSwitchView | undefined,
): GroupSwitchView | undefined {
  if (host === undefined) return local
  if (local === undefined) return host
  const merged = new Map<string, GroupOption>()
  for (const option of host.groups) merged.set(option.id, option)
  for (const option of local.groups) if (!merged.has(option.id)) merged.set(option.id, option)
  return {
    // A Host that names no provider answered nothing actionable; the local view
    // still knows which route this Session runs.
    provider: host.provider === '' ? local.provider : host.provider,
    activeId: host.activeId === '' && host.groups.every(option => !option.active) ? local.activeId : host.activeId,
    groups: [...merged.values()],
    ...((host.effective ?? local.effective) === undefined ? {} : { effective: host.effective ?? local.effective }),
  }
}

/** The slice of `ctx.sessions` the view reads. */
interface SessionFace {
  requestHeader?(): { readonly config?: { readonly provider?: unknown; readonly model?: unknown } } | undefined
}

/** The slice of `ctx.tokenMeter` the view reads. */
interface MeterFace {
  measure(session: unknown): { totalTokens: number }
}

/** A trimmed string from an untrusted field, or ''. */
function textOf(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** The session behind one id, when both the service and the session exist. */
function serviceOf<T>(ctx: Context, name: string): T | undefined {
  try {
    return (ctx as unknown as { get(name: string, strict?: boolean): unknown }).get(name, false) as T | undefined
  } catch {
    return undefined
  }
}

/** The session behind one id, when both the service and the session exist. */
function sessionOf(ctx: Context, sessionId: string): SessionFace | undefined {
  if (sessionId === '') return undefined
  try {
    return serviceOf<{ get?(id: string): SessionFace | undefined }>(ctx, 'sessions')?.get?.(sessionId)
  } catch {
    return undefined
  }
}

/** The session's measured context, when the meter can price it. */
function usedTokensOf(ctx: Context, session: SessionFace | undefined): number | undefined {
  if (session === undefined) return undefined
  try {
    const measured = serviceOf<MeterFace>(ctx, 'tokenMeter')?.measure(session)
    return measured !== undefined && Number.isFinite(measured.totalTokens) ? measured.totalTokens : undefined
  } catch {
    return undefined
  }
}

/** Human text for one route-skip reason. */
const SKIP_TEXT: Readonly<Record<string, string>> = {
  disabled: '全局配置组已在设置中关闭',
  'llm-unavailable': '宿主没有 llm 服务',
  'source-provider-missing': '主模型所属供应商未注册',
  'adapter-seam-missing': '宿主未暴露适配器注册表',
  'route-taken': '该路由名已被其他适配器占用',
  'registration-failed': '注册失败，见宿主日志',
}

/** What one request body may carry. */
export interface ConfigGroupSwitchRequest {
  readonly sessionId?: unknown
  readonly provider?: unknown
}

/**
 * Answer one `groups` request from the Host.
 * @param ctx - the Host context.
 * @param settings - live Model Switch settings.
 * @param runtime - the group-route registry.
 * @param request - the untrusted request body.
 * @returns the menu, priced against the session's live state.
 */
export async function answerConfigGroupView(
  ctx: Context,
  settings: ModelSwitchSettings | undefined,
  runtime: GroupProviderRuntime,
  request: unknown,
): Promise<GroupSwitchView> {
  const body = (request !== null && typeof request === 'object' ? request : {}) as ConfigGroupSwitchRequest
  const sessionId = textOf(body.sessionId)
  const session = sessionOf(ctx, sessionId)
  // Same source order the client already uses: the pending selection prices the
  // coming request, then the consumed selection, then the logged request, then
  // the caller's hint. A header that still names yesterday's supplier must not
  // keep the old group active after the user picked a new one.
  const provider = sessionProviderOf(ctx, session as never, textOf(body.provider)) ?? ''
  const windows = new Map<string, GroupWindow | undefined>()
  const unavailable = new Map<string, string | undefined>()
  for (const group of settings?.configGroups ?? []) {
    const status = runtime.statusOf(group.groupId)
    if (group.main !== undefined && status?.registered !== true) {
      unavailable.set(group.groupId, SKIP_TEXT[status?.reason ?? 'registration-failed'] ?? '路由不可用')
      continue
    }
    const capacity = await runtime.capacityOf(group.groupId)
    windows.set(group.groupId, capacity.kind === 'narrowed'
      ? { contextWindow: capacity.capacity.contextWindow, thresholdTokens: capacity.capacity.thresholdTokens }
      : undefined)
  }
  return configGroupSwitchView(settings, {
    provider,
    sessionId,
    usedTokens: usedTokensOf(ctx, session),
    windowOf: groupId => windows.get(groupId),
    unavailableOf: groupId => unavailable.get(groupId),
  })
}
