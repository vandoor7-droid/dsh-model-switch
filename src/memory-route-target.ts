/**
 * Which session's group the deployment-wide memory route follows.
 *
 * `dsh-prime-memory` resolves one live distillation route for the whole process:
 * its settings carry no per-session route, and its pipeline has no session of its
 * own. A dialog group switch therefore cannot be *per session*; the useful
 * contract is "the group the user switched to most recently", which is what this
 * module records. Nothing is persisted: a restart falls back to the deployment
 * default provider's group, the behaviour before any switch.
 *
 * @module dsh-model-switch/memory-route-target
 */

/** The session whose group decides the memory route, and the provider it ran. */
export interface MemoryRouteTarget {
  /** Session whose stored group is the active memory route. */
  readonly sessionId: string
  /** Provider that session runs, used to resolve provider-default groups. */
  readonly provider: string
  /**
   * The group the user picked (`''` for its provider's default group).
   *
   * Recorded from the switch request itself, so the route follows the pick even
   * before (or without) the client's session-state write reaching the Host.
   */
  readonly groupId: string
}

let target: MemoryRouteTarget | undefined
/** Set by a user switch, cleared by the pass that installs it. */
let decisionPending = false

/**
 * Record the session the user just switched a group in.
 * @param sessionId - the session; a blank id keeps the previous target.
 * @param provider - the provider that session runs ('' resolves the flat pair).
 */
export function noteMemoryRouteTarget(sessionId: string, provider: string, groupId = ''): void {
  if (sessionId.trim() === '') return
  target = { sessionId, provider: provider.trim(), groupId: groupId.trim() }
  decisionPending = true
}

/**
 * Consume the pending explicit decision.
 *
 * One reconciliation pass may treat the recorded route as a user decision (it
 * outranks a chain the user set earlier); every later pass returns to the
 * background rule, so a restart or a settings change never keeps overriding.
 * @returns Whether a decision was pending.
 */
export function takeMemoryRouteDecision(): boolean {
  const pending = decisionPending
  decisionPending = false
  return pending
}

/** The recorded target, or undefined before the first switch. */
export function memoryRouteTargetOf(): MemoryRouteTarget | undefined {
  return target
}

/** Forget the target (tests, and a profile whose settings were reset). */
export function resetMemoryRouteTarget(): void {
  target = undefined
  decisionPending = false
}
