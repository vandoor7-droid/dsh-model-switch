import { type Context } from '@deepseek-ai/cordis';
import type { SubagentStartRequest } from '@deepseek-ai/dsh-subagent';
import { type SubagentRoute } from './session-route.js';
export { ModelSwitchSubagentRuntime, StartupIncompatibilityError, mountWithStartupFallback, routedRuntimeUnavailableNotice, subagentRuntimeInject, subagentSurfaceOf, } from './subagent-runtime-legacy.js';
export type { MountedStartup, StartupCleanupTracker, StartupDisposer, SubagentSurfaceLine, } from './subagent-runtime-legacy.js';
type RoutableSubagentRequest = Pick<SubagentStartRequest, 'parent' | 'agentOptions'>;
interface SubagentProviderSurface {
    readonly capabilities?: {
        readonly agentOptions?: boolean;
    };
}
interface SubagentRuntimeSurface {
    getProvider?(name: string): SubagentProviderSurface | undefined;
    readonly startActivation?: unknown;
    readonly start?: unknown;
    readonly startContinuable?: unknown;
}
/**
 * The public activation shape used by tools and Agent Teams. 0.2.1 through
 * 0.2.2-rc.1 nest the SubagentStartRequest under a request field; 0.2.2-rc.2+
 * flatten those fields onto the spec itself, so the request field is absent
 * there and the spec's own parent/agentOptions carry the same meaning.
 */
export interface SubagentActivationSpecLike extends RoutableSubagentRequest {
    readonly provider: string;
    readonly request?: RoutableSubagentRequest & Record<string, unknown>;
    readonly [field: string]: unknown;
}
/** Structural form of the pre-0.2.1 continuation start API. */
export interface ContinuableStartSpecLike {
    readonly provider: string;
    readonly request: RoutableSubagentRequest & Record<string, unknown>;
    readonly [field: string]: unknown;
}
/**
 * Inject a parent-session route only when the caller named no provider, model,
 * or reasoning effort. All other request and Agent options pass through.
 */
export declare function routeSubagentRequest<T extends RoutableSubagentRequest>(request: T, route: SubagentRoute | undefined): T;
/** Resolve the current public route surface, never retaining a disposed service. */
export declare function routedSubagentRequest<T extends RoutableSubagentRequest>(ctx: Context, runtime: SubagentRuntimeSurface, providerName: string, request: T): T;
/**
 * Wrap the official service's start entries only. Its identity, prototype,
 * registry, manager, Typert binding and prompt/interrupt methods are untouched.
 * Disposers are idempotent and safe when overlapping adapter fibers unload in
 * either order. Unsupported or sealed surfaces leave the official route usable.
 */
export declare function installSubagentRouteWrappers(ctx: Context): () => void;
/**
 * Live state of the discovery-hint adapter, surfaced through the capabilities
 * RPC next to the other adapter states.
 */
export declare const subagentDiscoveryHintStatus: {
    /** The tools registry was reachable and the adapter installed. */
    installed: boolean;
    /** The discovery tool was found and its execute wrapped. */
    toolWrapped: boolean;
};
/**
 * Compose the route footer appended to the discovery tool's text output.
 *
 * Pure so the copy and the source attribution stay unit-testable.
 *
 * @param route - the route an unnamed spawn from this session would use.
 * @param pinnedByGroup - whether a provider group (not the flat card) pinned it.
 * @returns the footer line; undefined routes are stated as official inherit.
 */
export declare function subagentDiscoveryFooter(route: SubagentRoute | undefined, pinnedByGroup: boolean | string): string;
/**
 * Wrap the official discovery tool's execute so its text output also states the
 * route an unnamed spawn would actually take — the one piece the
 * authorized-route listing cannot know.
 *
 * The wrap is in place on the registered definition (the registry resolves
 * tools per call), idempotent across re-sweeps, and re-applied when the
 * registry changes so a re-registered tool is covered too. Unknown result
 * shapes pass through untouched; unload restores the official execute.
 *
 * @param ctx - this row's context.
 * @returns a disposer that detaches the listener and restores the execute.
 */
export declare function installSubagentDiscoveryHint(ctx: Context): () => void;
/**
 * Wait for the official service without replacing it or copying its dependency
 * list. Model Switch is read optionally per call, so its absence cannot hold a
 * startup fiber or retain a stale settings service. Cordis rebinds this effect
 * when the official service is recreated.
 */
export declare function profileSubagentRuntime(ctx: Context): void;
export default profileSubagentRuntime;
