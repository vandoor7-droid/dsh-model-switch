/**
 * Cross-turn trust ledger for PTC `run_code` exemption.
 *
 * Pure state machine keyed by Session id; never touches runtime bindings. Only
 * top-level names produced by plugin-exempted segments are ever promoted to
 * `trusted`; non-exempt ordinary code downgrades them unless it is provably
 * zero-outer-write with only fresh top-level `const` additions.
 */
export type TrustedKind = 'data' | 'function';
export interface PendingSegment {
    readonly rootKey: string;
    readonly exempt: boolean;
    readonly declared: readonly string[];
    readonly declaredKinds: Readonly<Record<string, string>>;
    readonly functions: readonly string[];
    readonly zeroOuterWrite: boolean;
}
export interface TrustView {
    readonly trustedNames: ReadonlySet<string>;
    readonly trustedFunctions: ReadonlySet<string>;
}
export declare class PtcTrustStore {
    private readonly sessions;
    private resetCount;
    get resets(): number;
    private state;
    view(sessionId: string): TrustView;
    beginRoot(sessionId: string, rootKey: string, segment: PendingSegment): void;
    /** True when any earlier root call of the same response did not complete with `isError: false`. */
    hasIncompleteOrFailedEarlier(sessionId: string, earlierRootKeys: readonly string[]): boolean;
    /** Settle one finished root `run_code` from its `tools/result` `isError` flag. */
    settle(sessionId: string, rootKey: string, isError: boolean, fallback?: PendingSegment): void;
    resetAll(): void;
    resetSession(sessionId: string): void;
    /** Clear trust on PTC environment invalidation; count resets. */
    stateLost(sessionId: string): void;
}
