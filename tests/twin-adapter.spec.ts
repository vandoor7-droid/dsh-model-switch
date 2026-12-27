import { describe, expect, it } from 'vitest'
import type { Context } from '@deepseek-ai/cordis'
import type { ConfigGroup } from '../src/config-group.js'
import type { ModelSwitchSettings } from '../src/host-settings.js'
import { delegateOptions, installGroupProviders, type GroupProviderRuntime, type NativeAdapterFace, type NativeStreamOptions } from '../src/twin-adapter.js'

/** Source capacities: a 1M main model and a 256k compaction model. */
const WINDOW: Readonly<Record<string, number>> = { 'gpt-6.1-sol': 1_000_000, 'probe-memory': 256_000 }
const MAX_TOKENS: Readonly<Record<string, number>> = { 'gpt-6.1-sol': 131_072, 'probe-memory': 32_000 }

const DEEP: ConfigGroup = {
  groupId: 'deep',
  label: 'Deep',
  main: { provider: 'apigoto', model: 'gpt-6.1-sol', reasoningEffort: 'high' },
  routes: { compactProvider: 'apigoto', compactModel: 'probe-memory' },
}

/** What the source provider advertises in its catalog. */
const SOURCE_MODELS: readonly unknown[] = [
  { provider: 'apigoto', id: 'gpt-6.1-sol', name: 'GPT 6.1 Sol', badge: { text: 'new', tone: 'info' } },
  { provider: 'apigoto', id: 'probe-memory', name: 'Probe Memory' },
]

function settings(groups: readonly ConfigGroup[], enabled = true): ModelSwitchSettings {
  return { configGroups: groups, configGroupsEnabled: enabled } as ModelSwitchSettings
}

interface Harness {
  readonly ctx: Context
  readonly native: NativeAdapterFace
  readonly calls: NativeStreamOptions[]
  readonly rows: Array<{ providers: string[]; adapter: NativeAdapterFace; disposed: boolean }>
  readonly runtime: GroupProviderRuntime
  readonly handlers: Map<string, (payload: unknown) => unknown>
  readonly effects: Array<() => void>
  readonly registered: (route: string) => NativeAdapterFace | undefined
  readonly setSettings: (next: ModelSwitchSettings) => void
}

function harness(options: {
  seam?: boolean
  duplicate?: boolean
  llm?: boolean
  /** The source catalog, or a function that answers it. */
  models?: readonly unknown[] | (() => Promise<readonly unknown[]>)
  /** The official compaction row's stored config. */
  policy?: Record<string, unknown>
} = {}): Harness {
  const calls: NativeStreamOptions[] = []
  const native: NativeAdapterFace = {
    providerInfo: provider => ({ id: provider, name: 'Apigoto' }),
    providerRetryPolicy: () => ({ maxAttempts: 3 }),
    listModels: async () => (typeof options.models === 'function' ? options.models() : (options.models ?? SOURCE_MODELS)),
    resolveModel: async (provider, model) => ({
      provider,
      id: model,
      name: model,
      context: { contextWindow: WINDOW[model] ?? 128_000 },
      defaultMaxTokens: MAX_TOKENS[model] ?? 32_000,
    }),
    prepareCall: async (provider, model) => ({
      model: await native.resolveModel(provider, model),
      stream: options_ => { calls.push(options_); return (async function* () { yield { type: 'done' } })() },
    }),
    stream: options_ => { calls.push(options_); return (async function* () { yield { type: 'done' } })() },
  }
  const rows: Harness['rows'] = []
  const llm = {
    registerAdapter(providers: string[], adapter: unknown) {
      if (options.duplicate === true || rows.some(row => !row.disposed && row.providers.some(provider => providers.includes(provider)))) {
        throw Object.assign(new Error('already registered'), { code: 'DUPLICATE_ADAPTER' })
      }
      const row = { providers, adapter: adapter as NativeAdapterFace, disposed: false }
      rows.push(row)
      return () => { row.disposed = true }
    },
    resolveModelInfo: (provider: string, model: string) => native.resolveModel(provider, model),
    ...(options.seam === false ? {} : { registration: (provider: string) => (provider === 'apigoto' ? { adapter: native } : undefined) }),
  }
  const services: Record<string, unknown> = options.llm === false ? {} : { llm }
  if (options.policy !== undefined) {
    services.loader = { entries: () => [{ id: 'compaction-basic', options: { config: options.policy } }] }
  }
  const handlers = new Map<string, (payload: unknown) => unknown>()
  const effects: Array<() => void> = []
  const ctx = {
    get: (name: string) => services[name],
    on: (event: string, handler: (payload: unknown) => unknown) => { handlers.set(event, handler); return () => undefined },
    effect: (fn: () => void | (() => void)) => {
      const dispose = fn()
      effects.push(() => { if (typeof dispose === 'function') dispose() })
      return () => undefined
    },
    logger: { info() {}, warn() {}, error() {} },
  } as unknown as Context
  let current = settings([DEEP])
  const runtime = installGroupProviders(ctx, () => current)
  return {
    ctx,
    native,
    calls,
    rows,
    runtime,
    handlers,
    effects,
    registered: route => rows.find(row => !row.disposed && row.providers.includes(route))?.adapter,
    setSettings: next => { current = next },
  }
}

