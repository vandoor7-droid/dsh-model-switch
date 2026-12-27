/**
 * Locate the plan document a reviewed Plan left in this session own event log.
 *
 * Arming a Plan as a goal used to put either the plan whole text or only a
 * `dsh-resource://plan/...` address into the goal objective. The address is
 * resolved by the *browser*, so the model could not read it at all; the whole
 * text is re-injected into every goal round, so a long plan was re-billed each
 * round and eventually hit a model-side length limit.
 *
 * The durable, Host-readable middle ground is the session log itself:
 * `exit_plan_mode` is a logged tool call, so its seq names a `session_event_read`
 * the model can perform. On top of that, a goal armed by the review writes the
 * same text to a project-level document (see `plan-file.ts`), because a log entry
 * cannot be opened, edited or handed to another session.
 *
 * The first resolver asked `ctx.sessionQuery.searchEvents`, which cannot work on
 * a Host that isolates that service into the session-search bundle: the search
 * never returns, and its tool times out after 30s on a large session. The log is
 * read here instead: live events first, which costs nothing because this process
 * already sees them, then a bounded tail read for a session that predates the tap.
 *
 * @module
 */

import type { Context } from '@deepseek-ai/cordis'
import { type PlanDocumentRef, PLAN_DOCUMENT_LIMIT, writePlanDocument } from './plan-file.js'
import { optionalService, recordOf, textOf } from './rpc-payload.js'
import type { PlanDocumentWrite, PlanEventPointer } from './plan-pointer.js'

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
export const TAIL_WINDOW = 8000

/** The slice of a Session this module reads. */
interface SessionFace {
  readonly seq?: number
  readonly header?: { readonly cwd?: string } | undefined
  readEvents?(fromSeq?: number, toSeqExclusive?: number): Promise<readonly unknown[]>
  snapshotEvents?(fromSeq?: number, toSeqExclusive?: number): readonly unknown[]
}

/** The slice of the sessions service this module reads. */
interface SessionsFace {
  get?(id: string): SessionFace | undefined
}

/** One logged plan call: its seq, and the text when the caller already holds it. */
export interface PlanCall {
  readonly seq: number
  readonly plan?: string
  readonly callId?: string
}

/**
 * The plan text inside one logged plan call.
 *
 * The arguments are the tool-input JSON the model produced, so this is the plan
 * exactly as approved, not a re-rendered copy.
 * @param event - one untrusted log event.
 * @returns the plan markdown, or undefined when the event is not a usable call.
 */
export function planTextOf(event: unknown): string | undefined {
  const record = recordOf(event)
  if (record === undefined) return undefined
  if (textOf(record['type']) !== TOOL_CALL_EVENT) return undefined
  const data = recordOf(record['data'])
  if (textOf(data?.['name']) !== PLAN_TOOL) return undefined
  const raw = data?.['arguments']
  if (typeof raw !== 'string' || raw === '') return undefined
  try {
    const args = recordOf(JSON.parse(raw) as unknown)
    const plan = args?.['plan']
    return typeof plan === 'string' && plan.trim() !== '' ? plan : undefined
  } catch {
    return undefined
  }
}

/**
 * Newest plan call in one event list.
 *
 * The log is order-preserving, but the caller may hand a filtered or reordered
 * window, so the maximum is taken rather than the last entry. The text rides
 * along when that same event carries it, which saves a second read.
 * @param events - untrusted events, in log order or not.
 * @returns the call, or undefined when the window holds none.
 */
export function newestPlanCall(events: unknown): PlanCall | undefined {
  if (!Array.isArray(events)) return undefined
  let newest: PlanCall | undefined
  for (const item of events) {
    const record = recordOf(item)
    if (record === undefined) continue
    if (textOf(record['type']) !== TOOL_CALL_EVENT) continue
    const data = recordOf(record['data'])
    if (textOf(data?.['name']) !== PLAN_TOOL) continue
    const seq = record['seq']
    if (typeof seq !== 'number' || !Number.isSafeInteger(seq) || seq < 0) continue
    if (newest !== undefined && seq <= newest.seq) continue
    const plan = planTextOf(item)
    const callId = textOf(data?.['callId'])
    newest = {
      seq,
      ...(plan === undefined ? {} : { plan }),
      ...(callId === '' ? {} : { callId }),
    }
  }
  return newest
}

/**
 * Newest plan-call seq in one event list.
 * @param events - untrusted events, in log order or not.
 * @returns the highest safe-integer seq of a plan call, or undefined.
 */
export function newestPlanCallSeq(events: unknown): number | undefined {
  return newestPlanCall(events)?.seq
}

/** Newest plan call this process saw, per session id. */
const planSeqs = new Map<string, number>()

