import { afterEach, describe, expect, it, vi } from 'vitest'
import { installPrimeMemoryCompat, memoryLiveMatchesRoute, planPrimeMemoryRoute, primeMemoryCompatStatus, pushMemoryRoute, readMemoryLive } from '../src/prime-memory-compat.js'
import { memoryRouteOf, type RouteBearingSettings } from '../src/session-route.js'

/** The row config dsh-prime-memory ships with when it follows its own default. */
const following = { family: 'auto', llm: { mode: 'reuse', fallbacks: [] } }

describe('planPrimeMemoryRoute', () => {
  it('fills an empty route with this plugin route', () => {
    const plan = planPrimeMemoryRoute(following, { provider: 'apigoto', model: 'mimo-v2.6-flash' })
    expect(plan.changed).toBe(true)
    expect(plan.route).toBe('apigoto/mimo-v2.6-flash')
    expect((plan.config.llm as Record<string, unknown>).provider).toBe('apigoto')
  })

  it('never overwrites a route the user set', () => {
    const user = { llm: { provider: 'ark', model: 'ark-code-latest' } }
    const plan = planPrimeMemoryRoute(user, { provider: 'apigoto', model: 'mimo-v2.6-flash' })
    expect(plan).toMatchObject({ changed: false, skipped: 'user-set' })
    expect(plan.config).toBe(user)
  })

  it('treats half a user route as user intent', () => {
    const plan = planPrimeMemoryRoute({ llm: { provider: 'ark' } }, { provider: 'apigoto', model: 'x' })
    expect(plan.skipped).toBe('user-set')
  })

  it('rewrites the value it wrote on an earlier pass', () => {
    const adopted = 'apigoto/mimo-v2.6-flash'
    const mine = { llm: { provider: 'apigoto', model: 'mimo-v2.6-flash' } }
    const plan = planPrimeMemoryRoute(mine, { provider: 'deepseek-account', model: 'deepseek-flash' }, adopted)
    expect(plan).toMatchObject({ changed: true, route: 'deepseek-account/deepseek-flash' })
  })

  it('stays out when this plugin has no complete route', () => {
    expect(planPrimeMemoryRoute(following, undefined).skipped).toBe('no-route')
    expect(planPrimeMemoryRoute(following, { provider: 'apigoto', model: ' ' }).skipped).toBe('no-route')
  })

  it('does not touch a config that is not a record', () => {
    expect(planPrimeMemoryRoute(undefined, { provider: 'a', model: 'b' })).toMatchObject({ changed: false, skipped: 'no-route' })
  })

  it('keeps the rest of the config intact', () => {
    const plan = planPrimeMemoryRoute({ family: 'work', llm: { mode: 'reuse', fallbacks: [{ provider: 'x', model: 'y' }] } }, { provider: 'a', model: 'b' })
    const llm = plan.config.llm as Record<string, unknown>
    expect(plan.config.family).toBe('work')
    expect(llm.mode).toBe('reuse')
    expect(llm.fallbacks).toHaveLength(1)
  })
})

describe('memoryRouteOf', () => {
  const settings: RouteBearingSettings = {
    memoryProvider: 'deepseek-account',
    memoryModel: 'deepseek-flash',
    memoryReasoningEffort: 'high',
    providerGroups: { apigoto: { memoryProvider: 'apigoto', memoryModel: 'mimo-v2.6-flash', memoryReasoningEffort: 'low' } },
  }

  it('uses the group of the deployment default provider, effort included', () => {
    expect(memoryRouteOf(settings, 'apigoto')).toEqual({ provider: 'apigoto', model: 'mimo-v2.6-flash', reasoningEffort: 'low' })
  })

  it('falls back to the flat memory pair and its effort', () => {
    expect(memoryRouteOf(settings, 'ark')).toEqual({ provider: 'deepseek-account', model: 'deepseek-flash', reasoningEffort: 'high' })
    expect(memoryRouteOf(settings, undefined)).toEqual({ provider: 'deepseek-account', model: 'deepseek-flash', reasoningEffort: 'high' })
  })

  it('omits the effort when neither layer pins one', () => {
    const plain: RouteBearingSettings = {
      memoryProvider: 'deepseek-account',
      memoryModel: 'deepseek-flash',
      providerGroups: { apigoto: { memoryProvider: 'apigoto', memoryModel: 'mimo-v2.6-flash' } },
    }
    expect(memoryRouteOf(plain, 'apigoto')).toEqual({ provider: 'apigoto', model: 'mimo-v2.6-flash' })
    expect(memoryRouteOf(plain, 'ark')).toEqual({ provider: 'deepseek-account', model: 'deepseek-flash' })
  })

  it('resolves nothing when neither layer is set', () => {
    expect(memoryRouteOf({}, 'apigoto')).toBeUndefined()
  })
})

