import { AsyncLocalStorage } from 'node:async_hooks'
import type { Context } from '@deepseek-ai/cordis'
import type { Entry, Loader } from '@deepseek-ai/cordis-plugin-loader'
import type { BasicCompactionConfig } from '@deepseek-ai/dsh-compaction-basic'
import type {} from '@deepseek-ai/dsh-compaction'
import type { GenerateOptions, StreamChunk } from '@deepseek-ai/dsh-llm'
import type { Session } from '@deepseek-ai/dsh-session'
import { compactionUsesWholeWindow } from './compatibility.js'
import { summarizeBounded, summaryInputBudget, type BoundedSummaryInput } from './bounded-summary.js'
import type { ModelSwitchSettings } from './host-settings.js'
import { resolveCapabilityRoute, sessionProviderOf, groupRoute, type RouteBearingSettings } from './session-route.js'
import { applyNarrowing, autoHeadroomPolicy, narrowContextWindow, resolveEnginePolicy, type EnginePressurePolicy, type PolicyBearingConfig, type RouteCapacity } from './context-window-sync.js'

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
 * How long one engine mount may stay pending before the row reports it.
 *
 * DSH 0.3's engine registers its Session projection from `[Service.init]`, so a
 * profile that cannot satisfy that registration leaves the fiber loading
 * forever (awaiting a Cordis fiber settles only when its lifecycle work does).
 * The deadline turns that silence into a logged failure the next settings
 * change retries, instead of a row that never activates and never explains why.
 */
export const MOUNT_TIMEOUT_MS = 30_000

/**
 * Minimum spacing between two real engine mounts on one row.
 *
 * The signature gate already prevents remounting for settings the engine does
 * not read; this spacing is the second layer, against a writer that replays the
 * loader patch context every minute (Magpie's `wrote dsh's route again` loop has
 * done 11k of those). Each replay asks the row to mount for the *same* config
 * again, and every dispose/activate cycle cancels the in-flight work of the
 * previous one. A reconcile that arrives inside the window is not dropped: one
 * deferred pass runs after the cooldown and still reads the settled settings,
 * so a genuine change is applied late rather than lost.
 */
export const MOUNT_COOLDOWN_MS = 5_000

/**
 * Remaining wait before the next real mount is allowed, or undefined to run now.
 * @param lastMountAt - when the row last finished a successful mount (0 = never).
 * @param now - current clock, same unit as `lastMountAt`.
* @param cooldownMs - spacing policy; defaults to {@link MOUNT_COOLDOWN_MS}.
 */
export function remountDelayOf(lastMountAt: number, now: number, cooldownMs: number = MOUNT_COOLDOWN_MS): number | undefined {
  if (lastMountAt <= 0) return undefined
  const elapsed = now - lastMountAt
  return elapsed >= cooldownMs ? undefined : cooldownMs - elapsed
}

/**
 * Mount telemetry for the whole process, not one row lifetime.
 *
 * A writer that replays the profile patch — Magpie's `wrote dsh's route again` loop
 * does it every minute — reloads this row, which builds a fresh ledger inside
 * `apply()`. A counter kept there would restart at 1 on every replay and could never
 * show the churn; the module instance survives a reload, so the count and the
 * spacing between mounts live here.
 */
export interface CompactionMountTelemetry {
  /** Real engine mounts since this process loaded the module. */
  mounts: number
  /** When the previous mount finished; 0 before the first one. */
  lastMountAt: number
}

/** The process-wide mount ledger, readable from a probe or a status line. */
export const compactionMountTelemetry: CompactionMountTelemetry = { mounts: 0, lastMountAt: 0 }

/**
 * Read-only production diagnostics for the manual and automatic routing seams.
 *
 * `manualCalls` advances only when the wrapped `compactNow` actually ran; an
 * unwrapped service leaves it at zero while still writing a summary row. The
 * mount counters say whether the live `ctx.compaction` service carried the
 * wrapper marker after the row awaited it.
 */
export const compactionDiagnostics = {
  mountsChecked: 0,
  mountsOwned: 0,
  mountsUnwrapped: 0,
  manualCalls: 0,
  lastManual: undefined as undefined | { sessionId: string | undefined; route: string; maxTokens: number | undefined; status: string },
}

/**
 * Record one successful mount.
 *
 * The gap to the previous mount is the churn signature this row cares about: a
 * replay-driven remount lands seconds after its predecessor, while a genuine
 * settings change is minutes apart.
 * @param telemetry - the ledger to update.
 * @param now - current clock, same unit as `lastMountAt`.
 * @returns A short label for the row's log line.
 */
export function recordMount(telemetry: CompactionMountTelemetry, now: number): string {
  const previous = telemetry.lastMountAt
  telemetry.mounts += 1
  telemetry.lastMountAt = now
  return previous === 0 ? `#${telemetry.mounts}` : `#${telemetry.mounts}, ${now - previous} ms after the previous one`
}
/** One engine mount that stayed pending past its deadline. */
export class MountTimeoutError extends Error {
  constructor(readonly timeoutMs: number) {
    super(`the compaction engine did not activate within ${timeoutMs} ms`)
    this.name = 'MountTimeoutError'
  }
}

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
  /** When the last successful mount finished; 0 before the first one. */
  lastMountAt: number
  /** Reconciles postponed by the mount cooldown, for the row's own log line. */
  deferredRemounts: number
  /** Keys last reported as dropped for this engine line, so one warning covers one document. */
  droppedKeys: string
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
 * Session id bound to the compaction call in flight.
 *
 * The engine prices its pressure budget from
 * `resolveModelInfo(target.provider, target.model, signal)`, and that signature
 * carries no session — so without this binding the effective window can only
 * follow the provider's DEFAULT group, never the group a session pinned. The
 * engine's own `compactIfNeeded` is public and documented as dynamically
 * dispatched ("subclass overrides are honored at event time"), so
 * {@link sessionBoundEngine} binds `agent.session.id` around the super call and
 * the narrowing reads it back here.
 *
 * Module-level on purpose: every `model-switch-compaction` row in one process
 * (including the per-preset rows the Host bridges) shares it, and an
 * AsyncLocalStorage run is scoped to its own async context, so two sessions
 * compacting at once never see each other's id. A call that binds nothing
 * (no session exposed by the Host) reads undefined and keeps the default group,
 * which is the pre-binding behaviour.
 */
const compactionSession = new AsyncLocalStorage<string | undefined>()

/**
 * Summarization output cap for one shrink retry; undefined outside a retry.
 *
 * The official engine refuses a checkpoint that is not smaller than the span it
 * replaces (`summary is not smaller than the shadowed content`). A retry with a
 * capped summary is the only way to land a smaller checkpoint without changing
 * the engine, so this binding carries the cap from the wrapper that caught the
 * refusal down to the `ctx.llm` proxy that shapes the summarization request.
 */
const compactionRetryCap = new AsyncLocalStorage<number | undefined>()

/**
 * One retry budget shared by every `compactRegion` call inside a single
 * `compactIfNeeded` invocation.
 *
 * The official pressure loop can hit the shrink check more than once per call
 * (step pressure, then a switch or overflow trigger on the same tail span).
 * Without a budget the wrapper would spend one extra summarization request per
 * refusal; with it one call costs at most one retry, so a refusal can never
 * turn into a retry storm.
 */
const compactionRetryBudget = new AsyncLocalStorage<{ used: boolean }>()

/**
 * Per-call resolved engine config carrying an automatic headroom. Absent outside
 * `compactIfNeeded`, where the instance's frozen base config remains in charge.
 */
const autoHeadroomConfig = new AsyncLocalStorage<{ readonly owner: object; readonly config: unknown }>()
/** Summary input fitting must resolve the native summary model, never the narrowed main route. */
const nativeSummaryCapacity = new AsyncLocalStorage<boolean>()

/** One manual `/compact` call's explicit summary route and output cap. */
interface ManualCompactionOverride {
  readonly route?: CompactionRoute
  readonly maxTokens?: number
}
const manualCompactionOverride = new AsyncLocalStorage<ManualCompactionOverride>()

