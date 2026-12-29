import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { ModelProviderGroup } from '@deepseek-ai/dsh-api-settings-controller/types'
import type { ConfigForm, ConfigFormSnapshot } from '@deepseek-ai/dsh-client-ui-settings/client'
import type { InjectFace } from '@deepseek-ai/dsh-client-ui-slots'
import { deriveAutoReviewAllowlist, routePairConfigured, subagentModeForEnabled, type CapabilityRouteView, type CompactionThresholdView, type MemoryRouteView, type ModelSwitchSettingsView, type TimelineReportView, type ReviewStatusView, type SubagentSettingsView, type ToolCatalogRow } from '../client-contract.js'
import { DEFAULT_READ_ONLY_TOOLS, isAllowedByList, resolveToolSource, validateAllowEntry } from '../tool-allowlist.js'
import { groupOf, normalizeProviderGroups, type ProviderGroupConfig } from '../provider-group.js'
import { normalizeConfigGroups, type ConfigGroup } from '../config-group.js'
import { ConfigGroupsCard } from './ConfigGroupsCard.js'
import { probeAuxiliaryDelegation, type AuxiliaryDelegationStatus } from './auxiliary-delegation.js'
import { capabilityGroupPins, type CapabilityGroupPin } from '../session-route.js'
import type { RuntimeCapabilities } from '../runtime-capabilities.js'
import type { ModelSwitchLocaleKey } from './locales.js'
import { resolveEnginePolicy } from '../context-window-sync.js'
import { isAgentRole, matchCatalogModel } from './antigravity-catalog.ts'
import { deriveRouteChoices, groupProviderChoices as groupProviderOptions, selectRouteModel, useSettingsCatalog, type Choice, type RouteModelSelection, type SettingsCatalogPayload } from './main-row-controller.js'
import css from './ModelSwitchSettings.module.css'
import type { ConfigViewForm, ConfigViewOp } from './derived-config-form.js'

export interface ModelSwitchSettingsFace {
  t: (key: ModelSwitchLocaleKey) => string
  hooks: { subagentSettings: ConfigViewForm<SubagentSettingsView>; autoReviewSettings: ConfigViewForm<CapabilityRouteView>; compactionSettings: ConfigViewForm<CapabilityRouteView>; titleSettings: ConfigViewForm<CapabilityRouteView>; memorySettings: ConfigViewForm<MemoryRouteView>; visionSettings: ConfigViewForm<CapabilityRouteView>; timelineReportSettings: ConfigViewForm<TimelineReportView>; compactionThresholdSettings: ConfigViewForm<CompactionThresholdView>; switchSettings: Pick<ConfigForm<ModelSwitchSettingsView>, 'getSnapshot' | 'subscribe'> }
  capabilities: RuntimeCapabilities
  /** Live plane owner read from the Host; absent when the tools endpoint is unreachable. */
  readAuxiliaryDelegation?: () => Promise<'official' | 'plugin' | AuxiliaryDelegationStatus | undefined>
  /**
   * Apply one row's changes as a SINGLE revision-fenced write, so a refused
   * write can never leave a half-written provider/model pair behind.
   */
  saveSubagent: (ops: readonly ConfigViewOp<SubagentSettingsView>[]) => Promise<void>
  saveCapability: (route: 'autoReview' | 'compaction' | 'title' | 'memory' | 'vision' | 'timelineReport', ops: readonly ConfigViewOp<CapabilityRouteView>[]) => Promise<void>
  /** The memory row save; its ops carry the reasoning-effort field alongside the pair. */
  saveMemory: (ops: readonly ConfigViewOp<MemoryRouteView>[]) => Promise<void>
  /** The Timeline report row save; its ops carry the reasoning-effort field and the output budget alongside the pair. */
  saveTimelineReport: (ops: readonly ConfigViewOp<TimelineReportView>[]) => Promise<void>
  /** The compaction threshold save; headroom and summary budget land as one write. */
  saveCompactionThreshold: (ops: readonly ConfigViewOp<CompactionThresholdView>[]) => Promise<void>
  /** Persist the read-only skip switch and its allowlist as one atomic write. */
  saveReviewAllowlist: (value: { enabled: boolean; tools: readonly string[] }) => Promise<void>
  /** The Host's live tool catalog; absent on a Host without the `tools` RPC endpoint. */
  scanTools?: () => Promise<{ rows: readonly ToolCatalogRow[]; status?: ReviewStatusView; catalogView?: 'full' | 'program-only' | 'unavailable' }>
  /** Reads the live reviewer counters/filter status on mount without scanning the catalog list. */
  readReviewStatus?: () => Promise<ReviewStatusView | undefined>
  /** Replace or remove (undefined) one provider's default capability group. */
  saveProviderGroup: (provider: string, group: ProviderGroupConfig | undefined) => Promise<void>
  /** Replace or remove (undefined) one global configuration group. */
  saveConfigGroup: (groupId: string, group: ConfigGroup | undefined) => Promise<void>
  /** Flip the global-groups switch. */
  setDefaultConfigGroup: (groupId: string) => Promise<void>
  setConfigGroupsEnabled: (enabled: boolean) => Promise<void>
  /** Flip the effective-window narrowing switch. */
  setContextWindowSync: (enabled: boolean) => Promise<void>
  loadCatalog: () => Promise<SettingsCatalogPayload>
  /** Host capabilities long-poll; absent in legacy faces, which keep the static-capabilities path. */
  subscribeProviderOrder?: (listener: () => void) => () => void
  /** ProviderDirectory-owned role lookup; absent when the owner seam is unavailable. */
  providerRoleOf?: (key: string) => string
}

/**
 * The page's props: only the injected face.
 *
 * It reads nothing from the surface that renders it, so the Settings section and the
 * sidebar panel render the SAME component from the same face — a control can never
 * exist in one projection and not the other.
 */
export type ModelSwitchSettingsProps = InjectFace<ModelSwitchSettingsFace>
type RouteId = 'subagent' | 'autoReview' | 'compaction' | 'compactionThreshold' | 'windowSync' | 'sessionTitle' | 'memory' | 'vision' | 'timelineReport' | 'providerGroups' | 'allowlist'
type RouteIconKind = RouteId

/** The report budget written onto the official row when the deployment set none. */
const REPORT_BUDGET_TARGET = 8192

/** 16384 is the largest value the official response byte cap can still hold. */
const REPORT_BUDGET_CHOICES: Choice[] = [4096, 8192, 12288, 16384].map(value => ({ id: String(value), name: String(value) }))

/**
 * The report budget the card SHOWS for one draft.
 *
 * A stored 0 means "use the plugin target" everywhere else in this plugin
 * (`reportMaxTokensOf` reads it that way, and the host drops 0 from its snapshot),
 * so the card must never render it as a literal 0.
 */
function reportBudgetOf(draft: TimelineReportView | undefined): number {
  const stored = draft?.maxTokens
  return stored !== undefined && stored > 0 ? stored : REPORT_BUDGET_TARGET
}

/**
 * Headroom choices: the official 65,536, then the values that actually move a
 * short window. Every one of them is a number the engine's own schema accepts.
 */
const HEADROOM_CHOICES: Choice[] = [65_536, 32_768, 16_384, 8_192].map(value => ({ id: String(value), name: String(value) }))

/** Summarization budgets; the official rule derives one from the headroom when empty. */
const SUMMARY_BUDGET_CHOICES: Choice[] = [16_384, 32_768, 65_536].map(value => ({ id: String(value), name: String(value) }))

/** A token count worth writing, or undefined to unset the field. */
function writableTokens(value: number | undefined, minimum: number): number | undefined {
  return value !== undefined && Number.isSafeInteger(value) && value >= minimum ? value : undefined
}

function cx(...values: Array<string | undefined | false>): string { return values.filter(Boolean).join(' ') }
function compact(...values: Array<string | undefined>): string { return values.filter((value): value is string => value !== undefined && value !== '').join(' · ') }

/**
 * The layering line under a capability card.
 *
 * The card's own summary is the deployment-wide default ("默认（无组时）"); a
 * provider group overrides it for that provider's sessions, so name the pins
 * instead of letting the default look like the effective route.
 * @param t - settings locale lookup.
 * @param pins - the capability's provider-group pins.
 * @returns The line, or undefined when no group pins this capability.
 */
function groupNote(t: ModelSwitchSettingsProps['t'], pins: readonly CapabilityGroupPin[]): string | undefined {
  if (pins.length === 0) return undefined
  const listed = pins.slice(0, 3)
    .map(pin => `${pin.provider} → ${pin.route.provider} · ${pin.route.model}${pin.reasoningEffort === undefined ? '' : ` · ${pin.reasoningEffort}`}`)
    .join('；')
  return pins.length > 3
    ? t('groupOverridesMore').replace('{listed}', listed).replace('{count}', String(pins.length))
    : t('groupOverridesLabel').replace('{pins}', listed)
}

/** A complete pinned pair; either half blank leaves the capability at its default. */
function draftPair(provider: string | undefined, model: string | undefined): { provider: string; model: string } | undefined {
  return provider !== undefined && provider.trim() !== '' && model !== undefined && model.trim() !== '' ? { provider, model } : undefined
}

function RouteIcon({ kind }: { kind: RouteIconKind }): ReactNode {
  if (kind === 'providerGroups') return <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M3 5.5h12M3 12.5h12" stroke="currentColor" strokeLinecap="round" /><circle cx="6.5" cy="5.5" r="2" stroke="currentColor" /><circle cx="11.5" cy="12.5" r="2" stroke="currentColor" /></svg>
  if (kind === 'compaction') return <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M5 3.5 9 7.5l4-4M5 14.5 9 10.5l4 4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" /></svg>
  if (kind === 'subagent') return <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><circle cx="6" cy="6" r="2.5" stroke="currentColor" /><circle cx="12.5" cy="11.5" r="2" stroke="currentColor" /><path d="M3 14c.4-2.5 1.6-4 3-4s2.6 1.5 3 4M10 7.5c.5-.8 1.3-1.2 2.2-1.2 1.5 0 2.6 1 2.8 2.7" stroke="currentColor" strokeLinecap="round" /></svg>

  if (kind === 'autoReview') return <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M9 2.5 14.5 4.8v4.1c0 3.1-2.3 5.7-5.5 6.6-3.2-.9-5.5-3.5-5.5-6.6V4.8L9 2.5Z" stroke="currentColor" strokeLinejoin="round" /><path d="m6.6 8.9 1.7 1.7 3.2-3.4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" /></svg>
  if (kind === 'sessionTitle') return <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M3 4.5h7.5l4.2 4.2-5.7 5.7L3 9.8V4.5Z" stroke="currentColor" strokeLinejoin="round" /><circle cx="6.2" cy="7.2" r="1.1" stroke="currentColor" /></svg>
  if (kind === 'memory') return <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M4.5 3.5h9v11h-9z" stroke="currentColor" strokeLinejoin="round" /><path d="M7 6.5h4M7 9h4M7 11.5h2.5" stroke="currentColor" strokeLinecap="round" /></svg>
  if (kind === 'vision') return <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M9 4.5C5.9 4.5 3.6 6.7 2.5 9c1.1 2.3 3.4 4.5 6.5 4.5S14.4 11.3 15.5 9C14.4 6.7 12.1 4.5 9 4.5Z" stroke="currentColor" strokeLinejoin="round" /><circle cx="9" cy="9" r="2" stroke="currentColor" /></svg>
  return null
}

