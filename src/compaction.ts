import type { Context } from '@deepseek-ai/cordis'
import type { Entry, Loader } from '@deepseek-ai/cordis-plugin-loader'
import type { BasicCompactionConfig } from '@deepseek-ai/dsh-compaction-basic'
import type {} from '@deepseek-ai/dsh-compaction'
import type { GenerateOptions, StreamChunk } from '@deepseek-ai/dsh-llm'
import type { Session } from '@deepseek-ai/dsh-session'
import type { ModelSwitchSettings } from './host-settings.js'
import { resolveCapabilityRoute, sessionGroupOf, sessionProviderOf } from './session-route.js'
import { applyNarrowing, narrowContextWindow, type RouteCapacity } from './context-window-sync.js'

/** Official compaction row this module supersedes. */
const OFFICIAL_COMPACTION_ROW = 'compaction-basic'

/** Official compaction package this module mounts in its place. */
const OFFICIAL_COMPACTION_PACKAGE = '@deepseek-ai/dsh-compaction-basic'

/** Cordis plugin identity; matches the cordis.patch.yml insert row id. */
export const name = 'model-switch-compaction'

/** The loader is awaited at row activation; settings and the official row are still read structurally so stock compaction survives a disabled Model Switch row. */
export const inject = ['loader']

type EngineModule = typeof import('@deepseek-ai/dsh-compaction-basic')
type EngineClass = EngineModule['default']
/** The awaited form: awaiting the plugin wrapper collapses the PromiseLike intersection to plain Fiber. */
type MountedEngine = Awaited<ReturnType<Context['plugin']>>

/**
 * Both identifiers trimmed and non-empty; undefined means "official default".
 *
 * Each summarization call derives its route per session (the session's provider
 * group → the flat compaction card → the official row's `modelPolicies` /
 * conversation-target fallback) and mutates `options.provider`/`options.model`
 * in place before `ctx.llm.stream(options)` so the official `summarizeWithLlm`
 * returns and durably records the exact route that wrote the summary in
 * `compaction/summary`.
 */
export interface CompactionRoute {
  readonly provider: string
  readonly model: string
}

/** Public llm face the official compaction engine uses (`stream` + `resolveModelInfo`). */
export interface CompactionLlm {
  stream(options: GenerateOptions): AsyncIterable<StreamChunk>
  /** Exact route metadata; the engine prices its pressure budget from `context.contextWindow`. */
  resolveModelInfo(provider: string, model: string, signal?: AbortSignal): Promise<ResolvedModelShape>
}

/** The slice of `LlmResolvedModelInfo` this module reads or rewrites. */
export interface ResolvedModelShape {
  readonly provider: string
  readonly id: string
  readonly name: string
  readonly context?: { readonly contextWindow: number }
  readonly defaultMaxTokens?: number
  readonly [key: string]: unknown
}

/** Reconcile ledger for one compaction row lifetime. */
interface CompactionRowState {
  /** Serializes remounts so overlapping triggers never double-mount the service. */
  chain: Promise<void>
  /** Set while a reconcile is queued but not started, so a burst of settings updates collapses into one pass. */
  queued: boolean
  /** Signature of the composed config already attempted while an engine state exists. */
  signature: string | null
  /** Live engine fiber; undefined while the compaction service is unmounted. */
  engine: MountedEngine | undefined
  /** Set once after logging the absent-official-row skip. */
  missingRow: boolean
}

/**
 * Resolve the configurable summarization route from live settings.
 * @param settings - Model Switch settings carrying the optional compaction pair.
 * @returns Both identifiers trimmed and non-empty, or undefined (official default).
 */
export function compactionRouteOf(settings: {
  readonly compactProvider?: string
  readonly compactModel?: string
} | undefined): CompactionRoute | undefined {
  const provider = settings?.compactProvider?.trim()
  const model = settings?.compactModel?.trim()
  if (provider === undefined || provider === '' || model === undefined || model === '') return undefined
  return { provider, model }
}

/**
 * Merge the resolved route over the official row's own config.
 * @param forwarded - config the official compaction-basic row was configured with.
 * @param route - resolved summarization route; undefined keeps official behavior.
 * @returns A detached config safe to hand to a fresh engine construction.
 */
