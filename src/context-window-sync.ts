/**
 * Narrow a route's effective context window to the smaller of its own capacity
 * and the compaction model's capacity.
 *
 * The official `compaction-basic` prices a session's pressure budget from
 * `resolveModelInfo(target).context.contextWindow` (index.ts:327) and has no
 * session-level window override: `ctx.get` only reaches `toolResultPruner`, and
 * the row declares no window service. So the only place this plugin can make a
 * window smaller is the `ctx.llm` it shadows for the engine — which it already
 * does for `stream`.
 *
 * The decision mirrors `resolveCompactSpec` (config.ts:153) exactly, because a
 * narrowing the engine would reject is worse than no narrowing: the engine
 * throws `TargetPressureConfigError` on every call site that prices the window,
 * the pre-step listener swallows it as a warning, and the session silently
 * loses automatic compaction. For a narrowed window W the engine requires all of
 *
 *   messageBudget  = W - reserved                    > 0
 *   pressureBudget = messageBudget - headroomTokens  > 0
 *   thresholdTokens = floor(min(W * thresholdRatio, pressureBudget))
 *   retainTokens   = explicit ?? floor(messageBudget * retainRatio)  < thresholdTokens
 *
 * where `reserved` is the MAIN route's own output reservation — the engine takes
 * `header.config.maxTokens ?? info.defaultMaxTokens` (index.ts:65) from the
 * request it prices, never from the summarization model. The rule is
 * deliberately conservative:
 *
 * - either side missing a capacity means *no* narrowing, because the official
 *   engine raises its own `TargetPressureConfigError` and inventing a number
 *   here would hide that contract;
 * - a window failing any engine invariant is refused, so a silent configuration
 *   failure is never manufactured by this plugin;
 * - equal or larger candidates never rewrite anything, so the default
 *   `contextWindowSync: true` still leaves ordinary deployments byte-identical.
 *
 * @module
 */

/** One route's adapter-owned capacity, as `resolveModelInfo` reports it. */
export interface RouteCapacity {
  /** Maximum combined request and response context in tokens. */
  readonly contextWindow: number
  /** Output tokens that route reserves, when the adapter discloses it. */
  readonly reservedCompletionTokens?: number | undefined
}

/**
 * The compaction-basic policy slice a pressure budget is priced from, already
 * merged for one exact route (defaults plus any modelPolicies override).
 */
export interface EnginePressurePolicy {
  /** Tokens the engine subtracts from the message budget. */
  readonly headroomTokens: number
  /** Window fraction cap of the threshold. */
  readonly thresholdRatio: number
  /** Retention as a fraction of the message budget; absent when an absolute cap wins. */
  readonly retainRatio?: number
  /** Absolute retention; mutually exclusive with `retainRatio`, and it wins when present. */
  readonly retainTokens?: number
}

/** compaction-basic's own retention fraction (config.ts:23). */
const ENGINE_RETAIN_RATIO = 0.16

/** compaction-basic's own defaults (config.ts:20,23,75). */
export const DEFAULT_ENGINE_POLICY: EnginePressurePolicy = Object.freeze({
  headroomTokens: 65_536,
  thresholdRatio: 0.8,
  retainRatio: ENGINE_RETAIN_RATIO,
})

/** Why a narrowing was skipped, for the debug log and the switcher. */
export type WindowNarrowSkip =
  | 'no-main-capacity'
  | 'no-compact-capacity'
  | 'not-smaller'
  | 'no-message-budget'
  | 'no-pressure-budget'
  | 'retention-exceeds-threshold'

/** Outcome of one narrowing decision. */
export type WindowNarrowResult =
  | {
      readonly kind: 'narrowed'
      readonly contextWindow: number
      /** The threshold the engine will actually price at that window. */
      readonly thresholdTokens: number
    }
  | { readonly kind: 'kept'; readonly reason: WindowNarrowSkip }

/**
 * Decide the effective context window for one routed target.
 *
 * @param main - the session's own route capacity (with its output reservation).
 * @param compact - the group's compaction-model capacity.
 * @param policy - the merged engine policy for the priced route.
 * @returns the narrowed window with its threshold, or why the original one stands.
 */