/** Documents already written this process, keyed by session id and seq. */
const planPaths = new Map<string, string>()

/**
 * Bound on both per-process plan caches.
 *
 * They live as long as the Host process and are keyed per session, so without
 * a bound every session this Host ever opens would stay resident forever.
 */
export const PLAN_MEMORY_LIMIT = 256

/**
 * Write one bounded, oldest-first cache entry.
 * @param map - the cache being written.
 * @param key - the entry key.
 * @param value - its value.
 */
function rememberBounded<K, V>(map: Map<K, V>, key: K, value: V): void {
  map.set(key, value)
  while (map.size > PLAN_MEMORY_LIMIT) {
    const oldest = map.keys().next()
    if (oldest.done === true) return
    map.delete(oldest.value)
  }
}

/**
 * Record a plan-call seq without ever moving a session's pointer backwards.
 *
 * The tap and the cold read both answer from this cache, and a slow cold read
 * can finish after a newer call was already tapped. Overwriting there would
 * send the next resolve (and any document write) to the previous plan.
 * @param sessionId - the owning session.
 * @param seq - the seq that was observed.
 */
function rememberPlanSeq(sessionId: string, seq: number): void {
  const previous = planSeqs.get(sessionId)
  if (previous !== undefined && seq <= previous) return
  rememberBounded(planSeqs, sessionId, seq)
}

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
    rememberPlanSeq(sessionId, seq)
  })
}

/** One exact event, read through whichever path the session exposes. */
async function eventAt(session: SessionFace, seq: number): Promise<unknown> {
  if (session.readEvents !== undefined) {
    const events = await session.readEvents(seq, seq + 1)
    return events[0]
  }
  return session.snapshotEvents?.(seq, seq + 1)?.[0]
}

/**
 * Write the document for one plan call, reusing an earlier write in this process.
 *
 * @param session - the owning session, when the Host still has it.
 * @param sessionId - the owning session id.
 * @param call - the plan call to write.
 * @returns the project-relative path, or undefined when nothing was written.
 */
async function persistPlan(
  session: SessionFace | undefined,
  sessionId: string,
  call: PlanCall,
): Promise<string | undefined> {
  const key = sessionId + ':' + String(call.seq)
  const cached = planPaths.get(key)
  if (cached !== undefined) return cached
  if (session === undefined) return undefined
  let plan = call.plan
  if (plan === undefined) plan = planTextOf(await eventAt(session, call.seq))
  if (plan === undefined) return undefined
  const written: PlanDocumentRef | undefined = writePlanDocument(session.header?.cwd, {
    sessionId,
    seq: call.seq,
    ...(call.callId === undefined ? {} : { callId: call.callId }),
    at: new Date(),
    plan,
  })
  if (written === undefined) return undefined
  rememberBounded(planPaths, key, written.path)
  return written.path
}

/**
 * Resolve whether this session plan can be read from its own event log.
 *
 * Every failure (no session id, no sessions service, a storage error, no plan
 * call in the window) answers readable: false instead of throwing: the card still
 * arms the goal, and its objective then carries the plan body.
 * @param ctx - the row context.
 * @param payload - the untrusted client payload: `sessionId`, and `persist` when
 * the caller is arming a goal and wants the document written.
 * @returns the pointer, with the seq only when the read is known to work.
 */
export async function resolvePlanEvent(ctx: Context, payload: unknown): Promise<PlanEventPointer> {
  const body = recordOf(payload)
  const sessionId = textOf(body?.['sessionId'])
  if (sessionId === '') return { readable: false }
  const persist = body?.['persist'] === true
  // Read lazily: a tapped answer that does not write needs nothing from the
  // sessions service, which keeps the hot path a plain map lookup.
  const sessionOf = (): SessionFace | undefined => optionalService<SessionsFace>(ctx, 'sessions')?.get?.(sessionId)
  const tapped = planSeqs.get(sessionId)
  if (tapped !== undefined) {
    // A document is written only for a goal being armed: resolving at card mount
    // must not litter the project with plans the user never accepted.
    const path = persist ? await persistPlan(sessionOf(), sessionId, { seq: tapped }) : undefined
    return path === undefined ? { readable: true, seq: tapped } : { readable: true, seq: tapped, path }
  }
  const session = sessionOf()
  if (session === undefined) return { readable: false }
  const total = typeof session.seq === 'number' && Number.isSafeInteger(session.seq) ? session.seq : undefined
  const from = total === undefined ? undefined : Math.max(0, total - TAIL_WINDOW)
  const wanted = textOf(body?.['callId'])
  const call = await locatePlanCall(session, from, wanted)
  if (call === undefined) return { readable: false }
  // Remembered, so a second click does not read the log again. Guarded, because
  // a call tapped while this cold read ran may already be newer than `call`.
  rememberPlanSeq(sessionId, call.seq)
  const path = persist ? await persistPlan(session, sessionId, call) : undefined
  return path === undefined ? { readable: true, seq: call.seq } : { readable: true, seq: call.seq, path }
}

