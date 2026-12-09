import type { Volatile } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
import { type ProviderGroupEntry, type ProviderGroupExtras, type ProviderGroups } from './provider-group.js';
export type SubagentMode = 'follow-main' | 'fixed';
/** Resolved live values consumed by Model Switch. */
export interface ModelSwitchSettings {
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
    /** Per-provider compaction/subagent/review presets, keyed by provider id; absent when no group is saved. */
    providerGroups?: ProviderGroups;
    /** Additional (non-default) groups per provider, keyed by group id. */
    providerGroupExtras?: ProviderGroupExtras;
    /**
     * The group each session pinned, keyed by session id.
     *
     * Switching is session-local on purpose: two sessions on the same provider
     * can run different groups, and a switch never rewrites the deployment-wide
     * default that new sessions start from.
     */
    sessionGroupPins?: Readonly<Record<string, SessionGroupPin>>;
    /**
     * Whether the effective context window is narrowed to `min(main, group compaction model)`.
     * Absent/false keeps the adapter's own window (the pre-0.6 behaviour).
     */
    contextWindowSync?: boolean;
}
/** One session's pinned group. */
export interface SessionGroupPin {
    readonly provider: string;
    readonly groupId: string;
}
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
    /** Saved per-provider capability groups as one entry per provider; entry route fields are '' when the capability stays at its default. Extra groups ride the same list under a non-blank groupId. */
    providerGroups: Volatile<readonly ProviderGroupEntry[]>;
    /** Session → pinned group; absent means the provider's default group. */
    sessionGroupPins: Volatile<readonly SessionGroupPinEntry[]>;
    /** Shipped default narrows the effective window to min(main, group compaction model). */
    contextWindowSync: Volatile<boolean>;
}
/** Stored form of one session's pin. */
export interface SessionGroupPinEntry {
    session: string;
    provider: string;
    groupId: string;
}
/**
 * Annotated rather than inferred: the nested entry schema's inferred type
 * expands to cosmokit internals (`Dict`) that cannot be named in the emitted
 * declaration, and the annotation pins the output shape to this interface.
 */
export declare const Config: z<any, Config, 'plain'>;
export declare function readConfig(config: Config): ModelSwitchSettings;
/**
 * One session's pin list with that session replaced, or cleared when the group
 * is blank.
 *
 * A blank group id is the provider's default group, and pinning it explicitly
 * would be indistinguishable from having no pin — so clearing writes an absent
 * entry rather than a `groupId: ''` one.
 * @param raw - the volatile `sessionGroupPins` array.
 * @param session - the session being switched.
 * @param provider - the provider the session runs.
 * @param groupId - the selected group; blank removes the pin.
 * @returns the complete entry list, unrelated sessions untouched.
 */
export declare function withSessionGroupPin(raw: unknown, session: string, provider: string, groupId: string): readonly SessionGroupPinEntry[];
/**
 * Strip raw session pins to well-formed entries; never throws.
 *
 * A blank session, provider or group id is dropped rather than stored: a pin
 * with no group would be indistinguishable from 'no pin', and keeping it would
 * leak junk into the settings file on every switch.
 * @param raw - the volatile `sessionGroupPins` array.
 * @returns session id → pin; empty when nothing usable is stored.
 */
export declare function normalizeSessionGroupPins(raw: unknown): Readonly<Record<string, SessionGroupPin>>;
