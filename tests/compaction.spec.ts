import { describe, expect, it, vi } from 'vitest'
import { Context, Service } from '@deepseek-ai/cordis'
import type { Entry, Loader } from '@deepseek-ai/cordis-plugin-loader'
import type { GenerateOptions, StreamChunk } from '@deepseek-ai/dsh-llm'
import {
  MOUNT_COOLDOWN_MS,
  MOUNT_TIMEOUT_MS,
  remountDelayOf,
  MountTimeoutError,
  apply,
  awaitMount,
  compactionLlm,
  compactionRouteOf,
  compactionScope,
  composeCompactionConfig,
  forwardedConfig,
  inject,
  name,
  officialCompactionEntry,
  resolveSessionCompactionRoute,
  sessionBoundEngine,
  type CompactionLlm,
} from '../src/compaction.ts'

/** Every engine construction, in order: the composed config each mount received. */
const mounts = vi.hoisted(() => [] as Record<string, unknown>[])
const seenContexts = vi.hoisted(() => [] as Context[])

vi.mock('@deepseek-ai/dsh-compaction-basic', async () => {
  const { Service } = await import('@deepseek-ai/cordis')
  // Mirrors the real engine's failure shape: the service registers in
  // `super(...)` and config validation throws afterwards.
  class FakeCompactionEngine extends Service {
    constructor(ctx: Context, config: Record<string, unknown> = {}) {
      super(ctx, 'compaction')
      mounts.push({ ...config })
      seenContexts.push(this.ctx as Context)
      if (config.summarizationProvider === 'poison') throw new Error('route rejected')
      // `auto: 'unactivated'` mirrors a fiber whose injections were never
      // satisfied: the service exists but exposes none of the engine's public
      // entry points, so the row must not record it as the live engine.
      if (config.auto === 'unactivated') Object.defineProperty(this, 'compactIfNeeded', { value: undefined })
    }
    compactIfNeeded() { return Promise.resolve(null) }
  }
  return { default: FakeCompactionEngine }
})

/** One loader row shaped like the official compaction-basic entry. */
function officialRow(config: Record<string, unknown> = { auto: false }): Record<string, unknown> {
  return { id: 'compaction-basic', options: { name: '@deepseek-ai/dsh-compaction-basic', config } }
}

/** Host-like bench: live settings and a loader tree, per test. */
function bench(options: { settings?: Record<string, unknown>; entries?: unknown[]; host?: boolean } = {}) {
  const ctx = new Context()
  mounts.length = 0
  seenContexts.length = 0
  const settings: Record<string, unknown> = { ...options.settings }
  if (options.host !== false) ctx.provide('modelSwitch', { currentSettings: () => ({ ...settings }) } as never)
  const entries = options.entries ?? [officialRow()]
  ctx.provide('loader', { entries: () => entries.values() } as never)
  return { ctx, settings }
}

describe('compaction plugin identity', () => {
  it('keeps the loader contract stable', () => {
    expect(name).toBe('model-switch-compaction')
    expect(inject).toEqual(['loader'])
  })
})

describe('compactionRouteOf', () => {
  it('pins a route only when both identifiers are present', () => {
    expect(compactionRouteOf({ compactProvider: 'deepseek', compactModel: 'deep-chat' }))
      .toEqual({ provider: 'deepseek', model: 'deep-chat' })
    expect(compactionRouteOf({ compactProvider: '  deepseek ', compactModel: 'deep-chat' }))
      .toEqual({ provider: 'deepseek', model: 'deep-chat' })
    expect(compactionRouteOf(undefined)).toBeUndefined()
    expect(compactionRouteOf({})).toBeUndefined()
    expect(compactionRouteOf({ compactProvider: 'deepseek' })).toBeUndefined()
    expect(compactionRouteOf({ compactModel: 'deep-chat' })).toBeUndefined()
    expect(compactionRouteOf({ compactProvider: '', compactModel: '' })).toBeUndefined()
    expect(compactionRouteOf({ compactProvider: '   ', compactModel: 'm' })).toBeUndefined()
  })
})

describe('composeCompactionConfig', () => {
  it('merges the resolved route over the forwarded row config', () => {
    expect(composeCompactionConfig({ auto: false }, { provider: 'p', model: 'm' }))
      .toEqual({ auto: false, summarizationProvider: 'p', summarizationModel: 'm' })
    expect(composeCompactionConfig(
      { auto: false, summarizationProvider: 'old', summarizationModel: 'om', thresholdRatio: 0.5 },
      { provider: 'p', model: 'm' },
    )).toEqual({ auto: false, summarizationProvider: 'p', summarizationModel: 'm', thresholdRatio: 0.5 })
  })

  it('copies the forwarded config detached when no route is configured', () => {
    const forwarded = { auto: true, summarizationProvider: 'kept', summarizationModel: 'km' }
    const copy = composeCompactionConfig(forwarded, undefined)
    expect(copy).toEqual(forwarded)
    expect(copy).not.toBe(forwarded)
  })
})

describe('officialCompactionEntry', () => {
  const loaderOf = (...entries: unknown[]) => ({ entries: () => entries.values() }) as unknown as Loader

  it('matches by row id or package name and tolerates a missing loader', () => {
    const byId = { id: 'compaction-basic', options: { config: {} } }
    const byName = { id: 'custom-compaction', options: { name: '@deepseek-ai/dsh-compaction-basic', config: {} } }
    expect(officialCompactionEntry(loaderOf(byId))).toBe(byId)
    expect(officialCompactionEntry(loaderOf(byName))).toBe(byName)
    expect(officialCompactionEntry(loaderOf({ id: 'web', options: { name: '@deepseek-ai/dsh-web' } }))).toBeUndefined()
    expect(officialCompactionEntry(loaderOf())).toBeUndefined()
    expect(officialCompactionEntry(undefined)).toBeUndefined()
  })
})

