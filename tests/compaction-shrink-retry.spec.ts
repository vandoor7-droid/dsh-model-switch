import { describe, expect, it } from 'vitest'
import type { GenerateOptions, StreamChunk } from '@deepseek-ai/dsh-llm'
import {
  SHRINK_RETRY_FRAMING_TOKENS,
  SHRINK_RETRY_MIN_CAP,
  SHRINK_RETRY_MIN_SHADOWED,
  compactionLlm,
  sessionBoundEngine,
  shrinkRefusalOf,
  shrinkRetryCapOf,
  type CompactionLlm,
  type ShrinkRetryEvent,
  type ShrinkRetryFailure,
} from '../src/compaction.js'

/** The official refusal, in the exact wording the engine throws. */
function refusal(framed: number, shadowed: number): Error {
  return new Error(`summary is not smaller than the shadowed content (${framed} estimated framed tokens >= ${shadowed})`)
}

/** The official failure a capped request produces when the model cannot finish inside it. */
function truncated(): Error & { code: string } {
  const error = new Error('summarization truncated at the token cap (incomplete checkpoint)') as Error & { code: string }
  error.code = 'MAX_TOKENS'
  return error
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
 * refuses as many times as configured, exactly like the official shrink check.
 * `retryFailure` replaces the error on every attempt after the first, so a test
 * can make the fallback fail for a different reason than the refusal it answers.
 */
class RefusingEngine {
  static refusals = 0
  static failure: unknown = refusal(1999, 1966)
  static retryFailure: unknown = undefined
  static frozen = false

  private attempts = 0

  constructor(private readonly llm: CompactionLlm) {}

  async compactIfNeeded(): Promise<unknown> {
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
    this.attempts += 1
    if (RefusingEngine.refusals > 0) {
      RefusingEngine.refusals -= 1
      const retry = this.attempts > 1 && RefusingEngine.retryFailure !== undefined
      throw retry ? RefusingEngine.retryFailure : RefusingEngine.failure
    }
    return 'compacted'
  }
}

/**
 * The same engine driven the way the official pressure loop drives it: one
 * `compactIfNeeded` invocation, two refused regions inside it.
 */
class PressureEngine extends RefusingEngine {
  override async compactIfNeeded(): Promise<unknown[]> {
    const outcomes: unknown[] = []
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        await this.compactRegion(1, 2, { session: { id: 's1' } })
        outcomes.push('compacted')
      } catch (error) {
        outcomes.push(error)
      }
    }
    return outcomes
  }
}

/**
 * The alpha line's shape: no `compactRegion` at all, only the private
 * `compactRange` step its pressure, model-switch and overflow paths call.
 */
class RangeOnlyEngine extends RefusingEngine {
  override async compactRegion(_start: unknown, _end: unknown, _agent: unknown, _signal?: AbortSignal): Promise<string> {
    throw new Error('the alpha line has no compactRegion step')
  }

  async compactRange(start: unknown, end: unknown, agent: unknown, signal?: AbortSignal): Promise<string> {
    // The real summarize+refuse body, reached past this class's own override.
    return super.compactRegion(start, end, agent, signal)
  }
}

/** One wrapped engine over a recording adapter, with both retry diagnostics. */
function bench(options: {
  refusals?: number
  failure?: unknown
  retryFailure?: unknown
  route?: { provider: string; model: string }
  frozen?: boolean
  pressure?: boolean
  /** Mount the alpha line's shape: only `compactRange`, no `compactRegion`. */
  rangeOnly?: boolean
} = {}) {
  RefusingEngine.refusals = options.refusals ?? 0
  RefusingEngine.failure = options.failure ?? refusal(1999, 1966)
  RefusingEngine.retryFailure = options.retryFailure
  RefusingEngine.frozen = options.frozen ?? false
  const { llm, seen } = recordingLlm()
  const events: ShrinkRetryEvent[] = []
  const failures: ShrinkRetryFailure[] = []
  const proxy = compactionLlm(llm, () => options.route)
  const base = options.rangeOnly === true ? RangeOnlyEngine : options.pressure === true ? PressureEngine : RefusingEngine
  const Bound = sessionBoundEngine(base as never, event => { events.push(event) }, event => { failures.push(event) }) as unknown as typeof RefusingEngine
  return { engine: new Bound(proxy), seen, events, failures }
}

describe('shrinkRefusalOf', () => {
  it('reads both counts out of the official refusal', () => {
    expect(shrinkRefusalOf(refusal(1999, 1966))).toEqual({ framed: 1999, shadowed: 1966 })
    expect(shrinkRefusalOf('summary is not smaller than the shadowed content (10 estimated framed tokens >= 4)'))
      .toEqual({ framed: 10, shadowed: 4 })
  })

  it('reports nothing for any other failure', () => {
    expect(shrinkRefusalOf(truncated())).toBeUndefined()
    expect(shrinkRefusalOf(undefined)).toBeUndefined()
    expect(shrinkRefusalOf({ message: 'summary is not smaller than the shadowed content' })).toBeUndefined()
  })
}) 

