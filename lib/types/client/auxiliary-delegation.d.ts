/**
 * Which plane owns naming, auto review and timeline reports.
 *
 * On a Host that ships the official `ctx.auxiliaryModel` service those three
 * capabilities belong to the official plane, this plugin's own rows withdraw, and
 * their settings cards would offer a route nothing reads. The Host answers that
 * question on its `capabilities` endpoint (`auxiliaryDelegation`), which is
 * addressable over the same origin — the client has to ask even when its own RPC
 * connection is not wired yet. The `tools` answer used to carry a `status` block
 * too, so that shape stays readable for a Host that only reports it there.
 *
 * @module
 */
/** What the Host says about its auxiliary-model plane. */
export interface AuxiliaryDelegationStatus {
    /** `official` when the Host's own service owns the tasks; `plugin` when this row does. */
    readonly state?: 'official' | 'plugin';
    /** Set when the official plane exists but the migration did not settle. */
    readonly migrationFailed?: boolean;
    readonly compactionWholeWindow?: boolean;
}
/** Endpoint the Host serves the plugin's own RPC on. */
export declare const AUXILIARY_DELEGATION_PATH = "/api/plugin-rpc/model-switch";
/** How many reads one mount may spend before the baked-in default stands. */
export declare const AUXILIARY_DELEGATION_ATTEMPTS = 4;
/** Delay between two reads; a Host torn down and rebuilt answers on a later attempt. */
export declare const AUXILIARY_DELEGATION_RETRY_MS = 1500;
/**
 * Read the plane owner out of one `tools` answer.
 * @param value - the RPC value, untrusted.
 * @returns the decoded status, or undefined when the answer carries none.
 */
export declare function decodeAuxiliaryDelegation(value: unknown): AuxiliaryDelegationStatus | undefined;
/** One read's dependencies, injected so a test never touches the network. */
export interface AuxiliaryDelegationRequest {
    readonly signal?: AbortSignal;
    /** Fetch implementation; the browser default in production. */
    readonly fetch?: typeof fetch;
}
/**
 * Read the plane owner once over the same-origin RPC.
 *
 * A refused or unparsable answer is `undefined`, never a thrown error: the caller
 * keeps its baked-in default, which is what an unreachable Host deserves.
 * @param request - the abort signal and fetch implementation to use.
 * @returns the decoded status, or undefined when the read produced none.
 */
/** One read's outcome, including whether the Host answered at all. */
export interface AuxiliaryDelegationRead {
    /** The decoded status, when the answer carried one. */
    readonly status?: AuxiliaryDelegationStatus;
    /** False when the request itself never completed: nothing is listening there. */
    readonly reachable: boolean;
}
export declare function readAuxiliaryDelegationOnce(request?: AuxiliaryDelegationRequest): Promise<AuxiliaryDelegationRead>;
/**
 * Read the plane owner, retrying a Host that is still coming up.
 *
 * The settings page can mount before the Host finished composing this plugin, and
 * a single read then answers nothing at all — which would leave the three
 * delegated cards visible on a Host where they offer a setting nothing reads.
 * @param options - attempts, delay, and the read's own dependencies.
 * @returns the first decoded status, or undefined when every attempt failed.
 */
export declare function probeAuxiliaryDelegation(options?: {
    readonly attempts?: number;
    readonly delayMs?: number;
    readonly signal?: AbortSignal;
    readonly fetch?: typeof fetch;
    /** Wait between attempts; injected so a test does not sleep. */
    readonly wait?: (ms: number, signal?: AbortSignal) => Promise<void>;
}): Promise<AuxiliaryDelegationStatus | undefined>;