describe('pushMemoryRoute payload', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it('sends the legacy pair with an empty chain and the per-layer chains', async () => {
    const bodies: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: { body?: string }) => {
      bodies.push(String(init?.body ?? ''))
      return { ok: true, status: 200 } as unknown as Response
    }))
    const outcome = await pushMemoryRoute({ get: () => ({ port: 4321 }) } as never, { provider: 'apigoto', model: 'probe-memory' })
    expect(outcome).toBe('pushed')
    const body = JSON.parse(bodies[0]!) as Record<string, unknown>
    // A non-empty chain plus a static pin is the combination that cancels itself
    // out in effectiveCfg, so the chain must stay empty and the pair carries it.
    expect(body.distillChain).toEqual([])
    expect(body.distillProvider).toBe('apigoto')
    expect(body.distillModel).toBe('probe-memory')
    expect(body.distillLayerChains).toEqual({
      l1: [{ provider: 'apigoto', model: 'probe-memory' }],
      l2: [{ provider: 'apigoto', model: 'probe-memory' }],
      l3: [{ provider: 'apigoto', model: 'probe-memory' }],
    })
  })

  it('reports an absent endpoint instead of pretending to push', async () => {
    const outcome = await pushMemoryRoute({ get: () => ({}) } as never, { provider: 'a', model: 'b' })
    expect(outcome).toBe('absent')
  })

  it('separates an auth refusal from an absent endpoint', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 401 }) as unknown as Response))
    expect(await pushMemoryRoute({ get: () => ({ port: 4321 }) } as never, { provider: 'a', model: 'b' })).toBe('unauthorized')
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403 }) as unknown as Response))
    expect(await pushMemoryRoute({ get: () => ({ port: 4321 }) } as never, { provider: 'a', model: 'b' })).toBe('unauthorized')
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404 }) as unknown as Response))
    expect(await pushMemoryRoute({ get: () => ({ port: 4321 }) } as never, { provider: 'a', model: 'b' })).toBe('absent')
  })

  it('carries the reasoning effort on the global field and every layer entry', async () => {
    const bodies: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: { body?: string }) => {
      bodies.push(String(init?.body ?? ''))
      return { ok: true, status: 200 } as unknown as Response
    }))
    const outcome = await pushMemoryRoute({ get: () => ({ port: 4321 }) } as never, { provider: 'apigoto', model: 'probe-memory', reasoningEffort: 'high' })
    expect(outcome).toBe('pushed')
    const body = JSON.parse(bodies[0]!) as Record<string, unknown>
    expect(body.reasoningEffort).toBe('high')
    expect(body.distillLayerChains).toEqual({
      l1: [{ provider: 'apigoto', model: 'probe-memory', reasoningEffort: 'high' }],
      l2: [{ provider: 'apigoto', model: 'probe-memory', reasoningEffort: 'high' }],
      l3: [{ provider: 'apigoto', model: 'probe-memory', reasoningEffort: 'high' }],
    })
  })
})

