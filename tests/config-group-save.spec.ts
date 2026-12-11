import { describe, expect, it, vi } from 'vitest'
import { saveConfigGroupFenced, saveConfigGroupsEnabledFenced, CONFIG_GROUP_SAVE_ATTEMPTS } from '../src/client/config-group-save.js'
import type { ConfigGroup } from '../src/config-group.js'

const DEEP: ConfigGroup = {
  groupId: 'deep',
  label: 'Deep',
  main: { provider: 'apigoto', model: 'gpt-6.1-sol' },
  routes: { compactProvider: 'apigoto', compactModel: 'probe-memory' },
}

function form(current?: unknown) {
  let value = current
  const mutate = vi.fn(async (ops: readonly unknown[]) => {
    const first = ops[0] as { op: string; value?: unknown }
    value = first.op === 'unset' ? undefined : first.value
    return true
  })
  return { form: { getSnapshot: () => ({ revision: 3, value: value === undefined ? {} : { configGroups: value } }), mutate }, mutate, read: () => value }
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
        mainProvider: 'apigoto',
        mainModel: 'gpt-6.1-sol',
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

  it('removes a group, and unsets the key when the last one goes', async () => {
    const two = form([{ groupId: 'a' }, { groupId: 'b' }])
    await saveConfigGroupFenced(two.form, 'a', undefined)
    expect(two.read()).toEqual([{ groupId: 'b', label: '', mainProvider: '', mainModel: '', mainReasoningEffort: '', compactProvider: '', compactModel: '', autoReviewProvider: '', autoReviewModel: '', subagentProvider: '', subagentModel: '', subagentReasoningEffort: '', titleProvider: '', titleModel: '', memoryProvider: '', memoryModel: '', memoryReasoningEffort: '', visionProvider: '', visionModel: '', contextWindow: 0, maxOutputTokens: 0 }])
    const one = form([{ groupId: 'a' }])
    await saveConfigGroupFenced(one.form, 'a', undefined)
    expect(one.mutate).toHaveBeenCalledExactlyOnceWith([{ op: 'unset', path: ['configGroups'] }], 3)
  })

  it('rejects after every attempt is refused', async () => {
    const b = form()
    b.mutate.mockResolvedValue(false)
    await expect(saveConfigGroupFenced(b.form, 'deep', DEEP)).rejects.toThrow('settings-rejected')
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
