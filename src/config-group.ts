/**
 * Global configuration groups.
 *
 * A manual choice or a live deployment default supplies the first layer of
 * capability routes. The ordinary main model is always owned by the session.
 * Legacy main fields are retained for storage and old alias recovery only.
 *
 * Everything here is pure and browser-safe (no host-only imports), so the
 * settings page, the switcher and the host runtime share one definition.
 * Nothing throws on malformed storage.
 *
 * @module
 */

import {
  normalizeGroupId,
  validateGroupId,
  type GroupIdCheck,
  type ProviderGroupRouteField,
} from './provider-group.js'

/** Report-route fields a global group adds on top of the frozen provider-group list. */
export const TIMELINE_REPORT_FIELDS = [
  'timelineReportProvider',
  'timelineReportModel',
  'timelineReportReasoningEffort',
] as const

/** One of those extra fields. */
export type TimelineReportRouteField = typeof TIMELINE_REPORT_FIELDS[number]

/**
 * Route fields one global group carries.
 *
 * The frozen per-provider list plus the report route: the per-provider groups are
 * feature-frozen, so the new fields exist only here and never widen that module.
 */
export type ConfigGroupRouteField = ProviderGroupRouteField | TimelineReportRouteField

/** Route values of one global group. */
export type ConfigGroupRoutes = Partial<Record<ConfigGroupRouteField, string>>

/** Flat settings fields one group's capability routes carry; the frozen list plus the report route. */
const ROUTE_FIELDS: readonly ConfigGroupRouteField[] = Object.freeze([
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
  ...TIMELINE_REPORT_FIELDS,
])

/** Longest accepted group id; the frozen provider-group rule, restated for the settings editor. */
export const CONFIG_GROUP_ID_MAX_LENGTH = 32

/**
 * Group ids ending in this suffix are refused: a group provider route is
 * `ms-<groupId>`, and dsh-vision-router appends `-vision` to every text
 * provider it wraps, so `ms-foo-vision` would otherwise be ambiguous between
 * "group foo, vision twin" and "group foo-vision".
 */
const RESERVED_ID_SUFFIX = '-vision'

/** Legacy data used only to recover previously recorded aliases. */
export interface ConfigGroupMain {
  readonly provider: string
  readonly model: string
  readonly reasoningEffort?: string
}

/** One normalized global group. */
export interface ConfigGroup {
  readonly groupId: string
  /** Display name; '' falls back to the id. */
  readonly label: string
  /** Legacy storage. Never authorizes changing the main model on group selection. */
  readonly main: ConfigGroupMain | undefined
  /** Capability routes; absent fields keep each capability's own default. */
  readonly routes: ConfigGroupRoutes
  /** Explicit effective window; absent derives min(main model, compaction model). */
  readonly contextWindow?: number
  /** Explicit output cap; absent derives the window's tier. */
  readonly maxOutputTokens?: number
}

/** Stored form of one group; '' and 0 mean "not set". */
export interface ConfigGroupEntry {
  groupId: string
  label: string
  mainProvider: string
  mainModel: string
  mainReasoningEffort: string
  compactProvider: string
  compactModel: string
  autoReviewProvider: string
  autoReviewModel: string
  subagentProvider: string
  subagentModel: string
  subagentReasoningEffort: string
  titleProvider: string
  titleModel: string
  memoryProvider: string
  memoryModel: string
  memoryReasoningEffort: string
  visionProvider: string
  visionModel: string
  timelineReportProvider: string
  timelineReportModel: string
  timelineReportReasoningEffort: string
  contextWindow: number
  maxOutputTokens: number
}

