/**
 * Host side of the group switcher.
 *
 * The browser cannot price a switch on its own: the catalog it sees carries no
 * real capacity, and the session's measured context lives on the Host. So this
 * module answers the switcher's question (`groups`) with the same inputs the
 * official compaction engine prices from — `session.requestHeader().config` for
 * the session's route, `ctx.tokenMeter.measure()` for its usage, and the
 * compaction row's stored config for the pressure policy (headroom, threshold
 * ratio, retention, incl. a `modelPolicies` override for that exact route) — and
 * leaves the *write* to the client's revision-fenced settings form, exactly as
 * the provider-group card already does.
 *
 * Every read is optional and never throws: a deployment without the meter or the
 * llm service still lists its groups, just without window numbers, and a group
 * whose capacity is unknown — or whose narrowing the engine would reject — stays
 * selectable without advertising a window rather than silently blocked.
 * @module
 */
import type { Context } from '@deepseek-ai/cordis';
import { type GroupSwitchView } from './group-switch.js';
import type { ModelSwitchSettings } from './host-settings.js';
/**
 * Answer the switcher for one session.
 *
 * @param ctx - the row's context.
 * @param settings - live Model Switch settings, when reachable.
 * @param request - the untrusted payload from the client: `{ sessionId, provider }`.
 * @returns the view; empty when the payload names no provider.
 */
export declare function answerGroupView(ctx: Context, settings: ModelSwitchSettings | undefined, request: unknown): Promise<GroupSwitchView>;
