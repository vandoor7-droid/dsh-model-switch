/**
 * Authoritative per-session effective window and compaction trigger readout.
 *
 * Host-only: the arithmetic is the shared `planEffectiveContext`; this module
 * only gathers the live inputs (native adapter capacity, the group compaction
 * model, the forwarded policy and the plugin's headroom mode).
 */
import type { Context } from '@deepseek-ai/cordis';
import type { ModelSwitchSettings } from './host-settings.js';
import { type EffectiveContextPlan } from './context-window-sync.js';
/**
 * Price the effective window and trigger for one session's current route.
 * @param ctx - Host context.
 * @param settings - live Model Switch settings.
 * @param request - connection payload carrying at least `sessionId` (provider optional).
 * @returns the effective plan, or undefined when the route cannot be priced.
 */
export declare function effectiveContextForSession(ctx: Context, settings: ModelSwitchSettings | undefined, request: unknown): Promise<EffectiveContextPlan | undefined>;
