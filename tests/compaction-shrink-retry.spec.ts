import { describe, expect, it } from 'vitest'
import type { GenerateOptions, StreamChunk } from '@deepseek-ai/dsh-llm'
import {
  SHRINK_RETRY_MIN_CAP,
  SHRINK_RETRY_MIN_SHADOWED,
  compactionLlm,
  sessionBoundEngine,
  shrinkRefusalOf,
  shrinkRetryCapOf,
  type CompactionLlm,
  type ShrinkRetryEvent,
} from '../src/compaction.js'

/** The official refusal, in the exact wording the engine throws. */
function refusal(framed: number, shadowed: number): Error {
  return new Error(`summary is not smaller than the shadowed content (${framed} estimated framed tokens >= ${shadowed})`)
}

/** One adapter that records every request the engine's summarization call produced. */
function recordingLlm(): { llm: CompactionLlm; seen: GenerateOptions[] } {
  const seen: GenerateOptions[] = []
  const llm: CompactionLlm = {
    stream(options: GenerateOptions): AsyncIterable<StreamChunk> {
      seen.push({ ...options })
      return (async function* () {
        // The engine only needs the stream to end.
      })()
    },
    resolveModelInfo: (provider: string, model: string) => Promise.resolve({ provider, id: model, name: model }),
  }
  return { llm, seen }
}

/**
 * An engine whose `compactRegion` summarizes through the proxied llm and then
 * refuses `refusals` more times, exactly like the official shrink check.
 */
class RefusingEngine {
  static refusals = 0
  static failure: unknown = refusal(1999, 1966)
  static frozen = false

  constructor(private readonly llm: CompactionLlm) {}

  async compactIfNeeded(): Promise<null> {
    return null
  }

  async compactRegion(_start: unknown, _end: unknown, _agent: unknown, _signal?: AbortSignal): Promise<string> {
    const options: GenerateOptions = {
      provider: 'conversation',
      model: 'conversation-model',
      messages: [],
      maxTokens: 65_536,
      sessionId: 's1',
      purpose: 'compaction',
    }
    if (RefusingEngine.frozen) Object.freeze(options)
    for await (const chunk of this.llm.stream(options)) {
      void chunk
    }
    if (RefusingEngine.refusals > 0) {
      RefusingEngine.refusals -= 1
      throw RefusingEngine.failure
    }
    return 'compacted'
  }
}

/** One wrapped engine over a recording adapter, with its retry diagnostics. */
function bench(options: { refusals?: number; failure?: unknown; route?: { provider: string; model: string }; frozen?: boolean } = {}) {
  RefusingEngine.refusals = options.refusals ?? 0
  RefusingEngine.failure = options.failure ?? refusal(1999, 1966)
  RefusingEngine.frozen = options.frozen ?? false
  const { llm, seen } = recordingLlm()
  const events: ShrinkRetryEvent[] = []
  const proxy = compactionLlm(llm, () => options.route)
  const Bound = sessionBoundEngine(RefusingEngine as never, event => { events.push(event) }) as unknown as typeof RefusingEngine
  return { engine: new Bound(proxy), seen, events }
}

describe('shrinkRefusalOf', () => {
  it('reads both counts out of the official refusal', () => {
    expect(shrinkRefusalOf(refusal(1999, 1966))).toEqual({ framed: 1999, shadowed: 1966 })
    expect(shrinkRefusalOf('summary is not smaller than the shadowed content (10 estimated framed tokens >= 4)'))
      .toEqual({ framed: 10, shadowed: 4 })
  })

  it('reports nothing for any other failure', () => {
    expect(shrinkRefusalOf(new Error('summarization truncated at the token cap (incomplete checkpoint)'))).toBeUndefined()
    expect(shrinkRefusalOf(undefined)).toBeUndefined()
    expect(shrinkRefusalOf({ message: 'summary is not smaller than the shadowed content' })).toBeUndefined()
  })
})

describe('shrinkRetryCapOf', () => {
  it('caps a retry at half the replaced span', () => {
    expect(shrinkRetryCapOf({ framed: 1999, shadowed: 1966 })).toBe(983)
    expect(shrinkRetryCapOf({ framed: 3486, shadowed: 3256 })).toBe(1628)
  })

  it('never asks for a degenerate summary', () => {
    expect(shrinkRetryCapOf({ framed: 600, shadowed: SHRINK_RETRY_MIN_SHADOWED })).toBe(SHRINK_RETRY_MIN_CAP)
  })

  it('leaves a span too small to summarize alone', () => {
    expect(shrinkRetryCapOf({ framed: 300, shadowed: SHRINK_RETRY_MIN_SHADOWED - 1 })).toBeUndefined()
  })
})