/**
 * Manual overrides also bound explicitly by session id.
 *
 * A manual `/compact` runs its summarization inside an official maintenance
 * callback; the AsyncLocalStorage store is the fast path, but if any layer of
 * that callback loses the async context the summary stream would silently keep
 * the engine's conversation route. The explicit stack survives that: it is
 * consulted only for `purpose === 'compaction'` calls carrying the same session
 * id, and only while that manual call is in flight. Different sessions never
 * share a stack; a nested/rejected call is removed by its own token.
 */
interface ManualBinding { readonly token: number; readonly value: ManualCompactionOverride }
const manualBindings = new Map<string, ManualBinding[]>()
let manualBindingToken = 0

function activeManualBinding(sessionId: string | undefined): ManualCompactionOverride | undefined {
  if (sessionId === undefined) return undefined
  const stack = manualBindings.get(sessionId)
  return stack === undefined || stack.length === 0 ? undefined : stack[stack.length - 1]?.value
}

/** Structural snapshot of the official token meter before / after a manual compaction. */
export interface ManualMeasureSnapshot {
  readonly totalTokens: number
  readonly nodes: readonly { readonly seq: number; readonly heuristicTokens: number }[]
}

/** Reported once a manual compaction call settles, for the honest before/after log. */
export interface ManualCompactionEvent {
  readonly sessionId: string | undefined
  readonly route?: CompactionRoute | undefined
  readonly maxTokens?: number | undefined
  readonly result: unknown
  readonly before?: ManualMeasureSnapshot | undefined
  readonly after?: ManualMeasureSnapshot | undefined
}

/** One automatic-headroom decision, for the structured diagnostic log. */
export interface AutoHeadroomEvent {
  readonly sessionId: string | undefined
  readonly provider?: string | undefined
  readonly model?: string | undefined
  readonly windowTokens?: number | undefined
  readonly reservedCompletionTokens?: number | undefined
  readonly thresholdRatio?: number | undefined
  readonly headroomTokens?: number | undefined
  readonly thresholdTokens?: number | undefined
  readonly applied: boolean
  readonly reason?: string
}

/** Structural view of the official resolved config the dynamic getter wraps. */
interface AutoEngineConfig {
  readonly headroomTokens?: unknown
  readonly thresholdRatio?: unknown
  readonly modelPolicies?: readonly { readonly provider?: unknown; readonly model?: unknown; readonly headroomTokens?: unknown; readonly thresholdRatio?: unknown }[]
  readonly [key: string]: unknown
}

/** The official refusal when a framed summary is not smaller than the span it replaces. */
const SHRINK_REFUSAL = /summary is not smaller than the shadowed content \((\d+) estimated framed tokens >= (\d+)\)/

/** Smallest replaced span a capped retry can still summarize; below it nothing helps. */
export const SHRINK_RETRY_MIN_SHADOWED = 512

/** Floor for a retry cap, so a retry never asks for a degenerate summary. */
export const SHRINK_RETRY_MIN_CAP = 256

/** Share of the replaced span one retry may spend on its summary. */
export const SHRINK_RETRY_RATIO = 0.5

/**
 * Heuristic tokens the official checkpoint framing costs.
 *
 * `frameSummary` wraps the model output in a preamble block that ends with
 * `<compacted-summary>` plus a closing-tag block, and the shrink check prices
 * the whole message with the token meter fixed density (4 characters per token,
 * 4 tokens of block overhead, 4 tokens of role framing). That framing is
 * charged against the replaced span before the summary itself, so a retry cap
 * that ignores it can ask for a summary the same check must reject again - and
 * a cap smaller than the framing guarantees a truncation instead of an answer.
 *
 * 85 (preamble + open tag) + 9 (close tag) + 4 (role framing) = 98.
 */
export const SHRINK_RETRY_FRAMING_TOKENS = 98

/** The two token counts the official refusal reports. */
export interface ShrinkRefusal {
  /** Estimated tokens of the framed summary the engine rejected. */
  readonly framed: number
  /** Estimated route tokens of the span the summary would have replaced. */
  readonly shadowed: number
}

/**
 * Read the official shrink refusal out of an engine error.
 * @param error - whatever `compactRegion` threw.
 * @returns both token counts, or undefined for any other failure.
 */
export function shrinkRefusalOf(error: unknown): ShrinkRefusal | undefined {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  const match = SHRINK_REFUSAL.exec(message)
  if (match === null) return undefined
  const framed = Number(match[1])
  const shadowed = Number(match[2])
  if (!Number.isSafeInteger(framed) || !Number.isSafeInteger(shadowed)) return undefined
  return { framed, shadowed }
}

/**
 * The summary output cap one retry may use for a refused span.
 * @param refusal - the parsed official refusal.
 * @returns the cap left after the checkpoint framing, or undefined when the span
 *   is too small to summarize usefully (then the official refusal is the whole story).
 */
export function shrinkRetryCapOf(refusal: ShrinkRefusal): number | undefined {
  if (refusal.shadowed < SHRINK_RETRY_MIN_SHADOWED) return undefined
  const budget = Math.floor(refusal.shadowed * SHRINK_RETRY_RATIO) - SHRINK_RETRY_FRAMING_TOKENS
  // Clamping up to the floor here would ask for a summary the shrink check must
  // reject again, so a span that small stays with the official refusal.
  return budget < SHRINK_RETRY_MIN_CAP ? undefined : budget
}

/** What one shrink retry reports to the row's logger. */
export interface ShrinkRetryEvent {
  /** Session the retry belongs to, when the engine was handed one. */
  readonly sessionId: string | undefined
  /** Estimated tokens of the rejected summary. */
  readonly framed: number
  /** Estimated tokens of the span it would have replaced. */
  readonly shadowed: number
  /** Summary output cap the retry runs under. */
  readonly cap: number
}

/** What one failed shrink retry reports to the row's logger. */
export interface ShrinkRetryFailure {
  /** Session the retry belonged to, when the engine was handed one. */
  readonly sessionId: string | undefined
  /** Estimated tokens of the summary the engine refused. */
  readonly framed: number
  /** Estimated tokens of the span it would have replaced. */
  readonly shadowed: number
  /** Summary output cap the failed retry ran under. */
  readonly cap: number
  /** Whatever the retry raised; logged only, never surfaced to the user. */
  readonly cause: unknown
}


/** The agent slice the session binding reads; everything else is the engine's. */
interface AgentLike {
  readonly session?: { readonly id?: unknown } | undefined
}

/**
 * The session id one engine call belongs to.
 * @param agent - the agent the engine was handed.
 * @returns the id, or undefined when the Host exposes no usable one.
 */
export function sessionIdOfAgent(agent: unknown): string | undefined {
  if (agent === null || typeof agent !== 'object') return undefined
  const session = (agent as AgentLike).session
  if (session === null || typeof session !== 'object') return undefined
  const id = session.id
  return typeof id === 'string' && id.trim() !== '' ? id : undefined
}

/**
 * The compaction pair one provider resolves to inside the bound session.
 *
 * This is the same group → flat default layering every capability route uses;
 * what the binding adds is the `sessionId` that makes a pinned group win.
 * @param settings - live Model Switch settings.
 * @param provider - the route the engine is pricing.
 * @returns the pair the group names, or undefined when it pins none.
 */
export function boundCompactionRoute(
  settings: RouteBearingSettings | undefined,
  provider: string,
): CompactionRoute | undefined {
  return groupRoute(settings, provider, 'compaction', compactionSession.getStore())
}

/**
 * Wrap the official engine class so every `compactIfNeeded` call carries its session.
 *
 * A Host that renames or drops that entry leaves the official class untouched:
 * the narrowing then falls back to the provider's default group instead of
 * failing, which is exactly the pre-binding behaviour.
 * @param base - the official engine class.
 * @param onShrinkRetry - optional diagnostic sink for one capped shrink retry.
 * @param onShrinkRetryFailure - optional sink for a retry that did not land.
 * @returns the wrapped class, or `base` when the entry is not overridable.
 */
