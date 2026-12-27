/**
 * Immediate picker feedback around an asynchronous Host model selection.
 *
 * A refused `select` used to escape as an unhandled rejection: the picker had
 * already left its surface (`showFeedback` ran), so nothing re-enabled it and
 * nothing told the human why. The optional `failed` callback is that half of
 * the settle.
 * @param select - the Host round trip that commits the choice.
 * @param showFeedback - runs synchronously, before the wait.
 * @param settle - runs with the accepted outcome.
 * @param failed - runs when the round trip was refused.
 */
export async function beginSelection<T>(
  select: () => Promise<T>,
  showFeedback: () => void,
  settle: (outcome: T) => void,
  failed?: () => void,
): Promise<void> {
  showFeedback()
  try {
    settle(await select())
  } catch {
    // Swallowing is deliberate: the caller owns the wording, and an unhandled
    // rejection here would surface as a Host-level error instead of a hint.
    failed?.()
  }
}