describe('memoryLiveMatchesRoute', () => {
  const layer = { provider: 'apigoto', model: 'mimo-v2.6-flash' }
  const live = {
    distillProvider: 'apigoto',
    distillModel: 'mimo-v2.6-flash',
    distillChain: [],
    distillLayerChains: { l1: [layer], l2: [layer], l3: [layer] },
  }

  it('matches a live section that already carries the route', () => {
    expect(memoryLiveMatchesRoute(live, 'apigoto', 'mimo-v2.6-flash')).toBe(true)
  })

  it('accepts the whole-row shape with the live section nested', () => {
    expect(memoryLiveMatchesRoute({ llm: { provider: 'apigoto', model: 'mimo-v2.6-flash' }, live }, 'apigoto', 'mimo-v2.6-flash')).toBe(true)
  })

  it('rejects a different provider or model', () => {
    expect(memoryLiveMatchesRoute(live, 'probe', 'mimo-v2.6-flash')).toBe(false)
    expect(memoryLiveMatchesRoute(live, 'apigoto', 'gpt-6-luna')).toBe(false)
  })

  it('rejects a non-empty distillChain', () => {
    expect(memoryLiveMatchesRoute({ ...live, distillChain: [layer] }, 'apigoto', 'mimo-v2.6-flash')).toBe(false)
  })

  it('rejects missing or partial layer chains', () => {
    expect(memoryLiveMatchesRoute({ ...live, distillLayerChains: undefined }, 'apigoto', 'mimo-v2.6-flash')).toBe(false)
    expect(memoryLiveMatchesRoute({ ...live, distillLayerChains: { l1: [layer], l2: [layer] } }, 'apigoto', 'mimo-v2.6-flash')).toBe(false)
  })

  it('rejects non-object values', () => {
    expect(memoryLiveMatchesRoute(undefined, 'apigoto', 'mimo-v2.6-flash')).toBe(false)
    expect(memoryLiveMatchesRoute('nope', 'apigoto', 'mimo-v2.6-flash')).toBe(false)
  })

  it('compares the reasoning effort on the global field and layer entries', () => {
    const layer = { provider: 'apigoto', model: 'mimo-v2.6-flash', reasoningEffort: 'high' }
    const withEffort = {
      distillProvider: 'apigoto',
      distillModel: 'mimo-v2.6-flash',
      reasoningEffort: 'high',
      distillChain: [],
      distillLayerChains: { l1: [layer], l2: [layer], l3: [layer] },
    }
    expect(memoryLiveMatchesRoute(withEffort, 'apigoto', 'mimo-v2.6-flash', 'high')).toBe(true)
    // An unset wanted effort no longer matches a live section that pins one.
    expect(memoryLiveMatchesRoute(withEffort, 'apigoto', 'mimo-v2.6-flash')).toBe(false)
    // A wanted effort no longer matches a live section left on auto.
    expect(memoryLiveMatchesRoute(live, 'apigoto', 'mimo-v2.6-flash', 'high')).toBe(false)
  })
})

describe('readMemoryLive', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it('posts to the plugin settings-get endpoint and returns its live section', async () => {
    const urls: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      urls.push(String(url))
      return { ok: true, status: 200, json: async () => ({ ok: true, value: { supported: true, settings: { distillProvider: 'apigoto', distillModel: 'mimo-v2.6-flash' } } }) } as unknown as Response
    }))
    const live = await readMemoryLive({ get: () => ({ port: 4321 }) } as never)
    expect(urls).toEqual(['http://127.0.0.1:4321/dsh-memory/rpc/settings-get'])
    expect(live).toEqual({ ok: true, settings: { distillProvider: 'apigoto', distillModel: 'mimo-v2.6-flash' } })
  })

  it('classifies auth refusals, absence and network failures', async () => {
    expect(await readMemoryLive({ get: () => ({}) } as never)).toEqual({ ok: false, failure: 'absent' })
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404 }) as unknown as Response))
    expect(await readMemoryLive({ get: () => ({ port: 4321 }) } as never)).toEqual({ ok: false, failure: 'absent' })
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 401 }) as unknown as Response))
    expect(await readMemoryLive({ get: () => ({ port: 4321 }) } as never)).toEqual({ ok: false, failure: 'unauthorized' })
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403 }) as unknown as Response))
    expect(await readMemoryLive({ get: () => ({ port: 4321 }) } as never)).toEqual({ ok: false, failure: 'unauthorized' })
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('ECONNRESET') }))
    expect(await readMemoryLive({ get: () => ({ port: 4321 }) } as never)).toEqual({ ok: false, failure: 'unreachable' })
  })
})

