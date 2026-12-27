/**
 * Composer group switcher: the current configuration group of this Session, and
 * a one-click switch to any global group.
 *
 * Registered at `conversation.input.right`, the row immediately left of the
 * model seat. The control stays visible even when no global group has been
 * configured: the trigger then names the provider default and the menu offers
 * only that row, so the composer layout does not depend on whether a group
 * exists.
 *
 * A switch is session-local: the write lands on this Session's state only, so
 * another Session keeps its own group and every new Session still starts on the
 * provider default.
 *
 * The list is the shared `Menu` primitive the composer's own seats use, so it
 * opens upward with the same card, closes on an outside press, Escape, or a
 * popup hand-off, and returns the keyboard to the trigger. Hand-rolling the
 * popup is what left the previous version open when the page was clicked.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { IconChevronDownOutlineRegular, Menu } from '@deepseek-ai/dsh-client-ui-primitives'
import type { MenuEntry } from '@deepseek-ai/dsh-client-ui-primitives'
// Type-only: pulls the ui-conversation SlotMap merge for the composer seats.
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import { mergeSwitchViews, type GroupOption, type GroupSwitchView } from '../config-group-view.ts'
import { isTwinRoute } from '../twin-route.ts'
import css from './GroupSwitcher.module.css'
import './group-locales.ts'

/** The main model a session leaves behind when it enters a group. */
interface HomeSelection {
  readonly provider: string
  readonly model: string
  readonly reasoningEffort?: string
}

/** What the host and the settings form offer this control. */
export interface GroupSwitcherInjected {
  /** Host answer: groups, their windows, the over-threshold block and route availability. */
  load: (sessionId: string, provider: string, signal?: AbortSignal, model?: string) => Promise<GroupSwitchView | undefined>
  /**
   * Local answer built from the settings already on the client.
   *
   * Used when the host RPC is unreachable: it still lists the groups and which
   * one this Session runs, so the switch itself keeps working. Windows, the
   * over-threshold block and route availability are host-only facts and stay
   * absent here.
   */
  loadLocal: (sessionId: string, provider: string) => GroupSwitchView | undefined
  /** Record this Session's group and apply it; a blank id returns to the default. */
  switchTo: (sessionId: string, provider: string, groupId: string, home?: HomeSelection) => Promise<void>
  /** Formatted window size for a token count. */
  formatWindow: (tokens: number) => string
  /**
   * Listen to the settings the menu is built from.
   *
   * A group written by the settings card is a settings change, not a Session
   * change, so without this the control only appears on the next remount.
   */
  subscribe?: ((listener: () => void) => () => void) | undefined
  /**
   * Drop a stored group the Session no longer runs.
   *
   * The official model seat cannot resolve a hidden route, so a Session that
   * left its group through the seat keeps the stored state until the client
   * removes it. Fire-and-forget: the caller has nothing to show on failure.
   */
  releaseStale?: (sessionId: string, provider: string) => void
}

/** Full component props: runtime share, injected share and the locale seat. */
export type GroupSwitcherProps =
  PropsRuntime<'conversation.input.right'> & InjectFace<GroupSwitcherInjected> & PropsLocale<'group-switch'>

/** One recorded model selection. */
interface ProjectedSelection {
  readonly provider?: string
  readonly model?: string
  readonly reasoningEffort?: string
}

/**
 * What the model-selection projection reports for this Session.
 *
 * The wire view names the selection the next step uses (`next`, the recorded
 * pick while it is unconsumed) and the one the latest request used
 * (`lastUsed`). A pick that is still unconsumed is the only reliable sign
 * that the user just chose a model in the official seat.
 */
interface ModelSelectionProjection {
  readonly next?: ProjectedSelection | null
  readonly lastUsed?: ProjectedSelection | null
}

/** Join present class names (this workspace installs no `clsx`). */
function classNames(...parts: Array<string | false | undefined>): string {
  return parts.filter((part): part is string => typeof part === 'string' && part.length > 0).join(' ')
}

/**
 * Combine a host refresh with the view already on screen.
 *
 * A failed or superseded request returns undefined: the old answer must stay
 * instead of falling back to the unpriced local view. For the same session and
 * route, a defined answer that temporarily lacks `effective` keeps the last
 * priced plan while the bounded retry runs; a different route never inherits it.
 * @param previous - the host view already accepted for this route.
 * @param next - the freshly returned host view, when one arrived.
 * @param sameRoute - whether `previous` belongs to the same session/provider/model.
 * @returns the view to store, or undefined when nothing should change.
 */
