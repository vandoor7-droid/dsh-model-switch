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
export type ProviderGroupRouteField =
  | 'compactProvider'
  | 'compactModel'
  | 'autoReviewProvider'
  | 'autoReviewModel'
  | 'subagentProvider'
  | 'subagentModel'
  | 'subagentReasoningEffort'
  | 'titleProvider'
  | 'titleModel'
  | 'memoryProvider'
  | 'memoryModel'
  | 'memoryReasoningEffort'
  | 'visionProvider'
  | 'visionModel'
  | 'timelineReportProvider'
  | 'timelineReportModel'
  | 'timelineReportReasoningEffort'

/** Stored entry: the owning provider, its group identity, plus every route field; '' means the capability stays at its default. */
export interface ProviderGroupEntry {
  provider: string
  /**
   * Group identity within the provider; absent or '' is the provider's default group.
   *
   * Optional on purpose: every entry written before multiple groups existed
   * has no `groupId`, and readers treat that as the default group, so nothing
   * needs a migration step.
   */
  groupId?: string
  /** Human-facing group name; absent or '' falls back to the group id. */
  label?: string
  compactProvider: string
  compactModel: string
  autoReviewProvider: string
  autoReviewModel: string
  subagentProvider: string
  subagentModel: string
  subagentReasoningEffort: string
  titleProvider: string
  titleModel: string
  /** Distillation route for the memory plugin; '' keeps that plugin's own default. */
  memoryProvider: string
  memoryModel: string
  /** Distillation reasoning effort; '' keeps the memory plugin's auto resolution. */
  memoryReasoningEffort: string
  /** Vision backend route for dsh-vision-router; '' keeps that plugin's own chain. */
  visionProvider: string
  visionModel: string
  /** Report route for the official Timeline plugin; '' keeps the conversation route. */
  timelineReportProvider: string
  timelineReportModel: string
  /** Report reasoning effort; '' keeps the pinned model's own default. */
  timelineReportReasoningEffort: string
}

/** Normalized view of one provider's group; absent fields follow their default state. */
export type ProviderGroupConfig = Partial<Record<ProviderGroupRouteField, string>>

/** Normalized provider → group map. */
export type ProviderGroups = Readonly<Record<string, ProviderGroupConfig>>

/** Storage shape of the volatile `providerGroups` config field: one entry per provider. */
export type ProviderGroupsStorage = readonly ProviderGroupEntry[]

const ROUTE_FIELDS: readonly ProviderGroupRouteField[] = Object.freeze([
  'compactProvider',
  'compactModel',
  'autoReviewProvider',
  'autoReviewModel',
  'subagentProvider',
  'subagentModel',
  'subagentReasoningEffort',
  'titleProvider',
  'titleModel',
  'memoryProvider',
  'memoryModel',
  'memoryReasoningEffort',
  'visionProvider',
  'visionModel',
  'timelineReportProvider',
  'timelineReportModel',
  'timelineReportReasoningEffort',
])

/** Own data property, so a literal '__proto__' provider id can never touch a prototype. */
function setKey(target: Record<string, unknown>, key: string, value: unknown): void {
  Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true })
}

/** A non-blank string. Blank values behave exactly like an absent field. */
function present(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

/** Normalize one raw entry to its owning provider, group identity and route view; undefined for non-object junk. */
function normalizeEntry(value: unknown): { provider: string; groupId: string; label: string; group: ProviderGroupConfig } | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined
  const source = value as Record<string, unknown>
  const group: ProviderGroupConfig = {}
  for (const field of ROUTE_FIELDS) {
    const item = source[field]
    if (present(item)) group[field] = item
  }
  const provider = present(source.provider) ? source.provider : ''
  const groupId = present(source.groupId) ? source.groupId : ''
  const label = present(source.label) ? source.label : ''
  return { provider, groupId, label, group }
}

/**
 * Strip a raw stored value to well-formed groups; never throws. Both storage
 * shapes are accepted: the stored entry array (keys live in each entry's
 * `provider` field) and a hand-written provider → routes map (keys are the
 * providers). All-empty entries stay: they pin a provider to every default.
 * `-vision` twin groups fold into their base provider (see {@link foldTwinGroups}).
 */
