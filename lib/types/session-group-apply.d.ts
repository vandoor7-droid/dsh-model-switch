/**
 * Applying a session's stored group to its live agent.
 *
 * The stored state (`sessionGroupState`) is the intent; this module makes the
 * live agent match it. A session with a live agent is switched immediately
 * through the public `agent.model.select`; a cold session has no agent yet, so
 * the intent is recorded and applied the first time an agent event arrives
 * (`agent/status` or `agent/pre-step`). Hidden group routes cannot be chosen
 * through the model catalog, so this is the only path into a group.
 *
 * @module
 */
import type { Context } from '@deepseek-ai/cordis';
import type { GroupProviderRuntime } from './twin-adapter.js';
import type { ModelSwitchSettings } from './host-settings.js';
/** What one apply attempt did. */
export type GroupApplyStatus = 
/** The live agent was switched to the group's route. */
'applied'
/** No live agent: the stored intent is applied on the next agent event. */
 | 'queued'
/** The agent already runs what the state asks for. */
 | 'unchanged'
/** The state names something this Host cannot serve; `reason` says what. */
 | 'unavailable'
/** The switch would overflow the group's window; compact first. */
 | 'blocked'
/** The state names a group that is not configured. */
 | 'unknown-group';
/** One apply attempt's outcome. */
export interface GroupApplyResult {
    readonly status: GroupApplyStatus;
    readonly reason?: string;
}
/** The selection shape `agent.model.select` takes. */
export interface GroupSelection {
    readonly provider: string;
    readonly model: string;
    readonly reasoningEffort?: string;
}
/**
 * The selection one session's stored state asks for.
 * @param ctx - the Host context.
 * @param settings - live Model Switch settings.
 * @param runtime - the group-route registry.
 * @param sessionId - the session being applied.
 * @param currentProvider - the provider the agent runs right now.
 * @returns the target selection, `none` when nothing should change, or a reason.
 */
export declare function desiredSelection(ctx: Context, settings: ModelSwitchSettings | undefined, runtime: GroupProviderRuntime, sessionId: string, currentProvider: string): {
    readonly kind: 'none';
} | {
    readonly kind: 'target';
    readonly selection: GroupSelection;
} | {
    readonly kind: 'unavailable';
    readonly reason: string;
};
/**
 * Make one live agent match its stored group.
 * @param ctx - the Host context.
 * @param settings - live Model Switch settings.
 * @param runtime - the group-route registry.
 * @param agent - the live agent (or anything shaped like one).
 * @returns what happened; `unchanged` when the agent is not one this Host can switch.
 */
export declare function applyAgentGroup(ctx: Context, settings: ModelSwitchSettings | undefined, runtime: GroupProviderRuntime, agent: unknown): GroupApplyResult;
/**
 * Answer one `switch-group` request: the client has already written the
 * session's state, and this applies it to the live agent at once when there is
 * one. The block decision is re-priced here, because the session's context may
 * have grown since the menu was opened.
 * @param ctx - the Host context.
 * @param settings - live Model Switch settings.
 * @param runtime - the group-route registry.
 * @param request - the untrusted request body: `{ sessionId, groupId }`.
 * @returns what happened.
 */
export declare function answerSwitchGroup(ctx: Context, settings: ModelSwitchSettings | undefined, runtime: GroupProviderRuntime, request: unknown): Promise<GroupApplyResult>;
/** What one release attempt did. */
export type GroupReleaseStatus = 
/** The session's stored group was removed. */
'released'
/** The session had no stored group to remove. */
 | 'absent'
/** The stored group pins no main model: an ordinary provider is its normal state, so nothing was written. */
 | 'kept'
/** The state could not be read or written; `reason` says what. */
 | 'unavailable';
/** One release attempt's outcome. */
export interface GroupReleaseResult {
    readonly status: GroupReleaseStatus;
    readonly reason?: string;
}
/**
 * Forget one session's stored group.
 *
 * The official model seat cannot resolve a hidden route, so a user who picks a
 * model there has left the group without the switcher knowing. The client asks
 * for this write instead of making it: its own settings snapshot can be older
 * than the state (another window, a script or a TUI wrote it), while here the
 * read and the write are both against the live settings. Other sessions keep
 * their state; the session is also marked as having left, so a state that
 * reappears cannot be applied before the user enters a group again.
 * @param ctx - the Host context.
 * @param settings - live Model Switch settings.
 * @param request - the untrusted request body: `{ sessionId }`.
 * @returns what happened.
 */
export declare function releaseStoredGroup(ctx: Context, settings: ModelSwitchSettings | undefined, request: unknown): Promise<GroupReleaseResult>;
/**
 * Apply stored groups as agents come and go.
 *
 * Both listeners are the ones the official compaction engine already uses, so
 * they fire for every agent in the process. Applying is idempotent: an agent
 * that already matches its state is left alone.
 */
export declare function installSessionGroupApply(ctx: Context, readSettings: () => ModelSwitchSettings | undefined, runtime: GroupProviderRuntime): void;
