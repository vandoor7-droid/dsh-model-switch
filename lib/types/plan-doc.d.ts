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
import type { Context } from '@deepseek-ai/cordis';
import type { PlanDocumentWrite, PlanEventPointer } from './plan-pointer.js';
/** Tool whose logged call carries the plan document under review. */
export declare const PLAN_TOOL = "exit_plan_mode";
/**
 * How far back the cold read looks.
 *
 * A plan call is recent by construction (the card arms the goal while the review
 * is on screen), and a whole-log read on a compacted session is the expensive
 * case this module exists to avoid. 4000 events covers a long turn.
 */
export declare const TAIL_WINDOW = 8000;
/** One logged plan call: its seq, and the text when the caller already holds it. */
export interface PlanCall {
    readonly seq: number;
    readonly plan?: string;
    readonly callId?: string;
}
/**
 * The plan text inside one logged plan call.
 *
 * The arguments are the tool-input JSON the model produced, so this is the plan
 * exactly as approved, not a re-rendered copy.
 * @param event - one untrusted log event.
 * @returns the plan markdown, or undefined when the event is not a usable call.
 */
export declare function planTextOf(event: unknown): string | undefined;
/**
 * Newest plan call in one event list.
 *
 * The log is order-preserving, but the caller may hand a filtered or reordered
 * window, so the maximum is taken rather than the last entry. The text rides
 * along when that same event carries it, which saves a second read.
 * @param events - untrusted events, in log order or not.
 * @returns the call, or undefined when the window holds none.
 */
export declare function newestPlanCall(events: unknown): PlanCall | undefined;
/**
 * Newest plan-call seq in one event list.
 * @param events - untrusted events, in log order or not.
 * @returns the highest safe-integer seq of a plan call, or undefined.
 */
export declare function newestPlanCallSeq(events: unknown): number | undefined;
/**
 * Bound on both per-process plan caches.
 *
 * They live as long as the Host process and are keyed per session, so without
 * a bound every session this Host ever opens would stay resident forever.
 */
export declare const PLAN_MEMORY_LIMIT = 256;
/**
 * Record every plan call this process sees.
 *
 * The tap is the cheap path: a plan reviewed in a live session is answered from
 * memory, with no log read at all. It stays a plain map keyed by session id, so a
 * resumed session simply misses and falls back to the tail read.
 * @param ctx - the Host context that owns the tap.
 */
export declare function watchPlanCalls(ctx: Context): void;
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
export declare function resolvePlanEvent(ctx: Context, payload: unknown): Promise<PlanEventPointer>;
/**
 * The plan call whose logged id matches, when the client named one.
 *
 * A session that ran plan mode twice has two calls; the card knows which review it
 * is arming, so its id decides instead of "the newest wins".
 * @param events - untrusted events.
 * @param callId - the call id to match.
 * @returns the matching call, or undefined.
 */
export declare function findPlanCallById(events: unknown, callId: string): PlanCall | undefined;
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
export declare function writePlanFromClient(ctx: Context, payload: unknown): Promise<PlanDocumentWrite>;
