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
import type { Context } from '@deepseek-ai/cordis';
import type { PlanEventPointer } from './plan-pointer.js';
/** Tool whose logged call carries the plan document under review. */
export declare const PLAN_TOOL = "exit_plan_mode";
/**
 * Newest tool-call seq on one event-search page.
 *
 * The search is relevance-ranked, so the newest call is not necessarily the
 * first hit; a session that ran plan mode twice must point the goal at the later
 * plan rather than at whichever hit ranked highest.
 * @param page - an untrusted event-search page.
 * @returns the highest safe-integer seq, or undefined when none is usable.
 */
export declare function newestPlanCallSeq(page: unknown): number | undefined;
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
export declare function resolvePlanEvent(ctx: Context, payload: unknown): Promise<PlanEventPointer>;