/** A non-blank string. Blank values behave exactly like an absent field. */
function present(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

/** A positive safe integer, the only shape an override may take. */
function positiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

/** Whether one id is usable as a global group id. */
function usableGroupId(id: string): boolean {
  if (id === '' || id.length > CONFIG_GROUP_ID_MAX_LENGTH) return false
  if (!/^[A-Za-z0-9_-]+$/.test(id)) return false
  return !id.toLowerCase().endsWith(RESERVED_ID_SUFFIX)
}

/** Normalize one raw entry; undefined for anything that is not a usable group. */
function normalizeEntry(value: unknown): ConfigGroup | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined
  const source = value as Record<string, unknown>
  const groupId = normalizeGroupId(source['groupId'])
  if (!usableGroupId(groupId)) return undefined
  const routes: ConfigGroupRoutes = {}
  for (const field of ROUTE_FIELDS) {
    const item = source[field]
    if (present(item)) routes[field] = item
  }
  const mainProvider = present(source['mainProvider']) ? source['mainProvider'] : ''
  const mainModel = present(source['mainModel']) ? source['mainModel'] : ''
  const mainEffort = present(source['mainReasoningEffort']) ? source['mainReasoningEffort'] : ''
  const main: ConfigGroupMain | undefined = mainProvider === '' || mainModel === ''
    ? undefined
    : (mainEffort === '' ? { provider: mainProvider, model: mainModel } : { provider: mainProvider, model: mainModel, reasoningEffort: mainEffort })
  const label = present(source['label']) ? source['label'] : ''
  const contextWindow = source['contextWindow']
  const maxOutputTokens = source['maxOutputTokens']
  return {
    groupId,
    label,
    main,
    routes,
    ...(positiveInteger(contextWindow) ? { contextWindow } : {}),
    ...(positiveInteger(maxOutputTokens) ? { maxOutputTokens } : {}),
  }
}

/**
 * Strip a raw stored value to well-formed groups, in stored order.
 *
 * Entries without a usable id are dropped rather than repaired: a group id
 * names a provider route, so a malformed one must never reach the registry.
 * The first entry wins when an id repeats.
 */
export function normalizeConfigGroups(raw: unknown): readonly ConfigGroup[] {
  if (!Array.isArray(raw)) return []
  const groups: ConfigGroup[] = []
  const seen = new Set<string>()
  for (const entry of raw) {
    const group = normalizeEntry(entry)
    if (group === undefined || seen.has(group.groupId)) continue
    seen.add(group.groupId)
    groups.push(group)
  }
  return groups
}

/** One group by id; undefined when no such group is configured. */
export function configGroupOf(groups: readonly ConfigGroup[] | undefined, groupId: string): ConfigGroup | undefined {
  if (groups === undefined) return undefined
  const id = normalizeGroupId(groupId)
  return id === '' ? undefined : groups.find(group => group.groupId === id)
}

/** Every configured group id, in stored order. */
export function configGroupIds(groups: readonly ConfigGroup[] | undefined): readonly string[] {
  return groups === undefined ? [] : groups.map(group => group.groupId)
}

/** Storage entry for one group; absent fields become '' and 0. */
export function configGroupEntryOf(group: ConfigGroup): ConfigGroupEntry {
  return {
    groupId: group.groupId,
    label: group.label,
    mainProvider: group.main?.provider ?? '',
    mainModel: group.main?.model ?? '',
    mainReasoningEffort: group.main?.reasoningEffort ?? '',
    compactProvider: group.routes.compactProvider ?? '',
    compactModel: group.routes.compactModel ?? '',
    autoReviewProvider: group.routes.autoReviewProvider ?? '',
    autoReviewModel: group.routes.autoReviewModel ?? '',
    subagentProvider: group.routes.subagentProvider ?? '',
    subagentModel: group.routes.subagentModel ?? '',
    subagentReasoningEffort: group.routes.subagentReasoningEffort ?? '',
    titleProvider: group.routes.titleProvider ?? '',
    titleModel: group.routes.titleModel ?? '',
    memoryProvider: group.routes.memoryProvider ?? '',
    memoryModel: group.routes.memoryModel ?? '',
    memoryReasoningEffort: group.routes.memoryReasoningEffort ?? '',
    visionProvider: group.routes.visionProvider ?? '',
    visionModel: group.routes.visionModel ?? '',
    timelineReportProvider: group.routes.timelineReportProvider ?? '',
    timelineReportModel: group.routes.timelineReportModel ?? '',
    timelineReportReasoningEffort: group.routes.timelineReportReasoningEffort ?? '',
    contextWindow: group.contextWindow ?? 0,
    maxOutputTokens: group.maxOutputTokens ?? 0,
  }
}

