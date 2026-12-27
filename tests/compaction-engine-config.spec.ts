import { describe, expect, it } from 'vitest'
import {
  SUMMARY_FLOOR_TOKENS,
  clampSummaryBudget,
  filterEngineConfig,
} from '../src/compaction.js'

describe('filterEngineConfig', () => {
  it('drops compactionRetries for the alpha line, which deleted the key', () => {
    const filtered = filterEngineConfig({ maxTokens: 8192, compactionRetries: 2 } as never, 'alpha')
    expect(filtered.config).toEqual({ maxTokens: 8192 })
    expect(filtered.dropped).toEqual(['compactionRetries'])
  })

  it('keeps compactionRetries for the release line', () => {
    const filtered = filterEngineConfig({ maxTokens: 8192, compactionRetries: 2 } as never, 'release')
    expect(filtered.config).toEqual({ maxTokens: 8192, compactionRetries: 2 })
    expect(filtered.dropped).toEqual([])
  })

  it('drops the alpha-only recent-dialogue family on the release line', () => {
    const filtered = filterEngineConfig({
      retainTail: true,
      quoteRatio: 0.1,
      quoteTokens: 4096,
      minSummaryTokens: 2048,
      maxPressureFailures: 2,
    } as never, 'release')
    expect(filtered.config).toEqual({})
    expect(filtered.dropped).toEqual(['retainTail', 'quoteRatio', 'quoteTokens', 'minSummaryTokens', 'maxPressureFailures'])
  })

  it('keeps provider and model on a per-route entry while filtering its policy keys', () => {
    const filtered = filterEngineConfig({
      modelPolicies: [{ provider: 'a', model: 'b', retainTail: true, maxTokens: 4096 }],
    } as never, 'release')
    expect(filtered.config).toEqual({ modelPolicies: [{ provider: 'a', model: 'b', maxTokens: 4096 }] })
  })

  it('leaves a non-list modelPolicies value exactly as stored', () => {
    const filtered = filterEngineConfig({ modelPolicies: 'broken' } as never, 'release')
    expect(filtered.config).toEqual({ modelPolicies: 'broken' })
  })
})

describe('clampSummaryBudget', () => {
  it('lowers minSummaryTokens to maxTokens on the alpha line', () => {
    expect(clampSummaryBudget({ maxTokens: 2048, minSummaryTokens: 16384 } as never, 'alpha'))
      .toEqual({ maxTokens: 2048, minSummaryTokens: 2048 })
  })

  it('keeps a minSummaryTokens that already fits', () => {
    const config = { maxTokens: 8192, minSummaryTokens: 4096 } as never
    expect(clampSummaryBudget(config, 'alpha')).toBe(config)
  })

  it('pins an absent floor to the plugin floor, capped by maxTokens', () => {
    expect(clampSummaryBudget({ maxTokens: 65536 } as never, 'alpha'))
      .toEqual({ maxTokens: 65536, minSummaryTokens: SUMMARY_FLOOR_TOKENS })
    expect(clampSummaryBudget({ maxTokens: 512 } as never, 'alpha'))
      .toEqual({ maxTokens: 512, minSummaryTokens: 512 })
  })

  it('touches nothing on the release line, which carries neither key', () => {
    const config = { maxTokens: 8192 } as never
    expect(clampSummaryBudget(config, 'release')).toBe(config)
    expect(clampSummaryBudget({ maxTokens: 2048, minSummaryTokens: 16384 } as never, 'release'))
      .toEqual({ maxTokens: 2048, minSummaryTokens: 16384 })
  })
})