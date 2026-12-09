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
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots';
import type { GroupSwitchView } from '../group-switch.ts';
import './group-locales.ts';
/** What the host and the settings form offer this control. */
export interface GroupSwitcherInjected {
    /** Host answer: groups, their windows and the over-threshold block. */
    load: (sessionId: string, provider: string, signal?: AbortSignal) => Promise<GroupSwitchView | undefined>;
    /**
     * Local answer built from the settings already on the client.
     *
     * Used when the host RPC is unreachable: it still lists the groups and which
     * one this Session runs, so the switch itself keeps working. Windows and the
     * over-threshold block are host-only facts and stay absent here.
     */
    loadLocal: (sessionId: string, provider: string) => GroupSwitchView | undefined;
    /** Write this Session's pin; a blank id returns to the provider default. */
    switchTo: (sessionId: string, provider: string, groupId: string) => Promise<void>;
    /** Formatted window size for a token count. */
    formatWindow: (tokens: number) => string;
}
/** Full component props: runtime share, injected share and the locale seat. */
export type GroupSwitcherProps = PropsRuntime<'conversation.input.left'> & InjectFace<GroupSwitcherInjected> & PropsLocale<'group-switch'>;
/**
 * Render the switcher.
 *
 * The view is fetched once on mount and re-fetched whenever the menu opens: the
 * blocking decision depends on the Session's live context size, and a number
 * cached at mount would be stale by the time the user clicks.
 */
export declare function GroupSwitcher({ sessionId, useProjection, load, loadLocal, switchTo, formatWindow, t }: GroupSwitcherProps): import("react").JSX.Element | null;
