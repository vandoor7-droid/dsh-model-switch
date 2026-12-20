import { describe, expect, it, vi } from 'vitest'
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import { installModelDirectoryProjection } from '../../src/client/model-directory-projection.ts'

/** One stored group row, as the settings form holds it. */
function entry(groupId: string, provider: string, model: string) {
  return {
    groupId, label: groupId, mainProvider: provider, mainModel: model, mainReasoningEffort: '',
    compactProvider: '', compactModel: '', autoReviewProvider: '', autoReviewModel: '',
    subagentProvider: '', subagentModel: '', subagentReasoningEffort: '', titleProvider: '', titleModel: '',
    memoryProvider: '', memoryModel: '', memoryReasoningEffort: '', visionProvider: '', visionModel: '',
    contextWindow: 0, maxOutputTokens: 0,
  }
}

const GROUPS = [entry('deep', 'apigoto', 'gpt-6.1-sol')]

interface Selection {
  provider: string
  model: string
  reasoningEffort?: string
}

interface State {
  groups?: Array<{ id: string; name: string; models: Array<{ id: string; name: string }> }>
  current?: Selection | null
  pending?: Selection | null
  status?: string
}

const IN_GROUP: State = {
  groups: [
    { id: 'apigoto', name: 'Apigoto', models: [{ id: 'gpt-6.1-sol', name: 'GPT 6.1 Sol' }, { id: 'mimo-v2.6-flash', name: 'MiMo Flash' }] },
    { id: 'ms-deep', name: '配置组 · Deep', models: [{ id: 'gpt-6.1-sol', name: 'GPT 6.1 Sol' }] },
    { id: 'ark', name: 'Ark', models: [{ id: 'ark-code-latest', name: 'Ark Code' }] },
  ],
  current: { provider: 'ms-deep', model: 'gpt-6.1-sol' },
  pending: { provider: 'ms-deep', model: 'gpt-6.1-sol', reasoningEffort: 'high' },
  status: 'ready',
}

function fakeDirectory(state: unknown) {
  const selected: Selection[] = []
  let current = state
  const store = {
    getSnapshot: () => current,
    subscribe: () => () => undefined,
  }
  const directory = {
    store,
    loads: 0,
    disposed: false,
    async load() { this.loads += 1; return store.getSnapshot() },
    async select(selection: Selection) { selected.push(selection); return { ok: true } },
    available: () => true,
    dispose() { this.disposed = true },
  }
  return { directory, selected, set: (next: unknown) => { current = next } }
}

function host(directories: Record<string, ReturnType<typeof fakeDirectory>>, groups: unknown = GROUPS) {
  const directoryFor = vi.fn((sessionId: string) => directories[sessionId]!.directory)
  const resolver = { directoryFor }
  const services: Record<string, unknown> = { modelDirectories: resolver }
  const disposers: Array<() => void> = []
  const ctx = {
    get: (name: string) => services[name],
    effect: (fn: () => void | (() => void)) => {
      const dispose = fn()
      if (typeof dispose === 'function') disposers.push(dispose)
      return () => undefined
    },
  } as unknown as ClientContext
  installModelDirectoryProjection(ctx, () => groups)
  return { resolver, directoryFor, dispose: () => { for (const dispose of disposers) dispose() } }
}

