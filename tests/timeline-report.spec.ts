import { describe, expect, it, vi } from 'vitest'
import { redirectTimelineReport, TIMELINE_REPORT_PURPOSE, TIMELINE_REPORT_REDIRECT_MARKER } from '../src/timeline-report.ts'

/** Collect an async iterable. */
async function drain(source: AsyncIterable<unknown>): Promise<unknown[]> {
  const seen: unknown[] = []
  for await (const item of source) seen.push(item)
  return seen
}

/** One async iterable over fixed values. */
function streamOf(...values: unknown[]): AsyncIterable<unknown> {
  return (async function* () { for (const value of values) yield value })()
}

/** A report request as Timeline hands it to the adapter. */
function reportRequest(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { provider: 'ms-deep', model: 'big-model', sessionId: 'session-1', purpose: TIMELINE_REPORT_PURPOSE, maxTokens: 4096, ...overrides }
}

/**
 * A service that prepares one call.
 *
 * The recorded config is what the service resolved for the pinned model, so the
 * assertions can check that the dispatched request matches it.
 */
function service(info: { defaultMaxTokens?: number; reasoning?: { efforts?: readonly { id: string }[] } } = {}) {
  const prepared: Record<string, unknown>[] = []
  const dispatched: Record<string, unknown>[] = []
  const face = {
    prepareCall: async (
      config: { provider: string; model: string },
      _signal: AbortSignal | undefined,
      configure?: (controls: { maxTokens?: number; reasoningEffort?: string }, model: typeof info) => { maxTokens?: number; reasoningEffort?: string },
    ) => {
      const controls = configure?.({ maxTokens: 4096 }, info) ?? {}
      const resolved = { ...config, ...controls }
      prepared.push(resolved)
      return {
        config: resolved,
        stream: (options: Record<string, unknown>) => {
          dispatched.push(options)
          return streamOf('pinned')
        },
      }
    },
  }
  return { prepared, dispatched, face }
}

describe('redirectTimelineReport', () => {
  it('leaves an ordinary conversation request on the group route', async () => {
    const fallback = vi.fn(() => streamOf('normal'))
    const skipped: string[] = []
    const out = await drain(redirectTimelineReport({
      options: { provider: 'ms-deep', model: 'big-model' },
      route: { provider: 'cheap', model: 'tiny' },
      fallback,
      llm: service().face,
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
      llm: service().face,
    }))
    expect(out).toEqual(['normal'])
  })

  it('prepares the report on the pinned route and dispatches what it prepared', async () => {
    const svc = service({ defaultMaxTokens: 2048, reasoning: { efforts: [{ id: 'low' }] } })
    const out = await drain(redirectTimelineReport({
      options: reportRequest(),
      route: { provider: 'cheap', model: 'tiny', reasoningEffort: 'low' },
      fallback: () => streamOf('normal'),
      llm: svc.face,
    }))
    expect(out).toEqual(['pinned'])
    expect(svc.prepared).toHaveLength(1)
    expect(svc.prepared[0]).toMatchObject({ provider: 'cheap', model: 'tiny', reasoningEffort: 'low', maxTokens: 2048 })
    // The dispatched request is the prepared configuration, so the service's own
    // one-shot check passes.
    expect(svc.dispatched[0]).toMatchObject({ provider: 'cheap', model: 'tiny', reasoningEffort: 'low', maxTokens: 2048 })
    expect(svc.dispatched[0][TIMELINE_REPORT_REDIRECT_MARKER]).toBe(true)
  })

  it('drops an effort the pinned model does not publish', async () => {
    const svc = service({ reasoning: { efforts: [{ id: 'high' }] } })
    await drain(redirectTimelineReport({
      options: reportRequest(),
      route: { provider: 'cheap', model: 'tiny', reasoningEffort: 'low' },
      fallback: () => streamOf('normal'),
      llm: svc.face,
    }))
    expect(svc.prepared[0]!.reasoningEffort).toBeUndefined()
    expect(svc.dispatched[0]!.reasoningEffort).toBeUndefined()
  })

  it('never lets the report exceed the cap the pinned model publishes', async () => {
    const svc = service({ defaultMaxTokens: 1024 })
    await drain(redirectTimelineReport({
      options: reportRequest({ maxTokens: 8192 }),
      route: { provider: 'cheap', model: 'tiny' },
      fallback: () => streamOf('normal'),
      llm: svc.face,
    }))
    expect(svc.prepared[0]!.maxTokens).toBe(1024)
  })

  it('keeps the ordinary dispatch when the pinned route cannot be prepared', async () => {
    const skipped: string[] = []
    const out = await drain(redirectTimelineReport({
      options: reportRequest(),
      route: { provider: 'cheap', model: 'tiny' },
      fallback: () => streamOf('normal'),
      llm: { prepareCall: async () => { throw new Error('provider unavailable') } },
      onSkip: reason => { skipped.push(reason) },
    }))
    expect(out).toEqual(['normal'])
    expect(skipped).toEqual(['prepare-failed'])
  })

  it('does not redirect a request it already redirected', async () => {
    const skipped: string[] = []
    await drain(redirectTimelineReport({
      options: reportRequest({ [TIMELINE_REPORT_REDIRECT_MARKER]: true }),
      route: { provider: 'cheap', model: 'tiny' },
      fallback: () => streamOf('normal'),
      llm: service().face,
      onSkip: reason => { skipped.push(reason) },
    }))
    expect(skipped).toEqual(['already-redirected'])
  })

  it('does not redirect when the pin already matches the route', async () => {
    const skipped: string[] = []
    await drain(redirectTimelineReport({
      options: reportRequest(),
      route: { provider: 'ms-deep', model: 'big-model' },
      fallback: () => streamOf('normal'),
      llm: service().face,
      onSkip: reason => { skipped.push(reason) },
    }))
    expect(skipped).toEqual(['already-pinned'])
  })
})
