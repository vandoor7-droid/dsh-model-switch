import type { ProviderGroupsStorage } from './provider-group.js';
import type { SessionGroupPinEntry } from './host-settings.js';
import type { GroupSwitchView } from './config-group-view.js';
import type { ConfigGroupEntry, SessionGroupStateEntry } from './config-group.js';
export declare const MODEL_SWITCH_CONFIG_ID = "model-switch";
export declare const PROVIDERS_CONFIG_ID = "llm-providers-ui";
export interface ModelSwitchSettingsView {
    /** Read-only projection: the official auxiliary-model plane owns the three tasks. */
    auxiliaryDelegated?: boolean;
    compactionWholeWindow?: boolean;
    subagentMode: 'follow-main' | 'fixed';
    subagentProvider?: string;
    subagentModel?: string;
    subagentReasoningEffort?: string;
    autoReviewProvider?: string;
    autoReviewModel?: string;
    /** Opt-in read-only skip for the Auto reviewer; absent/false keeps every call reviewed. */
    autoReviewSkipReadOnly?: boolean;
    /** Exact tool names, or trailing-`*` patterns, that skip the reviewer when enabled. */
    autoReviewAllowlist?: readonly string[];
    compactProvider?: string;
    compactModel?: string;
    titleProvider?: string;
    titleModel?: string;
    /** Distillation route for the memory plugin; both unset means it keeps its own default. */
    memoryProvider?: string;
    memoryModel?: string;
    /** Distillation reasoning effort; unset means the memory plugin's auto resolution. */
    memoryReasoningEffort?: string;
    /** Vision backend route for dsh-vision-router; both unset means it keeps its own chain. */
    visionProvider?: string;
    visionModel?: string;
    /** Report route for the official Timeline plugin; both unset means it follows the conversation model. */
    timelineReportProvider?: string;
    timelineReportModel?: string;
    /**
     * Report reasoning effort.
     * @deprecated No longer read or written: the official Timeline row owns every
     * report control, and this plugin only decides which model answers.
     */
    timelineReportReasoningEffort?: string;
    /** Output budget written onto the official Timeline row; unset/0 means the plugin target. */
    timelineReportMaxTokens?: number;
    /** Raw saved per-provider groups; edited whole through the provider-groups card. */
    providerGroups?: ProviderGroupsStorage;
    /**
     * Whether the effective window is narrowed to `min(main, group compaction model)`.
     *
     * Absent means enabled: the settings page shows the switch on unless the stored
     * value is an explicit `false`, matching the host's own `!== false` read.
     */
    contextWindowSync?: boolean;
    /** Compaction headroom in tokens, replacing the official 65,536; unset keeps it. */
    compactionHeadroomTokens?: number;
    /** Derive the headroom from the effective window and output reservation. */
    compactionAutoHeadroom?: boolean;
    /** Summarization output budget; unset keeps the official `maxTokens ?? headroom` rule. */
    compactionMaxTokens?: number;
    /**
     * Session → pinned group; the switcher writes this and nothing else.
     * @deprecated Frozen with the per-provider multi-group feature; the switcher no longer writes it.
     */
    sessionGroupPins?: readonly SessionGroupPinEntry[];
    /** Global configuration groups, stored form; edited through the global-groups card. */
    configGroups?: readonly ConfigGroupEntry[];
    /** Session → manual group and supplier ownership when entering; the switcher writes this. */
    sessionGroupState?: readonly SessionGroupStateEntry[];
    /** Whether global groups and their routes are active; absent/true keeps them on. */
    configGroupsEnabled?: boolean;
    /** An existing group chosen live for sessions without an explicit group. */
    defaultConfigGroupId?: string;
}
/**
 * One extra (non-default) group as the settings card edits it.
 *
 * The default group keeps living in `providerGroups` (the flat entry array);
 * extras ride the same storage under a non-blank `groupId`, so a card save
 * writes one array and never splits the groups across two settings.
 */
export interface ProviderGroupExtraView {
    /** The provider that owns the group. */
    readonly provider: string;
    /** Group id within that provider; never blank. */
    readonly groupId: string;
    /** Display name; blank falls back to the id. */
    readonly label: string;
}
/**
 * The extra groups a stored table carries, in provider-then-id order.
 *
 * A blank `groupId` is the provider's default group and is skipped here: the
 * card edits that one through its own row, and listing it twice would let two
 * controls write the same entry.
 * @param storage - the raw `providerGroups` setting.
 * @returns one row per extra group; empty when none are stored.
 */
