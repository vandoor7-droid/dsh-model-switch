import type { Context } from '@deepseek-ai/cordis';
import type { Entry, Loader } from '@deepseek-ai/cordis-plugin-loader';
import type { BasicCompactionConfig } from '@deepseek-ai/dsh-compaction-basic';
import type { GenerateOptions, StreamChunk } from '@deepseek-ai/dsh-llm';
import { type RouteBearingSettings } from './session-route.js';
import { type EnginePressurePolicy, type PolicyBearingConfig, type RouteCapacity } from './context-window-sync.js';
/** Cordis plugin identity; matches the cordis.patch.yml insert row id. */
export declare const name = "model-switch-compaction";
/** The loader is awaited at row activation; settings and the official row are still read structurally so stock compaction survives a disabled Model Switch row. */
export declare const inject: string[];
type EngineModule = typeof import('@deepseek-ai/dsh-compaction-basic');
type EngineClass = EngineModule['default'];
/** The awaited form: awaiting the plugin wrapper collapses the PromiseLike intersection to plain Fiber. */
type MountedEngine = Awaited<ReturnType<Context['plugin']>>;
/**
 * How long one engine mount may stay pending before the row reports it.
 *
 * DSH 0.3's engine registers its Session projection from `[Service.init]`, so a
 * profile that cannot satisfy that registration leaves the fiber loading
 * forever (awaiting a Cordis fiber settles only when its lifecycle work does).
 * The deadline turns that silence into a logged failure the next settings
 * change retries, instead of a row that never activates and never explains why.
 */
export declare const MOUNT_TIMEOUT_MS = 30000;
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
export declare const MOUNT_COOLDOWN_MS = 5000;
/**
 * Remaining wait before the next real mount is allowed, or undefined to run now.
 * @param lastMountAt - when the row last finished a successful mount (0 = never).
 * @param now - current clock, same unit as `lastMountAt`.
* @param cooldownMs - spacing policy; defaults to {@link MOUNT_COOLDOWN_MS}.
 */
export declare function remountDelayOf(lastMountAt: number, now: number, cooldownMs?: number): number | undefined;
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
    mounts: number;
    /** When the previous mount finished; 0 before the first one. */
    lastMountAt: number;
}
/** The process-wide mount ledger, readable from a probe or a status line. */
export declare const compactionMountTelemetry: CompactionMountTelemetry;
/**
 * Read-only production diagnostics for the manual and automatic routing seams.
 *
 * `manualCalls` advances only when the wrapped `compactNow` actually ran; an
 * unwrapped service leaves it at zero while still writing a summary row. The
 * mount counters say whether the live `ctx.compaction` service carried the
 * wrapper marker after the row awaited it.
 */
export declare const compactionDiagnostics: {
    mountsChecked: number;
    mountsOwned: number;
    mountsUnwrapped: number;
    manualCalls: number;
    lastManual: undefined | {
        sessionId: string | undefined;
        route: string;
        maxTokens: number | undefined;
        status: string;
    };
};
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
export declare function recordMount(telemetry: CompactionMountTelemetry, now: number): string;
/** One engine mount that stayed pending past its deadline. */
export declare class MountTimeoutError extends Error {
    readonly timeoutMs: number;
    constructor(timeoutMs: number);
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
    readonly provider: string;
    readonly model: string;
}
/** Public llm face the official compaction engine uses (`stream` + `resolveModelInfo`). */
export interface CompactionLlm {
    stream(options: GenerateOptions): AsyncIterable<StreamChunk>;
    /** Exact route metadata; the engine prices its pressure budget from `context.contextWindow`. */
    resolveModelInfo(provider: string, model: string, signal?: AbortSignal): Promise<ResolvedModelShape>;
}
/** The slice of `LlmResolvedModelInfo` this module reads or rewrites. */
export interface ResolvedModelShape {
    readonly provider: string;
    readonly id: string;
    readonly name: string;
    readonly context?: {
        readonly contextWindow: number;
    };
    readonly defaultMaxTokens?: number;
    readonly [key: string]: unknown;
}
/**
 * Resolve the configurable summarization route from live settings.
 * @param settings - Model Switch settings carrying the optional compaction pair.
 * @returns Both identifiers trimmed and non-empty, or undefined (official default).
 */
