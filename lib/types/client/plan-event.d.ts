/**
 * Ask the Host where this session's reviewed plan was logged.
 *
 * The plan body never travels to the Host here: the card asks whether the logged
 * `exit_plan_mode` call can be named, so the goal objective can carry a pointer
 * instead of the whole plan. When the caller is arming the goal it also asks the
 * Host to write the document, and the answer then names its project-relative path.
 * Every failure answers "unreadable", which keeps the action working.
 *
 * @module
 */
import type { PlanEventPointer } from '../plan-pointer.js';
import type { PluginRpcClient } from './plugin-rpc.ts';
/** Longest document path a decoded pointer may name. */
export declare const PLAN_EVENT_PATH_LIMIT = 120;
/** The pointer used when nothing can be looked up. */
export declare const UNREADABLE_PLAN: PlanEventPointer;
/**
 * The project-relative document path an answer names, when it is safe to use.
 *
 * The value ends up inside an instruction the model executes, so it is validated
 * rather than trusted: a quote, a newline or a traversal segment would rewrite
 * that instruction. The Host already refuses those; this is the browser half of
 * the same rule.
 * @param value - the untrusted field.
 * @returns the path, or undefined.
 */
export declare function decodePlanPath(value: unknown): string | undefined;
/**
 * Decode one untrusted endpoint answer.
 * @param value - the value the RPC resolved to.
 * @returns the pointer, with a seq only when the Host proved the read works.
 */
export declare function decodePlanEventPointer(value: unknown): PlanEventPointer;
/**
 * Resolve this session's plan pointer through the Host.
 * @param rpc - the connection plugin RPC face; absent on a Host that exposes none.
 * @param sessionId - the session that owns the review.
 * @param signal - optional cancellation.
 * @param persist - ask the Host to write the plan document (goal arming only).
 * @returns the pointer, or {@link UNREADABLE_PLAN} when the Host cannot answer.
 */
export declare function fetchPlanEvent(rpc: PluginRpcClient | undefined, sessionId: string, signal?: AbortSignal, persist?: boolean): Promise<PlanEventPointer>;
/** What a write answered: the path, or a short reason nothing was written. */
export interface PlanWriteResult {
    readonly path?: string;
    readonly reason?: string;
}
/**
 * Decode one write answer.
 * @param value - the value the RPC resolved to.
 * @returns the path when the write landed, otherwise the reason.
 */
export declare function decodePlanWrite(value: unknown): PlanWriteResult;
/**
 * Write the plan document through the Host.
 *
 * The text travels from the card, so this needs neither the session log nor a seq:
 * arming a goal keeps working on a session whose plan call sits outside any log
 * window this process would read.
 * @param rpc - the connection plugin RPC face; absent on a Host that exposes none.
 * @param sessionId - the session that owns the review.
 * @param plan - the approved plan markdown.
 * @param callId - the logged call id, for provenance only.
 * @param signal - optional cancellation.
 * @returns the written path, or a reason.
 */
export declare function writePlanDocumentViaHost(rpc: PluginRpcClient | undefined, sessionId: string, plan: string, callId?: string, signal?: AbortSignal): Promise<PlanWriteResult>;