describe('shrinkRetryCapOf', () => {
  it('caps a retry at half the replaced span, minus the checkpoint framing', () => {
    expect(shrinkRetryCapOf({ framed: 1999, shadowed: 1966 })).toBe(885)
    expect(shrinkRetryCapOf({ framed: 3486, shadowed: 3256 })).toBe(1530)
  })

  it('leaves the framing room to stay under the refused span', () => {
    const refusalShape = { framed: 2245, shadowed: 2231 }
    const cap = shrinkRetryCapOf(refusalShape)
    expect(cap).toBeDefined()
    // The check compares framed tokens against the span, so a cap that ignores
    // the framing can never win even when the model obeys it exactly.
    expect((cap ?? 0) + SHRINK_RETRY_FRAMING_TOKENS).toBeLessThan(refusalShape.shadowed)
  })

  it('refuses to retry a span too small to survive the framing', () => {
    // floor(512 * 0.5) is exactly the floor, before any framing is charged.
    expect(shrinkRetryCapOf({ framed: 600, shadowed: SHRINK_RETRY_MIN_SHADOWED })).toBeUndefined()
    expect(shrinkRetryCapOf({ framed: 300, shadowed: SHRINK_RETRY_MIN_SHADOWED - 1 })).toBeUndefined()
  })

  it('still retries the smallest span that can land a real summary', () => {
    expect(shrinkRetryCapOf({ framed: 700, shadowed: 708 })).toBe(SHRINK_RETRY_MIN_CAP)
    expect(shrinkRetryCapOf({ framed: 700, shadowed: 707 })).toBeUndefined()
  })
}) 

describe('sessionBoundEngine shrink retry', () => {
  it('retries once with the summary capped below the refused span', async () => {
    const { engine, seen, events } = bench({ refusals: 1 })
    await expect(engine.compactRegion(1, 2, { session: { id: 's1' } })).resolves.toBe('compacted')
    expect(seen.map(request => request.maxTokens)).toEqual([65_536, 885])
    expect(events).toEqual([{ sessionId: 's1', framed: 1999, shadowed: 1966, cap: 885 }])
  })

  it('wraps the alpha line\'s private compactRange step too', async () => {
    // Pressure, model-switch and overflow on the alpha line call this step directly,
    // so wrapping only `compactRegion` would miss every automatic trigger there.
    const { engine, seen, events } = bench({ refusals: 1, rangeOnly: true })
    const range = engine as unknown as { compactRange: (start: unknown, end: unknown, agent: unknown) => Promise<string> }
    await expect(range.compactRange(1, 2, { session: { id: 's1' } })).resolves.toBe('compacted')
    expect(seen.map(request => request.maxTokens)).toEqual([65_536, 885])
    expect(events).toEqual([{ sessionId: 's1', framed: 1999, shadowed: 1966, cap: 885 }])
  })

  it('keeps the routed summarization target on the retry', async () => {
    const { engine, seen } = bench({ refusals: 1, route: { provider: 'group', model: 'compact-model' } })
    await engine.compactRegion(1, 2, { session: { id: 's1' } })
    expect(seen.map(request => [request.provider, request.model, request.maxTokens])).toEqual([
      ['group', 'compact-model', 65_536],
      ['group', 'compact-model', 885],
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
    const failure = truncated()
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

  it('gives up after one retry and keeps the refusal it started from', async () => {
    const failure = refusal(1999, 1966)
    const { engine, seen, events, failures } = bench({ refusals: 2, failure })
    await expect(engine.compactRegion(1, 2, { session: { id: 's1' } })).rejects.toBe(failure)
    expect(seen.map(request => request.maxTokens)).toEqual([65_536, 885])
    expect(events).toHaveLength(1)
    expect(failures).toHaveLength(1)
    expect(failures[0]?.cause).toBe(failure)
  })

  it('re-raises the refusal when the retry fails for another reason', async () => {
    const failure = refusal(2245, 2231)
    const secondary = truncated()
    const { engine, seen, events, failures } = bench({ refusals: 2, failure, retryFailure: secondary })
    // The user was owed the shrink refusal; the truncation is a diagnostic only.
    await expect(engine.compactRegion(1, 2, { session: { id: 's1' } })).rejects.toBe(failure)
    expect(seen.map(request => request.maxTokens)).toEqual([65_536, 1017])
    expect(events).toHaveLength(1)
    expect(failures).toHaveLength(1)
    expect(failures[0]).toEqual({ sessionId: 's1', framed: 2245, shadowed: 2231, cap: 1017, cause: secondary })
  })

  it('spends at most one retry per compactIfNeeded invocation', async () => {
    const { engine, seen, events } = bench({ refusals: 3, pressure: true })
    const outcomes = await (engine as unknown as PressureEngine).compactIfNeeded()
    expect(outcomes).toHaveLength(2)
    expect(outcomes.every(outcome => outcome instanceof Error)).toBe(true)
    // One refusal retried, the second refusal in the same call answered without
    // another summarization request.
    expect(seen.map(request => request.maxTokens)).toEqual([65_536, 885, 65_536])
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
      ['group', 'compact-model', 885],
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
