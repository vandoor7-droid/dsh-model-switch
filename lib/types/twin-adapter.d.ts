/**
 * Group provider routes: one hidden provider per global configuration group.
 *
 * A group that names a main model materializes as the provider route
 * `ms-<groupId>`. Its adapter delegates to the SOURCE provider's own adapter
 * with the model id untouched, so the wire request is the source model's; the
 * only difference is what the route declares — the effective context window
 * and the output cap the official engine prices from `resolveModelInfo`.
 *
 * `listModels` advertises the group's main model under the source model's own
 * id, so the official model seat can resolve a session that runs on the route
 * (it looks the current selection up in the catalog). The client projection
 * (`client/model-directory-projection.ts`) keeps the route out of the picker
 * and shows the source model instead; pickers that read the catalog directly
 * (Settings › 子代理, the liveshare viewer) still list it. A session enters the group
 * through `agent.model.select` (see `session-group-apply.ts`).
 *
 * Reaching the source adapter needs `ctx.llm.registration(provider).adapter`,
 * which the official type declarations mark private. That one seam is the
 * whole price of this design: when it is absent, or the source provider has no
 * adapter, the route is NOT registered and the group reports why — nothing is
 * faked and nothing silently degrades.
 *
 * @module
 */
import type { Context } from '@deepseek-ai/cordis';
import { type TwinCapacityResult } from './twin-route.js';
import type { ModelSwitchSettings } from './host-settings.js';
/** Model metadata one adapter resolves; the fields this module rewrites plus the adapter's own. */
export interface NativeModelInfo {
    readonly provider?: string;
    readonly id?: string;
    readonly name?: string;
    readonly context?: {
        readonly contextWindow: number;
    };
    readonly defaultMaxTokens?: number;
    readonly [key: string]: unknown;
}
/** The request shape an adapter stream receives. */
export interface NativeStreamOptions {
    readonly provider: string;
    readonly model: string;
    readonly messages?: unknown;
    readonly signal?: AbortSignal;
    readonly [key: string]: unknown;
}
/** One adapter generation bound to its eventual stream call. */
export interface NativePreparedCall {
    readonly model: NativeModelInfo;
    stream(options: NativeStreamOptions): AsyncIterable<unknown>;
}
/** The slice of an `LlmAdapter` a group route delegates to. */
export interface NativeAdapterFace {
    providerInfo(provider: string): {
        id: string;
        name: string;
    };
    providerRetryPolicy?(provider: string): unknown;
    imageRequestPricing?(provider: string, model: string): unknown;
    imageRequestTarget?(provider: string, model: string, image: unknown): unknown;
    listModels(provider: string): Promise<readonly unknown[]>;
    resolveModel(provider: string, model: string, signal?: AbortSignal): Promise<NativeModelInfo>;
    prepareCall?(provider: string, model: string, signal?: AbortSignal): Promise<NativePreparedCall>;
    stream(options: NativeStreamOptions): AsyncIterable<unknown>;
}
/** Why one group has no route of its own. */
export type TwinRouteSkip = 'disabled' | 'llm-unavailable' | 'no-main-model' | 'source-provider-missing' | 'adapter-seam-missing' | 'route-taken' | 'registration-failed';
/** One group's route state, as the switcher and the settings page report it. */
export interface TwinRouteStatus {
    readonly groupId: string;
    readonly route: string;
    readonly registered: boolean;
    readonly reason?: TwinRouteSkip;
}
/** The live group-route registry. */
export interface GroupProviderRuntime {
    /** Every configured group's route state, in stored order. */
    status(): readonly TwinRouteStatus[];
    /** One group's route state, or undefined when no such group is configured. */
    statusOf(groupId: string): TwinRouteStatus | undefined;
    /** What one group's route declares, derived from live capacities. */
    capacityOf(groupId: string): Promise<TwinCapacityResult>;
    /** Re-read settings and topology; resolves when every route is settled. */
    sync(): Promise<void>;
    /** Unregister every route. */
    dispose(): void;
}
/**
 * Rewrite a request for the source adapter.
 *
 * The source adapter selects its profile by `options.provider` and reads the
 * replay state of assistant messages whose `source.provider` it owns, so both
 * name the source route here. The runtime kept the replay state of messages
 * this route authored (same adapter instance) and already stripped the state
 * of messages other adapters authored; this only restores the provenance the
 * source adapter expects.
 */
export declare function delegateOptions(options: NativeStreamOptions, route: string, sourceProvider: string): NativeStreamOptions;
/**
 * Keep one hidden provider route per configured group in step with settings.
 *
 * Routes are reconciled on `model-switch/settings-update` and on
 * `llm/adapters-updated` (a source provider can appear or disappear), and
 * every route is unregistered with the fiber. A group whose source provider
 * has no adapter, or whose route name another adapter already owns, is
 * reported with its reason instead of being retried in a loop.
 */
export declare function installGroupProviders(ctx: Context, readSettings: () => ModelSwitchSettings | undefined): GroupProviderRuntime;
