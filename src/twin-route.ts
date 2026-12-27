/**
 * Group provider routes and the capacity they declare.
 *
 * A global group materializes as one extra provider route, `ms-<groupId>`,
 * whose adapter delegates to the source provider's own adapter with the model
 * id untouched. What the route declares is the only thing that differs: the
 * effective context window and the output cap the official engine prices from
 * `resolveModelInfo`. Because the declaration belongs to the MAIN route, the
 * engine's step pressure, its model-switch check and the request itself all
 * read one number, and no session binding is involved.
 *
 * Everything here is pure and browser-safe.
 *
 * @module
 */

import { autoHeadroomPolicy, MIN_AUTO_HEADROOM_TOKENS, type EnginePressurePolicy, type RouteCapacity } from './context-window-sync.js'

/** Prefix every group provider route carries. */
export const TWIN_ROUTE_PREFIX = 'ms-'

/** Suffix dsh-vision-router appends to a text provider it wraps. */
const VISION_TWIN_SUFFIX = '-vision'

/** compaction-basic's own retention fraction, used when a policy names neither retention form. */
const ENGINE_RETAIN_RATIO = 0.16

/** The provider route one group materializes as. */
export function twinRouteOf(groupId: string): string {
  return TWIN_ROUTE_PREFIX + groupId.trim()
}

/**
 * The group id a provider route belongs to, or undefined for a real provider.
 *
 * One trailing `-vision` is folded first, so a vision twin of a group route
 * resolves to the same group. Group ids ending in `-vision` are refused by
 * `validateConfigGroupId`, which keeps this mapping unambiguous.
 */
export function groupIdOfTwinRoute(provider: string): string | undefined {
  const raw = typeof provider === 'string' ? provider.trim() : ''
  if (raw === '') return undefined
  const folded = raw.endsWith(VISION_TWIN_SUFFIX) ? raw.slice(0, -VISION_TWIN_SUFFIX.length) : raw
  if (!folded.startsWith(TWIN_ROUTE_PREFIX)) return undefined
  const id = folded.slice(TWIN_ROUTE_PREFIX.length)
  return id === '' ? undefined : id
}

/** Whether one provider route is a group route. */
export function isTwinRoute(provider: string): boolean {
  return groupIdOfTwinRoute(provider) !== undefined
}

/** One output tier: a window from `minWindow` up to the next tier's bound. */
export interface OutputTier {
  readonly minWindow: number
  readonly maxOutput: number
}

/**
 * Output caps by effective window, largest window first.
 *
 * A window below the smallest tier has no tier of its own; it is capped by the
 * engine-safe bound alone, which is always the tighter number there.
 */
export const OUTPUT_TIERS: readonly OutputTier[] = Object.freeze([
  Object.freeze({ minWindow: 500_000, maxOutput: 131_072 }),
  Object.freeze({ minWindow: 256_000, maxOutput: 65_536 }),
  Object.freeze({ minWindow: 160_000, maxOutput: 32_768 }),
  Object.freeze({ minWindow: 100_000, maxOutput: 16_384 }),
])

/** The tiered output cap for one window; undefined below the smallest tier. */
export function outputTierFor(window: number): number | undefined {
  if (!Number.isSafeInteger(window) || window <= 0) return undefined
  for (const tier of OUTPUT_TIERS) {
    if (window >= tier.minWindow) return tier.maxOutput
  }
  return undefined
}

/**
 * The largest output reservation that keeps every `resolveCompactSpec`
 * invariant at one window, or a non-positive number when none does.
 *
 * With message budget `m = W - reserved` the engine needs `m - headroom > 0`
 * and `retain < threshold`, where `threshold = floor(min(W * ratio, m -
 * headroom))` and `retain` is the absolute cap or `floor(m * retainRatio)`.
 * The absolute form needs `m >= headroom + retain + 1`; the ratio form needs
 * `floor(m * r) <= floor(m - headroom) - 1`, which `m >= ceil((headroom + 1)
 * / (1 - r))` guarantees. Callers still verify the priced threshold, because
 * the window-fraction side of the threshold is not a function of `m` alone.
 */
export function engineSafeMaxOutput(window: number, policy: EnginePressurePolicy): number {
  if (!Number.isSafeInteger(window) || window <= 0) return 0
  const headroom = Math.max(0, Math.floor(policy.headroomTokens))
  if (policy.wholeWindowPressure === true) {
    const threshold = Math.floor(Math.min(window * policy.thresholdRatio, window - headroom))
    if (threshold <= 0) return 0
    // Keep at least one input token even though RC1 doesn't subtract the
    // normal completion reservation when testing pressure.
    if (policy.retainTail === false) return window - 1
    if (policy.retainTokens !== undefined) return policy.retainTokens < threshold ? window - 1 : 0
    // A larger reservation only REDUCES ratio-based retention on this line.
    return window - 1
  }
  if (policy.retainTokens !== undefined) {
    const retain = Math.max(0, Math.floor(policy.retainTokens))
    // An absolute retention at or above the window cap can never be below the threshold.
    if (retain >= Math.floor(window * policy.thresholdRatio)) return 0
    return window - (headroom + retain + 1)
  }
  const ratio = policy.retainRatio ?? ENGINE_RETAIN_RATIO
  if (!(ratio >= 0) || ratio >= policy.thresholdRatio) return 0
  return window - Math.ceil((headroom + 1) / (1 - ratio))
}

/**
 * The threshold the engine prices for one window and output reservation, or
 * undefined when any invariant fails — the same refusal the engine raises as
 * `TargetPressureConfigError`.
 */
