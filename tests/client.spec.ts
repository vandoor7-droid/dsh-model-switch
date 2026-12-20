import { describe, expect, it, vi } from 'vitest'
import type { ConfigForm, ConfigFormSnapshot } from '@deepseek-ai/dsh-client-ui-settings/client'
import { decodeGroupSwitchView, deriveCompactionThresholdSettings, MODEL_SWITCH_CONFIG_ID, PROVIDERS_CONFIG_ID, subagentModeForEnabled, type ModelSwitchSettingsView } from '../src/client-contract.js'
import { CATALOG_MOUNT_DELAY_MS, CATALOG_MOUNT_RETRIES } from '../src/client/main-row-controller.js'
import { entryOf, type ProviderGroupConfig } from '../src/provider-group.js'

vi.mock('@deepseek-ai/dsh-client-ui-primitives', () => {
  const Stub = () => null
  return {
    Button: Stub, Input: Stub, Toast: Stub, MarkdownText: Stub,
    extractMarkdownPlainText: Stub,
    IconCheckOutlineRegular: Stub, IconChevronDownOutlineRegular: Stub, IconChevronLeftOutlineRegular: Stub,
    IconChevronRightOutlineRegular: Stub, IconCloseOutlineRegular: Stub, IconSearchOutlineRegular: Stub, IconWarningOutlineRegular: Stub,
  }
})

vi.mock('../src/client/picker/install.tsx', async importOriginal => ({
  ...await importOriginal<typeof import('../src/client/picker/install.tsx')>(), installComposerPicker: vi.fn(),
}))

import { apply, inject, name } from '../src/client/index.js'
import { installComposerPicker } from '../src/client/picker/install.tsx'

function form<T>(value: T, revision = 7) {
  let snapshot: ConfigFormSnapshot<T> = { status: 'ready', value, base: {}, user: {}, revision, writable: true, mode: 'host' }
  const listeners = new Set<() => void>()
  const set = vi.fn(async (_field: string, _value: unknown) => true)
  const unset = vi.fn(async (_field: string) => true)
  const mutate = vi.fn(async (..._args: Parameters<ConfigForm<T>['mutate']>) => {
    snapshot = { ...snapshot, revision: (snapshot.revision ?? 0) + 1 }
    for (const listener of listeners) listener()
    return true
  })
  const result: ConfigForm<T> = {
    getSnapshot: () => snapshot,
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener) } },
    set,
    unset,
    mutate,
  }
  return { form: result, set, unset, mutate }
}

/** A 0.2.2-shaped Host: the model catalog lives on the session namespace. */
function legacyRemote() {
  return { session: { modelCatalog: vi.fn(async () => ({ ok: true, value: { groups: [{ id: 'codex', name: 'Codex', models: [] }, { id: 'new-native', name: 'Native', models: [] }], failures: [] } })) } }
}

function ctxWith(ownedValue: ModelSwitchSettingsView = { subagentMode: 'follow-main' }, remote: unknown = legacyRemote()) {
  // The plugin now registers more than one slot, so registrations are collected
  // by name: the settings face is the one these assertions read.
  const registrations: Array<Record<string, unknown>> = []
  const injections: Array<{ deps: readonly string[]; callback: (scope: never) => unknown }> = []
  const directoryMounts: Array<(scope: unknown) => unknown> = []
  const owned = form<ModelSwitchSettingsView>(ownedValue)
  const providers = form<{ order: string[] }>({ order: ['native-card', 'llm-codex'] })
  const rpc = { call: vi.fn(async () => ({ ok: true as const, value: { revision: 0, capabilities: { centralSubagentRouting: { available: true } } } })) }
  const ctx = {
    inject: (deps: string[], callback: (scope: unknown) => unknown) => {
      injections.push({ deps, callback: callback as (scope: never) => unknown })
      if (deps.includes('providerDirectory')) directoryMounts.push(callback)
    },
    effect(factory: () => unknown) { factory() },
    locale: { register: vi.fn(() => vi.fn()), bind: vi.fn(() => (key: string) => key) },
    remote,
    configForms: {
      get: vi.fn((id: string) => id === MODEL_SWITCH_CONFIG_ID ? owned.form : providers.form),
    },
    slots: { inject(_name: string, factory: () => unknown) { factory() }, register(options: Record<string, unknown>) { registrations.push(options); return vi.fn() } },
    get: vi.fn((name: string) => name === 'connection' ? { rpc } : undefined),
  }
  apply(ctx as never)
  const registration = registrations.find(item => item['name'] === 'settings.section')
  return { registration, registrations, ctx, injections, directoryMounts, owned, rpc }
}

