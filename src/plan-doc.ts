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
 * `exit_plan_mode` is a logged tool call, so its seq names a `session_event_read`
 * the model can perform. This module only answers "is that read possible, and at
 * which seq"; it never writes.
 *
 * The first resolver asked `ctx.sessionQuery.searchEvents`, which cannot work on
 * a Host that isolates that service into the session-search bundle: the search
 * never returns, and its tool (`session_event_search`) times out after 30s on a
 * large session. The log is read here instead — live events first, which costs
 * nothing because this process already sees them, then a bounded tail read for a
 * session that predates the tap.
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

/**
 * How far back the cold read looks.
 *
 * A plan call is recent by construction (the card arms the goal while the review
 * is on screen), and a whole-log read on a compacted session is the expensive
 * case this module exists to avoid. 4000 events covers a long turn.
 */
export const TAIL_WINDOW = 4000

/** The slice of a Session this module reads. */
interface SessionFace {
  readonly seq?: number
  readEvents?(fromSeq?: number, toSeqExclusive?: number): Promise<readonly unknown[]>
  snapshotEvents?(fromSeq?: number, toSeqExclusive?: number): readonly unknown[]
}

/** The slice of `ctx.sessions` this module reads. */
interface SessionsFace {
  get?(id: string): SessionFace | undefined
}

/**
 * Newest plan-call seq in one event list.
 *
 * The log is order-preserving, but the caller may hand a filtered or reordered
 * window, so the maximum is taken rather than the last entry.
 * @param events - untrusted events, in log order or not.
 * @returns the highest safe-integer seq of a plan call, or undefined.
 */
export function newestPlanCallSeq(events: unknown): number | undefined {
  if (!Array.isArray(events)) return undefined
  let newest: number | undefined
  for (const item of events) {
    const record = recordOf(item)
    if (record === undefined) continue
    if (textOf(record['type']) !== TOOL_CALL_EVENT) continue
    const data = recordOf(record['data'])
    if (textOf(data?.['name']) !== PLAN_TOOL) continue
    const seq = record['seq']
    if (typeof seq !== 'number' || !Number.isSafeInteger(seq) || seq < 0) continue
    if (newest === undefined || seq > newest) newest = seq
  }
  return newest
}

/** Newest plan call this process saw, per session id. */
const planSeqs = new Map<string, number>()

/**
 * Record every plan call this process sees.
 *
 * The tap is the cheap path: a plan reviewed in a live session is answered from
 * memory, with no log read at all. It stays a plain map keyed by session id, so a
 * resumed session simply misses and falls back to the tail read.
 * @param ctx - the Host context that owns the tap.
 */
export function watchPlanCalls(ctx: Context): void {
  const on = ctx.on.bind(ctx) as unknown as (
    event: string,
    handler: (session: unknown, event: unknown) => void,
  ) => unknown
  on('session/event', (session, event) => {
    const sessionId = textOf(recordOf(session)?.['id'])
    if (sessionId === '') return
    const seq = newestPlanCallSeq([event])
    if (seq === undefined) return
    const previous = planSeqs.get(sessionId)
    if (previous === undefined || seq > previous) planSeqs.set(sessionId, seq)
  })
}

/**
 * Resolve whether this session's plan can be read from its own event log.
 *
 * Every failure (no session id, no sessions service, a storage error, no plan
 * call in the window) answers readable: false instead of throwing: the card still
 * arms the goal, and its objective then carries the plan body.
 * @param ctx - the row's context.
 * @param payload - the untrusted client payload, carrying sessionId.
 * @returns the pointer, with the seq only when the read is known to work.
 */
export async function resolvePlanEvent(ctx: Context, payload: unknown): Promise<PlanEventPointer> {
  const sessionId = textOf(recordOf(payload)?.['sessionId'])
  if (sessionId === '') return { readable: false }
  const tapped = planSeqs.get(sessionId)
  if (tapped !== undefined) return { readable: true, seq: tapped }
  const session = optionalService<SessionsFace>(ctx, 'sessions')?.get?.(sessionId)
  if (session === undefined) return { readable: false }
  const total = typeof session.seq === 'number' && Number.isSafeInteger(session.seq) ? session.seq : undefined
  const from = total === undefined ? undefined : Math.max(0, total - TAIL_WINDOW)
  try {
    const events = session.readEvents !== undefined
      ? await session.readEvents(from)
      : session.snapshotEvents?.(from)
    const seq = newestPlanCallSeq(events)
    if (seq === undefined) return { readable: false }
    // Remembered, so a second click does not read the log again.
    planSeqs.set(sessionId, seq)
    return { readable: true, seq }
  } catch {
    return { readable: false }
  }
}
