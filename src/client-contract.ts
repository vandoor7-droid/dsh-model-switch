import type { ProviderGroupsStorage } from './provider-group.js'
import type { SessionGroupPinEntry } from './host-settings.js'
import type { GroupSwitchView } from './config-group-view.js'
import type { EffectiveContextPlan } from './context-window-sync.js'
import type { ConfigGroupEntry, SessionGroupStateEntry } from './config-group.js'
import { DEFAULT_READ_ONLY_TOOLS, hasConditionalRelease, isAllowedByList } from './tool-allowlist.js'

export const MODEL_SWITCH_CONFIG_ID = 'model-switch'
export const PROVIDERS_CONFIG_ID = 'llm-providers-ui'

export interface ModelSwitchSettingsView {
  /** Read-only projection: the official auxiliary-model plane owns the three tasks. */
  auxiliaryDelegated?: boolean
  compactionWholeWindow?: boolean
  subagentMode: 'follow-main' | 'fixed'
  subagentProvider?: string; subagentModel?: string; subagentReasoningEffort?: string
  autoReviewProvider?: string; autoReviewModel?: string
  /** Opt-in read-only skip for the Auto reviewer; absent/false keeps every call reviewed. */
  autoReviewSkipReadOnly?: boolean
  /** Exact tool names, or trailing-`*` patterns, that skip the reviewer when enabled. */
  autoReviewAllowlist?: readonly string[]
  compactProvider?: string; compactModel?: string
  titleProvider?: string; titleModel?: string
  /** Distillation route for the memory plugin; both unset means it keeps its own default. */
  memoryProvider?: string; memoryModel?: string
  /** Distillation reasoning effort; unset means the memory plugin's auto resolution. */
  memoryReasoningEffort?: string
  /** Vision backend route for dsh-vision-router; both unset means it keeps its own chain. */
  visionProvider?: string; visionModel?: string
  /** Report route for the official Timeline plugin; both unset means it follows the conversation model. */
  timelineReportProvider?: string; timelineReportModel?: string
  /**
   * Report reasoning effort.
   * @deprecated No longer read or written: the official Timeline row owns every
   * report control, and this plugin only decides which model answers.
   */
  timelineReportReasoningEffort?: string
  /** Output budget written onto the official Timeline row; unset/0 means the plugin target. */
  timelineReportMaxTokens?: number
  /** Raw saved per-provider groups; edited whole through the provider-groups card. */
  providerGroups?: ProviderGroupsStorage
  /**
   * Whether the effective window is narrowed to `min(main, group compaction model)`.
   *
   * Absent means enabled: the settings page shows the switch on unless the stored
   * value is an explicit `false`, matching the host's own `!== false` read.
   */
  contextWindowSync?: boolean
  /** Compaction headroom in tokens, replacing the official 65,536; unset keeps it. */
  compactionHeadroomTokens?: number
  /** Derive the headroom from the effective window and output reservation. */
  compactionAutoHeadroom?: boolean
  /** Summarization output budget; unset keeps the official `maxTokens ?? headroom` rule. */
  compactionMaxTokens?: number
  /**
   * Session → pinned group; the switcher writes this and nothing else.
   * @deprecated Frozen with the per-provider multi-group feature; the switcher no longer writes it.
   */
  sessionGroupPins?: readonly SessionGroupPinEntry[]
  /** Global configuration groups, stored form; edited through the global-groups card. */
  configGroups?: readonly ConfigGroupEntry[]
  /** Session → manual group and supplier ownership when entering; the switcher writes this. */
  sessionGroupState?: readonly SessionGroupStateEntry[]
  /** Whether global groups and their routes are active; absent/true keeps them on. */
  configGroupsEnabled?: boolean
  /** An existing group chosen live for sessions without an explicit group. */
  defaultConfigGroupId?: string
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
  readonly provider: string
  /** Group id within that provider; never blank. */
  readonly groupId: string
  /** Display name; blank falls back to the id. */
  readonly label: string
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
export function providerGroupExtrasOf(storage: readonly ProviderGroupExtraEntry[] | undefined): readonly ProviderGroupExtraView[] {
  if (!Array.isArray(storage)) return []
  const rows: ProviderGroupExtraView[] = []
  for (const entry of storage) {
    if (entry === null || typeof entry !== 'object') continue
    const provider = typeof entry.provider === 'string' ? entry.provider.trim() : ''
    const groupId = typeof entry.groupId === 'string' ? entry.groupId.trim() : ''
    if (provider === '' || groupId === '') continue
    const label = typeof entry.label === 'string' ? entry.label.trim() : ''
    rows.push({ provider, groupId, label })
  }
  return rows
}

/** The stored shape one extra-group row reads from. */
export interface ProviderGroupExtraEntry {
  readonly provider?: unknown
  readonly groupId?: unknown
  readonly label?: unknown
}
export interface SubagentSettingsView { mode: 'follow-main' | 'fixed'; provider?: string; model?: string; reasoningEffort?: string }
export interface CapabilityRouteView { provider?: string; model?: string }
/** The memory distillation route plus the reasoning effort a distillation call carries. */
export interface MemoryRouteView { provider?: string; model?: string; reasoningEffort?: string }
/** The report route plus the output budget this plugin writes onto the official row. */
/** The report row this plugin edits: the pinned pair and the official row's budget. */
export interface TimelineReportView extends CapabilityRouteView { maxTokens?: number }

/** This plugin's compaction-threshold overrides; both unset keeps official behaviour. */
export interface CompactionThresholdView { headroomTokens?: number | undefined; auto?: boolean | undefined; maxTokens?: number | undefined }

export const SUBAGENT_SETTINGS_FIELDS = Object.freeze({ mode: 'subagentMode', provider: 'subagentProvider', model: 'subagentModel', reasoningEffort: 'subagentReasoningEffort' } as const)

/** Instant Subagent header toggle. Off keeps the stored `follow-main` unset token. */
export function subagentModeForEnabled(enabled: boolean): SubagentSettingsView['mode'] {
  return enabled ? 'fixed' : 'follow-main'
}
/** Auto-preset reviewer route; both unset means the reviewer follows the session model. */
export const AUTO_REVIEW_SETTINGS_FIELDS = Object.freeze({ provider: 'autoReviewProvider', model: 'autoReviewModel' } as const)
/** Auto-reviewer read-only skip: the switch and its allowlist are edited as one unit. */
export const AUTO_REVIEW_ALLOWLIST_FIELDS = Object.freeze({ enabled: 'autoReviewSkipReadOnly', tools: 'autoReviewAllowlist' } as const)
/** Upstream ceiling enforced by `@deepseek-ai/dsh-timeout` (MAX_TIMER_DELAY_MS). */
export const UPSTREAM_MAX_IDLE_TIMEOUT_MS = 2_147_483_647

/** One allowlist editor snapshot (switch + entries). */
export interface AutoReviewAllowlistView { enabled: boolean; tools: readonly string[] }

/**
 * Derive the allowlist editor's value.
 *
 * An absent list means "never configured" and shows the shipped defaults; an
 * explicitly emptied list stays empty, so clearing it is not undone by a reload.
 */
export function deriveAutoReviewAllowlist(settings: ModelSwitchSettingsView): AutoReviewAllowlistView {
  return {
    enabled: settings.autoReviewSkipReadOnly === true,
    tools: Array.isArray(settings.autoReviewAllowlist) ? [...settings.autoReviewAllowlist] : [...DEFAULT_READ_ONLY_TOOLS],
  }
}
/** Compaction summarization route for `/compact` and automatic compaction; both unset means the official default (the conversation target). */
export const COMPACTION_SETTINGS_FIELDS = Object.freeze({ provider: 'compactProvider', model: 'compactModel' } as const)
/** Automatic session-title naming route; both unset means the official default (the session's own logged route). */
export const TITLE_SETTINGS_FIELDS = Object.freeze({ provider: 'titleProvider', model: 'titleModel' } as const)
/** Distillation route handed to the memory plugin when it follows its own default. */
export const MEMORY_SETTINGS_FIELDS = Object.freeze({ provider: 'memoryProvider', model: 'memoryModel', reasoningEffort: 'memoryReasoningEffort' } as const)
/** Vision backend route handed to dsh-vision-router when it follows its own chain. */
export const VISION_SETTINGS_FIELDS = Object.freeze({ provider: 'visionProvider', model: 'visionModel' } as const)
/**
 * Report route handed to the official Timeline plugin when it follows its own default.
 *
 * No reasoning effort: a report's controls belong to the official row, so this row
 * edits only the answering pair and the budget written onto that row.
 */
export const TIMELINE_REPORT_SETTINGS_FIELDS = Object.freeze({ provider: 'timelineReportProvider', model: 'timelineReportModel', maxTokens: 'timelineReportMaxTokens' } as const)

/** Compaction thresholds; both unset leaves the official 65,536 headroom in charge. */
export const COMPACTION_THRESHOLD_SETTINGS_FIELDS = Object.freeze({ headroomTokens: 'compactionHeadroomTokens', auto: 'compactionAutoHeadroom', maxTokens: 'compactionMaxTokens' } as const)

export function deriveSubagentSettings(settings: ModelSwitchSettingsView): SubagentSettingsView {
  return { mode: settings.subagentMode, ...(settings.subagentProvider === undefined ? {} : { provider: settings.subagentProvider }), ...(settings.subagentModel === undefined ? {} : { model: settings.subagentModel }), ...(settings.subagentReasoningEffort === undefined ? {} : { reasoningEffort: settings.subagentReasoningEffort }) }
}
export function deriveAutoReviewSettings(settings: ModelSwitchSettingsView): CapabilityRouteView { return { ...(settings.autoReviewProvider === undefined ? {} : { provider: settings.autoReviewProvider }), ...(settings.autoReviewModel === undefined ? {} : { model: settings.autoReviewModel }) } }
export function deriveCompactionSettings(settings: ModelSwitchSettingsView): CapabilityRouteView { return { ...(settings.compactProvider === undefined ? {} : { provider: settings.compactProvider }), ...(settings.compactModel === undefined ? {} : { model: settings.compactModel }) } }
export function deriveTitleSettings(settings: ModelSwitchSettingsView): CapabilityRouteView { return { ...(settings.titleProvider === undefined ? {} : { provider: settings.titleProvider }), ...(settings.titleModel === undefined ? {} : { model: settings.titleModel }) } }
export function deriveMemorySettings(settings: ModelSwitchSettingsView): MemoryRouteView { return { ...(settings.memoryProvider === undefined ? {} : { provider: settings.memoryProvider }), ...(settings.memoryModel === undefined ? {} : { model: settings.memoryModel }), ...(settings.memoryReasoningEffort === undefined ? {} : { reasoningEffort: settings.memoryReasoningEffort }) } }
export function deriveVisionSettings(settings: ModelSwitchSettingsView): CapabilityRouteView { return { ...(settings.visionProvider === undefined ? {} : { provider: settings.visionProvider }), ...(settings.visionModel === undefined ? {} : { model: settings.visionModel }) } }
export function deriveCompactionThresholdSettings(settings: ModelSwitchSettingsView): CompactionThresholdView { return { ...(settings.compactionHeadroomTokens === undefined ? {} : { headroomTokens: settings.compactionHeadroomTokens }), ...(settings.compactionAutoHeadroom === true ? { auto: true } : {}), ...(settings.compactionMaxTokens === undefined ? {} : { maxTokens: settings.compactionMaxTokens }) } }
export function deriveTimelineReportSettings(settings: ModelSwitchSettingsView): TimelineReportView { return { ...(settings.timelineReportProvider === undefined ? {} : { provider: settings.timelineReportProvider }), ...(settings.timelineReportModel === undefined ? {} : { model: settings.timelineReportModel }), ...(settings.timelineReportMaxTokens === undefined ? {} : { maxTokens: settings.timelineReportMaxTokens }) } }
/** Whether both fields of a model route form a complete pair; an incomplete pair stays off. */
export function routePairConfigured(route: CapabilityRouteView | undefined): boolean {
  return route !== undefined && (route.provider ?? '').trim() !== '' && (route.model ?? '').trim() !== ''
}

/** Live reviewer counters shown beside the allowlist editor. */
export interface ReviewStatusView {
  readonly held: boolean
  readonly allowedCalls: number
  readonly skippedReadOnly: number
  readonly skippedPtc?: number
  readonly ptcBlockedInner?: number
  readonly ptcTrustResets?: number
  readonly ptcState?: string
  readonly ptcReason?: string
  readonly readOnlyFilter?: 'official' | 'plugin' | 'unavailable'
  /** Third-party `@log.li/dsh-automode` row this Host adapted, when present. */
  readonly automode?: {
    readonly route?: string | undefined
    readonly routeSkipped?: string | undefined
    readonly added: number
    readonly skipped: number
  } | undefined
  /** Memory-plugin adapter state: whether our distillation route reached the plugin. */
  readonly primeMemory?: {
    readonly installed: boolean
    readonly route?: string | undefined
    readonly routeSkipped?: string | undefined
    readonly replays?: number | undefined
  } | undefined
  /** Vision-plugin adapter state: whether our backend-chain head reached dsh-vision-router. */
  readonly visionRouter?: {
    readonly installed: boolean
    readonly route?: string | undefined
    readonly routeSkipped?: string | undefined
    readonly replays?: number | undefined
  } | undefined
  /** Timeline report budget adapter: the value the official row actually carries. */
  readonly timelineReport?: {
    readonly installed: boolean
    readonly maxTokens?: number | undefined
    readonly wanted?: number | undefined
    readonly routeSkipped?: string | undefined
    readonly replays?: number | undefined
  } | undefined
  /** Compaction engine mounts, counted process-wide (a row reload resets a per-row count). */
  readonly compaction?: {
    readonly mounts: number
    readonly lastMountAt?: number | undefined
  } | undefined
}

/**
 * Decode the reviewer counters from a `tools` RPC payload.
 * @param value - the RPC result value.
 * @returns The counters, or undefined when the Host does not report them.
 */
export function decodeReviewStatus(value: unknown): ReviewStatusView | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined
  const raw = (value as { status?: unknown }).status
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const status = raw as { held?: unknown; allowedCalls?: unknown; skippedReadOnly?: unknown; skippedPtc?: unknown; ptcBlockedInner?: unknown; ptcTrustResets?: unknown; ptcState?: unknown; ptcReason?: unknown; readOnlyFilter?: unknown; automode?: unknown; primeMemory?: unknown; visionRouter?: unknown; timelineReport?: unknown }
  const statusWithCompaction = status as typeof status & { compaction?: unknown }
  const count = (input: unknown): number => (typeof input === 'number' && Number.isFinite(input) && input >= 0 ? input : 0)
  const route = (input: unknown): string | undefined => (typeof input === 'string' && input.trim() !== '' ? input.trim() : undefined)
  const automode = status.automode !== null && typeof status.automode === 'object' && !Array.isArray(status.automode)
    ? (() => {
        const row = status.automode as { installed?: unknown; route?: unknown; routeSkipped?: unknown; added?: unknown; skipped?: unknown }
        if (row.installed !== true) return undefined
        return { route: route(row.route), routeSkipped: route(row.routeSkipped), added: count(row.added), skipped: count(row.skipped) }
      })()
    : undefined
  // Third-party adapter rows (prime-memory, vision-router) share one status shape.
  const adapterRow = (input: unknown): { installed: boolean; route?: string | undefined; routeSkipped?: string | undefined; replays?: number | undefined } | undefined => {
    if (input === null || typeof input !== 'object' || Array.isArray(input)) return undefined
    const row = input as { installed?: unknown; route?: unknown; routeSkipped?: unknown; replays?: unknown }
    return { installed: row.installed === true, route: route(row.route), routeSkipped: route(row.routeSkipped), replays: count(row.replays) }
  }
  return {
    held: status.held === true,
    allowedCalls: count(status.allowedCalls),
    skippedReadOnly: count(status.skippedReadOnly),
    ...(status.skippedPtc !== undefined ? { skippedPtc: count(status.skippedPtc) } : {}),
    ...(status.ptcBlockedInner !== undefined ? { ptcBlockedInner: count(status.ptcBlockedInner) } : {}),
    ...(status.ptcTrustResets !== undefined ? { ptcTrustResets: count(status.ptcTrustResets) } : {}),
    ...(typeof status.ptcState === 'string' && status.ptcState !== '' ? { ptcState: status.ptcState } : {}),
    ...(typeof status.ptcReason === 'string' && status.ptcReason !== '' ? { ptcReason: status.ptcReason } : {}),
    ...(status.readOnlyFilter === 'official' || status.readOnlyFilter === 'plugin' || status.readOnlyFilter === 'unavailable' ? { readOnlyFilter: status.readOnlyFilter } : {}),
    automode,
    primeMemory: adapterRow(status.primeMemory),
    visionRouter: adapterRow(status.visionRouter),
    // The report-budget row carries numbers where the other adapters carry a route.
    timelineReport: (() => {
      const input = status.timelineReport
      if (input === null || typeof input !== 'object' || Array.isArray(input)) return undefined
      const row = input as { installed?: unknown; maxTokens?: unknown; wanted?: unknown; routeSkipped?: unknown; replays?: unknown }
      const num = (value: unknown): number | undefined => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined)
      return { installed: row.installed === true, maxTokens: num(row.maxTokens), wanted: num(row.wanted), routeSkipped: route(row.routeSkipped), replays: count(row.replays) }
    })(),
    compaction: (() => {
      const input = statusWithCompaction.compaction
      if (input === null || typeof input !== 'object' || Array.isArray(input)) return undefined
      const row = input as { mounts?: unknown; lastMountAt?: unknown }
      return {
        mounts: count(row.mounts),
        ...(typeof row.lastMountAt === 'number' && Number.isFinite(row.lastMountAt) && row.lastMountAt > 0 ? { lastMountAt: row.lastMountAt } : {}),
      }
    })(),
  }
}