export declare function providerGroupExtrasOf(storage: readonly ProviderGroupExtraEntry[] | undefined): readonly ProviderGroupExtraView[];
/** The stored shape one extra-group row reads from. */
export interface ProviderGroupExtraEntry {
    readonly provider?: unknown;
    readonly groupId?: unknown;
    readonly label?: unknown;
}
export interface SubagentSettingsView {
    mode: 'follow-main' | 'fixed';
    provider?: string;
    model?: string;
    reasoningEffort?: string;
}
export interface CapabilityRouteView {
    provider?: string;
    model?: string;
}
/** The memory distillation route plus the reasoning effort a distillation call carries. */
export interface MemoryRouteView {
    provider?: string;
    model?: string;
    reasoningEffort?: string;
}
/** The report route plus the output budget this plugin writes onto the official row. */
/** The report row this plugin edits: the pinned pair and the official row's budget. */
export interface TimelineReportView extends CapabilityRouteView {
    maxTokens?: number;
}
/** This plugin's compaction-threshold overrides; both unset keeps official behaviour. */
export interface CompactionThresholdView {
    headroomTokens?: number | undefined;
    auto?: boolean | undefined;
    maxTokens?: number | undefined;
}
export declare const SUBAGENT_SETTINGS_FIELDS: Readonly<{
    readonly mode: "subagentMode";
    readonly provider: "subagentProvider";
    readonly model: "subagentModel";
    readonly reasoningEffort: "subagentReasoningEffort";
}>;
/** Instant Subagent header toggle. Off keeps the stored `follow-main` unset token. */
export declare function subagentModeForEnabled(enabled: boolean): SubagentSettingsView['mode'];
/** Auto-preset reviewer route; both unset means the reviewer follows the session model. */
export declare const AUTO_REVIEW_SETTINGS_FIELDS: Readonly<{
    readonly provider: "autoReviewProvider";
    readonly model: "autoReviewModel";
}>;
/** Auto-reviewer read-only skip: the switch and its allowlist are edited as one unit. */
export declare const AUTO_REVIEW_ALLOWLIST_FIELDS: Readonly<{
    readonly enabled: "autoReviewSkipReadOnly";
    readonly tools: "autoReviewAllowlist";
}>;
/** Upstream ceiling enforced by `@deepseek-ai/dsh-timeout` (MAX_TIMER_DELAY_MS). */
export declare const UPSTREAM_MAX_IDLE_TIMEOUT_MS = 2147483647;
/** One allowlist editor snapshot (switch + entries). */
export interface AutoReviewAllowlistView {
    enabled: boolean;
    tools: readonly string[];
}
/**
 * Derive the allowlist editor's value.
 *
 * An absent list means "never configured" and shows the shipped defaults; an
 * explicitly emptied list stays empty, so clearing it is not undone by a reload.
 */
export declare function deriveAutoReviewAllowlist(settings: ModelSwitchSettingsView): AutoReviewAllowlistView;
/** Compaction summarization route for `/compact` and automatic compaction; both unset means the official default (the conversation target). */
export declare const COMPACTION_SETTINGS_FIELDS: Readonly<{
    readonly provider: "compactProvider";
    readonly model: "compactModel";
}>;
/** Automatic session-title naming route; both unset means the official default (the session's own logged route). */
export declare const TITLE_SETTINGS_FIELDS: Readonly<{
    readonly provider: "titleProvider";
    readonly model: "titleModel";
}>;
/** Distillation route handed to the memory plugin when it follows its own default. */
export declare const MEMORY_SETTINGS_FIELDS: Readonly<{
    readonly provider: "memoryProvider";
    readonly model: "memoryModel";
    readonly reasoningEffort: "memoryReasoningEffort";
}>;
/** Vision backend route handed to dsh-vision-router when it follows its own chain. */
export declare const VISION_SETTINGS_FIELDS: Readonly<{
    readonly provider: "visionProvider";
    readonly model: "visionModel";
}>;
/**
 * Report route handed to the official Timeline plugin when it follows its own default.
 *
 * No reasoning effort: a report's controls belong to the official row, so this row
 * edits only the answering pair and the budget written onto that row.
 */
