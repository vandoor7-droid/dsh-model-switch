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
    expect(live).toEqual({ distillProvider: 'apigoto', distillModel: 'mimo-v2.6-flash' })
  })

  it('returns undefined when the host has no port or the endpoint is unavailable', async () => {
    expect(await readMemoryLive({ get: () => ({}) } as never)).toBeUndefined()
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404 }) as unknown as Response))
    expect(await readMemoryLive({ get: () => ({ port: 4321 }) } as never)).toBeUndefined()
  })
})

describe('adapter push order', () => {
  afterEach(() => {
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
    installPrimeMemoryCompat(shared.ctx as never, shared.loader as never, () => ({ provider: 'apigoto', model: 'mimo-v2.6-flash' }))
    await vi.waitFor(() => expect(shared.pushed).toHaveLength(1))
    expect(shared.pushed[0]).toMatchObject({ distillProvider: 'apigoto', distillModel: 'mimo-v2.6-flash', distillChain: [] })
    expect(primeMemoryCompatStatus.route).toBe('apigoto/mimo-v2.6-flash')
    expect(primeMemoryCompatStatus.installed).toBe(true)
  })

  it('re-pushes the new pair when the route changes', async () => {
    const shared = host({ value: {} })
    let route = { provider: 'apigoto', model: 'mimo-v2.6-flash' }
    const adapter = installPrimeMemoryCompat(shared.ctx as never, shared.loader as never, () => route)
    await vi.waitFor(() => expect(shared.pushed).toHaveLength(1))
    route = { provider: 'xiaomi-token-plan-cn', model: 'mimo-v2-pro' }
    adapter.replay()
    await vi.waitFor(() => expect(shared.pushed).toHaveLength(2))
    expect(shared.pushed[1]).toMatchObject({ distillProvider: 'xiaomi-token-plan-cn', distillModel: 'mimo-v2-pro' })
    expect(primeMemoryCompatStatus.route).toBe('xiaomi-token-plan-cn/mimo-v2-pro')
  })

  it('reports live-unavailable when the plugin RPC never answers', async () => {
    const ctx = {
      get: (): undefined => undefined,
      logger: { info: vi.fn(), warn: vi.fn() },
      on: (): (() => void) => () => {},
    }
    const loader = { entries: (): unknown[] => [{ options: { id: 'dsh-memory' } }] }
    installPrimeMemoryCompat(ctx as never, loader as never, () => ({ provider: 'apigoto', model: 'mimo-v2.6-flash' }))
    await new Promise(resolve => setTimeout(resolve, 60))
    // The route is configured; only the live seam is unreachable — a state the
    // settings page must be able to distinguish from an unset route.
    expect(primeMemoryCompatStatus.routeSkipped).toBe('live-unavailable')
    expect(primeMemoryCompatStatus.installed).toBe(false)
  })

  it('does not rewrite a live section that already carries the route', async () => {
    const pair = { provider: 'apigoto', model: 'mimo-v2.6-flash' }
    const shared = host({
      value: { distillProvider: pair.provider, distillModel: pair.model, distillChain: [], distillLayerChains: { l1: [pair], l2: [pair], l3: [pair] } },
    })
    installPrimeMemoryCompat(shared.ctx as never, shared.loader as never, () => pair)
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
    installPrimeMemoryCompat(ctx as never, { entries: () => [row] } as never, () => ({ provider: 'apigoto', model: 'mimo-v2.6-flash' }))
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
