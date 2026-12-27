/**
 * Hand a reviewed plan to the Host's goal domain before its review is answered.
 *
 * Goal state is owned by `@deepseek-ai/dsh-goal`: this module only drives the
 * released client remote (`ctx.remote.goals`), keeps no goal state of its own,
 * and never schedules continuation — `dsh-goal-round-driver` owns that. The
 * shape below mirrors the published remote face structurally so the plugin
 * neither imports generated client modules nor hard-requires the goal package
 * in a deployment that does not mount it.
 *
 * Goal creation is deliberately outside DSH's own goal surface ("Goal creation
 * remains outside this package"), so the published `remote.goals.create` is the
 * one seam this feature relies on; if a future Host drops it, the capability
 * reports `unsupported` instead of guessing another path.
 */
import type { PlanEventPointer } from '../plan-pointer.js';
/** Compare-and-set identity of the current goal; carried by every live view. */
export interface GoalRef {
    readonly id: string;
    readonly revision: number;
}
/** Detached live view a client reads back from the goal remote. */
export interface GoalView extends GoalRef {
    readonly phase: 'active' | 'paused' | 'blocked' | 'complete';
    readonly activation: 'armed' | 'disarmed';
}
/** Envelope every generated remote method resolves to on the wire. */
export type GoalRemoteResult<T> = {
    readonly ok: true;
    readonly value: T;
} | {
    readonly ok: false;
    readonly error: {
        readonly code: string;
        readonly message: string;
    };
};
/** The released `ctx.remote.goals` surface this feature uses. */
export interface GoalRemote {
    /** Create and arm a goal for the session's live Agent. */
    create(sessionId: string, request: {
        readonly objective: string;
    }): Promise<GoalRemoteResult<{
        readonly ref: GoalRef;
    }>>;
    /** Current goal for the session, absent before the first create and after a clear. */
    get(sessionId: string): Promise<GoalRemoteResult<GoalView | null | undefined>>;
    /** Remove the current goal; its history stays in the session log. */
    clear(sessionId: string, ref: GoalRef): Promise<GoalRemoteResult<unknown>>;
}
/** Outcome of setting a plan as the session's goal. */
export type GoalHandoff = {
    readonly kind: 'created';
    readonly ref?: GoalRef;
} | {
    readonly kind: 'replaced';
    readonly ref?: GoalRef;
}
/** The deployment mounts no goal service; the caller must not proceed. */
 | {
    readonly kind: 'unsupported';
} | {
    readonly kind: 'failed';
    readonly code?: string;
    readonly message: string;
};
/** Identity of the plan document under review, for its durable address. */
export interface PlanDocumentRef {
    /** Logged tool invocation that owns the plan; absent while only the review is pending. */
    readonly callId?: string;
    /** Browser-unique pending request identity (the review card's key). */
    readonly requestKey: string;
}
/**
 * Address the plan document exactly as the official opener does.
 *
 * @deprecated Since 0.13.2 the goal objective no longer carries this address: a
 * `dsh-resource://` plan address is resolved by the browser (ui-plan pages the
 * session log client-side), so the model could never read it, and the objective
 * already names a project file it can open. Kept for one release for callers that
 * build the address themselves; removed next minor.
 *
 * @param sessionId - the session that owns the review.
 * @param ref - logged call identity plus the pending request key.
 * @returns The plan resource address.
 */
export declare function planDocumentAddress(sessionId: string, ref: PlanDocumentRef): string;
/**
 * Cap on the objective one reviewed plan produces.
 *
 * The objective is re-injected into every goal round by the round driver, so it
 * carries a title and a pointer, never the plan's body: a body would be re-billed
 * on each round and would eventually hit a model-side length limit. The cap is
 * a safety net for the pointer text itself, not a place to fit more prose.
 */
export declare const GOAL_OBJECTIVE_LIMIT = 600;
/** Longest plan title an objective carries. */
export declare const PLAN_TITLE_LIMIT = 120;
/**
 * Longest plan body an objective carries when the log pointer is unavailable.
 *
 * The round driver re-injects the objective every round, so this is a ceiling on
 * per-round cost, not a reading limit: the truncation note names the argument that
 * still holds the whole plan, so the model can ask for the rest instead of
 * summarising a fragment.
 */
