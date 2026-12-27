/**
 * Settings card for global configuration groups.
 *
 * A group is a complete route set no provider owns: the main model a session
 * runs on plus the capability routes it resolves while it runs on that group.
 * Each provider keeps exactly one group of its own (the per-provider card
 * below), and a session that names no group runs on that one.
 *
 * The card edits the stored list only; what a group's route actually declares
 * is derived by the Host from the live capacities, and the preview here shows
 * the same derivation from the catalog so the user sees the window before
 * saving.
 */

import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { ModelProviderGroup } from '@deepseek-ai/dsh-api-settings-controller/types'
import { validateConfigGroupId, type ConfigGroup, type ConfigGroupIdRejection, type ConfigGroupMain } from '../config-group.js'
import { DEFAULT_ENGINE_POLICY, type EnginePressurePolicy } from '../context-window-sync.js'
import { deriveAdaptiveTwinCapacity } from '../twin-route.js'
import type { ModelSwitchLocaleKey } from './locales.js'
import { deriveRouteChoices, selectRouteModel, type Choice } from './main-row-controller.js'
import css from './ModelSwitchSettings.module.css'

/** One editable capability route pair. */
export interface RouteSpec { readonly provider: string; readonly model: string; readonly label: ModelSwitchLocaleKey; readonly effort?: string }

/** One editable capability route pair. */
const ROUTES: readonly RouteSpec[] = [
  { provider: 'compactProvider', model: 'compactModel', label: 'compaction' },
  { provider: 'autoReviewProvider', model: 'autoReviewModel', label: 'autoReview' },
  { provider: 'titleProvider', model: 'titleModel', label: 'sessionTitle' },
  { provider: 'memoryProvider', model: 'memoryModel', label: 'memory', effort: 'memoryReasoningEffort' },
  { provider: 'visionProvider', model: 'visionModel', label: 'vision' },
  { provider: 'subagentProvider', model: 'subagentModel', label: 'subagent', effort: 'subagentReasoningEffort' },
  // Timeline reports are background work on the conversation route; the pin moves
  // only which model answers the report, never its controls — the official row owns
  // the reasoning effort and the output budget.
  { provider: 'timelineReportProvider', model: 'timelineReportModel', label: 'timelineReport' },
]

/** Route labels the official auxiliary-model plane owns. */
export const DELEGATED_ROUTE_LABELS: readonly ModelSwitchLocaleKey[] = ['autoReview', 'sessionTitle', 'timelineReport']

/**
 * The capability rows one group editor shows.
 *
 * A delegated host owns naming, auto review and timeline reports outright, so a
 * group route for them would look like a setting that took effect and would not.
 * @param delegated - whether the official auxiliary-model plane owns those three.
 * @returns the rows to render.
 */
export function configGroupRoutes(delegated: boolean): readonly RouteSpec[] {
  return delegated ? ROUTES.filter(route => !DELEGATED_ROUTE_LABELS.includes(route.label)) : ROUTES
}

type RouteField = string

/** What the card reads and writes. */
export interface ConfigGroupsCardProps {
  t: (key: ModelSwitchLocaleKey) => string
  /** Live catalog (with load failures merged) for the provider/model choices. */
  catalog: readonly ModelProviderGroup[]
  groups: readonly ConfigGroup[]
  enabled: boolean
  disabled: boolean
  busy: boolean
  message?: string | undefined
  /** Replace or remove (undefined) one group. */
  onSave: (groupId: string, group: ConfigGroup | undefined) => Promise<void>
  onToggleEnabled: (enabled: boolean) => Promise<void>
  /** The open group vanished from storage, so the editor closed. */
  onDraftDropped?: (groupId: string) => void
  /**
   * The official auxiliary-model plane owns naming, auto review and timeline
   * reports on this Host.
   *
   * Their rows disappear here too: a group route nothing reads is worse than an
   * absent row, because it looks like a setting that took effect.
   */
  delegated?: boolean
  /**
   * The engine policy this deployment prices with, so a preview's threshold matches
   * the engine. Absent prices the official defaults.
   */
  policy?: EnginePressurePolicy
  autoHeadroom?: boolean
}

function cx(...values: Array<string | undefined | false>): string { return values.filter(Boolean).join(' ') }

