import { describe, expect, it } from 'vitest'
import {
  applyNarrowing,
  autoHeadroomPolicy,
  DEFAULT_ENGINE_POLICY,
  planEffectiveContext,
  narrowContextWindow,
  resolveEnginePolicy,
} from '../src/context-window-sync.js'

/** A policy with no headroom, so plain window math is visible per test. */
const bare = { headroomTokens: 0, thresholdRatio: 0.8, retainRatio: 0.16 } as const

describe('narrowContextWindow', () => {
  it('takes the smaller window and reports the engine threshold with it', () => {
    // 128 000 candidate, no reservation: threshold = min(128000*0.8, 128000) = 102 400.
    expect(narrowContextWindow({ contextWindow: 200_000 }, { contextWindow: 128_000 }, bare))
      .toEqual({ kind: 'narrowed', contextWindow: 128_000, thresholdTokens: 102_400 })
    expect(narrowContextWindow({ contextWindow: 64_000 }, { contextWindow: 200_000 }, bare))
      .toEqual({ kind: 'kept', reason: 'not-smaller' })
  })

  it('never narrows when either side has no capacity', () => {
    // The official engine raises its own TargetPressureConfigError for a missing
    // capacity; inventing a number here would hide that contract.
    expect(narrowContextWindow(undefined, { contextWindow: 128_000 }, bare)).toEqual({ kind: 'kept', reason: 'no-main-capacity' })
    expect(narrowContextWindow({ contextWindow: 200_000 }, undefined, bare)).toEqual({ kind: 'kept', reason: 'no-compact-capacity' })
  })

  it('refuses a capacity that is not a positive integer', () => {
    expect(narrowContextWindow({ contextWindow: 0 }, { contextWindow: 100 }, bare)).toEqual({ kind: 'kept', reason: 'no-main-capacity' })
    expect(narrowContextWindow({ contextWindow: 200 }, { contextWindow: -5 }, bare)).toEqual({ kind: 'kept', reason: 'no-compact-capacity' })
    expect(narrowContextWindow({ contextWindow: 200 }, { contextWindow: 1.5 }, bare)).toEqual({ kind: 'kept', reason: 'no-compact-capacity' })
  })

  it('reserves the MAIN route output, never the summarization model cap', () => {
    // resolveCompactSpec gets reservedCompletionTokens from the priced request
    // header / the priced model's defaultMaxTokens. The compact side's own cap
    // must not enter the arithmetic in either direction.
    // Regression (lab, 0.6.3): main 500k reserving 128k + a 128k compaction
    // model left the engine with a zero message budget at the narrowed window;
    // it threw TargetPressureConfigError every step and auto-compaction died
    // silently, while the OLD guard (compact-side 16k reservation) narrowed.
    expect(narrowContextWindow(
      { contextWindow: 500_000, reservedCompletionTokens: 128_000 },
      { contextWindow: 128_000, reservedCompletionTokens: 16_000 },
      DEFAULT_ENGINE_POLICY,
    )).toEqual({ kind: 'kept', reason: 'no-message-budget' })
    // A compact reservation larger than its window changes nothing now.
    expect(narrowContextWindow(
      { contextWindow: 500_000 },
      { contextWindow: 128_000, reservedCompletionTokens: 999_999 },
      bare,
    )).toEqual({ kind: 'narrowed', contextWindow: 128_000, thresholdTokens: 102_400 })
  })

  it('refuses a narrowing that would leave no message or pressure budget', () => {
    expect(narrowContextWindow({ contextWindow: 200_000, reservedCompletionTokens: 130_000 }, { contextWindow: 128_000 }, bare))
      .toEqual({ kind: 'kept', reason: 'no-message-budget' })
    // 65 000 candidate - 65 536 headroom leaves no pressure budget at all.
    expect(narrowContextWindow({ contextWindow: 200_000 }, { contextWindow: 65_000 }, DEFAULT_ENGINE_POLICY))
      .toEqual({ kind: 'kept', reason: 'no-pressure-budget' })
  })

  it('caps the threshold by the pressure budget when the ratio would exceed it', () => {
    // 128 000 - 65 536 = 62 464 pressure; 128000*0.8 = 102 400; min is the former.
    expect(narrowContextWindow({ contextWindow: 200_000 }, { contextWindow: 128_000 }, DEFAULT_ENGINE_POLICY))
      .toEqual({ kind: 'narrowed', contextWindow: 128_000, thresholdTokens: 62_464 })
  })

  it('refuses a retention that would meet or exceed the threshold', () => {
    // resolveCompactSpec also throws when retainTokens >= thresholdTokens.
    // Candidate 64 000: message 64 000, pressure 64 000, threshold 51 200.
    expect(narrowContextWindow({ contextWindow: 200_000 }, { contextWindow: 64_000 }, { ...bare, retainTokens: 51_200 }))
      .toEqual({ kind: 'kept', reason: 'retention-exceeds-threshold' })
    // retainRatio 0.9 of a 64 000 message budget = 57 600 >= 51 200.
    expect(narrowContextWindow({ contextWindow: 200_000 }, { contextWindow: 64_000 }, { ...bare, retainRatio: 0.9 }))
      .toEqual({ kind: 'kept', reason: 'retention-exceeds-threshold' })
    // An explicit retainTokens wins over the ratio form (resolveRetention).
    expect(narrowContextWindow({ contextWindow: 200_000 }, { contextWindow: 64_000 }, { headroomTokens: 0, thresholdRatio: 0.8, retainRatio: 0.9, retainTokens: 100 }))
      .toEqual({ kind: 'narrowed', contextWindow: 64_000, thresholdTokens: 51_200 })
  })

  it('prices no retention at all on a line that keeps no verbatim tail', () => {
    // The alpha line defaults `retainTail` to false: a checkpoint carries quoted
    // recent dialogue instead of a raw tail, so `retainTokens < thresholdTokens`
    // is not an invariant there and refusing the window would disable compaction.
    expect(narrowContextWindow({ contextWindow: 200_000 }, { contextWindow: 64_000 }, { ...bare, retainTail: false, retainTokens: 51_200 }))
      .toEqual({ kind: 'narrowed', contextWindow: 64_000, thresholdTokens: 51_200 })
    // A line that DOES keep a tail still has to satisfy it.
    expect(narrowContextWindow({ contextWindow: 200_000 }, { contextWindow: 64_000 }, { ...bare, retainTail: true, retainTokens: 51_200 }))
      .toEqual({ kind: 'kept', reason: 'retention-exceeds-threshold' })
  })

  it('keeps a degenerate threshold out entirely', () => {
    // thresholdRatio so small the threshold would floor to 0: nothing can be
    // retained under it, and the engine's own ratio guard rejects 0 anyway.
    expect(narrowContextWindow({ contextWindow: 200_000 }, { contextWindow: 1 }, { headroomTokens: 0, thresholdRatio: 0.01, retainRatio: 0 }))
      .toEqual({ kind: 'kept', reason: 'no-pressure-budget' })
  })
})

