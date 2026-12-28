import type { Volatile } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import { delegationPlane } from './delegation-state.js'
import { compactionUsesWholeWindow } from './compatibility.js'
// Re-used by the exported interfaces below, so declaration emit needs them in scope.
import { normalizeSessionGroupPins, type SessionGroupPin, type SessionGroupPinEntry } from './session-pin.js'
import {
  normalizeProviderGroupExtras,
  normalizeProviderGroups,
  type ProviderGroupEntry,
  type ProviderGroupExtras,
  type ProviderGroups,
} from './provider-group.js'
import {
  normalizeConfigGroups,
  normalizeSessionGroupState,
  type ConfigGroup,
  type ConfigGroupEntry,
  type SessionGroupState,
  type SessionGroupStateEntry,
} from './config-group.js'
import { DEFAULT_READ_ONLY_TOOLS } from './tool-allowlist.js'

export type SubagentMode = 'follow-main' | 'fixed'

/** Resolved live values consumed by Model Switch. */
export interface ModelSwitchSettings {
  /** Read-only projection: the official auxiliary-model plane owns the three tasks. */
  auxiliaryDelegated?: boolean
  /** UI-only projection of the host pressure generation. */
  compactionWholeWindow?: boolean
  subagentMode: SubagentMode
  subagentProvider?: string
  subagentModel?: string
  subagentReasoningEffort?: string
  /** Reviewer provider for the Auto preset; both fields unset = follow the session model. */
  autoReviewProvider?: string
  /** Reviewer model for the Auto preset; set together with `autoReviewProvider`. */
  autoReviewModel?: string
  /**
   * Opt-in: pure-read tools from {@link autoReviewAllowlist} run without the Auto
   * reviewer. Absent/false keeps every call reviewed (the shipped default).
   */
  autoReviewSkipReadOnly?: boolean
  /**
   * Tool names that skip the reviewer when {@link autoReviewSkipReadOnly} is on.
   *
   * Exact names, plus a trailing `*` pattern for tools whose name carries a
   * renameable owner (the QQ bot extension suffixes its tools with the bot's
   * name). A bare `*` is rejected by the settings editor and never matches.
   */
  autoReviewAllowlist?: readonly string[]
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
  autoReviewTimeoutMs?: number
  /** Summarization provider for `/compact` and automatic compaction; both fields unset = official default (the conversation target). */
  compactProvider?: string
  /** Summarization model for `/compact` and automatic compaction; set together with `compactProvider`. */
  compactModel?: string
  /** Naming provider for automatic session titles; both fields unset = official default (the session's own logged route). */
  titleProvider?: string
  /** Naming model for automatic session titles; set together with `titleProvider`. */
  titleModel?: string
  /** Distillation provider for the memory plugin; both fields unset = its own default. */
  memoryProvider?: string
  /** Distillation model for the memory plugin; set together with `memoryProvider`. */
  memoryModel?: string
  /** Distillation reasoning effort; unset/blank keeps the memory plugin's auto resolution. */
  memoryReasoningEffort?: string
  /** Vision backend provider for dsh-vision-router; both fields unset = that plugin's own chain. */
  visionProvider?: string
  /** Vision backend model for dsh-vision-router; set together with `visionProvider`. */
  visionModel?: string
  /**
   * Report provider for the official Timeline plugin's interval summaries.
   *
   * Both fields unset means a report runs on the conversation route. This is the
   * deployment-wide layer: a session's own global group and its provider's default
   * group both outrank it (see `timelineReportRouteOf`).
   */
  timelineReportProvider?: string
  /** Report model for the official Timeline plugin; set together with `timelineReportProvider`. */
  timelineReportModel?: string
  /** Report reasoning effort; unset/blank keeps the model's own default. */
  timelineReportReasoningEffort?: string
  /**
   * Output budget written onto the official Timeline row's `reportMaxTokens`.
   *
   * Unset or 0 means the plugin target (8192). Timeline still clamps this to the
   * answering model's own `defaultMaxTokens`, so a larger value can never ask a
   * small model for more than it allows; it only stops a capable model from being
   * cut off at the shipped 4096.
   */
  timelineReportMaxTokens?: number
  /**
   * Per-provider compaction/subagent/review presets, keyed by provider id; absent when no group is saved.
   *
   * Only each provider's default entry is read. Entries carrying a `groupId`
   * belong to the frozen per-provider multi-group feature and are ignored.
   */
  providerGroups?: ProviderGroups
  /**
   * Additional (non-default) groups per provider, keyed by group id.
   * @deprecated Frozen with the per-provider multi-group feature; nothing reads it.
   */
  providerGroupExtras?: ProviderGroupExtras
  /**
   * The group each session pinned, keyed by session id.
   * @deprecated Frozen with the per-provider multi-group feature; nothing reads or writes it.
   */
  sessionGroupPins?: Readonly<Record<string, SessionGroupPin>>
  /**
   * Global configuration groups, in stored order; absent when none is configured.
   * Groups only select capability routes and context limits.
   */
  configGroups?: readonly ConfigGroup[]
  /** Session → manual group and supplier ownership when entering that group. */
  sessionGroupState?: Readonly<Record<string, SessionGroupState>>
  /** Whether global groups and their routes are active; absent/true keeps them on. */
  configGroupsEnabled?: boolean
  /** An existing group chosen live for sessions without an explicit group. */
  defaultConfigGroupId?: string
  /**
   * Whether the effective context window is narrowed to `min(main, group compaction model)`.
   * Absent/false keeps the adapter's own window (the pre-0.6 behaviour).
   */
  contextWindowSync?: boolean
  /**
   * Compaction headroom in tokens, replacing the official 65,536.
   *
   * The official engine triggers at `min(0.8W, W - reserved - headroom)`, and that
   * headroom is a FIXED subtraction: below roughly a 330k window it, not the 80%
   * fraction, decides the trigger, so a 200k group compacts at about half full.
   * Unset keeps the official value; the routed engine is built with this value, so
   * the card, the switcher's threshold gate and the engine all agree.
   */
  compactionHeadroomTokens?: number
  /**
   * Derive the compaction headroom from the effective window and output reservation
   * instead of using the fixed value above. Absent/false keeps the manual value.
   */
  compactionAutoHeadroom?: boolean
  /**
   * Output budget of the summarization call.
   *
   * The official rule is `maxTokens ?? headroomTokens`, so lowering the headroom
   * alone would also squeeze the summary. Unset keeps the official derivation.
   */
  compactionMaxTokens?: number
}