/** The catalog's context window for one model, when it publishes one. */
function windowOf(catalog: readonly ModelProviderGroup[], provider: string, model: string): number | undefined {
  const entry = catalog.find(group => group.id === provider)?.models.find(item => item.id === model) as
    { contextWindow?: unknown; context?: { contextWindow?: unknown } } | undefined
  const raw = typeof entry?.contextWindow === 'number' ? entry.contextWindow : entry?.context?.contextWindow
  return typeof raw === 'number' && Number.isSafeInteger(raw) && raw > 0 ? raw : undefined
}

/** The reasoning efforts one model publishes, plus the stored one when it is not listed. */
function effortsOf(catalog: readonly ModelProviderGroup[], provider: string, model: string, stored: string): Choice[] {
  const efforts = (catalog.find(group => group.id === provider)?.models.find(item => item.id === model)?.reasoning?.efforts ?? [])
    .map(effort => ({ id: effort.id, name: effort.name }))
  if (stored !== '' && !efforts.some(option => option.id === stored)) efforts.push({ id: stored, name: stored })
  return efforts
}

/** The same switch the capability cards use, so a route row reads as one control. */
function InstantSwitch({ checked, disabled, label, onChange }: {
  checked: boolean; disabled: boolean; label: string; onChange: (value: boolean) => void
}): ReactNode {
  return <button type="button" className={cx(css.switch, checked && css.switchOn)} role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => { if (!disabled) onChange(!checked) }}>
    <i />
  </button>
}

function Select({ label, value, disabled, choices, empty, onChange }: {
  label: string; value: string; disabled: boolean; choices: readonly Choice[]; empty: string; onChange: (value: string) => void
}): ReactNode {
  return <label className={css.field}><span className={css.fieldLabel}>{label}</span>
    <select className={css.input} disabled={disabled} value={value} onChange={event => { onChange(event.target.value) }}>
      <option value="">{empty}</option>
      {choices.map(option => <option key={option.id} value={option.id}>{option.name}{option.unavailable === true ? ' ⚠' : ''}</option>)}
    </select>
  </label>
}

/**
 * The window one group row advertises: its own explicit override when it has
 * one, else the catalog window of its main model. Nothing is invented — a group
 * with neither shows no badge, and the preview line below already explains the
 * value the Host actually prices from.
 */
function declaredWindow(catalog: readonly ModelProviderGroup[], group: ConfigGroup): number | undefined {
  if (group.contextWindow !== undefined) return group.contextWindow
  if (group.main === undefined) return undefined
  return windowOf(catalog, group.main.provider, group.main.model)
}

/** Compact token label, matching the composer switcher: 128k, 1.5M, or the raw count. */
function formatWindow(tokens: number): string {
  if (!Number.isFinite(tokens) || tokens <= 0) return ''
  if (tokens >= 1_000_000) {
    const millions = tokens / 1_000_000
    return Number.isInteger(millions) ? String(millions) + 'M' : millions.toFixed(1) + 'M'
  }
  if (tokens >= 1000) return String(Math.round(tokens / 1000)) + 'k'
  return String(tokens)
}

/** The group the editor starts from when a new one is created. */
function emptyGroup(groupId: string, label: string): ConfigGroup {
  return { groupId, label, main: undefined, routes: {} }
}

/** A positive safe integer typed into an override field, or undefined. */
function parsePositive(text: string): number | undefined {
  const trimmed = text.trim()
  if (trimmed === '') return undefined
  const value = Number(trimmed)
  return Number.isSafeInteger(value) && value > 0 ? value : undefined
}

/** The derived window line for one draft. */
function previewLine(t: ConfigGroupsCardProps['t'], catalog: readonly ModelProviderGroup[], draft: ConfigGroup, windowText: string, outputText: string, policy: EnginePressurePolicy, autoHeadroom: boolean): string {
  const mainWindow = draft.main === undefined ? undefined : windowOf(catalog, draft.main.provider, draft.main.model)
  const compactWindow = draft.routes.compactProvider === undefined || draft.routes.compactModel === undefined
    ? undefined
    : windowOf(catalog, draft.routes.compactProvider, draft.routes.compactModel)
  const override = parsePositive(windowText)
  const outputOverride = parsePositive(outputText)
  if (mainWindow === undefined && override === undefined) return t('configGroupsPreviewUnknown')
  const result = deriveAdaptiveTwinCapacity({
    main: mainWindow === undefined ? undefined : { contextWindow: mainWindow },
    compact: compactWindow === undefined ? undefined : { contextWindow: compactWindow },
    ...(override === undefined ? {} : { contextWindow: override }),
    ...(outputOverride === undefined ? {} : { maxOutputTokens: outputOverride }),
    policy,
  }, autoHeadroom)
  if (result.kind === 'narrowed') {
    return t('configGroupsPreviewNarrowed')
      .replace('{window}', String(result.capacity.contextWindow))
      .replace('{output}', String(result.capacity.maxOutput))
      .replace('{threshold}', String(result.capacity.thresholdTokens))
  }
  return t('configGroupsPreviewKept').replace('{reason}', result.reason)
}

