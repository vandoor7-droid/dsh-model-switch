import { describe, expect, it } from 'vitest'
import { answerGroupView } from '../src/group-rpc.js'

/** A fake context exposing only the services this module reads. */
function bench(options: {
  capacities?: Record<string, { contextWindow: number; defaultMaxTokens?: number } | undefined>
  header?: { provider?: string; model?: string } | undefined
  used?: number | undefined
  services?: readonly string[]
  /** Stored config of the official compaction row; the view prices with it. */
  compactionConfig?: Record<string, unknown> | undefined
  /** Whether the profile has an official compaction row at all. */
  row?: boolean
} = {}) {
  const services = options.services ?? ['llm', 'tokenMeter', 'sessions', 'loader']
  const entry = { id: 'compaction-basic', options: { config: options.compactionConfig ?? {} } }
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
      if (name === 'loader') return { entries: () => (options.row === false ? [] : [entry]).values() }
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
// Engine-shaped zero headroom keeps the plain 64k/51.2k numbers under test.
const bare = { headroomTokens: 0 }

describe('answerGroupView', () => {
  it('returns an empty view when the payload names no provider', async () => {
    await expect(answerGroupView(bench(), { providerGroups: groups }, {}))
      .resolves.toEqual({ provider: '', activeId: '', groups: [] })
    await expect(answerGroupView(bench(), { providerGroups: groups }, null))
      .resolves.toEqual({ provider: '', activeId: '', groups: [] })
  })

  it('lists the default group first and marks it active for an un-pinned session', async () => {
    const view = await answerGroupView(
      bench({ capacities, header: { provider: 'codex', model: 'big' }, compactionConfig: bare }),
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
    // Engine-priced threshold: min(64000*0.8, 64000-0 reservation - 0 headroom) = 51 200.
    const threshold = Math.floor(64_000 * 0.8)
    const view = await answerGroupView(
      bench({ capacities, header: { provider: 'codex', model: 'big' }, used: threshold, compactionConfig: bare }),
      { providerGroups: groups, providerGroupExtras: extras },
      { provider: 'codex', sessionId: 's1' },
    )
    expect(view.groups[1]!.blocked).toBe('over-threshold')
    const below = await answerGroupView(
      bench({ capacities, header: { provider: 'codex', model: 'big' }, used: threshold - 1, compactionConfig: bare }),
      { providerGroups: groups, providerGroupExtras: extras },
      { provider: 'codex', sessionId: 's1' },
    )
    expect(below.groups[1]!.blocked).toBeUndefined()
  })

  // Regression (lab, 0.6.3): the view advertised 128 000 for a 500k main route
  // reserving 128k of output — resolveCompactSpec then leaves zero message
  // budget at that window and every pressure pass throws. The view must not
  // promise what the engine cannot price.
  it('drops a narrowing the engine would reject for its own message budget', async () => {
    const regressed = {
      'codex/probe-main': { contextWindow: 500_000, defaultMaxTokens: 128_000 },
      'codex/small': { contextWindow: 128_000, defaultMaxTokens: 16_000 },
    }
    const view = await answerGroupView(
      bench({ capacities: regressed, header: { provider: 'codex', model: 'probe-main' }, compactionConfig: {} }),
      { providerGroups: { codex: {} }, providerGroupExtras: { codex: { deep: { group: { compactProvider: 'codex', compactModel: 'small' }, label: 'Deep' } } } },
      { provider: 'codex', sessionId: 's1' },
    )
    const deep = view.groups.find(group => group.id === 'deep')!
    expect(deep.windowTokens).toBeUndefined()
    expect(deep.blocked).toBeUndefined()
  })

  it('prices the threshold with the row modelPolicies override for the exact route', async () => {
    // Row default headroom kills the 64k narrowing, but the header route has an
    // exact override with no headroom, so the narrowed window comes back.
    const view = await answerGroupView(
      bench({
        capacities,
        header: { provider: 'codex', model: 'big' },
        used: Math.floor(64_000 * 0.8),
        compactionConfig: {
          headroomTokens: 200_000,
          modelPolicies: [{ provider: 'codex', model: 'big', headroomTokens: 0 }],
        },
      }),
      { providerGroups: groups, providerGroupExtras: extras },
      { provider: 'codex', sessionId: 's1' },
    )
    expect(view.groups[1]!.windowTokens).toBe(64_000)
    expect(view.groups[1]!.blocked).toBe('over-threshold')
  })

  it('follows the session pin when the session switched earlier', async () => {
    const view = await answerGroupView(
      bench({ capacities, header: { provider: 'codex', model: 'big' }, compactionConfig: bare }),
      { providerGroups: groups, providerGroupExtras: extras, sessionGroupPins: { s1: { provider: 'codex', groupId: 'tight' } } },
      { provider: 'codex', sessionId: 's1' },
    )
    expect(view.activeId).toBe('tight')
    expect(view.groups.find(group => group.id === 'tight')!.active).toBe(true)
    expect(view.groups.find(group => group.id === '')!.blocked).toBeUndefined()
  })

  it('reports no-window when a group pins no compaction model', async () => {
    const view = await answerGroupView(
      bench({ capacities, header: { provider: 'codex', model: 'big' }, compactionConfig: bare }),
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

  it('falls back to package defaults when the profile has no compaction row', async () => {
    // No row => no config: the default 65 536 headroom prices the engine, and
    // a 64k candidate cannot hold it, so nothing is advertised.
    const view = await answerGroupView(
      bench({ capacities, header: { provider: 'codex', model: 'big' }, row: false }),
      { providerGroups: groups, providerGroupExtras: extras },
      { provider: 'codex', sessionId: 's1' },
    )
    expect(view.groups.find(group => group.id === 'tight')!.windowTokens).toBeUndefined()
  })

  // The active row is the one place the user can see the budget the engine
  // actually prices, so it reports the window it runs rather than nothing.
  it('reports the running window on the active row', async () => {
    const view = await answerGroupView(
      bench({ capacities, header: { provider: 'codex', model: 'big' }, compactionConfig: bare }),
      { providerGroups: groups, providerGroupExtras: extras, sessionGroupPins: { s1: { provider: 'codex', groupId: 'tight' } } },
      { provider: 'codex', sessionId: 's1' },
    )
    const active = view.groups.find(group => group.active)!
    expect(active.id).toBe('tight')
    expect(active.windowTokens).toBe(64_000)
  })

  // A pin outlives the group row it names, so a deleted group must not stay
  // reported as the active one; the provider's default group is what a session
  // actually falls back to.
  it('normalizes a pin that names a group the provider no longer lists', async () => {
    const view = await answerGroupView(
      bench({ capacities, header: { provider: 'codex', model: 'big' }, compactionConfig: bare }),
      { providerGroups: groups, providerGroupExtras: extras, sessionGroupPins: { s1: { provider: 'codex', groupId: 'deleted' } } },
      { provider: 'codex', sessionId: 's1' },
    )
    expect(view.activeId).toBe('')
    expect(view.groups.find(group => group.id === '')!.active).toBe(true)
  })
})
