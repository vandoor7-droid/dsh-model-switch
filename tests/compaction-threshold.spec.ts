/**
 * Compaction thresholds: the two values this plugin writes onto the engine it builds.
 *
 * The official engine triggers at min(0.8W, W - reserved - headroom), and that
 * headroom is a FIXED 65,536 — below roughly a 330k window it, not the fraction,
 * decides the trigger. These cases pin the two rules that make the override safe:
 * an unset override changes nothing, and lowering the headroom never lowers the
 * summarization budget with it (the official rule is `maxTokens ?? headroomTokens`).
 */
import { describe, expect, it } from 'vitest'
import {
  effectiveCompactionConfig,
  MIN_HEADROOM_TOKENS,
  MIN_SUMMARY_TOKENS,
  OFFICIAL_HEADROOM_TOKENS,
  thresholdOverridesOf,
} from '../src/compaction.ts'

describe('effectiveCompactionConfig', () => {
  it('returns the forwarded config untouched when nothing is overridden', () => {
    const forwarded = { headroomTokens: 65_536, maxTokens: 65_536, auto: true }
    // Identity, not equality: a deployment that set neither must be byte-identical.
    expect(effectiveCompactionConfig(forwarded, {})).toBe(forwarded)
    expect(effectiveCompactionConfig(forwarded, { headroomTokens: undefined, maxTokens: undefined })).toBe(forwarded)
  })

  it('lowers the headroom and keeps the summarization budget the row already carried', () => {
    const next = effectiveCompactionConfig({ headroomTokens: 65_536, maxTokens: 16_384 }, { headroomTokens: 8_192 })
    expect(next.headroomTokens).toBe(8_192)
    // Without this the engine would derive maxTokens = headroom and squeeze the summary.
    expect(next.maxTokens).toBe(16_384)
  })

  it('pins the summarization budget when the row carried only a headroom', () => {
    // The official derivation is maxTokens ?? headroomTokens, so a row that only
    // declares a headroom would hand the summary call whatever we write here.
    const next = effectiveCompactionConfig({ headroomTokens: 32_768 }, { headroomTokens: 8_192 })
    expect(next.headroomTokens).toBe(8_192)
    expect(next.maxTokens).toBe(32_768)
  })

  it('falls back to the official default budget when the row declares neither', () => {
    const next = effectiveCompactionConfig({}, { headroomTokens: 8_192 })
    expect(next.headroomTokens).toBe(8_192)
    expect(next.maxTokens).toBe(OFFICIAL_HEADROOM_TOKENS)
  })

  it('honours an explicit summarization budget without touching the headroom', () => {
    const next = effectiveCompactionConfig({ headroomTokens: 65_536 }, { maxTokens: 32_768 })
    expect(next.maxTokens).toBe(32_768)
    // The headroom is the official one: only the key the deployment asked for moves.
    expect(next).not.toHaveProperty('headroomTokens', 8_192)
    expect((next as { headroomTokens?: number }).headroomTokens).toBe(65_536)
  })

  it('ignores a value the engine would reject instead of handing it over', () => {
    // A bad policy makes the engine throw on every pressure check, which silently
    // disables compaction: refusing here is the safer failure.
    const forwarded = { headroomTokens: 65_536 }
    expect(effectiveCompactionConfig(forwarded, { headroomTokens: MIN_HEADROOM_TOKENS - 1 })).toBe(forwarded)
    expect(effectiveCompactionConfig(forwarded, { headroomTokens: 1.5 })).toBe(forwarded)
    expect(effectiveCompactionConfig(forwarded, { maxTokens: MIN_SUMMARY_TOKENS - 1 })).toBe(forwarded)
  })

  it('keeps every other key of the official row', () => {
    const next = effectiveCompactionConfig(
      { summarizationProvider: 'cheap', summarizationModel: 'tiny', compactionRetries: 2, auto: false, modelPolicies: [] },
      { headroomTokens: 8_192 },
    )
    expect(next).toMatchObject({ summarizationProvider: 'cheap', summarizationModel: 'tiny', compactionRetries: 2, auto: false })
  })
})

describe('thresholdOverridesOf', () => {
  it('reads both values from live settings', () => {
    const ctx = { get: (name: string) => name === 'modelSwitch' ? { currentSettings: () => ({ compactionHeadroomTokens: 8_192, compactionMaxTokens: 16_384 }) } : undefined }
    expect(thresholdOverridesOf(ctx as never)).toEqual({ headroomTokens: 8_192, maxTokens: 16_384 })
  })

  it('answers no overrides when the settings carry none', () => {
    const ctx = { get: (name: string) => name === 'modelSwitch' ? { currentSettings: () => ({}) } : undefined }
    expect(thresholdOverridesOf(ctx as never)).toEqual({})
  })

  it('answers no overrides when the host row or the service is absent', () => {
    expect(thresholdOverridesOf({ get: () => undefined } as never)).toEqual({})
    expect(thresholdOverridesOf({ get: () => { throw new Error('row disposed') } } as never)).toEqual({})
  })
})