describe('delegateOptions', () => {
  it('names the source route and restores its provenance', () => {
    const twinMessage = { role: 'assistant', source: { kind: 'model', provider: 'ms-deep', model: 'gpt-6.1-sol', replayState: { opaque: true } } }
    const foreign = { role: 'assistant', source: { kind: 'model', provider: 'ark', model: 'x' } }
    const user = { role: 'user', content: 'hi' }
    const options = { provider: 'ms-deep', model: 'gpt-6.1-sol', messages: [user, twinMessage, foreign] }
    const delegated = delegateOptions(options, 'ms-deep', 'apigoto')
    expect(delegated.provider).toBe('apigoto')
    expect(delegated.model).toBe('gpt-6.1-sol')
    const messages = delegated.messages as Array<{ role: string; source?: { provider?: string; replayState?: unknown } }>
    expect(messages[1]?.source?.provider).toBe('apigoto')
    expect(messages[1]?.source?.replayState).toEqual({ opaque: true })
    expect(messages[2]?.source?.provider).toBe('ark')
    expect(messages[0]).toBe(user)
    // The caller's object is never touched.
    expect(options.provider).toBe('ms-deep')
    expect((twinMessage.source as { provider: string }).provider).toBe('ms-deep')
  })

  it('leaves messages it does not own alone', () => {
    const options = { provider: 'ms-deep', model: 'gpt-6.1-sol', messages: [{ role: 'user', content: 'hi' }] }
    const delegated = delegateOptions(options, 'ms-deep', 'apigoto')
    expect(delegated.messages).toBe(options.messages)
    expect(delegated.provider).toBe('apigoto')
  })
})

