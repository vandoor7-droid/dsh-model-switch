import { describe, expect, it } from 'vitest'
import { answerGroupView } from '../src/group-rpc.js'

/** A fake context exposing only the services this module reads. */
function bench(options: {
  capacities?: Record<string, { contextWindow: number; defaultMaxTokens?: number } | undefined>
  header?: { provider?: string; model?: string } | undefined
  used?: number | undefined
  services?: readonly string[]
} = {}) {
  const services = options.services ?? ['llm', 'tokenMeter', 'sessions']
  return {
    get(name: string, _optional?: boolean) {
      if (!services.includes(name)) return undefined
      if (name === 'llm') {
        return {
          async resolveModelInfo(provider: string, model: string) {
            const cap = options.capacities?.[`${provider}/${model}`]
            if (cap === undefined) throw new Error('unknown route')
            return { provider, id: model, name: model, context: { contextWindow: cap.contextWindow }, ...(cap.defaultMaxTokens === undefined ? {} : { defaultMaxTokens: cap.defaultMaxTokens }) }
          },
        }
      }
      if (name === 'tokenMeter') return { measure: () => ({ totalTokens: options.used ?? 0 }) }
      if (name === 'sessions') {
        return { get: (id: string) => id === 's1' ? { requestHeader: () => options.header === undefined ? undefined : { config: options.header } } : undefined }
      }
      return undefined
    },
  } as unknown as Parameters<typeof answerGroupView>[0]
}

const groups = { codex: { compactProvider: 'codex', compactModel: 'fast' } }
const extras = { codex: { tight: { group: { compactProvider: 'codex', compactModel: 'narrow' }, label: 'Tight' } } }
const capacities = {
  'codex/fast': { contextWindow: 200_000 },
  'codex/narrow': { contextWindow: 64_000 },
  'codex/big': { contextWindow: 400_000 },
}

describe('answerGroupView', () => {
  it('returns an empty view when the payload names no provider', async () => {
    await expect(answerGroupView(bench(), { providerGroups: groups }, {}))
      .resolves.toEqual({ provider: '', activeId: '', groups: [] })
    await expect(answerGroupView(bench(), { providerGroups: groups }, null))
      .resolves.toEqual({ provider: '', activeId: '', groups: [] })
  })

  it('lists the default group first and marks it active for an un-pinned session', async () => {
    const view = await answerGroupView(
      bench({ capacities, header: { provider: 'codex', model: 'big' } }),
      { providerGroups: groups, providerGroupExtras: extras },
      { provider: 'codex', sessionId: 's1' },
    )
    expect(view.activeId).toBe('')
    expect(view.groups.map(group => group.id)).toEqual(['', 'tight'])
    expect(view.groups[0]!.active).toBe(true)
    expect(view.groups[1]!.label).toBe('Tight')
    // narrow (64k) is below big (400k), so the target reports its window.
    expect(view.groups[1]!.windowTokens).toBe(64_000)
  })

  it('blocks a target whose threshold the session already exceeds', async () => {
    const threshold = Math.floor(64_000 * 0.8)
    const view = await answerGroupView(
      bench({ capacities, header: { provider: 'codex', model: 'big' }, used: threshold }),
      { providerGroups: groups, providerGroupExtras: extras },
      { provider: 'codex', sessionId: 's1' },
    )
    expect(view.groups[1]!.blocked).toBe('over-threshold')
    const below = await answerGroupView(
      bench({ capacities, header: { provider: 'codex', model: 'big' }, used: threshold - 1 }),
      { providerGroups: groups, providerGroupExtras: extras },
      { provider: 'codex', sessionId: 's1' },
    )
    expect(below.groups[1]!.blocked).toBeUndefined()
  })

  it('follows the session pin when the session switched earlier', async () => {
    const view = await answerGroupView(
      bench({ capacities, header: { provider: 'codex', model: 'big' } }),
      { providerGroups: groups, providerGroupExtras: extras, sessionGroupPins: { s1: { provider: 'codex', groupId: 'tight' } } },
      { provider: 'codex', sessionId: 's1' },
    )
    expect(view.activeId).toBe('tight')
    expect(view.groups.find(group => group.id === 'tight')!.active).toBe(true)
    expect(view.groups.find(group => group.id === '')!.blocked).toBeUndefined()
  })

  it('reports no-window when a group pins no compaction model', async () => {
    const view = await answerGroupView(
      bench({ capacities, header: { provider: 'codex', model: 'big' } }),
      { providerGroups: { codex: {} }, providerGroupExtras: { codex: { loose: { group: {}, label: 'Loose' } } } },
      { provider: 'codex', sessionId: 's1' },
    )
    expect(view.groups.find(group => group.id === 'loose')!.blocked).toBe('no-window')
  })

  it('never throws when the optional services are missing', async () => {
    const view = await answerGroupView(
      bench({ services: [] }),
      { providerGroups: groups, providerGroupExtras: extras },
      { provider: 'codex', sessionId: 's1' },
    )
    expect(view.groups.map(group => group.id)).toEqual(['', 'tight'])
    expect(view.groups.every(group => group.windowTokens === undefined)).toBe(true)
  })
})
