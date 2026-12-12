import { describe, expect, it } from 'vitest'
import { DEFAULT_ENGINE_POLICY, type EnginePressurePolicy } from '../src/context-window-sync.js'
import {
  deriveTwinCapacity,
  engineSafeMaxOutput,
  engineThresholdFor,
  groupIdOfTwinRoute,
  isTwinRoute,
  OUTPUT_TIERS,
  outputTierFor,
  twinRouteOf,
} from '../src/twin-route.js'

/** No headroom, so plain window math is visible per test. */
const bare: EnginePressurePolicy = { headroomTokens: 0, thresholdRatio: 0.8, retainRatio: 0.16 }

describe('twin routes', () => {
  it('names one route per group', () => {
    expect(twinRouteOf('deep')).toBe('ms-deep')
    expect(twinRouteOf('  deep  ')).toBe('ms-deep')
  })

  it('resolves a route and its vision twin back to the group', () => {
    expect(groupIdOfTwinRoute('ms-deep')).toBe('deep')
    expect(groupIdOfTwinRoute('ms-deep-vision')).toBe('deep')
    expect(isTwinRoute('ms-deep')).toBe(true)
  })

  it('claims no real provider', () => {
    expect(groupIdOfTwinRoute('apigoto')).toBeUndefined()
    expect(groupIdOfTwinRoute('apigoto-vision')).toBeUndefined()
    expect(groupIdOfTwinRoute('ms-')).toBeUndefined()
    expect(groupIdOfTwinRoute('')).toBeUndefined()
    expect(groupIdOfTwinRoute('MS-deep')).toBeUndefined()
    expect(isTwinRoute('deepseek-official')).toBe(false)
  })
})

describe('outputTierFor', () => {
  it('follows the window bands', () => {
    expect(OUTPUT_TIERS.map(tier => tier.minWindow)).toEqual([500_000, 256_000, 160_000, 100_000])
    expect(outputTierFor(1_048_576)).toBe(131_072)
    expect(outputTierFor(500_000)).toBe(131_072)
    expect(outputTierFor(499_999)).toBe(65_536)
    expect(outputTierFor(256_000)).toBe(65_536)
    expect(outputTierFor(255_999)).toBe(32_768)
    expect(outputTierFor(160_000)).toBe(32_768)
    expect(outputTierFor(159_999)).toBe(16_384)
    expect(outputTierFor(100_000)).toBe(16_384)
  })

  it('has no tier below the smallest band or for a non-capacity', () => {
    expect(outputTierFor(99_999)).toBeUndefined()
    expect(outputTierFor(0)).toBeUndefined()
    expect(outputTierFor(-1)).toBeUndefined()
    expect(outputTierFor(1.5)).toBeUndefined()
  })
})

describe('engineSafeMaxOutput', () => {
  it('leaves the engine a budget it accepts under the default policy', () => {
    // ceil((65536 + 1) / (1 - 0.16)) = 78021 tokens of message budget must survive.
    expect(engineSafeMaxOutput(128_000, DEFAULT_ENGINE_POLICY)).toBe(49_979)
    expect(engineSafeMaxOutput(100_000, DEFAULT_ENGINE_POLICY)).toBe(21_979)
    expect(engineSafeMaxOutput(256_000, DEFAULT_ENGINE_POLICY)).toBe(177_979)
    for (const window of [100_000, 128_000, 256_000, 1_000_000]) {
      const out = engineSafeMaxOutput(window, DEFAULT_ENGINE_POLICY)
      expect(engineThresholdFor(window, out, DEFAULT_ENGINE_POLICY)).toBeGreaterThan(0)
    }
  })

  it('reports a non-positive bound when no reservation fits', () => {
    expect(engineSafeMaxOutput(70_000, DEFAULT_ENGINE_POLICY)).toBeLessThanOrEqual(0)
    expect(engineSafeMaxOutput(0, DEFAULT_ENGINE_POLICY)).toBe(0)
  })

  it('prices an absolute retention', () => {
    expect(engineSafeMaxOutput(50_000, { headroomTokens: 0, thresholdRatio: 0.8, retainTokens: 1_000 })).toBe(48_999)
    // A retention at or above the window cap can never sit below the threshold.
    expect(engineSafeMaxOutput(50_000, { headroomTokens: 0, thresholdRatio: 0.8, retainTokens: 40_000 })).toBe(0)
  })

  it('refuses a retention ratio that is not below the threshold ratio', () => {
    expect(engineSafeMaxOutput(500_000, { headroomTokens: 0, thresholdRatio: 0.8, retainRatio: 0.8 })).toBe(0)
  })
})

describe('engineThresholdFor', () => {
  it('prices the window fraction capped by the pressure budget', () => {
    expect(engineThresholdFor(128_000, 0, bare)).toBe(102_400)
    expect(engineThresholdFor(128_000, 100_000, bare)).toBe(28_000)
  })

  it('mirrors the engine refusal cases', () => {
    expect(engineThresholdFor(128_000, 128_000, bare)).toBeUndefined()
    expect(engineThresholdFor(128_000, 200_000, bare)).toBeUndefined()
    expect(engineThresholdFor(128_000, 100_000, DEFAULT_ENGINE_POLICY)).toBeUndefined()
    expect(engineThresholdFor(0, 0, bare)).toBeUndefined()
    expect(engineThresholdFor(128_000, -1, bare)).toBeUndefined()
    // retain = floor(message * ratio) must stay below the threshold.
    expect(engineThresholdFor(100, 0, { headroomTokens: 0, thresholdRatio: 0.8, retainRatio: 0.8 })).toBeUndefined()
  })
})