export declare function compactionRouteOf(settings: {
    readonly compactProvider?: string;
    readonly compactModel?: string;
} | undefined): CompactionRoute | undefined;
/** Structural snapshot of the official token meter before / after a manual compaction. */
export interface ManualMeasureSnapshot {
    readonly totalTokens: number;
    readonly nodes: readonly {
        readonly seq: number;
        readonly heuristicTokens: number;
    }[];
}
/** Reported once a manual compaction call settles, for the honest before/after log. */
export interface ManualCompactionEvent {
    readonly sessionId: string | undefined;
    readonly route?: CompactionRoute | undefined;
    readonly maxTokens?: number | undefined;
    readonly result: unknown;
    readonly before?: ManualMeasureSnapshot | undefined;
    readonly after?: ManualMeasureSnapshot | undefined;
}
/** One automatic-headroom decision, for the structured diagnostic log. */
export interface AutoHeadroomEvent {
    readonly sessionId: string | undefined;
    readonly provider?: string | undefined;
    readonly model?: string | undefined;
    readonly windowTokens?: number | undefined;
    readonly reservedCompletionTokens?: number | undefined;
    readonly thresholdRatio?: number | undefined;
    readonly headroomTokens?: number | undefined;
    readonly thresholdTokens?: number | undefined;
    readonly applied: boolean;
    readonly reason?: string;
}
/** Smallest replaced span a capped retry can still summarize; below it nothing helps. */
export declare const SHRINK_RETRY_MIN_SHADOWED = 512;
/** Floor for a retry cap, so a retry never asks for a degenerate summary. */
export declare const SHRINK_RETRY_MIN_CAP = 256;
/** Share of the replaced span one retry may spend on its summary. */
export declare const SHRINK_RETRY_RATIO = 0.5;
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
export declare const SHRINK_RETRY_FRAMING_TOKENS = 98;
/** The two token counts the official refusal reports. */
export interface ShrinkRefusal {
    /** Estimated tokens of the framed summary the engine rejected. */
    readonly framed: number;
    /** Estimated route tokens of the span the summary would have replaced. */
    readonly shadowed: number;
}
/**
 * Read the official shrink refusal out of an engine error.
 * @param error - whatever `compactRegion` threw.
 * @returns both token counts, or undefined for any other failure.
 */
export declare function shrinkRefusalOf(error: unknown): ShrinkRefusal | undefined;
/**
 * The summary output cap one retry may use for a refused span.
 * @param refusal - the parsed official refusal.
 * @returns the cap left after the checkpoint framing, or undefined when the span
 *   is too small to summarize usefully (then the official refusal is the whole story).
 */
export declare function shrinkRetryCapOf(refusal: ShrinkRefusal): number | undefined;
/** What one shrink retry reports to the row's logger. */
export interface ShrinkRetryEvent {
    /** Session the retry belongs to, when the engine was handed one. */
    readonly sessionId: string | undefined;
    /** Estimated tokens of the rejected summary. */
    readonly framed: number;
    /** Estimated tokens of the span it would have replaced. */
    readonly shadowed: number;
    /** Summary output cap the retry runs under. */
    readonly cap: number;
}
/** What one failed shrink retry reports to the row's logger. */
export interface ShrinkRetryFailure {
    /** Session the retry belonged to, when the engine was handed one. */
    readonly sessionId: string | undefined;
    /** Estimated tokens of the summary the engine refused. */
    readonly framed: number;
    /** Estimated tokens of the span it would have replaced. */
    readonly shadowed: number;
    /** Summary output cap the failed retry ran under. */
    readonly cap: number;
    /** Whatever the retry raised; logged only, never surfaced to the user. */
    readonly cause: unknown;
}
/**
 * The session id one engine call belongs to.
 * @param agent - the agent the engine was handed.
 * @returns the id, or undefined when the Host exposes no usable one.
 */