/**
 * The stored entry list with one group replaced in place, appended when it is
 * new, or removed when `group` is undefined. Every other entry is re-emitted
 * normalized and de-duplicated, in its original order; the input is never
 * mutated. A group whose own id is unusable is dropped rather than stored.
 */
export function withConfigGroup(storage: unknown, groupId: string, group: ConfigGroup | undefined): readonly ConfigGroupEntry[] {
  const id = normalizeGroupId(groupId)
  const normalized = normalizeConfigGroups(storage)
  const at = normalized.findIndex(item => item.groupId === id)
  // The retired main fields may be incomplete, blank or deliberately left
  // unchanged by an older editor. Copy each raw field from the same revision,
  // including on *other* groups. Never create a new pin from an editor draft.
  const preserved = new Map<string, Record<string, unknown>>()
  if (Array.isArray(storage)) {
    for (const raw of storage) {
      const key = normalizeGroupId(raw?.groupId)
      if (usableGroupId(key) && !preserved.has(key)) preserved.set(key, raw)
    }
  }
  const stored = (item: ConfigGroup): ConfigGroupEntry => {
    const row = configGroupEntryOf(item)
    const old = preserved.get(item.groupId)
    for (const key of ['mainProvider', 'mainModel', 'mainReasoningEffort'] as const) {
      const value = old?.[key]
      row[key] = typeof value === 'string' ? value : ''
    }
    return row
  }
  const rows = normalized.filter(item => item.groupId !== id).map(stored)
  if (group === undefined || !usableGroupId(group.groupId)) return rows
  const row = stored(group)
  // Everything before the old position survives the filter, so the index still
  // addresses the replaced group's slot; a new group goes last.
  if (at < 0) rows.push(row)
  else rows.splice(at, 0, row)
  return rows
}

/** Why one proposed group id was refused. */
export type ConfigGroupIdRejection = 'blank' | 'too-long' | 'charset' | 'duplicate' | 'reserved'

/** Outcome of one proposed group id. */
export type ConfigGroupIdCheck =
  | { readonly ok: true; readonly id: string }
  | { readonly ok: false; readonly reason: ConfigGroupIdRejection }

/**
 * Validate a proposed group id: the frozen provider-group rules plus the
 * reserved `-vision` suffix. `existing` is every id already configured.
 */
export function validateConfigGroupId(raw: unknown, existing: readonly string[] = []): ConfigGroupIdCheck {
  const base: GroupIdCheck = validateGroupId(raw, existing)
  if (!base.ok) return base
  if (base.id.toLowerCase().endsWith(RESERVED_ID_SUFFIX)) return { ok: false, reason: 'reserved' }
  return base
}

/** How many session group states one settings file keeps. */
export const SESSION_GROUP_STATE_LIMIT = 256

/** The main model a session leaves behind when it enters a group, restored when it leaves. */
export interface SessionGroupHome {
  readonly provider: string
  readonly model: string
  readonly reasoningEffort?: string
}

/** One session's desired group; `groupId: ''` means "leave the group and restore `home`". */
export interface SessionGroupState {
  readonly groupId: string
  readonly home?: SessionGroupHome
}

/** Stored form of one session's group state. */
export interface SessionGroupStateEntry {
  session: string
  groupId: string
  homeProvider: string
  homeModel: string
  homeReasoningEffort: string
}

