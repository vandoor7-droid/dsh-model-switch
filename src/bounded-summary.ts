/**
 * Keep summary requests within both DSH's and pi-ai's independent context
 * fitters. The latter estimates 3.5 characters/token, not DSH's four, and
 * reserves a further 4096 tokens / 15%. Never raise an adapter's cap.
 */
type SummaryMessage = { readonly role: string; readonly content?: readonly unknown[]; readonly [key: string]: unknown }
export interface BoundedSummaryInput {
  readonly messages: readonly SummaryMessage[]
  readonly inputTokens: number
  readonly tools?: readonly unknown[]
  readonly [key: string]: unknown
}
type SummaryResult = { readonly summary: readonly unknown[] }

/** Conservative envelope price, including tool schemas and message metadata. */
export function summaryInputTokens(messages: readonly SummaryMessage[], tools?: readonly unknown[]): number {
  return Math.ceil(JSON.stringify([messages, tools ?? []]).length / 3.5) + 16 * messages.length
}

/** Allow both native fitters, plus summary instruction and serializer overhead. */
export function summaryInputBudget(window: number, cap: number): number {
  return Math.floor(Math.min(
    window - Math.ceil(cap * 4 / 3),
    (window - cap) / 1.15,
    window - cap - 4096,
  )) - 2048
}

function previousSummary(result: SummaryResult): SummaryMessage {
  const text = result.summary.map(block => {
    if (block && typeof block === 'object' && 'text' in block && typeof block.text === 'string') return block.text
    throw new Error('model-switch: non-text checkpoint cannot be carried into the next summarization batch')
  }).join('\n')
  if (!text.trim()) throw new Error('model-switch: empty intermediate checkpoint')
  return { role: 'user', content: [{ type: 'text', text: '<compacted-summary>\n' + text + '\n</compacted-summary>\nThe checkpoint above summarizes the preceding history. Integrate the following continuation into it.' }] }
}

/**
 * Recursively compact balanced user-turn batches before native checkpoint
 * commit. All non-system messages are included once, in order; the system
 * head is replayed each time and the previous summary is merged forward.
 * Only a single oversized plain user text message can be split; tool call
 * exchanges are never cut. If a bounded batch cannot be made, fail before
 * committing a checkpoint rather than silently omitting history.
 */
export async function summarizeBounded<T extends SummaryResult>(
  input: BoundedSummaryInput,
  window: number,
  cap: number,
  summarize: (batch: BoundedSummaryInput) => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  const budget = summaryInputBudget(window, cap)
  const price = (messages: readonly SummaryMessage[]) => summaryInputTokens(messages, input.tools)
  if (budget <= 0) throw new Error('model-switch: summary target window cannot fit the configured output and safety reserve')
  if (Math.max(input.inputTokens, price(input.messages)) <= budget) return summarize(input)
  const system: SummaryMessage[] = []
  let start = 0
  while (input.messages[start]?.role === 'system') system.push(input.messages[start++]!)
  const groups: SummaryMessage[][] = []
  for (const message of input.messages.slice(start)) {
    if (message.role === 'user' || groups.length === 0) groups.push([])
    groups.at(-1)!.push(message)
  }
  if (groups.length === 0) throw new Error('model-switch: oversized summary system head has no safe split')
  let result: T | undefined
  let calls = 0
  const base = () => result === undefined ? system : [...system, previousSummary(result)]
  const run = async (batch: SummaryMessage[]): Promise<void> => {
    signal?.throwIfAborted()
    if (++calls > 128) throw new Error('model-switch: bounded summary exceeded 128 batches; no checkpoint committed')
    const messages = [...base(), ...batch]
    const estimated = price(messages)
    if (estimated > budget) throw new Error('model-switch: a summary batch cannot fit the target context')
    result = await summarize({ ...input, messages, inputTokens: estimated })
    signal?.throwIfAborted()
  }
  let pending: SummaryMessage[] = []
  for (const group of groups) {
    signal?.throwIfAborted()
    if (price([...base(), ...pending, ...group]) <= budget) {
      pending.push(...group)
      continue
    }
    if (pending.length !== 0) { await run(pending); pending = [] }
    if (price([...base(), ...group]) <= budget) { pending.push(...group); continue }
    // A giant plain user message can span several native requests without
    // discarding a character. Other oversized groups may contain an
    // inseparable tool exchange; fail safely rather than truncate them.
    const first = group[0]
    const content = first?.content
    if (first?.role !== 'user' || content?.length !== 1 || !content[0] || typeof content[0] !== 'object' || !('text' in content[0]) || typeof content[0].text !== 'string' || !('type' in content[0]) || content[0].type !== 'text') {
      throw new Error('model-switch: indivisible summary turn exceeds the target context; no checkpoint committed')
    }
    if (price([...base(), ...group.slice(1)]) > budget) throw new Error('model-switch: oversized indivisible tool exchange cannot fit; no checkpoint committed')
    const block = content[0]
    const text = block.text as string
    let offset = 0
    while (offset < text.length) {
      const fragment = (end: number): SummaryMessage => ({ ...first, content: [{ ...block, text: text.slice(offset, end) }] })
      if (price([...base(), fragment(text.length), ...group.slice(1)]) <= budget) {
        pending.push(fragment(text.length), ...group.slice(1))
        offset = text.length
        break
      }
      let lo = offset + 1, hi = text.length
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2)
        if (price([...base(), fragment(mid)]) <= budget) lo = mid
        else hi = mid - 1
      }
      // Never split a UTF-16 surrogate pair.
      let end = lo
      if (end < text.length && /[\uD800-\uDBFF]/u.test(text[end - 1]!)) end--
      if (end <= offset || price([...base(), fragment(end)]) > budget) throw new Error('model-switch: summary target leaves no room for a text fragment')
      // Leave room for the final user fragment and its following tool/assistant
      // messages, rather than leaving an orphaned assistant-only turn.
      if (end === text.length && group.length > 1) {
        end--
        if (/[\uD800-\uDBFF]/u.test(text[end - 1]!)) end--
      }
      if (end <= offset) throw new Error('model-switch: oversized tool exchange cannot be safely split')
      await run([fragment(end)])
      offset = end
    }
  }
  if (pending.length !== 0) await run(pending)
  if (result === undefined) throw new Error('model-switch: no summary batch produced a checkpoint')
  return result
}
