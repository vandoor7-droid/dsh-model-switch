import { describe, expect, it, vi } from 'vitest'
import { summarizeBounded, summaryInputBudget, summaryInputTokens, type BoundedSummaryInput } from '../src/bounded-summary.js'

const user = (text: string) => ({ role: 'user', content: [{ type: 'text', text }] })
const assistant = (text: string) => ({ role: 'assistant', content: [{ type: 'text', text }] })

describe('adapter-safe summary batches', () => {
  it('keeps an already fitting native replay untouched', async () => {
    const input = { messages: [user('short')], inputTokens: 100 }
    const invoke = vi.fn(async (_batch: BoundedSummaryInput) => ({ summary: [{ type: 'text', text: 'ok' }] }))
    await summarizeBounded(input, 200_000, 16_384, invoke)
    expect(invoke).toHaveBeenCalledOnce()
    expect(invoke.mock.calls[0]?.[0]).toBe(input)
  })

  it('fits the strict 200k adapter at the complete 16384 output cap without omitting a turn', async () => {
    const a = 'A'.repeat(325_025), b = 'B'.repeat(325_025)
    const system = { role: 'system', content: [{ type: 'text', text: 'S'.repeat(6_243) }] }
    const tools = [{ name: 'tool', parameters: 'X'.repeat(29_139) }]
    const input = { messages: [system, user(a), assistant('ok'), user(b), assistant('ok')], tools, inputTokens: 172_000 }
    const requests: BoundedSummaryInput[] = []
    const result = await summarizeBounded(input, 200_000, 16_384, async batch => {
      requests.push(batch)
      const wireInput = summaryInputTokens(batch.messages, batch.tools)
      // Replicate pi-ai's actual secondary fitting branch.
      let room = 200_000 - wireInput - Math.max(4096, Math.ceil(wireInput * .15))
      if (room < 32_768) room = Math.min(32_768, 200_000-wireInput-4096)
      expect(Math.min(16_384, Math.max(1, room))).toBe(16_384)
      expect(batch.inputTokens).toBeLessThanOrEqual(summaryInputBudget(200_000, 16_384))
      return { summary: [{ type: 'text', text: 'checkpoint '+requests.length }] }
    })
    expect(requests).toHaveLength(2)
    expect(requests[0]?.messages).toEqual([system, user(a), assistant('ok')])
    expect(requests[1]?.messages[0]).toEqual(system)
    expect(JSON.stringify(requests[1]?.messages[1])).toContain('checkpoint 1')
    expect(requests[1]?.messages.slice(2)).toEqual([user(b), assistant('ok')])
    expect(requests.every(x=>x.tools===tools)).toBe(true)
    expect(result.summary[0]?.text).toBe('checkpoint 2')
  })

  it('preserves a giant text-only turn in ordered fragments and carries summaries forward', async () => {
    const text = '𠮷abc'.repeat(115_000)
    const fragments: string[] = []
    await summarizeBounded({ messages: [user(text), assistant('ok')], inputTokens: 300_000 }, 200_000, 16_384, async batch => {
      for (const message of batch.messages) if (message.role==='user') {
        const value = (message.content?.[0] as { text: string }).text
        if (!value.startsWith('<compacted-summary>')) fragments.push(value)
      }
      expect(summaryInputTokens(batch.messages, batch.tools)).toBeLessThanOrEqual(summaryInputBudget(200_000, 16_384))
      return { summary: [{ type: 'text', text: 'partial checkpoint' }] }
    })
    expect(fragments.length).toBeGreaterThan(1)
    expect(fragments.join('')).toBe(text)
    expect(fragments.every(fragment => !/[\uD800-\uDBFF]$/u.test(fragment))).toBe(true)
  })

  it('fails closed before emitting an indivisible oversized tool exchange', async () => {
    const invoke = vi.fn()
    const input = { messages: [user('request'), { role: 'assistant', content: [{ type: 'tool-call', name: 'thing', arguments: 'X'.repeat(800_000) }] }, {role: 'tool', content:[{type:'text',text:'done'}]}], inputTokens: 250_000 }
    await expect(summarizeBounded(input, 200_000, 16_384, invoke)).rejects.toThrow(/oversized|cannot fit|no room/)
    expect(invoke).not.toHaveBeenCalled()
  })
})
