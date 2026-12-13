/**
 * Composer group switcher: the current configuration group of this Session, and
 * a one-click switch to any global group.
 *
 * Registered at `conversation.input.right`, the row immediately left of the
 * model seat. The control stays invisible unless at least one
 * global group is configured, so a deployment that never created one sees no
 * new chrome at all.
 *
 * A switch is session-local: the write lands on this Session's state only, so
 * another Session keeps its own group and every new Session still starts on the
 * provider default.
 */

import { useEffect, useRef, useState } from 'react'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { IconChevronDownOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
// Type-only: pulls the ui-conversation SlotMap merge for the composer seats.
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import { mergeSwitchViews, type GroupSwitchView } from '../config-group-view.ts'
import { isTwinRoute } from '../twin-route.ts'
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
  load: (sessionId: string, provider: string, signal?: AbortSignal) => Promise<GroupSwitchView | undefined>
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
  const provider = (current?.provider ?? '').trim()
  const nextModel = (current?.model ?? '').trim()
  const lastUsed = projected?.lastUsed ?? undefined
  const lastProvider = (lastUsed?.provider ?? '').trim()
  const lastModel = (lastUsed?.model ?? '').trim()
  // A selection the next step uses that the latest request did not: the user just picked a model.
  const freshPick = provider !== '' && nextModel !== '' && (lastProvider !== provider || lastModel !== nextModel)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const aliveRef = useRef(true)

  useEffect(() => {
    if (subscribe === undefined) return
    return subscribe(() => { setSettingsRevision(revision => revision + 1) })
  }, [subscribe])

  useEffect(() => {
    aliveRef.current = true
    const controller = new AbortController()
    // Assigned even when undefined: a group deleted in the card must stop being
    // listed by a local view built before the write.
    setLocalView(loadLocal(sessionId, provider))
    void load(sessionId, provider, controller.signal).then(next => {
      if (aliveRef.current) setHostView(next)
    }, () => undefined)
    return () => {
      aliveRef.current = false
      controller.abort()
    }
    // The latest request settles the Host's own view of the session's route, so
    // its selection re-prices the menu too: the pick alone can outrun it.
  }, [load, loadLocal, sessionId, provider, lastProvider, lastModel, settingsRevision])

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
    releaseStale(sessionId, provider)
  }, [releaseStale, sessionId, freshPick, provider])

  // The default alone is not a menu.
  if (view === undefined || view.groups.length < 2) return null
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
    // Entering a group records the model the Session leaves behind; leaving a
    // group keeps the one already stored.
    const model = (current?.model ?? '').trim()
    const effort = (current?.reasoningEffort ?? '').trim()
    const home: HomeSelection | undefined = provider !== '' && model !== '' && !isTwinRoute(provider)
      ? (effort === '' ? { provider, model } : { provider, model, reasoningEffort: effort })
      : undefined
    void switchTo(sessionId, view.provider, groupId, home).then(() => {
      if (!aliveRef.current) return
      setBusy(false)
      setOpen(false)
      void load(sessionId, view.provider).then(next => { if (aliveRef.current) setHostView(next) }, () => undefined)
    }, (reason: unknown) => {
      if (!aliveRef.current) return
      setBusy(false)
      setError(describe(reason))
    })
  }

  const refresh = (): void => {
    setOpen(currentOpen => {
      const next = !currentOpen
      if (next) void load(sessionId, view.provider).then(updated => { if (aliveRef.current) setHostView(updated) }, () => undefined)
      return next
    })
  }

  return (
    <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
      <button
        type="button"
        aria-label={t('trigger.aria', { group: activeLabel })}
        title={active?.mainModel === undefined ? t('trigger.title') : t('trigger.titleModel', { group: activeLabel, model: active.mainModel })}
        aria-expanded={open}
        disabled={busy}
        onClick={refresh}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer',
          background: 'transparent', border: '1px solid rgba(127,127,127,0.35)', borderRadius: 6,
          color: 'inherit', font: 'inherit', lineHeight: 1.4, padding: '2px 6px',
        }}
      >
        <span>{activeLabel}</span>
        {active?.windowTokens !== undefined && (
          <span style={{ opacity: 0.7, fontSize: '0.85em' }}>
            {formatWindow(active.windowTokens)}
          </span>
        )}
        {active?.mainModel !== undefined && (
          <span style={{ opacity: 0.7, fontSize: '0.85em' }}>
            · {active.mainModel}
          </span>
        )}
        <IconChevronDownOutlineRegular size={12} />
      </button>
      {open && (
        <div
          role="menu"
          style={{
            position: 'absolute', bottom: '100%', left: 0, zIndex: 30, marginBottom: 6,
            minWidth: 220, padding: 4, display: 'flex', flexDirection: 'column', gap: 2,
            background: 'Canvas', color: 'CanvasText', border: '1px solid rgba(127,127,127,0.4)',
            borderRadius: 8, boxShadow: '0 6px 20px rgba(0,0,0,0.25)',
          }}
        >
          {view.groups.map(group => {
            const label = group.label === '' ? (group.id === '' ? t('menu.default') : group.id) : group.label
            const blocked = group.blocked === 'over-threshold' || group.blocked === 'unavailable'
            const reason = group.blocked === 'over-threshold'
              ? t('menu.overThreshold')
              : group.blocked === 'unavailable' ? (group.detail ?? t('menu.unavailable')) : undefined
            return (
              <button
                key={group.id === '' ? '__default__' : group.id}
                type="button"
                role="menuitem"
                title={reason}
                disabled={group.active || blocked || busy}
                onClick={() => choose(group.id)}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
                  padding: '5px 8px', borderRadius: 6, textAlign: 'left',
                  background: group.active ? 'rgba(127,127,127,0.18)' : 'transparent',
                  border: 'none', color: 'inherit', font: 'inherit',
                  cursor: group.active || blocked ? 'default' : 'pointer',
                  opacity: blocked ? 0.6 : 1,
                }}
              >
                <span>{label}</span>
                <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', fontSize: '0.85em', opacity: 0.75 }}>
                  {group.mainModel !== undefined && <span>{group.mainModel}</span>}
                  {group.windowTokens !== undefined && <span>{formatWindow(group.windowTokens)}</span>}
                  {group.active && <span>{t('menu.active')}</span>}
                  {reason !== undefined && <span>{reason}</span>}
                </span>
              </button>
            )
          })}
        </div>
      )}
      {error !== null && (
        <span role="status" title={error} style={{ marginLeft: 6, color: 'crimson', fontSize: '0.85em' }}>
          {t('error.action', { message: error })}
        </span>
      )}
    </span>
  )
}