describe('deriveTwinCapacity', () => {
  it('declares the group window with its tiered output', () => {
    expect(deriveTwinCapacity({
      main: { contextWindow: 1_000_000, reservedCompletionTokens: 131_072 },
      compact: { contextWindow: 256_000 },
      policy: DEFAULT_ENGINE_POLICY,
    })).toEqual({ kind: 'narrowed', capacity: { contextWindow: 256_000, maxOutput: 65_536, thresholdTokens: 124_928 } })
    expect(deriveTwinCapacity({
      main: { contextWindow: 1_000_000, reservedCompletionTokens: 131_072 },
      compact: { contextWindow: 128_000 },
      policy: DEFAULT_ENGINE_POLICY,
    })).toEqual({ kind: 'narrowed', capacity: { contextWindow: 128_000, maxOutput: 16_384, thresholdTokens: 46_080 } })
  })

  it('makes the combination the 0.6.4 guard had to refuse workable', () => {
    // 500k main reserving 128k + a 128k compaction model: the engine's message
    // budget is zero at the source reservation, but the route declares a 16k
    // output cap, so the engine prices a real budget instead of throwing.
    expect(deriveTwinCapacity({
      main: { contextWindow: 500_000, reservedCompletionTokens: 128_000 },
      compact: { contextWindow: 128_000 },
      policy: DEFAULT_ENGINE_POLICY,
    })).toEqual({ kind: 'narrowed', capacity: { contextWindow: 128_000, maxOutput: 16_384, thresholdTokens: 46_080 } })
  })

  it('never claims more output than the source model has', () => {
    expect(deriveTwinCapacity({
      main: { contextWindow: 1_000_000, reservedCompletionTokens: 16_000 },
      compact: { contextWindow: 256_000 },
      policy: DEFAULT_ENGINE_POLICY,
    })).toMatchObject({ capacity: { maxOutput: 16_000 } })
  })

  it('clamps an explicit output cap to the engine-safe bound', () => {
    // 90k window: no tier, and the default headroom leaves 11 979 output tokens.
    expect(deriveTwinCapacity({
      main: { contextWindow: 200_000 },
      compact: { contextWindow: 90_000 },
      maxOutputTokens: 32_768,
      policy: DEFAULT_ENGINE_POLICY,
    })).toEqual({ kind: 'narrowed', capacity: { contextWindow: 90_000, maxOutput: 11_979, thresholdTokens: 12_485 } })
  })

  it('accepts an explicit window that does not exceed the source model', () => {
    expect(deriveTwinCapacity({
      main: { contextWindow: 1_000_000, reservedCompletionTokens: 131_072 },
      contextWindow: 300_000,
      policy: DEFAULT_ENGINE_POLICY,
    })).toMatchObject({ capacity: { contextWindow: 300_000, maxOutput: 65_536 } })
    expect(deriveTwinCapacity({ main: { contextWindow: 200_000 }, contextWindow: 300_000, policy: DEFAULT_ENGINE_POLICY }))
      .toEqual({ kind: 'kept', reason: 'override-exceeds-source' })
  })

  it('refuses malformed overrides instead of guessing', () => {
    expect(deriveTwinCapacity({ main: { contextWindow: 200_000 }, contextWindow: 0, policy: DEFAULT_ENGINE_POLICY }))
      .toEqual({ kind: 'kept', reason: 'invalid-override' })
    expect(deriveTwinCapacity({ main: { contextWindow: 200_000 }, contextWindow: 1.5, policy: DEFAULT_ENGINE_POLICY }))
      .toEqual({ kind: 'kept', reason: 'invalid-override' })
    expect(deriveTwinCapacity({ main: { contextWindow: 200_000 }, compact: { contextWindow: 90_000 }, maxOutputTokens: -1, policy: DEFAULT_ENGINE_POLICY }))
      .toEqual({ kind: 'kept', reason: 'invalid-override' })
  })

  it('needs a main capacity and something to narrow by', () => {
    expect(deriveTwinCapacity({ main: undefined, compact: { contextWindow: 128_000 }, policy: DEFAULT_ENGINE_POLICY }))
      .toEqual({ kind: 'kept', reason: 'no-main-capacity' })
    expect(deriveTwinCapacity({ main: { contextWindow: 0 }, compact: { contextWindow: 128_000 }, policy: DEFAULT_ENGINE_POLICY }))
      .toEqual({ kind: 'kept', reason: 'no-main-capacity' })
    expect(deriveTwinCapacity({ main: { contextWindow: 128_000 }, policy: DEFAULT_ENGINE_POLICY }))
      .toEqual({ kind: 'kept', reason: 'no-compact-capacity' })
    expect(deriveTwinCapacity({ main: { contextWindow: 128_000 }, compact: { contextWindow: 256_000 }, policy: DEFAULT_ENGINE_POLICY }))
      .toEqual({ kind: 'kept', reason: 'not-smaller' })
    expect(deriveTwinCapacity({ main: { contextWindow: 128_000 }, compact: { contextWindow: 128_000 }, policy: DEFAULT_ENGINE_POLICY }))
      .toEqual({ kind: 'kept', reason: 'not-smaller' })
  })

  it('refuses a window that leaves the engine no budget', () => {
    expect(deriveTwinCapacity({ main: { contextWindow: 200_000 }, compact: { contextWindow: 70_000 }, policy: DEFAULT_ENGINE_POLICY }))
      .toEqual({ kind: 'kept', reason: 'no-safe-output' })
  })

  it('prices an absolute retention policy', () => {
    expect(deriveTwinCapacity({
      main: { contextWindow: 100_000 },
      compact: { contextWindow: 50_000 },
      policy: { headroomTokens: 0, thresholdRatio: 0.8, retainTokens: 1_000 },
    })).toEqual({ kind: 'narrowed', capacity: { contextWindow: 50_000, maxOutput: 48_999, thresholdTokens: 1_001 } })
  })
})
