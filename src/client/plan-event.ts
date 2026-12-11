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

import type { PlanEventPointer } from '../plan-pointer.js'
import type { PluginRpcClient } from './plugin-rpc.ts'
import { callPluginRpc } from './plugin-rpc.ts'

/** Namespace every Model Switch RPC endpoint answers on. */
const METHOD = 'plugin-rpc/model-switch'

/** Endpoint that resolves the logged plan call. */
const ENDPOINT = 'plan-event'

/** The pointer used when nothing can be looked up. */
export const UNREADABLE_PLAN: PlanEventPointer = Object.freeze({ readable: false })

/**
 * Decode one untrusted endpoint answer.
 * @param value - the value the RPC resolved to.
 * @returns the pointer, with a seq only when the Host proved the read works.
 */
export function decodePlanEventPointer(value: unknown): PlanEventPointer {
  const record = value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined
  if (record?.['readable'] !== true) return UNREADABLE_PLAN
  const seq = record['seq']
  return typeof seq === 'number' && Number.isSafeInteger(seq) && seq >= 0
    ? { readable: true, seq }
    : { readable: true }
}

/**
 * Resolve this session's plan pointer through the Host.
 * @param rpc - the connection's plugin RPC face; absent on a Host that exposes none.
 * @param sessionId - the session that owns the review.
 * @param signal - optional cancellation.
 * @returns the pointer, or {@link UNREADABLE_PLAN} when the Host cannot answer.
 */
export async function fetchPlanEvent(
  rpc: PluginRpcClient | undefined,
  sessionId: string,
  signal?: AbortSignal,
): Promise<PlanEventPointer> {
  if (rpc === undefined || sessionId.trim() === '') return UNREADABLE_PLAN
  try {
    const response = await callPluginRpc(rpc, METHOD, ENDPOINT, { sessionId }, signal)
    return response.ok ? decodePlanEventPointer(response.value) : UNREADABLE_PLAN
  } catch {
    return UNREADABLE_PLAN
  }
}