function RouteCard({ title, summary, hint, note, icon, open, onToggle, disabled = false, badge, badgeWarn = false, trailing, expandable = true, withheld = false, children }: {
  title: string; summary: string; hint?: string; note?: string | undefined; icon: RouteIconKind; open: boolean; onToggle: () => void; disabled?: boolean; badge?: string; badgeWarn?: boolean; trailing?: ReactNode; expandable?: boolean; withheld?: boolean; children?: ReactNode
}): ReactNode {
  // `withheld` keeps the card out of the tree when the official plane owns this
  // capability: a card that saves a value nothing reads would be a lie.
  if (withheld) return null
  const header = <button type="button" className={css.routeHeader} disabled={disabled} aria-expanded={disabled || !expandable ? undefined : open} onClick={onToggle}>
    <span className={css.routeIcon}><RouteIcon kind={icon} /></span>
    <span className={css.routeCopy}>
      <span className={css.routeName}>{title}{badge === undefined ? null : <i className={cx(css.badge, badgeWarn && css.badgeWarn)}>{badge}</i>}</span>
      <span className={css.routeSummary}>{summary}</span>
      {note === undefined ? null : <span className={css.hint}>{note}</span>}
      {hint === undefined ? null : <span className={css.hint}>{hint}</span>}
    </span>
    {disabled || !expandable ? null : <svg className={css.chevron} width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="m4 5 3 3 3-3" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" /></svg>}
  </button>
  return <article className={cx(css.routeCard, open && css.routeCardOpen, disabled && css.routeCardUnavailable)}>
    {trailing === undefined ? header : <div className={css.routeHeaderRow}>{header}{trailing}</div>}
    {open && !disabled ? <div className={css.cardBody}>{children}</div> : null}
  </article>
}

function InstantSwitch({ checked, disabled, label, onChange }: {
  checked: boolean; disabled: boolean; label: string; onChange: (value: boolean) => void
}): ReactNode {
  return <button type="button" className={cx(css.switch, checked && css.switchOn)} role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => { if (!disabled) onChange(!checked) }}>
    <i />
  </button>
}

function Field({ label, value, disabled, choices, onChange, full = false, emptyLabel = '—' }: { label: string; value: string | undefined; disabled: boolean; choices: readonly Choice[]; onChange: (value: string) => void; full?: boolean; emptyLabel?: string }): ReactNode {
  // A fixed step list cannot express every stored value (a headroom typed inside
  // the auto range, a report budget outside the shipped steps). A `<select>` whose
  // value matches no option renders a placeholder while the draft keeps the real
  // number, so saving would write a value the card never showed. The stored value
  // becomes its own option instead.
  const current = value ?? ''
  const options = current !== '' && !choices.some(option => option.id === current)
    ? [{ id: current, name: current }, ...choices]
    : choices
  return <label className={cx(css.field, full && css.fieldFull)}><span className={css.fieldLabel}>{label}</span><select className={css.input} disabled={disabled} value={current} onChange={event => { onChange(event.target.value) }}><option value="">{emptyLabel}</option>{options.map(option => <option key={option.id} value={option.id}>{option.name}{option.unavailable === true ? ' ⚠' : ''}</option>)}</select></label>
}

function Actions({ t, busy, disabled, message, extra, onCancel, onSave }: { t: ModelSwitchSettingsFace['t']; busy: boolean; disabled: boolean; message?: string; extra?: ReactNode; onCancel: () => void; onSave: () => void }): ReactNode {
  return <div className={css.cardFooter}>{message === undefined ? null : <p className={cx(css.hint, css.message)}>{message}</p>}{extra}<button type="button" className={cx(css.button, css.secondaryButton)} disabled={busy} onClick={onCancel}>{t('cancel')}</button><button type="button" className={cx(css.button, css.primaryButton)} disabled={disabled} onClick={onSave}>{busy ? t('saving') : t('save')}</button></div>
}

/**
 * One editable row draft.
 *
 * Only a PRISTINE draft follows the accepted snapshot. A draft the user has
 * edited is never overwritten by an incoming snapshot — another tab's write, or
 * the recovery read that follows a refused write, would otherwise discard the
 * typed values and make the page look like it rolled back on its own. The user
 * either saves the draft or cancels it back to the accepted value.
 * @param snapshot - the accepted form snapshot for this row.
 * @returns the draft, its setter, and a reset that re-adopts the accepted value.
 */
function useDraft<T>(snapshot: ConfigFormSnapshot<T>): [T | undefined, (value: T | undefined) => void, () => void] {
  const [draft, setDraft] = useState<T | undefined>(snapshot.value)
  const pristine = useRef(true)
  useEffect(() => {
    if (!pristine.current) return
    setDraft(snapshot.value)
  }, [snapshot.revision, snapshot.value])
  const set = useCallback((value: T | undefined): void => {
    pristine.current = false
    setDraft(value)
  }, [])
  const reset = useCallback((): void => {
    pristine.current = true
    setDraft(snapshot.value)
  }, [snapshot.value])
  return [draft, set, reset]
}

/**
 * Whether the Host keeps this namespace only in memory.
 *
 * 0.2.x published the policy on every snapshot (`mode: 'memory'`); 0.3.0
 * dropped the field and reports the same state as a namespace that can never
 * be written. Reading both shapes keeps one page correct on either Host.
 * @param form - any settings form snapshot.
 * @returns true when the document is process-local, so no write can persist.
 */
function memoryOnly(form: ConfigFormSnapshot<unknown>): boolean {
  const legacy = (form as { readonly mode?: unknown }).mode
  if (typeof legacy === 'string') return legacy === 'memory'
  return form.status === 'unavailable' && !form.writable
}
function routeName(groups: readonly ModelProviderGroup[], route: CapabilityRouteView | undefined): string {
  if (route === undefined) return ''
  const provider = groups.find(group => group.id === route.provider)
  const model = matchCatalogModel(provider?.models ?? [], route.model)?.model
  return compact(provider?.name ?? route.provider, model?.name ?? route.model)
}

function routeDefaultEffort(groups: readonly ModelProviderGroup[], route: CapabilityRouteView | undefined): string | undefined {
  if (route === undefined) return undefined
  const matched = matchCatalogModel(groups.find(group => group.id === route.provider)?.models ?? [], route.model)
  return matched?.effort ?? matched?.model.reasoning?.defaultEffort
}

/**
 * The effort caption for the subagent summary: a stored effort is the pinned
 * one ("已固定 · High"); an unset effort follows the provider default and says
 * so ("Provider 默认 · High"), using the same effort-name lookup the picker does.
 */
function subagentEffortSegment(
  t: (key: ModelSwitchLocaleKey) => string,
  matched: ReturnType<typeof matchCatalogModel>,
  pinned: string,
  defaultEffort: string | undefined,
): string {
  const effortName = (id: string): string => matched?.model.reasoning?.efforts.find(level => level.id === id)?.name ?? id
  if (pinned !== '') return compact(t('effortPinned'), effortName(pinned))
  return defaultEffort === undefined ? t('providerDefaultShort') : compact(t('providerDefaultShort'), effortName(defaultEffort))
}

/** The catalog head route; capability switches pin here when turned On. */
function firstCatalogRoute(groups: readonly ModelProviderGroup[]): RouteModelSelection | undefined {
  const provider = groups[0]
  const model = provider?.models[0]
  return provider === undefined || model === undefined ? undefined : selectRouteModel(groups, provider.id, model.id)
}
/**
 * Whether the memory-distillation card and its provider-group row render.
 *
 * Withdrawn for the 0.4.47 hotfix: the card shipped before the route was proven
 * to move the plugin's distillation calls (`docs/route-verification.md`, memory
 * row), which is the "UI without function" the withdrawal exists to undo. The
 * adapter and the `memoryProvider`/`memoryModel` settings stay so the backend
 * can be finished without a schema change; this flips back to `true` only after
 * the probe records L1/L2/L3 on the pinned route.
 *
 * Typed as `boolean` on purpose: a literal `false` would let the bundler drop
 * the card's code, and the point is to restore exactly this UI later.
 */
const MEMORY_CAPABILITY_UI: boolean = true

/**
 * Whether the vision-router card and its provider-group row render.
 *
 * The card needs dsh-vision-router on the Host to have any effect; the adapter
 * row no-ops without it, and this flag keeps the UI shippable behind a single
 * constant the same way the memory card was (typed as boolean so the bundler
 * cannot drop the card's code when it is on).
 */
const VISION_CAPABILITY_UI: boolean = true
/** The Timeline report route: the deployment-wide pair a report falls back to. */
const TIMELINE_REPORT_CAPABILITY_UI: boolean = true

