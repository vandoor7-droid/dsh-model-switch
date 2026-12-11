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
    readonly contextWindow: number;
    /** Output tokens that route reserves, when the adapter discloses it. */
    readonly reservedCompletionTokens?: number | undefined;
}
/**
 * The compaction-basic policy slice a pressure budget is priced from, already
 * merged for one exact route (defaults plus any modelPolicies override).
 */
export interface EnginePressurePolicy {
    /** Tokens the engine subtracts from the message budget. */
    readonly headroomTokens: number;
    /** Window fraction cap of the threshold. */
    readonly thresholdRatio: number;
    /** Retention as a fraction of the message budget; absent when an absolute cap wins. */
    readonly retainRatio?: number;
    /** Absolute retention; mutually exclusive with `retainRatio`, and it wins when present. */
    readonly retainTokens?: number;
}
/** compaction-basic's own defaults (config.ts:20,23,75). */
export declare const DEFAULT_ENGINE_POLICY: EnginePressurePolicy;
/** Why a narrowing was skipped, for the debug log and the switcher. */
export type WindowNarrowSkip = 'no-main-capacity' | 'no-compact-capacity' | 'not-smaller' | 'no-message-budget' | 'no-pressure-budget' | 'retention-exceeds-threshold';
/** Outcome of one narrowing decision. */
export type WindowNarrowResult = {
    readonly kind: 'narrowed';
    readonly contextWindow: number;
    /** The threshold the engine will actually price at that window. */
    readonly thresholdTokens: number;
} | {
    readonly kind: 'kept';
    readonly reason: WindowNarrowSkip;
};
/**
 * Decide the effective context window for one routed target.
 *
 * @param main - the session's own route capacity (with its output reservation).
 * @param compact - the group's compaction-model capacity.
 * @param policy - the merged engine policy for the priced route.
 * @returns the narrowed window with its threshold, or why the original one stands.
 */
export declare function narrowContextWindow(main: RouteCapacity | undefined, compact: RouteCapacity | undefined, policy: EnginePressurePolicy): WindowNarrowResult;
/** The exact-target override entry this resolver reads. */
interface PolicyOverride {
    readonly provider?: unknown;
    readonly model?: unknown;
    readonly thresholdRatio?: unknown;
    readonly headroomTokens?: unknown;
    readonly retainRatio?: unknown;
    readonly retainTokens?: unknown;
}
/** The config slice this resolver reads; structurally a BasicCompactionConfig. */
export interface PolicyBearingConfig {
    readonly thresholdRatio?: unknown;
    readonly headroomTokens?: unknown;
    readonly retainRatio?: unknown;
    readonly retainTokens?: unknown;
    readonly modelPolicies?: readonly PolicyOverride[];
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
export declare function resolveEnginePolicy(config: PolicyBearingConfig | undefined, provider: string, model: string): EnginePressurePolicy;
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
export declare function applyNarrowing<T extends {
    readonly context?: {
        readonly contextWindow: number;
    };
}>(info: T, result: WindowNarrowResult): T;
export {};