export function normalizeProviderGroups(raw: unknown): ProviderGroups {
  const groups: Record<string, ProviderGroupConfig> = {}
  const absorb = (provider: string, group: ProviderGroupConfig, groupId: string): void => {
    // Only the default group lands here; entries carrying a groupId belong to
    // {@link normalizeProviderGroupExtras}, so the flat map keeps exactly its
    // pre-multi-group meaning.
    if (provider === '' || groupId !== '') return
    setKey(groups, provider, group)
  }
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      const view = normalizeEntry(entry)
      if (view === undefined) continue
      absorb(view.provider, view.group, view.groupId)
    }
  } else if (raw !== null && typeof raw === 'object') {
    for (const [key, value] of Object.entries(raw)) {
      if (key.trim() === '') continue
      const view = normalizeEntry(value)
      if (view === undefined) continue
      absorb(key, view.group, '')
    }
  }
  return foldTwinGroups(groups)
}

/** One extra (non-default) group: its routes plus the name shown in the switcher. */
export interface ProviderGroupExtra {
  readonly group: ProviderGroupConfig
  /** Display name; '' falls back to the group id. */
  readonly label: string
}

/** Extra groups per provider, keyed by group id; never contains the default id ''. */
export type ProviderGroupExtras = Readonly<Record<string, Readonly<Record<string, ProviderGroupExtra>>>>

/**
 * The additional groups a provider carries, keyed by group id.
 *
 * Reads the same stored array as {@link normalizeProviderGroups}: entries with a
 * non-blank `groupId` land here, entries without one stay in the default map.
 * Never throws on malformed storage.
 * @param raw - the volatile `providerGroups` setting, in either storage shape.
 * @returns provider → group id → extra group; empty when none are stored.
 */
export function normalizeProviderGroupExtras(raw: unknown): ProviderGroupExtras {
  const buckets: Record<string, Record<string, ProviderGroupExtra>> = {}
  const absorb = (provider: string, view: { groupId: string; label: string; group: ProviderGroupConfig }): void => {
    if (provider === '' || view.groupId === '') return
    const bucket = buckets[provider] ?? (buckets[provider] = {})
    if (Object.prototype.hasOwnProperty.call(bucket, view.groupId)) return
    setKey(bucket, view.groupId, { group: view.group, label: view.label })
  }
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      const view = normalizeEntry(entry)
      if (view === undefined) continue
      absorb(view.provider, view)
    }
  }
  return buckets
}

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
export function canonicalGroupProvider(provider: string): string {
  if (!provider.endsWith('-vision')) return provider
  const base = provider.slice(0, -'-vision'.length)
  return base === '' ? provider : base
}

/**
 * Fold `-vision` twin groups into their base provider (read-side merge).
 *
 * A session with vision on keys its provider as `${base}-vision`, so a group
 * saved under that twin id belongs to the same provider. The base entry wins
 * on conflicts, the twin fills only fields the base leaves empty, and a twin
 * without a base entry is rekeyed to its base. Storage converges on the next
 * save, which re-emits entries from this normalized view.
 */
function foldTwinGroups(groups: Record<string, ProviderGroupConfig>): ProviderGroups {
  const source = new Map(Object.entries(groups).map(([key, value]) => [key, value]))
  for (const [key, twin] of source) {
    const base = canonicalGroupProvider(key)
    if (base === key) continue
    const existing = source.get(base)
    if (existing === undefined) {
      source.set(base, twin)
    } else {
      for (const field of ROUTE_FIELDS) {
        if (existing[field] === undefined && twin[field] !== undefined) existing[field] = twin[field]
      }
    }
    source.delete(key)
  }
  const folded: Record<string, ProviderGroupConfig> = {}
  for (const [key, value] of source) setKey(folded, key, value)
  return folded
}

/**
 * The saved group for a provider.
 * @returns the normalized group, or undefined when the provider has no group —
 * which is what leaves the live routes untouched during a switch.
 */