describe('resolveEnginePolicy', () => {
  it('answers the package defaults for an absent or empty config', () => {
    expect(resolveEnginePolicy(undefined, 'p', 'm')).toEqual(DEFAULT_ENGINE_POLICY)
    expect(resolveEnginePolicy({}, 'p', 'm')).toEqual(DEFAULT_ENGINE_POLICY)
  })

  it('layers the exact modelPolicies entry over the row defaults', () => {
    const config = {
      headroomTokens: 1000,
      thresholdRatio: 0.5,
      modelPolicies: [
        { provider: 'other', model: 'x', headroomTokens: 999 },
        { provider: 'p', model: 'm', headroomTokens: 0, retainTokens: 12 },
      ],
    }
    expect(resolveEnginePolicy(config, 'p', 'm')).toEqual({ headroomTokens: 0, thresholdRatio: 0.5, retainTokens: 12 })
    // A non-matching target keeps the row defaults, not another entry's override.
    expect(resolveEnginePolicy(config, 'p', 'nothere')).toEqual({ headroomTokens: 1000, thresholdRatio: 0.5, retainRatio: 0.16 })
  })

  it('carries the tail switch of a line that has one, and omits it otherwise', () => {
    expect(resolveEnginePolicy({ retainTail: false }, 'p', 'm')).toEqual({ headroomTokens: 65_536, thresholdRatio: 0.8, retainRatio: 0.16, retainTail: false })
    expect(resolveEnginePolicy({ modelPolicies: [{ provider: 'p', model: 'm', retainTail: true }] }, 'p', 'm').retainTail).toBe(true)
    // The release line has no such key, so nothing is invented for it.
    expect('retainTail' in resolveEnginePolicy(undefined, 'p', 'm')).toBe(false)
  })

  it('lets a malformed override fall back to the row value instead of the default', () => {
    // A hand-edited file can carry a string where a number belongs; the row-level
    // value is what the deployment actually configured, so it must win.
    const config = { retainRatio: 0.3, modelPolicies: [{ provider: 'p', model: 'm', retainRatio: '0.1' }] }
    expect(resolveEnginePolicy(config, 'p', 'm').retainRatio).toBe(0.3)
  })

  it('prefers retainTokens over retainRatio like resolveRetention', () => {
    expect(resolveEnginePolicy({ retainRatio: 0.3, retainTokens: 7 }, 'p', 'm'))
      .toEqual({ headroomTokens: 65_536, thresholdRatio: 0.8, retainTokens: 7 })
    // The override side wins when either half is present.
    expect(resolveEnginePolicy({ retainRatio: 0.3, modelPolicies: [{ provider: 'p', model: 'm', retainRatio: 0.1 }] }, 'p', 'm').retainRatio)
      .toBe(0.1)
  })

  it('falls back to defaults for malformed values instead of poisoning the math', () => {
    const config = {
      headroomTokens: -5,
      thresholdRatio: 'nope',
      retainRatio: Number.NaN,
      modelPolicies: [null, { provider: 'p', model: 'm', headroomTokens: Number.POSITIVE_INFINITY, retainTokens: -1 }],
    }
    // Malformed override values drop to the (also malformed) row values, which
    // in turn drop to the package defaults.
    expect(resolveEnginePolicy(config as never, 'p', 'm')).toEqual(DEFAULT_ENGINE_POLICY)
  })

  it('tolerates a non-array modelPolicies payload', () => {
    expect(resolveEnginePolicy({ modelPolicies: 'broken' } as never, 'p', 'm')).toEqual(DEFAULT_ENGINE_POLICY)
  })
})

