import { describe, expect, it } from 'vitest'
import { applyNarrowing, narrowContextWindow } from '../src/context-window-sync.js'

describe('narrowContextWindow', () => {
  it('takes the smaller of the two windows', () => {
    expect(narrowContextWindow({ contextWindow: 200_000 }, { contextWindow: 128_000 }, 0))
      .toEqual({ kind: 'narrowed', contextWindow: 128_000 })
    expect(narrowContextWindow({ contextWindow: 64_000 }, { contextWindow: 200_000 }, 0))
      .toEqual({ kind: 'kept', reason: 'not-smaller' })
  })

  it('never narrows when either side has no capacity', () => {
    // The official engine raises its own TargetPressureConfigError for a missing
    // capacity; inventing a number here would hide that contract.
    expect(narrowContextWindow(undefined, { contextWindow: 128_000 }, 0)).toEqual({ kind: 'kept', reason: 'no-main-capacity' })
    expect(narrowContextWindow({ contextWindow: 200_000 }, undefined, 0)).toEqual({ kind: 'kept', reason: 'no-compact-capacity' })
  })

  it('refuses a capacity that is not a positive integer', () => {
    expect(narrowContextWindow({ contextWindow: 0 }, { contextWindow: 100 }, 0)).toEqual({ kind: 'kept', reason: 'no-main-capacity' })
    expect(narrowContextWindow({ contextWindow: 200 }, { contextWindow: -5 }, 0)).toEqual({ kind: 'kept', reason: 'no-compact-capacity' })
    expect(narrowContextWindow({ contextWindow: 200 }, { contextWindow: 1.5 }, 0)).toEqual({ kind: 'kept', reason: 'no-compact-capacity' })
  })

  it('refuses a narrowing that would leave no message or pressure budget', () => {
    // resolveCompactSpec throws on both, so a silent configuration failure is
    // worse than leaving the adapter's own window in place.
    expect(narrowContextWindow({ contextWindow: 200_000 }, { contextWindow: 1_000, reservedCompletionTokens: 4_000 }, 0))
      .toEqual({ kind: 'kept', reason: 'no-message-budget' })
    // 65 000 - 65 536 headroom leaves nothing for pressure at all.
    expect(narrowContextWindow({ contextWindow: 200_000 }, { contextWindow: 65_000 }, 65_536))
      .toEqual({ kind: 'kept', reason: 'no-pressure-budget' })
  })

  it('narrows when the smaller window still leaves both budgets positive', () => {
    // 128 000 - 65 536 headroom still leaves a positive pressure budget.
    expect(narrowContextWindow({ contextWindow: 200_000 }, { contextWindow: 128_000 }, 65_536))
      .toEqual({ kind: 'narrowed', contextWindow: 128_000 })
  })
})

describe('applyNarrowing', () => {
  it('returns the input untouched when the decision keeps the window', () => {
    const info = { provider: 'p', id: 'm', name: 'M', context: { contextWindow: 200_000 } }
    expect(applyNarrowing(info, { kind: 'kept', reason: 'not-smaller' })).toBe(info)
  })

  it('rewrites only the context window and leaves every other field alone', () => {
    const info = { provider: 'p', id: 'm', name: 'M', context: { contextWindow: 200_000 }, defaultMaxTokens: 8192 }
    const narrowed = applyNarrowing(info, { kind: 'narrowed', contextWindow: 128_000 })
    expect(narrowed).toEqual({ ...info, context: { contextWindow: 128_000 } })
    expect(narrowed.defaultMaxTokens).toBe(8192)
    // The adapter's object is never mutated.
    expect(info.context.contextWindow).toBe(200_000)
  })
})