/** Runtime options for the session-bound engine wrapper. */
export interface SessionBoundEngineOptions {
  /** Whether automatic headroom is enabled (read live on each call). */
  readonly autoHeadroom?: (() => boolean) | undefined
  /** Diagnostic sink for one auto-headroom decision. */
  readonly onAutoHeadroom?: ((event: AutoHeadroomEvent) => void) | undefined
  /** Live per-session summary route, resolved before official capacity fitting on every trigger. */
  readonly summaryRoute?: ((agent: unknown) => CompactionRoute | undefined) | undefined
  /** Whether this engine prices pressure against the entire context window (RC1+). */
  readonly wholeWindowPressure?: boolean | undefined
  /** Explicit summary route for one manual `/compact` call. */
  readonly manualRoute?: ((agent: unknown) => CompactionRoute | undefined) | undefined
  /** Explicit summary output cap for a manual compaction. */
  readonly manualMaxTokens?: number | undefined
  /** Official token-meter snapshot, read before and after the manual call. */
  readonly manualMeasure?: ((agent: unknown) => ManualMeasureSnapshot | undefined) | undefined
  /** Called after a manual compaction settles (success, null, or throw). */
  readonly onManualCompaction?: ((event: ManualCompactionEvent) => void) | undefined
}

/**
 * Wrap the official engine class so every `compactIfNeeded` call carries its session.
 *
 * A Host that renames or drops that entry leaves the official class untouched:
 * the narrowing then falls back to the provider's default group instead of
 * failing, which is exactly the pre-binding behaviour.
 * @param base - the official engine class.
 * @param onShrinkRetry - optional diagnostic sink for one capped shrink retry.
 * @param onShrinkRetryFailure - optional diagnostic sink for a retry that did not land.
 * @param options - optional automatic-headroom switch and diagnostic sink.
 * @returns the wrapped class, or `base` when the entry is not overridable.
 */