describe('Client ConfigForms surface', () => {
  it('refreshes catalog order and role when the optional directory mounts and unmounts', async () => {
    const { registration, directoryMounts } = ctxWith()
    const face = (registration!.inject as () => {
      loadCatalog(): Promise<{ groups: Array<{ id: string }>; failures: unknown[] }>
      providerRoleOf(key: string): string
      subscribeProviderOrder(listener: () => void): () => void
    })()
    expect((await face.loadCatalog()).groups.map(group => group.id)).toEqual(['codex', 'new-native'])
    const changed = vi.fn()
    const stop = face.subscribeProviderOrder(changed)
    const disposers: Array<() => void> = []
    const listeners = new Set<() => void>()
    const directory = {
      roleOf: (key: string) => key === 'native-card' ? 'agent' : 'llm',
      catalogRoutes: () => ({ codex: 'llm-codex', 'new-native': 'native-card' }),
      subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } },
    }
    for (const mount of directoryMounts) mount({
      get: () => directory,
      effect: (register: () => () => void) => { disposers.push(register()) },
    })
    expect(changed).toHaveBeenCalledOnce()
    expect((await face.loadCatalog()).groups.map(group => group.id)).toEqual(['new-native', 'codex'])
    expect(face.providerRoleOf('new-native')).toBe('agent')
    for (const dispose of disposers.reverse()) dispose()
    expect(listeners.size).toBe(0)
    expect(changed).toHaveBeenCalledTimes(2)
    expect((await face.loadCatalog()).groups.map(group => group.id)).toEqual(['codex', 'new-native'])
    expect(face.providerRoleOf('new-native')).toBe('llm')
    stop()
  })

  it('keeps catalog loading available with an older directory lacking catalogRoutes', async () => {
    const { registration, directoryMounts } = ctxWith()
    const face = (registration!.inject as () => { loadCatalog(): Promise<{ groups: Array<{ id: string }>; failures: unknown[] }> })()
    const directory = { roleOf: () => 'llm', subscribe: () => () => undefined }
    const disposers: Array<() => void> = []
    for (const mount of directoryMounts) mount({
      get: () => directory,
      effect: (register: () => () => void) => { disposers.push(register()) },
    })
    expect((await face.loadCatalog()).groups.map(group => group.id)).toEqual(['codex', 'new-native'])
    for (const dispose of disposers.reverse()) dispose()
  })

  it('reads the catalog through the models namespace once it mounts, and returns to the legacy path when it goes', async () => {
    // 0.3.0 dropped `session.modelCatalog`: a Host that only publishes the
    // `models` namespace must still load the directory the group card edits.
    const models = {
      models: {
        catalog: vi.fn(async () => ({
          ok: true,
          value: { groups: [{ id: 'live', name: 'Live', models: [] }], failures: [] },
        })),
      },
    }
    const { registration, injections } = ctxWith(undefined, legacyRemote())
    const face = (registration!.inject as () => { loadCatalog(): Promise<{ groups: Array<{ id: string }> }> })()
    // Nothing mounted yet: the reference captured at apply time keeps the read working.
    expect((await face.loadCatalog()).groups.map(group => group.id)).toEqual(['codex', 'new-native'])
    const disposers: Array<() => void> = []
    const soft = injections.find(item => item.deps.includes('remote.models'))
    expect(soft).toBeDefined()
    soft!.callback({
      remote: models,
      effect: (register: () => () => void) => { disposers.push(register()) },
    } as never)
    expect((await face.loadCatalog()).groups.map(group => group.id)).toEqual(['live'])
    expect(models.models.catalog).toHaveBeenCalledOnce()
    for (const dispose of disposers.reverse()) dispose()
    // A namespace that unmounts stops being the read: the captured fallback takes over.
    expect((await face.loadCatalog()).groups.map(group => group.id)).toEqual(['codex', 'new-native'])
  })

  it('preserves the Client entry dependencies and uses actual Loader entry ids', () => {
    const { ctx } = ctxWith()
    expect(name).toBe('dsh-model-switch-client')
    // `connection` carries the plugin RPC handle the group switcher asks for;
    // it is optional at runtime, which is why the switcher also builds a view locally.
    expect(inject).toEqual(['slots', 'locale', 'sessions', 'modelDirectories', 'configForms', 'remote', 'remote.session', 'connection'])
    expect(ctx.configForms.get).toHaveBeenCalledWith(MODEL_SWITCH_CONFIG_ID)
    expect(ctx.configForms.get).toHaveBeenCalledWith(PROVIDERS_CONFIG_ID)
  })

  it('puts the group control immediately left of the model seat and keeps it subscribed', async () => {
    // `conversation.input.right` renders directly before `conversation.input.model`
    // in the official composer row; `left` sat in the tools group, far from the
    // seat that reports the route the group makes.
    const { registrations, owned } = ctxWith()
    const switcher = registrations.find(item => item['id'] === 'model-switch-group')
    expect(switcher).toMatchObject({ name: 'conversation.input.right', order: 100 })
    const face = (switcher!.inject as () => { subscribe(listener: () => void): () => void })()
    const listener = vi.fn()
    const stop = face.subscribe(listener)
    expect(stop).toBeTypeOf('function')
    // The settings card writes through the same form, so one write reaches the control.
    await owned.mutate([{ op: 'set', path: ['configGroupsEnabled'], value: false }])
    expect(listener).toHaveBeenCalled()
    stop()
  })

  it('keeps the group control available locally when no global group is configured', () => {
    const { registrations } = ctxWith()
    const switcher = registrations.find(item => item['id'] === 'model-switch-group')!
    const face = (switcher.inject as () => {
      loadLocal(sessionId: string, provider: string): { provider: string; activeId: string; groups: Array<{ id: string; active: boolean }> } | undefined
    })()
    expect(face.loadLocal('s1', 'codex')).toMatchObject({
      provider: 'codex',
      activeId: '',
      groups: [{ id: '', active: true }],
    })
  })

  it('exposes no Main-default editing surface on the settings face', () => {
    const { registration } = ctxWith()
    expect(installComposerPicker).toHaveBeenCalled()
    expect(registration).toMatchObject({ name: 'settings.section', id: 'model-switch', order: 9 })
    const face = (registration?.inject as () => Record<string, unknown>)()
    expect(face.saveMain).toBeUndefined()
    expect((face.hooks as Record<string, unknown>).mainSettings).toBeUndefined()
  })

  it('omits removed send-time compaction controls and maps subagent mode toggle helpers', () => {
    const { registration } = ctxWith()
    const face = (registration?.inject as () => Record<string, unknown>)()
    expect(face.setCompactOnSwitch).toBeUndefined()
    expect(subagentModeForEnabled(true)).toBe('fixed')
    expect(subagentModeForEnabled(false)).toBe('follow-main')
  })

  it('writes a provider group through one fenced ConfigForm mutate and maps refusal', async () => {
    const { registration, owned } = ctxWith()
    const face = (registration?.inject as () => {
      saveProviderGroup(provider: string, group: ProviderGroupConfig | undefined): Promise<void>
    })()
    const group: ProviderGroupConfig = { compactProvider: 'codex', compactModel: 'gpt' }
    await expect(face.saveProviderGroup('codex', group)).resolves.toBeUndefined()
    expect(owned.mutate).toHaveBeenCalledTimes(1)
    expect(owned.mutate.mock.calls[0]?.[0]).toEqual([{ op: 'set', path: ['providerGroups'], value: [entryOf('codex', group)] }])
    expect(owned.mutate.mock.calls[0]?.[1]).toBe(7)
    expect(owned.set).not.toHaveBeenCalled()
    owned.mutate.mockResolvedValue(false)
    await expect(face.saveProviderGroup('codex', group)).rejects.toThrow('settings-rejected')
    // One refusal costs a retry, not a lost save: every attempt re-reads the fence.
    expect(owned.mutate).toHaveBeenCalledTimes(4)
  })

  it('clears the storage when the last group is removed and no-ops without stored groups', async () => {
    const { registration, owned } = ctxWith({
      subagentMode: 'follow-main',
      providerGroups: [entryOf('codex', { compactProvider: 'codex', compactModel: 'gpt' })],
    })
    const face = (registration?.inject as () => {
      saveProviderGroup(provider: string, group: ProviderGroupConfig | undefined): Promise<void>
    })()
    await expect(face.saveProviderGroup('codex', undefined)).resolves.toBeUndefined()
    expect(owned.mutate).toHaveBeenCalledTimes(1)
    expect(owned.mutate.mock.calls[0]?.[0]).toEqual([{ op: 'unset', path: ['providerGroups'] }])
    expect(owned.unset).not.toHaveBeenCalled()

    const pristine = ctxWith()
    const pristineFace = (pristine.registration?.inject as () => {
      saveProviderGroup(provider: string, group: ProviderGroupConfig | undefined): Promise<void>
    })()
    await expect(pristineFace.saveProviderGroup('codex', undefined)).resolves.toBeUndefined()
    expect(pristine.owned.mutate).not.toHaveBeenCalled()
    expect(pristine.owned.set).not.toHaveBeenCalled()
    expect(pristine.owned.unset).not.toHaveBeenCalled()
  })

  it('reads the catalog from the models namespace when the Host mounts it', async () => {
    const modelCatalog = vi.fn(async () => ({ ok: true as const, value: { groups: [{ id: 'legacy', name: 'Legacy', models: [] }], failures: [] } }))
    const catalog = vi.fn(async () => ({ ok: true as const, value: { groups: [{ id: 'codex', name: 'Codex', models: [] }], failures: [] } }))
    const { registration } = ctxWith({ subagentMode: 'follow-main' }, { models: { catalog }, session: { modelCatalog } })
    const face = (registration!.inject as () => { loadCatalog(): Promise<{ groups: Array<{ id: string }>; failures: unknown[] }> })()
    expect((await face.loadCatalog()).groups.map(group => group.id)).toEqual(['codex'])
    expect(catalog).toHaveBeenCalledTimes(1)
    expect(modelCatalog).not.toHaveBeenCalled()
  })

  it('reports the localized failure when the Host mounts no catalog namespace', async () => {
    const { registration } = ctxWith({ subagentMode: 'follow-main' }, {})
    const face = (registration!.inject as () => { loadCatalog(): Promise<{ groups: Array<{ id: string }>; failures: unknown[] }> })()
    vi.useFakeTimers()
    try {
      // The handler is attached before time advances: a rejection nobody has
      // subscribed to yet counts as unhandled.
      const pending = face.loadCatalog().then(
        () => { throw new Error('expected the catalog load to fail') },
        (reason: unknown) => reason,
      )
      await vi.advanceTimersByTimeAsync((CATALOG_MOUNT_RETRIES + 1) * CATALOG_MOUNT_DELAY_MS)
      expect(await pending).toBeInstanceOf(Error)
      expect(((await pending) as Error).message).toBe('catalogFailed')
    } finally {
      vi.useRealTimers()
    }
  })

  it('does not release a routes-only group when a fresh model pick remounts the switcher', async () => {
    // The reported revert: pick a new main model (no message sent), enter a group that
    // pins no main model, leave the conversation and come back. The provider stays the
    // ordinary one by design, so the remounted switcher's fresh-pick effect must not
    // drop the stored group.
    const routesOnly = {
      subagentMode: 'follow-main',
      configGroups: [{ groupId: 'free-01_1m', label: '', mainProvider: '', mainModel: '' }],
      sessionGroupState: [{ session: 's1', groupId: 'free-01_1m', homeProvider: 'magpie', homeModel: 'group/free-1m', homeReasoningEffort: '' }],
    } as unknown as ModelSwitchSettingsView
    const { registrations, rpc, owned } = ctxWith(routesOnly)
    rpc.call.mockClear()
    const switcher = registrations.find(item => item['id'] === 'model-switch-group')!
    const face = (switcher.inject as () => { releaseStale(sessionId: string, provider: string): void })()
    face.releaseStale('s1', 'magpie')
    await Promise.resolve()
    expect(rpc.call).not.toHaveBeenCalled()
    expect(owned.mutate).not.toHaveBeenCalled()
  })

  it('still releases a pinned group when the model seat leaves it', async () => {
    const pinned = {
      subagentMode: 'follow-main',
      configGroups: [{ groupId: 'deep', label: 'Deep', mainProvider: 'apigoto', mainModel: 'gpt-6.1-sol' }],
      sessionGroupState: [{ session: 's1', groupId: 'deep', homeProvider: 'apigoto', homeModel: 'gpt-6.1-sol', homeReasoningEffort: '' }],
    } as unknown as ModelSwitchSettingsView
    const { registrations, rpc, owned } = ctxWith(pinned)
    rpc.call.mockClear()
    const switcher = registrations.find(item => item['id'] === 'model-switch-group')!
    const face = (switcher.inject as () => { releaseStale(sessionId: string, provider: string): void })()
    face.releaseStale('s1', 'magpie')
    await vi.waitFor(() => expect(rpc.call).toHaveBeenCalled())
    const call = rpc.call.mock.calls[0] as unknown[]
    expect(call[0]).toBe('/api')
    expect(call[1]).toBe('plugin-rpc/model-switch')
    expect(call[2]).toEqual({ endpoint: 'release-group', payload: { sessionId: 's1', provider: 'magpie' } })
    expect(owned.mutate).not.toHaveBeenCalled()
  })

  it('releases a routes-only group when the fresh pick changes supplier', async () => {
    const routesOnly = {
      subagentMode: 'follow-main',
      configGroups: [{ groupId: 'free-01_1m', label: '', mainProvider: '', mainModel: '' }],
      sessionGroupState: [{ session: 's1', groupId: 'free-01_1m', homeProvider: 'open-design', homeModel: 'deepseek-v4.1-flash-1214', homeReasoningEffort: '' }],
    } as unknown as ModelSwitchSettingsView
    const { registrations, rpc, owned } = ctxWith(routesOnly)
    rpc.call.mockClear()
    const switcher = registrations.find(item => item['id'] === 'model-switch-group')!
    const face = (switcher.inject as () => { releaseStale(sessionId: string, provider: string): void })()
    face.releaseStale('s1', 'magpie')
    await vi.waitFor(() => expect(rpc.call).toHaveBeenCalled())
    const call = rpc.call.mock.calls[0] as unknown[]
    expect(call[2]).toEqual({ endpoint: 'release-group', payload: { sessionId: 's1', provider: 'magpie' } })
    expect(owned.mutate).not.toHaveBeenCalled()
  })
})

