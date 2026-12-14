/**
 * Provider configuration groups: per-provider presets for the compaction,
 * auto-review, session-naming, subagent, memory-distillation, vision, and Timeline
 * report routes.
 *
 * A group is a DERIVED policy, not a write: `src/session-route.ts` resolves the
 * routes one session should use from its own provider plus this stored table, so
 * switching a session's provider never rewrites deployment-wide settings and two
 * sessions on different providers cannot overwrite each other. The field names
 * below are the flat settings field names a group pins, which keeps the stored
 * shape identical across releases.
 *
 * All functions here are pure and never throw on malformed storage.
 */
/** Flat settings fields a provider group carries across all capabilities. */
export type ProviderGroupRouteField = 'compactProvider' | 'compactModel' | 'autoReviewProvider' | 'autoReviewModel' | 'subagentProvider' | 'subagentModel' | 'subagentReasoningEffort' | 'titleProvider' | 'titleModel' | 'memoryProvider' | 'memoryModel' | 'memoryReasoningEffort' | 'visionProvider' | 'visionModel' | 'timelineReportProvider' | 'timelineReportModel' | 'timelineReportReasoningEffort';
/** Stored entry: the owning provider, its group identity, plus every route field; '' means the capability stays at its default. */
export interface ProviderGroupEntry {
    provider: string;
    /**
     * Group identity within the provider; absent or '' is the provider's default group.
     *
     * Optional on purpose: every entry written before multiple groups existed
     * has no `groupId`, and readers treat that as the default group, so nothing
     * needs a migration step.
     */
    groupId?: string;
    /** Human-facing group name; absent or '' falls back to the group id. */
    label?: string;
    compactProvider: string;
    compactModel: string;
    autoReviewProvider: string;
    autoReviewModel: string;
    subagentProvider: string;
    subagentModel: string;
    subagentReasoningEffort: string;
    titleProvider: string;
    titleModel: string;
    /** Distillation route for the memory plugin; '' keeps that plugin's own default. */
    memoryProvider: string;
    memoryModel: string;
    /** Distillation reasoning effort; '' keeps the memory plugin's auto resolution. */
    memoryReasoningEffort: string;
    /** Vision backend route for dsh-vision-router; '' keeps that plugin's own chain. */
    visionProvider: string;
    visionModel: string;
    /** Report route for the official Timeline plugin; '' keeps the conversation route. */
    timelineReportProvider: string;
    timelineReportModel: string;
    /** Report reasoning effort; '' keeps the pinned model's own default. */
    timelineReportReasoningEffort: string;
}
/** Normalized view of one provider's group; absent fields follow their default state. */
export type ProviderGroupConfig = Partial<Record<ProviderGroupRouteField, string>>;
/** Normalized provider → group map. */
export type ProviderGroups = Readonly<Record<string, ProviderGroupConfig>>;
/** Storage shape of the volatile `providerGroups` config field: one entry per provider. */
export type ProviderGroupsStorage = readonly ProviderGroupEntry[];
/**
 * Strip a raw stored value to well-formed groups; never throws. Both storage
 * shapes are accepted: the stored entry array (keys live in each entry's
 * `provider` field) and a hand-written provider → routes map (keys are the
 * providers). All-empty entries stay: they pin a provider to every default.
 * `-vision` twin groups fold into their base provider (see {@link foldTwinGroups}).
 */
export declare function normalizeProviderGroups(raw: unknown): ProviderGroups;
/** One extra (non-default) group: its routes plus the name shown in the switcher. */
export interface ProviderGroupExtra {
    readonly group: ProviderGroupConfig;
    /** Display name; '' falls back to the group id. */
    readonly label: string;
}
/** Extra groups per provider, keyed by group id; never contains the default id ''. */
export type ProviderGroupExtras = Readonly<Record<string, Readonly<Record<string, ProviderGroupExtra>>>>;
/**
 * The additional groups a provider carries, keyed by group id.
 *
 * Reads the same stored array as {@link normalizeProviderGroups}: entries with a
 * non-blank `groupId` land here, entries without one stay in the default map.
 * Never throws on malformed storage.
 * @param raw - the volatile `providerGroups` setting, in either storage shape.
 * @returns provider → group id → extra group; empty when none are stored.
 */
export declare function normalizeProviderGroupExtras(raw: unknown): ProviderGroupExtras;
/**
 * The base provider id a dsh-vision-router twin route resolves to.
 *
 * dsh-vision-router materializes a `${provider}-vision` twin route for every
 * enabled text provider (its own sync skips ids ending in `-vision`), and a
 * session with vision on runs on that twin. Groups are keyed by the base
 * provider: one group per provider whether vision is on or off.
 * @param provider - the provider id a session or the deployment default names.
 * @returns the base id (one trailing `-vision` stripped when the rest is non-empty), else the input unchanged.
 */
export declare function canonicalGroupProvider(provider: string): string;
/**
 * The saved group for a provider.
 * @returns the normalized group, or undefined when the provider has no group —
 * which is what leaves the live routes untouched during a switch.
 */