describe('sessionBoundEngine shrink retry', () => {
  it('retries once with the summary capped below the refused span', async () => {
    const { engine, seen, events } = bench({ refusals: 1 })
    await expect(engine.compactRegion(1, 2, { session: { id: 's1' } })).resolves.toBe('compacted')
    expect(seen.map(request => request.maxTokens)).toEqual([65_536, 983])
    expect(events).toEqual([{ sessionId: 's1', framed: 1999, shadowed: 1966, cap: 983 }])
  })

  it('keeps the routed summarization target on the retry', async () => {
    const { engine, seen } = bench({ refusals: 1, route: { provider: 'group', model: 'compact-model' } })
    await engine.compactRegion(1, 2, { session: { id: 's1' } })
    expect(seen.map(request => [request.provider, request.model, request.maxTokens])).toEqual([
      ['group', 'compact-model', 65_536],
      ['group', 'compact-model', 983],
    ])
  })

  it('shapes nothing when the first attempt lands', async () => {
    const { engine, seen, events } = bench({ refusals: 0 })
    await expect(engine.compactRegion(1, 2, { session: { id: 's1' } })).resolves.toBe('compacted')
    expect(seen).toHaveLength(1)
    expect(seen[0]?.maxTokens).toBe(65_536)
    expect(events).toEqual([])
  })

  it('leaves every other failure exactly as the engine raised it', async () => {
    const failure = new Error('summarization truncated at the token cap (incomplete checkpoint)')
    const { engine, seen, events } = bench({ refusals: 1, failure })
    await expect(engine.compactRegion(1, 2, { session: { id: 's1' } })).rejects.toBe(failure)
    expect(seen).toHaveLength(1)
    expect(events).toEqual([])
  })

  it('does not retry an aborted call', async () => {
    const { engine, seen, events } = bench({ refusals: 1 })
    const controller = new AbortController()
    controller.abort()
    await expect(engine.compactRegion(1, 2, { session: { id: 's1' } }, controller.signal))
      .rejects.toThrow(/not smaller than the shadowed content/)
    expect(seen).toHaveLength(1)
    expect(events).toEqual([])
  })

  it('leaves a span too small to summarize alone', async () => {
    const { engine, seen, events } = bench({ refusals: 1, failure: refusal(300, 200) })
    await expect(engine.compactRegion(1, 2, { session: { id: 's1' } })).rejects.toThrow(/not smaller than the shadowed content/)
    expect(seen).toHaveLength(1)
    expect(events).toEqual([])
  })

  it('gives up after one retry', async () => {
    const { engine, seen, events } = bench({ refusals: 2 })
    await expect(engine.compactRegion(1, 2, { session: { id: 's1' } })).rejects.toThrow(/not smaller than the shadowed content/)
    expect(seen.map(request => request.maxTokens)).toEqual([65_536, 983])
    expect(events).toHaveLength(1)
  })

  it('reports no session when the engine was handed none', async () => {
    const { engine, events } = bench({ refusals: 1 })
    await engine.compactRegion(1, 2, {})
    expect(events[0]?.sessionId).toBeUndefined()
  })

  it('copies a frozen request instead of mutating it', async () => {
    const { engine, seen } = bench({ refusals: 1, frozen: true, route: { provider: 'group', model: 'compact-model' } })
    await expect(engine.compactRegion(1, 2, { session: { id: 's1' } })).resolves.toBe('compacted')
    expect(seen.map(request => [request.provider, request.model, request.maxTokens])).toEqual([
      ['group', 'compact-model', 65_536],
      ['group', 'compact-model', 983],
    ])
  })

  it('leaves a host without compactRegion on the official class', () => {
    class NoRegion {
      async compactIfNeeded(): Promise<null> {
        return null
      }
    }
    const Wrapped = sessionBoundEngine(NoRegion as never) as unknown as typeof NoRegion
    expect(Object.getPrototypeOf(Wrapped.prototype)).toBe(NoRegion.prototype)
    expect((Wrapped.prototype as unknown as Record<string, unknown>)['compactRegion']).toBeUndefined()
  })
})
