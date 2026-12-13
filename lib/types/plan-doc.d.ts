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
import type { Context } from '@deepseek-ai/cordis';
import type { PlanEventPointer } from './plan-pointer.js';
/** Tool whose logged call carries the plan document under review. */
export declare const PLAN_TOOL = "exit_plan_mode";
/**
 * How far back the cold read looks.
 *
 * A plan call is recent by construction (the card arms the goal while the review
 * is on screen), and a whole-log read on a compacted session is the expensive
 * case this module exists to avoid. 4000 events covers a long turn.
 */
export declare const TAIL_WINDOW = 4000;
/**
 * Newest plan-call seq in one event list.
 *
 * The log is order-preserving, but the caller may hand a filtered or reordered
 * window, so the maximum is taken rather than the last entry.
 * @param events - untrusted events, in log order or not.
 * @returns the highest safe-integer seq of a plan call, or undefined.
 */
export declare function newestPlanCallSeq(events: unknown): number | undefined;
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
 * Resolve whether this session's plan can be read from its own event log.
 *
 * Every failure (no session id, no sessions service, a storage error, no plan
 * call in the window) answers readable: false instead of throwing: the card still
 * arms the goal, and its objective then carries the plan body.
 * @param ctx - the row's context.
 * @param payload - the untrusted client payload, carrying sessionId.
 * @returns the pointer, with the seq only when the read is known to work.
 */
export declare function resolvePlanEvent(ctx: Context, payload: unknown): Promise<PlanEventPointer>;