export function engineThresholdFor(window: number, reserved: number, policy: EnginePressurePolicy): number | undefined {
  if (!Number.isSafeInteger(window) || window <= 0) return undefined
  if (!Number.isSafeInteger(reserved) || reserved < 0) return undefined
  const messageBudget = window - reserved
  if (messageBudget <= 0) return undefined
  const pressureBudget = (policy.wholeWindowPressure === true ? window : messageBudget) - Math.max(0, Math.floor(policy.headroomTokens))
  if (pressureBudget <= 0) return undefined
  const thresholdTokens = Math.floor(Math.min(window * policy.thresholdRatio, pressureBudget))
  if (!Number.isFinite(thresholdTokens) || thresholdTokens <= 0) return undefined
  const retainTokens = policy.wholeWindowPressure === true && policy.retainTail === false ? 0 : policy.retainTokens !== undefined
    ? Math.max(0, Math.floor(policy.retainTokens))
    : Math.floor(messageBudget * (policy.retainRatio ?? ENGINE_RETAIN_RATIO))
  if (!Number.isFinite(retainTokens) || retainTokens >= thresholdTokens) return undefined
  return thresholdTokens
}

/** Why a group route declares no narrowing of its own. */
export type TwinCapacitySkip =
  | 'no-main-capacity'
  | 'no-compact-capacity'
  | 'not-smaller'
  | 'invalid-override'
  | 'override-exceeds-source'
  | 'no-safe-output'

/** What one group route declares for its main model. */
export interface TwinCapacity {
  readonly contextWindow: number
  readonly maxOutput: number
  /** The threshold the engine prices at that window and reservation. */
  readonly thresholdTokens: number
}

/** Outcome of one capacity derivation. */
export type TwinCapacityResult =
  | { readonly kind: 'narrowed'; readonly capacity: TwinCapacity }
  | { readonly kind: 'kept'; readonly reason: TwinCapacitySkip }

/** Everything one derivation reads. */
export interface TwinCapacityInput {
  /** The source main route's own capacity; its reservation is the source model's output cap. */
  readonly main: RouteCapacity | undefined
  /** The group's compaction-model capacity; only its window matters. */
  readonly compact?: RouteCapacity | undefined
  /** Explicit window; must not exceed the source model's own. */
  readonly contextWindow?: number | undefined
  /** Explicit output cap; still clamped by the source cap and the engine-safe bound. */
  readonly maxOutputTokens?: number | undefined
  /** The merged engine policy for the priced route. */
  readonly policy: EnginePressurePolicy
}

/** A positive safe integer, the only shape a capacity may take. */
function positiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

/**
 * Derive what a group route declares for its main model.
 *
 * The window is the explicit override or `min(source main window, group
 * compaction window)`; a group that narrows nothing needs no route of its own
 * and reports why. The output cap is the smallest of the tier, the source
 * model's own cap and the engine-safe bound, so a route never claims more
 * output than its source has and never leaves the engine a budget it would
 * reject.
 */
export function deriveTwinCapacity(input: TwinCapacityInput): TwinCapacityResult {
  const main = input.main
  if (main === undefined || !positiveInteger(main.contextWindow)) return { kind: 'kept', reason: 'no-main-capacity' }
  let window: number
  if (input.contextWindow !== undefined) {
    if (!positiveInteger(input.contextWindow)) return { kind: 'kept', reason: 'invalid-override' }
    if (input.contextWindow > main.contextWindow) return { kind: 'kept', reason: 'override-exceeds-source' }
    window = input.contextWindow
  } else {
    const compact = input.compact
    if (compact === undefined || !positiveInteger(compact.contextWindow)) return { kind: 'kept', reason: 'no-compact-capacity' }
    window = Math.min(main.contextWindow, compact.contextWindow)
  }
  if (window >= main.contextWindow) return { kind: 'kept', reason: 'not-smaller' }

  const safe = engineSafeMaxOutput(window, input.policy)
  if (safe <= 0) return { kind: 'kept', reason: 'no-safe-output' }
  const caps: number[] = [safe]
  const tier = outputTierFor(window)
  if (tier !== undefined) caps.push(tier)
  if (positiveInteger(main.reservedCompletionTokens)) caps.push(main.reservedCompletionTokens)
  if (input.maxOutputTokens !== undefined) {
    if (!positiveInteger(input.maxOutputTokens)) return { kind: 'kept', reason: 'invalid-override' }
    caps.push(input.maxOutputTokens)
  }
  const maxOutput = Math.min(...caps)
  if (maxOutput <= 0) return { kind: 'kept', reason: 'no-safe-output' }
  const thresholdTokens = engineThresholdFor(window, maxOutput, input.policy)
  if (thresholdTokens === undefined) return { kind: 'kept', reason: 'no-safe-output' }
  return { kind: 'narrowed', capacity: { contextWindow: window, maxOutput, thresholdTokens } }
}

/** Derive the same adaptive capacity for the host and its browser preview. */
export function deriveAdaptiveTwinCapacity(input: TwinCapacityInput, adaptive: boolean): TwinCapacityResult {
  if (!adaptive) return deriveTwinCapacity(input)
  // Begin with the feasible floor, not the fixed legacy headroom: the
  // latter can reject a short window before the automatic planner runs.
  const first = deriveTwinCapacity({ ...input, policy: { ...input.policy, headroomTokens: MIN_AUTO_HEADROOM_TOKENS } })
  if (first.kind !== 'narrowed') return first
  const auto = autoHeadroomPolicy({
    windowTokens: first.capacity.contextWindow,
    reservedCompletionTokens: first.capacity.maxOutput,
    thresholdRatio: input.policy.thresholdRatio,
    ...(input.policy.wholeWindowPressure === true ? { wholeWindowPressure: true } : {}),
  })
  return deriveTwinCapacity({ ...input, policy: auto === undefined ? input.policy : { ...input.policy, headroomTokens: auto.headroomTokens } })
}