/** One session's pinned group. */
/** Loader-owned references; every field is directly editable in the profile form. */
export interface Config {
  subagentMode: Volatile<SubagentMode>
  subagentProvider: Volatile<string | undefined>
  subagentModel: Volatile<string | undefined>
  subagentReasoningEffort: Volatile<string | undefined>
  autoReviewProvider: Volatile<string | undefined>
  autoReviewModel: Volatile<string | undefined>
  /** Opt-in: skip the Auto reviewer for allowlisted pure-read tools (default off). */
  autoReviewSkipReadOnly: Volatile<boolean>
  /** Tool names (exact, or a trailing `*` pattern) that skip the Auto reviewer. */
  autoReviewAllowlist: Volatile<readonly string[]>
  /** Reviewer stream idle timeout in ms; 0 = cancel (upstream ceiling); absent = provider default. */
  autoReviewTimeoutMs: Volatile<number | undefined>
  compactProvider: Volatile<string | undefined>
  compactModel: Volatile<string | undefined>
  titleProvider: Volatile<string | undefined>
  titleModel: Volatile<string | undefined>
  /** Distillation route handed to the memory plugin when it follows its default. */
  memoryProvider: Volatile<string | undefined>
  memoryModel: Volatile<string | undefined>
  /** Distillation reasoning effort handed to the memory plugin; blank = its auto resolution. */
  memoryReasoningEffort: Volatile<string | undefined>
  /** Vision backend route handed to dsh-vision-router when it follows its own chain. */
  visionProvider: Volatile<string | undefined>
  visionModel: Volatile<string | undefined>
  /** Report route handed to the official Timeline plugin; unset keeps the conversation route. */
  timelineReportProvider: Volatile<string | undefined>
  timelineReportModel: Volatile<string | undefined>
  timelineReportReasoningEffort: Volatile<string | undefined>
  /** Output budget for the official Timeline row; 0/undefined means the plugin target. */
  timelineReportMaxTokens: Volatile<number | undefined>
  /** Saved per-provider capability groups as one entry per provider; entry route fields are '' when the capability stays at its default. Extra groups ride the same list under a non-blank groupId. */
  providerGroups: Volatile<readonly ProviderGroupEntry[]>
  /** Session → pinned group; absent means the provider's default group. Frozen with the per-provider multi-group feature. */
  sessionGroupPins: Volatile<readonly SessionGroupPinEntry[]>
  /** Global configuration groups, one entry per group. */
  configGroups: Volatile<readonly ConfigGroupEntry[]>
  /** Session → desired group and the main model to restore when it leaves that group. */
  sessionGroupState: Volatile<readonly SessionGroupStateEntry[]>
  /** Shipped default keeps global groups and their routes active. */
  configGroupsEnabled: Volatile<boolean>
  defaultConfigGroupId: Volatile<string>
  /** Shipped default narrows the effective window to min(main, group compaction model). */
  contextWindowSync: Volatile<boolean>
  /** Compaction headroom in tokens; unset keeps the official 65,536. */
  compactionHeadroomTokens: Volatile<number | undefined>
  /** Derive the headroom per session from the effective window and output reservation. */
  compactionAutoHeadroom: Volatile<boolean>
  /** Summarization output budget; unset keeps the official `maxTokens ?? headroom` rule. */
  compactionMaxTokens: Volatile<number | undefined>
}

