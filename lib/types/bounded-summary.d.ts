/**
 * Keep summary requests within both DSH's and pi-ai's independent context
 * fitters. The latter estimates 3.5 characters/token, not DSH's four, and
 * reserves a further 4096 tokens / 15%. Never raise an adapter's cap.
 */
type SummaryMessage = {
    readonly role: string;
    readonly content?: readonly unknown[];
    readonly [key: string]: unknown;
};
export interface BoundedSummaryInput {
    readonly messages: readonly SummaryMessage[];
    readonly inputTokens: number;
    readonly tools?: readonly unknown[];
    readonly [key: string]: unknown;
}
type SummaryResult = {
    readonly summary: readonly unknown[];
};
/** Conservative envelope price, including tool schemas and message metadata. */
export declare function summaryInputTokens(messages: readonly SummaryMessage[], tools?: readonly unknown[]): number;
/** Allow both native fitters, plus summary instruction and serializer overhead. */
export declare function summaryInputBudget(window: number, cap: number): number;
/**
 * Recursively compact balanced user-turn batches before native checkpoint
 * commit. All non-system messages are included once, in order; the system
 * head is replayed each time and the previous summary is merged forward.
 * Only a single oversized plain user text message can be split; tool call
 * exchanges are never cut. If a bounded batch cannot be made, fail before
 * committing a checkpoint rather than silently omitting history.
 */
export declare function summarizeBounded<T extends SummaryResult>(input: BoundedSummaryInput, window: number, cap: number, summarize: (batch: BoundedSummaryInput) => Promise<T>, signal?: AbortSignal): Promise<T>;
export {};