describe('installGroupProviders', () => {
  it('registers one hidden route that declares the group capacity', async () => {
    const h = harness()
    await h.runtime.sync()
    expect(h.runtime.statusOf('deep')).toEqual({ groupId: 'deep', route: 'ms-deep', registered: true })
    const adapter = h.registered('ms-deep')
    expect(adapter).toBeDefined()
    // Catalog-visible: the route's main model under the source model's own id.
    expect(await adapter!.listModels('ms-deep')).toEqual([{
      provider: 'ms-deep',
      id: 'gpt-6.1-sol',
      name: 'GPT 6.1 Sol',
      badge: { text: 'new', tone: 'info' },
      context: { contextWindow: 256_000 },
      defaultMaxTokens: 65_536,
    }])
    expect(adapter!.providerInfo('ms-deep')).toEqual({ id: 'ms-deep', name: '配置组 · Deep' })
    const info = await adapter!.resolveModel('ms-deep', 'gpt-6.1-sol')
    expect(info).toMatchObject({ provider: 'ms-deep', id: 'gpt-6.1-sol', context: { contextWindow: 256_000 }, defaultMaxTokens: 65_536 })
    expect(await h.runtime.capacityOf('deep')).toEqual({ kind: 'narrowed', capacity: { contextWindow: 256_000, maxOutput: 65_536, thresholdTokens: 124_928 } })
  })

  it('advertises the main model only when the source entry is usable', async () => {
    const missing = harness({ models: [{ provider: 'apigoto', id: 'other', name: 'Other' }] })
    await missing.runtime.sync()
    expect(await missing.registered('ms-deep')!.listModels('ms-deep')).toEqual([])

    // One entry the Host would reject fails the whole catalog, so none is advertised.
    const unusable: readonly unknown[] = [
      { id: 'gpt-6.1-sol' },
      { id: 'gpt-6.1-sol', name: '' },
      { id: 'gpt-6.1-sol', name: 'X', description: 7 },
      null,
      'gpt-6.1-sol',
    ]
    for (const entry of unusable) {
      const h = harness({ models: [entry] })
      await h.runtime.sync()
      expect(await h.registered('ms-deep')!.listModels('ms-deep')).toEqual([])
    }

    const failing = harness({ models: async () => { throw new Error('catalog down') } })
    await failing.runtime.sync()
    expect(await failing.registered('ms-deep')!.listModels('ms-deep')).toEqual([])
  })

  it('declares nothing for a model the group does not pin', async () => {
    const h = harness()
    await h.runtime.sync()
    const info = await h.registered('ms-deep')!.resolveModel('ms-deep', 'probe-memory')
    expect(info).toMatchObject({ provider: 'ms-deep', id: 'probe-memory', context: { contextWindow: 256_000 }, defaultMaxTokens: 32_000 })
  })

  it('delegates the stream with the source route and a rebound provenance', async () => {
    const h = harness()
    await h.runtime.sync()
    const options = {
      provider: 'ms-deep',
      model: 'gpt-6.1-sol',
      messages: [{ role: 'assistant', source: { kind: 'model', provider: 'ms-deep', model: 'gpt-6.1-sol', replayState: { id: 1 } } }],
    }
    for await (const _chunk of h.registered('ms-deep')!.stream(options)) { /* drained */ }
    expect(h.calls).toHaveLength(1)
    expect(h.calls[0]?.provider).toBe('apigoto')
    expect(h.calls[0]?.model).toBe('gpt-6.1-sol')
    const messages = h.calls[0]?.messages as Array<{ source: { provider: string; replayState: unknown } }>
    expect(messages[0]?.source.provider).toBe('apigoto')
    expect(messages[0]?.source.replayState).toEqual({ id: 1 })
  })

  it('prepares a call on the source adapter and declares the group capacity on it', async () => {
    const h = harness()
    await h.runtime.sync()
    const prepared = await h.registered('ms-deep')!.prepareCall!('ms-deep', 'gpt-6.1-sol')
    expect(prepared.model).toMatchObject({ provider: 'ms-deep', context: { contextWindow: 256_000 }, defaultMaxTokens: 65_536 })
    for await (const _chunk of prepared.stream({ provider: 'ms-deep', model: 'gpt-6.1-sol', messages: [] })) { /* drained */ }
    expect(h.calls[0]?.provider).toBe('apigoto')
  })

  it('passes the source provider policy through', async () => {
    const h = harness()
    await h.runtime.sync()
    expect(h.registered('ms-deep')!.providerRetryPolicy?.('ms-deep')).toEqual({ maxAttempts: 3 })
  })

  it('reports every reason a route is absent instead of faking one', async () => {
    const missing = harness({ seam: false })
    await missing.runtime.sync()
    expect(missing.runtime.statusOf('deep')).toMatchObject({ registered: false, reason: 'adapter-seam-missing' })
    expect(missing.rows).toHaveLength(0)

    const noLlm = harness({ llm: false })
    await noLlm.runtime.sync()
    expect(noLlm.runtime.statusOf('deep')).toMatchObject({ registered: false, reason: 'llm-unavailable' })

    const taken = harness({ duplicate: true })
    await taken.runtime.sync()
    expect(taken.runtime.statusOf('deep')).toMatchObject({ registered: false, reason: 'route-taken' })
  })

  it('has no route for a group whose source provider has no adapter, or that pins no main model', async () => {
    const h = harness()
    h.setSettings(settings([
      DEEP,
      { ...DEEP, groupId: 'ark', main: { provider: 'ark', model: 'x' } },
      { groupId: 'routes', label: 'Routes', main: undefined, routes: {} },
    ]))
    await h.runtime.sync()
    expect(h.runtime.statusOf('deep')?.registered).toBe(true)
    expect(h.runtime.statusOf('ark')).toMatchObject({ registered: false, reason: 'source-provider-missing' })
    expect(h.runtime.statusOf('routes')).toMatchObject({ registered: false, reason: 'no-main-model' })
    expect(h.registered('ms-ark')).toBeUndefined()
    expect(h.registered('ms-routes')).toBeUndefined()
  })

  it('unregisters a route when the group changes, disappears or is switched off', async () => {
    const h = harness()
    await h.runtime.sync()
    const first = h.rows[0]!
    h.setSettings(settings([{ ...DEEP, label: 'Renamed' }]))
    h.handlers.get('model-switch/settings-update')?.(undefined)
    await h.runtime.sync()
    expect(first.disposed).toBe(true)
    expect(h.rows).toHaveLength(2)
    expect(h.registered('ms-deep')?.providerInfo('ms-deep').name).toBe('配置组 · Renamed')

    h.setSettings(settings([]))
    await h.runtime.sync()
    expect(h.rows.every(row => row.disposed)).toBe(true)
    expect(h.runtime.statusOf('deep')).toBeUndefined()

    h.setSettings(settings([DEEP]))
    await h.runtime.sync()
    expect(h.runtime.statusOf('deep')?.registered).toBe(true)
    h.setSettings(settings([DEEP], false))
    await h.runtime.sync()
    expect(h.runtime.statusOf('deep')).toMatchObject({ registered: false, reason: 'disabled' })
    expect(h.rows.every(row => row.disposed)).toBe(true)
  })

  it('disposes every route with its fiber', async () => {
    const h = harness()
    await h.runtime.sync()
    expect(h.rows[0]?.disposed).toBe(false)
    for (const dispose of h.effects) dispose()
    expect(h.rows[0]?.disposed).toBe(true)
  })

  it('reconciles when the adapter topology changes', async () => {
    const h = harness()
    await h.runtime.sync()
    expect(h.rows).toHaveLength(1)
    h.handlers.get('llm/adapters-updated')?.(undefined)
    await h.runtime.sync()
    // Same source, same model, same label: the live registration is kept.
    expect(h.rows).toHaveLength(1)
    expect(h.rows[0]?.disposed).toBe(false)
  })

  it('declares the 100k-160k tier for a 128k group window', async () => {
    const h = harness()
    h.setSettings(settings([
      DEEP,
      { ...DEEP, groupId: 'small', label: 'Small', routes: { compactProvider: 'apigoto', compactModel: 'probe-small' } },
    ]))
    await h.runtime.sync()
    expect(await h.runtime.capacityOf('small')).toEqual({ kind: 'narrowed', capacity: { contextWindow: 128_000, maxOutput: 16_384, thresholdTokens: 46_080 } })
    const info = await h.registered('ms-small')!.resolveModel('ms-small', 'gpt-6.1-sol')
    expect(info).toMatchObject({ provider: 'ms-small', context: { contextWindow: 128_000 }, defaultMaxTokens: 16_384 })
  })

  it('derives a 16K group in adaptive mode before the legacy fixed headroom can reject it', async () => {
    const h = harness()
    const short = { ...DEEP, groupId: 'tiny', label: 'Tiny', contextWindow: 16_384, maxOutputTokens: 4096 }
    h.setSettings({ ...settings([short]), compactionAutoHeadroom: true })
    await h.runtime.sync()
    expect(await h.runtime.capacityOf('tiny')).toMatchObject({
      kind: 'narrowed', capacity: { contextWindow: 16_384, maxOutput: 4096, thresholdTokens: 11_264 },
    })
    const info = await h.registered('ms-tiny')!.resolveModel('ms-tiny', 'gpt-6.1-sol')
    expect(info).toMatchObject({ context: { contextWindow: 16_384 }, defaultMaxTokens: 4096 })

    const explicit = harness({ policy: { modelPolicies: [{ provider: 'ms-tiny', model: 'gpt-6.1-sol', headroomTokens: 65_536 }] } })
    explicit.setSettings({ ...settings([short]), compactionAutoHeadroom: true })
    await explicit.runtime.sync()
    expect(await explicit.runtime.capacityOf('tiny')).toEqual({ kind: 'kept', reason: 'no-safe-output' })
  })
  it('prices the route with the policy the engine prices it with', async () => {
    // The engine resolves modelPolicies by the session's route, which is the
    // group route; an override on the source route never reaches it.
    const onSource = harness({ policy: { modelPolicies: [{ provider: 'apigoto', model: 'gpt-6.1-sol', headroomTokens: 0 }] } })
    await onSource.runtime.sync()
    expect(await onSource.runtime.capacityOf('deep')).toEqual({ kind: 'narrowed', capacity: { contextWindow: 256_000, maxOutput: 65_536, thresholdTokens: 124_928 } })

    const onRoute = harness({ policy: { modelPolicies: [{ provider: 'ms-deep', model: 'gpt-6.1-sol', headroomTokens: 0 }] } })
    await onRoute.runtime.sync()
    expect(await onRoute.runtime.capacityOf('deep')).toEqual({ kind: 'narrowed', capacity: { contextWindow: 256_000, maxOutput: 65_536, thresholdTokens: 190_464 } })
  })
})