/** Locale key for one refused group id. */
function rejectionKey(reason: ConfigGroupIdRejection): ModelSwitchLocaleKey {
  if (reason === 'blank') return 'providerGroupIdBlank'
  if (reason === 'duplicate') return 'providerGroupIdDuplicate'
  if (reason === 'too-long') return 'providerGroupIdTooLong'
  if (reason === 'reserved') return 'configGroupsIdReserved'
  return 'providerGroupIdCharset'
}

/** Render the global-groups card. */
export function ConfigGroupsCard({ t, catalog, groups, enabled, disabled, busy, message, onSave, onToggleEnabled, onDraftDropped, policy = DEFAULT_ENGINE_POLICY, autoHeadroom = false, delegated = false }: ConfigGroupsCardProps): ReactNode {
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined)
  const [draft, setDraft] = useState<ConfigGroup | undefined>(undefined)
  const [creating, setCreating] = useState(false)
  const [newId, setNewId] = useState('')
  const [newLabel, setNewLabel] = useState('')
  const [idError, setIdError] = useState<ConfigGroupIdRejection | undefined>(undefined)
  const [windowText, setWindowText] = useState('')
  const [outputText, setOutputText] = useState('')
  /** True while the editor holds a staged group that is not stored yet. */
  const stagedRef = useRef(false)
  /**
   * The stored text this editor last adopted, keyed by group id.
   *
   * The stored list is rebuilt on every settings broadcast (a background writer
   * such as a quota poller makes that constant), so identity cannot decide
   * whether the stored version really moved. The serialized group can: only a
   * value change means another writer touched this group.
   */
  const adoptedRef = useRef<string | undefined>(undefined)

  // Adopt the stored version when that version actually changed. A draft the user
  // is editing survives every unrelated re-render, which is the whole point: the
  // page re-renders whenever any namespace writes.
  useEffect(() => {
    if (selectedId === undefined) return
    const stored = groups.find(group => group.groupId === selectedId)
    if (stored === undefined) {
      // Only a group being CREATED has no stored counterpart to miss. An editor
      // opened on a stored group that another window deleted must close and say
      // so: keeping it open let its next save append the group back, silently
      // undoing the deletion.
      if (stagedRef.current && adoptedRef.current === undefined) return
      setSelectedId(undefined)
      setDraft(undefined)
      adoptedRef.current = undefined
      onDraftDropped?.(selectedId)
      return
    }
    const signature = JSON.stringify(stored)
    if (adoptedRef.current === signature) return
    adoptedRef.current = signature
    stagedRef.current = false
    setDraft(stored)
    setWindowText(stored.contextWindow === undefined ? '' : String(stored.contextWindow))
    setOutputText(stored.maxOutputTokens === undefined ? '' : String(stored.maxOutputTokens))
    // `selectedId` is read, not a trigger: moving the selection goes through `open`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups])

  const open = (group: ConfigGroup, staged = false): void => {
    stagedRef.current = staged
    // A stored group is adopted on open; a staged one has no stored counterpart.
    adoptedRef.current = staged ? undefined : JSON.stringify(group)
    setCreating(false)
    setSelectedId(group.groupId)
    setDraft(group)
    setWindowText(group.contextWindow === undefined ? '' : String(group.contextWindow))
    setOutputText(group.maxOutputTokens === undefined ? '' : String(group.maxOutputTokens))
  }

  const startCreate = (): void => {
    const check = validateConfigGroupId(newId, groups.map(group => group.groupId))
    if (!check.ok) {
      setIdError(check.reason)
      return
    }
    setIdError(undefined)
    const group = emptyGroup(check.id, newLabel.trim())
    setNewId('')
    setNewLabel('')
    open(group, true)
  }

  /** Close the create panel and clear what was typed; any open group draft stays. */
  const cancelCreate = (): void => {
    setCreating(false)
    setIdError(undefined)
    setNewId('')
    setNewLabel('')
  }


  const commit = (): void => {
    if (draft === undefined) return
    const contextWindow = parsePositive(windowText)
    const maxOutputTokens = parsePositive(outputText)
    const routes: Record<string, string> = {}
    for (const route of ROUTES) {
      const provider = (draft.routes as Record<string, string | undefined>)[route.provider] ?? ''
      const model = (draft.routes as Record<string, string | undefined>)[route.model] ?? ''
      if (provider.trim() !== '' && model.trim() !== '') {
        routes[route.provider] = provider
        routes[route.model] = model
      }
      if (route.effort !== undefined) {
        const effort = (draft.routes as Record<string, string | undefined>)[route.effort] ?? ''
        if (effort.trim() !== '' && provider.trim() !== '' && model.trim() !== '') routes[route.effort] = effort
      }
    }
    const group: ConfigGroup = {
      groupId: draft.groupId,
      label: draft.label.trim(),
      main: draft.main,
      routes,
      ...(contextWindow === undefined ? {} : { contextWindow }),
      ...(maxOutputTokens === undefined ? {} : { maxOutputTokens }),
    }
    // The save is the new stored version: adopt it rather than fighting the next
    // broadcast, and clear the dirty mark so a later change can adopt again.
    adoptedRef.current = JSON.stringify(group)
    stagedRef.current = false
    void onSave(group.groupId, group)
  }

  /**
   * Mark the draft as edited.
   *
   * Every edit does, not only a staged group: a stored group being changed is
   * exactly the case a background settings broadcast used to overwrite.
   */
  const markEdited = (): void => { stagedRef.current = true }

  const setRoute = (field: RouteField, value: string): void => {
    markEdited()
    setDraft(current => current === undefined ? current : { ...current, routes: { ...current.routes, [field]: value === '' ? undefined : value } })
  }

  const setMain = (main: ConfigGroupMain | undefined): void => {
    markEdited()
    setDraft(current => current === undefined ? current : { ...current, main })
  }

  // A provider whose catalog failed to load still appears, with no models. Seeding
  // from `catalog[0]` would then switch the route on with an empty model, which the
  // card reads as off: the report was a control that flipped straight back.
  const seedGroup = catalog.find(group => group.models.length > 0)
  const head = seedGroup?.models[0]
  const controlsDisabled = disabled || busy
  // With no usable catalog there is nothing to seed a route from: the checkbox
  // would flip on and straight back off, which reads as a broken control. Disable
  // the seed-bearing controls and say why instead.
  const catalogReady = seedGroup !== undefined
  const routeDisabled = controlsDisabled || !catalogReady

  return <section className={css.group}>
    <h2 className={css.groupLabel}>{t('configGroups')}</h2>
    <article className={css.routeCard}>
      <div className={css.routeHeaderRow}>
        <div className={css.routeHeader}>
          <span className={css.routeCopy}>
            <span className={css.routeName}>{t('configGroupsCard')}</span>
            <span className={css.routeSummary}>{t('configGroupsSummary')}</span>
            <span className={css.hint}>{t('configGroupsHelp')}</span>
          </span>
        </div>
        <button type="button" className={cx(css.button, css.secondaryButton)} disabled={controlsDisabled} aria-pressed={enabled}
          onClick={() => { void onToggleEnabled(!enabled) }}>{enabled ? '✓ ' : ''}{t('configGroupsEnabled')}</button>
      </div>
      <div className={css.cardBody}>
        {groups.length === 0 ? <p className={css.hint}>{t('configGroupsEmpty')}</p> : null}
        <div className={css.groupList}>
          {groups.map(group => (
            <button key={group.groupId} type="button"
              className={cx(css.groupRow, selectedId === group.groupId && css.groupRowActive)}
              disabled={controlsDisabled}
              aria-pressed={selectedId === group.groupId}
              onClick={() => { open(group) }}>
              <span className={css.groupRowName}>{group.label === '' ? group.groupId : group.label}</span>
              <span className={css.groupRowMeta}>
                {group.main === undefined ? t('configGroupsNoMain') : group.main.provider + ' · ' + group.main.model}
              </span>
              {((): ReactNode => {
                const tokens = declaredWindow(catalog, group)
                return tokens === undefined ? null : <i className={css.badge}>{formatWindow(tokens)}</i>
              })()}
              <svg className={css.groupRowGo} width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="m5 3 4 4-4 4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          ))}
          {creating ? (
            <div className={css.createPanel}>
              <div className={css.formGrid}>
                <label className={css.field}><span className={css.fieldLabel}>{t('configGroupsId')}</span>
                  <input className={cx(css.input, css.textInput)} value={newId} maxLength={32} placeholder="deep" onChange={event => { setNewId(event.target.value); setIdError(undefined) }} /></label>
                <label className={css.field}><span className={css.fieldLabel}>{t('providerGroupLabel')}</span>
                  <input className={cx(css.input, css.textInput)} value={newLabel} placeholder={newId} onChange={event => { setNewLabel(event.target.value) }} /></label>
              </div>
              {idError === undefined ? null : <p className={cx(css.hint, css.message)}>{t(rejectionKey(idError))}</p>}
              <p className={css.hint}>{t('providerGroupIdHint')}</p>
              <div className={css.createActions}>
                <button type="button" className={cx(css.button, css.secondaryButton)} disabled={controlsDisabled} onClick={cancelCreate}>{t('cancel')}</button>
                <button type="button" className={cx(css.button, css.primaryButton)} disabled={controlsDisabled} onClick={startCreate}>{t('configGroupsCreate')}</button>
              </div>
            </div>
          ) : (
            <button type="button" className={css.groupAddRow} data-action="new-group" disabled={controlsDisabled} onClick={() => { setCreating(true); setIdError(undefined) }}>
              <svg className={css.groupAddIcon} width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M7 2.5v9M2.5 7h9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
              <span>{t('configGroupsNew')}</span>
            </button>
          )}
        </div>
        {draft === undefined ? null : <>
          <div className={css.formGrid}>
            <label className={css.field}><span className={css.fieldLabel}>{t('configGroupsId')}</span>
              <input className={cx(css.input, css.textInput)} value={draft.groupId} readOnly /></label>
            <label className={css.field}><span className={css.fieldLabel}>{t('providerGroupLabel')}</span>
              <input className={cx(css.input, css.textInput)} value={draft.label} disabled={controlsDisabled} placeholder={draft.groupId}
                onChange={event => { markEdited(); const label = event.target.value; setDraft(current => current === undefined ? current : { ...current, label }) }} /></label>
          </div>
          <div className={css.rowCard}><div className={css.rowCopy}>
            <span className={css.rowTitle}>{t('configGroupsMain')}</span>
            <p className={css.hint}>{t('configGroupsMainHint')}</p>
          </div></div>
          <div className={css.formGrid}>
            <Select label={t('provider')} value={draft.main?.provider ?? ''} disabled={routeDisabled} empty={t('configGroupsNoMain')}
              choices={deriveRouteChoices(catalog, draft.main === undefined ? undefined : { provider: draft.main.provider }).providers}
              onChange={provider => {
                if (provider === '') { setMain(undefined); return }
                const first = catalog.find(group => group.id === provider)?.models[0]
                const routed = selectRouteModel(catalog, provider, first?.id ?? '')
                setMain(routed.reasoningEffort === undefined ? { provider, model: routed.model } : { provider, model: routed.model, reasoningEffort: routed.reasoningEffort })
              }} />
            <Select label={t('model')} value={draft.main?.model ?? ''} disabled={routeDisabled || draft.main === undefined} empty="—"
              choices={deriveRouteChoices(catalog, draft.main === undefined ? undefined : { provider: draft.main.provider, model: draft.main.model }).models}
              onChange={model => {
                if (draft.main === undefined) return
                const routed = selectRouteModel(catalog, draft.main.provider, model)
                setMain(routed.reasoningEffort === undefined ? { provider: draft.main.provider, model } : { provider: draft.main.provider, model, reasoningEffort: routed.reasoningEffort })
              }} />
            <Select label={t('effort')} value={draft.main?.reasoningEffort ?? ''} disabled={routeDisabled || draft.main === undefined} empty={t('providerDefault')}
              choices={draft.main === undefined ? [] : effortsOf(catalog, draft.main.provider, draft.main.model, draft.main.reasoningEffort ?? '')}
              onChange={effort => {
                if (draft.main === undefined) return
                setMain(effort === '' ? { provider: draft.main.provider, model: draft.main.model } : { provider: draft.main.provider, model: draft.main.model, reasoningEffort: effort })
              }} />
          </div>
          <p className={css.hint}>{t('configGroupsRoutes')}</p>
          {catalogReady ? null : <p className={cx(css.hint, css.message)}>{t('catalogUnavailableHint')}</p>}
          {configGroupRoutes(delegated).map(route => {
            const provider = (draft.routes as Record<string, string | undefined>)[route.provider] ?? ''
            const model = (draft.routes as Record<string, string | undefined>)[route.model] ?? ''
            const effort = route.effort === undefined ? '' : ((draft.routes as Record<string, string | undefined>)[route.effort] ?? '')
            const choices = deriveRouteChoices(catalog, provider === '' && model === '' ? undefined : { provider, model })
            const on = provider !== '' && model !== ''
            return <div key={route.provider} className={css.capability}>
              <div className={css.rowCard}>
                <div className={css.rowCopy}>
                  <span className={css.rowTitle}>{t(route.label)}</span>
                  <p className={css.hint}>{on ? provider + ' · ' + model + (effort === '' ? '' : ' · ' + effort) : t('configGroupsRouteOff')}</p>
                </div>
                <InstantSwitch checked={on} disabled={routeDisabled} label={t(route.label)} onChange={value => {
                  if (!value) { setRoute(route.provider, ''); setRoute(route.model, ''); return }
                  setRoute(route.provider, seedGroup?.id ?? '')
                  setRoute(route.model, head?.id ?? '')
                }} />
              </div>
              {on ? <div className={css.capabilityGrid}>
                <Select label={t('provider')} value={provider} disabled={routeDisabled} empty="—" choices={choices.providers}
                  onChange={next => {
                    const first = catalog.find(group => group.id === next)?.models[0]
                    setRoute(route.provider, next)
                    setRoute(route.model, first?.id ?? '')
                  }} />
                <Select label={t('model')} value={model} disabled={routeDisabled} empty="—" choices={choices.models}
                  onChange={next => { setRoute(route.model, next) }} />
                {route.effort === undefined ? null : <Select label={t('effort')} value={effort} disabled={routeDisabled} empty={t('providerDefault')}
                  choices={effortsOf(catalog, provider, model, effort)} onChange={next => { setRoute(route.effort as RouteField, next) }} />}
              </div> : null}
            </div>
          })}
          <div className={css.formGrid}>
            <label className={css.field}><span className={css.fieldLabel}>{t('configGroupsWindow')}</span>
              <input className={cx(css.input, css.textInput)} inputMode="numeric" value={windowText} disabled={controlsDisabled} placeholder="min(主模型, 压缩模型)"
                onChange={event => { markEdited(); setWindowText(event.target.value) }} /></label>
            <label className={css.field}><span className={css.fieldLabel}>{t('configGroupsOutput')}</span>
              <input className={cx(css.input, css.textInput)} inputMode="numeric" value={outputText} disabled={controlsDisabled} placeholder="32K / 64K / 128K"
                onChange={event => { markEdited(); setOutputText(event.target.value) }} /></label>
          </div>
          <p className={css.hint}>{t('configGroupsPreview')}：{previewLine(t, catalog, draft, windowText, outputText, policy, autoHeadroom)}</p>
          <div className={css.cardFooter}>
            {message === undefined ? null : <p className={cx(css.hint, css.message)}>{message}</p>}
            <button type="button" className={cx(css.button, css.secondaryButton)} disabled={controlsDisabled} onClick={() => { void onSave(draft.groupId, undefined) }}>{t('configGroupsDelete')}</button>
            <button type="button" className={cx(css.button, css.secondaryButton)} disabled={busy} onClick={() => { setSelectedId(undefined); setDraft(undefined) }}>{t('cancel')}</button>
            <button type="button" className={cx(css.button, css.primaryButton)} disabled={controlsDisabled} onClick={commit}>{busy ? t('saving') : t('save')}</button>
          </div>
        </>}
      </div>
    </article>
  </section>
}
