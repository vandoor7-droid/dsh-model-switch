/**
 * The global-group switch view: what a session can switch to, and why not.
 *
 * One row is the session's own default (the blank id, back to the provider's
 * default group), one row per configured global group. A group whose route is
 * not registered is listed as unavailable with the reason the runtime reports,
 * so a broken seam is visible instead of being a switch that silently does
 * nothing. A group whose declared window is already below the session's
 * measured context is blocked until the session is compacted.
 *
 * The pure function is browser-safe and shared with the client; the host
 * wrapper adds the live facts (measured tokens, route state, capacities).
 *
 * @module
 */
import type { Context } from '@deepseek-ai/cordis';
import { type ConfigGroup, type SessionGroupHome } from './config-group.js';
import type { GroupProviderRuntime } from './twin-adapter.js';
import type { ModelSwitchSettings } from './host-settings.js';
import type { EffectiveContextPlan } from './context-window-sync.js';
/** Why one row cannot be chosen right now. */
export type GroupSwitchBlock = 'already-active' | 'over-threshold' | 'unavailable' | 'no-window';
/** One switchable row. */
export interface GroupOption {
    /** Blank for the session's default; otherwise the global group id. */
    readonly id: string;
    /** Display name; blank on the default row. */
    readonly label: string;
    readonly active: boolean;
    /** The window the group declares for its main model, when it declares one. */
    readonly windowTokens?: number;
    readonly blocked?: GroupSwitchBlock;
    /** Human-readable detail for a block, e.g. why a route is unavailable. */
    readonly detail?: string;
    /** The source provider the group's main model belongs to, when it pins one. */
    readonly mainProvider?: string;
    /** The source model id the group runs, when it pins one. */
    readonly mainModel?: string;
}
/** The whole menu for one session. */
export interface GroupSwitchView {
    /** The provider the session currently runs; a group route while it is in a group. */
    readonly provider: string;
    readonly activeId: string;
    readonly groups: readonly GroupOption[];
    /** Host-priced effective window and trigger for this session, when available. */
    readonly effective?: EffectiveContextPlan | undefined;
    /** Label of the current default global group (shown on the automatic row), '' when none. */
    readonly autoGroupLabel?: string;
}
/** The settings slice the pure view reads. */
export interface ConfigGroupSwitchSettings {
    readonly configGroups?: readonly ConfigGroup[] | undefined;
    readonly configGroupsEnabled?: boolean | undefined;
    readonly defaultConfigGroupId?: string | undefined;
    readonly sessionGroupState?: Readonly<Record<string, {
        readonly groupId: string;
        readonly home?: SessionGroupHome;
    }>> | undefined;
}
/** What a group's route declares, as far as the pure view is concerned. */
export interface GroupWindow {
    readonly contextWindow: number;
    readonly thresholdTokens: number;
}
/** The live facts the pure view cannot read itself. */
export interface ConfigGroupSwitchInput {
    /** The provider the session runs (a group route while it is in a group). */
    readonly provider: string;
    readonly sessionId?: string | undefined;
    /** The session's measured context, when the Host can price it. */
    readonly usedTokens?: number | undefined;
    readonly windowOf?: ((groupId: string) => GroupWindow | undefined) | undefined;
    /** Why one group's route is unavailable, when it is. */
    readonly unavailableOf?: ((groupId: string) => string | undefined) | undefined;
}
/**
 * The group a session is in: its provider's group route when it runs on one,
 * else the group its stored state names when that group pins no main model
 * (entering such a group only swaps capability routes), else the default.
 */
export declare function activeGroupId(settings: ConfigGroupSwitchSettings | undefined, provider: string, sessionId?: string): string;
/** Build one session's menu. */
export declare function configGroupSwitchView(settings: ConfigGroupSwitchSettings | undefined, input: ConfigGroupSwitchInput): GroupSwitchView;
/**
 * Merge the Host menu with the menu the client can build by itself.
 *
 * The Host prices a switch, so its rows win: they carry the window, the block
 * and the route availability. Its snapshot can still predate a settings write —
 * a group saved a moment ago is absent there — so a row only the local view
 * knows is kept rather than dropped. Without this, a group saved a moment ago
 * could stay missing from the composer menu until a remount.
 * @param host - the Host answer, when one arrived.
 * @param local - the answer built from the client settings, always at least the default row.
 * @returns the union, or whichever side exists.
 */
export declare function mergeSwitchViews(host: GroupSwitchView | undefined, local: GroupSwitchView | undefined): GroupSwitchView | undefined;
/** What one request body may carry. */
export interface ConfigGroupSwitchRequest {
    readonly sessionId?: unknown;
    readonly provider?: unknown;
}
/**
 * Answer one `groups` request from the Host.
 * @param ctx - the Host context.
 * @param settings - live Model Switch settings.
 * @param runtime - the group-route registry.
 * @param request - the untrusted request body.
 * @returns the menu, priced against the session's live state.
 */
export declare function answerConfigGroupView(ctx: Context, settings: ModelSwitchSettings | undefined, runtime: GroupProviderRuntime, request: unknown): Promise<GroupSwitchView>;
