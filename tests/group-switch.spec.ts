import { describe, expect, it } from 'vitest'
import { GROUP_SWITCH_THRESHOLD_RATIO, groupSwitchView, switchBlockOf } from '../src/group-switch.js'

const groups = { codex: { compactProvider: 'codex', compactModel: 'fast' } }
const extras = {
  codex: {
    deep: { group: { compactProvider: 'codex', compactModel: 'wide' }, label: 'Deep' },
    tight: { group: { compactProvider: 'codex', compactModel: 'narrow' }, label: '' },
  },
}
// The default group's compaction model ('fast') reports no narrowing, so the
// main capacity stands; the extras narrow to their own windows.
const capacities: Record<string, { contextWindow: number } | undefined> = {
  '': { contextWindow: 200_000 },
  deep: { contextWindow: 200_000 },
  tight: { contextWindow: 64_000 },
}
const resolve = (id: string) => capacities[id]

describe('groupSwitchView', () => {
  it('returns an empty view for a blank provider', () => {
    expect(groupSwitchView(undefined, '', undefined, undefined, () => undefined, undefined))
      .toEqual({ provider: '', activeId: '', groups: [] })
  })

  it('lists the default group first and marks the running one active', () => {
    const view = groupSwitchView({ providerGroups: groups, providerGroupExtras: extras }, 'codex', undefined, { contextWindow: 200_000 }, resolve, 0)
    expect(view.activeId).toBe('')
    expect(view.groups.map(item => item.id)).toEqual(['', 'deep', 'tight'])
    expect(view.groups[0]!.active).toBe(true)
    expect(view.groups[0]!.blocked).toBe('already-active')
    expect(view.groups[1]!.label).toBe('Deep')
  })

  it('follows the session pin to mark a non-default group active', () => {
    const view = groupSwitchView(
      { providerGroups: groups, providerGroupExtras: extras, sessionGroupPins: { s1: { provider: 'codex', groupId: 'deep' } } },
      'codex', 's1', { contextWindow: 200_000 }, resolve, 0,
    )
    expect(view.activeId).toBe('deep')
    expect(view.groups.find(item => item.id === 'deep')!.active).toBe(true)
    expect(view.groups.find(item => item.id === '')!.blocked).toBeUndefined()
  })

  it('ignores a pin recorded for another provider', () => {
    const view = groupSwitchView(
      { providerGroups: groups, providerGroupExtras: extras, sessionGroupPins: { s1: { provider: 'grok', groupId: 'deep' } } },
      'codex', 's1', { contextWindow: 200_000 }, resolve, 0,
    )
    expect(view.activeId).toBe('')
  })

  it('blocks a target whose narrowed window is already exceeded', () => {
    // tight narrows 200k down to 64k, so its threshold is 51 200 tokens.
    const threshold = Math.floor(64_000 * GROUP_SWITCH_THRESHOLD_RATIO)
    const view = groupSwitchView({ providerGroups: groups, providerGroupExtras: extras }, 'codex', undefined, { contextWindow: 200_000 }, resolve, threshold)
    expect(view.groups.find(item => item.id === 'tight')!.blocked).toBe('over-threshold')
    expect(view.groups.find(item => item.id === 'tight')!.windowTokens).toBe(64_000)
    // One token below the threshold is still switchable.
    const below = groupSwitchView({ providerGroups: groups, providerGroupExtras: extras }, 'codex', undefined, { contextWindow: 200_000 }, resolve, threshold - 1)
    expect(below.groups.find(item => item.id === 'tight')!.blocked).toBeUndefined()
  })

  it('does not block when the target leaves the window unchanged', () => {
    const view = groupSwitchView({ providerGroups: groups, providerGroupExtras: extras }, 'codex', undefined, { contextWindow: 200_000 }, resolve, 10_000_000)
    // deep equals the main capacity: nothing narrows, so nothing to exceed.
    expect(view.groups.find(item => item.id === 'deep')!.blocked).toBeUndefined()
  })

  it('reports no-window when the group has no compaction model to compare', () => {
    const view = groupSwitchView({ providerGroups: groups, providerGroupExtras: extras }, 'codex', undefined, { contextWindow: 200_000 }, () => undefined, 0)
    expect(view.groups.find(item => item.id === 'deep')!.blocked).toBe('no-window')
  })

  it('leaves groups selectable when the main capacity is unknown', () => {
    const view = groupSwitchView({ providerGroups: groups, providerGroupExtras: extras }, 'codex', undefined, undefined, resolve, 999_999)
    expect(view.groups.find(item => item.id === 'tight')!.blocked).toBeUndefined()
  })
})

describe('switchBlockOf', () => {
  it('reports the block of the requested target', () => {
    const view = groupSwitchView({ providerGroups: groups, providerGroupExtras: extras }, 'codex', undefined, { contextWindow: 200_000 }, resolve, 60_000)
    expect(switchBlockOf(view, 'tight')).toBe('over-threshold')
    expect(switchBlockOf(view, '')).toBe('already-active')
    expect(switchBlockOf(view, 'missing')).toBe('no-window')
  })
})
