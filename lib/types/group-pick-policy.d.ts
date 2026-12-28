/** Group selection policy: manual per-session group first, then the live default global group. */
import { type ConfigGroup, type SessionGroupState } from './config-group.js';
/**
 * Whether a routes-only group still belongs to the supplier this session runs.
 *
 * The stored home provider is the ordinary provider the session ran before it
 * entered the group. A blank home (a cold session that never ran) keeps the
 * group; otherwise only that same supplier keeps it selected. Switching the
 * main model to another supplier leaves the group immediately, before the
 * release write has landed.
 * @param state - the session's stored group state, when it has one.
 * @param provider - the provider the session is running or about to run.
 * @returns whether the routes-only group still applies.
 */
export declare function routesOnlyGroupApplies(state: SessionGroupState | undefined, provider: string | undefined): boolean;
export declare function shouldReleaseGroupOnPick(state: SessionGroupState | undefined, _group: ConfigGroup | undefined, nextProvider: string): boolean;
export interface GroupSelectionSettings {
    readonly configGroups?: readonly ConfigGroup[] | undefined;
    readonly configGroupsEnabled?: boolean | undefined;
    readonly defaultConfigGroupId?: string | undefined;
    readonly sessionGroupState?: Readonly<Record<string, SessionGroupState>> | undefined;
}
/** Automatic selection is resolved on every read and is never persisted per session. */
export declare function defaultConfigGroup(settings: GroupSelectionSettings | undefined): ConfigGroup | undefined;
export declare function manualConfigGroup(settings: GroupSelectionSettings | undefined, provider: string | undefined, sessionId: string | undefined): ConfigGroup | undefined;
export declare function effectiveConfigGroup(settings: GroupSelectionSettings | undefined, provider?: string, sessionId?: string): ConfigGroup | undefined;
