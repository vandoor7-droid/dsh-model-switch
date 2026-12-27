/**
 * Host side of the group switcher.
 *
 * The browser cannot price a switch on its own: the catalog it sees carries no
 * real capacity, and the session's measured context lives on the Host. So this
 * module answers the switcher's question (`groups`) with the same inputs the
 * official compaction engine prices from — `session.requestHeader().config` for
 * the session's route, `ctx.tokenMeter.measure()` for its usage, and the
 * compaction row's stored config for the pressure policy (headroom, threshold
 * ratio, retention, incl. a `modelPolicies` override for that exact route) — and
 * leaves the *write* to the client's revision-fenced settings form, exactly as
 * the provider-group card already does.
 *
 * Every read is optional and never throws: a deployment without the meter or the
 * llm service still lists its groups, just without window numbers, and a group
 * whose capacity is unknown — or whose narrowing the engine would reject — stays
 * selectable without advertising a window rather than silently blocked.
 * @module
 */

import { compactionUsesWholeWindow } from './compatibility.js'
import type { Context } from '@deepseek-ai/cordis'
import { type GroupOption, type GroupSwitchView } from './group-switch.js'
import { narrowContextWindow, resolveEnginePolicy, type RouteCapacity } from './context-window-sync.js'
import { forwardedConfig, officialCompactionEntry } from './compaction.js'
import type { ModelSwitchSettings } from './host-settings.js'
import { groupIdsOf, groupLabelOf, groupOfId } from './provider-group.js'
// Shared with the plan-document endpoint: one definition of each reader.
import { optionalService as optional, recordOf, textOf } from './rpc-payload.js'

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
  const header = headerOf(session)
  // The client sends the provider when it knows it; otherwise the Session's own
  // request header names it, which is the same source the engine routes by.
  const provider = textOf(body?.['provider']) === '' ? header.provider : textOf(body?.['provider'])
  if (provider === '') return { provider: '', activeId: '', groups: [] }
  const used = usedTokensOf(ctx, session)
  const main = await sessionCapacity(ctx, session)
  // The engine prices its budgets from the row's own config merged for the exact
  // route it is asked about; using a different recipe would let the switcher
  // advertise a window the engine would then reject with TargetPressureConfigError.
  const policy = resolveEnginePolicy(officialConfig(ctx), header.provider, header.model, compactionUsesWholeWindow())
  const ids = groupIdsOf(settings?.providerGroups, settings?.providerGroupExtras, provider)
  const pin = sessionId === '' ? undefined : settings?.sessionGroupPins?.[sessionId]
  const pinned = pin !== undefined && pin.provider === provider ? pin.groupId : ''
  // A group deleted from the settings must not stay reported as the active one:
  // the pin outlives the row, so the active id is only what the provider still lists.
  const activeId = ids.includes(pinned) ? pinned : ''
  const groups: GroupOption[] = []
  for (const id of ids) {
    const label = groupLabelOf(settings?.providerGroupExtras, provider, id)
    const active = id === activeId
    const compact = await compactCapacity(ctx, settings, provider, id)
    const decision = compact === undefined ? undefined : narrowContextWindow(main, compact, policy)
    const windowTokens = decision?.kind === 'narrowed' ? decision.contextWindow : undefined
    if (active) {
      // The active row reports the window it actually runs: that is the budget
      // the engine prices, so it is the number worth showing next to the name.
      groups.push({
        id,
        label,
        active: true,
        ...(windowTokens === undefined ? {} : { windowTokens }),
        blocked: 'already-active' as const,
      })
      continue
    }
    if (compact === undefined) {
      // Nothing to compare against: the target cannot narrow the window, so it
      // stays selectable and the menu says so instead of hiding the group.
      groups.push(main === undefined ? { id, label, active: false } : { id, label, active: false, blocked: 'no-window' })
      continue
    }
    if (windowTokens === undefined) {
      groups.push({ id, label, active: false })
      continue
    }
    // The switch blocks on the threshold the engine will ACTUALLY price (window
    // fraction capped by the headroom-burdened budget), not a bare ratio guess.
    const over = used !== undefined && decision !== undefined && decision.kind === 'narrowed' && used >= decision.thresholdTokens
    groups.push({ id, label, active: false, windowTokens, ...(over ? { blocked: 'over-threshold' as const } : {}) })
  }
  return { provider, activeId, groups }
}

/** The official compaction row's stored config, or undefined when the row is absent. */
function officialConfig(ctx: Context): Parameters<typeof resolveEnginePolicy>[0] {
  try {
    const loader = optional<Parameters<typeof officialCompactionEntry>[0]>(ctx, 'loader')
    const entry = officialCompactionEntry(loader ?? undefined)
    return entry === undefined ? undefined : forwardedConfig(entry)
  } catch {
    return undefined
  }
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