export function composeCompactionConfig(
  forwarded: BasicCompactionConfig,
  route: CompactionRoute | undefined,
): BasicCompactionConfig {
  if (!route) return { ...forwarded }
  return { ...forwarded, summarizationProvider: route.provider, summarizationModel: route.model }
}

/**
 * Locate the official compaction row in the loader tree.
 * Disabled entries stay in the tree, so a name-matched disable still matches.
 * @param loader - the host loader, when one is reachable.
 * @returns The official entry, or undefined when this profile has no such row.
 */
export function officialCompactionEntry(loader: Loader | undefined): Entry | undefined {
  if (!loader) return undefined
  for (const entry of loader.entries()) {
    if (entry.id === OFFICIAL_COMPACTION_ROW) return entry
    if (entry.options?.name === OFFICIAL_COMPACTION_PACKAGE) return entry
  }
  return undefined
}

/**
 * Copy the official row's stored config, ignoring non-object payloads.
 * @param entry - the official compaction entry.
 * @returns A plain object spread; missing or invalid configs become `{}`.
 */
export function forwardedConfig(entry: Entry): BasicCompactionConfig {
  const raw: unknown = entry.options?.config
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as BasicCompactionConfig
  return {}
}

/**
 * Read the live summarization route from the Model Switch host.
 *
 * The host is read structurally instead of injected so this row keeps mounting
 * the official engine (on official defaults) when the `model-switch` row is
 * disabled.
 * @param ctx - this row's context.
 * @returns The configured route, or undefined when unset or host-unavailable.
 */
function currentCompactionRoute(ctx: Context): CompactionRoute | undefined {
  let settings: ModelSwitchSettings | undefined
  try {
    settings = ctx.get('modelSwitch', false)?.currentSettings()
  } catch {
    settings = undefined
  }
  if (!settings) {
    ctx.logger.info('model-switch: host settings unavailable; compaction uses the official summarization default')
    return undefined
  }
  return compactionRouteOf(settings)
}

/**
 * Resolve the compaction summarization route for one session id.
 *
 * Looks up the session from `ctx.sessions` when available, derives its current
 * provider (`pending` selection preferred over `lastUsed`, then logged routes),
 * and resolves the provider group's compaction pair before falling back to the
 * deployment-wide compaction pair.
 * @param ctx - this row's context.
 * @param sessionId - the session id carried on `GenerateOptions.sessionId`.
 * @returns The derived compaction route, or undefined for the engine's own route.
 */
export function resolveSessionCompactionRoute(ctx: Context, sessionId: string | undefined): CompactionRoute | undefined {
  if (typeof sessionId !== 'string' || sessionId.trim() === '') return undefined
  let settings: ModelSwitchSettings | undefined
  try {
    settings = ctx.get('modelSwitch', false)?.currentSettings()
  } catch {
    settings = undefined
  }
  if (!settings) return undefined
  let session: Session | undefined
  try {
    const sessions = ctx.get('sessions', false) as { get?(id: string): Session | undefined } | undefined
    session = sessions?.get?.(sessionId)
  } catch {
    session = undefined
  }
  const provider = sessionProviderOf(ctx, session)
  // The session id carries the per-session group pin: without it the resolver only
  // ever sees the provider default, so a manual switch would silently not apply.
  return resolveCapabilityRoute(settings, provider, 'compaction', sessionId)
}

/**
 * Wrap the real llm service so `purpose === 'compaction'` calls resolve their
 * summarization route per session while keeping `compaction/summary` truthful.
 *
 * `summarizeWithLlm` builds a mutable `options` literal with `purpose: 'compaction'`
 * and `sessionId: agent.session.id`, calls `ctx.llm.stream(options)`, and then
 * returns `{ provider: options.provider, model: options.model }` to `commitCompactionBody`.
 * Mutating `options.provider` and `options.model` in place before delegating to
 * `target.stream(options)` ensures the durable `compaction/summary` event
 * records the exact provider/model that wrote the summary. All other members
 * (such as `resolveModelInfo`) pass through bound to `real`.
 * @param real - the host's `ctx.llm`.
 * @param resolve - per-session route resolver; undefined keeps `options` untouched.
 * @param onError - optional error sink when the resolver throws.
 * @returns A transparent Proxy over `real`.
 */
