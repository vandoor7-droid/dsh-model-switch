/**
 * Composer group switcher: the current configuration group of this Session, and
 * a one-click switch to the provider's other groups.
 *
 * Registered at `conversation.input.left`, the compact controls immediately
 * left of the model seat. The control stays invisible unless the provider has
 * more than one group, so a deployment that never created a second group sees
 * no new chrome at all.
 *
 * A switch is session-local: the write lands on this Session's pin only, so
 * another Session on the same provider keeps its own group and the provider's
 * default group still serves every new Session.
 */

import { useEffect, useRef, useState } from 'react'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { IconChevronDownOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives'
// Type-only: pulls the ui-conversation SlotMap merge for the composer seats.
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { GroupSwitchView } from '../group-switch.ts'
import './group-locales.ts'

/** What the host and the settings form offer this control. */
export interface GroupSwitcherInjected {
  /** Host answer: groups, their windows and the over-threshold block. */
  load: (sessionId: string, provider: string, signal?: AbortSignal) => Promise<GroupSwitchView | undefined>
  /**
   * Local answer built from the settings already on the client.
   *
   * Used when the host RPC is unreachable: it still lists the groups and which
   * one this Session runs, so the switch itself keeps working. Windows and the
   * over-threshold block are host-only facts and stay absent here.
   */
  loadLocal: (sessionId: string, provider: string) => GroupSwitchView | undefined
  /** Write this Session's pin; a blank id returns to the provider default. */
  switchTo: (sessionId: string, provider: string, groupId: string) => Promise<void>
  /** Formatted window size for a token count. */
  formatWindow: (tokens: number) => string
}

/** Full component props: runtime share, injected share and the locale seat. */
export type GroupSwitcherProps =
  PropsRuntime<'conversation.input.left'> & InjectFace<GroupSwitcherInjected> & PropsLocale<'group-switch'>

/**
 * Render the switcher.
 *
 * The view is fetched once on mount and re-fetched whenever the menu opens: the
 * blocking decision depends on the Session's live context size, and a number
 * cached at mount would be stale by the time the user clicks.
 */
export function GroupSwitcher({ sessionId, useProjection, load, loadLocal, switchTo, formatWindow, t }: GroupSwitcherProps) {
  const [view, setView] = useState<GroupSwitchView | undefined>(undefined)
  // The Session's provider comes from the same projection the host reads, so the
  // switcher works even when the plugin RPC is unreachable.
  const selection = useProjection('modelSelection') as { pending?: { provider?: string }, lastUsed?: { provider?: string } } | undefined
  const provider = (selection?.pending?.provider ?? selection?.lastUsed?.provider ?? '').trim()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const aliveRef = useRef(true)

  useEffect(() => {
    aliveRef.current = true
    const controller = new AbortController()
    const local = loadLocal(sessionId, provider)
    if (local !== undefined) setView(local)
    void load(sessionId, provider, controller.signal).then(next => {
      if (aliveRef.current && next !== undefined) setView(next)
    }, () => undefined)
    return () => {
      aliveRef.current = false
      controller.abort()
    }
  }, [load, loadLocal, sessionId, provider])

  // A provider with a single group needs no control at all.
  if (view === undefined || view.groups.length < 2) return null
  const active = view.groups.find(group => group.active)
  const activeLabel = active?.label === undefined || active.label === '' ? (active?.id ?? '') : active.label
  const shown = activeLabel === '' ? t('menu.title') : activeLabel

  const choose = (groupId: string): void => {
    setBusy(true)
    setError(null)
    void switchTo(sessionId, view.provider, groupId).then(() => {
      if (!aliveRef.current) return
      setBusy(false)
      setOpen(false)
      void load(sessionId, view.provider).then(next => { if (aliveRef.current && next !== undefined) setView(next) }, () => undefined)
    }, (reason: unknown) => {
      if (!aliveRef.current) return
      setBusy(false)
      setError(reason instanceof Error ? reason.message : String(reason))
    })
  }

  const refresh = (): void => {
    setOpen(current => {
      const next = !current
      if (next) void load(sessionId, view.provider).then(updated => { if (aliveRef.current && updated !== undefined) setView(updated) }, () => undefined)
      return next
    })
  }

  return (
    <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
      <button
        type="button"
        aria-label={t('trigger.aria', { group: shown })}
        title={t('trigger.title')}
        aria-expanded={open}
        disabled={busy}
        onClick={refresh}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer',
          background: 'transparent', border: '1px solid rgba(127,127,127,0.35)', borderRadius: 6,
          color: 'inherit', font: 'inherit', lineHeight: 1.4, padding: '2px 6px',
        }}
      >
        <span>{shown}</span>
        {active?.windowTokens !== undefined && (
          <span style={{ opacity: 0.7, fontSize: '0.85em' }}>
            {formatWindow(active.windowTokens)}
          </span>
        )}
        <IconChevronDownOutlineRegular size={12} />
      </button>
      {open && (
        <div
          role="menu"
          style={{
            position: 'absolute', bottom: '100%', left: 0, zIndex: 30, marginBottom: 6,
            minWidth: 200, padding: 4, display: 'flex', flexDirection: 'column', gap: 2,
            background: 'Canvas', color: 'CanvasText', border: '1px solid rgba(127,127,127,0.4)',
            borderRadius: 8, boxShadow: '0 6px 20px rgba(0,0,0,0.25)',
          }}
        >
          {view.groups.map(group => {
            const label = group.label === '' ? (group.id === '' ? t('menu.title') : group.id) : group.label
            const blocked = group.blocked === 'over-threshold'
            const reason = group.blocked === 'over-threshold'
              ? t('menu.overThreshold')
              : group.blocked === 'no-window' ? t('menu.noWindow') : undefined
            return (
              <button
                key={group.id === '' ? '__default__' : group.id}
                type="button"
                role="menuitem"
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
          {t('error.action', { message: t('error.rejected') })}
        </span>
      )}
    </span>
  )
}
