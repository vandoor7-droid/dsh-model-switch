/**
 * Host side of the group switcher.
 *
 * The browser cannot price a switch on its own: the catalog it sees carries no
 * real capacity, and the session's measured context lives on the Host. So this
 * module answers the switcher's question (`groups`) using the same two sources
 * the official compaction engine uses — `session.requestHeader().config` for the
 * session's route and `ctx.tokenMeter.measure()` for its usage — and leaves the
 * *write* to the client's revision-fenced settings form, exactly as the
 * provider-group card already does.
 *
 * Every read is optional and never throws: a deployment without the meter or the
 * llm service still lists its groups, just without window numbers, and a group
 * whose capacity is unknown stays selectable rather than silently blocked.
 * @module
 */

import type { Context } from '@deepseek-ai/cordis'
import { GROUP_SWITCH_THRESHOLD_RATIO, type GroupOption, type GroupSwitchView } from './group-switch.js'
import { narrowContextWindow, type RouteCapacity } from './context-window-sync.js'
import type { ModelSwitchSettings } from './host-settings.js'
import { groupIdsOf, groupLabelOf, groupOfId } from './provider-group.js'

/** The slice of `ctx.llm` this module calls. */
interface CapacityFace {
  resolveModelInfo(provider: string, model: string, signal?: AbortSignal): Promise<{
    readonly context?: { readonly contextWindow: number }
    readonly defaultMaxTokens?: number
  }>
}

/** The slice of `ctx.tokenMeter` this module calls. */
interface MeterFace {
  measure(session: unknown): { readonly totalTokens: number }
}

/** The slice of a Session this module reads. */
interface SessionFace {
  requestHeader?(): { readonly config?: { readonly provider?: unknown; readonly model?: unknown } } | undefined
}

/** The slice of `ctx.sessions` this module calls. */
interface SessionsFace {
  get?(id: string): unknown
}

/**
 * Answer the switcher for one session.
 *
 * @param ctx - the row's context.
 * @param settings - live Model Switch settings, when reachable.
 * @param request - the untrusted payload from the client: `{ sessionId, provider }`.
 * @returns the view; empty when the payload names no provider.
 */
export async function answerGroupView(
  ctx: Context,
  settings: ModelSwitchSettings | undefined,
  request: unknown,
): Promise<GroupSwitchView> {
  const body = recordOf(request)
  const sessionId = textOf(body?.['sessionId'])
  const session = sessionOf(ctx, sessionId)
  // The client sends the provider when it knows it; otherwise the Session's own
  // request header names it, which is the same source the engine routes by.
  const provider = textOf(body?.['provider']) === '' ? headerOf(session).provider : textOf(body?.['provider'])
  if (provider === '') return { provider: '', activeId: '', groups: [] }
  const used = usedTokensOf(ctx, session)
  const main = await sessionCapacity(ctx, session)
  const ids = groupIdsOf(settings?.providerGroups, settings?.providerGroupExtras, provider)
  const pin = sessionId === '' ? undefined : settings?.sessionGroupPins?.[sessionId]
  const activeId = pin !== undefined && pin.provider === provider ? pin.groupId : ''
  const groups: GroupOption[] = []
  for (const id of ids) {
    const label = groupLabelOf(settings?.providerGroupExtras, provider, id)
    if (id === activeId) {
      groups.push({ id, label, active: true, blocked: 'already-active' })
      continue
    }
    const compact = await compactCapacity(ctx, settings, provider, id)
    if (compact === undefined) {
      // Nothing to compare against: the target cannot narrow the window, so it
      // stays selectable and the menu says so instead of hiding the group.
      groups.push(main === undefined ? { id, label, active: false } : { id, label, active: false, blocked: 'no-window' })
      continue
    }
    const narrowed = narrowContextWindow(main, compact, 0)
    if (narrowed.kind === 'kept') {
      groups.push({ id, label, active: false })
      continue
    }
    const threshold = Math.floor(narrowed.contextWindow * GROUP_SWITCH_THRESHOLD_RATIO)
    const over = used !== undefined && used >= threshold
    groups.push({
      id,
      label,
      active: false,
      windowTokens: narrowed.contextWindow,
      ...(over ? { blocked: 'over-threshold' as const } : {}),
    })
  }
  return { provider, activeId, groups }
}

/** The session behind one id, when the service and the session both exist. */
function sessionOf(ctx: Context, sessionId: string): SessionFace | undefined {
  if (sessionId === '') return undefined
  const sessions = optional<SessionsFace>(ctx, 'sessions')
  try {
    return sessions?.get?.(sessionId) as SessionFace | undefined
  } catch {
    return undefined
  }
}

/** The session route's own capacity, from the header the engine itself prices. */
async function sessionCapacity(ctx: Context, session: SessionFace | undefined): Promise<RouteCapacity | undefined> {
  const header = headerOf(session)
  if (header.provider === '' || header.model === '') return undefined
  return capacityOf(ctx, header.provider, header.model)
}

/** The route the Session's own request header names, or blanks when it has none. */
function headerOf(session: SessionFace | undefined): { provider: string; model: string } {
  let config: { readonly provider?: unknown; readonly model?: unknown } | undefined
  try {
    config = session?.requestHeader?.()?.config
  } catch {
    config = undefined
  }
  return { provider: textOf(config?.provider), model: textOf(config?.model) }
}

/** One group's compaction-model capacity. */
async function compactCapacity(
  ctx: Context,
  settings: ModelSwitchSettings | undefined,
  provider: string,
  groupId: string,
): Promise<RouteCapacity | undefined> {
  const group = groupOfId(settings?.providerGroups, settings?.providerGroupExtras, provider, groupId)
  const owner = textOf(group?.compactProvider)
  const model = textOf(group?.compactModel)
  if (owner === '' || model === '') return undefined
  return capacityOf(ctx, owner, model)
}

/** One route's capacity, or undefined when the service, owner or model is absent. */
async function capacityOf(ctx: Context, provider: string, model: string): Promise<RouteCapacity | undefined> {
  const llm = optional<CapacityFace>(ctx, 'llm')
  if (llm === undefined) return undefined
  try {
    const info = await llm.resolveModelInfo(provider, model)
    if (info.context === undefined) return undefined
    return typeof info.defaultMaxTokens === 'number'
      ? { contextWindow: info.context.contextWindow, reservedCompletionTokens: info.defaultMaxTokens }
      : { contextWindow: info.context.contextWindow }
  } catch {
    return undefined
  }
}

/** The session's measured context, when the meter can price it. */
function usedTokensOf(ctx: Context, session: SessionFace | undefined): number | undefined {
  if (session === undefined) return undefined
  const meter = optional<MeterFace>(ctx, 'tokenMeter')
  if (meter === undefined) return undefined
  try {
    const measured = meter.measure(session)
    return Number.isFinite(measured.totalTokens) ? measured.totalTokens : undefined
  } catch {
    return undefined
  }
}

/** Read one optional service without throwing on a context that lacks it. */
function optional<T>(ctx: Context, name: string): T | undefined {
  try {
    return ctx.get(name as never, false) as T | undefined
  } catch {
    return undefined
  }
}

/** A trimmed string, or '' for anything else. */
function textOf(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** A plain record view of an untrusted payload, or undefined. */
function recordOf(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined
}
