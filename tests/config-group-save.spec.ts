import { describe, expect, it, vi } from 'vitest'
import { saveConfigGroupFenced, saveConfigGroupsEnabledFenced, saveDefaultConfigGroupFenced, CONFIG_GROUP_SAVE_ATTEMPTS } from '../src/client/config-group-save.js'
import type { ConfigGroup } from '../src/config-group.js'

const DEEP: ConfigGroup = {
  groupId: 'deep',
  label: 'Deep',
  main: { provider: 'apigoto', model: 'gpt-6.1-sol' },
  routes: { compactProvider: 'apigoto', compactModel: 'probe-memory' },
}

/**
 * A settings form the test drives.
 *
 * `settled` models the official recover: an empty op list is the read the save
 * issues when it has no stored list yet, and it answers whether a value is held.
 */
function form(current?: unknown, options: { settled?: boolean; recoverFails?: boolean } = {}) {
  let value = current
  let settled = options.settled !== false
  const mutate = vi.fn(async (ops: readonly unknown[]) => {
    // An empty op list is the recover read: the official form re-reads the
    // document, so the snapshot answers afterwards. `recoverFails` models a
    // Host that cannot be read at all.
    if (ops.length === 0) {
      if (options.recoverFails === true) return false
      settled = true
      return true
    }
    const first = ops[0] as { op: string; value?: unknown }
    value = first.op === 'unset' ? undefined : first.value
    settled = true
    return true
  })
  return {
    form: {
      getSnapshot: () => ({
        revision: settled ? 3 : undefined,
        // An answered namespace without `configGroups` is an empty list, not a
        // missing answer: the save may write the new group as the whole of it.
        value: settled ? { configGroups: value } : undefined,
      }),
      mutate,
    },
    mutate,
    read: () => value,
  }
}