/**
 * Find the plan call in a bounded tail of the log.
 *
 * Three fallbacks, each covering a real failure the cold path hits: a log read
 * that throws (the async reader is the newer API, the snapshot is the older one),
 * a call whose id the caller already knows (matching it beats "newest wins" when a
 * session ran plan mode twice), and a tail that simply predates the call, which a
 * second look at the whole log answers when the session is not huge.
 * @param session - the owning session.
 * @param from - first seq of the tail window.
 * @param callId - the call id the client named, when it named one.
 * @returns the newest usable plan call, or undefined.
 */
async function locatePlanCall(
  session: SessionFace,
  from: number | undefined,
  callId: string,
): Promise<PlanCall | undefined> {
  const readWindow = async (start: number | undefined): Promise<readonly unknown[]> => {
    if (session.readEvents !== undefined) {
      try {
        return await session.readEvents(start)
      } catch {
        // Fall through to the synchronous snapshot before giving up.
      }
    }
    return session.snapshotEvents?.(start) ?? []
  }
  try {
    const events = await readWindow(from)
    const byId = callId === '' ? undefined : findPlanCallById(events, callId)
    const call = byId ?? newestPlanCall(events)
    if (call !== undefined) return call
    // Nothing in the tail: the call predates the window. Read the whole log once,
    // which a session short enough to hold it answers cheaply.
    if (from === undefined || from === 0) return undefined
    const all = await readWindow(0)
    return (callId === '' ? undefined : findPlanCallById(all, callId)) ?? newestPlanCall(all)
  } catch {
    return undefined
  }
}

/**
 * The plan call whose logged id matches, when the client named one.
 *
 * A session that ran plan mode twice has two calls; the card knows which review it
 * is arming, so its id decides instead of "the newest wins".
 * @param events - untrusted events.
 * @param callId - the call id to match.
 * @returns the matching call, or undefined.
 */
export function findPlanCallById(events: unknown, callId: string): PlanCall | undefined {
  if (!Array.isArray(events)) return undefined
  for (const item of events) {
    const record = recordOf(item)
    if (record === undefined) continue
    if (textOf(record['type']) !== TOOL_CALL_EVENT) continue
    const data = recordOf(record['data'])
    if (textOf(data?.['name']) !== PLAN_TOOL) continue
    if (textOf(data?.['callId']) !== callId) continue
    const seq = record['seq']
    if (typeof seq !== 'number' || !Number.isSafeInteger(seq) || seq < 0) continue
    const plan = planTextOf(item)
    return { seq, ...(plan === undefined ? {} : { plan }), callId }
  }
  return undefined
}

/**
 * Write one plan document from the text the caller already holds.
 *
 * Arming a goal must not depend on locating the call in the session log: the card
 * carries the approved text itself, and the log is only where a fallback pointer
 * comes from. Reading the log first made the document unreachable whenever the
 * call sat outside the tail window, which is exactly the case a long session hits.
 * @param ctx - the row context.
 * @param payload - the untrusted client payload: `sessionId`, `plan`, optional `callId`.
 * @returns the written path, or the reason it could not be written.
 */
export async function writePlanFromClient(ctx: Context, payload: unknown): Promise<PlanDocumentWrite> {
  const body = recordOf(payload)
  const sessionId = textOf(body?.['sessionId'])
  if (sessionId === '') return { reason: 'no-session' }
  const plan = body?.['plan']
  if (typeof plan !== 'string' || plan.trim() === '') return { reason: 'no-plan' }
  if (plan.length > PLAN_DOCUMENT_LIMIT) return { reason: 'plan-too-long' }
  const session = optionalService<SessionsFace>(ctx, 'sessions')?.get?.(sessionId)
  const workspace = session?.header?.cwd
  if (workspace === undefined) return { reason: 'no-workspace' }
  const callId = textOf(body?.['callId'])
  const written = writePlanDocument(workspace, {
    sessionId,
    // The seq is provenance only; a write that cannot name the call still writes.
    seq: planSeqs.get(sessionId) ?? 0,
    ...(callId === '' ? {} : { callId }),
    at: new Date(),
    plan,
  })
  if (written === undefined) return { reason: 'write-failed' }
  if (callId !== '') planPaths.set(sessionId + ':' + callId, written.path)
  return { path: written.path }
}
