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

import { groupIdsOf, groupLabelOf, groupOfId, type ProviderGroupExtras, type ProviderGroups } from './provider-group.js'
import { DEFAULT_ENGINE_POLICY, narrowContextWindow, type EnginePressurePolicy, type RouteCapacity } from './context-window-sync.js'

/** Why one target group cannot be selected right now. */
export type GroupSwitchBlock =
  | 'already-active'
  | 'no-window'
  | 'over-threshold'

/** One selectable group. */
export interface GroupOption {
  readonly id: string
  /** Shown in the switcher; falls back to the id. */
  readonly label: string
  /** Whether this is the group the session currently runs. */
  readonly active: boolean
  /** The group's narrowing window when it differs from the main route capacity. */
  readonly windowTokens?: number | undefined
  /** Absent when the group can be selected. */
  readonly blocked?: GroupSwitchBlock | undefined
}

/** The complete switcher payload the host computes for one session. */
export interface GroupSwitchView {
  readonly provider: string
  /** The group the session runs; `''` is the provider's default group. */
  readonly activeId: string
  readonly groups: readonly GroupOption[]
}

/** Settings this view needs; structurally a subset of the host settings. */
export interface GroupSwitchSettings {
  readonly providerGroups?: ProviderGroups
  readonly providerGroupExtras?: ProviderGroupExtras
  readonly sessionGroupPins?: Readonly<Record<string, { readonly provider: string; readonly groupId: string }>>
}

/** Pressure fraction the official compaction engine uses by default. */
export const GROUP_SWITCH_THRESHOLD_RATIO = DEFAULT_ENGINE_POLICY.thresholdRatio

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
export function groupSwitchView(
  settings: GroupSwitchSettings | undefined,
  provider: string,
  sessionId: string | undefined,
  mainCapacity: RouteCapacity | undefined,
  compactCapacity: (groupId: string) => RouteCapacity | undefined,
  usedTokens: number | undefined,
  policy: EnginePressurePolicy = DEFAULT_ENGINE_POLICY,
): GroupSwitchView {
  if (provider.trim() === '') return { provider: '', activeId: '', groups: [] }
  const ids = groupIdsOf(settings?.providerGroups, settings?.providerGroupExtras, provider)
  const pin = sessionId === undefined ? undefined : settings?.sessionGroupPins?.[sessionId]
  const pinned = pin !== undefined && pin.provider === provider ? pin.groupId : ''
  // A group deleted from the settings must not stay reported as the active one.
  const activeId = ids.includes(pinned) ? pinned : ''
  const groups = ids.map(id => optionFor(id, activeId, provider, settings, mainCapacity, compactCapacity, usedTokens, policy))
  return { provider, activeId, groups }
}

/** One option, with its block reason when the target would be unsafe. */
function optionFor(
  id: string,
  activeId: string,
  provider: string,
  settings: GroupSwitchSettings | undefined,
  mainCapacity: RouteCapacity | undefined,
  compactCapacity: (groupId: string) => RouteCapacity | undefined,
  usedTokens: number | undefined,
  policy: EnginePressurePolicy,
): GroupOption {
  const label = id === '' ? groupLabelOf(settings?.providerGroupExtras, provider, '') || '' : groupLabelOf(settings?.providerGroupExtras, provider, id)
  const active = id === activeId
  // A group with no compaction route of its own cannot narrow anything, so it
  // stays selectable; the capacity lookup below reports that as `no-window`.
  if (groupOfId(settings?.providerGroups, settings?.providerGroupExtras, provider, id) === undefined && id !== '') {
    return { id, label, active, ...(active ? { blocked: 'already-active' as const } : {}) }
  }
  if (mainCapacity === undefined) return { id, label, active, ...(active ? { blocked: 'already-active' as const } : {}) }
  const result = narrowContextWindow(mainCapacity, compactCapacity(id), policy)
  if (result.kind === 'kept') {
    return active
      ? { id, label, active: true, blocked: 'already-active' }
      : { id, label, active: false, blocked: result.reason === 'no-compact-capacity' ? 'no-window' : undefined }
  }
  const windowTokens = result.contextWindow
  // The active row reports the window it actually runs; a target also carries
  // it plus the block reason when the running context already exceeds it.
  if (active) return { id, label, active: true, windowTokens, blocked: 'already-active' }
  // Block on the threshold the engine actually prices (window fraction capped
  // by the headroom-burdened budget), never on a bare ratio guess.
  const over = usedTokens !== undefined && usedTokens >= result.thresholdTokens
  return {
    id,
    label,
    active: false,
    windowTokens,
    ...(over ? { blocked: 'over-threshold' as const } : {}),
  }
}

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
export function switchBlockOf(view: GroupSwitchView, groupId: string): GroupSwitchBlock | undefined {
  const option = view.groups.find(item => item.id === groupId)
  if (option === undefined) return 'no-window'
  return option.blocked
}
