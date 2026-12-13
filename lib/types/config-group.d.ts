/**
 * Global configuration groups.
 *
 * A group is a complete, deployment-wide route set that no single provider
 * owns: the main model a session runs on plus the capability routes
 * (compaction, auto-review, subagent, naming, memory, vision) that session
 * should use while it runs on that group. Every real provider keeps exactly
 * one group of its own — its flat `providerGroups` default entry — and a
 * session that names no group runs on that one.
 *
 * Everything here is pure and browser-safe (no host-only imports), so the
 * settings page, the switcher and the host runtime share one definition.
 * Nothing throws on malformed storage.
 *
 * @module
 */
import { type ProviderGroupRouteField } from './provider-group.js';
/** Report-route fields a global group adds on top of the frozen provider-group list. */
export declare const TIMELINE_REPORT_FIELDS: readonly ["timelineReportProvider", "timelineReportModel", "timelineReportReasoningEffort"];
/** One of those extra fields. */
export type TimelineReportRouteField = typeof TIMELINE_REPORT_FIELDS[number];
/**
 * Route fields one global group carries.
 *
 * The frozen per-provider list plus the report route: the per-provider groups are
 * feature-frozen, so the new fields exist only here and never widen that module.
 */
export type ConfigGroupRouteField = ProviderGroupRouteField | TimelineReportRouteField;
/** Route values of one global group. */
export type ConfigGroupRoutes = Partial<Record<ConfigGroupRouteField, string>>;
/** Longest accepted group id; the frozen provider-group rule, restated for the settings editor. */
export declare const CONFIG_GROUP_ID_MAX_LENGTH = 32;
/** One group's main model; both halves must be present for the group to pin one. */
export interface ConfigGroupMain {
    readonly provider: string;
    readonly model: string;
    readonly reasoningEffort?: string;
}
/** One normalized global group. */
export interface ConfigGroup {
    readonly groupId: string;
    /** Display name; '' falls back to the id. */
    readonly label: string;
    /** Absent when the group pins no main model: entering it keeps the session's current one. */
    readonly main: ConfigGroupMain | undefined;
    /** Capability routes; absent fields keep each capability's own default. */
    readonly routes: ConfigGroupRoutes;
    /** Explicit effective window; absent derives min(main model, compaction model). */
    readonly contextWindow?: number;
    /** Explicit output cap; absent derives the window's tier. */
    readonly maxOutputTokens?: number;
}
/** Stored form of one group; '' and 0 mean "not set". */
export interface ConfigGroupEntry {
    groupId: string;
    label: string;
    mainProvider: string;
    mainModel: string;
    mainReasoningEffort: string;
    compactProvider: string;
    compactModel: string;
    autoReviewProvider: string;
    autoReviewModel: string;
    subagentProvider: string;
    subagentModel: string;
    subagentReasoningEffort: string;
    titleProvider: string;
    titleModel: string;
    memoryProvider: string;
    memoryModel: string;
    memoryReasoningEffort: string;
    visionProvider: string;
    visionModel: string;
    timelineReportProvider: string;
    timelineReportModel: string;
    timelineReportReasoningEffort: string;
    contextWindow: number;
    maxOutputTokens: number;
}
/**
 * Strip a raw stored value to well-formed groups, in stored order.
 *
 * Entries without a usable id are dropped rather than repaired: a group id
 * names a provider route, so a malformed one must never reach the registry.
 * The first entry wins when an id repeats.
 */
export declare function normalizeConfigGroups(raw: unknown): readonly ConfigGroup[];
/** One group by id; undefined when no such group is configured. */
export declare function configGroupOf(groups: readonly ConfigGroup[] | undefined, groupId: string): ConfigGroup | undefined;
/** Every configured group id, in stored order. */
export declare function configGroupIds(groups: readonly ConfigGroup[] | undefined): readonly string[];
/** Storage entry for one group; absent fields become '' and 0. */
export declare function configGroupEntryOf(group: ConfigGroup): ConfigGroupEntry;
/**
 * The stored entry list with one group replaced in place, appended when it is
 * new, or removed when `group` is undefined. Every other entry is re-emitted
 * normalized and de-duplicated, in its original order; the input is never
 * mutated. A group whose own id is unusable is dropped rather than stored.
 */
export declare function withConfigGroup(storage: unknown, groupId: string, group: ConfigGroup | undefined): readonly ConfigGroupEntry[];
/** Why one proposed group id was refused. */
export type ConfigGroupIdRejection = 'blank' | 'too-long' | 'charset' | 'duplicate' | 'reserved';
/** Outcome of one proposed group id. */
export type ConfigGroupIdCheck = {
    readonly ok: true;
    readonly id: string;
} | {
    readonly ok: false;
    readonly reason: ConfigGroupIdRejection;
};
/**
 * Validate a proposed group id: the frozen provider-group rules plus the
 * reserved `-vision` suffix. `existing` is every id already configured.
 */
export declare function validateConfigGroupId(raw: unknown, existing?: readonly string[]): ConfigGroupIdCheck;
/** How many session group states one settings file keeps. */
export declare const SESSION_GROUP_STATE_LIMIT = 256;
/** The main model a session leaves behind when it enters a group, restored when it leaves. */
export interface SessionGroupHome {
    readonly provider: string;
    readonly model: string;
    readonly reasoningEffort?: string;
}
/** One session's desired group; `groupId: ''` means "leave the group and restore `home`". */
export interface SessionGroupState {
    readonly groupId: string;
    readonly home?: SessionGroupHome;
}
/** Stored form of one session's group state. */
export interface SessionGroupStateEntry {
    session: string;
    groupId: string;
    homeProvider: string;
    homeModel: string;
    homeReasoningEffort: string;
}
/**
 * Strip raw session states to well-formed entries, keyed by session id; the
 * last entry wins when a session repeats. Never throws.
 */
export declare function normalizeSessionGroupState(raw: unknown): Readonly<Record<string, SessionGroupState>>;
/**
 * One session's state list with that session replaced, or removed when it
 * would say nothing. Unrelated sessions keep their order; the input is never
 * mutated, and the oldest entries are dropped past the limit.
 *
 * An omitted `home` keeps the one already stored: a session that leaves its
 * group restores the model it had before it entered, and a session that moves
 * to another group keeps that same model. A given home replaces it.
 */
export declare function withSessionGroupState(raw: unknown, session: string, groupId: string, home?: SessionGroupHome): readonly SessionGroupStateEntry[];
/**
 * One session's state list without that session, home included: what releasing
 * a session's stored group does. Every other session keeps its order, and the
 * input is never mutated.
 */
export declare function dropSessionGroupState(raw: unknown, session: string): readonly SessionGroupStateEntry[];
