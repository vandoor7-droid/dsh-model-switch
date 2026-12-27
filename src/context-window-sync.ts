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
  /** RC1+ prices pressure against the full window, not the output-reserved message budget. */
  readonly wholeWindowPressure?: boolean | undefined
  /** Tokens the engine subtracts from the message budget. */
  readonly headroomTokens: number
  /** Window fraction cap of the threshold. */
  readonly thresholdRatio: number
  /** Retention as a fraction of the message budget; absent when an absolute cap wins. */
  readonly retainRatio?: number
  /** Absolute retention; mutually exclusive with `retainRatio`, and it wins when present. */
  readonly retainTokens?: number
  /**
   * Whether the engine keeps a verbatim tail at all.
   *
   * The alpha line defaults this to FALSE: a checkpoint keeps quoted recent dialogue
   * instead of a raw tail, so no retention is priced and the retention rule below
   * cannot apply. `undefined` means the line has no such switch (the release line).
   */
  readonly retainTail?: boolean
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
  if (messageBudget <= 0 && (policy.wholeWindowPressure !== true || (policy.retainTail !== false && policy.retainTokens === undefined))) return { kind: 'kept', reason: 'no-message-budget' }
  const pressureBudget = (policy.wholeWindowPressure === true ? candidate : messageBudget) - Math.max(0, Math.floor(policy.headroomTokens))
  if (pressureBudget <= 0) return { kind: 'kept', reason: 'no-pressure-budget' }
  const thresholdTokens = Math.floor(Math.min(candidate * policy.thresholdRatio, pressureBudget))
  if (!Number.isFinite(thresholdTokens) || thresholdTokens <= 0) return { kind: 'kept', reason: 'no-pressure-budget' }
  // The alpha line defaults `retainTail` to FALSE: a checkpoint keeps quoted recent
  // dialogue instead of a verbatim tail, so no retention is priced and the
  // retention rule cannot apply. Only a line that still retains a tail can violate it,
  // and refusing a window the engine would accept is exactly what must not happen.
  if (policy.retainTail !== false) {
    const retainTokens = policy.retainTokens !== undefined
      ? Math.max(0, Math.floor(policy.retainTokens))
      : Math.floor(messageBudget * (policy.retainRatio ?? ENGINE_RETAIN_RATIO))
    if (!Number.isFinite(retainTokens) || retainTokens >= thresholdTokens) return { kind: 'kept', reason: 'retention-exceeds-threshold' }
  }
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
  readonly retainTail?: unknown
  readonly retainRatio?: unknown
  readonly retainTokens?: unknown
}

/** The config slice this resolver reads; structurally a BasicCompactionConfig. */
export interface PolicyBearingConfig {
  readonly thresholdRatio?: unknown
  readonly headroomTokens?: unknown
  readonly retainTail?: unknown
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
  wholeWindowPressure = false,
): EnginePressurePolicy {
  let override: PolicyOverride | undefined
  try {
    override = (config?.modelPolicies as readonly PolicyOverride[] | undefined)?.find(entry =>
      entry !== null && typeof entry === 'object' && entry.provider === provider && entry.model === model)
  } catch {
    override = undefined
  }
  const headroomTokens = nonNegative(pickNumber(override?.headroomTokens, config?.headroomTokens), (wholeWindowPressure ? 32_768 : DEFAULT_ENGINE_POLICY.headroomTokens))
  const thresholdRatio = ratio(pickNumber(override?.thresholdRatio, config?.thresholdRatio), wholeWindowPressure ? 0.9 : DEFAULT_ENGINE_POLICY.thresholdRatio)
  // resolveRetention: an explicit retainTokens wins over any ratio form.
  const retainTokens = optionalNonNegative(pickNumber(override?.retainTokens, config?.retainTokens))
  const retainTail = pickBoolean(override?.retainTail, config?.retainTail) ?? (wholeWindowPressure ? false : undefined)
  const tail = { ...(retainTail === undefined ? {} : { retainTail }), ...(wholeWindowPressure ? { wholeWindowPressure: true } : {}) }
  if (retainTokens !== undefined) return { headroomTokens, thresholdRatio, retainTokens, ...tail }
  const retainRatio = ratio(pickNumber(override?.retainRatio, config?.retainRatio), ENGINE_RETAIN_RATIO)
  return { headroomTokens, thresholdRatio, retainRatio, ...tail }
}