export function ModelSwitchSettings(props: ModelSwitchSettingsProps): ReactNode {
  // The catalog state machine keeps the last good groups across a transient load
  // failure and exposes reload(); groups already include the host's load
  // failures as model-less providers, so a hiccup never renders as "deleted".
  const { groups, status: catalogStatus, error: catalogError, reload: reloadCatalog } = useSettingsCatalog(props)
  const subagent = props.useSubagentSettings(value => value)

  const autoReview = props.useAutoReviewSettings(value => value)
  const compaction = props.useCompactionSettings(value => value)
  const sessionTitle = props.useTitleSettings(value => value)
  const memory = props.useMemorySettings(value => value)
  const vision = props.useVisionSettings(value => value)
  const timelineReport = props.useTimelineReportSettings(value => value)
  const compactionThreshold = props.useCompactionThresholdSettings(value => value)
  const switchSettings = props.useSwitchSettings(value => value)
  const [open, setOpen] = useState<RouteId | undefined>()
  const [subagentDraft, setSubagentDraft, resetSubagent] = useDraft(subagent)
  const [autoReviewDraft, setAutoReviewDraft, resetAutoReview] = useDraft(autoReview)
  const [compactionDraft, setCompactionDraft, resetCompaction] = useDraft(compaction)
  const [titleDraft, setTitleDraft, resetTitle] = useDraft(sessionTitle)
  const [memoryDraft, setMemoryDraft, resetMemory] = useDraft(memory)
  const [visionDraft, setVisionDraft, resetVision] = useDraft(vision)
  const [timelineReportDraft, setTimelineReportDraft, resetTimelineReport] = useDraft(timelineReport)
  const [compactionThresholdDraft, setCompactionThresholdDraft, resetCompactionThreshold] = useDraft(compactionThreshold)
  const [busy, setBusy] = useState<RouteId | undefined>()
  const [message, setMessage] = useState<{ route: RouteId; text: string } | undefined>()
  /** The provider whose single (default) group the card below edits. */
  const [groupProvider, setGroupProvider] = useState<string>('')
  const [groupDraft, setGroupDraft] = useState<ProviderGroupConfig | undefined>(undefined)
  const [configGroupBusy, setConfigGroupBusy] = useState(false)
  const [configGroupMessage, setConfigGroupMessage] = useState<string | undefined>(undefined)
  const [allowlistQuery, setAllowlistQuery] = useState('')
  const [catalogRows, setCatalogRows] = useState<readonly ToolCatalogRow[] | undefined>(undefined)
  const [catalogState, setCatalogState] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle')
  const [catalogView, setCatalogView] = useState<'full' | 'program-only' | 'unavailable' | undefined>(undefined)
  const [reviewStatus, setReviewStatus] = useState<ReviewStatusView | undefined>(undefined)
  const readReviewStatusRef = useRef(props.readReviewStatus)
  readReviewStatusRef.current = props.readReviewStatus
  useEffect(() => {
    let alive = true
    void readReviewStatusRef.current?.().then(status => { if (alive && status !== undefined) setReviewStatus(status) }, () => undefined)
    return () => { alive = false }
  }, [])
  // Both lists are normalized for rendering, and normalization always builds a new
  // array. Memoized on the stored value so a parent re-render (this page re-renders
  // on every settings-document broadcast) keeps the same reference: the group card
  // adopts the stored version when its input changes, so an unstable reference
  // would overwrite an edit in progress on every unrelated render.
  const storedProviderGroups = switchSettings.value?.providerGroups
  const storedConfigGroups = switchSettings.value?.configGroups
  const providerGroups = useMemo(() => normalizeProviderGroups(storedProviderGroups), [storedProviderGroups])
  const configGroups = useMemo(() => normalizeConfigGroups(storedConfigGroups), [storedConfigGroups])
  // The layering each capability card reports: its summary is the default used
  // when no provider group applies, and these are the groups that override it.
  const groupPins = {
    autoReview: capabilityGroupPins(providerGroups, 'autoReview'),
    compaction: capabilityGroupPins(providerGroups, 'compaction'),
    title: capabilityGroupPins(providerGroups, 'title'),
    memory: capabilityGroupPins(providerGroups, 'memory'),
    vision: capabilityGroupPins(providerGroups, 'vision'),
    subagent: capabilityGroupPins(providerGroups, 'subagent'),
    timelineReport: capabilityGroupPins(providerGroups, 'timelineReport'),
  }
  /**
   * Seed an unsaved group from the live routes.
   *
   * All four per-session capabilities (compaction, autoReview, sessionTitle,
   * subagent) are seeded from their active deployment-wide cards so a newly
   * edited provider group starts from the currently active configuration.
   */
  const seedGroupFromActive = (): ProviderGroupConfig => {
    const compactionPin = compaction.value !== undefined && routePairConfigured(compaction.value)
      ? { provider: compaction.value.provider ?? '', model: compaction.value.model ?? '' }
      : undefined
    const reviewPin = autoReview.value !== undefined && routePairConfigured(autoReview.value)
      ? { provider: autoReview.value.provider ?? '', model: autoReview.value.model ?? '' }
      : undefined
    const title = sessionTitle.value !== undefined && routePairConfigured(sessionTitle.value)
      ? { provider: sessionTitle.value.provider ?? '', model: sessionTitle.value.model ?? '' }
      : undefined
    const fixedSubagent = subagent.value !== undefined && subagent.value.mode === 'fixed' && routePairConfigured(subagent.value)
      ? { provider: subagent.value.provider ?? '', model: subagent.value.model ?? '', reasoningEffort: subagent.value.reasoningEffort }
      : undefined
    const memoryPin = memory.value !== undefined && routePairConfigured(memory.value)
      ? { provider: memory.value.provider ?? '', model: memory.value.model ?? '', reasoningEffort: memory.value.reasoningEffort }
      : undefined
    const visionPin = vision.value !== undefined && routePairConfigured(vision.value)
      ? { provider: vision.value.provider ?? '', model: vision.value.model ?? '' }
      : undefined
    return {
      ...(compactionPin === undefined ? {} : { compactProvider: compactionPin.provider, compactModel: compactionPin.model }),
      ...(reviewPin === undefined ? {} : { autoReviewProvider: reviewPin.provider, autoReviewModel: reviewPin.model }),
      ...(title === undefined ? {} : { titleProvider: title.provider, titleModel: title.model }),
      ...(fixedSubagent === undefined ? {} : {
        subagentProvider: fixedSubagent.provider,
        subagentModel: fixedSubagent.model,
        ...(fixedSubagent.reasoningEffort === undefined ? {} : { subagentReasoningEffort: fixedSubagent.reasoningEffort }),
      }),
      ...(memoryPin === undefined ? {} : {
        memoryProvider: memoryPin.provider,
        memoryModel: memoryPin.model,
        ...(memoryPin.reasoningEffort === undefined || memoryPin.reasoningEffort === '' ? {} : { memoryReasoningEffort: memoryPin.reasoningEffort }),
      }),
      ...(visionPin === undefined ? {} : { visionProvider: visionPin.provider, visionModel: visionPin.model }),
    }
  }
  /** The stored group this editor last adopted, so an unrelated broadcast cannot reset it. */
  const adoptedGroupSignature = useRef<string | undefined>(undefined)
  /**
   * Reload the editor draft: the saved group when one exists, else a seed from the live routes.
   *
   * This page re-renders on every settings broadcast, and each broadcast rebuilds both
   * the stored list and the capability drafts, so deriving the reload from those
   * identities would discard an edit in progress on every unrelated write. The stored
   * group's own serialization is the only signal that matters: when it did not move,
   * the draft the human is typing stays.
   */
  const resyncGroupDraft = (): void => {
    if (groupProvider === '') {
      setGroupDraft(undefined)
      return
    }
    const stored = groupOf(providerGroups, groupProvider)
    const signature = JSON.stringify(stored ?? null)
    if (adoptedGroupSignature.current === signature) return
    adoptedGroupSignature.current = signature
    setGroupDraft(stored ?? seedGroupFromActive())
  }
  /** Open the editor on the provider in use: the first configured group, else the catalog head. */
  useEffect(() => {
    if (groupProvider !== '') return
    const configured = Object.keys(providerGroups)[0]
    const initial = configured ?? groups[0]?.id
    if (initial !== undefined && initial.trim() !== '') setGroupProvider(initial)
  }, [groupProvider, providerGroups, groups])
  /** Reload the draft whenever the selected provider or the stored settings change. */
  useEffect(() => {
    resyncGroupDraft()
  }, [groupProvider, switchSettings.value, subagent.value, autoReview.value, compaction.value, sessionTitle.value, memory.value, vision.value])
  if ([subagent, switchSettings, sessionTitle].some(form => memoryOnly(form))) {
    return <main className={css.section}>
      <h1 className={css.title}>{props.t('title')}</h1>
      <p role="status" className={css.hint}>{props.t('remoteSettingsUnavailable')}</p>
    </main>
  }
  // `auxiliaryDelegation` is a shape of its own (state + task ids), never a
  // reason-bearing capability, so it stays out of this lookup.
  const unavailable = (key: Exclude<keyof RuntimeCapabilities, 'auxiliaryDelegation' | 'compactionWholeWindow'>): string => { const reason = props.capabilities[key].reason; return reason === undefined ? props.t('unavailable') : props.t(('reason.' + reason) as ModelSwitchLocaleKey) }
  // Withheld cards: the official auxiliary-model plane owns naming, auto review
  // and timeline reports on this host, so those three cards would only offer a
  // setting nothing reads.
  // The static capabilities above cannot know what this Host actually ships, so
  // the live owner is read once on mount and wins over the baked-in default.
  const switchValue = switchSettings.value
  const [delegated, setDelegated] = useState(props.capabilities.auxiliaryDelegation?.state === 'official' || switchValue?.auxiliaryDelegated === true)
  const [migrationFailed, setMigrationFailed] = useState(false)
  const [wholeWindowPressure, setWholeWindowPressure] = useState(props.capabilities.compactionWholeWindow === true || switchValue?.compactionWholeWindow === true)
  useEffect(() => {
    const controller = new AbortController()
    void (async (): Promise<void> => {
      // The plugin's own RPC is not wired on every mount, and the `tools` endpoint is
      // same-origin anyway: the face read is tried first, and the HTTP probe both
      // covers the unwired case and carries the migration flag the face does not.
      const wired = await props.readAuxiliaryDelegation?.().catch(() => undefined)
      const viaFace = typeof wired === 'string' ? wired : wired?.state
      const pressureViaFace = typeof wired === 'object' ? wired?.compactionWholeWindow : undefined
      if (controller.signal.aborted) return
      if (viaFace !== undefined) setDelegated(viaFace === 'official')
      if (pressureViaFace !== undefined) setWholeWindowPressure(pressureViaFace)
      const probed: AuxiliaryDelegationStatus | undefined = await probeAuxiliaryDelegation({ signal: controller.signal })
      if (controller.signal.aborted) return
      // A Host that is still composing answers nothing for a moment; the baked-in
      // default stands until a read finally says which plane is live.
      if (viaFace === undefined && probed?.state !== undefined) setDelegated(probed.state === 'official')
      if (probed?.migrationFailed === true) setMigrationFailed(true)
      if (pressureViaFace === undefined && probed?.compactionWholeWindow !== undefined) setWholeWindowPressure(probed.compactionWholeWindow)
    })()
    return () => { controller.abort() }
  }, [])
  // The settings projection carries the same flag, so a re-read of the sheet (or a
  // host rebuild) updates the decision without a second request. Only a CHANGE of
  // that projection may override the live read: hiding a card is recoverable by
  // reopening the page, while showing a route the official plane owns is a control
  // that silently does nothing.
  const projectedPressure = switchValue?.compactionWholeWindow
  useEffect(() => { if (projectedPressure === true) setWholeWindowPressure(true) }, [projectedPressure])
  const projectedDelegation = switchValue?.auxiliaryDelegated
  const adoptedProjection = useRef<boolean | undefined>(undefined)
  useEffect(() => {
    if (adoptedProjection.current === projectedDelegation) return
    adoptedProjection.current = projectedDelegation
    if (projectedDelegation !== undefined) setDelegated(projectedDelegation)
  }, [projectedDelegation])
  const toggle = (route: RouteId): void => { setOpen(current => current === route ? undefined : route); setMessage(undefined) }
  const subagentRoute = subagentDraft === undefined ? undefined : { ...(subagentDraft.provider === undefined ? {} : { provider: subagentDraft.provider }), ...(subagentDraft.model === undefined ? {} : { model: subagentDraft.model }) }
  const subagentCatalogModel = matchCatalogModel(groups.find(group => group.id === subagentDraft?.provider)?.models ?? [], subagentDraft?.model)
  const subagentChoices = deriveRouteChoices(groups, subagentCatalogModel === undefined ? subagentRoute : { ...subagentRoute, model: subagentCatalogModel.model.id })
  const subagentEfforts = ((): Choice[] => {
    const matched = subagentCatalogModel
    const efforts = (matched?.model.reasoning?.efforts ?? []).map(effort => ({ id: effort.id, name: effort.name }))
    if (subagentDraft?.reasoningEffort !== undefined && !efforts.some(option => option.id === subagentDraft.reasoningEffort)) efforts.push({ id: subagentDraft.reasoningEffort, name: subagentDraft.reasoningEffort })
    return efforts
  })()
  const defaultEffort = routeDefaultEffort(groups, subagentRoute)
  const autoReviewChoices = deriveRouteChoices(groups, autoReviewDraft)
  const autoReviewOn = routePairConfigured(autoReview.value)
  const compactionChoices = deriveRouteChoices(groups, compactionDraft)
  const compactionOn = routePairConfigured(compaction.value)
  /**
   * The policy the engine will be built with, as far as this page can price it.
   *
   * The derivation also merges the official row's own `modelPolicies`, which this page
   * cannot read, so a group's preview stays an estimate that now tracks the headroom
   * this plugin actually writes.
   */
  const defaultPressure = resolveEnginePolicy(undefined, '', '', wholeWindowPressure)
  const thresholdSummary = ((): string => {
    const headroom = compactionThresholdDraft?.headroomTokens
    const budget = compactionThresholdDraft?.maxTokens
    // Once any override is active the host pins the summary budget to the explicit
    // value, else the official row's value, else 65,536; it never follows a smaller headroom.
    const effectiveBudget = budget ?? 65_536
    if (compactionThresholdDraft?.auto === true) return props.t('compactionThresholdSummaryAuto').replace('{budget}', String(effectiveBudget))
    if (headroom === undefined && budget === undefined) return props.t('compactionThresholdOff')
    const effectiveHeadroom = headroom ?? defaultPressure.headroomTokens
    return props.t('compactionThresholdSummary')
      .replace('{headroom}', String(effectiveHeadroom))
      .replace('{budget}', String(budget ?? 65_536))
  })()
  /** The narrowing switch reads the stored document, so both projections agree. */
  const windowSyncOn = switchSettings.value?.contextWindowSync !== false
  const titleChoices = deriveRouteChoices(groups, titleDraft)
  const memoryChoices = deriveRouteChoices(groups, memoryDraft)
  const visionChoices = deriveRouteChoices(groups, visionDraft)
  const timelineReportChoices = deriveRouteChoices(groups, timelineReportDraft)
  const memoryCatalogModel = matchCatalogModel(groups.find(group => group.id === memoryDraft?.provider)?.models ?? [], memoryDraft?.model)
  const memoryEfforts = ((): Choice[] => {
    const efforts = (memoryCatalogModel?.model.reasoning?.efforts ?? []).map(effort => ({ id: effort.id, name: effort.name }))
    const current = memoryDraft?.reasoningEffort
    if (current !== undefined && current !== '' && !efforts.some(option => option.id === current)) efforts.push({ id: current, name: current })
    return efforts
  })()
  const titleOn = routePairConfigured(sessionTitle.value)
  const synced = [subagent, autoReview, compaction, sessionTitle].every(snapshot => snapshot.status === 'ready')
  const catalogSeed = firstCatalogRoute(groups)
  /**
   * Run one row save with a visible outcome that ALWAYS settles.
   *
   * A stalled write used to latch the page on "保存中…" forever, because `busy`
   * was only cleared by the settling promise. The 30s deadline reports the stall
   * instead; a late result is ignored by the race, so it can never overwrite a
   * newer draft either.
   * @param route - the row whose save is running, for busy and message routing.
   * @param operation - the single fenced write to perform.
   * @returns whether the write was accepted.
   */
  const run = async (route: RouteId, operation: () => Promise<void>): Promise<boolean> => {
    if (busy !== undefined) return false
    const timeoutMs = 30_000
    setBusy(route); setMessage(undefined)
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      await Promise.race([
        operation(),
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => reject(new Error(props.t('saveTimeout'))), timeoutMs)
        }),
      ])
      setMessage({ route, text: props.t('saved') })
      return true
    } catch (error) {
      // The host refuses a write whose revision fence moved; that sentinel is
      // an implementation detail, so the page shows the localized retry hint.
      const raw = error instanceof Error ? error.message : String(error)
      setMessage({ route, text: raw === 'settings-rejected' ? props.t('saveRejected') : raw })
      return false
    } finally {
      if (timer !== undefined) clearTimeout(timer)
      setBusy(undefined)
    }
  }
  /**
   * The Auto reviewer's read-only allowlist.
   *
   * An absent stored list means "never configured" and renders the shipped
   * defaults; an explicitly emptied list stays empty. Every write carries both
   * the switch and the entries, so the two can never drift apart on disk.
   */
  const allowlistView = switchSettings.value === undefined ? undefined : deriveAutoReviewAllowlist(switchSettings.value)
  const allowlistTools = allowlistView?.tools ?? DEFAULT_READ_ONLY_TOOLS
  const allowlistEnabled = allowlistView?.enabled === true
  const allowlistWritable = switchSettings.status === 'ready' && switchSettings.writable
  const persistAllowlist = (next: { enabled: boolean; tools: readonly string[] }): void => {
    if (busy !== undefined || !allowlistWritable) return
    // Refuse invalid entries before they reach the profile: a bare `*` would
    // otherwise take every tool off the reviewer.
    const tools = next.tools.filter(entry => validateAllowEntry(entry) === 'ok')
    void run('allowlist', () => props.saveReviewAllowlist({ enabled: next.enabled, tools }))
  }
  const setAllowTool = (name: string, allowed: boolean): void => {
    if (allowed) {
      if (isAllowedByList(name, allowlistTools)) return
      persistAllowlist({ enabled: true, tools: [...allowlistTools, name] })
      return
    }
    persistAllowlist({ enabled: allowlistEnabled, tools: allowlistTools.filter(entry => entry !== name) })
  }
  const scanAllowlistTools = (): void => {
    const scan = props.scanTools
    if (scan === undefined || busy !== undefined) return
    setCatalogState('loading')
    setCatalogView(undefined)
    void run('allowlist', async () => {
      const scanned = await scan()
      setCatalogRows(scanned.rows)
      setReviewStatus(scanned.status)
      setCatalogView(scanned.catalogView)
    })
      .then(accepted => { setCatalogState(accepted ? 'ready' : 'failed') })
  }
  const allowlistQueryText = allowlistQuery.trim().toLowerCase()
  const allowlistIncluded = allowlistTools
    .map(entry => ({ entry, source: resolveToolSource(entry) }))
    .filter(row => allowlistQueryText === '' || row.entry.toLowerCase().includes(allowlistQueryText))
  const allowlistAvailable = (catalogRows ?? [])
    .filter(row => !isAllowedByList(row.name, allowlistTools))
    .filter(row => allowlistQueryText === '' || row.name.toLowerCase().includes(allowlistQueryText) || row.sourceLabel.toLowerCase().includes(allowlistQueryText))
  const allowlistConditional = (catalogRows ?? [])
    .filter(row => row.conditional === true)
    .filter(row => allowlistQueryText === '' || row.name.toLowerCase().includes(allowlistQueryText) || row.sourceLabel.toLowerCase().includes(allowlistQueryText))
  const allowlistSummaryText = allowlistView === undefined
    ? props.t('loading')
    : allowlistEnabled
      ? props.t('reviewAllowlistOnSummary').replace('{count}', String(allowlistTools.length))
      : props.t('reviewAllowlistOffSummary')
  const saveSubagent = (): void => {
    if (subagentDraft === undefined || subagentDraft.mode !== 'fixed') return
    const matched = subagentCatalogModel
    const provider = (subagentDraft.provider ?? '').trim()
    const model = (matched?.model.id ?? subagentDraft.model ?? '').trim()
    if (provider === '' || model === '') return
    const nextEffort = subagentDraft.reasoningEffort === '' ? undefined : subagentDraft.reasoningEffort || matched?.effort
    void run('subagent', () => props.saveSubagent([
      { field: 'provider', value: provider },
      { field: 'model', value: model },
      { field: 'reasoningEffort', value: nextEffort },
    ]))
  }
  const persistSubagentEnabled = (enabled: boolean): void => {
    if (subagentDraft === undefined || busy !== undefined || !subagent.writable) return
    const mode = subagentModeForEnabled(enabled)
    void run('subagent', () => props.saveSubagent([{ field: 'mode', value: mode }])).then(accepted => {
      // A refused write must not leave the switch showing a state the profile
      // never accepted, and it must not sit on a draft the host disagrees with.
      if (!accepted) { resetSubagent(); return }
      setSubagentDraft({ ...subagentDraft, mode })
      setOpen(current => enabled ? 'subagent' : current === 'subagent' ? undefined : current)
    })
  }
  /** Both halves of one pinned capability route, written together in one mutation. */
  const pairOps = (next: CapabilityRouteView): ConfigViewOp<CapabilityRouteView>[] => [
    { field: 'provider', value: next.provider },
    { field: 'model', value: next.model },
  ]
  const saveAutoReview = (): void => {
    if (autoReviewDraft === undefined || (autoReviewDraft.provider ?? '').trim() === '' || (autoReviewDraft.model ?? '').trim() === '') return
    void run('autoReview', () => props.saveCapability('autoReview', pairOps(autoReviewDraft)))
  }
  const saveCompaction = (): void => {
    if (compactionDraft === undefined || (compactionDraft.provider ?? '').trim() === '' || (compactionDraft.model ?? '').trim() === '') return
    void run('compaction', () => props.saveCapability('compaction', pairOps(compactionDraft)))
  }
  const saveTitle = (): void => {
    if (titleDraft === undefined || (titleDraft.provider ?? '').trim() === '' || (titleDraft.model ?? '').trim() === '') return
    void run('sessionTitle', () => props.saveCapability('title', pairOps(titleDraft)))
  }
  /**
   * The reviewer switch: Off unsets both stored fields (follow the session
   * model); On pins the route to the catalog head so the pin takes effect
   * immediately and stays editable below. A failed write reports, never
   * flips silently.
   */
  const persistAutoReviewEnabled = (enabled: boolean): void => {
    if (busy !== undefined || !autoReview.writable || autoReview.value === undefined) return
    if (!enabled) {
      setOpen(current => current === 'autoReview' ? undefined : current)
      void run('autoReview', () => props.saveCapability('autoReview', [{ field: 'provider', value: undefined }, { field: 'model', value: undefined }]))
      return
    }
    if (catalogSeed === undefined) return
    void run('autoReview', () => props.saveCapability('autoReview', pairOps(catalogSeed))).then(accepted => {
      if (!accepted) return
      setAutoReviewDraft({ provider: catalogSeed.provider, model: catalogSeed.model })
      setOpen('autoReview')
    })
  }
  /**
   * The compaction switch: Off unsets both stored fields (official default =
   * the conversation target); On pins the route to the catalog head so the
   * pin takes effect immediately and stays editable below. A failed write
   * reports, never flips silently.
   */
  const persistCompactionEnabled = (enabled: boolean): void => {
    if (busy !== undefined || !compaction.writable || compaction.value === undefined) return
    if (!enabled) {
      setOpen(current => current === 'compaction' ? undefined : current)
      void run('compaction', () => props.saveCapability('compaction', [{ field: 'provider', value: undefined }, { field: 'model', value: undefined }]))
      return
    }
    if (catalogSeed === undefined) return
    void run('compaction', () => props.saveCapability('compaction', pairOps(catalogSeed))).then(accepted => {
      if (!accepted) return
      setCompactionDraft({ provider: catalogSeed.provider, model: catalogSeed.model })
      setOpen('compaction')
    })
  }
  /**
   * The session-title switch: Off unsets both stored fields (naming follows
   * the session's own logged route); On pins the route to the catalog head so
   * the pin takes effect immediately and stays editable below. A failed write
   * reports, never flips silently.
   */
  const persistTitleEnabled = (enabled: boolean): void => {
    if (busy !== undefined || !sessionTitle.writable || sessionTitle.value === undefined) return
    if (!enabled) {
      setOpen(current => current === 'sessionTitle' ? undefined : current)
      void run('sessionTitle', () => props.saveCapability('title', [{ field: 'provider', value: undefined }, { field: 'model', value: undefined }]))
      return
    }
    if (catalogSeed === undefined) return
    void run('sessionTitle', () => props.saveCapability('title', pairOps(catalogSeed))).then(accepted => {
      if (!accepted) return
      setTitleDraft({ provider: catalogSeed.provider, model: catalogSeed.model })
      setOpen('sessionTitle')
    })
  }
  const subagentRole = subagentDraft?.mode === 'fixed' && subagentDraft.provider !== undefined && subagentDraft.provider !== '' ? props.providerRoleOf?.(subagentDraft.provider) : undefined
  const subagentOn = subagentDraft?.mode === 'fixed'
  const subagentSummary = subagentDraft === undefined ? props.t('loading') : subagentOn
    ? compact(routeName(groups, subagentRoute), isAgentRole(subagentRole) ? props.t('agentBadge') : undefined, subagentEffortSegment(props.t, subagentCatalogModel, (subagentDraft.reasoningEffort ?? '').trim(), defaultEffort))
    : props.t('subagentOff')
  const subagentSwitchDisabled = busy !== undefined || !subagent.writable || subagentDraft === undefined
  const autoReviewSwitchDisabled = busy !== undefined || !autoReview.writable || autoReview.value === undefined || (!autoReviewOn && catalogSeed === undefined)
  const compactionSwitchDisabled = busy !== undefined || !compaction.writable || compaction.value === undefined || (!compactionOn && catalogSeed === undefined)
  const titleSwitchDisabled = busy !== undefined || !sessionTitle.writable || sessionTitle.value === undefined || (!titleOn && catalogSeed === undefined)
  const subagentDisabled = subagent.status !== 'ready' || !subagent.writable || subagentDraft === undefined || busy !== undefined || !subagentOn || (subagentDraft.provider ?? '').trim() === '' || (subagentDraft.model ?? '').trim() === ''
  const autoReviewDisabled = autoReview.status !== 'ready' || !autoReview.writable || autoReviewDraft === undefined || busy !== undefined || !autoReviewOn || (autoReviewDraft.provider ?? '').trim() === '' || (autoReviewDraft.model ?? '').trim() === ''
  const compactionDisabled = compaction.status !== 'ready' || !compaction.writable || compactionDraft === undefined || busy !== undefined || !compactionOn || (compactionDraft.provider ?? '').trim() === '' || (compactionDraft.model ?? '').trim() === ''
  const titleDisabled = sessionTitle.status !== 'ready' || !sessionTitle.writable || titleDraft === undefined || busy !== undefined || !titleOn || (titleDraft.provider ?? '').trim() === '' || (titleDraft.model ?? '').trim() === ''
  const configuredGroupCount = Object.keys(providerGroups).length
  const groupControlsDisabled = busy !== undefined || switchSettings.status !== 'ready' || !switchSettings.writable
  const groupProviderChoices = groupProviderOptions(groups, Object.keys(providerGroups), groupProvider === '' ? undefined : groupProvider)
    .map(choice => groupOf(providerGroups, choice.id) === undefined ? choice : { ...choice, name: choice.name + ' ✓' })
  const groupCompaction = groupDraft === undefined ? undefined : draftPair(groupDraft.compactProvider, groupDraft.compactModel)
  const groupAutoReview = groupDraft === undefined ? undefined : draftPair(groupDraft.autoReviewProvider, groupDraft.autoReviewModel)
  const groupTitle = groupDraft === undefined ? undefined : draftPair(groupDraft.titleProvider, groupDraft.titleModel)
  const groupMemory = groupDraft === undefined ? undefined : draftPair(groupDraft.memoryProvider, groupDraft.memoryModel)
  const groupVision = groupDraft === undefined ? undefined : draftPair(groupDraft.visionProvider, groupDraft.visionModel)
  const groupSubagent = groupDraft === undefined ? undefined : draftPair(groupDraft.subagentProvider, groupDraft.subagentModel)
  const groupTimelineReport = groupDraft === undefined ? undefined : draftPair(groupDraft.timelineReportProvider, groupDraft.timelineReportModel)
  const groupCompactionChoices = deriveRouteChoices(groups, groupCompaction)
  const groupAutoReviewChoices = deriveRouteChoices(groups, groupAutoReview)
  const groupTitleChoices = deriveRouteChoices(groups, groupTitle)
  const groupMemoryChoices = deriveRouteChoices(groups, groupMemory)
  const groupVisionChoices = deriveRouteChoices(groups, groupVision)
  const groupSubagentChoices = deriveRouteChoices(groups, groupSubagent)
  const groupTimelineReportChoices = deriveRouteChoices(groups, groupTimelineReport)
  const groupMemoryCatalogModel = matchCatalogModel(groups.find(group => group.id === groupDraft?.memoryProvider)?.models ?? [], groupDraft?.memoryModel ?? '')
  const groupMemoryEfforts = ((): Choice[] => {
    const efforts = (groupMemoryCatalogModel?.model.reasoning?.efforts ?? []).map(effort => ({ id: effort.id, name: effort.name }))
    const current = groupDraft?.memoryReasoningEffort
    if (current !== undefined && current !== '' && !efforts.some(option => option.id === current)) efforts.push({ id: current, name: current })
    return efforts
  })()
  const groupSubMatched = matchCatalogModel(groups.find(group => group.id === (groupDraft?.subagentProvider ?? ''))?.models ?? [], groupDraft?.subagentModel ?? '')
  const groupSubEfforts = ((): Choice[] => {
    const efforts: Choice[] = (groupSubMatched?.model.reasoning?.efforts ?? []).map(effort => ({ id: effort.id, name: effort.name }))
    const current = groupDraft?.subagentReasoningEffort
    if (current !== undefined && current !== '' && !efforts.some(option => option.id === current)) efforts.push({ id: current, name: current })
    return efforts
  })()
  /**
   * Enable a capability row inside a provider group by pinning it: to that
   * capability's live route when one is configured, else to the catalog head.
   */
  const enableGroupCapability = (kind: 'compaction' | 'autoReview' | 'sessionTitle' | 'memory' | 'vision' | 'subagent' | 'timelineReport'): void => {
    const active = seedGroupFromActive()
    setGroupDraft(draft => {
      if (draft === undefined) return draft
      if (kind === 'compaction') {
        const provider = active.compactProvider ?? catalogSeed?.provider
        const model = active.compactModel ?? catalogSeed?.model
        if (provider === undefined || model === undefined) return draft
        return { ...draft, compactProvider: provider, compactModel: model }
      }
      if (kind === 'autoReview') {
        const provider = active.autoReviewProvider ?? catalogSeed?.provider
        const model = active.autoReviewModel ?? catalogSeed?.model
        if (provider === undefined || model === undefined) return draft
        return { ...draft, autoReviewProvider: provider, autoReviewModel: model }
      }
      if (kind === 'sessionTitle') {
        const provider = active.titleProvider ?? catalogSeed?.provider
        const model = active.titleModel ?? catalogSeed?.model
        if (provider === undefined || model === undefined) return draft
        return { ...draft, titleProvider: provider, titleModel: model }
      }
      if (kind === 'memory') {
        const provider = active.memoryProvider ?? catalogSeed?.provider
        const model = active.memoryModel ?? catalogSeed?.model
        if (provider === undefined || model === undefined) return draft
        const effort = active.memoryReasoningEffort
        return { ...draft, memoryProvider: provider, memoryModel: model, ...(effort === undefined || effort === '' ? {} : { memoryReasoningEffort: effort }) }
      }
      if (kind === 'vision') {
        const provider = active.visionProvider ?? catalogSeed?.provider
        const model = active.visionModel ?? catalogSeed?.model
        if (provider === undefined || model === undefined) return draft
        return { ...draft, visionProvider: provider, visionModel: model }
      }
      if (kind === 'timelineReport') {
        // Seed from this deployment's own report pair first: a provider that has no
        // report pin yet most likely wants the pair the cards above already use.
        const provider = timelineReportDraft?.provider ?? catalogSeed?.provider
        const model = timelineReportDraft?.model ?? catalogSeed?.model
        if (provider === undefined || model === undefined) return draft
        return { ...draft, timelineReportProvider: provider, timelineReportModel: model }
      }
      const provider = active.subagentProvider ?? catalogSeed?.provider
      const model = active.subagentModel ?? catalogSeed?.model
      if (provider === undefined || model === undefined) return draft
      const effort = active.subagentProvider !== undefined ? active.subagentReasoningEffort : catalogSeed?.reasoningEffort
      return { ...draft, subagentProvider: provider, subagentModel: model, ...(effort === undefined || effort === '' ? {} : { subagentReasoningEffort: effort }) }
    })
  }
  const disableGroupCapability = (kind: 'compaction' | 'autoReview' | 'sessionTitle' | 'memory' | 'vision' | 'subagent' | 'timelineReport'): void => {
    setGroupDraft(draft => {
      if (draft === undefined) return draft
      if (kind === 'compaction') return { ...draft, compactProvider: '', compactModel: '' }
      if (kind === 'autoReview') return { ...draft, autoReviewProvider: '', autoReviewModel: '' }
      if (kind === 'sessionTitle') return { ...draft, titleProvider: '', titleModel: '' }
      if (kind === 'memory') return { ...draft, memoryProvider: '', memoryModel: '', memoryReasoningEffort: '' }
      if (kind === 'vision') return { ...draft, visionProvider: '', visionModel: '' }
      if (kind === 'timelineReport') return { ...draft, timelineReportProvider: '', timelineReportModel: '', timelineReportReasoningEffort: '' }
      return { ...draft, subagentProvider: '', subagentModel: '', subagentReasoningEffort: '' }
    })
  }
  const saveProviderGroupCard = (): void => {
    if (groupProvider === '' || groupDraft === undefined) return
    const provider = groupProvider
    void run('providerGroups', () => props.saveProviderGroup(provider, groupDraft))
  }
  const deleteProviderGroupCard = (): void => {
    if (groupProvider === '') return
    void run('providerGroups', () => props.saveProviderGroup(groupProvider, undefined))
  }
  /**
   * The memory adapter status line, from the same scan as the vision one: the
   * slow-boot case (live seam unreachable) is now visible without log diving.
   */
  const memoryStatusRow = reviewStatus?.primeMemory
  const memoryAdapterStatus = (): string => {
    if (memoryStatusRow === undefined) return ''
    if (memoryStatusRow.installed && memoryStatusRow.route !== undefined) return props.t('memoryLinked').replace('{route}', memoryStatusRow.route)
    if (memoryStatusRow.routeSkipped === 'live-unauthorized') return props.t('memoryLinkedUnauthorized')
    if (memoryStatusRow.routeSkipped === 'live-absent') return props.t('memoryLinkedAbsent')
    if (memoryStatusRow.routeSkipped === 'live-unavailable') return props.t('memoryLinkedUnavailable')
    if (memoryStatusRow.routeSkipped === 'live-rejected' || memoryStatusRow.routeSkipped === 'no-seam' || memoryStatusRow.routeSkipped === 'no-service') return props.t('memoryLinkedRejected')
    if (memoryStatusRow.routeSkipped === 'user-set') return props.t('memoryLinkedUserSet')
    if (memoryStatusRow.routeSkipped === 'no-row') return props.t('memoryLinkedMissing')
    return props.t('memoryLinkedUnset')
  }
  /**
   * The vision adapter status line: what the host-side compat row last did.
   * Rendered only when a tool scan has delivered the live adapter state.
   */
  const visionStatusRow = reviewStatus?.visionRouter
  const visionAdapterStatus = (): string => {
    if (visionStatusRow === undefined) return ''
    if (visionStatusRow.installed && visionStatusRow.route !== undefined) return props.t('visionLinked').replace('{route}', visionStatusRow.route)
    if (visionStatusRow.routeSkipped === 'no-row') return props.t('visionLinkedMissing')
    if (visionStatusRow.routeSkipped === 'rejected') return props.t('visionLinkedRejected')
    return props.t('visionLinkedUnset')
  }

  return <main className={css.section}>
    <h1 className={css.title}>{props.t('title')}</h1>
    <p className={css.intro}>{props.t('subtitle')}</p>
    <p className={css.saved}><i className={css.savedDot} />{synced ? props.t('settingsSynced') : props.t('loading')}</p>
    {catalogError === undefined
      ? (catalogStatus === 'loading' && groups.length === 0 ? <p className={css.hint}>{props.t('catalogLoading')}</p> : null)
      : <p className={cx(css.hint, css.message)}>
          {/* Stale-but-present groups stay editable; only a never-loaded catalog shows the raw failure. */}
          {groups.length === 0 ? catalogError : props.t('catalogUnavailableHint')}
          {' '}<button type="button" className={cx(css.button, css.secondaryButton)} onClick={reloadCatalog}>{props.t('catalogRetry')}</button>
        </p>}

    {delegated ? <p className={css.hint}>{props.t('auxiliaryDelegatedNote')}</p> : null}
    {migrationFailed ? <p className={cx(css.hint, css.message)}>{props.t('auxiliaryMigrationFailed')}</p> : null}

        <section className={css.group}><h2 className={css.groupLabel}>{props.t('conversationRoutes')}</h2>
      {props.capabilities.centralSubagentRouting.available ? <RouteCard title={props.t('subagent')} summary={subagentSummary} hint={props.t('subagentHelp')} note={groupNote(props.t, groupPins.subagent)} icon="subagent" open={open === 'subagent' && subagentOn} onToggle={() => { if (subagentOn) toggle('subagent') }} expandable={subagentOn} trailing={subagentDraft === undefined ? undefined : <InstantSwitch checked={subagentOn} disabled={subagentSwitchDisabled} label={props.t('subagent')} onChange={persistSubagentEnabled} />}>
        {subagentDraft === undefined ? <p className={css.hint}>{props.t('loading')}</p> : <><div className={css.formGrid}>
          <Field label={props.t('provider')} value={subagentDraft.provider ?? ''} disabled={busy !== undefined || !subagent.writable} choices={subagentChoices.providers} onChange={provider => { const first = groups.find(group => group.id === provider)?.models[0]; setSubagentDraft({ mode: 'fixed', ...selectRouteModel(groups, provider, first?.id ?? subagentDraft.model ?? '') }) }} /><Field label={props.t('model')} value={subagentCatalogModel?.model.id ?? subagentDraft.model ?? ''} disabled={busy !== undefined || !subagent.writable} choices={subagentChoices.models} onChange={model => { setSubagentDraft({ mode: 'fixed', ...selectRouteModel(groups, subagentDraft.provider ?? '', model) }) }} /><Field label={props.t('effort')} value={subagentDraft.reasoningEffort || subagentCatalogModel?.effort || ''} disabled={busy !== undefined || !subagent.writable} choices={subagentEfforts} onChange={effort => { const matched = subagentCatalogModel; setSubagentDraft({ ...subagentDraft, ...(matched?.model.id === undefined ? {} : { model: matched.model.id }), reasoningEffort: effort }) }} />
        </div><Actions t={props.t} busy={busy === 'subagent'} disabled={subagentDisabled} {...(message?.route === 'subagent' ? { message: message.text } : {})} onCancel={() => { resetSubagent(); setMessage(undefined) }} onSave={saveSubagent} /></>}
      </RouteCard> : <RouteCard title={props.t('subagent')} summary={unavailable('centralSubagentRouting')} icon="subagent" open={false} onToggle={() => {}} disabled badge={props.t('unavailable')} badgeWarn />}
    </section>

    <section className={css.group}><h2 className={css.groupLabel}>{props.t('capabilityRoutes')}</h2>

      <RouteCard withheld={delegated} title={props.t('autoReview')} summary={autoReviewDraft === undefined ? props.t('loading') : autoReviewOn ? routeName(groups, autoReviewDraft) : props.t('autoReviewFollow')} hint={props.t('autoReviewHelp')} note={groupNote(props.t, groupPins.autoReview)} icon="autoReview" open={open === 'autoReview' && autoReviewOn} onToggle={() => { if (autoReviewOn) toggle('autoReview') }} expandable={autoReviewOn} trailing={autoReviewDraft === undefined ? undefined : <InstantSwitch checked={autoReviewOn} disabled={autoReviewSwitchDisabled} label={props.t('autoReview')} onChange={persistAutoReviewEnabled} />}>
        {autoReviewDraft === undefined ? <p className={css.hint}>{props.t('loading')}</p> : <><p className={css.hint}>{props.t((props.capabilities.autoReview?.available ?? true) ? 'autoReviewTakeoverNote' : 'autoReviewTakeoverWarning')}</p><p className={css.hint}>{props.t('autoReviewRouteHelp')}</p><div className={css.formGrid}>
          <Field label={props.t('provider')} value={autoReviewDraft.provider ?? ''} disabled={busy !== undefined || !autoReview.writable} choices={autoReviewChoices.providers} onChange={provider => { const first = groups.find(group => group.id === provider)?.models[0]; setAutoReviewDraft({ provider, ...(first === undefined ? {} : { model: first.id }) }) }} />
          <Field label={props.t('model')} value={autoReviewDraft.model ?? ''} disabled={busy !== undefined || !autoReview.writable} choices={autoReviewChoices.models} onChange={model => { setAutoReviewDraft({ ...autoReviewDraft, model }) }} />
        </div><Actions t={props.t} busy={busy === 'autoReview'} disabled={autoReviewDisabled} {...(message?.route === 'autoReview' ? { message: message.text } : {})} onCancel={() => { resetAutoReview(); setMessage(undefined) }} onSave={saveAutoReview} /></>}
      </RouteCard>

      <RouteCard title={props.t('compaction')} summary={compactionDraft === undefined ? props.t('loading') : compactionOn ? routeName(groups, compactionDraft) : props.t('compactionFollow')} hint={props.t('compactionHelp')} note={groupNote(props.t, groupPins.compaction)} icon="compaction" open={open === 'compaction' && compactionOn} onToggle={() => { if (compactionOn) toggle('compaction') }} expandable={compactionOn} trailing={compactionDraft === undefined ? undefined : <InstantSwitch checked={compactionOn} disabled={compactionSwitchDisabled} label={props.t('compaction')} onChange={persistCompactionEnabled} />}>
        {compactionDraft === undefined ? <p className={css.hint}>{props.t('loading')}</p> : <><p className={css.hint}>{props.t('compactionRouteHelp')}</p><div className={css.formGrid}>
          <Field label={props.t('provider')} value={compactionDraft.provider ?? ''} disabled={busy !== undefined || !compaction.writable} choices={compactionChoices.providers} onChange={provider => { const first = groups.find(group => group.id === provider)?.models[0]; setCompactionDraft({ provider, ...(first === undefined ? {} : { model: first.id }) }) }} />
          <Field label={props.t('model')} value={compactionDraft.model ?? ''} disabled={busy !== undefined || !compaction.writable} choices={compactionChoices.models} onChange={model => { setCompactionDraft({ ...compactionDraft, model }) }} />
        </div><Actions t={props.t} busy={busy === 'compaction'} disabled={compactionDisabled} {...(message?.route === 'compaction' ? { message: message.text } : {})} onCancel={() => { resetCompaction(); setMessage(undefined) }} onSave={saveCompaction} /></>}
      </RouteCard>

      <RouteCard title={props.t('compactionThreshold')} summary={thresholdSummary} hint={props.t(wholeWindowPressure ? 'compactionThresholdHelpRC1' : 'compactionThresholdHelp')} icon="compaction" open={open === 'compactionThreshold'} onToggle={() => { toggle('compactionThreshold') }}>
        {compactionThresholdDraft === undefined ? <p className={css.hint}>{props.t('loading')}</p> : <>
          <div className={css.rowCard}><div className={css.rowCopy}>
            <span className={css.rowTitle}>{props.t('compactionThresholdAuto')}</span>
            <p className={css.hint}>{props.t('compactionThresholdAutoHelp')}</p>
          </div><InstantSwitch checked={compactionThresholdDraft.auto === true} disabled={busy !== undefined || !compactionThreshold.writable} label={props.t('compactionThresholdAuto')} onChange={value => { setCompactionThresholdDraft({ ...compactionThresholdDraft, auto: value ? true : undefined }) }} /></div>
          <div className={css.formGrid}>
            <Field label={props.t('compactionThresholdHeadroom')} value={String(compactionThresholdDraft.headroomTokens ?? defaultPressure.headroomTokens)} disabled={busy !== undefined || !compactionThreshold.writable || compactionThresholdDraft.auto === true} choices={HEADROOM_CHOICES} onChange={value => { const next = Number(value); setCompactionThresholdDraft({ ...compactionThresholdDraft, headroomTokens: Number.isFinite(next) && next > 0 ? next : undefined }) }} />
            <Field label={props.t('compactionThresholdBudget')} value={compactionThresholdDraft.maxTokens === undefined ? '' : String(compactionThresholdDraft.maxTokens)} disabled={busy !== undefined || !compactionThreshold.writable} choices={SUMMARY_BUDGET_CHOICES} emptyLabel={props.t('compactionThresholdFollow')} onChange={value => { const next = Number(value); setCompactionThresholdDraft({ ...compactionThresholdDraft, maxTokens: value === '' || !Number.isFinite(next) || next <= 0 ? undefined : next }) }} />
          </div>
          <p className={css.hint}>{props.t('compactionThresholdEffective')}</p>
          <Actions t={props.t} busy={busy === 'compactionThreshold'} disabled={busy !== undefined || !compactionThreshold.writable} {...(message?.route === 'compactionThreshold' ? { message: message.text } : {})} onCancel={() => { resetCompactionThreshold(); setMessage(undefined) }} onSave={() => { void run('compactionThreshold', () => props.saveCompactionThreshold([{ field: 'headroomTokens', value: writableTokens(compactionThresholdDraft.headroomTokens, 1024) }, { field: 'auto', value: compactionThresholdDraft.auto === true }, { field: 'maxTokens', value: writableTokens(compactionThresholdDraft.maxTokens, 256) }])) }} />
        </>}
      </RouteCard>

      <RouteCard title={props.t('windowSync')} summary={windowSyncOn ? props.t('windowSyncOn') : props.t('windowSyncOff')} hint={props.t('windowSyncHelp')} icon="compaction" open={open === 'windowSync'} onToggle={() => { toggle('windowSync') }} trailing={<InstantSwitch checked={windowSyncOn} disabled={busy !== undefined || !switchSettings.writable} label={props.t('windowSync')} onChange={value => { void run('windowSync', () => props.setContextWindowSync(value)) }} />}>
        <p className={css.hint}>{props.t('windowSyncHelp')}</p>
      </RouteCard>

      <RouteCard withheld={delegated} title={props.t('sessionTitle')} summary={titleDraft === undefined ? props.t('loading') : titleOn ? routeName(groups, titleDraft) : props.t('titleFollow')} hint={props.t('titleHelp')} note={groupNote(props.t, groupPins.title)} icon="sessionTitle" open={open === 'sessionTitle' && titleOn} onToggle={() => { if (titleOn) toggle('sessionTitle') }} expandable={titleOn} trailing={titleDraft === undefined ? undefined : <InstantSwitch checked={titleOn} disabled={titleSwitchDisabled} label={props.t('sessionTitle')} onChange={persistTitleEnabled} />}>
        {titleDraft === undefined ? <p className={css.hint}>{props.t('loading')}</p> : <><p className={css.hint}>{props.t('titleRouteHelp')}</p><div className={css.formGrid}>
          <Field label={props.t('provider')} value={titleDraft.provider ?? ''} disabled={busy !== undefined || !sessionTitle.writable} choices={titleChoices.providers} onChange={provider => { const first = groups.find(group => group.id === provider)?.models[0]; setTitleDraft({ provider, ...(first === undefined ? {} : { model: first.id }) }) }} />
          <Field label={props.t('model')} value={titleDraft.model ?? ''} disabled={busy !== undefined || !sessionTitle.writable} choices={titleChoices.models} onChange={model => { setTitleDraft({ ...titleDraft, model }) }} />
        </div><Actions t={props.t} busy={busy === 'sessionTitle'} disabled={titleDisabled} {...(message?.route === 'sessionTitle' ? { message: message.text } : {})} onCancel={() => { resetTitle(); setMessage(undefined) }} onSave={saveTitle} /></>}
      </RouteCard>

      {MEMORY_CAPABILITY_UI ? <RouteCard title={props.t('memory')} summary={memoryDraft === undefined ? props.t('loading') : routePairConfigured(memoryDraft) ? routeName(groups, memoryDraft) : props.t('memoryFollow')} hint={props.t('memoryHelp')} note={groupNote(props.t, groupPins.memory)} icon="memory" open={open === 'memory'} onToggle={() => { toggle('memory') }}>
        {memoryDraft === undefined ? <p className={css.hint}>{props.t('loading')}</p> : <><p className={css.hint}>{props.t('memoryRouteHelp')}</p>
          {reviewStatus?.primeMemory === undefined ? null : <p className={css.hint}>{memoryAdapterStatus()}</p>}
          <div className={css.formGrid}>
          <Field label={props.t('provider')} value={memoryDraft.provider ?? ''} disabled={busy !== undefined || !memory.writable} choices={memoryChoices.providers} onChange={provider => { const first = groups.find(group => group.id === provider)?.models[0]; setMemoryDraft({ provider, ...(first === undefined ? {} : { model: first.id }) }) }} />
          <Field label={props.t('model')} value={memoryDraft.model ?? ''} disabled={busy !== undefined || !memory.writable} choices={memoryChoices.models} onChange={model => { setMemoryDraft({ ...memoryDraft, model }) }} />
          <Field label={props.t('memoryEffort')} value={memoryDraft.reasoningEffort ?? ''} disabled={busy !== undefined || !memory.writable} choices={memoryEfforts} emptyLabel={props.t('effortAuto')} onChange={effort => { setMemoryDraft({ ...memoryDraft, reasoningEffort: effort }) }} />
        </div><Actions t={props.t} busy={busy === 'memory'} disabled={busy !== undefined || !memory.writable} {...(message?.route === 'memory' ? { message: message.text } : {})} onCancel={() => { resetMemory(); setMessage(undefined) }} onSave={() => { const effort = (memoryDraft.reasoningEffort ?? '').trim(); void run('memory', () => props.saveMemory([...pairOps(memoryDraft), { field: 'reasoningEffort', value: effort === '' ? undefined : effort }])) }} /></>}
      </RouteCard> : null}

      {VISION_CAPABILITY_UI ? <RouteCard title={props.t('vision')} summary={visionDraft === undefined ? props.t('loading') : routePairConfigured(visionDraft) ? routeName(groups, visionDraft) : props.t('visionFollow')} hint={props.t('visionHelp')} note={groupNote(props.t, groupPins.vision)} icon="vision" open={open === 'vision'} onToggle={() => { toggle('vision') }}>
        {visionDraft === undefined ? <p className={css.hint}>{props.t('loading')}</p> : <><p className={css.hint}>{props.t('visionRouteHelp')}</p>
          {reviewStatus?.visionRouter === undefined ? null : <p className={css.hint}>{visionAdapterStatus()}</p>}
          <div className={css.formGrid}>
          <Field label={props.t('provider')} value={visionDraft.provider ?? ''} disabled={busy !== undefined || !vision.writable} choices={visionChoices.providers} onChange={provider => { const first = groups.find(group => group.id === provider)?.models[0]; setVisionDraft({ provider, ...(first === undefined ? {} : { model: first.id }) }) }} />
          <Field label={props.t('model')} value={visionDraft.model ?? ''} disabled={busy !== undefined || !vision.writable} choices={visionChoices.models} onChange={model => { setVisionDraft({ ...visionDraft, model }) }} />
        </div><Actions t={props.t} busy={busy === 'vision'} disabled={busy !== undefined || !vision.writable} {...(message?.route === 'vision' ? { message: message.text } : {})} onCancel={() => { resetVision(); setMessage(undefined) }} onSave={() => { void run('vision', () => props.saveCapability('vision', pairOps(visionDraft))) }} /></>}
      </RouteCard> : null}

      {TIMELINE_REPORT_CAPABILITY_UI ? <RouteCard withheld={delegated} title={props.t('timelineReport')} summary={timelineReportDraft === undefined ? props.t('loading') : compact(routePairConfigured(timelineReportDraft) ? routeName(groups, timelineReportDraft) : props.t('timelineReportFollow'), props.t('timelineReportBudgetSummary').replace('{tokens}', String(reportBudgetOf(timelineReportDraft))))} hint={props.t('timelineReportHelp')} note={groupNote(props.t, groupPins.timelineReport)} icon="timelineReport" open={open === 'timelineReport'} onToggle={() => { toggle('timelineReport') }}>
        {timelineReportDraft === undefined ? <p className={css.hint}>{props.t('loading')}</p> : <><p className={css.hint}>{props.t('timelineReportRouteHelp')}</p>
          <p className={css.hint}>{props.t('timelineReportRouteOnly')}</p>
          <p className={css.hint}>{props.t('timelineReportBudgetHelp')}</p>
          {reviewStatus?.timelineReport === undefined
            ? <p className={css.statusLine}>{props.t('timelineReportBudgetUnreported').replace('{tokens}', String(reportBudgetOf(timelineReportDraft)))}</p>
            : <p className={css.statusLine}>{(() => { const status = reviewStatus.timelineReport; return status.installed && status.maxTokens !== undefined ? props.t('timelineReportBudgetArmed').replace('{tokens}', String(status.maxTokens)) : props.t('timelineReportBudgetIdle').replace('{reason}', status.routeSkipped ?? 'no-row') })()}</p>}
          <div className={css.formGrid}>
          <Field label={props.t('provider')} value={timelineReportDraft.provider ?? ''} disabled={busy !== undefined || !timelineReport.writable} choices={timelineReportChoices.providers} onChange={provider => { const first = groups.find(group => group.id === provider)?.models[0]; setTimelineReportDraft({ provider, ...(first === undefined ? {} : { model: first.id }) }) }} />
          <Field label={props.t('model')} value={timelineReportDraft.model ?? ''} disabled={busy !== undefined || !timelineReport.writable} choices={timelineReportChoices.models} onChange={model => { setTimelineReportDraft({ ...timelineReportDraft, model }) }} />
          <Field label={props.t('timelineReportBudget')} value={String(reportBudgetOf(timelineReportDraft))} disabled={busy !== undefined || !timelineReport.writable} choices={REPORT_BUDGET_CHOICES} onChange={value => { const next = Number(value); setTimelineReportDraft({ ...timelineReportDraft, maxTokens: Number.isFinite(next) && next > 0 ? next : REPORT_BUDGET_TARGET }) }} />
        </div><Actions t={props.t} busy={busy === 'timelineReport'} disabled={busy !== undefined || !timelineReport.writable} {...(message?.route === 'timelineReport' ? { message: message.text } : {})} onCancel={() => { resetTimelineReport(); setMessage(undefined) }} onSave={() => { const budget = timelineReportDraft.maxTokens; void run('timelineReport', () => props.saveTimelineReport([...pairOps(timelineReportDraft), { field: 'maxTokens', value: budget === undefined || budget === 0 ? undefined : budget }])) }} /></>}
      </RouteCard> : null}
    </section>

    <section className={css.group}><h2 className={css.groupLabel}>{props.t('reviewAllowlistGroup')}</h2>
      <RouteCard title={props.t('reviewAllowlist')} summary={allowlistSummaryText} hint={props.t('reviewAllowlistHelp')} icon="autoReview" open={open === 'allowlist'} onToggle={() => { toggle('allowlist') }} {...(allowlistEnabled ? { badge: props.t('reviewAllowlistBadge') } : {})} trailing={<InstantSwitch checked={allowlistEnabled} disabled={busy !== undefined || !allowlistWritable} label={props.t('reviewAllowlist')} onChange={value => { persistAllowlist({ enabled: value, tools: allowlistTools }) }} />}>
        <p className={css.hint}>{props.t('reviewAllowlistNote')}</p>
        <div className={css.allowToolbar}>
          <input className={css.input} type="search" value={allowlistQuery} placeholder={props.t('reviewAllowlistSearch')} onChange={event => { setAllowlistQuery(event.target.value) }} />
          <button type="button" className={cx(css.button, css.secondaryButton)} disabled={busy !== undefined || props.scanTools === undefined || catalogState === 'loading'} onClick={scanAllowlistTools}>{catalogState === 'loading' ? props.t('reviewAllowlistScanning') : props.t('reviewAllowlistScan')}</button>
          <button type="button" className={cx(css.button, css.secondaryButton)} disabled={busy !== undefined || !allowlistWritable} onClick={() => { persistAllowlist({ enabled: allowlistEnabled, tools: [...DEFAULT_READ_ONLY_TOOLS] }) }}>{props.t('reviewAllowlistReset')}</button>
        </div>
        {message?.route === 'allowlist' ? <p className={cx(css.hint, css.message)}>{message.text}</p> : null}
        {reviewStatus === undefined || reviewStatus.skippedReadOnly === 0 ? null : <p className={css.hint}>{props.t('reviewAllowlistSkipped').replace('{count}', String(reviewStatus.skippedReadOnly))}</p>}
        {reviewStatus === undefined || !allowlistEnabled ? null : <p className={css.hint} data-field="reviewAllowlistEffect">{
          reviewStatus.held ? props.t('reviewAllowlistEffectivePlugin')
            : reviewStatus.readOnlyFilter === 'official' ? props.t('reviewAllowlistEffectiveOfficial')
              : props.t('reviewAllowlistEffectiveUnavailable')
        }</p>}
        {reviewStatus === undefined || reviewStatus.ptcState === undefined ? null : <p className={css.hint} data-field="ptcExemptionStatus">{
          reviewStatus.ptcState === 'active'
            ? (allowlistEnabled ? props.t('reviewPtcStatusActive') : props.t('reviewPtcStatusOff')).replace('{reason}', reviewStatus.ptcReason ?? 'disabled-by-switch').replace('{skipped}', String(reviewStatus.skippedPtc ?? 0)).replace('{blocked}', String(reviewStatus.ptcBlockedInner ?? 0)).replace('{resets}', String(reviewStatus.ptcTrustResets ?? 0))
            : props.t('reviewPtcStatusUnsupported').replace('{reason}', reviewStatus.ptcReason ?? 'unsupported').replace('{skipped}', String(reviewStatus.skippedPtc ?? 0))
        }</p>}
        {reviewStatus?.automode === undefined ? null : <p className={css.hint}>{props.t('reviewAutomodeLinked')
          .replace('{route}', reviewStatus.automode.route ?? (reviewStatus.automode.routeSkipped === 'user-set' ? props.t('reviewAutomodeRouteOwn') : props.t('reviewAutomodeRouteUnset')))
          .replace('{added}', String(reviewStatus.automode.added))
          .replace('{skipped}', String(reviewStatus.automode.skipped))}</p>}
        <ul className={css.allowList}>
          {allowlistIncluded.map(row => <li key={row.entry} className={css.allowRow}>
            <label className={css.allowLabel}><input type="checkbox" checked readOnly /><code className={css.allowName}>{row.entry}</code></label>
            <span className={css.allowSource}>{row.source.label}{row.source.repo === undefined ? null : <><span className={css.allowDot}>·</span><a className={css.allowRepo} href={row.source.repo} target="_blank" rel="noreferrer">{props.t('reviewAllowlistRepo')}</a></>}</span>
            <button type="button" className={cx(css.button, css.secondaryButton)} disabled={busy !== undefined || !allowlistWritable} onClick={() => { setAllowTool(row.entry, false) }}>{props.t('reviewAllowlistRemove')}</button>
          </li>)}
        </ul>
        {allowlistConditional.length === 0 ? null : <ul className={css.allowList}>
          {allowlistConditional.map(row => <li key={row.name} className={css.allowRow}>
            <label className={css.allowLabel}><input type="checkbox" checked readOnly /><code className={css.allowName}>{row.name}{props.t('reviewAllowlistConditional')}</code></label>
            <span className={css.allowSource}>{row.sourceLabel}</span>
          </li>)}
        </ul>}
        {allowlistIncluded.length === 0 ? <p className={css.hint}>{props.t('reviewAllowlistNone')}</p> : null}
        {allowlistAvailable.length === 0 ? null : <>
          <p className={css.hint}>{props.t('reviewAllowlistAvailable')}</p>
          <ul className={css.allowList}>
            {allowlistAvailable.map(row => <li key={row.name} className={css.allowRow}>
              <label className={css.allowLabel}><input type="checkbox" checked={false} readOnly /><code className={css.allowName}>{row.name}</code></label>
              <span className={css.allowSource}>{row.sourceLabel}{row.repo === undefined ? null : <><span className={css.allowDot}>·</span><a className={css.allowRepo} href={row.repo} target="_blank" rel="noreferrer">{props.t('reviewAllowlistRepo')}</a></>}</span>
              <button type="button" className={cx(css.button, css.secondaryButton)} disabled={busy !== undefined || !allowlistWritable} onClick={() => { setAllowTool(row.name, true) }}>{props.t('reviewAllowlistAdd')}</button>
            </li>)}
          </ul>
        </>}
        {catalogState === 'failed' ? <p className={cx(css.hint, css.message)}>{props.t('reviewAllowlistScanFailed')}</p> : null}
        {catalogState === 'ready' && catalogView === 'program-only' ? <p className={cx(css.hint, css.message)}>{props.t('reviewAllowlistProgramOnly')}</p> : null}
        {catalogState === 'ready' && catalogView === 'unavailable' ? <p className={cx(css.hint, css.message)}>{props.t('reviewAllowlistCatalogUnavailable')}</p> : null}
      </RouteCard>
    </section>

    <ConfigGroupsCard
      t={props.t}
      catalog={groups}
      groups={configGroups}
      defaultGroupId={switchSettings.value?.defaultConfigGroupId?.trim() ?? ''}
      onDefault={async groupId => {
        setConfigGroupBusy(true)
        setConfigGroupMessage(undefined)
        try {
          await props.setDefaultConfigGroup(groupId)
          setConfigGroupMessage(props.t('saved'))
        } catch {
          setConfigGroupMessage(props.t('saveRejected'))
        } finally {
          setConfigGroupBusy(false)
        }
      }}
      enabled={switchSettings.value?.configGroupsEnabled !== false}
      disabled={busy !== undefined || switchSettings.status !== 'ready' || !switchSettings.writable}
      busy={configGroupBusy}
      delegated={delegated}
      {...(configGroupMessage === undefined ? {} : { message: configGroupMessage })}
      onSave={async (groupId, group) => {
        setConfigGroupBusy(true)
        setConfigGroupMessage(undefined)
        try {
          await props.saveConfigGroup(groupId, group)
          setConfigGroupMessage(props.t('saved'))
        } catch {
          setConfigGroupMessage(props.t('saveRejected'))
        } finally {
          setConfigGroupBusy(false)
        }
      }}
      onDraftDropped={() => { setConfigGroupMessage(props.t('configGroupsDraftDropped')) }}
      onToggleEnabled={async enabled => {
        setConfigGroupBusy(true)
        setConfigGroupMessage(undefined)
        try {
          await props.setConfigGroupsEnabled(enabled)
          setConfigGroupMessage(props.t('saved'))
        } catch {
          setConfigGroupMessage(props.t('saveRejected'))
        } finally {
          setConfigGroupBusy(false)
        }
      }}
    />

    <section className={css.group}><h2 className={css.groupLabel}>{props.t('providerGroups')}</h2>
      <RouteCard title={props.t('providerGroupsCard')} summary={props.t('providerGroupsSummary')} hint={props.t('providerGroupsHelp')} icon="providerGroups" open={open === 'providerGroups'} onToggle={() => { toggle('providerGroups') }} {...(configuredGroupCount > 0 ? { badge: String(configuredGroupCount) } : {})}>
        <p className={css.hint}>{props.t('providerGroupsBodyHelp')}</p>
        <div className={css.formGrid}>
          <Field label={props.t('provider')} value={groupProvider} disabled={groupControlsDisabled} choices={groupProviderChoices} onChange={(next: string) => { setGroupProvider(next) }} />
        </div>
        {groupProvider === '' || groupDraft === undefined ? <p className={css.hint}>{props.t('providerGroupPick')}</p> : <>
          {!delegated ? <>
          <div className={css.rowCard}>
            <div className={css.rowCopy}>
              <span className={css.rowTitle}>{props.t('autoReview')}</span>
              <p className={css.hint}>{groupAutoReview === undefined ? props.t('autoReviewFollow') : routeName(groups, groupAutoReview)}</p>
            </div>
            <InstantSwitch checked={groupAutoReview !== undefined} disabled={groupControlsDisabled || (groupAutoReview === undefined && catalogSeed === undefined && !autoReviewOn)} label={props.t('autoReview')} onChange={value => { if (value) enableGroupCapability('autoReview'); else disableGroupCapability('autoReview') }} />
          </div>
          {groupAutoReview === undefined ? null : <div className={css.formGrid}>
            <Field label={props.t('provider')} value={groupAutoReview.provider} disabled={groupControlsDisabled} choices={groupAutoReviewChoices.providers} onChange={provider => { const first = groups.find(item => item.id === provider)?.models[0]; setGroupDraft(draft => draft === undefined ? draft : { ...draft, autoReviewProvider: provider, autoReviewModel: first?.id ?? '' }) }} />
            <Field label={props.t('model')} value={groupAutoReview.model} disabled={groupControlsDisabled} choices={groupAutoReviewChoices.models} onChange={model => { setGroupDraft(draft => draft === undefined ? draft : { ...draft, autoReviewModel: model }) }} />
          </div>}
          </> : null}

          <div className={css.rowCard}>
            <div className={css.rowCopy}>
              <span className={css.rowTitle}>{props.t('compaction')}</span>
              <p className={css.hint}>{groupCompaction === undefined ? props.t('compactionFollow') : routeName(groups, groupCompaction)}</p>
            </div>
            <InstantSwitch checked={groupCompaction !== undefined} disabled={groupControlsDisabled || (groupCompaction === undefined && catalogSeed === undefined && !compactionOn)} label={props.t('compaction')} onChange={value => { if (value) enableGroupCapability('compaction'); else disableGroupCapability('compaction') }} />
          </div>
          {groupCompaction === undefined ? null : <div className={css.formGrid}>
            <Field label={props.t('provider')} value={groupCompaction.provider} disabled={groupControlsDisabled} choices={groupCompactionChoices.providers} onChange={provider => { const first = groups.find(item => item.id === provider)?.models[0]; setGroupDraft(draft => draft === undefined ? draft : { ...draft, compactProvider: provider, compactModel: first?.id ?? '' }) }} />
            <Field label={props.t('model')} value={groupCompaction.model} disabled={groupControlsDisabled} choices={groupCompactionChoices.models} onChange={model => { setGroupDraft(draft => draft === undefined ? draft : { ...draft, compactModel: model }) }} />
          </div>}

          {!delegated ? <>
          <div className={css.rowCard}>
            <div className={css.rowCopy}>
              <span className={css.rowTitle}>{props.t('sessionTitle')}</span>
              <p className={css.hint}>{groupTitle === undefined ? props.t('titleFollow') : routeName(groups, groupTitle)}</p>
            </div>
            <InstantSwitch checked={groupTitle !== undefined} disabled={groupControlsDisabled || (groupTitle === undefined && catalogSeed === undefined && !titleOn)} label={props.t('sessionTitle')} onChange={value => { if (value) enableGroupCapability('sessionTitle'); else disableGroupCapability('sessionTitle') }} />
          </div>
          {groupTitle === undefined ? null : <div className={css.formGrid}>
            <Field label={props.t('provider')} value={groupTitle.provider} disabled={groupControlsDisabled} choices={groupTitleChoices.providers} onChange={provider => { const first = groups.find(item => item.id === provider)?.models[0]; setGroupDraft(draft => draft === undefined ? draft : { ...draft, titleProvider: provider, titleModel: first?.id ?? '' }) }} />
            <Field label={props.t('model')} value={groupTitle.model} disabled={groupControlsDisabled} choices={groupTitleChoices.models} onChange={model => { setGroupDraft(draft => draft === undefined ? draft : { ...draft, titleModel: model }) }} />
          </div>}
          </> : null}

          {VISION_CAPABILITY_UI ? <>
          <div className={css.rowCard}>
            <div className={css.rowCopy}>
              <span className={css.rowTitle}>{props.t('vision')}</span>
              <p className={css.hint}>{groupVision === undefined ? props.t('visionFollow') : routeName(groups, groupVision)}</p>
              <p className={css.hint}>{props.t('visionGroupScope')}</p>
            </div>
            <InstantSwitch checked={groupVision !== undefined} disabled={groupControlsDisabled || (groupVision === undefined && catalogSeed === undefined)} label={props.t('vision')} onChange={value => { if (value) enableGroupCapability('vision'); else disableGroupCapability('vision') }} />
          </div>
          {groupVision === undefined ? null : <div className={css.formGrid}>
            <Field label={props.t('provider')} value={groupVision.provider} disabled={groupControlsDisabled} choices={groupVisionChoices.providers} onChange={provider => { const first = groups.find(item => item.id === provider)?.models[0]; setGroupDraft(draft => draft === undefined ? draft : { ...draft, visionProvider: provider, visionModel: first?.id ?? '' }) }} />
            <Field label={props.t('model')} value={groupVision.model} disabled={groupControlsDisabled} choices={groupVisionChoices.models} onChange={model => { setGroupDraft(draft => draft === undefined ? draft : { ...draft, visionModel: model }) }} />
          </div>}
          </> : null}

          {MEMORY_CAPABILITY_UI ? <>
          <div className={css.rowCard}>
            <div className={css.rowCopy}>
              <span className={css.rowTitle}>{props.t('memory')}</span>
              <p className={css.hint}>{groupMemory === undefined ? props.t('memoryFollow') : routeName(groups, groupMemory)}</p>
              <p className={css.hint}>{props.t('memoryGroupScope')}</p>
            </div>
            <InstantSwitch checked={groupMemory !== undefined} disabled={groupControlsDisabled || (groupMemory === undefined && catalogSeed === undefined)} label={props.t('memory')} onChange={value => { if (value) enableGroupCapability('memory'); else disableGroupCapability('memory') }} />
          </div>
          {groupMemory === undefined ? null : <div className={css.formGrid}>
            <Field label={props.t('provider')} value={groupMemory.provider} disabled={groupControlsDisabled} choices={groupMemoryChoices.providers} onChange={provider => { const first = groups.find(item => item.id === provider)?.models[0]; setGroupDraft(draft => draft === undefined ? draft : { ...draft, memoryProvider: provider, memoryModel: first?.id ?? '' }) }} />
            <Field label={props.t('model')} value={groupMemory.model} disabled={groupControlsDisabled} choices={groupMemoryChoices.models} onChange={model => { setGroupDraft(draft => draft === undefined ? draft : { ...draft, memoryModel: model }) }} />
            <Field label={props.t('memoryEffort')} value={groupDraft.memoryReasoningEffort ?? ''} disabled={groupControlsDisabled} choices={groupMemoryEfforts} emptyLabel={props.t('effortAuto')} onChange={effort => { setGroupDraft(draft => draft === undefined ? draft : { ...draft, memoryReasoningEffort: effort }) }} />
          </div>}
          </> : null}

          <div className={css.rowCard}>
            <div className={css.rowCopy}>
              <span className={css.rowTitle}>{props.t('subagent')}</span>
              <p className={css.hint}>{groupSubagent === undefined ? props.t('subagentOff') : routeName(groups, groupSubagent)}</p>
            </div>
            <InstantSwitch checked={groupSubagent !== undefined} disabled={groupControlsDisabled || (groupSubagent === undefined && catalogSeed === undefined && !(subagent.value?.mode === 'fixed' && routePairConfigured(subagent.value)))} label={props.t('subagent')} onChange={value => { if (value) enableGroupCapability('subagent'); else disableGroupCapability('subagent') }} />
          </div>
          {groupSubagent === undefined ? null : <div className={css.formGrid}>
            <Field label={props.t('provider')} value={groupSubagent.provider} disabled={groupControlsDisabled} choices={groupSubagentChoices.providers} onChange={provider => { const first = groups.find(item => item.id === provider)?.models[0]; const routed = selectRouteModel(groups, provider, first?.id ?? groupSubagent.model); setGroupDraft(draft => draft === undefined ? draft : { ...draft, subagentProvider: routed.provider, subagentModel: routed.model, subagentReasoningEffort: routed.reasoningEffort ?? '' }) }} />
            <Field label={props.t('model')} value={groupSubagent.model} disabled={groupControlsDisabled} choices={groupSubagentChoices.models} onChange={model => { const routed = selectRouteModel(groups, groupSubagent.provider, model); setGroupDraft(draft => draft === undefined ? draft : { ...draft, subagentProvider: routed.provider, subagentModel: routed.model, subagentReasoningEffort: routed.reasoningEffort ?? '' }) }} />
            <Field label={props.t('effort')} value={groupDraft.subagentReasoningEffort ?? ''} disabled={groupControlsDisabled} choices={groupSubEfforts} onChange={effort => { setGroupDraft(draft => draft === undefined ? draft : { ...draft, subagentReasoningEffort: effort }) }} />
          </div>}

          {!delegated ? <>
          <div className={css.rowCard}>
            <div className={css.rowCopy}>
              <span className={css.rowTitle}>{props.t('timelineReport')}</span>
              <p className={css.hint}>{groupTimelineReport === undefined ? props.t('timelineReportFollow') : routeName(groups, groupTimelineReport)}</p>
              <p className={css.hint}>{props.t('timelineReportBudgetDeployment')}</p>
            </div>
            <InstantSwitch checked={groupTimelineReport !== undefined} disabled={groupControlsDisabled || (groupTimelineReport === undefined && catalogSeed === undefined && timelineReportDraft === undefined)} label={props.t('timelineReport')} onChange={value => { if (value) enableGroupCapability('timelineReport'); else disableGroupCapability('timelineReport') }} />
          </div>
          {groupTimelineReport === undefined ? null : <div className={css.formGrid}>
            <Field label={props.t('provider')} value={groupTimelineReport.provider} disabled={groupControlsDisabled} choices={groupTimelineReportChoices.providers} onChange={provider => { const first = groups.find(item => item.id === provider)?.models[0]; setGroupDraft(draft => draft === undefined ? draft : { ...draft, timelineReportProvider: provider, timelineReportModel: first?.id ?? '' }) }} />
            <Field label={props.t('model')} value={groupTimelineReport.model} disabled={groupControlsDisabled} choices={groupTimelineReportChoices.models} onChange={model => { setGroupDraft(draft => draft === undefined ? draft : { ...draft, timelineReportModel: model }) }} />
          </div>}
          </> : null}

          <Actions t={props.t} busy={busy === 'providerGroups'} disabled={groupControlsDisabled || groupProvider === ''}
            {...(message?.route === 'providerGroups' ? { message: message.text } : {})}
            extra={<button type="button" className={cx(css.button, css.secondaryButton)} disabled={groupControlsDisabled || groupOf(providerGroups, groupProvider) === undefined} onClick={deleteProviderGroupCard}>{props.t('providerGroupDelete')}</button>}
            onCancel={() => { setMessage(undefined) }}
            onSave={saveProviderGroupCard} />
        </>}
      </RouteCard>
    </section>

  </main>
}