describe('installModelDirectoryProjection', () => {
  it('hides the group route and shows the source model', () => {
    const d = fakeDirectory(structuredClone(IN_GROUP))
    const h = host({ s1: d })
    const state = h.resolver.directoryFor('s1').store.getSnapshot() as State
    expect(state.groups?.map(group => group.id)).toEqual(['apigoto', 'ark'])
    expect(state.current).toEqual({ provider: 'apigoto', model: 'gpt-6.1-sol' })
    expect(state.pending).toEqual({ provider: 'apigoto', model: 'gpt-6.1-sol', reasoningEffort: 'high' })
    expect(state.status).toBe('ready')
    // The official directory keeps its own state.
    expect(d.directory.store.getSnapshot()).toEqual(IN_GROUP)
  })

  it('returns one projected object per state, and a new one when the groups change', () => {
    const d = fakeDirectory(structuredClone(IN_GROUP))
    let groups: unknown = GROUPS
    const resolver = { directoryFor: () => d.directory }
    const ctx = {
      get: (name: string) => (name === 'modelDirectories' ? resolver : undefined),
      effect: (fn: () => void | (() => void)) => { fn(); return () => undefined },
    } as unknown as ClientContext
    installModelDirectoryProjection(ctx, () => groups)
    const store = resolver.directoryFor().store
    const first = store.getSnapshot()
    expect(store.getSnapshot()).toBe(first)
    expect(store.getSnapshot()).toBe(first)
    const second = d.directory.store.getSnapshot() as State
    d.set({ ...second, status: 'selecting' })
    const next = store.getSnapshot()
    expect(next).not.toBe(first)
    expect((next as State).status).toBe('selecting')
    // The groups changed: the same state is projected again.
    groups = [...(GROUPS as unknown[]), entry('gate', 'apigoto', 'mimo-v2.6-pro')]
    expect(store.getSnapshot()).not.toBe(next)
  })

  it('passes the official directory through untouched when no global group exists', async () => {
    const state: State = {
      groups: [{ id: 'apigoto', name: 'Apigoto', models: [{ id: 'gpt-6.1-sol', name: 'GPT 6.1 Sol' }] }],
      current: { provider: 'apigoto', model: 'gpt-6.1-sol' },
      pending: null,
      status: 'ready',
    }
    const d = fakeDirectory(structuredClone(state))
    const raw = d.directory.store.getSnapshot()
    const spy = vi.spyOn(d.directory.store, 'getSnapshot')
    const h = host({ s1: d }, [])
    const wrapped = h.resolver.directoryFor('s1')
    expect(wrapped).not.toBe(d.directory)
    expect(wrapped.store.getSnapshot()).toBe(raw)
    expect(await wrapped.load()).toBe(raw)
    spy.mockClear()
    const selection = { provider: 'apigoto', model: 'mimo-v2.6-flash' }
    await wrapped.select(selection)
    expect(d.selected).toEqual([selection])
    expect(spy).not.toHaveBeenCalled()
  })

  it('turns projection on when the first global group is saved', async () => {
    const d = fakeDirectory(structuredClone(IN_GROUP))
    let groups: unknown = []
    const resolver = { directoryFor: () => d.directory }
    const ctx = {
      get: (name: string) => (name === 'modelDirectories' ? resolver : undefined),
      effect: (fn: () => void | (() => void)) => { fn(); return () => undefined },
    } as unknown as ClientContext
    installModelDirectoryProjection(ctx, () => groups)
    const wrapped = resolver.directoryFor()
    expect(wrapped.store.getSnapshot()).toBe(d.directory.store.getSnapshot())
    groups = GROUPS
    const projected = wrapped.store.getSnapshot() as State
    expect(projected).not.toBe(d.directory.store.getSnapshot())
    expect(projected.groups?.map(group => group.id)).toEqual(['apigoto', 'ark'])
    expect(projected.current).toEqual({ provider: 'apigoto', model: 'gpt-6.1-sol' })
    await wrapped.select({ provider: 'apigoto', model: 'gpt-6.1-sol' })
    expect(d.selected).toEqual([{ provider: 'ms-deep', model: 'gpt-6.1-sol' }])
  })

  it('projects what load returns', async () => {
    const d = fakeDirectory(structuredClone(IN_GROUP))
    const h = host({ s1: d })
    const state = (await h.resolver.directoryFor('s1').load()) as State
    expect(state.groups?.map(group => group.id)).toEqual(['apigoto', 'ark'])
    expect(state.current).toEqual({ provider: 'apigoto', model: 'gpt-6.1-sol' })
    expect(d.directory.loads).toBe(1)
  })

  it('keeps the session in its group when the source model is picked again', async () => {
    const d = fakeDirectory(structuredClone(IN_GROUP))
    const h = host({ s1: d })
    await h.resolver.directoryFor('s1').select({ provider: 'apigoto', model: 'gpt-6.1-sol', reasoningEffort: 'low' })
    expect(d.selected).toEqual([{ provider: 'ms-deep', model: 'gpt-6.1-sol', reasoningEffort: 'low' }])
  })

  it('passes every other pick through', async () => {
    const d = fakeDirectory(structuredClone(IN_GROUP))
    const h = host({ s1: d })
    const wrapped = h.resolver.directoryFor('s1')
    await wrapped.select({ provider: 'apigoto', model: 'mimo-v2.6-flash' })
    await wrapped.select({ provider: 'ark', model: 'ark-code-latest' })
    d.set({ ...IN_GROUP, current: { provider: 'apigoto', model: 'gpt-6.1-sol' }, pending: null })
    await wrapped.select({ provider: 'apigoto', model: 'gpt-6.1-sol' })
    expect(d.selected).toEqual([
      { provider: 'apigoto', model: 'mimo-v2.6-flash' },
      { provider: 'ark', model: 'ark-code-latest' },
      { provider: 'apigoto', model: 'gpt-6.1-sol' },
    ])
  })

  it('leaves what it does not recognise alone', async () => {
    const unknownRoute: State = {
      groups: [{ id: 'ms-ghost', name: 'Ghost', models: [{ id: 'x', name: 'X' }] }],
      current: { provider: 'ms-ghost', model: 'x' },
      pending: null,
    }
    const ghost = fakeDirectory(unknownRoute)
    const h = host({ s1: ghost }, [])
    const state = h.resolver.directoryFor('s1').store.getSnapshot() as State
    expect(state.groups?.map(group => group.id)).toEqual(['ms-ghost'])
    expect(state.current).toEqual({ provider: 'ms-ghost', model: 'x' })
    await h.resolver.directoryFor('s1').select({ provider: 'ms-ghost', model: 'x' })
    expect(ghost.selected).toEqual([{ provider: 'ms-ghost', model: 'x' }])

    const shapeless = { current: { provider: 'ms-deep', model: 'gpt-6.1-sol' } }
    const bare = fakeDirectory(shapeless)
    const other = host({ s1: bare })
    expect(other.resolver.directoryFor('s1').store.getSnapshot()).toBe(shapeless)

    const nothing = fakeDirectory(null)
    const third = host({ s1: nothing })
    expect(third.resolver.directoryFor('s1').store.getSnapshot()).toBeNull()
  })

  it('hands out one wrapper per directory and restores the service on dispose', () => {
    const one = fakeDirectory(structuredClone(IN_GROUP))
    const two = fakeDirectory(structuredClone(IN_GROUP))
    const h = host({ s1: one, s2: two })
    const wrapped = h.resolver.directoryFor('s1')
    expect(h.resolver.directoryFor('s1')).toBe(wrapped)
    expect(h.resolver.directoryFor('s2')).not.toBe(wrapped)
    // Methods keep running on the official directory.
    expect((wrapped as unknown as { available(): boolean }).available()).toBe(true)
    ;(wrapped as unknown as { dispose(): void }).dispose()
    expect(one.directory.disposed).toBe(true)
    h.dispose()
    expect(h.resolver.directoryFor).toBe(h.directoryFor)
  })

  it('does nothing when the settings cannot be read or the service is absent', () => {
    const services: Record<string, unknown> = {}
    const ctx = {
      get: (name: string) => services[name],
      effect: (fn: () => void | (() => void)) => { fn(); return () => undefined },
    } as unknown as ClientContext
    expect(() => installModelDirectoryProjection(ctx, () => { throw new Error('settings unreadable') })).not.toThrow()
    expect(() => installModelDirectoryProjection(ctx, () => GROUPS)).not.toThrow()
  })
})