describe('forwardedConfig', () => {
  const entryOf = (config: unknown) => ({ id: 'compaction-basic', options: { config } }) as unknown as Entry

  it('passes object configs through and normalizes everything else to an empty object', () => {
    expect(forwardedConfig(entryOf({ auto: false, thresholdRatio: 0.5 }))).toEqual({ auto: false, thresholdRatio: 0.5 })
    expect(forwardedConfig(entryOf(undefined))).toEqual({})
    expect(forwardedConfig(entryOf('not-an-object'))).toEqual({})
    expect(forwardedConfig(entryOf([1, 2]))).toEqual({})
    expect(forwardedConfig({ id: 'x' } as unknown as Entry)).toEqual({})
  })
})

describe('apply', () => {
  it('mounts the official engine with the configured summarization route', async () => {
    const { ctx } = bench({ settings: { compactProvider: 'deepseek', compactModel: 'deep-chat' } })
    await apply(ctx)
    expect(mounts).toEqual([{ auto: false, summarizationProvider: 'deepseek', summarizationModel: 'deep-chat' }])
    expect(ctx.get('compaction', false)).toBeTruthy()
  })

  it('forwards the official row config alongside the route', async () => {
    const { ctx } = bench({
      settings: { compactProvider: 'deepseek', compactModel: 'deep-chat' },
      entries: [officialRow({ auto: false, thresholdRatio: 0.5 })],
    })
    await apply(ctx)
    expect(mounts).toEqual([{ auto: false, thresholdRatio: 0.5, summarizationProvider: 'deepseek', summarizationModel: 'deep-chat' }])
  })

  it('keeps the official inherit default when no route is configured', async () => {
    const { ctx } = bench()
    await apply(ctx)
    expect(mounts).toEqual([{ auto: false }])
    expect(ctx.get('compaction', false)).toBeTruthy()
  })

  it('ignores a half-configured route', async () => {
    const { ctx } = bench({ settings: { compactProvider: 'deepseek' } })
    await apply(ctx)
    expect(mounts).toEqual([{ auto: false }])
  })

  it('mounts the official defaults when host settings are unavailable', async () => {
    const { ctx } = bench({ host: false })
    await apply(ctx)
    expect(mounts).toEqual([{ auto: false }])
  })

  it('leaves the engine unmounted without an official compaction row', async () => {
    const { ctx } = bench({ entries: [{ id: 'web', options: { name: '@deepseek-ai/dsh-web', config: {} } }] })
    await apply(ctx)
    expect(mounts).toHaveLength(0)
    expect(ctx.get('compaction', false)).toBeUndefined()
    await ctx.emit('model-switch/settings-update')
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(mounts).toHaveLength(0)
    expect(ctx.get('compaction', false)).toBeUndefined()
  })

  it('remounts the engine when the configured route changes', async () => {
    const { ctx, settings } = bench({ settings: { compactProvider: 'p1', compactModel: 'm1' } })
    await apply(ctx)
    expect(mounts).toHaveLength(1)
    settings.compactProvider = 'p2'
    settings.compactModel = 'm2'
    // The second mount lands inside the cooldown, so the deferred pass that
    // applies it runs after the window elapses — exactly what the production
    // row does under an external writer that replays the patch context.
    await ctx.emit('model-switch/settings-update')
    await vi.waitFor(() => {
      expect(mounts).toHaveLength(2)
    })
    expect(mounts.at(1)).toEqual({ auto: false, summarizationProvider: 'p2', summarizationModel: 'm2' })
    expect(ctx.get('compaction', false)).toBeTruthy()
  })

  it('keeps the engine mounted when settings did not change', async () => {
    const { ctx } = bench({ settings: { compactProvider: 'p', compactModel: 'm' } })
    await apply(ctx)
    expect(mounts).toHaveLength(1)
    await ctx.emit('model-switch/settings-update')
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(mounts).toHaveLength(1)
    expect(ctx.get('compaction', false)).toBeTruthy()
  })

  it('leaves the engine unmounted when the configured route is rejected, then retries', async () => {
    const { ctx, settings } = bench({ settings: { compactProvider: 'poison', compactModel: 'bad' } })
    await apply(ctx)
    // Exactly one attempt: an invalid route is reported instead of being
    // silently downgraded to a config the profile never configured.
    expect(mounts).toEqual([{ auto: false, summarizationProvider: 'poison', summarizationModel: 'bad' }])
    expect(ctx.get('compaction', false)).toBeUndefined()
    settings.compactProvider = 'good'
    settings.compactModel = 'ok'
    await ctx.emit('model-switch/settings-update')
    await vi.waitFor(() => {
      expect(mounts).toHaveLength(2)
    })
    expect(mounts.at(1)).toEqual({ auto: false, summarizationProvider: 'good', summarizationModel: 'ok' })
    expect(ctx.get('compaction', false)).toBeTruthy()
  })

  it('collapses a burst of settings updates into one reconcile pass', async () => {
    const { ctx, settings } = bench({ settings: { compactProvider: 'p1', compactModel: 'm1' } })
    await apply(ctx)
    expect(mounts).toHaveLength(1)
    settings.compactProvider = 'p2'
    settings.compactModel = 'm2'
    ctx.emit('model-switch/settings-update')
    ctx.emit('model-switch/settings-update')
    ctx.emit('model-switch/settings-update')
    await vi.waitFor(() => {
      expect(mounts).toHaveLength(2)
    })
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(mounts).toHaveLength(2)
    expect(mounts.at(1)).toEqual({ auto: false, summarizationProvider: 'p2', summarizationModel: 'm2' })
    expect(ctx.get('compaction', false)).toBeTruthy()
  })

  it('unloads a mount that never activated and keeps the row retryable', async () => {
    const { ctx } = bench({ entries: [officialRow({ auto: 'unactivated' })] })
    await apply(ctx)
    expect(mounts).toHaveLength(1)
    expect(ctx.get('compaction', false)).toBeUndefined()
    await ctx.emit('model-switch/settings-update')
    await vi.waitFor(() => {
      expect(mounts.length).toBeGreaterThanOrEqual(2)
    })
  })

  it('mounts the engine under compactionScope so the child fiber sees the per-session llm wrapper while parent ctx.llm stays untouched', async () => {
    const { ctx, settings } = bench({
      settings: {
        compactProvider: 'global-p',
        compactModel: 'global-m',
        providerGroups: {
          codex: { compactProvider: 'group-p', compactModel: 'group-m' },
        },
      },
    })
    async function* chunks(): AsyncGenerator<StreamChunk> {}
    const stream = vi.fn((_opts: GenerateOptions) => chunks())
    const resolveModelInfo = vi.fn(async (provider: string, model: string) => ({ provider, id: model }))
    const realLlm = { stream, resolveModelInfo }
    ctx.provide('llm', realLlm as never)

    const sessionState = { provider: 'codex' }
    const session = {
      id: 'session-1',
      requestContext: () => ({ provider: sessionState.provider, model: 'gpt-5' }),
      requestHeader: () => undefined,
    }
    ctx.provide('sessions', { get: (id: string) => id === 'session-1' ? session : undefined } as never)

    await apply(ctx)
    expect(ctx.llm).toBe(realLlm)
    const engineLlm = seenContexts[0]?.llm as unknown as typeof realLlm
    expect(engineLlm).toBeDefined()
    expect(engineLlm).not.toBe(realLlm)

    // `resolveModelInfo` passes through to the real service untouched.
    await expect(engineLlm.resolveModelInfo('codex', 'gpt-5')).resolves.toEqual({ provider: 'codex', id: 'gpt-5' })
    expect(resolveModelInfo).toHaveBeenCalledWith('codex', 'gpt-5')

    // A compaction summarization call mutates options in place so `summarizeWithLlm`
    // records the exact provider/model that wrote the summary in `compaction/summary`.
    const options = {
      provider: 'global-p',
      model: 'global-m',
      sessionId: 'session-1',
      purpose: 'compaction',
      messages: [],
    } as unknown as GenerateOptions
    void engineLlm.stream(options)
    expect(options.provider).toBe('group-p')
    expect(options.model).toBe('group-m')
    expect(stream).toHaveBeenLastCalledWith(expect.objectContaining({ provider: 'group-p', model: 'group-m' }))

    // Mid-session provider switch: switching the session to an ungrouped provider
    // immediately falls back to the deployment-wide pair without remounting the engine.
    sessionState.provider = 'deepseek'
    const secondOptions = {
      provider: 'codex',
      model: 'gpt-5',
      sessionId: 'session-1',
      purpose: 'compaction',
      messages: [],
    } as unknown as GenerateOptions
    void engineLlm.stream(secondOptions)
    expect(secondOptions.provider).toBe('global-p')
    expect(secondOptions.model).toBe('global-m')
    expect(mounts).toHaveLength(1)

    // Updating providerGroups in settings takes effect on the next call with zero remounts.
    settings.providerGroups = {
      deepseek: { compactProvider: 'ds-compact-p', compactModel: 'ds-compact-m' },
    }
    const thirdOptions = {
      provider: 'deepseek',
      model: 'deep-chat',
      sessionId: 'session-1',
      purpose: 'compaction',
      messages: [],
    } as unknown as GenerateOptions
    void engineLlm.stream(thirdOptions)
    expect(thirdOptions.provider).toBe('ds-compact-p')
    expect(thirdOptions.model).toBe('ds-compact-m')
    expect(mounts).toHaveLength(1)
  })
})

