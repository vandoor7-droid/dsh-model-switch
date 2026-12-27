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
import { type EnginePressurePolicy, type RouteCapacity } from './context-window-sync.js';
/** Prefix every group provider route carries. */
export declare const TWIN_ROUTE_PREFIX = "ms-";
/** The provider route one group materializes as. */
export declare function twinRouteOf(groupId: string): string;
/**
 * The group id a provider route belongs to, or undefined for a real provider.
 *
 * One trailing `-vision` is folded first, so a vision twin of a group route
 * resolves to the same group. Group ids ending in `-vision` are refused by
 * `validateConfigGroupId`, which keeps this mapping unambiguous.
 */
export declare function groupIdOfTwinRoute(provider: string): string | undefined;
/** Whether one provider route is a group route. */
export declare function isTwinRoute(provider: string): boolean;
/** One output tier: a window from `minWindow` up to the next tier's bound. */
export interface OutputTier {
    readonly minWindow: number;
    readonly maxOutput: number;
}
/**
 * Output caps by effective window, largest window first.
 *
 * A window below the smallest tier has no tier of its own; it is capped by the
 * engine-safe bound alone, which is always the tighter number there.
 */
export declare const OUTPUT_TIERS: readonly OutputTier[];
/** The tiered output cap for one window; undefined below the smallest tier. */
export declare function outputTierFor(window: number): number | undefined;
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
export declare function engineSafeMaxOutput(window: number, policy: EnginePressurePolicy): number;
/**
 * The threshold the engine prices for one window and output reservation, or
 * undefined when any invariant fails — the same refusal the engine raises as
 * `TargetPressureConfigError`.
 */
export declare function engineThresholdFor(window: number, reserved: number, policy: EnginePressurePolicy): number | undefined;
/** Why a group route declares no narrowing of its own. */
export type TwinCapacitySkip = 'no-main-capacity' | 'no-compact-capacity' | 'not-smaller' | 'invalid-override' | 'override-exceeds-source' | 'no-safe-output';
/** What one group route declares for its main model. */
export interface TwinCapacity {
    readonly contextWindow: number;
    readonly maxOutput: number;
    /** The threshold the engine prices at that window and reservation. */
    readonly thresholdTokens: number;
}
/** Outcome of one capacity derivation. */
export type TwinCapacityResult = {
    readonly kind: 'narrowed';
    readonly capacity: TwinCapacity;
} | {
    readonly kind: 'kept';
    readonly reason: TwinCapacitySkip;
};
/** Everything one derivation reads. */
export interface TwinCapacityInput {
    /** The source main route's own capacity; its reservation is the source model's output cap. */
    readonly main: RouteCapacity | undefined;
    /** The group's compaction-model capacity; only its window matters. */
    readonly compact?: RouteCapacity | undefined;
    /** Explicit window; must not exceed the source model's own. */
    readonly contextWindow?: number | undefined;
    /** Explicit output cap; still clamped by the source cap and the engine-safe bound. */
    readonly maxOutputTokens?: number | undefined;
    /** The merged engine policy for the priced route. */
    readonly policy: EnginePressurePolicy;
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
export declare function deriveTwinCapacity(input: TwinCapacityInput): TwinCapacityResult;
/** Derive the same adaptive capacity for the host and its browser preview. */
export declare function deriveAdaptiveTwinCapacity(input: TwinCapacityInput, adaptive: boolean): TwinCapacityResult;
