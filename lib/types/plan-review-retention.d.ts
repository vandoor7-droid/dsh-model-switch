import type { Context } from '@deepseek-ai/cordis';
export declare const name = "model-switch-plan-review";
export declare const inject: string[];
export declare const PLAN_REVIEW_PENDING = "PLAN_REVIEW_PENDING";
export declare const DUPLICATE_MESSAGE = "exit_plan_mode is unavailable while the user is reviewing the previously submitted plan. Do not resubmit it; wait for the user's approval or feedback.";
export declare const PENDING_ACK = "Plan submitted to the user for review. The review is still pending; this is not an approval or a rejection. Do not call exit_plan_mode again. Wait for the approval or feedback delivered in a later message.";
export declare const PENDING_NOTICE_TEXT = "The plan was submitted to the user for review and the review card is still pending. The user is reviewing it now. Do not call exit_plan_mode again or resubmit the plan while this review is pending; wait for the user's approval or feedback, which will arrive in a later message. Continue only read-only work that does not change the plan.";
export declare const APPROVED_TEXT = "Plan approved by the user. Plan mode is exiting or has exited. Execute the approved plan starting with your next step. Do not submit that plan for review again.";
export declare const REJECTED_PREFIX = "The user chose to keep planning. Plan mode remains active; revise the plan and present the revised plan for review when ready.";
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
/** Structural compatibility with the official asking waterfall. */
export declare function isPlanReviewRequest(request: any, review: Pick<Review, 'agent' | 'parentCallId'>): boolean;
/** Extract only the review verdict; free-form feedback is never logged. */
export declare function reviewAnswer(raw: RawAnswer | undefined): {
    verdict: 'approved' | 'rejected';
    feedback: string;
} | undefined;
/** Install the standalone host row. Returns an idempotent disposer for tests/unload. */
export declare function installPlanReviewRetention(ctx: Context): () => void;
export declare function apply(ctx: Context): void;
export {};