describe('applyNarrowing', () => {
  it('returns the input untouched when the decision keeps the window', () => {
    const info = { provider: 'p', id: 'm', name: 'M', context: { contextWindow: 200_000 } }
    expect(applyNarrowing(info, { kind: 'kept', reason: 'not-smaller' })).toBe(info)
  })

  it('rewrites only the context window and leaves every other field alone', () => {
    const info = { provider: 'p', id: 'm', name: 'M', context: { contextWindow: 200_000 }, defaultMaxTokens: 8192 }
    const narrowed = applyNarrowing(info, { kind: 'narrowed', contextWindow: 128_000, thresholdTokens: 102_400 })
    expect(narrowed).toEqual({ ...info, context: { contextWindow: 128_000 } })
    expect(narrowed.defaultMaxTokens).toBe(8192)
    // The adapter's object is never mutated.
    expect(info.context.contextWindow).toBe(200_000)
  })
})

describe('autoHeadroomPolicy', () => {
  it('raises a small window back to the 80% trigger line by deriving the headroom', () => {
    // W=200000, O=32768, r=0.8: margin = 40000 - 32768 = 7232 -> threshold = 160000 (80%).
    expect(autoHeadroomPolicy({ windowTokens: 200_000, reservedCompletionTokens: 32_768, thresholdRatio: 0.8 }))
      .toEqual({ headroomTokens: 7_232, thresholdTokens: 160_000, thresholdRatio: 0.8, reachesRatio: true })
    // A 960k window keeps the official 65,536; 80% still wins the min.
    expect(autoHeadroomPolicy({ windowTokens: 960_000, reservedCompletionTokens: 32_768, thresholdRatio: 0.8 }))
      .toEqual({ headroomTokens: 65_536, thresholdTokens: 768_000, thresholdRatio: 0.8, reachesRatio: true })
  })
  it('uses the minimum headroom and reports when 80% is unattainable', () => {
    const plan = autoHeadroomPolicy({ windowTokens: 100_000, reservedCompletionTokens: 30_000, thresholdRatio: 0.8 })
    expect(plan?.headroomTokens).toBe(1_024)
    expect(plan?.thresholdTokens).toBe(68_976)
    expect(plan?.reachesRatio).toBe(false)
  })
  it('refuses malformed inputs instead of guessing', () => {
    expect(autoHeadroomPolicy({ windowTokens: 0, reservedCompletionTokens: 1, thresholdRatio: 0.8 })).toBeUndefined()
    expect(autoHeadroomPolicy({ windowTokens: 200_000, reservedCompletionTokens: -1, thresholdRatio: 0.8 })).toBeUndefined()
    expect(autoHeadroomPolicy({ windowTokens: 200_000, reservedCompletionTokens: 1, thresholdRatio: 0 })).toBeUndefined()
    expect(autoHeadroomPolicy({ windowTokens: 200_000, reservedCompletionTokens: 1, thresholdRatio: 1.2 })).toBeUndefined()
  })
})

