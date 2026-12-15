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
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots';
import { type ModelSwitchSettingsProps } from './ModelSwitchSettings.tsx';
/** Icon shown in the sidebar panel row; the same glyph the Settings nav entry wears. */
export declare function ModelSwitchPanelIcon({ size }: PropsRuntime<'sidebar.panellist'>): import("react").JSX.Element;
/** The panel body. */
export declare function ModelSwitchPanel(props: ModelSwitchSettingsProps): import("react").JSX.Element;
