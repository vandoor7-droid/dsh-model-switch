import { describe, expect, it, vi } from 'vitest'
import { saveSessionGroupStateFenced, saveSessionGroupStateGuarded, SESSION_GROUP_STATE_ATTEMPTS } from '../src/client/session-group-state.js'

/** A settings form whose stored value the test can move between attempts. */
function form(current?: unknown) {
  let value = current
  const mutate = vi.fn(async (ops: readonly unknown[]) => {
    const first = ops[0] as { op: string; value?: unknown }
    value = first.op === 'unset' ? undefined : first.value
    return true
  })
  return { form: { getSnapshot: () => ({ revision: 7, value: value === undefined ? {} : { sessionGroupState: value } }), mutate }, mutate, read: () => value }
}

describe('saveSessionGroupStateFenced', () => {
  it('records the group and the model the session leaves behind', async () => {
    const b = form()
    await saveSessionGroupStateFenced(b.form, 's1', 'deep', { provider: 'codex', model: 'gpt-main', reasoningEffort: 'high' })
    expect(b.mutate).toHaveBeenCalledExactlyOnceWith([{
      op: 'set',
      path: ['sessionGroupState'],
      value: [{ session: 's1', groupId: 'deep', homeProvider: 'codex', homeModel: 'gpt-main', homeReasoningEffort: 'high' }],
    }], 7)
  })

  it('keeps a home model when the session leaves a group', async () => {
    const b = form([{ session: 's1', groupId: 'deep' }])
    await saveSessionGroupStateFenced(b.form, 's1', '', { provider: 'codex', model: 'gpt-main' })
    expect(b.read()).toEqual([{ session: 's1', groupId: '', homeProvider: 'codex', homeModel: 'gpt-main', homeReasoningEffort: '' }])
  })

  it('drops the session and keeps the others, unsetting the key when the last one goes', async () => {
    const two = form([{ session: 's1', groupId: 'deep' }, { session: 's2', groupId: 'wide' }])
    await saveSessionGroupStateFenced(two.form, 's1', '')
    expect(two.read()).toEqual([{ session: 's2', groupId: 'wide', homeProvider: '', homeModel: '', homeReasoningEffort: '' }])
    const one = form([{ session: 's1', groupId: 'deep' }])
    await saveSessionGroupStateFenced(one.form, 's1', '')
    expect(one.mutate).toHaveBeenCalledExactlyOnceWith([{ op: 'unset', path: ['sessionGroupState'] }], 7)
  })

  it('keeps the stored home when the session leaves without one', async () => {
    const b = form([{ session: 's1', groupId: 'deep', homeProvider: 'ark', homeModel: 'ark-code-latest', homeReasoningEffort: 'low' }])
    await saveSessionGroupStateFenced(b.form, 's1', '')
    expect(b.read()).toEqual([{ session: 's1', groupId: '', homeProvider: 'ark', homeModel: 'ark-code-latest', homeReasoningEffort: 'low' }])
  })

  it('removes the entry, home included, when the write releases the session', async () => {
    const two = form([
      { session: 's1', groupId: 'deep', homeProvider: 'ark', homeModel: 'ark-code-latest', homeReasoningEffort: '' },
      { session: 's2', groupId: 'wide' },
    ])
    await saveSessionGroupStateFenced(two.form, 's1', '', undefined, { drop: true })
    expect(two.read()).toEqual([{ session: 's2', groupId: 'wide', homeProvider: '', homeModel: '', homeReasoningEffort: '' }])
    const one = form([{ session: 's1', groupId: 'deep', homeProvider: 'ark', homeModel: 'ark-code-latest', homeReasoningEffort: '' }])
    await saveSessionGroupStateFenced(one.form, 's1', '', undefined, { drop: true })
    expect(one.mutate).toHaveBeenCalledExactlyOnceWith([{ op: 'unset', path: ['sessionGroupState'] }], 7)
  })

  it('writes nothing for a pristine form', async () => {
    const b = form()
    await saveSessionGroupStateFenced(b.form, 's1', '')
    expect(b.mutate).not.toHaveBeenCalled()
  })

  it('retries a refused write against the revision it re-read', async () => {
    let value: unknown = [{ session: 's2', groupId: 'wide' }]
    const mutate = vi.fn()
      .mockRejectedValueOnce(new Error('stale'))
      .mockImplementationOnce(async (ops: readonly unknown[]) => { value = (ops[0] as { value?: unknown }).value; return true })
    await saveSessionGroupStateFenced({ getSnapshot: () => ({ revision: 9, value: { sessionGroupState: value } }), mutate }, 's1', 'deep')
    expect(mutate).toHaveBeenCalledTimes(2)
    expect(value).toEqual([{ session: 's2', groupId: 'wide', homeProvider: '', homeModel: '', homeReasoningEffort: '' }, { session: 's1', groupId: 'deep', homeProvider: '', homeModel: '', homeReasoningEffort: '' }])
  })

  it('rejects after every attempt is refused', async () => {
    const b = form()
    b.mutate.mockResolvedValue(false)
    await expect(saveSessionGroupStateFenced(b.form, 's1', 'deep')).rejects.toThrow('settings-rejected')
    expect(b.mutate).toHaveBeenCalledTimes(SESSION_GROUP_STATE_ATTEMPTS)
  })
})

