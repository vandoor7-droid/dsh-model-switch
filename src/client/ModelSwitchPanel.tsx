/**
 * The sidebar panel: the whole Model Switch page, beside the conversation.
 *
 * It is the SAME component the Settings section renders, fed by the same face, so a
 * control can never exist in one projection and not the other. This wrapper supplies
 * only what the Settings dialog normally owns: a scrolling column and the heading the
 * page itself already carries.
 *
 * The panel is root-scoped (it has no Session), exactly like the Settings page, so
 * everything it edits is deployment-wide; per-session state — which group this
 * conversation runs, and whether a switch would exceed its window — belongs to the
 * composer switcher, which is the only place with a Session identity.
 */

import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import { ModelSwitchSettings, type ModelSwitchSettingsProps } from './ModelSwitchSettings.tsx'
import css from './ModelSwitchSettings.module.css'

/** Icon shown in the sidebar panel row; the same glyph the Settings nav entry wears. */
export function ModelSwitchPanelIcon({ size }: PropsRuntime<'sidebar.panellist'>) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden focusable="false">
      <path d="M3 5.5h7.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M10.2 5.5 8.4 3.7M10.2 5.5 8.4 7.3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13 10.5H5.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M5.8 10.5 7.6 8.7M5.8 10.5 7.6 12.3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** The panel body. */
export function ModelSwitchPanel(props: ModelSwitchSettingsProps) {
  return <div className={css.panel}><ModelSwitchSettings {...props} /></div>
}