export function mergeHostRefresh(
  previous: GroupSwitchView | undefined,
  next: GroupSwitchView | undefined,
  sameRoute: boolean,
): GroupSwitchView | undefined {
  if (next === undefined) return previous
  if (sameRoute && next.effective === undefined && previous?.effective !== undefined) {
    return { ...next, effective: previous.effective }
  }
  return next
}

/**
 * Render the switcher.
 *
 * The view is fetched once on mount and re-fetched whenever the menu opens: the
 * blocking decision depends on the Session's live context size, and a number
 * cached at mount would be stale by the time the user clicks.
 */
export function GroupSwitcher({ sessionId, useProjection, load, loadLocal, switchTo, releaseStale, formatWindow, subscribe, t }: GroupSwitcherProps) {
  // Two sources, kept apart: the Host prices a switch (windows, blocks) but its
  // snapshot can lag a settings write, while the client settings already carry
  // the group the user just saved. The menu merges them instead of letting a
  // stale Host answer hide a configured group.
  const [hostView, setHostView] = useState<GroupSwitchView | undefined>(undefined)
  const [localView, setLocalView] = useState<GroupSwitchView | undefined>(undefined)
  // Bumped on every settings write so a saved group shows up without a remount.
  const [settingsRevision, setSettingsRevision] = useState(0)
  // The Session's selection comes from the same projection the host reads, so the
  // switcher works even when the plugin RPC is unreachable.
  const projected = useProjection('modelSelection') as ModelSelectionProjection | undefined
  const current = projected?.next ?? undefined
  const pendingProvider = (current?.provider ?? '').trim()
  const nextModel = (current?.model ?? '').trim()
  const lastUsed = projected?.lastUsed ?? undefined
  const lastProvider = (lastUsed?.provider ?? '').trim()
  const lastModel = (lastUsed?.model ?? '').trim()
  // One route identity for every read and refresh: the pending pick prices the
  // coming request; a dormant conversation falls back to the pair it last used.
  // Never mix next's provider with lastUsed's model, or a stale Host header with
  // the pending model: that half pair is unpriced and flaps the route key.
  const provider = pendingProvider !== '' ? pendingProvider : lastProvider
  const effectiveModel = nextModel !== '' ? nextModel : lastModel
  // A pending selection the latest request did not use: the user just picked a model.
  const freshPick = pendingProvider !== '' && nextModel !== '' && (lastProvider !== pendingProvider || lastModel !== nextModel)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const aliveRef = useRef(true)
  // Every refresh gets a generation; only the newest generation may write the
  // host view. This is what keeps rapid open/close clicks from letting an old
  // (possibly failed or unpriced) reply overwrite a newer priced one.
  const refreshGenerationRef = useRef(0)
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const refreshAbortRef = useRef<AbortController | undefined>(undefined)
  const hostRouteKeyRef = useRef('')

  const cancelRefresh = useCallback((): void => {
    refreshGenerationRef.current += 1
    if (refreshTimerRef.current !== undefined) {
      clearTimeout(refreshTimerRef.current)
      refreshTimerRef.current = undefined
    }
    refreshAbortRef.current?.abort()
    refreshAbortRef.current = undefined
  }, [])

  const refreshHost = useCallback((requestProvider: string): void => {
    cancelRefresh()
    const generation = refreshGenerationRef.current
    const controller = new AbortController()
    refreshAbortRef.current = controller
    const routeKey = `${sessionId}\u0000${requestProvider}\u0000${effectiveModel}`
    let attempt = 0
    const fetchOnce = (): void => {
      void load(sessionId, requestProvider, controller.signal, effectiveModel === '' ? undefined : effectiveModel).then(next => {
        if (!aliveRef.current || generation !== refreshGenerationRef.current) return
        if (next !== undefined) {
          const sameRoute = hostRouteKeyRef.current === routeKey
          hostRouteKeyRef.current = routeKey
          setHostView(previous => mergeHostRefresh(previous, next, sameRoute))
        }
        // A just-opened dormant Session can briefly lack its live header/catalog.
        // Retry of the latest generation only; a new click supersedes the timer.
        if (next !== undefined && next.effective === undefined && attempt < 2) {
          const delay = attempt === 0 ? 400 : 1200
          attempt += 1
          refreshTimerRef.current = setTimeout(() => {
            if (aliveRef.current && generation === refreshGenerationRef.current) fetchOnce()
          }, delay)
        }
      }, () => undefined)
    }
    fetchOnce()
  }, [cancelRefresh, load, sessionId, effectiveModel])

  useEffect(() => {
    if (subscribe === undefined) return
    return subscribe(() => { setSettingsRevision(revision => revision + 1) })
  }, [subscribe])

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
      cancelRefresh()
    }
  }, [cancelRefresh])

  useEffect(() => {
    // Assigned even when undefined: a group deleted in the card must stop being
    // listed by a local view built before the write.
    setLocalView(loadLocal(sessionId, provider))
    refreshHost(provider)
    return cancelRefresh
    // The latest request settles the Host's own view of the session's route, so
    // its selection re-prices the menu too: the pick alone can outrun it.
  }, [cancelRefresh, refreshHost, loadLocal, sessionId, provider, lastProvider, lastModel, nextModel, settingsRevision])

  const view = mergeSwitchViews(hostView, localView)

  // A Host that lists fewer groups than the settings hold is answering from an
  // older snapshot; the merge above already keeps the menu complete, and this
  // line is the trace that makes the skew visible instead of guessable.
  useEffect(() => {
    if (hostView === undefined || localView === undefined) return
    if (hostView.groups.length === localView.groups.length) return
    console.warn('[dsh-model-switch] group menu and client settings disagree', {
      host: hostView.groups.length,
      local: localView.groups.length,
    })
  }, [hostView, localView])

  // The official model seat cannot resolve a hidden route, so a Session that
  // left its group through the seat still carries the stored state. A fresh
  // pick on an ordinary provider means the user chose a model: drop the state.
  useEffect(() => {
    if (releaseStale === undefined) return
    if (!freshPick || isTwinRoute(provider)) return
    // Same-supplier model changes keep the selected group. A different supplier,
    // twin→ordinary transition or a cold session (no lastUsed) asks the injected
    // release policy to compare with the group's recorded home provider.
    if (lastProvider !== '' && lastProvider === provider) return
    releaseStale(sessionId, provider)
  }, [releaseStale, sessionId, freshPick, provider, lastProvider])

  // The two dismissals the shared menu cannot see. Its own listener closes on
  // a blur that moved focus into an iframe, because that is the only trace a
  // cross-origin press leaves; every other blur (an app switch, a tab change, a
  // native dialog) leaves this card floating over whatever comes next. A hidden
  // document has no reason to keep a popup either.
  useEffect(() => {
    if (!open) return
    const close = (): void => { setOpen(false) }
    const onVisibility = (): void => { if (document.visibilityState === 'hidden') close() }
    window.addEventListener('blur', close)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('blur', close)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [open])

  // Stable identity: the menu re-attaches its document listeners whenever
  // onClose changes, and an inline arrow would do that on every render.
  const closeMenu = useCallback((): void => { setOpen(false) }, [])

  // The default row alone still renders the control: a deployment that never
  // created a global group sees the switcher naming the provider default, and
  // its menu offers only that row. Only an absent or empty view stays blank.
  if (view === undefined || view.groups.length === 0) return null
  const active = view.groups.find(group => group.active)
  const activeLabel = active === undefined || active.label === ''
    ? (active?.id === '' || active === undefined ? t('menu.default') : active.id)
    : active.label

  const describe = (reason: unknown): string => {
    const message = reason instanceof Error ? reason.message : String(reason)
    if (message === 'switch-blocked') return t('error.blocked')
    if (message === 'switch-unavailable') return t('error.unavailable', { reason: t('menu.unavailable') })
    return t('error.rejected')
  }

  const choose = (groupId: string): void => {
    setBusy(true)
    setError(null)
    // Entering a group records the ordinary model the Session leaves behind;
    // leaving a group keeps the one already stored. A pending pick is the coming
    // route; after a completed turn `next` can be empty while `lastUsed` still
    // carries the ordinary model that must come back on leaving.
    const ordinary = [
      pendingProvider !== '' && nextModel !== '' ? { provider: pendingProvider, model: nextModel, effort: (current?.reasoningEffort ?? '').trim() } : undefined,
      lastProvider !== '' && lastModel !== '' ? { provider: lastProvider, model: lastModel, effort: (lastUsed?.reasoningEffort ?? '').trim() } : undefined,
    ].find(candidate => candidate !== undefined && !isTwinRoute(candidate.provider))
    const home: HomeSelection | undefined = ordinary === undefined
      ? undefined
      : (ordinary.effort === '' ? { provider: ordinary.provider, model: ordinary.model } : { provider: ordinary.provider, model: ordinary.model, reasoningEffort: ordinary.effort })
    void switchTo(sessionId, view.provider, groupId, home).then(() => {
      if (!aliveRef.current) return
      setBusy(false)
      refreshHost(provider)
    }, (reason: unknown) => {
      if (!aliveRef.current) return
      setBusy(false)
      setError(describe(reason))
    })
  }

  const toggle = (): void => {
    if (open) {
      setOpen(false)
      return
    }
    setOpen(true)
    // Opening re-prices the list: the over-threshold block depends on the
    // context the Session carries right now, not on the mount-time answer. Use
    // the same projected provider as the mount effect, never the Host's stale
    // request-header echo, so the route key cannot alternate between clicks.
    refreshHost(provider)
  }

  /** Why one row cannot be chosen right now, when it cannot. */
  const blockReason = (group: GroupOption): string | undefined => group.blocked === 'over-threshold'
    ? t('menu.overThreshold')
    : group.blocked === 'unavailable' ? (group.detail ?? t('menu.unavailable'))
      : group.blocked === 'no-window' ? (group.detail ?? t('menu.noWindow')) : undefined

  /** One menu row: the group name, then the facts that explain or block it. */
  const rowLabel = (group: GroupOption): ReactNode => {
    const label = group.label === '' ? (group.id === '' ? t('menu.default') : group.id) : group.label
    const reason = blockReason(group)
    const effective = group.active ? view.effective : undefined
    const headroomLabel = effective === undefined
      ? undefined
      : effective.headroomSource === 'auto'
        ? t('menu.headroomAuto', { headroom: formatWindow(effective.headroomTokens) })
        : effective.headroomSource === 'manual'
          ? t('menu.headroomManual', { headroom: formatWindow(effective.headroomTokens) })
          : t('menu.headroomOfficial', { headroom: formatWindow(effective.headroomTokens) })
    return (
      <span className={css.row} title={reason}>
        <span className={css.rowName}>{label}</span>
        <span className={css.rowMeta}>
          {group.mainModel !== undefined && <span>{group.mainModel}</span>}
          {effective !== undefined
            ? <span>{t('menu.effective', { window: formatWindow(effective.effectiveWindowTokens), native: formatWindow(effective.nativeWindowTokens) })}</span>
            : group.windowTokens !== undefined && <span>{formatWindow(group.windowTokens)}</span>}
          {effective !== undefined && <span>{t('menu.threshold', { threshold: formatWindow(effective.thresholdTokens), percent: String(effective.thresholdPercent) })}</span>}
          {headroomLabel !== undefined && <span>{headroomLabel}</span>}
          {group.active && <span>{t('menu.active')}</span>}
          {reason !== undefined && <span className={css.rowReason}>{reason}</span>}
        </span>
      </span>
    )
  }

  // The default row is the way back to the provider's own group, so it leads
  // the list even when the merged view appended it after a saved group.
  const activeWindowTokens = view.effective?.effectiveWindowTokens ?? active?.windowTokens
  const ordered = [...view.groups].sort((left, right) => Number(right.id === '') - Number(left.id === ''))
  const items: MenuEntry[] = ordered.map(group => {
    // A blocked row is listed but not choosable, and the menu keeps the reason
    // reachable on the row itself. The current row stays selectable and carries
    // the menu's own check, as the official model seat marks its model.
    const reason = blockReason(group)
    return {
      // The default row's id is the empty string, which no stored group may use.
      id: group.id,
      label: rowLabel(group),
      disabled: reason !== undefined || busy,
    }
  })

  return (
    <span className={css.root}>
      <Menu
        open={open}
        items={items}
        selectedId={active?.id}
        onSelect={groupId => {
          // Close first, like every other composer seat: the rows leave while the
          // switch runs, and the menu hands the keyboard back to the trigger. The
          // outcome then lands on the row's error strip, not on a card that is
          // still covering the composer.
          closeMenu()
          // Re-picking the group in use is not a switch: the Session keeps the
          // state it already has.
          if (groupId === active?.id) return
          choose(groupId)
        }}
        onClose={closeMenu}
        // The composer sits at the bottom of the page, so the card opens upward
        // and portals out of the composer's overflow clip — the same placement
        // the permission seat beside it uses.
        side="top"
        align="start"
        portal
        anchor={(
          <button
            type="button"
            className={css.trigger}
            aria-label={t('trigger.aria', { group: activeLabel })}
            title={active?.mainModel === undefined ? t('trigger.title') : t('trigger.titleModel', { group: activeLabel, model: active.mainModel })}
            aria-haspopup="menu"
            aria-expanded={open}
            aria-busy={busy || undefined}
            disabled={busy}
            onClick={toggle}
          >
            <span className={css.triggerLabel}>{activeLabel}</span>
            {activeWindowTokens !== undefined && (
              <span className={css.triggerMeta}>{formatWindow(activeWindowTokens)}</span>
            )}
            {active?.mainModel !== undefined && (
              <span className={css.triggerMeta}>· {active.mainModel}</span>
            )}
            <span className={classNames(css.chevron, open && css.chevronOpen)} aria-hidden>
              <IconChevronDownOutlineRegular size={12} />
            </span>
          </button>
        )}
      />
      {error !== null && (
        <span role="status" title={error} className={css.error}>
          {t('error.action', { message: error })}
        </span>
      )}
    </span>
  )
}