export function sessionBoundEngine(
  base: EngineClass,
  onShrinkRetry?: (event: ShrinkRetryEvent) => void,
  onShrinkRetryFailure?: (event: ShrinkRetryFailure) => void,
  options?: SessionBoundEngineOptions,
): EngineClass {
  const proto = base.prototype as unknown as Record<string, unknown>
  if (typeof proto['compactIfNeeded'] !== 'function') return base
  /** The official signature, so the override stays interchangeable. */
  type BoundCall = EngineClass['prototype']['compactIfNeeded']
  type BoundAgent = Parameters<BoundCall>[0]
  type BoundTrigger = Parameters<BoundCall>[1]
  type BoundResult = Awaited<ReturnType<BoundCall>>
  /** Instance fields the official base owns, read structurally. */
  interface Instance {
    readonly ctx?: { readonly llm?: CompactionLlm } | undefined
    readonly config: AutoEngineConfig
    __modelSwitchAuto?: { readonly base: AutoEngineConfig } | null | undefined
  }
  type PressureHeader = { readonly config?: { readonly provider?: unknown; readonly model?: unknown; maxTokens?: unknown } | undefined } | undefined
  const hasPressureHook = typeof proto['compactPressure'] === 'function'
  const sessionHeader = (agent: unknown): PressureHeader => (agent as { readonly session?: { requestHeader?(): PressureHeader } } | undefined)?.session?.requestHeader?.()
  const resolveSummary = (agent: unknown): CompactionRoute | undefined => {
    try { return options?.summaryRoute?.(agent) } catch { return undefined }
  }
  const scoped = <T>(agent: unknown, run: () => Promise<T>): Promise<T> => {
    const session = sessionIdOfAgent(agent)
    const bind = (): Promise<T> => session === undefined ? run() : compactionSession.run(session, run)
    return compactionRetryBudget.getStore() === undefined
      ? compactionRetryBudget.run({ used: false }, bind)
      : bind()
  }
  // A model switch calls compactPressure directly with a proposed header, bypassing
  // compactIfNeeded on RC5, alpha and RC1. Price THAT header, not the last request.
  async function withPressureConfig<T>(self: Instance, agent: unknown, header: PressureHeader, ordinary: () => Promise<T>): Promise<T> {
    const session = sessionIdOfAgent(agent)
    const config = header?.config
    const route = resolveSummary(agent)
    const adaptive = options?.autoHeadroom?.() === true
    if (!adaptive && route === undefined) return ordinary()
    let state = self.__modelSwitchAuto
    if (state === undefined) {
      const desc = Object.getOwnPropertyDescriptor(self as object, 'config')
      if (desc === undefined || desc.writable !== true || !('value' in desc)) {
        self.__modelSwitchAuto = null
        if (adaptive) options?.onAutoHeadroom?.({ sessionId: session, applied: false, reason: 'config-not-redefinable' })
        return ordinary()
      }
      const baseConfig = desc.value as AutoEngineConfig
      Object.defineProperty(self as object, 'config', {
        configurable: true,
        enumerable: desc.enumerable ?? true,
        get: () => {
          const active = autoHeadroomConfig.getStore()
          return (active?.owner === self ? active.config : baseConfig) as AutoEngineConfig
        },
      })
      state = { base: baseConfig }
      self.__modelSwitchAuto = state
    }
    if (state === null) return ordinary()
    // RC1 validates the pressure threshold against same-route summary capacity if
    // no summary provider is declared. Carry the actual group route into that
    // policy too, without losing any per-model overrides or stored settings.
    let adjusted: AutoEngineConfig = route === undefined ? state.base : summaryRouteConfig(state.base, route)
    let provider = ''
    let model = ''
    let windowTokens: number | undefined
    let reserved: number | undefined
    let ratio: number | undefined
    if (adaptive) {
      try {
        provider = typeof config?.provider === 'string' ? config.provider : ''
        model = typeof config?.model === 'string' ? config.model : ''
        if (provider === '' || model === '' || self.ctx?.llm === undefined) {
          options?.onAutoHeadroom?.({ sessionId: session, applied: false, reason: 'no-route' })
        } else {
          const info = await self.ctx.llm.resolveModelInfo(provider, model)
          windowTokens = info.context?.contextWindow
          reserved = typeof config?.maxTokens === 'number' && Number.isSafeInteger(config.maxTokens) && config.maxTokens >= 0 ? config.maxTokens : info.defaultMaxTokens
          if (windowTokens === undefined || reserved === undefined) {
            options?.onAutoHeadroom?.({ sessionId: session, provider, model, windowTokens, reservedCompletionTokens: reserved, applied: false, reason: 'missing-capacity' })
          } else {
            const policies = Array.isArray(state.base.modelPolicies) ? state.base.modelPolicies : []
            const override = policies.find(entry => entry.provider === provider && entry.model === model)
            if (typeof override?.headroomTokens === 'number') {
              options?.onAutoHeadroom?.({ sessionId: session, provider, model, windowTokens, reservedCompletionTokens: reserved, applied: false, reason: 'policy-override' })
            } else {
              ratio = typeof override?.thresholdRatio === 'number' ? override.thresholdRatio : typeof state.base.thresholdRatio === 'number' ? state.base.thresholdRatio : 0.8
              const thresholdRatio = ratio ?? 0.8
              const plan = autoHeadroomPolicy({ windowTokens, reservedCompletionTokens: reserved, thresholdRatio, ...(options?.wholeWindowPressure === true ? { wholeWindowPressure: true } : {}) })
              if (plan === undefined) {
                options?.onAutoHeadroom?.({ sessionId: session, provider, model, windowTokens, reservedCompletionTokens: reserved, thresholdRatio, applied: false, reason: 'invalid-input' })
              } else {
                adjusted = { ...adjusted, headroomTokens: plan.headroomTokens }
                options?.onAutoHeadroom?.({ sessionId: session, provider, model, windowTokens, reservedCompletionTokens: reserved, thresholdRatio, headroomTokens: plan.headroomTokens, thresholdTokens: plan.thresholdTokens, applied: true })
              }
            }
          }
        }
      } catch (cause) {
        options?.onAutoHeadroom?.({ sessionId: session, provider, model, windowTokens, reservedCompletionTokens: reserved, thresholdRatio: ratio, applied: false, reason: cause instanceof Error ? cause.message : String(cause) })
      }
    }
    // Only preparation is best-effort. Never rerun an official pressure action
    // after it threw: the first action may already have committed a checkpoint.
    return autoHeadroomConfig.run({ owner: self, config: adjusted }, ordinary)
  }
  /** Official BasicCompactionEngine.summarize hook. */
  const officialSummarize = Reflect.get(base.prototype as object, 'summarize') as
    ((this: unknown, input: unknown, agent: unknown, signal?: AbortSignal) => Promise<unknown>) | undefined
  class SessionBoundEngine extends base {
    /** Marks the one wrapper that carries live per-session compaction routes. */
    isModelSwitchCompactionEngine(): true { return true }
    /**
     * Route every summary at the official subclass hook, before its input
     * budget and omission retries are priced. The stream proxy alone redirects
     * too late: the real target's context can force a tiny adapter output cap.
     */
    protected override async summarize(input: any, agent: any, signal?: AbortSignal): Promise<any> {
      const session = sessionIdOfAgent(agent)
      const manual = manualCompactionOverride.getStore() ?? activeManualBinding(session)
      const route = manual?.route ?? resolveSummary(agent)
      const retryCap = compactionRetryCap.getStore()
      const actual = this as unknown as { config?: AutoEngineConfig }
      const baseConfig = actual.config
      if (typeof officialSummarize !== 'function' || baseConfig === undefined) return super.summarize(input, agent, signal)
      if (route === undefined && retryCap === undefined && manual?.maxTokens === undefined) {
        return nativeSummaryCapacity.run(true, () => super.summarize(input, agent, signal))
      }
      const effective = summaryRouteConfig(baseConfig, route, manual?.maxTokens, retryCap, manual !== undefined)
      const invoke = (batch: unknown, configuration: AutoEngineConfig): Promise<any> => {
        const scope = Object.create(actual) as Record<PropertyKey, unknown>
        Object.defineProperty(scope, 'config', { value: configuration, enumerable: true, configurable: true })
        Object.defineProperty(scope, 'answeredRoute', { value: Reflect.get(actual as object, 'answeredRoute'), enumerable: false, configurable: true })
        return officialSummarize.call(scope, batch, agent, signal)
      }
      return nativeSummaryCapacity.run(true, async () => {
        const llm = (this as unknown as Instance).ctx?.llm
        if (route === undefined || llm === undefined || !Array.isArray(input?.messages) || typeof input.inputTokens !== 'number') return invoke(input, effective)
        // The official summary fitter and pi-ai use different token density.
        // Price the actual summary route and bound the replay *before* sending,
        // preserving a full output reservation and every selected message.
        const info = await llm.resolveModelInfo(route.provider, route.model, signal)
        const window = info.context?.contextWindow
        const header = sessionHeader(agent)?.config
        const policy = effective.modelPolicies?.find(entry => entry.provider === header?.provider && entry.model === header?.model) as Record<string, unknown> | undefined
        const requested = typeof policy?.maxTokens === 'number' ? policy.maxTokens : effective.maxTokens
        if (typeof window !== 'number' || typeof requested !== 'number' || requested <= 0) return invoke(input, effective)
        let cap = Math.min(requested, info.defaultMaxTokens ?? requested)
        // A configured cap cannot fill a tiny target window and still leave
        // input space. Lower only to a feasible bound, never increase it.
        if (summaryInputBudget(window, cap) <= 1024) cap = Math.min(cap, Math.max(1, Math.floor((window - 6144) / 2)))
        if (summaryInputBudget(window, cap) <= 0) throw new Error('model-switch: no feasible summary budget for target ' + route.provider + '/' + route.model)
        const bounded = cap === requested ? effective : summaryRouteConfig(effective, route, cap, retryCap)
        return summarizeBounded(input as BoundedSummaryInput, window, cap, batch => invoke(batch, bounded), signal)
      })
    }
    override async compactNow(agent: BoundAgent, signal: AbortSignal, sourceCommandId?: Parameters<EngineClass['prototype']['compactNow']>[2]): Promise<Awaited<ReturnType<EngineClass['prototype']['compactNow']>>> {
      const session = sessionIdOfAgent(agent)
      const snapshot = (): ManualMeasureSnapshot | undefined => {
        try { return options?.manualMeasure?.(agent) } catch { return undefined }
      }
      const before = snapshot()
      let route: CompactionRoute | undefined
      try { route = options?.manualRoute?.(agent) } catch { route = undefined }
      const maxTokens = options?.manualMaxTokens
      const override = route === undefined && maxTokens === undefined ? undefined : { ...(route === undefined ? {} : { route }), ...(maxTokens === undefined ? {} : { maxTokens }) }
      const invoke = async (): Promise<Awaited<ReturnType<EngineClass['prototype']['compactNow']>>> => super.compactNow(agent, signal, sourceCommandId)
      let token: number | undefined
      const release = (): void => {
        if (token === undefined || session === undefined) return
        const stack = manualBindings.get(session)
        if (stack !== undefined) {
          const kept = stack.filter(entry => entry.token !== token)
          if (kept.length === 0) manualBindings.delete(session)
          else manualBindings.set(session, kept)
        }
        token = undefined
      }
      if (override !== undefined && session !== undefined) {
        token = ++manualBindingToken
        const stack = manualBindings.get(session) ?? []
        stack.push({ token, value: override })
        manualBindings.set(session, stack)
      }
      const run = async (): Promise<Awaited<ReturnType<EngineClass['prototype']['compactNow']>>> => {
        try { return await invoke() } finally { release() }
      }
      let result: Awaited<ReturnType<EngineClass['prototype']['compactNow']>>
      try {
        result = override === undefined ? await invoke() : await manualCompactionOverride.run(override, run)
      } catch (cause) {
        release()
        options?.onManualCompaction?.({ sessionId: session, route, maxTokens, result: undefined, before })
        throw cause
      }
      options?.onManualCompaction?.({ sessionId: session, route, maxTokens, result, before, after: snapshot() })
      return result
    }
    override async compactIfNeeded(agent: BoundAgent, trigger: BoundTrigger, signal: AbortSignal): Promise<BoundResult> {
      const ordinary = (): Promise<BoundResult> => super.compactIfNeeded(agent, trigger, signal) as Promise<BoundResult>
      const self = this as unknown as Instance
      return scoped(agent, () => hasPressureHook
        ? ordinary()
        : withPressureConfig(self, agent, sessionHeader(agent), ordinary))
    }
  }
  const wrapped = SessionBoundEngine as unknown as EngineClass
  if (hasPressureHook) {
    const pressure = proto['compactPressure'] as (this: unknown, agent: unknown, header: PressureHeader, ...rest: unknown[]) => Promise<unknown>
    ;(wrapped.prototype as unknown as Record<string, unknown>)['compactPressure'] = function (this: Instance, agent: unknown, header: PressureHeader, ...rest: unknown[]): Promise<unknown> {
      return scoped(agent, () => withPressureConfig(this, agent, header, () => pressure.call(this, agent, header, ...rest)))
    }
  }
  // Both entry points are wrapped: the release line funnels every trigger through
  // `compactRegion`, while the alpha line calls its private `compactRange` directly
  // from pressure, model-switch and overflow, so `compactRegion` alone would miss
  // every automatic trigger there. The retry budget is per call, so a wrapped
  // `compactRange` reached through `compactRegion` still spends at most one retry.
  wrapCompactionEntry(wrapped, 'compactRegion', onShrinkRetry, onShrinkRetryFailure)
  wrapCompactionEntry(wrapped, 'compactRange', onShrinkRetry, onShrinkRetryFailure)
  return wrapped
}

/**
 * Detach an explicit summary route from the conversation target while retaining
 * policy-specific caps. A deliberate manual request keeps its historic single
 * target semantics. A shrink retry is tied to one transaction and may lower the
 * configured summary floor, but normal fitting never overrides host budgets.
 */
function summaryRouteConfig(base: AutoEngineConfig, route?: CompactionRoute, manualCap?: number, retryCap?: number, manual = false): AutoEngineConfig {
  const shape = (record: Record<string, unknown>): Record<string, unknown> => {
    const out = { ...record }
    if (route !== undefined) { out.summarizationProvider = route.provider; out.summarizationModel = route.model }
    const configured = typeof out.maxTokens === 'number' ? out.maxTokens : undefined
    let cap = manualCap ?? configured
    if (retryCap !== undefined && (cap === undefined || cap > retryCap)) cap = retryCap
    if (cap !== undefined) {
      out.maxTokens = cap
      if (typeof out.minSummaryTokens === 'number' && out.minSummaryTokens > cap) out.minSummaryTokens = cap
    }
    return out
  }
  const effective = shape(base as Record<string, unknown>)
  if (manual) effective.modelPolicies = []
  else if (Array.isArray(base.modelPolicies)) effective.modelPolicies = base.modelPolicies.map(policy => shape(policy as Record<string, unknown>))
  return effective as AutoEngineConfig
}