describe('compactionLlm & resolveSessionCompactionRoute', () => {
  async function* chunks(): AsyncGenerator<StreamChunk> {}

  it('passes non-compaction or sessionless calls through untouched', () => {
    const stream = vi.fn((_opts: GenerateOptions) => chunks())
    const resolve = vi.fn(() => ({ provider: 'group-p', model: 'group-m' }))
    const wrapped = compactionLlm({ stream } as CompactionLlm, resolve)

    const chatOpts = { provider: 'orig-p', model: 'orig-m', sessionId: 's1', messages: [] } as unknown as GenerateOptions
    void wrapped.stream(chatOpts)
    expect(resolve).not.toHaveBeenCalled()
    expect(chatOpts.provider).toBe('orig-p')

    const noSessionOpts = { provider: 'orig-p', model: 'orig-m', purpose: 'compaction', messages: [] } as unknown as GenerateOptions
    void wrapped.stream(noSessionOpts)
    expect(resolve).not.toHaveBeenCalled()
    expect(noSessionOpts.provider).toBe('orig-p')
  })

  it('copies frozen options instead of throwing and recovers when the resolver throws', () => {
    const stream = vi.fn((_opts: GenerateOptions) => chunks())
    const onError = vi.fn()
    let shouldThrow = false
    const wrapped = compactionLlm(
      { stream } as CompactionLlm,
      () => {
        if (shouldThrow) throw new Error('boom')
        return { provider: 'group-p', model: 'group-m' }
      },
      onError,
    )

    const frozen = Object.freeze({
      provider: 'orig-p',
      model: 'orig-m',
      sessionId: 's1',
      purpose: 'compaction',
      messages: [],
    }) as unknown as GenerateOptions
    void wrapped.stream(frozen)
    expect(stream).toHaveBeenLastCalledWith(expect.objectContaining({ provider: 'group-p', model: 'group-m' }))
    expect(frozen.provider).toBe('orig-p')

    shouldThrow = true
    const mutable = {
      provider: 'orig-p',
      model: 'orig-m',
      sessionId: 's1',
      purpose: 'compaction',
      messages: [],
    } as unknown as GenerateOptions
    void wrapped.stream(mutable)
    expect(onError).toHaveBeenCalledOnce()
    expect(mutable.provider).toBe('orig-p')
    expect(stream).toHaveBeenLastCalledWith(mutable)
  })

  it('prefers the pending modelSelection projection when resolving a session compaction route', () => {
    const { ctx } = bench({
      settings: {
        providerGroups: {
          codex: { compactProvider: 'codex-c', compactModel: 'gpt-c' },
          grok: { compactProvider: 'grok-c', compactModel: 'grok-m' },
        },
      },
    })
    const projection = {
      lastUsed: { provider: 'codex', model: 'gpt-5' },
      pending: { provider: 'grok', model: 'grok-4' } as { provider: string; model: string } | null,
    }
    const session = {
      id: 's1',
      requestContext: () => ({ provider: 'codex', model: 'gpt-5' }),
      requestHeader: () => undefined,
    }
    ctx.provide('sessions', { get: (id: string) => id === 's1' ? session : undefined } as never)
    ctx.provide('sessionProjections', { stateOf: () => projection } as never)

    expect(resolveSessionCompactionRoute(ctx, 's1')).toEqual({ provider: 'grok-c', model: 'grok-m' })
    projection.pending = null
    expect(resolveSessionCompactionRoute(ctx, 's1')).toEqual({ provider: 'codex-c', model: 'gpt-c' })
    expect(resolveSessionCompactionRoute(ctx, '')).toBeUndefined()
    expect(resolveSessionCompactionRoute(ctx, undefined)).toBeUndefined()
    expect(compactionScope(ctx)).toBe(ctx)
  })
})