export declare const TIMELINE_REPORT_SETTINGS_FIELDS: Readonly<{
    readonly provider: "timelineReportProvider";
    readonly model: "timelineReportModel";
    readonly maxTokens: "timelineReportMaxTokens";
}>;
/** Compaction thresholds; both unset leaves the official 65,536 headroom in charge. */
export declare const COMPACTION_THRESHOLD_SETTINGS_FIELDS: Readonly<{
    readonly headroomTokens: "compactionHeadroomTokens";
    readonly auto: "compactionAutoHeadroom";
    readonly maxTokens: "compactionMaxTokens";
}>;
export declare function deriveSubagentSettings(settings: ModelSwitchSettingsView): SubagentSettingsView;
export declare function deriveAutoReviewSettings(settings: ModelSwitchSettingsView): CapabilityRouteView;
export declare function deriveCompactionSettings(settings: ModelSwitchSettingsView): CapabilityRouteView;
export declare function deriveTitleSettings(settings: ModelSwitchSettingsView): CapabilityRouteView;
export declare function deriveMemorySettings(settings: ModelSwitchSettingsView): MemoryRouteView;
export declare function deriveVisionSettings(settings: ModelSwitchSettingsView): CapabilityRouteView;
export declare function deriveCompactionThresholdSettings(settings: ModelSwitchSettingsView): CompactionThresholdView;
export declare function deriveTimelineReportSettings(settings: ModelSwitchSettingsView): TimelineReportView;
/** Whether both fields of a model route form a complete pair; an incomplete pair stays off. */
export declare function routePairConfigured(route: CapabilityRouteView | undefined): boolean;
/** Live reviewer counters shown beside the allowlist editor. */
export interface ReviewStatusView {
    readonly held: boolean;
    readonly allowedCalls: number;
    readonly skippedReadOnly: number;
    readonly skippedPtc?: number;
    readonly ptcBlockedInner?: number;
    readonly ptcTrustResets?: number;
    readonly ptcState?: string;
    readonly ptcReason?: string;
    readonly readOnlyFilter?: 'official' | 'plugin' | 'unavailable';
    /** Third-party `@log.li/dsh-automode` row this Host adapted, when present. */
    readonly automode?: {
        readonly route?: string | undefined;
        readonly routeSkipped?: string | undefined;
        readonly added: number;
        readonly skipped: number;
    } | undefined;
    /** Memory-plugin adapter state: whether our distillation route reached the plugin. */
    readonly primeMemory?: {
        readonly installed: boolean;
        readonly route?: string | undefined;
        readonly routeSkipped?: string | undefined;
        readonly replays?: number | undefined;
    } | undefined;
    /** Vision-plugin adapter state: whether our backend-chain head reached dsh-vision-router. */
    readonly visionRouter?: {
        readonly installed: boolean;
        readonly route?: string | undefined;
        readonly routeSkipped?: string | undefined;
        readonly replays?: number | undefined;
    } | undefined;
    /** Timeline report budget adapter: the value the official row actually carries. */
    readonly timelineReport?: {
        readonly installed: boolean;
        readonly maxTokens?: number | undefined;
        readonly wanted?: number | undefined;
        readonly routeSkipped?: string | undefined;
        readonly replays?: number | undefined;
    } | undefined;
    /** Compaction engine mounts, counted process-wide (a row reload resets a per-row count). */
    readonly compaction?: {
        readonly mounts: number;
        readonly lastMountAt?: number | undefined;
    } | undefined;
}
/**
 * Decode the reviewer counters from a `tools` RPC payload.
 * @param value - the RPC result value.
 * @returns The counters, or undefined when the Host does not report them.
 */
export declare function decodeReviewStatus(value: unknown): ReviewStatusView | undefined;
/** One tool row in the allowlist editor, as the Host reports it. */
export interface ToolCatalogRow {
    readonly name: string;
    readonly description: string;
    /** Human source label, e.g. `MCP · wincu`. */
    readonly sourceLabel: string;
    /** Repository of the providing package, when known. */
    readonly repo?: string;
    /** Whether the shipped defaults already allow it. */
    readonly recommended: boolean;
    /** Released per call (argument-dependent) rather than by name. */
    readonly conditional?: boolean;
}
/**
 * Decode the `tools` RPC payload.
 *
 * Malformed entries are skipped rather than failing the page: the catalog is a
 * convenience view over the Host's tools, and a partial list is still useful.
 *
 * @param value - the RPC result value.
 * @returns The rows, or undefined when the payload is not a catalog at all.
 */
export declare function decodeToolCatalog(value: unknown): readonly ToolCatalogRow[] | undefined;
/**
 * Decode the `groups` RPC payload into a switch view, or undefined when it does
 * not have the shape this build expects.
 *
 * A Host that predates the endpoint answers `unsupported`, and a future one may
 * add fields: the switcher then simply renders nothing rather than showing a
 * menu whose ids it cannot trust.
 * @param value - the untrusted RPC value.
 * @returns the view, or undefined for anything malformed.
 */
export declare function decodeGroupSwitchView(value: unknown): GroupSwitchView | undefined;