/** One `compactRegion` call, as the engine dispatches it on `this`. */
type RegionCall = (this: unknown, start: unknown, end: unknown, agent: unknown, ...rest: unknown[]) => Promise<unknown>

/**
 * Retry one refused region once with a capped summary.
 *
 * `compactRegion` is the entry every automatic trigger funnels through (step
 * pressure, model switch, context overflow), so wrapping it on the subclass
 * prototype covers all of them without touching the engine. The manual
 * `compactNow` path calls the region helper directly and keeps the official
 * behaviour. The engine refuses a checkpoint that is not smaller than the span
 * it replaces; when that span is small the model's own summary length decides,
 * and one retry with the summary capped below the span is the only way to land
 * a smaller checkpoint. One call spends at most one such retry, and a retry that
 * fails leaves the engine's own refusal in charge, so the surface never sees a
 * secondary error where the real diagnosis belonged. Every other failure and an
 * aborted signal stay exactly as the engine raised them.
 * @param wrapped - the session-bound engine class.
 * @param onShrinkRetry - optional diagnostic sink for the retry.
 * @param onShrinkRetryFailure - optional sink for a retry that did not land.
 */
function wrapCompactionEntry(
  wrapped: EngineClass,
  entry: 'compactRegion' | 'compactRange',
  onShrinkRetry?: (event: ShrinkRetryEvent) => void,
  onShrinkRetryFailure?: (event: ShrinkRetryFailure) => void,
): void {
  const proto = wrapped.prototype as unknown as Record<string, unknown>
  const official = proto[entry]
  if (typeof official !== 'function') return
  const call = official as RegionCall
  proto[entry] = async function (this: unknown, start: unknown, end: unknown, agent: unknown, ...rest: unknown[]): Promise<unknown> {
    const signal = rest.find(value => value instanceof AbortSignal) as AbortSignal | undefined
    try {
      return await call.call(this, start, end, agent, ...rest)
    } catch (error) {
      const refusal = shrinkRefusalOf(error)
      const cap = refusal === undefined ? undefined : shrinkRetryCapOf(refusal)
      const budget = compactionRetryBudget.getStore()
      if (refusal === undefined || cap === undefined || signal?.aborted === true || budget?.used === true) throw error
      if (budget !== undefined) budget.used = true
      const sessionId = sessionIdOfAgent(agent)
      onShrinkRetry?.({ sessionId, framed: refusal.framed, shadowed: refusal.shadowed, cap })
      try {
        return await compactionRetryCap.run(cap, () => call.call(this, start, end, agent, ...rest))
      } catch (retryError) {
        // The fallback is best-effort: a retry that fails can only add a worse
        // error (a token-cap truncation, an abort) to the surface, so re-raise the
        // refusal the user was owed and keep the retry diagnostic in the log.
        onShrinkRetryFailure?.({ sessionId, framed: refusal.framed, shadowed: refusal.shadowed, cap, cause: retryError })
        throw error
      }
    }
  }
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

/** This plugin's own compaction-threshold overrides, as one settings slice. */
export interface CompactionThresholdOverrides {
  /** Replacement for the official `headroomTokens`; absent keeps the official value. */
  readonly headroomTokens?: number | undefined
  /** Derive the headroom per call from the effective window and output reservation. */
  readonly auto?: boolean | undefined
  /** Explicit summarization output budget; absent keeps the official derivation. */
  readonly maxTokens?: number | undefined
}

/**
 * The official `compaction-basic` headroom default (`config.ts:75`), in tokens.
 *
 * It is a FIXED subtraction, not a fraction: the engine triggers at
 * `min(0.8W, W - reserved - headroom)`, so on any window below roughly 330k this
 * term — not the 80% fraction — decides when a session compacts, and a 200k group
 * compacts at about half full.
 */
export const OFFICIAL_HEADROOM_TOKENS = 65_536

/** Smallest headroom this plugin will write; below it no window can hold a session. */
export const MIN_HEADROOM_TOKENS = 1_024

/** Smallest summarization budget this plugin will write. */
export const MIN_SUMMARY_TOKENS = 256

/**
 * Floor this plugin puts under an alpha checkpoint's summary budget.
 *
 * The alpha engine defaults `minSummaryTokens` to `min(16384, maxTokens)`, which on
 * a narrowed window asks for a summary nearly as large as the span it replaces
 * (that is what its own shrink rule refuses next). 2048 is the floor this plugin
 * pins it to instead.
 */
export const SUMMARY_FLOOR_TOKENS = 2_048

/** Which engine line is loaded: the release line (0.3.x) or the alpha line (0.4.x). */
export type EngineGeneration = 'release' | 'alpha'

/**
 * Policy keys the release-line engine validates.
 *
 * Mirrors `POLICY_CONFIG_KEYS` in `dsh-compaction-basic@0.3.x`. It includes
 * `compactionRetries`, which the alpha line deleted: forwarding that key to an
 * alpha engine makes `resolveConfig` throw `unknown key`, which fails the WHOLE
 * row mount.
 */
const RELEASE_ENGINE_POLICY_KEYS = [
  'thresholdRatio',
  'headroomTokens',
  'retainRatio',
  'retainTokens',
  'summarizationProvider',
  'summarizationModel',
  'maxTokens',
  'compactionRetries',
  'maxOverflowRetries',
] as const

/**
 * Policy keys the alpha-line engine validates.
 *
 * Mirrors `POLICY_CONFIG_KEYS` in `dsh-compaction-basic@0.4.x`: no
 * `compactionRetries`, plus the recent-dialogue family (`retainTail`, `quote*`,
 * `includeFailedToolCalls`) and the summary-pressure family.
 */
const ALPHA_ENGINE_POLICY_KEYS = [
  'thresholdRatio',
  'headroomTokens',
  'retainTail',
  'retainRatio',
  'retainTokens',
  'quoteRatio',
  'quoteTokens',
  'quoteBeforeSummary',
  'includeFailedToolCalls',
  'summarizationProvider',
  'summarizationModel',
  'maxTokens',
  'minSummaryTokens',
  'maxSummaryOmissions',
  'summaryToolResultLimits',
  'maxPressureFailures',
  'maxOverflowRetries',
] as const

/** Row-level keys that are not per-route policy. */
const ENGINE_DOCUMENT_KEYS = ['modelPolicies', 'auto'] as const

/**
 * Which engine line this process loaded.
 *
 * Detected once at row activation by looking for the alpha line's private
 * `compactRange` step on the engine prototype; a miss keeps the release line,
 * which is the conservative reading (it forwards no alpha-only key).
 */
let engineGeneration: EngineGeneration = 'release'

/**
 * Detect the loaded engine line, once per row activation.
 * @returns the generation the forwarded config has to be filtered for.
 */
async function detectEngineGeneration(): Promise<EngineGeneration> {
  try {
    const loaded = await import('@deepseek-ai/dsh-compaction-basic') as EngineModule
    const engine = loaded.default as EngineClass | undefined
    const proto = engine === undefined ? undefined : engine.prototype as unknown as Record<string, unknown>
    return typeof proto?.['compactRange'] === 'function' ? 'alpha' : 'release'
  } catch {
    return 'release'
  }
}

/**
 * Keys one document may carry for the loaded engine line.
 * @param generation - the detected engine line.
 * @returns the policy keys plus the row-level document keys.
 */
function engineDocumentKeys(generation: EngineGeneration): readonly string[] {
  const policy = generation === 'alpha' ? ALPHA_ENGINE_POLICY_KEYS : RELEASE_ENGINE_POLICY_KEYS
  return [...policy, ...ENGINE_DOCUMENT_KEYS]
}

/**
 * Strip keys the loaded engine would reject, and report what was dropped.
 *
 * A stored row is written for whichever release the deployment ran at the time:
 * forwarding it verbatim to a different line fails the whole mount with
 * `unknown key "x"`, so compaction silently stops working after an upgrade. The
 * filter keeps the document loadable on the engine that is actually running.
 * @param config - the official row's stored config.
 * @param generation - the detected engine line.
 * @returns the filtered document and the top-level keys that were dropped.
 */
export function filterEngineConfig(
  config: BasicCompactionConfig,
  generation: EngineGeneration,
): { config: BasicCompactionConfig; dropped: readonly string[] } {
  const allowed = new Set<string>(engineDocumentKeys(generation))
  const policyKeys = new Set<string>(generation === 'alpha' ? ALPHA_ENGINE_POLICY_KEYS : RELEASE_ENGINE_POLICY_KEYS)
  const source = config as unknown as Record<string, unknown>
  const out: Record<string, unknown> = {}
  const dropped: string[] = []
  for (const [key, value] of Object.entries(source)) {
    if (!allowed.has(key)) {
      dropped.push(key)
      continue
    }
    out[key] = key === 'modelPolicies' ? filterPolicyList(value, policyKeys) : value
  }
  return { config: out as BasicCompactionConfig, dropped }
}

/**
 * Filter one `modelPolicies` list to the keys the loaded engine accepts.
 * @param value - the untrusted stored list.
 * @param policyKeys - per-route policy keys of the loaded line.
 * @returns the filtered list, or the original value when it is not a list.
 */
function filterPolicyList(value: unknown, policyKeys: ReadonlySet<string>): unknown {
  if (!Array.isArray(value)) return value
  return value.map((entry: unknown) => {
    if (entry === null || typeof entry !== 'object') return entry
    const out: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(entry as Record<string, unknown>)) {
      if (key === 'provider' || key === 'model' || policyKeys.has(key)) out[key] = item
    }
    return out
  })
}

