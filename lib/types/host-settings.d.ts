import type { Volatile } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
import { type SessionGroupPin, type SessionGroupPinEntry } from './session-pin.js';
import { type ProviderGroupEntry, type ProviderGroupExtras, type ProviderGroups } from './provider-group.js';
import { type ConfigGroup, type ConfigGroupEntry, type SessionGroupState, type SessionGroupStateEntry } from './config-group.js';
export type SubagentMode = 'follow-main' | 'fixed';
/** Resolved live values consumed by Model Switch. */
export interface ModelSwitchSettings {
    /** Read-only projection: the official auxiliary-model plane owns the three tasks. */
    auxiliaryDelegated?: boolean;
    /** UI-only projection of the host pressure generation. */
    compactionWholeWindow?: boolean;
    subagentMode: SubagentMode;
    subagentProvider?: string;
    subagentModel?: string;
    subagentReasoningEffort?: string;
    /** Reviewer provider for the Auto preset; both fields unset = follow the session model. */
    autoReviewProvider?: string;
    /** Reviewer model for the Auto preset; set together with `autoReviewProvider`. */
    autoReviewModel?: string;
    /**
     * Opt-in: pure-read tools from {@link autoReviewAllowlist} run without the Auto
     * reviewer. Absent/false keeps every call reviewed (the shipped default).
     */
    autoReviewSkipReadOnly?: boolean;
    /**
     * Tool names that skip the reviewer when {@link autoReviewSkipReadOnly} is on.
     *
     * Exact names, plus a trailing `*` pattern for tools whose name carries a
     * renameable owner (the QQ bot extension suffixes its tools with the bot's
     * name). A bare `*` is rejected by the settings editor and never matches.
     */
    autoReviewAllowlist?: readonly string[];
    /**
     * Reviewer stream idle timeout, in milliseconds, written to the reviewer
     * routes' pi-ai provider profiles (`streamIdleTimeoutMs`).
     *
     * - absent: follow the provider default (300 s) — the upstream behaviour.
     * - `0`: "cancel the timeout" — written as the upstream hard maximum
     *   (2147483647 ms ≈ 24.86 days), the closest legal value to "no timeout".
     * - otherwise: a positive finite integer, clamped to the upstream ceiling.
     *
     * The key lives on the provider profile, so it applies to every call through
     * that provider (reviewer, main chat, …), not only the reviewer.
     */
    autoReviewTimeoutMs?: number;
    /** Summarization provider for `/compact` and automatic compaction; both fields unset = official default (the conversation target). */
    compactProvider?: string;
    /** Summarization model for `/compact` and automatic compaction; set together with `compactProvider`. */
    compactModel?: string;
    /** Naming provider for automatic session titles; both fields unset = official default (the session's own logged route). */
    titleProvider?: string;
    /** Naming model for automatic session titles; set together with `titleProvider`. */
    titleModel?: string;
    /** Distillation provider for the memory plugin; both fields unset = its own default. */
    memoryProvider?: string;
    /** Distillation model for the memory plugin; set together with `memoryProvider`. */
    memoryModel?: string;
    /** Distillation reasoning effort; unset/blank keeps the memory plugin's auto resolution. */
    memoryReasoningEffort?: string;
    /** Vision backend provider for dsh-vision-router; both fields unset = that plugin's own chain. */
    visionProvider?: string;
    /** Vision backend model for dsh-vision-router; set together with `visionProvider`. */
    visionModel?: string;
    /**
     * Report provider for the official Timeline plugin's interval summaries.
     *
     * Both fields unset means a report runs on the conversation route. This is the
     * deployment-wide layer: a session's own global group and its provider's default
     * group both outrank it (see `timelineReportRouteOf`).
     */
    timelineReportProvider?: string;
    /** Report model for the official Timeline plugin; set together with `timelineReportProvider`. */
    timelineReportModel?: string;
    /** Report reasoning effort; unset/blank keeps the model's own default. */
    timelineReportReasoningEffort?: string;
    /**
     * Output budget written onto the official Timeline row's `reportMaxTokens`.
     *
     * Unset or 0 means the plugin target (8192). Timeline still clamps this to the
     * answering model's own `defaultMaxTokens`, so a larger value can never ask a
     * small model for more than it allows; it only stops a capable model from being
     * cut off at the shipped 4096.
     */
    timelineReportMaxTokens?: number;
    /**
     * Per-provider compaction/subagent/review presets, keyed by provider id; absent when no group is saved.
     *
     * Only each provider's default entry is read. Entries carrying a `groupId`
     * belong to the frozen per-provider multi-group feature and are ignored.
     */
    providerGroups?: ProviderGroups;
    /**
     * Additional (non-default) groups per provider, keyed by group id.
     * @deprecated Frozen with the per-provider multi-group feature; nothing reads it.
     */
    providerGroupExtras?: ProviderGroupExtras;
    /**
     * The group each session pinned, keyed by session id.
     * @deprecated Frozen with the per-provider multi-group feature; nothing reads or writes it.
     */
    sessionGroupPins?: Readonly<Record<string, SessionGroupPin>>;
    /**
     * Global configuration groups, in stored order; absent when none is configured.
     * Groups only select capability routes and context limits.
     */
    configGroups?: readonly ConfigGroup[];
    /** Session → manual group and supplier ownership when entering that group. */
    sessionGroupState?: Readonly<Record<string, SessionGroupState>>;
    /** Whether global groups and their routes are active; absent/true keeps them on. */
    configGroupsEnabled?: boolean;
    /** An existing group chosen live for sessions without an explicit group. */
    defaultConfigGroupId?: string;
    /**
     * Whether the effective context window is narrowed to `min(main, group compaction model)`.
     * Absent/false keeps the adapter's own window (the pre-0.6 behaviour).
     */
    contextWindowSync?: boolean;
    /**
     * Compaction headroom in tokens, replacing the official 65,536.
     *
     * The official engine triggers at `min(0.8W, W - reserved - headroom)`, and that
     * headroom is a FIXED subtraction: below roughly a 330k window it, not the 80%
     * fraction, decides the trigger, so a 200k group compacts at about half full.
     * Unset keeps the official value; the routed engine is built with this value, so
     * the card, the switcher's threshold gate and the engine all agree.
     */
    compactionHeadroomTokens?: number;
    /**
     * Derive the compaction headroom from the effective window and output reservation
     * instead of using the fixed value above. Absent/false keeps the manual value.
     */
    compactionAutoHeadroom?: boolean;
    /**
     * Output budget of the summarization call.
     *
     * The official rule is `maxTokens ?? headroomTokens`, so lowering the headroom
     * alone would also squeeze the summary. Unset keeps the official derivation.
     */
    compactionMaxTokens?: number;
}
/** One session's pinned group. */
/** Loader-owned references; every field is directly editable in the profile form. */
export interface Config {
    subagentMode: Volatile<SubagentMode>;
    subagentProvider: Volatile<string | undefined>;
    subagentModel: Volatile<string | undefined>;
    subagentReasoningEffort: Volatile<string | undefined>;
    autoReviewProvider: Volatile<string | undefined>;
    autoReviewModel: Volatile<string | undefined>;
    /** Opt-in: skip the Auto reviewer for allowlisted pure-read tools (default off). */
    autoReviewSkipReadOnly: Volatile<boolean>;
    /** Tool names (exact, or a trailing `*` pattern) that skip the Auto reviewer. */
    autoReviewAllowlist: Volatile<readonly string[]>;
    /** Reviewer stream idle timeout in ms; 0 = cancel (upstream ceiling); absent = provider default. */
    autoReviewTimeoutMs: Volatile<number | undefined>;
    compactProvider: Volatile<string | undefined>;
    compactModel: Volatile<string | undefined>;
    titleProvider: Volatile<string | undefined>;
    titleModel: Volatile<string | undefined>;
    /** Distillation route handed to the memory plugin when it follows its default. */
    memoryProvider: Volatile<string | undefined>;
    memoryModel: Volatile<string | undefined>;
    /** Distillation reasoning effort handed to the memory plugin; blank = its auto resolution. */
    memoryReasoningEffort: Volatile<string | undefined>;
    /** Vision backend route handed to dsh-vision-router when it follows its own chain. */
    visionProvider: Volatile<string | undefined>;
    visionModel: Volatile<string | undefined>;
    /** Report route handed to the official Timeline plugin; unset keeps the conversation route. */
    timelineReportProvider: Volatile<string | undefined>;
    timelineReportModel: Volatile<string | undefined>;
    timelineReportReasoningEffort: Volatile<string | undefined>;
    /** Output budget for the official Timeline row; 0/undefined means the plugin target. */
    timelineReportMaxTokens: Volatile<number | undefined>;
    /** Saved per-provider capability groups as one entry per provider; entry route fields are '' when the capability stays at its default. Extra groups ride the same list under a non-blank groupId. */
    providerGroups: Volatile<readonly ProviderGroupEntry[]>;
    /** Session → pinned group; absent means the provider's default group. Frozen with the per-provider multi-group feature. */
    sessionGroupPins: Volatile<readonly SessionGroupPinEntry[]>;
    /** Global configuration groups, one entry per group. */
    configGroups: Volatile<readonly ConfigGroupEntry[]>;
    /** Session → desired group and the main model to restore when it leaves that group. */
    sessionGroupState: Volatile<readonly SessionGroupStateEntry[]>;
    /** Shipped default keeps global groups and their routes active. */
    configGroupsEnabled: Volatile<boolean>;
    defaultConfigGroupId: Volatile<string>;
    /** Shipped default narrows the effective window to min(main, group compaction model). */
    contextWindowSync: Volatile<boolean>;
    /** Compaction headroom in tokens; unset keeps the official 65,536. */
    compactionHeadroomTokens: Volatile<number | undefined>;
    /** Derive the headroom per session from the effective window and output reservation. */
    compactionAutoHeadroom: Volatile<boolean>;
    /** Summarization output budget; unset keeps the official `maxTokens ?? headroom` rule. */
    compactionMaxTokens: Volatile<number | undefined>;
}
/** Stored form of one session's pin. */
/**
 * Annotated rather than inferred: the nested entry schema's inferred type
 * expands to cosmokit internals (`Dict`) that cannot be named in the emitted
 * declaration, and the annotation pins the output shape to this interface.
 */
export declare const Config: z<any, Config, 'plain'>;
export declare function readConfig(config: Config): ModelSwitchSettings;
export { normalizeSessionGroupPins, withSessionGroupPin } from './session-pin.js';
export type { SessionGroupPin, SessionGroupPinEntry } from './session-pin.js';
