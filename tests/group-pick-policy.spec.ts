import { describe, expect, it } from 'vitest'
import { routesOnlyGroupApplies, shouldReleaseGroupOnPick } from '../src/group-pick-policy.ts'
import type { ConfigGroup, SessionGroupState } from '../src/config-group.ts'

const routesOnly: ConfigGroup = { groupId: 'g', label: 'G', routes: {} } as ConfigGroup
const pinned = { groupId: 'p', label: 'P', main: { provider: 'magpie', model: 'm' }, routes: {} } as ConfigGroup
const state: SessionGroupState = { groupId: 'g', home: { provider: 'magpie', model: 'm1' } }

describe('group release on main-model pick', () => {
  it('keeps a routes-only group when another model of the same supplier is chosen', () => {
    expect(shouldReleaseGroupOnPick(state, routesOnly, 'magpie')).toBe(false)
  })
  it('drops a routes-only group when the supplier changes', () => {
    expect(shouldReleaseGroupOnPick(state, routesOnly, 'open-design')).toBe(true)
  })
  it('does nothing without a stored group and releases a main-pinned group on an ordinary pick', () => {
    expect(shouldReleaseGroupOnPick(undefined, routesOnly, 'ark')).toBe(false)
    expect(shouldReleaseGroupOnPick({ groupId: 'g' }, routesOnly, 'ark')).toBe(false)
    expect(shouldReleaseGroupOnPick({ groupId: 'p', home: { provider: 'ark', model: 'x' } }, pinned, 'magpie')).toBe(true)
  })
  it('keeps a routes-only group applicable only to its home supplier while the home is known', () => {
    expect(routesOnlyGroupApplies(state, 'magpie')).toBe(true)
    expect(routesOnlyGroupApplies(state, 'open-design')).toBe(false)
    expect(routesOnlyGroupApplies(state, '')).toBe(true)
    expect(routesOnlyGroupApplies({ groupId: 'g' }, 'open-design')).toBe(true)
    expect(routesOnlyGroupApplies({ groupId: 'g', home: { provider: '  ', model: 'm' } }, 'open-design')).toBe(true)
    expect(routesOnlyGroupApplies(undefined, 'open-design')).toBe(true)
    expect(shouldReleaseGroupOnPick(state, routesOnly, '  ')).toBe(false)
  })
})