/** Stored form of one session's pin. */
/**
 * Annotated rather than inferred: the nested entry schema's inferred type
 * expands to cosmokit internals (`Dict`) that cannot be named in the emitted
 * declaration, and the annotation pins the output shape to this interface.
 */
export const Config: z<any, Config, 'plain'> = z.object({
  subagentMode: z.union(['follow-main', 'fixed'] as const).default('follow-main').volatile(),
  subagentProvider: z.string().volatile(),
  subagentModel: z.string().volatile(),
  subagentReasoningEffort: z.string().volatile(),
  autoReviewProvider: z.string().volatile(),
  autoReviewModel: z.string().volatile(),
  autoReviewSkipReadOnly: z.boolean().default(false).volatile(),
  autoReviewAllowlist: z.array(z.string()).default([...DEFAULT_READ_ONLY_TOOLS]).volatile(),
  /** Reviewer stream idle timeout in ms; 0 = cancel (upstream ceiling); absent = provider default. */
  autoReviewTimeoutMs: z.number().step(1).min(0).max(2147483647).volatile(),
  compactProvider: z.string().volatile(),
  compactModel: z.string().volatile(),
  titleProvider: z.string().volatile(),
  titleModel: z.string().volatile(),
  memoryProvider: z.string().volatile(),
  memoryModel: z.string().volatile(),
  memoryReasoningEffort: z.string().volatile(),
  visionProvider: z.string().volatile(),
  visionModel: z.string().volatile(),
  timelineReportProvider: z.string().volatile(),
  timelineReportModel: z.string().volatile(),
  timelineReportReasoningEffort: z.string().volatile(),
  timelineReportMaxTokens: z.number().step(1).min(0).max(32768).volatile(),
  /** Read-only projection of the live delegation plane; nothing writes it back. */
  auxiliaryDelegated: z.boolean().default(false),
  compactionWholeWindow: z.boolean().default(compactionUsesWholeWindow()),
  providerGroups: z.array(z.object({
    provider: z.string().default(''),
    /** Group identity within the provider; '' is that provider's default group. */
    groupId: z.string().default(''),
    /** Display name for an extra group; '' falls back to the id. */
    label: z.string().default(''),
    compactProvider: z.string().default(''),
    compactModel: z.string().default(''),
    autoReviewProvider: z.string().default(''),
    autoReviewModel: z.string().default(''),
    subagentProvider: z.string().default(''),
    subagentModel: z.string().default(''),
    subagentReasoningEffort: z.string().default(''),
    titleProvider: z.string().default(''),
    titleModel: z.string().default(''),
    memoryProvider: z.string().default(''),
    memoryModel: z.string().default(''),
    memoryReasoningEffort: z.string().default(''),
    visionProvider: z.string().default(''),
    visionModel: z.string().default(''),
    timelineReportProvider: z.string().default(''),
    timelineReportModel: z.string().default(''),
    timelineReportReasoningEffort: z.string().default(''),
  })).default([]).volatile(),
  sessionGroupPins: z.array(z.object({
    session: z.string().default(''),
    provider: z.string().default(''),
    groupId: z.string().default(''),
  })).default([]).volatile(),
  configGroups: z.array(z.object({
    groupId: z.string().default(''),
    label: z.string().default(''),
    mainProvider: z.string().default(''),
    mainModel: z.string().default(''),
    mainReasoningEffort: z.string().default(''),
    compactProvider: z.string().default(''),
    compactModel: z.string().default(''),
    autoReviewProvider: z.string().default(''),
    autoReviewModel: z.string().default(''),
    subagentProvider: z.string().default(''),
    subagentModel: z.string().default(''),
    subagentReasoningEffort: z.string().default(''),
    titleProvider: z.string().default(''),
    titleModel: z.string().default(''),
    memoryProvider: z.string().default(''),
    memoryModel: z.string().default(''),
    memoryReasoningEffort: z.string().default(''),
    visionProvider: z.string().default(''),
    visionModel: z.string().default(''),
    timelineReportProvider: z.string().default(''),
    timelineReportModel: z.string().default(''),
    timelineReportReasoningEffort: z.string().default(''),
    /** Explicit effective window; 0 derives min(main model, compaction model). */
    contextWindow: z.number().step(1).min(0).default(0),
    /** Explicit output cap; 0 derives the window's tier. */
    maxOutputTokens: z.number().step(1).min(0).default(0),
  })).default([]).volatile(),
  sessionGroupState: z.array(z.object({
    session: z.string().default(''),
    groupId: z.string().default(''),
    homeProvider: z.string().default(''),
    homeModel: z.string().default(''),
    homeReasoningEffort: z.string().default(''),
  })).default([]).volatile(),
  configGroupsEnabled: z.boolean().default(true).volatile(),
  defaultConfigGroupId: z.string().default('').volatile(),
  contextWindowSync: z.boolean().default(true).volatile(),
  /** 0 is treated as unset, like the other numeric overrides in this schema. */
  compactionHeadroomTokens: z.number().step(1).min(0).max(4_000_000).volatile(),
  compactionAutoHeadroom: z.boolean().default(false).volatile(),
  compactionMaxTokens: z.number().step(1).min(0).max(1_000_000).volatile(),
})

