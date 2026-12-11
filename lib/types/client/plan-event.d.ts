/**
 * Ask the Host where this session's reviewed plan was logged.
 *
 * The plan body never travels: the card only needs to know whether the logged
 * `exit_plan_mode` call can be read back by seq, so the goal objective can carry
 * a pointer instead of the whole plan. Every failure answers "unreadable", which
 * makes the objective fall back to a search-based pointer rather than failing the
 * action.
 *
 * @module
 */
import type { PlanEventPointer } from '../plan-pointer.js';
import type { PluginRpcClient } from './plugin-rpc.ts';
/** The pointer used when nothing can be looked up. */
export declare const UNREADABLE_PLAN: PlanEventPointer;
/**
 * Decode one untrusted endpoint answer.
 * @param value - the value the RPC resolved to.
 * @returns the pointer, with a seq only when the Host proved the read works.
 */
export declare function decodePlanEventPointer(value: unknown): PlanEventPointer;
/**
 * Resolve this session's plan pointer through the Host.
 * @param rpc - the connection's plugin RPC face; absent on a Host that exposes none.
 * @param sessionId - the session that owns the review.
 * @param signal - optional cancellation.
 * @returns the pointer, or {@link UNREADABLE_PLAN} when the Host cannot answer.
 */
export declare function fetchPlanEvent(rpc: PluginRpcClient | undefined, sessionId: string, signal?: AbortSignal): Promise<PlanEventPointer>;