/**
 * Keep an alpha checkpoint's summary budget loadable, and small enough to be useful.
 *
 * The alpha engine refuses `minSummaryTokens > maxTokens` at load time, and defaults
 * the floor to `min(16384, maxTokens)` when the row sets none. On a narrowed window
 * that asks for a summary close to the span it replaces, which its own shrink rule
 * then refuses. Release-line configs carry neither key and pass through untouched.
 * @param config - the composed document.
 * @param generation - the detected engine line.
 * @returns the document, with the invariant satisfied on the alpha line.
 */
export function clampSummaryBudget(
  config: BasicCompactionConfig,
  generation: EngineGeneration,
): BasicCompactionConfig {
  if (generation !== 'alpha') return config
  const record = config as unknown as { readonly maxTokens?: unknown; readonly minSummaryTokens?: unknown }
  const maxTokens = typeof record.maxTokens === 'number' && Number.isFinite(record.maxTokens) && record.maxTokens > 0
    ? Math.floor(record.maxTokens)
    : undefined
  if (maxTokens === undefined) return config
  const configured = typeof record.minSummaryTokens === 'number' && Number.isFinite(record.minSummaryTokens) && record.minSummaryTokens > 0
    ? Math.floor(record.minSummaryTokens)
    : undefined
  const requested = configured ?? Math.min(SUMMARY_FLOOR_TOKENS, maxTokens)
  const minSummaryTokens = Math.max(1, Math.min(requested, maxTokens))
  if (record.minSummaryTokens === minSummaryTokens) return config
  return { ...config, minSummaryTokens } as BasicCompactionConfig
}

/** A token count this module accepts, or undefined for anything else. */
function tokenCountOf(value: unknown, minimum: number): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum ? value : undefined
}

/**
 * The official row's config with this plugin's threshold overrides applied.
 *
 * Both consumers must read the SAME config or the settings page and the engine
 * disagree about when a session compacts: the engine this row constructs, and the
 * policy the group routes price (see `officialConfig` in `twin-adapter.ts`).
 *
 * Only the two threshold keys are touched. A deployment that set neither gets the
 * forwarded object back unchanged, so its behaviour is byte-identical, and a
 * malformed value is ignored rather than handed to the engine (which answers a bad
 * policy by throwing on every pressure check, silently disabling compaction).
 * @param forwarded - config the official compaction-basic row was configured with.
 * @param overrides - the two values live settings ask for.
 * @returns The config to construct the engine with.
 */