export declare function groupOf(groups: ProviderGroups | undefined, provider: string): ProviderGroupConfig | undefined;
/**
 * The saved group for a provider, resolving a vision twin to its base first.
 *
 * The base key wins over the raw twin key, which is what merges a twin group
 * into its base; the raw key stays as a fallback so a group saved under a
 * twin-only key still resolves before the stored entry is folded.
 * @param groups - the normalized provider → group map.
 * @param provider - the provider a session runs on or the deployment default names.
 * @returns the normalized group, or undefined when neither key has one.
 */
export declare function groupOfCanonical(groups: ProviderGroups | undefined, provider: string): ProviderGroupConfig | undefined;
/**
 * One provider's group by id, falling back to that provider's default group.
 *
 * A blank or unknown id resolves the default, which is what makes an
 * un-pinned session — and every session created before a switch — follow the
 * provider's default group instead of failing.
 * @param groups - the normalized provider → default group map.
 * @param extras - the normalized provider → extra groups map.
 * @param provider - the provider a session runs on.
 * @param groupId - the group the session pinned; '' or unknown means default.
 * @returns the resolved group, or undefined when the provider has none.
 */
export declare function groupOfId(groups: ProviderGroups | undefined, extras: ProviderGroupExtras | undefined, provider: string, groupId: string): ProviderGroupConfig | undefined;
/**
 * Every group id a provider exposes, the default (`''`) first.
 *
 * The composer switcher lists groups by id and persists the chosen id; `''`
 * names the default group so a user can return to it explicitly.
 * @param groups - the normalized provider → default group map.
 * @param extras - the normalized provider → extra groups map.
 * @param provider - the provider whose group ids are listed.
 * @returns the ids in stable order; `['']` when the provider has only a default.
 */
export declare function groupIdsOf(groups: ProviderGroups | undefined, extras: ProviderGroupExtras | undefined, provider: string): readonly string[];
/**
 * All groups a provider carries, default first.
 *
 * Callers that scan “what does this provider pin” (review timeouts, capability
 * pins) must see every group, not just the default.
 * @param groups - the normalized provider → default group map.
 * @param extras - the normalized provider → extra groups map.
 * @param provider - the provider being inspected.
 * @returns the default group followed by every extra group.
 */
export declare function allGroupsOf(groups: ProviderGroups | undefined, extras: ProviderGroupExtras | undefined, provider: string): readonly ProviderGroupConfig[];
/** Display name for one group id; '' or an unknown id falls back to the id itself. */
export declare function groupLabelOf(extras: ProviderGroupExtras | undefined, provider: string, groupId: string): string;
/** Longest accepted group id. */
export declare const GROUP_ID_MAX_LENGTH = 32;
/**
 * Why one proposed group id was refused.
 *
 * The default group has no id of its own, so a blank proposal is refused rather
 * than silently treated as the default: a user who wants the default group
 * selects it in the list, they do not type nothing.
 */
export type GroupIdRejection = 'blank' | 'too-long' | 'charset' | 'duplicate';
/** Outcome of one proposed group id. */
export type GroupIdCheck = {
    readonly ok: true;
    readonly id: string;
} | {
    readonly ok: false;
    readonly reason: GroupIdRejection;
};
/**
 * Trim a proposed group id; anything but a string becomes ''.
 * @param raw - the untrusted input value.
 * @returns the trimmed id, or '' when nothing usable was typed.
 */
export declare function normalizeGroupId(raw: unknown): string;
/**
 * Validate a proposed group id against the provider's existing groups.
 *
 * The id becomes part of the stored settings key and of the composer switcher's
 * option list, so it is checked before any draft exists: a blank, over-long,
 * non-ASCII-punctuation or duplicate id is reported as a reason the UI can
 * localize, never written back to be normalized later.
 * @param raw - the proposed id, as typed.
 * @param existing - group ids the provider already exposes; '' is ignored because the default group never competes.
 * @returns the canonical id to write, or why it was refused.
 */
export declare function validateGroupId(raw: unknown, existing?: readonly string[]): GroupIdCheck;
/** Storage entry for one provider's group; absent or blank route fields become ''. */
export declare function entryOf(provider: string, group: ProviderGroupConfig, groupId?: string, label?: string): ProviderGroupEntry;
/**
 * The stored entry list with one provider's group replaced (an entry) or
 * removed (undefined). Every entry is re-normalized and de-duplicated so a
 * save can never write junk back; the input is never mutated. A blank
 * provider only normalizes.
 */
export declare function withProviderGroup(storage: unknown, provider: string, group: ProviderGroupConfig | undefined): ProviderGroupsStorage;
/**
 * Write or remove one extra group, leaving the default group untouched.
 *
 * @param storage - the volatile `providerGroups` setting in either shape.
 * @param provider - the provider that owns the group.
 * @param groupId - the group id; a blank id is rejected (that is the default group).
 * @param group - the routes, or undefined to remove the group.
 * @param label - display name to store with it.
 * @returns the complete entry list, default entries first.
 */
export declare function withProviderGroupExtra(storage: unknown, provider: string, groupId: string, group: ProviderGroupConfig | undefined, label?: string): ProviderGroupsStorage;