export function narrowContextWindow(
  main: RouteCapacity | undefined,
  compact: RouteCapacity | undefined,
  policy: EnginePressurePolicy,
): WindowNarrowResult {
  if (main === undefined || !positiveInteger(main.contextWindow)) return { kind: 'kept', reason: 'no-main-capacity' }
  if (compact === undefined || !positiveInteger(compact.contextWindow)) return { kind: 'kept', reason: 'no-compact-capacity' }
  const candidate = Math.min(main.contextWindow, compact.contextWindow)
  if (candidate >= main.contextWindow) return { kind: 'kept', reason: 'not-smaller' }
  // The engine reserves the MAIN route's output against the window it prices;
  // the summarization model's own maxTokens never enters resolveCompactSpec.
  const reserved = Math.max(0, Math.floor(main.reservedCompletionTokens ?? 0))
  const messageBudget = candidate - reserved
  if (messageBudget <= 0) return { kind: 'kept', reason: 'no-message-budget' }
  const pressureBudget = messageBudget - Math.max(0, Math.floor(policy.headroomTokens))
  if (pressureBudget <= 0) return { kind: 'kept', reason: 'no-pressure-budget' }
  const thresholdTokens = Math.floor(Math.min(candidate * policy.thresholdRatio, pressureBudget))
  if (!Number.isFinite(thresholdTokens) || thresholdTokens <= 0) return { kind: 'kept', reason: 'no-pressure-budget' }
  const retainTokens = policy.retainTokens !== undefined
    ? Math.max(0, Math.floor(policy.retainTokens))
    : Math.floor(messageBudget * (policy.retainRatio ?? ENGINE_RETAIN_RATIO))
  if (!Number.isFinite(retainTokens) || retainTokens >= thresholdTokens) return { kind: 'kept', reason: 'retention-exceeds-threshold' }
  return { kind: 'narrowed', contextWindow: candidate, thresholdTokens }
}

/** A positive safe integer, matching what the engine accepts for `contextWindow`. */
function positiveInteger(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0
}

/** The exact-target override entry this resolver reads. */
interface PolicyOverride {
  readonly provider?: unknown
  readonly model?: unknown
  readonly thresholdRatio?: unknown
  readonly headroomTokens?: unknown
  readonly retainRatio?: unknown
  readonly retainTokens?: unknown
}

/** The config slice this resolver reads; structurally a BasicCompactionConfig. */
export interface PolicyBearingConfig {
  readonly thresholdRatio?: unknown
  readonly headroomTokens?: unknown
  readonly retainRatio?: unknown
  readonly retainTokens?: unknown
  readonly modelPolicies?: readonly PolicyOverride[]
}

/**
 * Merge one route's engine policy exactly as `resolveTargetPolicy` does.
 *
 * Reads the (unvalidated) config the official row was stored with, so every
 * non-finite or negative value falls back to the documented default instead of
 * poisoning the narrowing arithmetic. A malformed `modelPolicies` array only
 * loses the override, never the defaults.
 * @param config - the official compaction row's forwarded config.
 * @param provider - the route being priced.
 * @param model - the route being priced.
 * @returns the merged policy, defaulting every absent field.
 */
export function resolveEnginePolicy(
  config: PolicyBearingConfig | undefined,
  provider: string,
  model: string,
): EnginePressurePolicy {
  let override: PolicyOverride | undefined
  try {
    override = (config?.modelPolicies as readonly PolicyOverride[] | undefined)?.find(entry =>
      entry !== null && typeof entry === 'object' && entry.provider === provider && entry.model === model)
  } catch {
    override = undefined
  }
  const headroomTokens = nonNegative(override?.headroomTokens ?? config?.headroomTokens, DEFAULT_ENGINE_POLICY.headroomTokens)
  const thresholdRatio = ratio(override?.thresholdRatio ?? config?.thresholdRatio, DEFAULT_ENGINE_POLICY.thresholdRatio)
  // resolveRetention: an explicit retainTokens wins over any ratio form.
  const retainTokens = optionalNonNegative(override?.retainTokens ?? config?.retainTokens)
  if (retainTokens !== undefined) return { headroomTokens, thresholdRatio, retainTokens }
  const retainRatio = ratio(override?.retainRatio ?? config?.retainRatio, ENGINE_RETAIN_RATIO)
  return { headroomTokens, thresholdRatio, retainRatio }
}

/** A finite non-negative number, or the fallback. */
function nonNegative(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback
}

/** A finite non-negative number, or undefined when absent or malformed. */
function optionalNonNegative(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined
}

/** A finite number in (0, 1] (the engine's own `assertRatio`), or the fallback. */
function ratio(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 1 ? value : fallback
}

/**
 * Apply one narrowing decision to an already-resolved model info object.
 *
 * Returns a detached info with the narrowed `context.contextWindow`, or the
 * original object untouched when nothing is narrowed — callers never have to
 * test the branch themselves.
 * @param info - the object `resolveModelInfo` produced.
 * @param result - the decision from {@link narrowContextWindow}.
 * @returns the narrowed info, or the input when no narrowing applies.
 */
export function applyNarrowing<T extends { readonly context?: { readonly contextWindow: number } }>(
  info: T,
  result: WindowNarrowResult,
): T {
  if (result.kind === 'kept' || info.context === undefined) return info
  return { ...info, context: { ...info.context, contextWindow: result.contextWindow } }
}
