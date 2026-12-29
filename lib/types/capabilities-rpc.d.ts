import type { Context } from '@deepseek-ai/cordis';
import { type ConnectionRpcHandler } from '@deepseek-ai/dsh-client-connection';
import type { ModelSwitchAdapterRegistry } from './adapter-registry.js';
import type { RuntimeCapabilities } from './runtime-capabilities.js';
import { type ToolCatalogSnapshot } from './tool-catalog.js';
import { type GroupApplyResult, type GroupReleaseResult } from './session-group-apply.js';
import type { GroupProviderRuntime } from './twin-adapter.js';
import type { PlanDocumentWrite, PlanEventPointer } from './plan-pointer.js';
import type { GroupSwitchView } from './config-group-view.js';
/** Live reviewer counters surfaced next to the allowlist editor. */
export interface ReviewStatus {
    readonly held: boolean;
    readonly allowedCalls: number;
    readonly skippedReadOnly: number;
    readonly skippedPtc?: number;
    readonly ptcBlockedInner?: number;
    readonly ptcTrustResets?: number;
    readonly ptcState?: string;
    readonly ptcReason?: string;
    readonly readOnlyFilter?: 'official' | 'plugin' | 'unavailable';
    /** Third-party `@log.li/dsh-automode` row, when this Host mounts one. */
    readonly automode?: {
        readonly installed: boolean;
        readonly route?: string | undefined;
        readonly routeSkipped?: string | undefined;
        readonly added: number;
        readonly skipped: number;
        readonly hot?: 'applied' | 'restart-required' | undefined;
        readonly hotReason?: string | undefined;
        /** Whether the composed `permission` config still lists the `auto-mode` preset. */
        readonly preset?: 'present' | 'missing' | 'unknown' | undefined;
    } | undefined;
    /** Memory-plugin adapter state: whether our distillation route reached the plugin. */
    readonly primeMemory?: {
        readonly installed: boolean;
        readonly route?: string | undefined;
        readonly routeSkipped?: string | undefined;
        readonly replays?: number | undefined;
    } | undefined;
    /** Vision-plugin adapter state: whether our backend-chain head reached dsh-vision-router. */
    readonly visionRouter?: {
        readonly installed: boolean;
        readonly route?: string | undefined;
        readonly routeSkipped?: string | undefined;
        readonly replays?: number | undefined;
    } | undefined;
    /** Timeline report budget adapter: what the official row actually carries. */
    /**
     * Compaction engine mounts, counted process-wide.
     *
     * A profile-patch replay reloads this row, which builds a fresh per-row ledger; only
     * a module-level count can show a writer that remounts the engine for a config that
     * did not change.
     */
    readonly compaction?: {
        readonly mounts: number;
        readonly lastMountAt?: number | undefined;
    } | undefined;
    readonly timelineReport?: {
        readonly installed: boolean;
        readonly maxTokens?: number | undefined;
        readonly wanted?: number | undefined;
        readonly routeSkipped?: string | undefined;
        readonly replays?: number | undefined;
    } | undefined;
    /** Review-timeout adapter state: the write and the runtime reload behind it. */
    readonly reviewTimeout?: {
        readonly configuredMs?: number | undefined;
        readonly applied: readonly string[];
        readonly hotApplied: readonly string[];
        readonly hot?: 'applied' | 'restart-required' | undefined;
        readonly hotReason?: string | undefined;
    } | undefined;
}
export declare const CAPABILITIES_RPC_METHOD = "plugin-rpc/model-switch";
export interface CapabilitiesSnapshot {
    readonly revision: number;
    readonly capabilities: RuntimeCapabilities;
}
/** Bounded long-poll on the existing registry; each caller owns and disposes its subscription. */
export declare function capabilitiesRpc(registry: ModelSwitchAdapterRegistry, snapshot: () => RuntimeCapabilities, lifetime: AbortSignal, catalog?: () => ToolCatalogSnapshot, 
/** Live Auto-reviewer counters (see `autoReviewStatus`), shown next to the allowlist. */
status?: () => ReviewStatus, 
/** Group-switcher reads; absent leaves the endpoint unavailable. */
groups?: (payload: unknown) => Promise<GroupSwitchView>, 
/** Applies a session's stored group to its live agent; absent leaves the endpoint unavailable. */
switchGroup?: (payload: unknown) => Promise<GroupApplyResult>, 
/** Forgets a session's stored group; absent leaves the endpoint unavailable. */
releaseGroup?: (payload: unknown) => Promise<GroupReleaseResult>, 
/** Plan-document pointer lookups; absent leaves the endpoint unavailable. */
planEvent?: (payload: unknown) => Promise<PlanEventPointer>, 
/** Plan-document writes; absent leaves the endpoint unavailable. */
planWrite?: (payload: unknown) => Promise<PlanDocumentWrite>): ConnectionRpcHandler;
export declare function installCapabilitiesRpc(ctx: Context, registry: ModelSwitchAdapterRegistry, snapshot: () => RuntimeCapabilities, groupProviders: GroupProviderRuntime): void;