/** Normalize one raw state entry; undefined for anything unusable. */
function normalizeStateEntry(value: unknown): { session: string; state: SessionGroupState } | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined
  const source = value as Record<string, unknown>
  const session = present(source['session']) ? source['session'].trim() : ''
  if (session === '') return undefined
  const groupId = present(source['groupId']) ? source['groupId'].trim() : ''
  const homeProvider = present(source['homeProvider']) ? source['homeProvider'] : ''
  const homeModel = present(source['homeModel']) ? source['homeModel'] : ''
  const homeEffort = present(source['homeReasoningEffort']) ? source['homeReasoningEffort'] : ''
  const home: SessionGroupHome | undefined = homeProvider === '' || homeModel === ''
    ? undefined
    : (homeEffort === '' ? { provider: homeProvider, model: homeModel } : { provider: homeProvider, model: homeModel, reasoningEffort: homeEffort })
  // A state with neither a group nor a home model to restore says nothing.
  if (groupId === '' && home === undefined) return undefined
  return { session, state: home === undefined ? { groupId } : { groupId, home } }
}

/**
 * Strip raw session states to well-formed entries, keyed by session id; the
 * last entry wins when a session repeats. Never throws.
 */
export function normalizeSessionGroupState(raw: unknown): Readonly<Record<string, SessionGroupState>> {
  const states: Record<string, SessionGroupState> = {}
  if (!Array.isArray(raw)) return states
  for (const entry of raw) {
    const view = normalizeStateEntry(entry)
    if (view === undefined) continue
    Object.defineProperty(states, view.session, { value: view.state, enumerable: true, writable: true, configurable: true })
  }
  return states
}

/** One well-formed stored entry. */
function storedEntryOf(view: { session: string; state: SessionGroupState }): SessionGroupStateEntry {
  return {
    session: view.session,
    groupId: view.state.groupId,
    homeProvider: view.state.home?.provider ?? '',
    homeModel: view.state.home?.model ?? '',
    homeReasoningEffort: view.state.home?.reasoningEffort ?? '',
  }
}

/**
 * One session's state list with that session replaced, or removed when it
 * would say nothing. Unrelated sessions keep their order; the input is never
 * mutated, and the oldest entries are dropped past the limit.
 *
 * An omitted `home` keeps the one already stored: a session that leaves its
 * group restores the model it had before it entered, and a session that moves
 * to another group keeps that same model. A given home replaces it.
 */
export function withSessionGroupState(
  raw: unknown,
  session: string,
  groupId: string,
  home?: SessionGroupHome,
): readonly SessionGroupStateEntry[] {
  const id = typeof session === 'string' ? session.trim() : ''
  const kept: SessionGroupStateEntry[] = []
  let stored: SessionGroupHome | undefined
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      const view = normalizeStateEntry(entry)
      if (view === undefined) continue
      if (view.session === id) {
        stored = view.state.home
        continue
      }
      kept.push(storedEntryOf(view))
    }
  }
  const next = normalizeStateEntry(home === undefined
    ? { session: id, groupId, homeProvider: stored?.provider ?? '', homeModel: stored?.model ?? '', homeReasoningEffort: stored?.reasoningEffort ?? '' }
    : { session: id, groupId, homeProvider: home.provider, homeModel: home.model, homeReasoningEffort: home.reasoningEffort ?? '' })
  if (next !== undefined) kept.push(storedEntryOf(next))
  return kept.length > SESSION_GROUP_STATE_LIMIT ? kept.slice(-SESSION_GROUP_STATE_LIMIT) : kept
}

/**
 * One session's state list without that session, home included: what releasing
 * a session's stored group does. Every other session keeps its order, and the
 * input is never mutated.
 */
export function dropSessionGroupState(raw: unknown, session: string): readonly SessionGroupStateEntry[] {
  const id = typeof session === 'string' ? session.trim() : ''
  const kept: SessionGroupStateEntry[] = []
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      const view = normalizeStateEntry(entry)
      if (view === undefined || view.session === id) continue
      kept.push(storedEntryOf(view))
    }
  }
  return kept.length > SESSION_GROUP_STATE_LIMIT ? kept.slice(-SESSION_GROUP_STATE_LIMIT) : kept
}