describe('compactionScope window narrowing policy', () => {
  /** Let older asynchronous fixtures settle (the new first lookup also prices capacity). */
  async function warm() {
    await new Promise(resolve => setTimeout(resolve, 0))
  }

  /**
   * The engine fiber's own `ctx.llm` — the shadowed proxy, which is what the
   * real mount sees; the extending context still resolves the base service.
   */
  async function scopedLlm(entries: Record<string, { contextWindow: number; defaultMaxTokens?: number }>, config: Record<string, unknown>, settings: Record<string, unknown>, sessionHeader?: Record<string, unknown>) {
    const { ctx } = bench({ settings })
    if (sessionHeader !== undefined) {
      ctx.provide('sessions', { get: (id: string) => id === 'session-hdr' ? { requestHeader: () => ({ config: sessionHeader }) } : undefined } as never)
    }
    const real: CompactionLlm = {
      stream: (): AsyncIterable<StreamChunk> => { throw new Error('unused') },
      resolveModelInfo: async (provider: string, model: string) => {
        const shape = entries[`${provider}/${model}`]
        if (shape === undefined) throw new Error('unknown route')
        return { provider, id: model, name: model, context: { contextWindow: shape.contextWindow }, ...(shape.defaultMaxTokens === undefined ? {} : { defaultMaxTokens: shape.defaultMaxTokens }) }
      },
    }
    ctx.provide('llm', real as never)
    let engineCtx: Context | undefined
    class CaptureEngine extends Service {
      constructor(c: Context) {
        super(c, 'compaction-narrow-capture')
        engineCtx = c
      }
    }
    await compactionScope(ctx, config).plugin(CaptureEngine as never)
    return engineCtx!.llm as unknown as CompactionLlm
  }

  // Lab regression (0.6.3): main 500k reserving 128k of output + a pinned group
  // whose compaction model is 128k. The old guard reserved the COMPACT model's
  // 16k instead, narrowed to 128k, and resolveCompactSpec then left zero message
  // budget: TargetPressureConfigError on every step, auto-compaction dead.
  it('refuses a narrowing the engine cannot price at the main reservation', async () => {
    const llm = await scopedLlm({
      'reg/reg-main': { contextWindow: 500_000, defaultMaxTokens: 128_000 },
      'reg-c/reg-small': { contextWindow: 128_000, defaultMaxTokens: 16_000 },
    }, {}, {
      providerGroups: { reg: { compactProvider: 'reg-c', compactModel: 'reg-small' } },
    })
    const first = await llm.resolveModelInfo('reg', 'reg-main', new AbortController().signal)
    expect(first.context?.contextWindow).toBe(500_000) // kept immediately: the native reservation cannot fit
    await warm()
    const second = await llm.resolveModelInfo('reg', 'reg-main', new AbortController().signal)
    expect(second.context?.contextWindow).toBe(500_000) // kept no-message-budget, not 128k
    // Every other disclosure field survives the untouched pass-through.
    expect(second.defaultMaxTokens).toBe(128_000)
  })

  it('narrows when the row config leaves the engine all budgets positive', async () => {
    const llm = await scopedLlm({
      'ok/ok-main': { contextWindow: 500_000, defaultMaxTokens: 32_000 },
      'ok-c/ok-small': { contextWindow: 128_000, defaultMaxTokens: 16_000 },
    }, { headroomTokens: 0 }, {
      providerGroups: { ok: { compactProvider: 'ok-c', compactModel: 'ok-small' } },
    })
    expect((await llm.resolveModelInfo('ok', 'ok-main')).context?.contextWindow).toBe(128_000)
    await warm()
    const second = await llm.resolveModelInfo('ok', 'ok-main')
    // 128 000 candidate - 32 000 main reservation = 96 000 message budget;
    // threshold min(102 400, 96 000) = 96 000; retain 15 360 < 96 000.
    expect(second.context?.contextWindow).toBe(128_000)
    // The narrowing is detached: the real service object keeps its capacity.
    expect(second.defaultMaxTokens).toBe(32_000)
  })

  it('prices live 16K capacity on the first lookup in adaptive mode and refreshes after metadata changes', async () => {
    const entries = {
      'tiny/main': { contextWindow: 500_000, defaultMaxTokens: 4096 },
      'tiny-c/compact': { contextWindow: 16_384, defaultMaxTokens: 4096 },
    }
    const settings = {
      compactionAutoHeadroom: true,
      providerGroups: { tiny: { compactProvider: 'tiny-c', compactModel: 'compact' } },
    }
    const llm = await scopedLlm(entries, {}, settings)
    expect((await llm.resolveModelInfo('tiny', 'main')).context?.contextWindow).toBe(16_384)
    entries['tiny-c/compact'].contextWindow = 32_768
    expect((await llm.resolveModelInfo('tiny', 'main')).context?.contextWindow).toBe(32_768)
    const explicit = await scopedLlm(entries, { modelPolicies: [{ provider: 'tiny', model: 'main', headroomTokens: 65_536 }] }, settings)
    expect((await explicit.resolveModelInfo('tiny', 'main')).context?.contextWindow).toBe(500_000)
  })
  it('prices the row modelPolicies override for the exact route only', async () => {
    const entries = {
      'mp/mp-main': { contextWindow: 500_000, defaultMaxTokens: 32_000 },
      'mp/mp-wide': { contextWindow: 200_000, defaultMaxTokens: 8_000 },
      'mp/mp-other': { contextWindow: 500_000, defaultMaxTokens: 32_000 },
    }
    const llm = await scopedLlm(entries, {
      headroomTokens: 400_000,
      modelPolicies: [{ provider: 'mp', model: 'mp-main', headroomTokens: 0 }],
    }, {
      providerGroups: { mp: { compactProvider: 'mp', compactModel: 'mp-wide' } },
    })
    // Warm the compact capacity (same provider/model as the main route here).
    await llm.resolveModelInfo('mp', 'mp-main')
    await warm()
    // Priced route matches the override: 200k candidate, 168k message budget,
    // headroom 0, threshold min(160 000, 168 000) = 160 000, retain 26 880.
    const narrowed = await llm.resolveModelInfo('mp', 'mp-main')
    expect(narrowed.context?.contextWindow).toBe(200_000)
    // Another model on the same provider keeps the row headroom (400k), which
    // kills the pressure budget: no advertised narrowing.
    const other = await llm.resolveModelInfo('mp', 'mp-other')
    expect(other.context?.contextWindow).toBe(500_000)
  })

  it('stays disabled when settings are unreachable and honors contextWindowSync false', async () => {
    const llmOff = await scopedLlm({
      'off/off-main': { contextWindow: 500_000, defaultMaxTokens: 32_000 },
      'off-c/off-small': { contextWindow: 128_000 },
    }, { headroomTokens: 0 }, {
      contextWindowSync: false,
      providerGroups: { off: { compactProvider: 'off-c', compactModel: 'off-small' } },
    })
    await llmOff.resolveModelInfo('off', 'off-main')
    await warm()
    const second = await llmOff.resolveModelInfo('off', 'off-main')
    expect(second.context?.contextWindow).toBe(500_000)
  })

  // The engine's reservation is `header.config.maxTokens ?? info.defaultMaxTokens`
  // for the request it prices, so an explicit per-request cap must be visible to
  // the guard exactly where the engine reads it: inside the bound compaction call.
  it('reserves the bound session header maxTokens like the engine does', async () => {
    const entries = {
      'hdr/hdr-main': { contextWindow: 500_000, defaultMaxTokens: 32_000 },
      'hdr-c/hdr-small': { contextWindow: 128_000 },
    }
    const config = { headroomTokens: 0 }
    const settings = { providerGroups: { hdr: { compactProvider: 'hdr-c', compactModel: 'hdr-small' } } }
    const llm = await scopedLlm(entries, config, settings, { provider: 'hdr', model: 'hdr-main', maxTokens: 400_000 })
    // Warm the compact capacity cache without a bound session.
    await llm.resolveModelInfo('hdr', 'hdr-main')
    await warm()
    // Unbound call: only the adapter default (32 000) is known, so it narrows.
    expect((await llm.resolveModelInfo('hdr', 'hdr-main')).context?.contextWindow).toBe(128_000)

    /** An engine stand-in whose pricing call runs inside the session binding. */
    class ProbeEngine {
      lm!: CompactionLlm
      async compactIfNeeded(_agent: unknown): Promise<null> {
        await this.lm.resolveModelInfo('hdr', 'hdr-main')
        return null
      }
    }
    const Bound = sessionBoundEngine(ProbeEngine as never) as unknown as typeof ProbeEngine
    const probe = new Bound()
    probe.lm = llm
    // Bound call: the session header's 400 000 output cap leaves no message
    // budget at 128 000, so the official window is kept.
    await probe.compactIfNeeded({ session: { id: 'session-hdr' } })
    expect((await llm.resolveModelInfo('hdr', 'hdr-main')).context?.contextWindow).toBe(128_000)
  })

  it('ignores a session header that names another route', async () => {
    const entries = {
      'hdr2/hdr2-main': { contextWindow: 500_000, defaultMaxTokens: 32_000 },
      'hdr2-c/hdr2-small': { contextWindow: 128_000 },
    }
    const llm = await scopedLlm(entries, { headroomTokens: 0 }, {
      providerGroups: { hdr2: { compactProvider: 'hdr2-c', compactModel: 'hdr2-small' } },
    }, { provider: 'hdr2', model: 'hdr2-other', maxTokens: 400_000 })
    await llm.resolveModelInfo('hdr2', 'hdr2-main')
    await warm()
    class ProbeEngine {
      lm!: CompactionLlm
      async compactIfNeeded(_agent: unknown): Promise<null> {
        await this.lm.resolveModelInfo('hdr2', 'hdr2-main')
        return null
      }
    }
    const Bound = sessionBoundEngine(ProbeEngine as never) as unknown as typeof ProbeEngine
    const probe = new Bound()
    probe.lm = llm
    await probe.compactIfNeeded({ session: { id: 'session-hdr' } })
    // Mismatch: the header belongs to another model, so the adapter default rules.
    expect((await llm.resolveModelInfo('hdr2', 'hdr2-main')).context?.contextWindow).toBe(128_000)
  })
})

