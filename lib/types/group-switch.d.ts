/**
 * The group switcher's view: which groups a provider offers, which one the
 * session runs, and whether a switch would be unsafe right now.
 *
 * Switching is refused when the session's measured context already reaches the
 * target group's compaction threshold. Without that guard a switch would hand
 * the engine a window smaller than the history it already holds, and the next
 * step would either overflow the model or start a compaction the user did not
 * ask for. The user compacts first, then switches.
 *
 * All functions here are pure so the rule can be tested without a host.
 * @module
 */
import { type ProviderGroupExtras, type ProviderGroups } from './provider-group.js';
import { type EnginePressurePolicy, type RouteCapacity } from './context-window-sync.js';
/** Why one target group cannot be selected right now. */
export type GroupSwitchBlock = 'already-active' | 'no-window' | 'over-threshold';
/** One selectable group. */
export interface GroupOption {
    readonly id: string;
    /** Shown in the switcher; falls back to the id. */
    readonly label: string;
    /** Whether this is the group the session currently runs. */
    readonly active: boolean;
    /** The group's narrowing window when it differs from the main route capacity. */
    readonly windowTokens?: number | undefined;
    /** Absent when the group can be selected. */
    readonly blocked?: GroupSwitchBlock | undefined;
}
/** The complete switcher payload the host computes for one session. */
export interface GroupSwitchView {
    readonly provider: string;
    /** The group the session runs; `''` is the provider's default group. */
    readonly activeId: string;
    readonly groups: readonly GroupOption[];
}
/** Settings this view needs; structurally a subset of the host settings. */
export interface GroupSwitchSettings {
    readonly providerGroups?: ProviderGroups;
    readonly providerGroupExtras?: ProviderGroupExtras;
    readonly sessionGroupPins?: Readonly<Record<string, {
        readonly provider: string;
        readonly groupId: string;
    }>>;
}
/** Pressure fraction the official compaction engine uses by default. */
export declare const GROUP_SWITCH_THRESHOLD_RATIO: number;
/**
 * Build the switcher view for one session.
 *
 * @param settings - live Model Switch settings.
 * @param provider - the session's provider; blank yields an empty view.
 * @param sessionId - the session whose pin decides the active group.
 * @param mainCapacity - the session route's own adapter capacity, when known.
 * @param compactCapacity - resolves a group's compaction-model capacity, when known.
 * @param usedTokens - the session's measured context, when known.
 * @param policy - the merged engine policy for the priced route; the official
 * defaults stand in when the caller cannot read the compaction row's config.
 * @returns the groups to list, with a block reason on any unsafe target.
 */
export declare function groupSwitchView(settings: GroupSwitchSettings | undefined, provider: string, sessionId: string | undefined, mainCapacity: RouteCapacity | undefined, compactCapacity: (groupId: string) => RouteCapacity | undefined, usedTokens: number | undefined, policy?: EnginePressurePolicy): GroupSwitchView;
/**
 * Whether a switch to one group must be refused.
 *
 * Kept separate from {@link groupSwitchView} so the caller can re-check right
 * before writing the pin: a measurement taken when the menu opened may be stale
 * by the time the user clicks.
 * @param view - the view computed for this session.
 * @param groupId - the group being selected.
 * @returns the block reason, or undefined when the switch may proceed.
 */
export declare function switchBlockOf(view: GroupSwitchView, groupId: string): GroupSwitchBlock | undefined;