/**
 * Pick the first usable number of an exact-target value and a row-level value.
 *
 * A nullish chain passed a MALFORMED exact-target value straight through:
 * `retainRatio: '0.3'` (a string out of a hand-edited file) travelled to the
 * validator, fell back to the package default, and masked the valid row-level
 * value it should have inherited from. Only an actual number counts here; the
 * zero values the engine accepts stay zero because a number is a number.
 * @param override - the exact-target value.
 * @param base - the row-level value.
 * @returns the number to validate, or undefined when neither is a number.
 */
function pickNumber(override: unknown, base: unknown): number | undefined {
  if (typeof override === 'number' && Number.isFinite(override)) return override
  return typeof base === 'number' && Number.isFinite(base) ? base : undefined
}

/**
 * Pick the first boolean of an exact-target value and a row-level value.
 * @param override - the exact-target value.
 * @param base - the row-level value.
 * @returns the boolean, or undefined when the line has no such switch.
 */
function pickBoolean(override: unknown, base: unknown): boolean | undefined {
  if (typeof override === 'boolean') return override
  return typeof base === 'boolean' ? base : undefined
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

/** Smallest headroom the automatic mode will ever choose (same floor as the manual override). */
export const MIN_AUTO_HEADROOM_TOKENS = 1_024

/** How the effective headroom was chosen. */
export type HeadroomSource = 'official' | 'manual' | 'auto'

/** Input of the automatic headroom arithmetic. */
export interface AutoHeadroomInput {
  readonly wholeWindowPressure?: boolean | undefined
  /** Effective context window after the main / compaction capacity narrowing. */
  readonly windowTokens: number
  /** The main route's output reservation for the request being priced. */
  readonly reservedCompletionTokens: number
  /** The routed policy's threshold fraction (official default 0.8). */
  readonly thresholdRatio: number
}

/** What the automatic headroom resolves to for one route. */
export interface AutoHeadroomPlan {
  readonly headroomTokens: number
  readonly thresholdTokens: number
  readonly thresholdRatio: number
  /** Whether the route can still reach the configured threshold fraction. */
  readonly reachesRatio: boolean
}

/** A finite non-negative integer, or undefined. */
function nonNegativeInteger(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined
}

/**
 * Derive the largest headroom that still lets the official threshold reach its ratio cap.
 *
 * The official trigger is `min(r * W, W - O - H)`. Choosing
 * `H = clamp(floor((1 - r) * W) - O, MIN, 65_536)` gives `H <= (1 - r)W - O`
 * whenever that margin is positive, so the trigger sits at `r * W` (80% by default).
 * Capping at the official default keeps a large window on the official value; when
 * the output reservation already eats the whole margin the minimum is used, which
 * is the largest threshold still affordable without pretending 80% is reachable.
 * @param input - window, output reservation and threshold fraction of one priced route.
 * @returns the headroom and the resulting threshold, or undefined for malformed input.
 */
export function autoHeadroomPolicy(input: AutoHeadroomInput): AutoHeadroomPlan | undefined {
  const windowTokens = positiveIntValue(input.windowTokens)
  const reserved = nonNegativeInteger(input.reservedCompletionTokens)
  const ratio = input.thresholdRatio
  if (windowTokens === undefined || reserved === undefined) return undefined
  if (!Number.isFinite(ratio) || ratio <= 0 || ratio > 1) return undefined
  const pressureReservation = input.wholeWindowPressure === true ? 0 : reserved
  const margin = Math.floor((1 - ratio) * windowTokens + 1e-6) - pressureReservation
  const headroomTokens = Math.min(DEFAULT_ENGINE_POLICY.headroomTokens, Math.max(MIN_AUTO_HEADROOM_TOKENS, margin))
  const pressureBudget = windowTokens - pressureReservation - headroomTokens
  if (pressureBudget <= 0) return { headroomTokens, thresholdTokens: 0, thresholdRatio: ratio, reachesRatio: false }
  const thresholdTokens = Math.floor(Math.min(windowTokens * ratio, pressureBudget))
  if (!Number.isFinite(thresholdTokens) || thresholdTokens <= 0) return { headroomTokens, thresholdTokens: 0, thresholdRatio: ratio, reachesRatio: false }
  return {
    headroomTokens,
    thresholdTokens,
    thresholdRatio: ratio,
    reachesRatio: thresholdTokens >= Math.floor(windowTokens * ratio),
  }
}

/** A positive safe integer. */
function positiveIntValue(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined
}

/** Input of one visible effective-context calculation. */
export interface EffectiveContextInput {
  /** Capacity the main adapter reports before this plugin narrows it. */
  readonly nativeWindowTokens: number
  /** Capacity of the group's compaction model, when one is named. */
  readonly compactWindowTokens?: number | undefined
  /** Whether the min(main, compaction) narrowing is enabled. */
  readonly windowSync: boolean
  /** The main request's output reservation used by the official engine. */
  readonly reservedCompletionTokens: number
  /** Merged engine policy for this route. */
  readonly policy: EnginePressurePolicy
  /** Automatic headroom mode is on. */
  readonly autoHeadroom: boolean
  /** Manually stored headroom, when any (undefined = official default). */
  readonly manualHeadroomTokens?: number | undefined
}

/** What the engine will really price, shared by every readout. */
export interface EffectiveContextPlan {
  readonly nativeWindowTokens: number
  readonly effectiveWindowTokens: number
  readonly narrowed: boolean
  readonly reservedCompletionTokens: number
  readonly thresholdRatio: number
  readonly headroomTokens: number
  readonly headroomSource: HeadroomSource
  /** True when automatic mode was requested and applied. */
  readonly autoApplied: boolean
  readonly thresholdTokens: number
  /** Trigger line as a fraction of the effective window, one decimal. */
  readonly thresholdPercent: number
  readonly reachesRatio: boolean
}

/**
 * Price the effective context and compaction trigger for one session route.
 *
 * This is the single arithmetic the engine proxy, the twin pricing and the visible
 * readout all call, so a displayed threshold cannot drift from the engine's.
 * @param input - native capacities, narrowing switch and headroom selection.
 * @returns the effective numbers, or undefined when the native window is malformed.
 */
export function planEffectiveContext(input: EffectiveContextInput): EffectiveContextPlan | undefined {
  const native = positiveIntValue(input.nativeWindowTokens)
  if (native === undefined) return undefined
  const compact = positiveIntValue(input.compactWindowTokens)
  const effective = input.windowSync && compact !== undefined ? Math.min(native, compact) : native
  const narrowed = effective < native
  const reserved = nonNegativeInteger(input.reservedCompletionTokens) ?? 0
  const ratio = input.policy.thresholdRatio
  const manual = nonNegativeInteger(input.manualHeadroomTokens)
  let headroomTokens = manual ?? input.policy.headroomTokens
  let source: HeadroomSource = manual === undefined ? 'official' : 'manual'
  let autoApplied = false
  let reachesRatio = false
  let thresholdTokens = 0
  if (input.autoHeadroom) {
    const auto = autoHeadroomPolicy({ windowTokens: effective, reservedCompletionTokens: reserved, thresholdRatio: ratio, ...(input.policy.wholeWindowPressure === true ? { wholeWindowPressure: true } : {}) })
    if (auto !== undefined) {
      headroomTokens = auto.headroomTokens
      source = 'auto'
      autoApplied = true
      reachesRatio = auto.reachesRatio
      thresholdTokens = auto.thresholdTokens
    }
  }
  if (!autoApplied) {
    const pressureBudget = effective - (input.policy.wholeWindowPressure === true ? 0 : reserved) - headroomTokens
    const threshold = pressureBudget > 0 ? Math.floor(Math.min(effective * ratio, pressureBudget)) : 0
    thresholdTokens = Number.isFinite(threshold) && threshold > 0 ? threshold : 0
    reachesRatio = Number.isFinite(ratio) && ratio > 0 && thresholdTokens >= Math.floor(effective * ratio)
  }
  const percent = effective > 0 ? Math.round((thresholdTokens / effective) * 1000) / 10 : 0
  return {
    nativeWindowTokens: native,
    effectiveWindowTokens: effective,
    narrowed,
    reservedCompletionTokens: reserved,
    thresholdRatio: ratio,
    headroomTokens,
    headroomSource: source,
    autoApplied,
    thresholdTokens,
    thresholdPercent: percent,
    reachesRatio,
  }
}