/**
 * DSH 0.3 mounts the engine whose `[Service.init]` awaits a Session-projection
 * registration. Awaiting a Cordis fiber only settles when its lifecycle work
 * does, so that registration failing to resolve used to leave the row loading
 * forever with no error; the mount deadline bounds it.
 */
describe('awaitMount', () => {
  it('settles with a mount that activates', async () => {
    const fiber = { then: (resolve: (value: unknown) => void) => { resolve(undefined) } }
    await expect(awaitMount(fiber as never, 20)).resolves.toBeUndefined()
  })

  it('fails with a MountTimeoutError when the fiber never settles', async () => {
    const fiber = { then: () => new Promise(() => {}) }
    await expect(awaitMount(fiber as never, 10)).rejects.toBeInstanceOf(MountTimeoutError)
    await expect(awaitMount(fiber as never, 10)).rejects.toThrow('within 10 ms')
  })

  it('rethrows a startup error instead of masking it as a timeout', async () => {
    const fiber = {
      then: (_resolve: unknown, reject: (reason: unknown) => void) => { reject(new Error('config rejected')) },
    }
    await expect(awaitMount(fiber as never, 50)).rejects.toThrow('config rejected')
  })

  it('reports the deadline of the shipped mount', () => {
    expect(MOUNT_TIMEOUT_MS).toBe(30_000)
  })
})

