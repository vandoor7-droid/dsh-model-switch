/** Whether a main-model pick on the ordinary seat must drop this session's group state. */
import type { ConfigGroup, SessionGroupState } from './config-group.js';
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
export declare function shouldReleaseGroupOnPick(state: SessionGroupState | undefined, group: ConfigGroup | undefined, nextProvider: string): boolean;