/** One tool row in the allowlist editor, as the Host reports it. */
export interface ToolCatalogRow {
  readonly name: string
  readonly description: string
  /** Human source label, e.g. `MCP · wincu`. */
  readonly sourceLabel: string
  /** Repository of the providing package, when known. */
  readonly repo?: string
  /** Whether the shipped defaults already allow it. */
  readonly recommended: boolean
  /** Released per call (argument-dependent) rather than by name. */
  readonly conditional?: boolean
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
export function decodeToolCatalog(value: unknown): readonly ToolCatalogRow[] | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined
  const listed = (value as { tools?: unknown }).tools
  if (!Array.isArray(listed)) return undefined
  const rows: ToolCatalogRow[] = []
  for (const entry of listed) {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) continue
    const raw = entry as { name?: unknown; description?: unknown; source?: unknown }
    if (typeof raw.name !== 'string' || raw.name === '') continue
    const source: { label?: unknown; repo?: unknown } = raw.source !== null && typeof raw.source === 'object' && !Array.isArray(raw.source)
      ? raw.source as { label?: unknown; repo?: unknown }
      : {}
    rows.push({
      name: raw.name,
      description: typeof raw.description === 'string' ? raw.description : '',
      sourceLabel: typeof source.label === 'string' ? source.label : '未知来源',
      ...(typeof source.repo === 'string' ? { repo: source.repo } : {}),
      recommended: isAllowedByList(raw.name, DEFAULT_READ_ONLY_TOOLS),
      conditional: hasConditionalRelease(raw.name),
    })
  }
  return rows
}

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
export function decodeGroupSwitchView(value: unknown): GroupSwitchView | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined
  const record = value as Record<string, unknown>
  const provider = typeof record['provider'] === 'string' ? record['provider'] : ''
  const activeId = typeof record['activeId'] === 'string' ? record['activeId'] : ''
  const raw = record['groups']
  if (!Array.isArray(raw) || raw.length === 0) return undefined
  const groups: GroupSwitchView['groups'][number][] = []
  for (const item of raw) {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) return undefined
    const row = item as Record<string, unknown>
    if (typeof row['id'] !== 'string' || typeof row['label'] !== 'string' || typeof row['active'] !== 'boolean') return undefined
    const windowTokens = row['windowTokens']
    const blocked = row['blocked']
    const detail = row['detail']
    const mainProvider = row['mainProvider']
    const mainModel = row['mainModel']
    groups.push({
      id: row['id'],
      label: row['label'],
      active: row['active'],
      ...(typeof windowTokens === 'number' && Number.isFinite(windowTokens) ? { windowTokens } : {}),
      ...(blocked === 'already-active' || blocked === 'over-threshold' || blocked === 'unavailable' || blocked === 'no-window' ? { blocked } : {}),
      ...(typeof detail === 'string' && detail !== '' ? { detail } : {}),
      ...(typeof mainProvider === 'string' && mainProvider !== '' ? { mainProvider } : {}),
      ...(typeof mainModel === 'string' && mainModel !== '' ? { mainModel } : {}),
    })
  }
  const rawEffective = record['effective']
  let effective: EffectiveContextPlan | undefined
  if (rawEffective !== null && typeof rawEffective === 'object' && !Array.isArray(rawEffective)) {
    const e = rawEffective as Record<string, unknown>
    const num = (key: string): number | undefined => typeof e[key] === 'number' && Number.isFinite(e[key] as number) ? e[key] as number : undefined
    const source = e['headroomSource']
    const nativeWindowTokens = num('nativeWindowTokens'); const effectiveWindowTokens = num('effectiveWindowTokens')
    const reservedCompletionTokens = num('reservedCompletionTokens'); const thresholdRatio = num('thresholdRatio')
    const headroomTokens = num('headroomTokens'); const thresholdTokens = num('thresholdTokens'); const thresholdPercent = num('thresholdPercent')
    if (nativeWindowTokens !== undefined && effectiveWindowTokens !== undefined && reservedCompletionTokens !== undefined
      && thresholdRatio !== undefined && headroomTokens !== undefined && thresholdTokens !== undefined && thresholdPercent !== undefined
      && typeof e['narrowed'] === 'boolean' && typeof e['autoApplied'] === 'boolean' && typeof e['reachesRatio'] === 'boolean'
      && (source === 'official' || source === 'manual' || source === 'auto')) {
      effective = {
        nativeWindowTokens, effectiveWindowTokens, narrowed: e['narrowed'], reservedCompletionTokens, thresholdRatio,
        headroomTokens, headroomSource: source, autoApplied: e['autoApplied'], thresholdTokens, thresholdPercent,
        reachesRatio: e['reachesRatio'],
      }
    }
  }
  return {
    provider, activeId, groups,
    ...(typeof record['autoGroupLabel'] === 'string' && record['autoGroupLabel'] !== '' ? { autoGroupLabel: record['autoGroupLabel'] } : {}),
    ...(effective === undefined ? {} : { effective }),
  }
}