describe('adapter push order', () => {
  const disposers: Array<() => void> = []

  afterEach(() => {
    for (const dispose of disposers.splice(0)) dispose()
    vi.unstubAllGlobals()
    primeMemoryCompatStatus.installed = false
    delete primeMemoryCompatStatus.route
    delete primeMemoryCompatStatus.routeSkipped
  })

  /** A host that exposes only the web server: no `settings` forms seam at all. */
  function host(live: { value: Record<string, unknown> }) {
    const pushed: Array<Record<string, unknown>> = []
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { body?: string }) => {
      if (String(url).endsWith('/settings-get')) {
        return { ok: true, status: 200, json: async () => ({ ok: true, value: { supported: true, settings: live.value } }) } as unknown as Response
      }
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>
      pushed.push(body)
      live.value = body
      return { ok: true, status: 200 } as unknown as Response
    }))
    const ctx = {
      get: (name: string): unknown => (name === 'webServer' ? { port: 4321 } : undefined),
      logger: { info: vi.fn(), warn: vi.fn() },
      effect: (fn: () => Generator): { dispose: () => void } => {
        const iterator = fn()
        iterator.next()
        return { dispose: (): void => {} }
      },
      on: (): (() => void) => () => {},
    }
    const loader = { entries: (): unknown[] => [{ options: { id: 'dsh-memory' } }] }
    return { ctx, loader, pushed }
  }

  it('pushes through the plugin RPC even when the settings seam is absent', async () => {
    const shared = host({ value: {} })
    const adapter = installPrimeMemoryCompat(shared.ctx as never, shared.loader as never, () => ({ provider: 'apigoto', model: 'mimo-v2.6-flash' }))
    disposers.push(adapter.dispose)
    await vi.waitFor(() => expect(shared.pushed).toHaveLength(1))
    expect(shared.pushed[0]).toMatchObject({ distillProvider: 'apigoto', distillModel: 'mimo-v2.6-flash', distillChain: [] })
    expect(primeMemoryCompatStatus.route).toBe('apigoto/mimo-v2.6-flash')
    expect(primeMemoryCompatStatus.installed).toBe(true)
  })

  it('re-pushes the new pair when the route changes', async () => {
    const shared = host({ value: {} })
    let route = { provider: 'apigoto', model: 'mimo-v2.6-flash' }
    const adapter = installPrimeMemoryCompat(shared.ctx as never, shared.loader as never, () => route)
    disposers.push(adapter.dispose)
    await vi.waitFor(() => expect(shared.pushed).toHaveLength(1))
    route = { provider: 'xiaomi-token-plan-cn', model: 'mimo-v2-pro' }
    adapter.replay()
    await vi.waitFor(() => expect(shared.pushed).toHaveLength(2))
    expect(shared.pushed[1]).toMatchObject({ distillProvider: 'xiaomi-token-plan-cn', distillModel: 'mimo-v2-pro' })
    expect(primeMemoryCompatStatus.route).toBe('xiaomi-token-plan-cn/mimo-v2-pro')
  })

  it('reports live-absent when neither the RPC nor the settings seam exists', async () => {
    const ctx = {
      get: (): undefined => undefined,
      logger: { info: vi.fn(), warn: vi.fn() },
      on: (): (() => void) => () => {},
    }
    const loader = { entries: (): unknown[] => [{ options: { id: 'dsh-memory' } }] }
    const adapter = installPrimeMemoryCompat(ctx as never, loader as never, () => ({ provider: 'apigoto', model: 'mimo-v2.6-flash' }))
    disposers.push(adapter.dispose)
    await new Promise(resolve => setTimeout(resolve, 60))
    // The route is configured; with no web server and no settings form the
    // failure is specifically an absent seam, not an unset route.
    expect(primeMemoryCompatStatus.routeSkipped).toBe('live-absent')
    expect(primeMemoryCompatStatus.installed).toBe(false)
  })

  it('does not rewrite a live section that already carries the route', async () => {
    const pair = { provider: 'apigoto', model: 'mimo-v2.6-flash' }
    const shared = host({
      value: { distillProvider: pair.provider, distillModel: pair.model, distillChain: [], distillLayerChains: { l1: [pair], l2: [pair], l3: [pair] } },
    })
    const idle = installPrimeMemoryCompat(shared.ctx as never, shared.loader as never, () => pair)
    disposers.push(idle.dispose)
    await new Promise(resolve => setTimeout(resolve, 60))
    expect(shared.pushed).toHaveLength(0)
  })

  it('replaces a live route this adapter wrote on an earlier pass', async () => {
    const first = { provider: 'apigoto', model: 'mimo-v2.6-flash' }
    const shared = host({
      value: { distillProvider: first.provider, distillModel: first.model, distillChain: [], distillLayerChains: { l1: [first], l2: [first], l3: [first] } },
    })
    let route = first
    const adapter = installPrimeMemoryCompat(shared.ctx as never, shared.loader as never, () => route)
    disposers.push(adapter.dispose)
    // The route this adapter wrote at boot must not be mistaken for hand-set
    // intent, or a later settings change could never move it.
    await new Promise(resolve => setTimeout(resolve, 60))
    expect(shared.pushed).toHaveLength(0)
    route = { provider: 'xiaomi-token-plan-cn', model: 'mimo-v2-pro' }
    adapter.replay()
    await vi.waitFor(() => expect(shared.pushed).toHaveLength(1))
    expect(shared.pushed[0]).toMatchObject({ distillProvider: 'xiaomi-token-plan-cn', distillModel: 'mimo-v2-pro' })
    expect(primeMemoryCompatStatus.route).toBe('xiaomi-token-plan-cn/mimo-v2-pro')
  })

  it('keeps the loader/patch-context waterfall running in both dispatch shapes', () => {
    const listeners = new Map<string, (...args: unknown[]) => unknown>()
    const ctx = {
      get: (): undefined => undefined,
      logger: { info: vi.fn(), warn: vi.fn() },
      on: (event: string, listener: (...args: unknown[]) => unknown) => {
        listeners.set(event, listener)
        return () => { listeners.delete(event) }
      },
    }
    const row = { options: { id: 'dsh-memory', name: 'dsh-prime-memory' } }
    const adapter = installPrimeMemoryCompat(ctx as never, { entries: () => [row] } as never, () => ({ provider: 'apigoto', model: 'mimo-v2.6-flash' }))
    disposers.push(adapter.dispose)
    const listener = listeners.get('loader/patch-context')
    expect(listener).toBeTypeOf('function')
    const next = vi.fn(() => 'continued')
    // Loaders 1.1+ pass `(entry, next)` and leave `this` unset.
    expect(listener!(row, next)).toBe('continued')
    // Older loaders bind the entry to `this` and pass only `next`.
    expect(listener!.call(row, next)).toBe('continued')
    expect(next).toHaveBeenCalledTimes(2)
  })
})