describe('remount cooldown', () => {
  it('runs immediately before the first mount and after the cooldown elapsed', () => {
    expect(remountDelayOf(0, 1_000)).toBeUndefined()
    expect(remountDelayOf(1_000, 1_000 + MOUNT_COOLDOWN_MS)).toBeUndefined()
    expect(remountDelayOf(1_000, 1_000 + MOUNT_COOLDOWN_MS + 1)).toBeUndefined()
  })

  it('postpones a reconcile that arrives inside the window', () => {
    expect(remountDelayOf(1_000, 1_000 + MOUNT_COOLDOWN_MS - 1)).toBe(1)
    expect(remountDelayOf(1_000, 1_000 + 500)).toBe(MOUNT_COOLDOWN_MS - 500)
  })

  it('never waits on a negative or nonsensical clock', () => {
    expect(remountDelayOf(-5, 10)).toBeUndefined()
  })
})

describe('automatic compaction headroom', () => {
  const mkEngine = (enabled: boolean) => {
    const seen: Array<Record<string, unknown>> = []
    const events: Array<Record<string, unknown>> = []
    class Base {
      config: Record<string, unknown>
      ctx: { llm: unknown }
      constructor(config: Record<string, unknown>, ctx: { llm: unknown }) { this.config = config; this.ctx = ctx }
      async compactIfNeeded(agent: { session: { id: string } }): Promise<null> {
        const c = this.config as { headroomTokens: number; thresholdRatio: number; maxTokens: number }
        seen.push({ session: agent.session.id, headroom: c.headroomTokens, threshold: c.thresholdRatio, maxTokens: c.maxTokens })
        return null
      }
    }
    const llm = {
      async resolveModelInfo(provider: string, model: string) {
        return model === 'm200'
          ? { provider, id: model, name: model, context: { contextWindow: 200_000 }, defaultMaxTokens: 32_768 }
          : { provider, id: model, name: model, context: { contextWindow: 1_000_000 }, defaultMaxTokens: 65_536 }
      },
    }
    const Bound = sessionBoundEngine(Base as never, undefined, undefined, {
      autoHeadroom: () => enabled,
      onAutoHeadroom: event => { events.push(event as unknown as Record<string, unknown>) },
    }) as unknown as new (config: Record<string, unknown>, ctx: { llm: unknown }) => Base
    const engine = new Bound({ headroomTokens: 32_768, thresholdRatio: 0.8, maxTokens: 65_536, modelPolicies: [] }, { llm })
    return { engine, seen, events, llm }
  }
  const agent = (id: string, model: string) => ({ session: { id, requestHeader: () => ({ config: { provider: 'p', model } }) } })
  it('derives the headroom per call from the window and output reservation, leaving the summary budget alone', async () => {
    const { engine, seen, events } = mkEngine(true)
    await engine.compactIfNeeded(agent('s200', 'm200'))
    await engine.compactIfNeeded(agent('s1m', 'm1m'))
    expect(seen[0]).toEqual({ session: 's200', headroom: 7_232, threshold: 0.8, maxTokens: 65_536 })
    expect(seen[1]).toEqual({ session: 's1m', headroom: 65_536, threshold: 0.8, maxTokens: 65_536 })
    // The frozen base config is restored after the scoped call.
    expect((engine.config as { headroomTokens?: number }).headroomTokens).toBe(32_768)
    expect(events.filter(event => event['applied'] === true)).toHaveLength(2)
    expect(events[0]).toMatchObject({ provider: 'p', model: 'm200', windowTokens: 200_000, reservedCompletionTokens: 32_768, headroomTokens: 7_232, thresholdTokens: 160_000 })
  })
  it('leaves the manual config untouched when automatic mode is off', async () => {
    const { engine, seen, events } = mkEngine(false)
    await engine.compactIfNeeded(agent('s200', 'm200'))
    expect(seen[0]).toEqual({ session: 's200', headroom: 32_768, threshold: 0.8, maxTokens: 65_536 })
    expect(events).toHaveLength(0)
  })
})

describe('manual compactNow override', () => {
  it('routes the summary through the manual route and applies the configured maxTokens cap', async () => {
    const seen: Array<Record<string, unknown>> = []
    const real = {
      stream(options: Record<string, unknown>) { seen.push({ provider: options.provider, model: options.model, maxTokens: options.maxTokens, purpose: options.purpose }); return (async function* () {})() },
      async resolveModelInfo(provider: string, model: string) { return { provider, id: model, name: model } },
    }
    const llm = compactionLlm(real as never, () => undefined)
    class Base {
      config = {}
      ctx: { llm: unknown }
      constructor(_config: unknown, ctx: { llm: unknown }) { this.ctx = ctx }
      async compactIfNeeded(): Promise<null> { return null }
      async compactNow(agent: { session: { id: string } }) {
        for await (const _chunk of (this.ctx.llm as typeof real).stream({ purpose: 'compaction', sessionId: agent.session.id, provider: 'orig', model: 'orig-model', maxTokens: 65_536 })) { /* drain */ }
        return { compactionId: 'c1' }
      }
    }
    const events: Array<Record<string, unknown>> = []
    const before = { totalTokens: 1000, nodes: [{ seq: 1, heuristicTokens: 1000 }] }
    const after = { totalTokens: 400, nodes: [{ seq: 1, heuristicTokens: 100 }] }
    const Bound = sessionBoundEngine(Base as never, undefined, undefined, {
      manualRoute: () => ({ provider: 'magpie', model: 'group/free-1m' }),
      manualMaxTokens: 16_384,
      manualMeasure: (() => { let calls = 0; return () => (calls++ === 0 ? before : after) })(),
      onManualCompaction: event => { events.push(event as unknown as Record<string, unknown>) },
    }) as unknown as new (config: unknown, ctx: { llm: unknown }) => Base
    const engine = new Bound({}, { llm })
    await expect(engine.compactNow({ session: { id: 's-manual' } })).resolves.toEqual({ compactionId: 'c1' })
    expect(seen[0]).toEqual({ provider: 'magpie', model: 'group/free-1m', maxTokens: 16_384, purpose: 'compaction' })
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({ sessionId: 's-manual', route: { provider: 'magpie', model: 'group/free-1m' }, maxTokens: 16_384, before, after })
  })
})


