import { describe, expect, it, vi } from 'vitest'
import { redirectTimelineReport, shapedReportOptions, TIMELINE_REPORT_PURPOSE } from '../src/timeline-report.ts'

/** Collect an async iterable. */
async function drain(source: AsyncIterable<unknown>): Promise<unknown[]> {
  const seen: unknown[] = []
  for await (const item of source) seen.push(item)
  return seen
}

/** One iterator over a fixed list, enough to stand in for a stream. */
function streamOf(...values: unknown[]): AsyncIterable<unknown> {
  return values[Symbol.asyncIterator] === undefined
    ? (async function* () { for (const value of values) yield value } as () => AsyncIterable<unknown>)()
    : (async function* () { for (const value of values) yield value })()
}

/** A report request as Timeline hands it to the adapter. */
function reportRequest(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { provider: 'ms-deep', model: 'big-model', sessionId: 'session-1', purpose: TIMELINE_REPORT_PURPOSE, maxTokens: 4096, ...overrides }
}

describe('redirectTimelineReport', () => {
  it('leaves an ordinary conversation request on the group route', async () => {
    const fallback = vi.fn(() => streamOf('normal'))
    const skipped: string[] = []
    const out = await drain(redirectTimelineReport({
      options: { provider: 'ms-deep', model: 'big-model' },
      route: { provider: 'cheap', model: 'tiny' },
      fallback,
      adapterFor: () => ({ stream: () => streamOf('pinned') }),
      onSkip: reason => { skipped.push(reason) },
    }))
    expect(out).toEqual(['normal'])
    expect(fallback).toHaveBeenCalledOnce()
    expect(skipped).toEqual(['not-a-report'])
  })

  it('leaves a report on the group route when nothing is pinned', async () => {
    const out = await drain(redirectTimelineReport({
      options: reportRequest(),
      fallback: () => streamOf('normal'),
      adapterFor: () => undefined,
    }))
    expect(out).toEqual(['normal'])
  })

  it('dispatches the report on the pinned adapter', async () => {
    const seen: Record<string, unknown>[] = []
    const out = await drain(redirectTimelineReport({
      options: reportRequest(),
      route: { provider: 'cheap', model: 'tiny', reasoningEffort: 'low' },
      fallback: () => streamOf('normal'),
      adapterFor: provider => (provider === 'cheap'
        ? { prepareCall: async () => ({ model: { defaultMaxTokens: 2048, reasoning: { efforts: [{ id: 'low' }] } }, stream: options => { seen.push(options); return streamOf('pinned') } }) }
        : undefined),
    }))
    expect(out).toEqual(['pinned'])
    expect(seen).toHaveLength(1)
    expect(seen[0]).toMatchObject({ provider: 'cheap', model: 'tiny', reasoningEffort: 'low' })
  })

  it('keeps the ordinary dispatch when the pinned adapter is missing', async () => {
    const skipped: string[] = []
    const out = await drain(redirectTimelineReport({
      options: reportRequest(),
      route: { provider: 'gone', model: 'tiny' },
      fallback: () => streamOf('normal'),
      adapterFor: () => undefined,
      onSkip: reason => { skipped.push(reason) },
    }))
    expect(out).toEqual(['normal'])
    expect(skipped).toEqual(['adapter-missing'])
  })

  it('keeps the ordinary dispatch when preparing the pinned call throws', async () => {
    const out = await drain(redirectTimelineReport({
      options: reportRequest(),
      route: { provider: 'cheap', model: 'tiny' },
      fallback: () => streamOf('normal'),
      adapterFor: () => ({ prepareCall: async () => { throw new Error('provider unavailable') }, stream: () => streamOf('pinned') }),
    }))
    expect(out).toEqual(['normal'])
  })

  it('does not redirect when the pin already matches the route', async () => {
    const skipped: string[] = []
    await drain(redirectTimelineReport({
      options: reportRequest(),
      route: { provider: 'ms-deep', model: 'big-model' },
      fallback: () => streamOf('normal'),
      adapterFor: () => ({ stream: () => streamOf('pinned') }),
      onSkip: reason => { skipped.push(reason) },
    }))
    expect(skipped).toEqual(['already-pinned'])
  })
})

describe('shapedReportOptions', () => {
  it('drops a reasoning effort the pinned model does not offer', () => {
    const next = shapedReportOptions(
      { reasoningEffort: 'ultra', maxTokens: 100 },
      { provider: 'cheap', model: 'tiny' },
      { reasoning: { efforts: [{ id: 'low' }, { id: 'high' }] } },
    )
    expect(next.reasoningEffort).toBeUndefined()
  })

  it('clamps the output cap to what the pinned model allows', () => {
    const next = shapedReportOptions(
      { maxTokens: 8192 },
      { provider: 'cheap', model: 'tiny' },
      { defaultMaxTokens: 2048 },
    )
    expect(next.maxTokens).toBe(2048)
  })

  it('keeps controls a model with no published metadata can still take', () => {
    const next = shapedReportOptions(
      { maxTokens: 8192, reasoningEffort: 'low' },
      { provider: 'cheap', model: 'tiny', reasoningEffort: 'low' },
      {},
    )
    expect(next.reasoningEffort).toBe('low')
    expect(next.maxTokens).toBe(8192)
  })
})
