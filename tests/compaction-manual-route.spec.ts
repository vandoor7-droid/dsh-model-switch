import { describe, expect, it } from 'vitest'
import type { GenerateOptions, StreamChunk } from '@deepseek-ai/dsh-llm'
import { compactionLlm, type CompactionLlm } from '../src/compaction.js'

/**
 * The manual `/compact` path (official `compactNow`) never enters the shrink
 * wrapper: it calls the region helper directly, so the only thing this plugin
 * does to it is resolve the summarization route per session. These cases lock
 * that boundary - the route rewrite must happen (a pinned group has to win on a
 * manual compact too) and no request shaping may leak into it.
 */

/** One adapter that records every summarization request it was handed. */
function recordingLlm(): { llm: CompactionLlm; seen: GenerateOptions[]; infos: string[] } {
  const seen: GenerateOptions[] = []
  const infos: string[] = []
  const llm: CompactionLlm = {
    stream(options: GenerateOptions): AsyncIterable<StreamChunk> {
      seen.push({ ...options })
      return (async function* () {
        // The engine only needs the stream to end.
      })()
    },
    resolveModelInfo: (provider: string, model: string) => {
      infos.push(`${provider}/${model}`)
      return Promise.resolve({ provider, id: model, name: model, context: { contextWindow: 500_000 } })
    },
  }
  return { llm, seen, infos }
}

/** The envelope the official `summarizeWithLlm` builds for one summarization call. */
function summaryEnvelope(overrides: Partial<GenerateOptions> = {}): GenerateOptions {
  return {
    provider: 'conversation',
    model: 'conversation-model',
    messages: [],
    maxTokens: 65_536,
    sessionId: 's1',
    purpose: 'compaction',
    ...overrides,
  } as GenerateOptions
}

async function drain(stream: AsyncIterable<StreamChunk>): Promise<void> {
  for await (const chunk of stream) void chunk
}

describe('manual compaction route', () => {
  it('rewrites the summarization route and leaves the output cap alone', async () => {
    const { llm, seen } = recordingLlm()
    const proxy = compactionLlm(llm, () => ({ provider: 'magpie', model: 'group/free-1m' }))
    const options = summaryEnvelope()
    await drain(proxy.stream(options))
    expect([options.provider, options.model]).toEqual(['magpie', 'group/free-1m'])
    // No shrink retry is in flight on the manual path, so no cap is applied.
    expect(options.maxTokens).toBe(65_536)
    expect(seen).toHaveLength(1)
  })

  it('mutates the envelope in place so the durable record names the real writer', async () => {
    const { llm, seen } = recordingLlm()
    const proxy = compactionLlm(llm, () => ({ provider: 'magpie', model: 'group/free-1m' }))
    const options = summaryEnvelope()
    await drain(proxy.stream(options))
    // `summarizeWithLlm` returns `options.provider`/`options.model` after the
    // stream ends, which is what `compaction/summary` durably records.
    expect(seen[0]).toMatchObject({ provider: 'magpie', model: 'group/free-1m' })
    expect(options).toMatchObject({ provider: 'magpie', model: 'group/free-1m' })
  })

  it('copies a frozen envelope instead of throwing', async () => {
    const { llm, seen } = recordingLlm()
    const proxy = compactionLlm(llm, () => ({ provider: 'magpie', model: 'group/free-1m' }))
    const options = Object.freeze(summaryEnvelope()) as GenerateOptions
    await drain(proxy.stream(options))
    expect(options.provider).toBe('conversation')
    expect(seen[0]).toMatchObject({ provider: 'magpie', model: 'group/free-1m' })
  })

  it('leaves the engine route when no route resolves', async () => {
    const { llm, seen } = recordingLlm()
    const proxy = compactionLlm(llm, () => undefined)
    const options = summaryEnvelope()
    await drain(proxy.stream(options))
    expect(seen[0]).toMatchObject({ provider: 'conversation', model: 'conversation-model', maxTokens: 65_536 })
  })

  it('touches no other purpose and no session-less call', async () => {
    const { llm, seen } = recordingLlm()
    const proxy = compactionLlm(llm, () => ({ provider: 'magpie', model: 'group/free-1m' }))
    await drain(proxy.stream(summaryEnvelope({ purpose: 'agent' as GenerateOptions['purpose'] })))
    await drain(proxy.stream(summaryEnvelope({ sessionId: undefined })))
    expect(seen.map(request => [request.provider, request.model])).toEqual([
      ['conversation', 'conversation-model'],
      ['conversation', 'conversation-model'],
    ])
  })

  it('keeps the engine route when the resolver throws', async () => {
    const { llm, seen } = recordingLlm()
    const errors: unknown[] = []
    const proxy = compactionLlm(llm, () => { throw new Error('settings unavailable') }, cause => { errors.push(cause) })
    await drain(proxy.stream(summaryEnvelope()))
    expect(seen[0]).toMatchObject({ provider: 'conversation', model: 'conversation-model' })
    expect(errors).toHaveLength(1)
  })

  it('passes capacity lookups through to the real adapter', async () => {
    const { llm, infos } = recordingLlm()
    const proxy = compactionLlm(llm, () => ({ provider: 'magpie', model: 'group/free-1m' }))
    const info = await proxy.resolveModelInfo('conversation', 'conversation-model')
    expect(info.context?.contextWindow).toBe(500_000)
    expect(infos).toEqual(['conversation/conversation-model'])
  })
})
