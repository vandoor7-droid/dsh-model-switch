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
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots';
import { type GroupSwitchView } from '../config-group-view.ts';
import './group-locales.ts';
/** The main model a session leaves behind when it enters a group. */
interface HomeSelection {
    readonly provider: string;
    readonly model: string;
    readonly reasoningEffort?: string;
}
/** What the host and the settings form offer this control. */
export interface GroupSwitcherInjected {
    /** Host answer: groups, their windows, the over-threshold block and route availability. */
    load: (sessionId: string, provider: string, signal?: AbortSignal, model?: string) => Promise<GroupSwitchView | undefined>;
    /**
     * Local answer built from the settings already on the client.
     *
     * Used when the host RPC is unreachable: it still lists the groups and which
     * one this Session runs, so the switch itself keeps working. Windows, the
     * over-threshold block and route availability are host-only facts and stay
     * absent here.
     */
    loadLocal: (sessionId: string, provider: string) => GroupSwitchView | undefined;
    /** Record this Session's group and apply it; a blank id returns to the default. */
    switchTo: (sessionId: string, provider: string, groupId: string, home?: HomeSelection) => Promise<void>;
    /** Formatted window size for a token count. */
    formatWindow: (tokens: number) => string;
    /**
     * Listen to the settings the menu is built from.
     *
     * A group written by the settings card is a settings change, not a Session
     * change, so without this the control only appears on the next remount.
     */
    subscribe?: ((listener: () => void) => () => void) | undefined;
    /**
     * Drop a stored group the Session no longer runs.
     *
     * The official model seat cannot resolve a hidden route, so a Session that
     * left its group through the seat keeps the stored state until the client
     * removes it. Fire-and-forget: the caller has nothing to show on failure.
     */
    releaseStale?: (sessionId: string, provider: string) => void;
}
/** Full component props: runtime share, injected share and the locale seat. */
export type GroupSwitcherProps = PropsRuntime<'conversation.input.right'> & InjectFace<GroupSwitcherInjected> & PropsLocale<'group-switch'>;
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
export declare function mergeHostRefresh(previous: GroupSwitchView | undefined, next: GroupSwitchView | undefined, sameRoute: boolean): GroupSwitchView | undefined;
/**
 * Render the switcher.
 *
 * The view is fetched once on mount and re-fetched whenever the menu opens: the
 * blocking decision depends on the Session's live context size, and a number
 * cached at mount would be stale by the time the user clicks.
 */
export declare function GroupSwitcher({ sessionId, useProjection, load, loadLocal, switchTo, releaseStale, formatWindow, subscribe, t }: GroupSwitcherProps): import("react").JSX.Element | null;
export {};