/** Optional capability same-window narrowing; absent keeps the official window. */
export interface WindowNarrowing {
  /** Whether the user enabled the feature at all. */
  readonly enabled: boolean
  /** The group's compaction-model capacity for one provider, when resolvable. */
  readonly compactCapacity: (provider: string) => RouteCapacity | undefined
  /** Headroom the engine will subtract from the message budget. */
  readonly headroomTokens: number
}

export function compactionLlm<T extends CompactionLlm>(
  real: T,
  resolve: (sessionId: string) => CompactionRoute | undefined,
  onError?: (cause: unknown) => void,
  narrowing?: WindowNarrowing,
): T {
  return new Proxy(real, {
    get(target, property, _receiver) {
      if (property === 'stream') {
        return (options: GenerateOptions): AsyncIterable<StreamChunk> => {
          if (options.purpose === 'compaction' && typeof options.sessionId === 'string' && options.sessionId.trim() !== '') {
            let route: CompactionRoute | undefined
            try {
              route = resolve(options.sessionId)
            } catch (cause) {
              onError?.(cause)
              route = undefined
            }
            if (route !== undefined) {
              if (Object.isFrozen(options)) {
                return target.stream({ ...options, provider: route.provider, model: route.model })
              }
              options.provider = route.provider
              options.model = route.model
            }
          }
          return target.stream(options)
        }
      }
      if (property === 'resolveModelInfo' && narrowing !== undefined) {
        return async (provider: string, model: string, signal?: AbortSignal): Promise<ResolvedModelShape> => {
          const info = signal === undefined
            ? await real.resolveModelInfo(provider, model)
            : await real.resolveModelInfo(provider, model, signal)
          if (!narrowing.enabled) return info
          // The engine calls this for the *session's* route when it prices
          // pressure, so `info.context` is the main capacity; the candidate is
          // that provider's group compaction model.
          const result = narrowContextWindow(
            info.context === undefined
              ? undefined
              : {
                contextWindow: info.context.contextWindow,
                ...(typeof info.defaultMaxTokens === 'number' ? { reservedCompletionTokens: info.defaultMaxTokens } : {}),
              },
            narrowing.compactCapacity(provider),
            narrowing.headroomTokens,
          )
          // A kept decision is a normal outcome (missing capacity, equal windows),
          // not an error worth logging on every call.
          return applyNarrowing(info, result)
        }
      }
      const value = Reflect.get(target, property, target)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
}

/**
 * Build the child context the compaction engine mounts under.
 *
 * When `ctx.llm` is present, shadows it with {@link compactionLlm} on an
 * extended context so the child engine fiber resolves the per-session wrapper
 * while registering `ctx.compaction` on the shared context tree.
 * @param ctx - this row's context.
 * @returns A context shadowing `llm` when available, else `ctx`.
 */
export function compactionScope(ctx: Context): Context {
  let real: CompactionLlm | undefined
  try {
    real = ctx.get('llm', false) as CompactionLlm | undefined
  } catch {
    real = undefined
  }
  if (real === undefined) return ctx
  return ctx.extend({
    llm: compactionLlm(
      real,
      sessionId => resolveSessionCompactionRoute(ctx, sessionId),
      cause => {
        ctx.logger.error('model-switch: failed to resolve per-session compaction route; keeping the engine route')
        ctx.logger.error(cause)
      },
      windowNarrowingOf(ctx, real),
    ),
  })
}

/**
 * Build the window-narrowing capability from live settings.
 *
 * `compactCapacity` answers with the capacity of the model the *group* names
 * for compaction. It resolves through `ctx.llm` (the real one, not this proxy)
 * so the value is the adapter's own number rather than our narrowed one —
 * re-entering the proxy here would recurse.
 *
 * A provider whose group pins no compaction route has no capacity to compare
 * against, which is what keeps an unconfigured deployment byte-identical.
 * @param ctx - this row's context.
 * @param real - the host llm used for capacity lookups.
 * @returns the capability, disabled when settings are unreachable.
 */
function windowNarrowingOf(ctx: Context, real: CompactionLlm): WindowNarrowing {
  const settings = (): ModelSwitchSettings | undefined => {
    try {
      return ctx.get('modelSwitch', false)?.currentSettings()
    } catch {
      return undefined
    }
  }
  return {
    get enabled(): boolean {
      const live = settings()
      // Opt-out only: the shipped default narrows the window, and a deployment
      // that never configured a group compaction model sees no change at all.
      return live?.contextWindowSync !== false
    },
    compactCapacity(provider: string): RouteCapacity | undefined {
      const live = settings()
      if (live === undefined) return undefined
      // `resolveModelInfo` carries no session, so the narrowing borrows the id that the
      // same provider's most recent request recorded. Without it the pin is invisible
      // here and the window would only ever follow the provider's default group.
      // Window narrowing resolves per provider only. `resolveModelInfo` carries no
      // session and ordinary chat requests do not set `options.sessionId`, so a
      // per-session group pin cannot reach this seam (measured: the borrowed id was
      // always absent). The narrowed window therefore follows the provider's default group.
      const group = sessionGroupOf(live, provider)
      const model = group?.compactModel
      const owner = group?.compactProvider
      if (typeof owner !== 'string' || owner === '' || typeof model !== 'string' || model === '') return undefined
      const cached = capacityCache.get(`${owner}/${model}`)
      if (cached !== undefined) return cached
      void real.resolveModelInfo(owner, model).then(
        info => {
          if (info.context !== undefined) {
            capacityCache.set(`${owner}/${model}`, {
              contextWindow: info.context.contextWindow,
              ...(typeof info.defaultMaxTokens === 'number' ? { reservedCompletionTokens: info.defaultMaxTokens } : {}),
            })
          }
        },
        () => undefined,
      )
      return undefined
    },
    get headroomTokens(): number {
      // compaction-basic's own default; the engine subtracts it from the message
      // budget before a pressure budget exists at all.
      return 65_536
    },
  }
}

/**
 * Last known compaction-model capacities, keyed by `provider/model`.
 *
 * `resolveModelInfo` is asynchronous while the engine's call sites are not
 * awaiting a cache, so the first consultation returns no capacity (no narrowing,
 * the official behaviour) and the fetched value serves the calls that follow.
 * Entries are refreshed on every miss, so a model switch converges within one
 * request without holding a stale number forever.
 */
const capacityCache = new Map<string, RouteCapacity>()

/**
 * Whether the compaction capability is actually served from this context.
 *
 * Awaiting a plugin fiber settles even when the plugin's injections were never
 * satisfied, so the mount is confirmed through the public service instead of by
 * the absence of an error: an unactivated engine must never be recorded as the
 * live engine, or the row would stop retrying while `/compact` had no service.
 * @param ctx - this row's context.
 * @returns true when `ctx.compaction` exposes the engine's public entry points.
 */
export function engineActive(ctx: Context): boolean {
  try {
    const service = ctx.get('compaction', false)
    return service !== undefined && typeof service.compactIfNeeded === 'function'
  } catch {
    return false
  }
}

/**
 * Load and mount the official basic compaction engine under `config`.
 * @param ctx - this row's context; the engine mounts unisolated so `/compact` sees it.
 * @param config - composed engine config.
 * @param label - which config attempt failed, for the error message.
 * @returns The mounted fiber, or undefined with an explicit error log.
 */
async function mountEngine(
  ctx: Context,
  config: BasicCompactionConfig,
  label: string,
): Promise<MountedEngine | undefined> {
  let loaded: EngineModule
  try {
    loaded = await import('@deepseek-ai/dsh-compaction-basic')
  } catch (cause) {
    ctx.logger.error('model-switch: failed to load the official compaction engine package')
    ctx.logger.error(cause)
    return undefined
  }
  let fiber: MountedEngine | undefined
  try {
    fiber = compactionScope(ctx).plugin(loaded.default as EngineClass, config)
    await fiber
  } catch (cause) {
    if (fiber) {
      try {
        await fiber.dispose()
      } catch {
        // The failed fiber is already reported through the original cause.
      }
    }
    ctx.logger.error(`model-switch: failed to mount the compaction engine with ${label}`)
    ctx.logger.error(cause)
    return undefined
  }
  if (engineActive(ctx)) return fiber
  ctx.logger.error(`model-switch: the compaction engine mounted with ${label} but never activated; unloading it so the next settings change retries`)
  try {
    await fiber.dispose()
  } catch (cause) {
    ctx.logger.error('model-switch: failed to unload the unactivated compaction engine')
    ctx.logger.error(cause)
  }
  return undefined
}

/**
 * Dispose the live engine, keeping the ledger clean for the next mount.
 * @param ctx - this row's context.
 * @param state - the row's reconcile ledger.
 */
async function disposeEngine(ctx: Context, state: CompactionRowState): Promise<void> {
  const previous = state.engine
  state.engine = undefined
  if (!previous) return
  try {
    await previous.dispose()
  } catch (cause) {
    ctx.logger.error('model-switch: failed to dispose the previous compaction engine')
    ctx.logger.error(cause)
  }
}

/**
 * Reconcile one compaction mount: remount only when the composed config changed.
 *
 * A settings change that leaves the composed config identical — every session
 * naming, subagent, or provider-group save — returns after the signature check,
 * so the engine is never unloaded for settings it does not read. A mount that
 * fails to activate stays unmounted with an explicit error and the next settings
 * change retries with a fresh read.
 * @param ctx - this row's context.
 * @param state - the row's reconcile ledger.
 */
async function runReconcile(ctx: Context, state: CompactionRowState): Promise<void> {
  const entry = officialCompactionEntry(ctx.get('loader', false))
  if (!entry) {
    if (!state.missingRow) {
      state.missingRow = true
      ctx.logger.info('model-switch: no official compaction-basic row in this profile; the compaction engine stays unmounted')
    }
    return
  }
  state.missingRow = false
  const config = composeCompactionConfig(forwardedConfig(entry), currentCompactionRoute(ctx))
  const signature = JSON.stringify(config)
  if (state.signature === signature && state.engine) return
  await disposeEngine(ctx, state)
  state.signature = signature
  const fiber = await mountEngine(ctx, config, 'the configured summarization route')
  if (fiber) {
    state.engine = fiber
    return
  }
  ctx.logger.error('model-switch: compaction engine is unmounted; /compact and automatic compaction are unavailable until settings change')
}

/**
 * Queue one reconcile behind the row's serialized chain, absorbing failures.
 * @param ctx - this row's context.
 * @param state - the row's reconcile ledger.
 * @param coalesce - collapse a burst of triggers into the single pass that reads the settled settings.
 * @returns The chain tail; never rejects.
 */
function scheduleReconcile(ctx: Context, state: CompactionRowState, coalesce: boolean): Promise<void> {
  if (coalesce) {
    if (state.queued) return state.chain
    state.queued = true
  }
  state.chain = state.chain.then(async () => {
    state.queued = false
    await runReconcile(ctx, state)
  }).catch(cause => {
    state.queued = false
    ctx.logger.error('model-switch: compaction engine reconcile failed')
    ctx.logger.error(cause)
  })
  return state.chain
}

/**
 * Mount the Model Switch compaction engine for this profile.
 *
 * Installs a sibling row that replaces the official compaction-basic engine
 * with the same package under the configurable summarization route. Host
 * settings and the loader are read structurally so a disabled `model-switch`
 * row leaves official compaction untouched. Reconciles run on
 * `model-switch/settings-update` (emitted by the host at construction, on
 * volatile commits, and on ordinary saves) and read the settled settings, so one
 * save costs at most one remount; the listener is global so instances of this
 * row inside agent-preset realms still hear the host row's emission. The initial
 * reconcile is awaited so `/compact` resolves the service as soon as this row
 * completes.
 * @param ctx - this row's context.
 */
export async function apply(ctx: Context): Promise<void> {
  const state: CompactionRowState = { chain: Promise.resolve(), queued: false, signature: null, engine: undefined, missingRow: false }
  ctx.on('model-switch/settings-update', () => {
    void scheduleReconcile(ctx, state, true)
  }, { global: true })
  await scheduleReconcile(ctx, state, false)
}