describe('planEffectiveContext', () => {
  it('prices a routes-only session at the narrowed window and the auto headroom', () => {
    const plan = planEffectiveContext({
      nativeWindowTokens: 1_048_000, compactWindowTokens: 960_000, windowSync: true,
      reservedCompletionTokens: 32_768, policy: DEFAULT_ENGINE_POLICY, autoHeadroom: true,
    })
    expect(plan).toMatchObject({
      nativeWindowTokens: 1_048_000, effectiveWindowTokens: 960_000, narrowed: true,
      headroomTokens: 65_536, headroomSource: 'auto', autoApplied: true,
      thresholdTokens: 768_000, thresholdPercent: 80, reachesRatio: true,
    })
    // The same session with the old manual 32,768: the trigger is unchanged here,
    // but the source is manual and a smaller window would show its lower threshold.
    const manual = planEffectiveContext({
      nativeWindowTokens: 200_000, compactWindowTokens: 960_000, windowSync: true,
      reservedCompletionTokens: 32_768, policy: DEFAULT_ENGINE_POLICY, autoHeadroom: false, manualHeadroomTokens: 32_768,
    })
    expect(manual).toMatchObject({ effectiveWindowTokens: 200_000, narrowed: false, headroomTokens: 32_768, headroomSource: 'manual', thresholdTokens: 134_464, thresholdPercent: 67.2 })
    const auto = planEffectiveContext({
      nativeWindowTokens: 200_000, compactWindowTokens: 960_000, windowSync: true,
      reservedCompletionTokens: 32_768, policy: DEFAULT_ENGINE_POLICY, autoHeadroom: true, manualHeadroomTokens: 32_768,
    })
    expect(auto).toMatchObject({ headroomTokens: 7_232, headroomSource: 'auto', thresholdTokens: 160_000, thresholdPercent: 80 })
  })
  it('keeps the official headroom when auto is off and there is no manual value', () => {
    const plan = planEffectiveContext({ nativeWindowTokens: 960_000, windowSync: false, reservedCompletionTokens: 32_768, policy: DEFAULT_ENGINE_POLICY, autoHeadroom: false })
    expect(plan).toMatchObject({ effectiveWindowTokens: 960_000, narrowed: false, headroomTokens: 65_536, headroomSource: 'official', autoApplied: false, thresholdTokens: 768_000 })
    expect(planEffectiveContext({ nativeWindowTokens: 0, windowSync: true, reservedCompletionTokens: 0, policy: DEFAULT_ENGINE_POLICY, autoHeadroom: true })).toBeUndefined()
  })
})


describe('RC1 full-window pressure formula', () => {
  it('uses the official RC1 default pressure policy', () => {
    expect(resolveEnginePolicy(undefined, 'probe', 'model', true)).toMatchObject({ headroomTokens: 32768, thresholdRatio: .9, retainTail: false })
    expect(resolveEnginePolicy(undefined, 'probe', 'model')).toMatchObject({ headroomTokens: 65536, thresholdRatio: .8 })
  })
  it('does not subtract normal completion reservation from pressure', () => {
    const input = { windowTokens: 200_000, reservedCompletionTokens: 16_384, thresholdRatio: 0.8 }
    expect(autoHeadroomPolicy(input)?.headroomTokens).toBe(23_616)
    expect(autoHeadroomPolicy({ ...input, wholeWindowPressure: true })).toMatchObject({ headroomTokens: 40_000, thresholdTokens: 160_000, reachesRatio: true })
  })
})
