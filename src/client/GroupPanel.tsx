/**
 * Sidebar panel backing the Model Switch entry: an overview of every global
 * configuration group plus the window-narrowing switch for provider defaults.
 *
 * The panel is root-scoped, so it deliberately shows only deployment-wide state.
 * Per-session state — which group this conversation runs and whether a switch
 * would exceed its window — belongs to the composer switcher, which is the only
 * place with a Session identity.
 */

import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import './group-locales.ts'

/** One group row the panel renders. */
export interface GroupPanelRow {
  readonly groupId: string
  readonly label: string
  /** `provider · model` of the group's main model; blank when it pins none. */
  readonly main: string
  /** How many capability routes the group pins. */
  readonly routes: number
}

/** What the panel reads and toggles. */
export interface GroupPanelInjected {
  /** Every configured global group, in stored order. */
  rows: () => readonly GroupPanelRow[]
  /** Whether the effective window is narrowed to the provider default's compaction model. */
  syncEnabled: () => boolean
  /** Flip the narrowing switch. */
  toggleSync: () => Promise<void>
}

/** Icon shown in the sidebar panel row. */
export function GroupPanelIcon({ size }: PropsRuntime<'sidebar.panellist'>) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden focusable="false">
      <circle cx="4" cy="4" r="2" fill="currentColor" />
      <circle cx="12" cy="4" r="2" fill="currentColor" />
      <circle cx="4" cy="12" r="2" fill="currentColor" />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
      <path d="M6 4h4M4 6v4M12 6v4M6 12h4" stroke="currentColor" strokeWidth="1" fill="none" opacity="0.55" />
    </svg>
  )
}

export type GroupPanelProps = PropsRuntime<'main'> & InjectFace<GroupPanelInjected> & PropsLocale<'group-switch'>

/** The panel body: every global group, then the narrowing switch. */
export function GroupPanel({ rows, syncEnabled, toggleSync, t }: GroupPanelProps) {
  const list = rows()
  const on = syncEnabled()
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 16, font: 'inherit' }}>
      <h2 style={{ margin: 0, fontSize: '1.05em' }}>{t('menu.title')}</h2>
      {list.length === 0
        ? <p style={{ margin: 0, opacity: 0.7 }}>{t('menu.empty')}</p>
        : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {list.map(row => (
              <div
                key={row.groupId}
                style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '4px 0' }}
              >
                <span>{row.label === '' ? row.groupId : row.label}</span>
                <span style={{ opacity: 0.75, textAlign: 'right' }}>
                  {row.main === '' ? '—' : row.main}
                  {row.routes === 0 ? '' : ' · ' + row.routes}
                </span>
              </div>
            ))}
          </div>
        )}
      <button
        type="button"
        onClick={() => { void toggleSync() }}
        style={{
          alignSelf: 'flex-start', padding: '4px 10px', borderRadius: 6, cursor: 'pointer',
          background: on ? 'rgba(64,160,96,0.2)' : 'transparent',
          border: '1px solid rgba(127,127,127,0.4)', color: 'inherit', font: 'inherit',
        }}
      >
        {on ? '✓ ' : ''}{t('menu.windowHint')}
      </button>
    </div>
  )
}