export function effectiveCompactionConfig(
  forwarded: BasicCompactionConfig,
  overrides: CompactionThresholdOverrides,
): BasicCompactionConfig {
  const headroomTokens = tokenCountOf(overrides.headroomTokens, MIN_HEADROOM_TOKENS)
  const explicitTokens = tokenCountOf(overrides.maxTokens, MIN_SUMMARY_TOKENS)
  const auto = overrides.auto === true
  const carried = forwarded as { readonly headroomTokens?: unknown; readonly maxTokens?: unknown }
  if (headroomTokens === undefined && explicitTokens === undefined && !auto) return clampSummaryBudget(forwarded, engineGeneration)
  // The engine derives its summarization budget as `maxTokens ?? headroomTokens`
  // (`config.ts:76`), so lowering the headroom alone would squeeze the summary call
  // too — the exact trap the headroom doc warns about. Whenever an override is in
  // play the budget is pinned: to the explicit value, else to whatever the row
  // already carried, else to the official default.
  const maxTokens = explicitTokens
    ?? tokenCountOf(carried.maxTokens, MIN_SUMMARY_TOKENS)
    ?? tokenCountOf(carried.headroomTokens, MIN_SUMMARY_TOKENS)
    ?? OFFICIAL_HEADROOM_TOKENS
  return clampSummaryBudget({
    ...forwarded,
    ...(headroomTokens === undefined ? {} : { headroomTokens }),
    maxTokens,
  } as BasicCompactionConfig, engineGeneration)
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
 * The threshold overrides live settings ask for.
 *
 * Read structurally, exactly like the summarization route above, so this row keeps
 * working on official defaults when the `model-switch` host row is disabled.
 * @param ctx - a context that can reach the host settings.
 * @returns The two overrides; both absent unless the deployment set them.
 */
export function thresholdOverridesOf(ctx: Context): CompactionThresholdOverrides {
  let settings: ModelSwitchSettings | undefined
  try {
    settings = ctx.get('modelSwitch', false)?.currentSettings()
  } catch {
    settings = undefined
  }
  return {
    ...(settings?.compactionHeadroomTokens === undefined ? {} : { headroomTokens: settings.compactionHeadroomTokens }),
    ...(settings?.compactionAutoHeadroom === true ? { auto: true } : {}),
    ...(settings?.compactionMaxTokens === undefined ? {} : { maxTokens: settings.compactionMaxTokens }),
  }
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

/** Manual `/compact` route resolved from the live agent's own session, not a registry lookup. */
function manualCompactionRouteOf(ctx: Context, agent: unknown): CompactionRoute | undefined {
  let settings: ModelSwitchSettings | undefined
  try { settings = ctx.get('modelSwitch', false)?.currentSettings() } catch { settings = undefined }
  if (!settings) return undefined
  const session = (agent as { readonly session?: Session } | undefined)?.session
  if (session === undefined) return undefined
  const provider = sessionProviderOf(ctx, session)
  return resolveCapabilityRoute(settings, provider, 'compaction', sessionIdOfAgent(agent))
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
  /** The pinned group's compaction-model capacity for the priced provider, when resolvable. */
  readonly compactCapacity: (provider: string) => RouteCapacity | undefined
  /** The merged engine policy the engine will price this exact route with. */
  readonly policyFor: (provider: string, model: string) => EnginePressurePolicy
  /**
   * The exact output reservation the engine will apply to this route: the
   * bounded session's own `header.config.maxTokens`, falling back to the
   * adapter default the caller already read.
   */
  readonly reservedFor: (provider: string, model: string) => number | undefined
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
          const sessionId = typeof options.sessionId === 'string' && options.sessionId.trim() !== '' ? options.sessionId : undefined
          const manual = options.purpose === 'compaction'
            ? (manualCompactionOverride.getStore() ?? activeManualBinding(sessionId))
            : undefined
          let route: CompactionRoute | undefined = manual?.route
          if (route === undefined && options.purpose === 'compaction' && sessionId !== undefined) {
            try {
              route = resolve(sessionId)
            } catch (cause) {
              onError?.(cause)
              route = undefined
            }
          }
          // One shrink retry runs under a summary cap; nothing else is shaped.
          const cap = options.purpose === 'compaction' ? compactionRetryCap.getStore() : undefined
          const manualCap = options.purpose === 'compaction' && cap === undefined ? manual?.maxTokens : undefined
          if (route === undefined && cap === undefined && manualCap === undefined) return target.stream(options)
          // A frozen envelope is copied; anything else is shaped in place, so the
          // engine still records the exact route that wrote the summary.
          const shaped: GenerateOptions = Object.isFrozen(options) ? { ...options } : options
          if (route !== undefined) {
            shaped.provider = route.provider
            shaped.model = route.model
          }
          if (cap !== undefined && typeof shaped.maxTokens === 'number' && shaped.maxTokens > cap) shaped.maxTokens = cap
          if (manualCap !== undefined && (typeof shaped.maxTokens !== 'number' || shaped.maxTokens > manualCap)) shaped.maxTokens = manualCap
          return target.stream(shaped)
        }
      }
      if (property === 'resolveModelInfo' && narrowing !== undefined) {
        return async (provider: string, model: string, signal?: AbortSignal): Promise<ResolvedModelShape> => {
          const info = signal === undefined
            ? await real.resolveModelInfo(provider, model)
            : await real.resolveModelInfo(provider, model, signal)
          if (nativeSummaryCapacity.getStore() === true || !narrowing.enabled) return info
          // The engine calls this for the *session's* route when it prices
          // pressure, so `info.context` is the main capacity; the candidate is
          // that provider's group compaction model.
          const result = narrowContextWindow(
            info.context === undefined
              ? undefined
              : {
                contextWindow: info.context.contextWindow,
                // The engine reserves `header.config.maxTokens ?? info.defaultMaxTokens`
                // for the request it prices; a header the bound session exposes wins.
                ...(narrowing.reservedFor(provider, model) === undefined && typeof info.defaultMaxTokens !== 'number'
                  ? {}
                  : { reservedCompletionTokens: narrowing.reservedFor(provider, model) ?? info.defaultMaxTokens }),
              },
            narrowing.compactCapacity(provider),
            narrowing.policyFor(provider, model),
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
export function compactionScope(ctx: Context, config?: PolicyBearingConfig): Context {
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
      windowNarrowingOf(ctx, real, config),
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
function windowNarrowingOf(ctx: Context, real: CompactionLlm, config: PolicyBearingConfig | undefined): WindowNarrowing {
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
      // The binding in `sessionBoundEngine` puts the call's session id in reach, so this
      // resolves the group the session pinned rather than the provider's default group.
      // A call that bound no session (a Host exposing none) reads undefined and keeps the
      // default group, which is why an unconfigured deployment stays byte-identical.
      const route = boundCompactionRoute(live, provider)
      if (route === undefined) return undefined
      // The candidate is the PINNED group's own compaction model for this
      // provider; the priced model only selects the policy, resolved separately.
      const owner = route.provider
      const candidate = route.model
      const cached = capacityCache.get(`${owner}/${candidate}`)
      if (cached !== undefined) return cached
      void real.resolveModelInfo(owner, candidate).then(
        info => {
          if (info.context !== undefined) {
            capacityCache.set(`${owner}/${candidate}`, {
              contextWindow: info.context.contextWindow,
              ...(typeof info.defaultMaxTokens === 'number' ? { reservedCompletionTokens: info.defaultMaxTokens } : {}),
            })
          }
        },
        () => undefined,
      )
      return undefined
    },
    // Same merge order as resolveTargetPolicy: exact modelPolicies entry, then
    // row defaults, then the package constants. The engine prices the route it
    // is asked about, which is exactly the (provider, model) of this call.
    policyFor: (provider: string, model: string) => resolveEnginePolicy(config, provider, model, compactionUsesWholeWindow()),
    // The engine's `reservedCompletionTokens(header, info.defaultMaxTokens)` reads
    // the priced request envelope. The ALS binding carries the compacting
    // session, so an explicit per-request cap is visible exactly where the
    // engine would read it; a route mismatch (or no bound session) answers
    // undefined and leaves the adapter default in charge.
    reservedFor(provider: string, model: string): number | undefined {
      const sessionId = compactionSession.getStore()
      if (sessionId === undefined) return undefined
      try {
        const sessions = ctx.get('sessions', false) as SessionsFace | undefined
        const header = sessions?.get?.(sessionId)?.requestHeader?.()?.config
        if (header === undefined) return undefined
        if (text(header.provider) !== provider || text(header.model) !== model) return undefined
        return typeof header.maxTokens === 'number' && Number.isSafeInteger(header.maxTokens) && header.maxTokens >= 0
          ? header.maxTokens
          : undefined
      } catch {
        return undefined
      }
    },
  }
}

/** A trimmed string from an untrusted header field, or ''. */
function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** The slice of `ctx.sessions` the reservation read needs. */
interface SessionsFace {
  get?(id: string): {
    requestHeader?(): { readonly config?: { readonly provider?: unknown; readonly model?: unknown; readonly maxTokens?: unknown } } | undefined
  } | undefined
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
 * Whether the live compaction service is this module's routed wrapper rather
 * than an unwrapped official engine that only knows the conversation route.
 * @param service - the service resolved from `ctx.compaction`.
 * @returns true only for an instance of the wrapper built here.
 */
export function isWrappedCompactionEngine(service: unknown): boolean {
  return service !== null && typeof service === 'object'
    && typeof (service as { isModelSwitchCompactionEngine?: unknown }).isModelSwitchCompactionEngine === 'function'
    && (service as { isModelSwitchCompactionEngine(): unknown }).isModelSwitchCompactionEngine() === true
}

/** Read one service by a name this module only learns at runtime. */
function serviceByName(ctx: Context, name: string): unknown {
  try {
    return (ctx as unknown as { get(name: string, strict?: boolean): unknown }).get(name, false)
  } catch {
    return undefined
  }
}

/** Declared service names this context cannot resolve right now. */
function missingServices(ctx: Context, names: readonly string[]): string[] {
  return names.filter(name => serviceByName(ctx, name) === undefined)
}

/** Required service names one engine class declares, when it declares any. */
function requiredServicesOf(engine: EngineClass): readonly string[] {
  const declared = (engine as unknown as { inject?: unknown }).inject
  if (Array.isArray(declared)) return declared.filter((name): name is string => typeof name === 'string')
  if (declared !== null && typeof declared === 'object') return Object.keys(declared)
  return []
}

/** Services one fiber is still waiting for, read from its resolved injections. */
function pendingServicesOf(ctx: Context, fiber: MountedEngine): string[] {
  const inject = (fiber as unknown as { inject?: unknown }).inject
  if (inject === null || typeof inject !== 'object') return []
  return missingServices(ctx, Object.keys(inject))
}

/**
 * Await one engine fiber, or its mount deadline.
 *
 * Awaiting a Cordis fiber settles only when its lifecycle work does, so a
 * `[Service.init]` that never resolves (DSH 0.3's projection registration on a
 * profile that cannot serve it) keeps the caller waiting forever. Racing the
 * deadline turns that silence into a failure the caller logs and retries.
 * @param fiber - the fiber `ctx.plugin()` returned.
 * @param timeoutMs - deadline in milliseconds.
 * @returns once the fiber settled; rejects with {@link MountTimeoutError} on the deadline.
 */
export async function awaitMount(fiber: MountedEngine, timeoutMs: number = MOUNT_TIMEOUT_MS): Promise<void> {
  let timer: NodeJS.Timeout | undefined
  const deadline = new Promise<'timeout'>(resolve => {
    timer = setTimeout(() => { resolve('timeout') }, timeoutMs)
    timer.unref()
  })
  try {
    const outcome = await Promise.race([
      (async (): Promise<'settled'> => {
        await fiber
        return 'settled'
      })(),
      deadline,
    ])
    if (outcome === 'timeout') throw new MountTimeoutError(timeoutMs)
  } finally {
    if (timer !== undefined) clearTimeout(timer)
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
  const engine = loaded.default as EngineClass
  let fiber: MountedEngine | undefined
  try {
    // The session binding wraps the official class so its pressure pricing can see which
    // session is compacting; a line that drops `compactIfNeeded` gets the official class.
    fiber = compactionScope(ctx, config).plugin(sessionBoundEngine(engine, event => {
      ctx.logger.warn(
        'model-switch: the compaction summary was not smaller than the span it replaces'
        + ` (${event.framed} >= ${event.shadowed} estimated tokens)`
        + `${event.sessionId === undefined ? '' : ` for session ${event.sessionId}`}`
        + `; retrying once with the summary capped at ${event.cap} tokens`,
      )
    }, event => {
      ctx.logger.warn(
        'model-switch: the capped compaction retry did not land'
        + ` (cap ${event.cap}; ${event.cause instanceof Error ? event.cause.message : String(event.cause)})`
        + `${event.sessionId === undefined ? '' : ` for session ${event.sessionId}`}`
        + '; reporting the original shrink refusal instead',
      )
    }, {
      summaryRoute: agent => manualCompactionRouteOf(ctx, agent),
      wholeWindowPressure: compactionUsesWholeWindow(),
      manualRoute: agent => manualCompactionRouteOf(ctx, agent),
      ...(typeof (config as { maxTokens?: unknown }).maxTokens === 'number' ? { manualMaxTokens: (config as { maxTokens: number }).maxTokens } : {}),
      manualMeasure: agent => {
        try {
          const meter = ctx.get('tokenMeter', false) as { measure?(session: Session): { totalTokens: number; nodes: readonly { seq: number; heuristicTokens: number }[] } } | undefined
          const session = (agent as { readonly session?: Session } | undefined)?.session
          if (meter?.measure === undefined || session === undefined) return undefined
          const m = meter.measure(session)
          return { totalTokens: m.totalTokens, nodes: m.nodes.map(node => ({ seq: node.seq, heuristicTokens: node.heuristicTokens })) }
        } catch { return undefined }
      },
      onManualCompaction: event => {
        try {
          compactionDiagnostics.manualCalls += 1
          compactionDiagnostics.lastManual = {
            sessionId: event.sessionId,
            route: event.route === undefined ? 'unchanged' : `${event.route.provider}/${event.route.model}`,
            maxTokens: event.maxTokens,
            status: event.result === undefined ? 'error' : event.result === null ? 'none' : 'done',
          }
          const beforeIds = new Set(event.before?.nodes.map(node => node.seq) ?? [])
          const afterIds = new Set(event.after?.nodes.map(node => node.seq) ?? [])
          const added = event.after?.nodes.filter(node => !beforeIds.has(node.seq)).reduce((sum, node) => sum + node.heuristicTokens, 0)
          const removed = event.before?.nodes.filter(node => !afterIds.has(node.seq)).reduce((sum, node) => sum + node.heuristicTokens, 0)
          const last = event.after?.nodes[event.after.nodes.length - 1]
          const route = event.route === undefined ? 'unchanged' : `${event.route.provider}/${event.route.model}`
          const status = event.result === undefined ? 'error' : event.result === null ? 'none' : 'done'
          ctx.logger.info(
            `model-switch: manual compaction session=${event.sessionId ?? 'unknown'} route=${route} maxTokens=${event.maxTokens ?? 'unchanged'} status=${status}`
            + ` before=${event.before?.totalTokens ?? '?'} after=${event.after?.totalTokens ?? '?'} added=${added ?? '?'} removed=${removed ?? '?'}`
            + ` systemFloor=${event.after?.nodes[0]?.heuristicTokens ?? '?'} newestRetained=${last === undefined ? '?' : `${last.seq}/${last.heuristicTokens}`}`,
          )
        } catch { /* diagnostics never break compaction */ }
      },
      autoHeadroom: () => thresholdOverridesOf(ctx).auto === true,
      onAutoHeadroom: event => {
        const fields = [
          `session=${event.sessionId ?? 'unknown'}`,
          `${event.provider ?? '?'}/${event.model ?? '?'}`,
          `window=${event.windowTokens ?? '?'}`,
          `reserved=${event.reservedCompletionTokens ?? '?'}`,
          `ratio=${event.thresholdRatio ?? '?'}`,
          `headroom=${event.headroomTokens ?? '?'}`,
          `threshold=${event.thresholdTokens ?? '?'}`,
          event.applied ? 'applied' : `skipped (${event.reason ?? 'unknown'})`,
        ].join(' ');
        if (event.applied) ctx.logger.info(`model-switch: auto compaction headroom ${fields}`);
        else ctx.logger.warn(`model-switch: auto compaction headroom ${fields}`);
      },
    }), config)
    await awaitMount(fiber, MOUNT_TIMEOUT_MS)
  } catch (cause) {
    // Read the pending set before unloading: disposal clears the fiber's injections.
    const pending = cause instanceof MountTimeoutError && fiber !== undefined ? pendingServicesOf(ctx, fiber) : []
    if (fiber) {
      try {
        await fiber.dispose()
      } catch {
        // The failed fiber is already reported through the original cause.
      }
    }
    if (cause instanceof MountTimeoutError) {
      ctx.logger.error(
        `model-switch: the compaction engine did not activate within ${MOUNT_TIMEOUT_MS} ms with ${label}`
        + `${pending.length === 0 ? '' : `; still waiting for ${pending.join(', ')}`}`
        + '; unloading it so the next settings change retries',
      )
      return undefined
    }
    ctx.logger.error(`model-switch: failed to mount the compaction engine with ${label}`)
    ctx.logger.error(cause)
    // Name the services this composition never provided, when that is the reason.
    const absent = missingServices(ctx, requiredServicesOf(engine))
    if (absent.length > 0) {
      ctx.logger.error(`model-switch: the compaction engine requires ${absent.join(', ')}, which this profile does not provide`)
    }
    return undefined
  }
  if (engineActive(ctx)) {
    try {
      const owned = isWrappedCompactionEngine(ctx.get('compaction', false))
      compactionDiagnostics.mountsChecked += 1
      if (owned) compactionDiagnostics.mountsOwned += 1
      else compactionDiagnostics.mountsUnwrapped += 1
      if (!owned) ctx.logger.error('model-switch: the active compaction service is not the wrapped engine; manual /compact cannot follow group routes')
    } catch { /* diagnostics only */ }
    return fiber
  }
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
  const forwarded = filterEngineConfig(forwardedConfig(entry), engineGeneration)
  if (forwarded.dropped.length > 0 && state.droppedKeys !== forwarded.dropped.join(',')) {
    state.droppedKeys = forwarded.dropped.join(',')
    ctx.logger.warn(
      `model-switch: the compaction-basic row carries ${forwarded.dropped.join(', ')}, which the loaded ${engineGeneration}-line engine rejects;`
      + ' dropping them keeps the engine mountable',
    )
  }
  const config = composeCompactionConfig(
    effectiveCompactionConfig(forwarded.config, thresholdOverridesOf(ctx)),
    currentCompactionRoute(ctx),
  )
  const signature = JSON.stringify(config)
  if (state.signature === signature && state.engine) return
  await disposeEngine(ctx, state)
  state.signature = signature
  const fiber = await mountEngine(ctx, config, 'the configured summarization route')
  if (fiber) {
    state.engine = fiber
    state.lastMountAt = Date.now()
    // Every real mount is logged with the PROCESS-wide counter, so a replay-driven
    // remount is visible as a high number with a tiny gap rather than an invisible
    // reload. This is the evidence the cooldown policy has to be argued from.
    ctx.logger.info(`model-switch: compaction engine mounted (${recordMount(compactionMountTelemetry, state.lastMountAt)})`)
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
  const state: CompactionRowState = { chain: Promise.resolve(), queued: false, signature: null, engine: undefined, missingRow: false, lastMountAt: 0, deferredRemounts: 0, droppedKeys: '' }
  engineGeneration = await detectEngineGeneration()
  ctx.on('model-switch/settings-update', () => {
    void scheduleReconcile(ctx, state, true)
  }, { global: true })
  await scheduleReconcile(ctx, state, false)
}