describe('manual compactNow explicit session binding', () => {
  it('keeps the group route when maintenance runs the summary outside the AsyncLocalStorage context', async () => {
    const seen: Array<Record<string, unknown>> = []
    const real = {
      stream(options: Record<string, unknown>) {
        seen.push({ provider: options.provider, model: options.model, maxTokens: options.maxTokens, purpose: options.purpose, sessionId: options.sessionId })
        return (async function* () {})()
      },
      async resolveModelInfo(provider: string, model: string) { return { provider, id: model, name: model } },
    }
    // The fallback resolver deliberately returns nothing: only the explicit
    // manual binding can supply the route in this test.
    const llm = compactionLlm(real as never, () => undefined)
    class DetachedMaintenance {
      config = {}
      ctx: { llm: unknown }
      private release!: () => void
      private settled!: Promise<{ compactionId: string }>
      private job?: () => Promise<{ compactionId: string }>
      constructor(_config: unknown, ctx: { llm: unknown }) {
        this.ctx = ctx
        // Register the continuation in the constructor, before the manual
        // override exists. Resolving the gate later runs the job in this
        // captured context, exactly like a host queue that drops ALS.
        const gate = new Promise<void>(resolve => { this.release = resolve })
        this.settled = gate.then(() => this.job!())
      }
      async compactIfNeeded(): Promise<null> { return null }
      async compactNow(agent: { session: { id: string } }): Promise<{ compactionId: string }> {
        const sessionId = agent.session.id
        this.job = async () => {
          for await (const _chunk of (this.ctx.llm as CompactionLlm).stream({
            provider: 'orig', model: 'orig', purpose: 'compaction', sessionId, maxTokens: 65_536, messages: [],
          } as never)) { /* drain */ }
          return { compactionId: 'detached' }
        }
        this.release()
        return this.settled
      }
    }
    const Bound = sessionBoundEngine(DetachedMaintenance as never, undefined, undefined, {
      manualRoute: () => ({ provider: 'magpie', model: 'group/free-1m' }),
    }) as unknown as new (config: unknown, ctx: { llm: unknown }) => DetachedMaintenance
    const engine = new Bound({}, { llm })
    await expect(engine.compactNow({ session: { id: 's-lost' } })).resolves.toEqual({ compactionId: 'detached' })
    expect(seen[0]).toEqual({ provider: 'magpie', model: 'group/free-1m', maxTokens: 65_536, purpose: 'compaction', sessionId: 's-lost' })

    // The binding lives only for that call: a later auto compaction of the same
    // session and any call for another session keep the engine route.
    for await (const _chunk of (engine.ctx.llm as CompactionLlm).stream({
      provider: 'orig', model: 'orig', purpose: 'compaction', sessionId: 's-lost', maxTokens: 65_536, messages: [],
    } as never)) { /* drain */ }
    for await (const _chunk of (engine.ctx.llm as CompactionLlm).stream({
      provider: 'orig', model: 'orig', purpose: 'compaction', sessionId: 's-other', maxTokens: 65_536, messages: [],
    } as never)) { /* drain */ }
    expect(seen.slice(1).map(call => [call.provider, call.model])).toEqual([['orig', 'orig'], ['orig', 'orig']])
  })

  it('removes the explicit binding when the engine rejects the manual call', async () => {
    const seen: Array<Record<string, unknown>> = []
    const real = {
      stream(options: Record<string, unknown>) {
        seen.push({ provider: options.provider, model: options.model })
        return (async function* () {})()
      },
      async resolveModelInfo(provider: string, model: string) { return { provider, id: model, name: model } },
    }
    const llm = compactionLlm(real as never, () => undefined)
    class Rejecting {
      config = {}
      ctx: { llm: unknown }
      constructor(_config: unknown, ctx: { llm: unknown }) { this.ctx = ctx }
      async compactIfNeeded(): Promise<null> { return null }
      async compactNow(): Promise<never> { throw new Error('agent already has active work') }
    }
    const Bound = sessionBoundEngine(Rejecting as never, undefined, undefined, {
      manualRoute: () => ({ provider: 'magpie', model: 'group/free-1m' }),
      manualMaxTokens: 16_384,
    }) as unknown as new (config: unknown, ctx: { llm: unknown }) => Rejecting
    const engine = new Bound({}, { llm })
    await expect(engine.compactNow()).rejects.toThrow('already has active work')
    for await (const _chunk of (engine.ctx.llm as CompactionLlm).stream({
      provider: 'orig', model: 'orig', purpose: 'compaction', sessionId: 's-rejected', maxTokens: 65_536, messages: [],
    } as never)) { /* drain */ }
    expect(seen[0]).toEqual({ provider: 'orig', model: 'orig' })
  })

  it('rewrites the official summarize hook when the engine context holds the raw llm, not the proxy', async () => {
    const seen: Array<Record<string, unknown>> = []
    const rawLlm = {
      stream(options: Record<string, unknown>) {
        seen.push({ provider: options.provider, model: options.model, maxTokens: options.maxTokens, purpose: options.purpose })
        return (async function* () {})()
      },
      async resolveModelInfo(provider: string, model: string) { return { provider, id: model, name: model } },
    }
    // The engine's ctx.llm is deliberately the raw adapter: in the failing preset
    // realm the module that built the wrapper had no proxy on this instance, so
    // neither ALS nor the session map could reach the stream. The hook itself
    // must carry the route through the official config object.
    class OfficialShape {
      config: Record<string, unknown>
      ctx: { llm: unknown }
      constructor(_config: unknown, ctx: { llm: unknown }) {
        this.ctx = ctx
        this.config = { summarizationProvider: 'conversation', summarizationModel: 'conversation-model', maxTokens: 65_536, modelPolicies: [], headroomTokens: 1_024, thresholdRatio: 0.8, retainRatio: 0.16 }
      }
      async compactIfNeeded(): Promise<null> { return null }
      protected async summarize(_input: unknown, agent: { session: { id: string } }): Promise<unknown> {
        for await (const _chunk of (this.ctx.llm as { stream(options: unknown): AsyncIterable<unknown> }).stream({
          provider: this.config.summarizationProvider, model: this.config.summarizationModel, maxTokens: this.config.maxTokens, purpose: 'compaction', sessionId: agent.session.id,
        })) { /* drain */ }
        return { provider: this.config.summarizationProvider, model: this.config.summarizationModel, maxTokens: this.config.maxTokens }
      }
      async compactNow(agent: { session: { id: string } }): Promise<unknown> {
        return { compactionId: 'hook', summary: await this.summarize({}, agent) }
      }
    }
    const Bound = sessionBoundEngine(OfficialShape as never, undefined, undefined, {
      manualRoute: () => ({ provider: 'ark', model: 'ark-code-latest' }),
      manualMaxTokens: 32_768,
    }) as unknown as new (config: unknown, ctx: { llm: unknown }) => OfficialShape
    const engine = new Bound({}, { llm: rawLlm })
    const before = engine.config
    const result = await engine.compactNow({ session: { id: 's-hook' } }) as { summary: { provider: string; model: string; maxTokens: number } }
    expect(seen).toEqual([{ provider: 'ark', model: 'ark-code-latest', maxTokens: 32_768, purpose: 'compaction' }])
    expect(result.summary).toEqual({ provider: 'ark', model: 'ark-code-latest', maxTokens: 32_768 })
    // The shared engine config is never edited: the override lived on a per-call scope.
    expect(engine.config).toBe(before)
    expect(engine.config).toMatchObject({ summarizationProvider: 'conversation', summarizationModel: 'conversation-model', maxTokens: 65_536 })
  })
})