export declare const PLAN_BODY_FALLBACK_LIMIT = 4000;
/** Longest project-relative document path an objective carries. */
export declare const PLAN_PATH_LIMIT = 120;
/**
 * The project-relative document path, when it is safe to name in an objective.
 *
 * The path is validated rather than trusted: it travels into an instruction the
 * model executes, so a quote, a newline or a traversal segment would rewrite that
 * instruction. Anything unexpected drops the path and leaves the log pointer.
 * @param pointer - what the Host resolved.
 * @returns the path to name, or undefined.
 */
export declare function planPathOf(pointer: PlanEventPointer): string | undefined;
/**
 * The plan body an unreadable-pointer objective carries.
 *
 * @param plan - the reviewed plan markdown.
 * @returns the whole plan within {@link PLAN_BODY_FALLBACK_LIMIT}, or its head plus
 * a note naming where the rest still lives.
 */
export declare function planBodyFor(plan: string): string;
/**
 * The plan's title: its first non-blank line with markdown decoration removed.
 *
 * The objective needs a handle a human recognises without carrying the body,
 * which is the part the round driver would otherwise re-bill every round.
 * @param plan - the reviewed plan markdown.
 * @returns the title clipped to {@link PLAN_TITLE_LIMIT}; '' when no line has text.
 */
export declare function planTitleOf(plan: string): string;
/**
 * Build the goal objective for a reviewed plan.
 *
 * The objective names the plan and tells the model how to read it. Three shapes,
 * in order of preference: the project document written at arming time, the logged
 * plan call as a `session_event_read` fallback, and only when neither can be
 * proved the plan body itself (bounded). Two earlier shapes are deliberately not
 * used: a `dsh-resource://plan/...` address is resolved by the browser (ui-plan
 * pages the session log client-side), so the model could not read it at all; and
 * an unbounded body is re-injected into every goal round and re-billed per round.
 * @param sessionId - the session that owns the review.
 * @param ref - logged call identity plus the pending request key.
 * @param plan - the reviewed plan markdown (validated non-empty by the caller).
 * @param pointer - whether the logged plan can be read back, and at which seq.
 * @returns A bounded objective naming the plan and how to read it.
 */
export declare function goalObjectiveFor(sessionId: string, _ref: PlanDocumentRef, plan: string, pointer: PlanEventPointer): string;
/**
 * Make this plan the session's armed goal, replacing any unfinished goal.
 *
 * The objective names the plan and points at the logged call (see
 * {@link goalObjectiveFor}), because both earlier shapes failed: a
 * `dsh-resource://plan/...` address is browser-resolved and unreadable by the
 * model, while the plan's whole body is re-injected into every goal round.
 *
 * Ordering mirrors the card's own commit-then-answer rule: a refusal here keeps
 * the Plan pending instead of approving work that no goal tracks. The replace
 * path clears rather than edits so a new plan receives a fresh round budget —
 * `edit` would inherit the rounds the previous goal already spent.
 *
 * @param remote - the released goal remote, absent when no goal package is mounted.
 * @param sessionId - the session that owns both the review and the goal.
 * @param plan - the plan markdown under review (validated non-empty).
 * @param ref - the plan document identity used for its address.
 * @param pointer - whether the logged plan can be read back, and at which seq.
 * @returns Whether the goal now tracks this plan, or why it does not.
 */
export declare function setPlanAsGoal(remote: GoalRemote | undefined, sessionId: string, plan: string, ref: PlanDocumentRef, pointer: PlanEventPointer): Promise<GoalHandoff>;
/**
 * Drop a goal this card armed, when the answer it was armed for never landed.
 *
 * The order (arm, then answer) is what keeps a refused approval from leaving
 * unapproved work tracked. The reverse case exists too: the goal was armed and
 * the answer was refused terminally (another client already settled the review),
 * and the armed goal would keep driving a plan nobody approved. Best effort —
 * the refusal itself is what the human needs to see.
 * @param remote - the released goal remote, absent when no goal package is mounted.
 * @param sessionId - the session that owns the goal.
 * @param ref - the goal identity returned by {@link setPlanAsGoal}.
 * @returns whether the goal was dropped.
 */
export declare function clearArmedGoal(remote: GoalRemote | undefined, sessionId: string, ref: GoalRef | undefined): Promise<boolean>;
