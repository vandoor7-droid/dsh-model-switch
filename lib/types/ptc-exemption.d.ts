export declare const PTC_STRIP_AVAILABLE: boolean;
export interface PtcAnalysisOptions {
    readonly allowlist: readonly string[];
    readonly trustedNames?: ReadonlySet<string>;
    readonly trustedFunctions?: ReadonlySet<string>;
    readonly isUserSourced?: (value: string) => boolean;
}
export type TopLevelKind = 'const' | 'let' | 'var' | 'func';
export interface PtcAnalysis {
    readonly verdict: 'exempt' | 'review';
    readonly reason: string;
    readonly declared: readonly string[];
    readonly functions: readonly string[];
    readonly declaredKinds: Readonly<Record<string, TopLevelKind>>;
    readonly toolNames: readonly string[];
    readonly outerReads: readonly string[];
    readonly callsOuterFunction: boolean;
    readonly referencesOuter: boolean;
    readonly writesOuter: boolean;
    readonly mutatesOuter: boolean;
    readonly dynamic: boolean;
    readonly zeroOuterWrite: boolean;
}
export declare const PTC_ELIGIBLE: ReadonlySet<string>;
export declare const PTC_NETWORK_TOOLS: ReadonlySet<string>;
/**
 * Shared runtime/static network argument rule: the query/url/location values must
 * be non-empty strings and each must occur verbatim in a user message (`isUserSourced`).
 */
export declare function networkCallArgumentsAllowed(tool: string, args: unknown, allowlist: readonly string[], isUserSourced: (value: string) => boolean): boolean;
/** Runtime inner-call guard predicate for calls belonging to a plugin-exempted root `run_code`. */
export declare function isPtcInnerCallAllowed(tool: string, args: unknown, allowlist: readonly string[], isUserSourced: (value: string) => boolean): boolean;
/**
 * Analyze one `run_code` program body. Never throws on malformed user/model source:
 * any parse/type-strip failure or unsupported construct yields `verdict: 'review'`.
 * Even when `verdict` is `'review'`, `declared`, `declaredKinds` and `zeroOuterWrite`
 * are populated as best-effort facts for the cross-turn trust engine.
 */
export declare function analyzePtcProgram(code: unknown, options: PtcAnalysisOptions): PtcAnalysis;
/** Root-run_code exemption outcome, including per-response ordering context. */
export declare function evaluatePtcRootCandidate(code: unknown, options: PtcAnalysisOptions & {
    readonly earlierFailureOrPending?: boolean;
}): PtcAnalysis & {
    readonly exempt: boolean;
};
