import { describe, expect, it, vi } from 'vitest'
import { saveSessionGroupPinFenced } from '../src/client/session-group-pin.js'

/** A form whose revision-fence result is scripted so every retry branch is reachable. */
function bench(sequence: readonly boolean[], current: readonly { session: string; provider: string; groupId: string }[] | undefined = undefined) {
  let index = 0
  const mutate = vi.fn(async (_ops: unknown, _revision?: number) => {
    const next = sequence[index] ?? true
    index += 1
    return next
  })
  return {
    form: {
      getSnapshot: () => ({ revision: 7, value: current === undefined ? {} : { sessionGroupPins: current } }),
      mutate,
    },
    mutate,
  }
}

describe('saveSessionGroupPinFenced', () => {
  it('writes one set op under the revision it read', async () => {
    const { form, mutate } = bench([true])
    await saveSessionGroupPinFenced(form, 's1', 'codex', 'deep')
    expect(mutate).toHaveBeenCalledExactlyOnceWith(
      [{ op: 'set', path: ['sessionGroupPins'], value: [{ session: 's1', provider: 'codex', groupId: 'deep' }] }],
      7,
    )
  })

  it('clears the pin when the default group is selected', async () => {
    const { form, mutate } = bench([true], [{ session: 's1', provider: 'codex', groupId: 'deep' }])
    await saveSessionGroupPinFenced(form, 's1', 'codex', '')
    expect(mutate).toHaveBeenCalledExactlyOnceWith([{ op: 'unset', path: ['sessionGroupPins'] }], 7)
  })

  it('leaves other sessions untouched', async () => {
    const { form, mutate } = bench([true], [
      { session: 's1', provider: 'codex', groupId: 'deep' },
      { session: 's2', provider: 'codex', groupId: 'tight' },
    ])
    await saveSessionGroupPinFenced(form, 's2', 'codex', 'cheap')
    const value = (mutate.mock.calls[0]![0] as { value: unknown }[])[0]!.value
    expect(value).toEqual([
      { session: 's1', provider: 'codex', groupId: 'deep' },
      { session: 's2', provider: 'codex', groupId: 'cheap' },
    ])
  })

  it('retries a refused write and re-reads the fence each attempt', async () => {
    const { form, mutate } = bench([false, true])
    await saveSessionGroupPinFenced(form, 's1', 'codex', 'deep')
    expect(mutate).toHaveBeenCalledTimes(2)
    expect(mutate.mock.calls[1]![1]).toBe(7)
  })

  it('rejects after every attempt is refused', async () => {
    const { form } = bench([false, false, false])
    await expect(saveSessionGroupPinFenced(form, 's1', 'codex', 'deep')).rejects.toThrow('settings-rejected')
  })

  it('does not write when there is nothing to clear', async () => {
    const { form, mutate } = bench([true])
    await saveSessionGroupPinFenced(form, 's1', 'codex', '')
    expect(mutate).not.toHaveBeenCalled()
  })
})