export function groupOf(groups: ProviderGroups | undefined, provider: string): ProviderGroupConfig | undefined {
  if (groups === undefined || provider.trim() === '') return undefined
  if (!Object.prototype.hasOwnProperty.call(groups, provider)) return undefined
  return groups[provider]
}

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
export function groupOfCanonical(groups: ProviderGroups | undefined, provider: string): ProviderGroupConfig | undefined {
  if (groups === undefined || provider.trim() === '') return undefined
  const canonical = canonicalGroupProvider(provider)
  if (canonical !== provider && Object.prototype.hasOwnProperty.call(groups, canonical)) return groups[canonical]
  if (Object.prototype.hasOwnProperty.call(groups, provider)) return groups[provider]
  return undefined
}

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
export function groupOfId(
  groups: ProviderGroups | undefined,
  extras: ProviderGroupExtras | undefined,
  provider: string,
  groupId: string,
): ProviderGroupConfig | undefined {
  if (provider.trim() === '' || groupId.trim() === '') return groupOfCanonical(groups, provider)
  const canonical = canonicalGroupProvider(provider)
  const bucket = extras?.[canonical] ?? extras?.[provider]
  const hit = bucket !== undefined && Object.prototype.hasOwnProperty.call(bucket, groupId)
    ? bucket[groupId]
    : undefined
  return hit === undefined ? groupOfCanonical(groups, provider) : hit.group
}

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
export function groupIdsOf(
  groups: ProviderGroups | undefined,
  extras: ProviderGroupExtras | undefined,
  provider: string,
): readonly string[] {
  const canonical = canonicalGroupProvider(provider)
  const bucket = extras?.[canonical] ?? extras?.[provider]
  const ids = bucket === undefined ? [] : Object.keys(bucket)
  // A provider with neither a stored default nor an extra group exposes no ids,
  // so the switcher stays hidden instead of offering an empty default.
  const hasDefault = groupOfCanonical(groups, provider) !== undefined
  if (!hasDefault && ids.length === 0) return []
  return ['', ...ids]
}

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
export function allGroupsOf(
  groups: ProviderGroups | undefined,
  extras: ProviderGroupExtras | undefined,
  provider: string,
): readonly ProviderGroupConfig[] {
  const base = groupOfCanonical(groups, provider)
  const canonical = canonicalGroupProvider(provider)
  const bucket = extras?.[canonical] ?? extras?.[provider]
  const rest = bucket === undefined ? [] : Object.values(bucket).map(item => item.group)
  return base === undefined ? rest : [base, ...rest]
}

/** Display name for one group id; '' or an unknown id falls back to the id itself. */
export function groupLabelOf(
  extras: ProviderGroupExtras | undefined,
  provider: string,
  groupId: string,
): string {
  const canonical = canonicalGroupProvider(provider)
  const bucket = extras?.[canonical] ?? extras?.[provider]
  const item = bucket?.[groupId]
  return item === undefined || item.label === '' ? groupId : item.label
}

/** Longest accepted group id. */
export const GROUP_ID_MAX_LENGTH = 32

/** Accepted group id shape: letters, digits, hyphen and underscore only. */
const GROUP_ID_PATTERN = /^[A-Za-z0-9_-]+$/

/**
 * Why one proposed group id was refused.
 *
 * The default group has no id of its own, so a blank proposal is refused rather
 * than silently treated as the default: a user who wants the default group
 * selects it in the list, they do not type nothing.
 */
export type GroupIdRejection = 'blank' | 'too-long' | 'charset' | 'duplicate'

/** Outcome of one proposed group id. */
export type GroupIdCheck =
  | { readonly ok: true; readonly id: string }
  | { readonly ok: false; readonly reason: GroupIdRejection }

/**
 * Trim a proposed group id; anything but a string becomes ''.
 * @param raw - the untrusted input value.
 * @returns the trimmed id, or '' when nothing usable was typed.
 */