describe('saveSessionGroupStateGuarded', () => {
  it('writes when the guard still admits the stored state', async () => {
    const b = form([{ session: 's1', groupId: 'old' }])
    const seen: Array<unknown> = []
    const wrote = await saveSessionGroupStateGuarded(b.form, 's1', 'deep', { provider: 'codex', model: 'gpt-main' }, current => {
      seen.push(current)
      return current?.groupId === 'old'
    })
    expect(wrote).toBe(true)
    expect(seen).toEqual([{ groupId: 'old' }])
    expect(b.read()).toEqual([{ session: 's1', groupId: 'deep', homeProvider: 'codex', homeModel: 'gpt-main', homeReasoningEffort: '' }])
  })

  it('refuses to write when the guard sees a concurrent newer value', async () => {
    const b = form([{ session: 's1', groupId: 'newer' }])
    const wrote = await saveSessionGroupStateGuarded(b.form, 's1', 'deep', { provider: 'codex', model: 'gpt-main' }, current => current?.groupId === 'old')
    expect(wrote).toBe(false)
    expect(b.mutate).not.toHaveBeenCalled()
    expect(b.read()).toEqual([{ session: 's1', groupId: 'newer' }])
  })

  it('re-applies the guard on every retry after a fence refusal', async () => {
    // First attempt reads 'old' and is refused; another writer moves the
    // session to 'newer' before the retry; the retry must not overwrite it.
    const snapshots = [
      { revision: 7, value: { sessionGroupState: [{ session: 's1', groupId: 'old' }] } },
      { revision: 9, value: { sessionGroupState: [{ session: 's1', groupId: 'newer' }] } },
    ]
    let reads = 0
    const mutate = vi.fn(async () => false)
    const wrote = await saveSessionGroupStateGuarded(
      { getSnapshot: () => snapshots[Math.min(reads++, snapshots.length - 1)]!, mutate },
      's1', 'deep', undefined, current => current?.groupId === 'old',
    )
    expect(wrote).toBe(false)
    expect(mutate).toHaveBeenCalledTimes(1)
    expect(snapshots[1]!.value.sessionGroupState).toEqual([{ session: 's1', groupId: 'newer' }])
  })

  it('retries against a newer revision while the guard still admits the state', async () => {
    // The fence moved because another session's write landed; this session's
    // entry is unchanged, so the retry may still write it.
    let value: unknown = [{ session: 's1', groupId: 'old' }, { session: 's2', groupId: 'wide' }]
    let revision = 7
    const mutate = vi.fn(async (ops: readonly unknown[]) => {
      if (revision === 7) { revision = 8; return false }
      const first = ops[0] as { op: string; value?: unknown }
      value = first.op === 'unset' ? undefined : first.value
      return true
    })
    const wrote = await saveSessionGroupStateGuarded(
      { getSnapshot: () => ({ revision, value: { sessionGroupState: value } }), mutate },
      's1', 'deep', { provider: 'codex', model: 'gpt-main' }, current => current?.groupId === 'old',
    )
    expect(wrote).toBe(true)
    expect(mutate).toHaveBeenCalledTimes(2)
    expect(value).toEqual([
      { session: 's2', groupId: 'wide', homeProvider: '', homeModel: '', homeReasoningEffort: '' },
      { session: 's1', groupId: 'deep', homeProvider: 'codex', homeModel: 'gpt-main', homeReasoningEffort: '' },
    ])
  })

  it('drops the entry when the guarded write asks for a release', async () => {
    const b = form([{ session: 's1', groupId: 'deep', homeProvider: 'ark', homeModel: 'ark-code-latest', homeReasoningEffort: '' }])
    const wrote = await saveSessionGroupStateGuarded(b.form, 's1', '', undefined, current => current?.groupId === 'deep', { drop: true })
    expect(wrote).toBe(true)
    expect(b.mutate).toHaveBeenCalledExactlyOnceWith([{ op: 'unset', path: ['sessionGroupState'] }], 7)
  })
})
