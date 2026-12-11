/**
 * Locate the plan document a reviewed Plan left in this session's own event log.
 *
 * Arming a Plan as a goal used to put either the plan's whole text or only a
 * `dsh-resource://plan/...` address into the goal objective. The address is
 * resolved by the *browser* (ui-plan pages the session log client-side), so the
 * model could not read it at all; the whole text is re-injected into every goal
 * round by the round driver, so a long plan was re-billed each round and
 * eventually hit a model-side length limit. That is why the body-in-objective
 * shape was rejected once before.
 *
 * The durable, Host-readable middle ground is the session log itself:
 * `exit_plan_mode` is a logged tool call, so `ctx.sessionQuery` can find its seq
 * and the model can read it back with the shipped `session_event_read` tool.
 * This module only answers "is that read possible, and at which seq"; it never
 * writes.
 *
 * @module
 */

import type { Context } from '@deepseek-ai/cordis'
import { optionalService, recordOf, textOf } from './rpc-payload.js'
import type { PlanEventPointer } from './plan-pointer.js'

/** Tool whose logged call carries the plan document under review. */
export const PLAN_TOOL = 'exit_plan_mode'

/** Event type of a logged tool call; a result event never carries the arguments. */
const TOOL_CALL_EVENT = 'tool/call'

/** How many hits to ask for: the newest plan call wins, so a small page is enough. */
const SEARCH_LIMIT = 8

/** The slice of `ctx.sessionQuery` this module reads. */
interface SessionQueryFace {
  searchEvents?(request: unknown, exec?: { signal?: AbortSignal }): Promise<unknown>
  readEvent?(request: unknown, signal?: AbortSignal): Promise<unknown>
}


/**
 * Newest tool-call seq on one event-search page.
 *
 * The search is relevance-ranked, so the newest call is not necessarily the
 * first hit; a session that ran plan mode twice must point the goal at the later
 * plan rather than at whichever hit ranked highest.
 * @param page - an untrusted event-search page.
 * @returns the highest safe-integer seq, or undefined when none is usable.
 */
export function newestPlanCallSeq(page: unknown): number | undefined {
  const items = (page as { items?: unknown } | undefined)?.items
  if (!Array.isArray(items)) return undefined
  let newest: number | undefined
  for (const item of items) {
    const seq = (item as { seq?: unknown } | undefined)?.seq
    if (typeof seq !== 'number' || !Number.isSafeInteger(seq) || seq < 0) continue
    if (newest === undefined || seq > newest) newest = seq
  }
  return newest
}

/**
 * Resolve whether this session's plan can be read from its own event log.
 *
 * Every failure (no session id, no sessionQuery service, a storage error, an
 * empty search, a refused read) answers readable: false instead of throwing: the
 * card still arms the goal, and its objective then falls back to a search-based
 * pointer.
 * @param ctx - the row's context.
 * @param payload - the untrusted client payload, carrying sessionId.
 * @returns the pointer, with the seq only when the read is known to work.
 */
export async function resolvePlanEvent(ctx: Context, payload: unknown): Promise<PlanEventPointer> {
  const sessionId = textOf(recordOf(payload)?.['sessionId'])
  if (sessionId === '') return { readable: false }
  const query = optionalService<SessionQueryFace>(ctx, 'sessionQuery')
  if (query?.searchEvents === undefined || query.readEvent === undefined) return { readable: false }
  let seq: number | undefined
  try {
    const page = await query.searchEvents({
      sessionId,
      query: PLAN_TOOL,
      filters: [{ kind: 'type', values: [TOOL_CALL_EVENT] }],
      limit: SEARCH_LIMIT,
    })
    seq = newestPlanCallSeq(page)
  } catch {
    return { readable: false }
  }
  if (seq === undefined) return { readable: false }
  try {
    // A seq the index knows but the read path cannot open would send the round
    // driver to a dead pointer, so the read is proved before it is offered.
    await query.readEvent({ sessionId, seq })
  } catch {
    return { readable: false }
  }
  return { readable: true, seq }
}