describe('effective context view contract', () => {
  it('derives the auto headroom flag and keeps it off when absent', () => {
    expect(deriveCompactionThresholdSettings({ subagentMode: 'follow-main', compactionAutoHeadroom: true, compactionHeadroomTokens: 32_768 })).toEqual({ headroomTokens: 32_768, auto: true })
    expect(deriveCompactionThresholdSettings({ subagentMode: 'follow-main' })).toEqual({})
  })
  it('decodes the host effective plan and ignores malformed ones', () => {
    const plan = { nativeWindowTokens: 1_048_000, effectiveWindowTokens: 960_000, narrowed: true, reservedCompletionTokens: 32_768, thresholdRatio: 0.8, headroomTokens: 65_536, headroomSource: 'auto', autoApplied: true, thresholdTokens: 768_000, thresholdPercent: 80, reachesRatio: true }
    const view = decodeGroupSwitchView({ provider: 'open-design', activeId: 'free-01_1m', groups: [{ id: '', label: '', active: false }, { id: 'free-01_1m', label: 'Free', active: true }], effective: plan })
    expect(view?.effective).toEqual(plan)
    expect(decodeGroupSwitchView({ provider: 'p', activeId: '', groups: [{ id: '', label: '', active: true }], effective: { nativeWindowTokens: 'x' } })?.effective).toBeUndefined()
  })
})