export function readConfig(config: Config): ModelSwitchSettings {
  const subagentProvider = config.subagentProvider.get()
  const subagentModel = config.subagentModel.get()
  const subagentReasoningEffort = config.subagentReasoningEffort.get()
  const autoReviewProvider = config.autoReviewProvider.get()
  const autoReviewModel = config.autoReviewModel.get()
  const autoReviewSkipReadOnly = config.autoReviewSkipReadOnly.get()
  const autoReviewAllowlist = config.autoReviewAllowlist.get()
  const autoReviewTimeoutMs = config.autoReviewTimeoutMs.get()
  const compactProvider = config.compactProvider.get()
  const compactModel = config.compactModel.get()
  const titleProvider = config.titleProvider.get()
  const titleModel = config.titleModel.get()
  const memoryProvider = config.memoryProvider.get()
  const memoryModel = config.memoryModel.get()
  const memoryReasoningEffort = config.memoryReasoningEffort.get()
  const visionProvider = config.visionProvider.get()
  const visionModel = config.visionModel.get()
  const timelineReportProvider = config.timelineReportProvider.get()
  const timelineReportModel = config.timelineReportModel.get()
  const timelineReportReasoningEffort = config.timelineReportReasoningEffort.get()
  const timelineReportMaxTokens = config.timelineReportMaxTokens.get()
  const compactionHeadroomTokens = config.compactionHeadroomTokens.get()
  const compactionAutoHeadroom = config.compactionAutoHeadroom.get()
  const compactionMaxTokens = config.compactionMaxTokens.get()
  const providerGroups = normalizeProviderGroups(config.providerGroups.get())
  const providerGroupExtras = normalizeProviderGroupExtras(config.providerGroups.get())
  const sessionGroupPins = normalizeSessionGroupPins(config.sessionGroupPins.get())
  const configGroups = normalizeConfigGroups(config.configGroups.get())
  const defaultConfigGroupId = config.defaultConfigGroupId?.get()?.trim() ?? ''
  const sessionGroupState = normalizeSessionGroupState(config.sessionGroupState.get())
  return {
    // Absent unless the official plane owns the tasks, so the projection of a\n    // plugin-plane host stays byte-identical to its previous shape.
    ...(delegationPlane.current === 'official' ? { auxiliaryDelegated: true } : {}),
    ...(compactionUsesWholeWindow() ? { compactionWholeWindow: true } : {}),
    subagentMode: config.subagentMode.get(),
    ...(subagentProvider === undefined ? {} : { subagentProvider }),
    ...(subagentModel === undefined ? {} : { subagentModel }),
    ...(subagentReasoningEffort === undefined ? {} : { subagentReasoningEffort }),
    ...(autoReviewProvider === undefined || autoReviewProvider === '' ? {} : { autoReviewProvider }),
    ...(autoReviewModel === undefined || autoReviewModel === '' ? {} : { autoReviewModel }),
    ...(autoReviewSkipReadOnly ? { autoReviewSkipReadOnly } : {}),
    ...(Array.isArray(autoReviewAllowlist) ? { autoReviewAllowlist: [...autoReviewAllowlist] } : {}),
    ...(autoReviewTimeoutMs === undefined ? {} : { autoReviewTimeoutMs }),
    ...(compactProvider === undefined || compactProvider === '' ? {} : { compactProvider }),
    ...(compactModel === undefined || compactModel === '' ? {} : { compactModel }),
    ...(titleProvider === undefined || titleProvider === '' ? {} : { titleProvider }),
    ...(titleModel === undefined || titleModel === '' ? {} : { titleModel }),
    ...(memoryProvider === undefined || memoryProvider === '' ? {} : { memoryProvider }),
    ...(memoryModel === undefined || memoryModel === '' ? {} : { memoryModel }),
    ...(memoryReasoningEffort === undefined || memoryReasoningEffort === '' ? {} : { memoryReasoningEffort }),
    ...(visionProvider === undefined || visionProvider === '' ? {} : { visionProvider }),
    ...(visionModel === undefined || visionModel === '' ? {} : { visionModel }),
    ...(timelineReportProvider === undefined || timelineReportProvider === '' ? {} : { timelineReportProvider }),
    ...(timelineReportModel === undefined || timelineReportModel === '' ? {} : { timelineReportModel }),
    ...(timelineReportReasoningEffort === undefined || timelineReportReasoningEffort === '' ? {} : { timelineReportReasoningEffort }),
    ...(timelineReportMaxTokens === undefined || timelineReportMaxTokens === 0 ? {} : { timelineReportMaxTokens }),
    ...(Object.keys(providerGroups).length === 0 ? {} : { providerGroups }),
    ...(Object.keys(providerGroupExtras).length === 0 ? {} : { providerGroupExtras }),
    ...(Object.keys(sessionGroupPins).length === 0 ? {} : { sessionGroupPins }),
    ...(configGroups.length === 0 ? {} : { configGroups }),
    ...(Object.keys(sessionGroupState).length === 0 ? {} : { sessionGroupState }),
    ...(config.configGroupsEnabled.get() ? {} : { configGroupsEnabled: false }),
    ...(defaultConfigGroupId === '' ? {} : { defaultConfigGroupId }),
    ...(config.contextWindowSync.get() ? {} : { contextWindowSync: false }),
    ...(compactionHeadroomTokens === undefined || compactionHeadroomTokens === 0 ? {} : { compactionHeadroomTokens }),
    ...(compactionAutoHeadroom ? { compactionAutoHeadroom: true } : {}),
    ...(compactionMaxTokens === undefined || compactionMaxTokens === 0 ? {} : { compactionMaxTokens }),
  }
}

export { normalizeSessionGroupPins, withSessionGroupPin } from './session-pin.js'
export type { SessionGroupPin, SessionGroupPinEntry } from './session-pin.js'