describe('authenticated-host fallback through the settings form', () => {
  const disposers: Array<() => void> = []

  afterEach(() => {
    for (const dispose of disposers.splice(0)) dispose()
    vi.unstubAllGlobals()
    primeMemoryCompatStatus.installed = false
    delete primeMemoryCompatStatus.route
    delete primeMemoryCompatStatus.routeSkipped
    primeMemoryCompatStatus.replays = 0
  })

  function fallbackHost(options: { live?: Record<string, unknown>; ignoreUpdate?: boolean; rejectUpdate?: boolean; hmrOnce?: boolean } = {}) {
    let revision = 7
    let hmrOnce = options.hmrOnce === true
    const live: Record<string, unknown> = {
      capture: true,
      memoryMutate: false,
      distillProvider: '',
      distillModel: '',
      reasoningEffort: '',
      distillChain: [],
      distillLayerChains: { l1: [], l2: [], l3: [] },
      ...options.live,
    }
    const update = vi.fn(async (ns: string, patch: { live: Record<string, unknown> }, expectedRevision?: number): Promise<void> => {
      expect(ns).toBe('dsh-memory')
      expect(expectedRevision).toBe(revision)
      if (hmrOnce) { hmrOnce = false; throw new Error('HMR transactions cannot be nested') }
      if (options.rejectUpdate === true) throw new Error('revision conflict')
      if (options.ignoreUpdate !== true) {
        // The official settings service deep-merges the volatile section and
        // commits it into the running reference without touching other keys.
        Object.assign(live, patch.live)
        revision += 1
      }
    })
    const forms = {
      documentPath: undefined,
      describe: (): unknown[] => [{ ns: 'dsh-memory', revision, value: { live: { ...live } } }],
      update,
    }
    const ctx = {
      get: (name: string): unknown => name === 'webServer' ? { port: 4321 } : name === 'settings' ? forms : undefined,
      logger: { info: vi.fn(), warn: vi.fn() },
      on: (): (() => void) => () => {},
    }
    return { ctx, loader: { entries: (): unknown[] => [{ options: { id: 'dsh-memory' } }] }, live, update }
  }

  it('writes the canonical live route through forms after a 401 and reads it back', async () => {
    const shared = fallbackHost()
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 401 }) as unknown as Response))
    const route = { provider: 'apigoto', model: 'mimo-v2.6-flash', reasoningEffort: 'high' }
    const adapter = installPrimeMemoryCompat(shared.ctx as never, shared.loader as never, () => route)
    disposers.push(adapter.dispose)
    await vi.waitFor(() => expect(primeMemoryCompatStatus.installed).toBe(true))
    const entry = { provider: 'apigoto', model: 'mimo-v2.6-flash', reasoningEffort: 'high' }
    expect(shared.update).toHaveBeenCalledTimes(1)
    expect(shared.update.mock.calls[0]).toEqual([
      'dsh-memory',
      { live: {
        distillChain: [],
        distillLayerChains: { l1: [entry], l2: [entry], l3: [entry] },
        distillProvider: 'apigoto',
        distillModel: 'mimo-v2.6-flash',
        reasoningEffort: 'high',
      } },
      7,
    ])
    expect(shared.live.capture).toBe(true)
    expect(shared.live.memoryMutate).toBe(false)
    expect(primeMemoryCompatStatus.route).toBe('apigoto/mimo-v2.6-flash')
    expect(primeMemoryCompatStatus.routeSkipped).toBeUndefined()
    // A replay on the same route must not rewrite the volatile section.
    adapter.replay()
    await new Promise(resolve => setTimeout(resolve, 40))
    expect(shared.update).toHaveBeenCalledTimes(1)
  })

  it('honours a legacy provider/model pair the user set inside the memory plugin', async () => {
    const shared = fallbackHost({ live: { distillProvider: 'ark', distillModel: 'ark-code-latest', distillChain: [] } })
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 401 }) as unknown as Response))
    const adapter = installPrimeMemoryCompat(shared.ctx as never, shared.loader as never, () => ({ provider: 'apigoto', model: 'mimo-v2.6-flash' }))
    disposers.push(adapter.dispose)
    await vi.waitFor(() => expect(primeMemoryCompatStatus.routeSkipped).toBe('user-set'))
    expect(shared.update).not.toHaveBeenCalled()
    expect(primeMemoryCompatStatus.installed).toBe(false)
  })

  it('replaces a hand-set chain only for the one pass an explicit switch triggered', async () => {
    // A dialog group switch that names a memory route IS a user decision: it has
    // to outrank the chain the user set earlier, or the reported "switching the
    // group never moves the distillation model" would persist forever.
    const shared = fallbackHost({ live: { distillProvider: 'ark', distillModel: 'ark-code-latest', distillChain: [] } })
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 401 }) as unknown as Response))
    let directed = true
    const adapter = installPrimeMemoryCompat(shared.ctx as never, shared.loader as never, () => ({ provider: 'apigoto', model: 'mimo-v2.6-flash' }), {
      takeUserDirected: () => { const now = directed; directed = false; return now },
    })
    disposers.push(adapter.dispose)
    await vi.waitFor(() => expect(shared.update).toHaveBeenCalledTimes(1))
    expect(shared.update.mock.calls[0]?.[1]).toMatchObject({ live: { distillProvider: 'apigoto', distillModel: 'mimo-v2.6-flash' } })
    expect(primeMemoryCompatStatus.route).toBe('apigoto/mimo-v2.6-flash')
    // The decision is spent: a later background pass keeps the user's own chain.
    // The fixture's live section is one committed object: mutate it the way the
    // memory plugin's own settings page would, instead of swapping the reference.
    Object.assign(shared.live, { distillProvider: 'ark', distillModel: 'ark-code-latest', distillChain: [], distillLayerChains: { l1: [], l2: [], l3: [] }, reasoningEffort: '' })
    adapter.replay()
    await vi.waitFor(() => expect(primeMemoryCompatStatus.routeSkipped).toBe('user-set'))
    expect(shared.update).toHaveBeenCalledTimes(1)
  })

  it('does not claim success when the form read-back does not carry the route', async () => {
    const shared = fallbackHost({ ignoreUpdate: true })
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 401 }) as unknown as Response))
    const adapter = installPrimeMemoryCompat(shared.ctx as never, shared.loader as never, () => ({ provider: 'apigoto', model: 'mimo-v2.6-flash' }))
    disposers.push(adapter.dispose)
    await vi.waitFor(() => expect(shared.update).toHaveBeenCalledTimes(1))
    await vi.waitFor(() => expect(primeMemoryCompatStatus.routeSkipped).toBe('live-rejected'))
    expect(primeMemoryCompatStatus.installed).toBe(false)
  })

  it('keeps the auth refusal visible when the form write throws', async () => {
    const shared = fallbackHost({ rejectUpdate: true })
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403 }) as unknown as Response))
    const adapter = installPrimeMemoryCompat(shared.ctx as never, shared.loader as never, () => ({ provider: 'apigoto', model: 'mimo-v2.6-flash' }))
    disposers.push(adapter.dispose)
    await vi.waitFor(() => expect(primeMemoryCompatStatus.routeSkipped).toBe('live-unauthorized'))
    expect(primeMemoryCompatStatus.installed).toBe(false)
    expect(shared.ctx.logger.warn).toHaveBeenCalled()
  })

  it('reports live-unauthorized rather than unset when no form fallback exists', async () => {
    const ctx = {
      get: (name: string): unknown => name === 'webServer' ? { port: 4321 } : undefined,
      logger: { info: vi.fn(), warn: vi.fn() },
      on: (): (() => void) => () => {},
    }
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 401 }) as unknown as Response))
    const adapter = installPrimeMemoryCompat(ctx as never, { entries: () => [{ options: { id: 'dsh-memory' } }] } as never, () => ({ provider: 'apigoto', model: 'mimo-v2.6-flash' }))
    disposers.push(adapter.dispose)
    await vi.waitFor(() => expect(primeMemoryCompatStatus.routeSkipped).toBe('live-unauthorized'))
    expect(primeMemoryCompatStatus.installed).toBe(false)
  })

  it('retries a nested-HMR form write and applies the route on the next pump tick', async () => {
    const shared = fallbackHost({ hmrOnce: true })
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 401 }) as unknown as Response))
    const adapter = installPrimeMemoryCompat(shared.ctx as never, shared.loader as never, () => ({ provider: 'apigoto', model: 'mimo-v2.6-flash' }))
    disposers.push(adapter.dispose)
    await vi.waitFor(() => expect(primeMemoryCompatStatus.installed).toBe(true), { timeout: 2000 })
    expect(shared.update).toHaveBeenCalledTimes(2)
    expect(shared.live.distillProvider).toBe('apigoto')
    expect(primeMemoryCompatStatus.routeSkipped).toBeUndefined()
  })

  it('defers a settings replay and applies the route change without a restart', async () => {
    const shared = fallbackHost()
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 401 }) as unknown as Response))
    let route = { provider: 'apigoto', model: 'mimo-v2.6-flash' }
    const adapter = installPrimeMemoryCompat(shared.ctx as never, shared.loader as never, () => route)
    disposers.push(adapter.dispose)
    await vi.waitFor(() => expect(primeMemoryCompatStatus.installed).toBe(true))
    route = { provider: 'ark', model: 'ark-code-latest' }
    adapter.replay()
    adapter.replay()
    await vi.waitFor(() => expect(shared.live.distillProvider).toBe('ark'), { timeout: 2000 })
    expect(primeMemoryCompatStatus.route).toBe('ark/ark-code-latest')
    expect(shared.update).toHaveBeenCalledTimes(2)
  })
})
