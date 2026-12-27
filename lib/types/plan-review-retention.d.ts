import type { Context } from '@deepseek-ai/cordis';
export declare const name = "model-switch-plan-review";
export declare const inject: string[];
export declare const PLAN_REVIEW_PENDING = "PLAN_REVIEW_PENDING";
export declare const DUPLICATE_MESSAGE = "exit_plan_mode is unavailable while the user is reviewing the previously submitted plan. Do not resubmit it; wait for the user's approval or feedback.";
export declare const PENDING_ACK = "Plan submitted to the user for review. The review is still pending; this is not an approval or a rejection. Do not call exit_plan_mode again. Wait for the approval or feedback delivered in a later message.";
export declare const PENDING_NOTICE_TEXT = "The plan was submitted to the user for review and the review card is still pending. The user is reviewing it now. Do not call exit_plan_mode again or resubmit the plan while this review is pending; wait for the user's approval or feedback, which will arrive in a later message. Continue only read-only work that does not change the plan.";
export declare const APPROVED_TEXT = "Plan approved by the user. Plan mode is exiting or has exited. Execute the approved plan starting with your next step. Do not submit that plan for review again.";
export declare const REJECTED_PREFIX = "The user chose to keep planning. Plan mode remains active; revise the plan and present the revised plan for review when ready.";
/**
 * How long the retained path waits for the official execution to settle before
 * it narrates an already observed decision itself.
 *
 * A detached execution can outlive every hook that would finalize it (the
 * nested PTC program that owned the call may never settle). The decision is
 * already the user's, so it must reach the model either way; this is the bound
 * on waiting for the official path to do it.
 */
export declare const DECISION_DELIVERY_TIMEOUT_MS = 3000;
/** The question id the official plan mode asks and answers under. */
export declare const REVIEW_ID = "plan-review";
/** The approve label the official plan mode declares. */
export declare const DEFAULT_APPROVE_LABEL = "Approve";
type RawAnswer = {
    answers?: readonly {
        id?: string;
        selected?: readonly string[];
        custom?: string;
    }[];
};
type AgentLike = {
    status?: string;
    session: {
        id?: string;
    };
    steer(message: unknown): void;
    followup(message: unknown): void;
};
type ReviewState = 'opening' | 'pending' | 'deciding' | 'approved' | 'rejected' | 'dismissed' | 'cancelled' | 'failed';
type Review = {
    agent: AgentLike;
    session: object;
    parentCallId: string;
    state: ReviewState;
    controller: AbortController;
    requested: Promise<void>;
    markRequested(): void;
    noticeDelivered: boolean;
    /** The label this request declared as approving; read from its own intent, never guessed. */
    approveLabel: string;
    /** This row already answered the model with the retained acknowledgement, so a decision must be narrated to it. */
    retained: boolean;
    decision?: 'approved' | 'rejected';
    feedback?: string;
    raw?: RawAnswer;
    settled: boolean;
};
export interface PlanReviewRetentionEntry {
    readonly at: string;
    readonly sessionId: string | null;
    readonly parentCallId: string;
    readonly outcome: string;
    readonly detail?: string;
}
export declare const PLAN_REVIEW_HISTORY_LIMIT = 16;
export declare const planReviewRetentionStatus: {
    active: boolean;
    opening: number;
    pending: number;
    approved: number;
    rejected: number;
    dismissed: number;
    blocked: number;
    last: PlanReviewRetentionEntry[];
};
export declare function resetPlanReviewRetentionStatus(): void;
/**
 * A failure label that never carries the failure's free-form text.
 *
 * The official rejection error embeds the user's own feedback in its message,
 * and this status object is published through the plugin diagnostics endpoint.
 * Only the machine-readable name and code may travel there.
 * @param value - a thrown value or an official tool error envelope.
 * @returns a short `name/code` label, or `error` when neither is present.
 */
export declare function failureLabel(value: unknown): string;
/** Structural compatibility with the official asking waterfall. */
export declare function isPlanReviewRequest(request: any, review: Pick<Review, 'agent' | 'parentCallId'>): boolean;
/**
 * Read the review verdict exactly the way the official plan-mode execute step does.
 *
 * That rule is the contract every review UI answers under: a rejecting answer
 * arrives either as the decline label **or as free-form feedback alone**
 * (`selected: []` plus `custom`), and only one selected approve label **without**
 * any custom text approves. Requiring exactly one selected label therefore
 * dropped a typed rejection on the floor: the decision was never recorded, the
 * retained review was finalized as dismissed, and the model was never told
 * anything.
 *
 * @param raw - the answer batch the asking waterfall resolved with.
 * @param approveLabel - the label this request declared as approving.
 * @returns the verdict, with the user's feedback when they typed any.
 */
export declare function reviewAnswer(raw: RawAnswer | undefined, approveLabel?: string): {
    verdict: 'approved' | 'rejected';
    feedback: string;
};
/** Knobs a test (or a deployment) may tighten; production uses the exported defaults. */
export interface PlanReviewRetentionOptions {
    /** Bound on waiting for the official execution to settle before narrating an observed decision. */
    decisionDeliveryTimeoutMs?: number;
}
/** Install the standalone host row. Returns an idempotent disposer for tests/unload. */
export declare function installPlanReviewRetention(ctx: Context, options?: PlanReviewRetentionOptions): () => void;
export declare function apply(ctx: Context): void;
export {};