describe('RC1 model-switch pressure and routed summary sizing', () => {
  const agent = { session: { id: 's', requestHeader: () => ({ config: { provider: 'main', model: 'long', maxTokens: 128_000 } }) } }
  const switched = { config: { provider: 'main', model: 'short', maxTokens: 2_048 } }
  const summarizeRoute = { provider: 'compact', model: 'real-summary' }
  const signal = new AbortController().signal

  it('prices the proposed header for direct pre-switch pressure, and forwards the call exactly once', async () => {
    const seen: Array<Record<string, unknown>> = []
    const lookups: string[] = []
    const fail = new Error('post-compaction failure')
    class Engine {
      config: Record<string, unknown> = { thresholdRatio: 0.8, headroomTokens: 65_536, maxTokens: 2_048, modelPolicies: [] }
      ctx = { llm: { async resolveModelInfo(provider: string, model: string) {
        lookups.push(`${provider}/${model}`)
        return { provider, id: model, name: model, context: { contextWindow: 16_384 }, defaultMaxTokens: 2_048 }
      } } }
      async compactIfNeeded(): Promise<null> { return null }
      async compactPressure(_agent: unknown, header: unknown, actualSignal: AbortSignal, requireBelow: boolean): Promise<never> {
        seen.push({ header, actualSignal, requireBelow, ...this.config })
        throw fail
      }
    }
    const Bound = sessionBoundEngine(Engine as never, undefined, undefined, {
      autoHeadroom: () => true, wholeWindowPressure: true, summaryRoute: () => summarizeRoute,
    }) as unknown as typeof Engine
    const engine = new Bound()
    const base = engine.config
    await expect(engine.compactPressure(agent, switched, signal, true)).rejects.toBe(fail)
    expect(lookups).toEqual(['main/short'])
    expect(seen).toHaveLength(1)
    expect(seen[0]).toMatchObject({
      header: switched, actualSignal: signal, requireBelow: true,
      headroomTokens: 3_276, maxTokens: 2_048,
      summarizationProvider: 'compact', summarizationModel: 'real-summary',
    })
    expect(engine.config).toBe(base)
  })

  it('resolves and fits the actual summary route before the automatic stream, without erasing model policies', async () => {
    const lookups: string[] = []
    const sent: Array<Record<string, unknown>> = []
    class Engine {
      config: Record<string, unknown> = {
        summarizationProvider: 'main', summarizationModel: 'long', maxTokens: 65_536, minSummaryTokens: 16_384,
        modelPolicies: [{ provider: 'main', model: 'long', maxTokens: 16_384, thresholdRatio: 0.75 }],
      }
      ctx = { llm: {
        async resolveModelInfo(provider: string, model: string) {
          lookups.push(`${provider}/${model}`)
          return { provider, id: model, name: model, context: { contextWindow: provider === 'compact' ? 200_000 : 1_000_000 } }
        },
        stream(options: Record<string, unknown>) { sent.push(options); return (async function* () {})() },
      } }
      async compactIfNeeded(agent: any): Promise<unknown> { return this.summarize({}, agent) }
      protected async summarize(_input: unknown, _agent: unknown): Promise<unknown> {
        const policy = (this.config.modelPolicies as Record<string, unknown>[])[0] ?? {}
        const resolved = { ...this.config, ...policy }
        const info = await this.ctx.llm.resolveModelInfo(String(resolved.summarizationProvider), String(resolved.summarizationModel))
        // A narrow summary model requires omission before sending; the selected
        // route needs to be known here, not only in stream().
        const inputTokens = info.context.contextWindow === 200_000 ? 170_000 : 500_000
        const requested = Number(resolved.maxTokens)
        const fitted = Math.min(requested, Math.floor((info.context.contextWindow - inputTokens) * 0.75))
        for await (const _ of this.ctx.llm.stream({ provider: resolved.summarizationProvider, model: resolved.summarizationModel, maxTokens: fitted, inputTokens, thresholdRatio: resolved.thresholdRatio })) { /* drain */ }
        return fitted
      }
    }
    const Bound = sessionBoundEngine(Engine as never, undefined, undefined, { summaryRoute: () => summarizeRoute }) as unknown as typeof Engine
    const engine = new Bound()
    const original = engine.config
    await expect(engine.compactIfNeeded(agent)).resolves.toBe(16_384)
    expect(lookups).toEqual(['compact/real-summary'])
    expect(sent).toEqual([{ provider: 'compact', model: 'real-summary', maxTokens: 16_384, inputTokens: 170_000, thresholdRatio: 0.75 }])
    expect(engine.config).toBe(original)
  })
})
