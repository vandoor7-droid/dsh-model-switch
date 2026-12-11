/**
 * Sidebar panel backing the Model Switch entry: an overview of every global
 * configuration group plus the window-narrowing switch for provider defaults.
 *
 * The panel is root-scoped, so it deliberately shows only deployment-wide state.
 * Per-session state — which group this conversation runs and whether a switch
 * would exceed its window — belongs to the composer switcher, which is the only
 * place with a Session identity.
 */
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots';
import './group-locales.ts';
/** One group row the panel renders. */
export interface GroupPanelRow {
    readonly groupId: string;
    readonly label: string;
    /** `provider · model` of the group's main model; blank when it pins none. */
    readonly main: string;
    /** How many capability routes the group pins. */
    readonly routes: number;
}
/** What the panel reads and toggles. */
export interface GroupPanelInjected {
    /** Every configured global group, in stored order. */
    rows: () => readonly GroupPanelRow[];
    /** Whether the effective window is narrowed to the provider default's compaction model. */
    syncEnabled: () => boolean;
    /** Flip the narrowing switch. */
    toggleSync: () => Promise<void>;
}
/** Icon shown in the sidebar panel row. */
export declare function GroupPanelIcon({ size }: PropsRuntime<'sidebar.panellist'>): import("react").JSX.Element;
export type GroupPanelProps = PropsRuntime<'main'> & InjectFace<GroupPanelInjected> & PropsLocale<'group-switch'>;
/** The panel body: every global group, then the narrowing switch. */
export declare function GroupPanel({ rows, syncEnabled, toggleSync, t }: GroupPanelProps): import("react").JSX.Element;