export declare function sessionIdOfAgent(agent: unknown): string | undefined;
/**
 * The compaction pair one provider resolves to inside the bound session.
 *
 * This is the same group → flat default layering every capability route uses;
 * what the binding adds is the `sessionId` that makes a pinned group win.
 * @param settings - live Model Switch settings.
 * @param provider - the route the engine is pricing.
 * @returns the pair the group names, or undefined when it pins none.
 */
export declare function boundCompactionRoute(settings: RouteBearingSettings | undefined, provider: string): CompactionRoute | undefined;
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
    readonly autoHeadroom?: (() => boolean) | undefined;
    /** Diagnostic sink for one auto-headroom decision. */
    readonly onAutoHeadroom?: ((event: AutoHeadroomEvent) => void) | undefined;
    /** Live per-session summary route, resolved before official capacity fitting on every trigger. */
    readonly summaryRoute?: ((agent: unknown) => CompactionRoute | undefined) | undefined;
    /** Whether this engine prices pressure against the entire context window (RC1+). */
    readonly wholeWindowPressure?: boolean | undefined;
    /** Explicit summary route for one manual `/compact` call. */
    readonly manualRoute?: ((agent: unknown) => CompactionRoute | undefined) | undefined;
    /** Explicit summary output cap for a manual compaction. */
    readonly manualMaxTokens?: number | undefined;
    /** Official token-meter snapshot, read before and after the manual call. */
    readonly manualMeasure?: ((agent: unknown) => ManualMeasureSnapshot | undefined) | undefined;
    /** Called after a manual compaction settles (success, null, or throw). */
    readonly onManualCompaction?: ((event: ManualCompactionEvent) => void) | undefined;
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
export declare function sessionBoundEngine(base: EngineClass, onShrinkRetry?: (event: ShrinkRetryEvent) => void, onShrinkRetryFailure?: (event: ShrinkRetryFailure) => void, options?: SessionBoundEngineOptions): EngineClass;
/**
 * Merge the resolved route over the official row's own config.
 * @param forwarded - config the official compaction-basic row was configured with.
 * @param route - resolved summarization route; undefined keeps official behavior.
 * @returns A detached config safe to hand to a fresh engine construction.
 */
export declare function composeCompactionConfig(forwarded: BasicCompactionConfig, route: CompactionRoute | undefined): BasicCompactionConfig;
/** This plugin's own compaction-threshold overrides, as one settings slice. */
export interface CompactionThresholdOverrides {
    /** Replacement for the official `headroomTokens`; absent keeps the official value. */
    readonly headroomTokens?: number | undefined;
    /** Derive the headroom per call from the effective window and output reservation. */
    readonly auto?: boolean | undefined;
    /** Explicit summarization output budget; absent keeps the official derivation. */
    readonly maxTokens?: number | undefined;
}
/**
 * The official `compaction-basic` headroom default (`config.ts:75`), in tokens.
 *
 * It is a FIXED subtraction, not a fraction: the engine triggers at
 * `min(0.8W, W - reserved - headroom)`, so on any window below roughly 330k this
 * term — not the 80% fraction — decides when a session compacts, and a 200k group
 * compacts at about half full.
 */
export declare const OFFICIAL_HEADROOM_TOKENS = 65536;
/** Smallest headroom this plugin will write; below it no window can hold a session. */
export declare const MIN_HEADROOM_TOKENS = 1024;
/** Smallest summarization budget this plugin will write. */
export declare const MIN_SUMMARY_TOKENS = 256;
/**
 * Floor this plugin puts under an alpha checkpoint's summary budget.
 *
 * The alpha engine defaults `minSummaryTokens` to `min(16384, maxTokens)`, which on
 * a narrowed window asks for a summary nearly as large as the span it replaces
 * (that is what its own shrink rule refuses next). 2048 is the floor this plugin
 * pins it to instead.
 */
