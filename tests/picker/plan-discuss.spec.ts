import { describe, expect, it, vi } from 'vitest'
import { discussPlan } from '../../src/picker/discuss-plan.ts'

const SESSION = 'session-1'

describe('discussPlan', () => {
  it('interrupts the turn and still withdraws a question the Host is waiting on', async () => {
    // The reported bug: once the turn had already ended, `cancel()` resolved as a
    // no-op, the code returned "interrupted" and never withdrew the review, so the
    // card stayed mounted and every action stayed locked.
    const cancelTurn = vi.fn(async () => undefined)
    const dismiss = vi.fn(async () => undefined)
    await expect(discussPlan(cancelTurn, SESSION, dismiss, () => true)).resolves.toBe('interrupted')
    expect(cancelTurn).toHaveBeenCalledWith(SESSION)
    expect(dismiss).toHaveBeenCalledOnce()
  })

  it('skips the withdrawal when the interrupt already removed the question', async () => {
    const cancelTurn = vi.fn(async () => undefined)
    const dismiss = vi.fn(async () => undefined)
    await expect(discussPlan(cancelTurn, SESSION, dismiss, () => false)).resolves.toBe('interrupted')
    expect(cancelTurn).toHaveBeenCalledOnce()
    expect(dismiss).not.toHaveBeenCalled()
  })

  it('withdraws without a probe even after a resolved cancellation', async () => {
    // No probe means "nothing observed yet": a resolved cancel proves nothing, so
    // the withdrawal has to run.
    const cancelTurn = vi.fn(async () => undefined)
    const dismiss = vi.fn(async () => undefined)
    await expect(discussPlan(cancelTurn, SESSION, dismiss)).resolves.toBe('interrupted')
    expect(dismiss).toHaveBeenCalledOnce()
  })

  it('falls back to the released withdrawal when cancellation is refused', async () => {
    const cancelTurn = vi.fn(async () => { throw new Error('no live turn') })
    const dismiss = vi.fn(async () => undefined)
    await expect(discussPlan(cancelTurn, SESSION, dismiss, () => true)).resolves.toBe('dismissed')
    expect(cancelTurn).toHaveBeenCalledOnce()
    expect(dismiss).toHaveBeenCalledOnce()
  })

  it('falls back when the Host exposes no cancellation seam', async () => {
    const dismiss = vi.fn(async () => undefined)
    await expect(discussPlan(undefined, SESSION, dismiss, () => true)).resolves.toBe('dismissed')
    expect(dismiss).toHaveBeenCalledOnce()
  })

  it('never cancels without a session identity', async () => {
    const cancelTurn = vi.fn(async () => undefined)
    const dismiss = vi.fn(async () => undefined)
    await expect(discussPlan(cancelTurn, '', dismiss, () => true)).resolves.toBe('dismissed')
    expect(cancelTurn).not.toHaveBeenCalled()
    expect(dismiss).toHaveBeenCalledOnce()
  })

  it('surfaces a failed withdrawal instead of reporting success', async () => {
    const dismiss = vi.fn(async () => { throw new Error('dismiss unsupported') })
    await expect(discussPlan(undefined, SESSION, dismiss, () => true)).rejects.toThrow('dismiss unsupported')
  })

  it('ignores a withdrawal failure when the question went away meanwhile', async () => {
    // The card can settle between the probe and the call (a concurrent answer);
    // that is the wanted outcome, not a failure to report on the card.
    const dismiss = vi.fn(async () => { throw new Error('no channel accepts a cancellation yet') })
    await expect(discussPlan(undefined, SESSION, dismiss, () => false)).resolves.toBe('dismissed')
  })
})
