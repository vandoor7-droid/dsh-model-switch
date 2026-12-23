/**
 * Withdraw a pending plan review so the human can speak instead.
 *
 * The card used to only dismiss the pending question. Inside plan mode that
 * dismissal makes the tool call return `ASK_CANCELLED`, the model answers, and
 * the turn ends as **completed** — and the transcript folds every completed
 * turn's work details at the configured timing (`collapseTiming: 'completion'`
 * by default). The human then has to re-expand the steps they were reading.
 *
 * Interrupting the turn instead ends it as **aborted**, which the transcript's
 * own always-open rule keeps permanently expanded:
 *
 * ```js
 * const reason = turnLocation?.end?.data.reason.kind
 * const alwaysOpen = presentation?.turnClosed === false
 *   || presentation?.hasInterleavedInput === true
 *   || reason === 'aborted' || reason === 'interrupted' || reason === 'error'
 * ```
 *
 * It also returns the composer, because the pending question settles either way.
 * The official Stop button takes the same route (`conversation.cancel()`), so
 * this is a shipped seam rather than a special case.
 *
 * A returned `cancel()` proves nothing about the pending question: once the
 * turn has already ended it is a no-op that resolves, and the review card plus
 * the Host waterfall behind it stay live forever (the reported "discuss does
 * nothing and the card locks up"). The withdrawal therefore always runs unless
 * an observation says the question is already gone.
 *
 * @module dsh-model-switch/picker/discuss-plan
 */

/** How the review was withdrawn. */
export type DiscussOutcome = 'interrupted' | 'dismissed'

/** Session-scoped turn cancellation, when the Host exposes one. */
export type CancelTurn = (sessionId: string) => Promise<void>

/**
 * Whether the Host is still waiting on this review right now.
 *
 * The probe reads the released card state; `false` means the question already
 * settled (another window answered it, or the turn teardown withdrew it), which
 * is the only case where a withdrawal may be skipped or its failure ignored.
 */
export type PendingProbe = () => boolean

/**
 * Withdraw the review by interrupting the turn, then make sure it is gone.
 *
 * Order matters: cancellation is what keeps the work details expanded, so it is
 * tried first. The released withdrawal then runs regardless, because a resolved
 * cancellation says nothing about the pending question; only a probe that observes
 * the question is already settled lets it be skipped. A failed withdrawal is
 * surfaced unless that same probe shows the card went away meanwhile.
 *
 * @param cancelTurn - the session cancel seam; absent on a Host without one.
 * @param sessionId - the session whose turn is being withdrawn.
 * @param dismiss - the withdrawn `PendingQuestion` withdrawal.
 * @param isStillPending - observes whether the Host still waits on the review.
 * @returns Which route withdrew the review.
 */
export async function discussPlan(
  cancelTurn: CancelTurn | undefined,
  sessionId: string,
  dismiss: () => Promise<void>,
  isStillPending?: PendingProbe,
): Promise<DiscussOutcome> {
  const pending = (): boolean => (isStillPending === undefined ? true : isStillPending())
  let interrupted = false
  if (cancelTurn !== undefined && sessionId !== '') {
    try {
      await cancelTurn(sessionId)
      interrupted = true
    } catch {
      // A Host that cannot cancel still has to give the human a way out, so the
      // dismissal below carries the interaction instead of failing the click.
    }
  }
  const outcome: DiscussOutcome = interrupted ? 'interrupted' : 'dismissed'
  // The interrupt already took the card with it: nothing left to withdraw.
  if (interrupted && !pending()) return outcome
  try {
    await dismiss()
  } catch (error) {
    // The card can vanish between the check above and this call (a concurrent
    // answer, or the turn teardown). That is the outcome we wanted; anything
    // else is a real failure and must reach the card so it can re-enable.
    if (!pending()) return outcome
    throw error
  }
  return outcome
}