export declare const SUMMARY_FLOOR_TOKENS = 2048;
/** Which engine line is loaded: the release line (0.3.x) or the alpha line (0.4.x). */
export type EngineGeneration = 'release' | 'alpha';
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
export declare function filterEngineConfig(config: BasicCompactionConfig, generation: EngineGeneration): {
    config: BasicCompactionConfig;
    dropped: readonly string[];
};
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
export declare function clampSummaryBudget(config: BasicCompactionConfig, generation: EngineGeneration): BasicCompactionConfig;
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
export declare function effectiveCompactionConfig(forwarded: BasicCompactionConfig, overrides: CompactionThresholdOverrides): BasicCompactionConfig;
/**
 * Locate the official compaction row in the loader tree.
 * Disabled entries stay in the tree, so a name-matched disable still matches.
 * @param loader - the host loader, when one is reachable.
 * @returns The official entry, or undefined when this profile has no such row.
 */
export declare function officialCompactionEntry(loader: Loader | undefined): Entry | undefined;
/**
 * Copy the official row's stored config, ignoring non-object payloads.
 * @param entry - the official compaction entry.
 * @returns A plain object spread; missing or invalid configs become `{}`.
 */
export declare function forwardedConfig(entry: Entry): BasicCompactionConfig;
/**
 * The threshold overrides live settings ask for.
 *
 * Read structurally, exactly like the summarization route above, so this row keeps
 * working on official defaults when the `model-switch` host row is disabled.
 * @param ctx - a context that can reach the host settings.
 * @returns The two overrides; both absent unless the deployment set them.
 */
export declare function thresholdOverridesOf(ctx: Context): CompactionThresholdOverrides;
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
export declare function resolveSessionCompactionRoute(ctx: Context, sessionId: string | undefined): CompactionRoute | undefined;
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
    readonly enabled: boolean;
    /** The pinned group's compaction-model capacity for the priced provider, when resolvable. */
    readonly compactCapacity: (provider: string, signal?: AbortSignal) => RouteCapacity | undefined | Promise<RouteCapacity | undefined>;
    /** The merged engine policy the engine will price this exact route with. */
    readonly policyFor: (provider: string, model: string) => EnginePressurePolicy;
    readonly adaptiveFor?: (provider: string, model: string) => boolean;
    /**
     * The exact output reservation the engine will apply to this route: the
     * bounded session's own `header.config.maxTokens`, falling back to the
     * adapter default the caller already read.
     */
    readonly reservedFor: (provider: string, model: string) => number | undefined;
}
export declare function compactionLlm<T extends CompactionLlm>(real: T, resolve: (sessionId: string) => CompactionRoute | undefined, onError?: (cause: unknown) => void, narrowing?: WindowNarrowing): T;
/**
 * Build the child context the compaction engine mounts under.
 *
 * When `ctx.llm` is present, shadows it with {@link compactionLlm} on an
 * extended context so the child engine fiber resolves the per-session wrapper
 * while registering `ctx.compaction` on the shared context tree.
 * @param ctx - this row's context.
 * @returns A context shadowing `llm` when available, else `ctx`.
 */
export declare function compactionScope(ctx: Context, config?: PolicyBearingConfig): Context;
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
export declare function engineActive(ctx: Context): boolean;
/**
 * Whether the live compaction service is this module's routed wrapper rather
 * than an unwrapped official engine that only knows the conversation route.
 * @param service - the service resolved from `ctx.compaction`.
 * @returns true only for an instance of the wrapper built here.
 */
export declare function isWrappedCompactionEngine(service: unknown): boolean;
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
export declare function awaitMount(fiber: MountedEngine, timeoutMs?: number): Promise<void>;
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
export declare function apply(ctx: Context): Promise<void>;
export {};