describe('saveConfigGroupFenced', () => {
  it('appends a new group with every field written out', async () => {
    const b = form()
    await saveConfigGroupFenced(b.form, 'deep', DEEP)
    expect(b.mutate).toHaveBeenCalledExactlyOnceWith([{
      op: 'set',
      path: ['configGroups'],
      value: [{
        groupId: 'deep',
        label: 'Deep',
        // A new editor draft never creates a legacy main-model pin.
        mainProvider: '',
        mainModel: '',
        mainReasoningEffort: '',
        compactProvider: 'apigoto',
        compactModel: 'probe-memory',
        autoReviewProvider: '',
        autoReviewModel: '',
        subagentProvider: '',
        subagentModel: '',
        subagentReasoningEffort: '',
        titleProvider: '',
        titleModel: '',
        memoryProvider: '',
        memoryModel: '',
        memoryReasoningEffort: '',
        visionProvider: '',
        visionModel: '',
        timelineReportProvider: '',
        timelineReportModel: '',
        timelineReportReasoningEffort: '',
        contextWindow: 0,
        maxOutputTokens: 0,
      }],
    }], 3)
  })

  it('replaces a stored group in place and keeps the others', async () => {
    const b = form([{ groupId: 'a', label: 'A' }, { groupId: 'deep', label: 'Old' }, { groupId: 'b', label: 'B' }])
    await saveConfigGroupFenced(b.form, 'deep', { ...DEEP, label: 'New' })
    expect((b.read() as Array<{ groupId: string; label: string }>).map(row => [row.groupId, row.label])).toEqual([['a', 'A'], ['deep', 'New'], ['b', 'B']])
  })

  it('keeps legacy main fields in storage when editing a group or another group', async () => {
    const b = form([
      { groupId: 'deep', label: 'Old', mainProvider: 'apigoto', mainModel: 'gpt-6.1-sol', mainReasoningEffort: 'high' },
      { groupId: 'other', label: 'Other', mainProvider: 'magpie', mainModel: 'legacy-model', mainReasoningEffort: '' },
    ])
    await saveConfigGroupFenced(b.form, 'deep', { ...DEEP, label: 'Renamed' })
    const deepRow = (b.read() as Array<Record<string, string>>).find(row => row['groupId'] === 'deep')
    expect([deepRow?.['mainProvider'], deepRow?.['mainModel'], deepRow?.['mainReasoningEffort']]).toEqual(['apigoto', 'gpt-6.1-sol', 'high'])
    await saveConfigGroupFenced(b.form, 'other', { groupId: 'other', label: 'Other2', main: undefined, routes: {} })
    const otherRow = (b.read() as Array<Record<string, string>>).find(row => row['groupId'] === 'other')
    expect([otherRow?.['mainProvider'], otherRow?.['mainModel']]).toEqual(['magpie', 'legacy-model'])
  })

  it('clears defaultConfigGroupId and matching sessionGroupState when the default group is deleted', async () => {
    let list: unknown[] = [{ groupId: 'deep', label: 'Deep' }, { groupId: 'keep', label: 'Keep' }]
    let states: unknown[] = [{ session: 's1', groupId: 'deep', homeProvider: '', homeModel: '', homeReasoningEffort: '' }, { session: 's2', groupId: 'keep', homeProvider: '', homeModel: '', homeReasoningEffort: '' }]
    const mutate = vi.fn(async (ops: Array<{ op: string; path: string[]; value?: unknown }>) => {
      for (const op of ops) {
        if (op.path[0] === 'configGroups') list = op.op === 'unset' ? [] : op.value as unknown[]
        if (op.path[0] === 'defaultConfigGroupId' && op.op === 'unset') defaultId = undefined
        if (op.path[0] === 'sessionGroupState') states = op.op === 'unset' ? [] : op.value as unknown[]
      }
      return true
    })
    let defaultId: string | undefined = 'deep'
    const form = { getSnapshot: () => ({ revision: 4, value: { configGroups: list, defaultConfigGroupId: defaultId, sessionGroupState: states } }), mutate }
    await saveConfigGroupFenced(form, 'deep', undefined)
    expect(defaultId).toBeUndefined()
    expect(states).toEqual([{ session: 's2', groupId: 'keep', homeProvider: '', homeModel: '', homeReasoningEffort: '' }])
  })

  it('sets and unsets the default global group by id and refuses unknown ids', async () => {
    let current = ''
    const mutate = vi.fn(async (ops: Array<{ op: string; value?: unknown }>) => {
      current = ops[0]?.op === 'unset' ? '' : String(ops[0]?.value ?? '')
      return true
    })
    const form = {
      getSnapshot: () => ({ revision: 2, value: { configGroups: [{ groupId: 'deep', label: 'Deep' }], defaultConfigGroupId: current } }),
      mutate,
    }
    await saveDefaultConfigGroupFenced(form, 'deep')
    expect(current).toBe('deep')
    // Idempotent when already the default.
    await saveDefaultConfigGroupFenced(form, 'deep')
    expect(mutate).toHaveBeenCalledTimes(1)
    await expect(saveDefaultConfigGroupFenced(form, 'missing')).rejects.toThrow('settings-rejected')
    await saveDefaultConfigGroupFenced(form, '')
    expect(current).toBe('')
  })

  it('removes a group, and unsets the key when the last one goes', async () => {
    const two = form([{ groupId: 'a' }, { groupId: 'b' }])
    await saveConfigGroupFenced(two.form, 'a', undefined)
    expect(two.read()).toEqual([{ groupId: 'b', label: '', mainProvider: '', mainModel: '', mainReasoningEffort: '', compactProvider: '', compactModel: '', autoReviewProvider: '', autoReviewModel: '', subagentProvider: '', subagentModel: '', subagentReasoningEffort: '', titleProvider: '', titleModel: '', memoryProvider: '', memoryModel: '', memoryReasoningEffort: '', visionProvider: '', visionModel: '', timelineReportProvider: '', timelineReportModel: '', timelineReportReasoningEffort: '', contextWindow: 0, maxOutputTokens: 0 }])
    const one = form([{ groupId: 'a' }])
    await saveConfigGroupFenced(one.form, 'a', undefined)
    expect(one.mutate).toHaveBeenCalledExactlyOnceWith([{ op: 'unset', path: ['configGroups'] }], 3)
  })


  it('recovers instead of writing a single-group list when no value is held', async () => {
    // The snapshot is empty because a broadcast read is in flight. Writing here
    // would replace every other group with this one, so the save reads first.
    const b = form([{ groupId: 'a' }], { settled: false })
    await saveConfigGroupFenced(b.form, 'deep', DEEP)
    // The first call is the recover read; only the second one writes.
    expect((b.mutate.mock.calls[0]![0] as unknown[]).length).toBe(0)
    const write = b.mutate.mock.calls.find(call => (call[0] as unknown[]).length > 0)
    expect(write).toBeDefined()
    const stored = (write![0] as Array<{ value: Array<{ groupId: string }> }>)[0]!.value
    expect(stored.map(row => row.groupId)).toEqual(['a', 'deep'])
  })

  it('refuses rather than writing when no read can be recovered', async () => {
    const b = form(undefined, { settled: false, recoverFails: true })
    await expect(saveConfigGroupFenced(b.form, 'deep', DEEP)).rejects.toThrow('settings-rejected')
    // Only the recover read ran; no write was attempted.
    expect(b.mutate.mock.calls.every(call => (call[0] as unknown[]).length === 0)).toBe(true)
  })

  it('rejects after every attempt is refused', async () => {
    const b = form()
    b.mutate.mockResolvedValue(false)
    await expect(saveConfigGroupFenced(b.form, 'deep', DEEP)).rejects.toThrow('settings-rejected')
    // An answered snapshot needs no recover read: every attempt is a real write.
    expect(b.mutate).toHaveBeenCalledTimes(CONFIG_GROUP_SAVE_ATTEMPTS)
  })
})

describe('saveConfigGroupsEnabledFenced', () => {
  it('writes the switch under the revision it read', async () => {
    const mutate = vi.fn(async () => true)
    await saveConfigGroupsEnabledFenced({ getSnapshot: () => ({ revision: 5, value: {} }), mutate }, false)
    expect(mutate).toHaveBeenCalledExactlyOnceWith([{ op: 'set', path: ['configGroupsEnabled'], value: false }], 5)
  })

  it('rejects a refused write', async () => {
    const mutate = vi.fn(async () => false)
    await expect(saveConfigGroupsEnabledFenced({ getSnapshot: () => ({ revision: 5, value: {} }), mutate }, true)).rejects.toThrow('settings-rejected')
  })
})