export function normalizeGroupId(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim() : ''
}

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
export function validateGroupId(raw: unknown, existing: readonly string[] = []): GroupIdCheck {
  const id = normalizeGroupId(raw)
  if (id === '') return { ok: false, reason: 'blank' }
  if (id.length > GROUP_ID_MAX_LENGTH) return { ok: false, reason: 'too-long' }
  if (!GROUP_ID_PATTERN.test(id)) return { ok: false, reason: 'charset' }
  if (existing.some(item => item === id)) return { ok: false, reason: 'duplicate' }
  return { ok: true, id }
}

/** Storage entry for one provider's group; absent or blank route fields become ''. */
export function entryOf(
  provider: string,
  group: ProviderGroupConfig,
  groupId = '',
  label = '',
): ProviderGroupEntry {
  return {
    provider,
    ...(groupId === '' ? {} : { groupId }),
    ...(groupId === '' || label === '' ? {} : { label }),
    compactProvider: group.compactProvider ?? '',
    compactModel: group.compactModel ?? '',
    autoReviewProvider: group.autoReviewProvider ?? '',
    autoReviewModel: group.autoReviewModel ?? '',
    subagentProvider: group.subagentProvider ?? '',
    subagentModel: group.subagentModel ?? '',
    subagentReasoningEffort: group.subagentReasoningEffort ?? '',
    titleProvider: group.titleProvider ?? '',
    titleModel: group.titleModel ?? '',
    memoryProvider: group.memoryProvider ?? '',
    memoryModel: group.memoryModel ?? '',
    memoryReasoningEffort: group.memoryReasoningEffort ?? '',
    visionProvider: group.visionProvider ?? '',
    visionModel: group.visionModel ?? '',
    timelineReportProvider: group.timelineReportProvider ?? '',
    timelineReportModel: group.timelineReportModel ?? '',
    timelineReportReasoningEffort: group.timelineReportReasoningEffort ?? '',
  }
}

/**
 * The stored entry list with one provider's group replaced (an entry) or
 * removed (undefined). Every entry is re-normalized and de-duplicated so a
 * save can never write junk back; the input is never mutated. A blank
 * provider only normalizes.
 */
export function withProviderGroup(storage: unknown, provider: string, group: ProviderGroupConfig | undefined): ProviderGroupsStorage {
  const groups: Record<string, ProviderGroupConfig> = { ...normalizeProviderGroups(storage) }
  if (provider.trim() !== '') {
    if (group === undefined) {
      delete groups[provider]
    } else {
      setKey(groups, provider, group)
    }
  }
  // Rewriting the default group must not drop the extras stored beside it.
  return [...Object.entries(groups).map(([key, value]) => entryOf(key, value)), ...extraEntriesOf(storage)]
}

/**
 * The stored extra-group entries, re-emitted unchanged.
 *
 * Default-group writes rebuild the flat map from scratch, so the extras have to
 * survive that pass; this returns them in storage order.
 * @param storage - the volatile `providerGroups` setting in either shape.
 * @returns the entries carrying a non-blank group id.
 */
function extraEntriesOf(storage: unknown): readonly ProviderGroupEntry[] {
  if (!Array.isArray(storage)) return []
  const rows: ProviderGroupEntry[] = []
  for (const entry of storage) {
    const view = normalizeEntry(entry)
    if (view === undefined || view.provider === '' || view.groupId === '') continue
    rows.push(entryOf(view.provider, view.group, view.groupId, view.label))
  }
  return rows
}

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
export function withProviderGroupExtra(
  storage: unknown,
  provider: string,
  groupId: string,
  group: ProviderGroupConfig | undefined,
  label = '',
): ProviderGroupsStorage {
  const defaults = normalizeProviderGroups(storage)
  const rows: ProviderGroupEntry[] = Object.entries(defaults).map(([key, value]) => entryOf(key, value))
  if (provider.trim() !== '' && groupId.trim() !== '') {
    const kept = extraEntriesOf(storage).filter(row => !(row.provider === provider && row.groupId === groupId))
    if (group !== undefined) kept.push(entryOf(provider, group, groupId, label))
    rows.push(...kept)
  } else {
    rows.push(...extraEntriesOf(storage))
  }
  return rows
}
