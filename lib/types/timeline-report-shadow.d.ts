/**
 * Redirecting Timeline's interval reports for EVERY session, including the ones
 * this plugin registers no adapter for.
 *
 * Timeline builds each report with `ctx.llm.prepareCall(...)` on the route the
 * session itself uses, so a long conversation pays its main model for every
 * background summary. The group routes this plugin registers (`ms-<groupId>`)
 * already redirect reports (see `src/twin-adapter.ts`), but a session that
 * never entered a group runs on a provider adapter this plugin does not own,
 * and its reports kept following the conversation model — which made the
 * provider-default group and the deployment-wide report pair look saved but
 * inert.
 *
 * The fix is one own property on Timeline's Loader entry context: an `llm`
 * whose `prepareCall` resolves the report route first. Own properties shadow
 * the prototype the Loader rewrites on every config change (`_patchContext`
 * calls `Object.setPrototypeOf`), so the shadow survives reloads without any
 * re-application hook, and removing it restores the untouched service.
 *
 * Only `prepareCall` is redirected. Timeline is the sole consumer of that
 * context's `llm`, and every call it makes there is a report, so no marker is
 * needed to tell reports from conversation traffic. Redirecting at
 * `prepareCall` rather than at the stream keeps two things intact: the
 * service's own control validation against the pinned model's capabilities,
 * and the `plugin:timeline/request` log, which Timeline writes from the
 * prepared config and therefore now records the model that actually ran.
 *
 * @module
 */
import type { Context } from '@deepseek-ai/cordis';
import { type ReportControls, type ReportModelInfo, type ReportPrepared } from './timeline-report.js';
import { type RouteBearingSettings } from './session-route.js';
/** The official package whose Loader entry gets the shadowed `llm`. */
export declare const TIMELINE_PLUGIN_NAME = "@deepseek-ai/dsh-timeline";
/** One request configuration a caller hands to `prepareCall`. */
export interface ReportPrepareConfig {
    readonly provider: string;
    readonly model: string;
    readonly maxTokens?: number;
    readonly reasoningEffort?: string;
}
/** The slice of `ctx.llm` this module wraps. */
export interface TimelineLlmFace {
    prepareCall(config: ReportPrepareConfig, signal?: AbortSignal, configure?: (controls: ReportControls, model: ReportModelInfo) => ReportControls): Promise<ReportPrepared>;
    readonly [key: string]: unknown;
}
/** What one redirect attempt decided; recorded, never thrown. */
export type ReportRouteSkip = 'no-route' | 'same-route' | 'settings-unavailable' | 'prepare-failed';
/** Hooks a caller may pass to observe the shadow's decisions. */
export interface TimelineReportShadowHooks {
    readonly onSkip?: (reason: ReportRouteSkip, provider: string, model: string) => void;
    readonly onRedirect?: (from: string, to: string) => void;
}
/**
 * Wrap one `llm` service so its reports resolve the configured route first.
 *
 * A route that names the route the caller already asked for is not a redirect:
 * it falls through to the untouched service, so nothing is prepared twice.
 * Every failure also falls through — a report is background work, and losing
 * one to save tokens would be the wrong trade.
 * @param real - the service the Loader entry would otherwise reach.
 * @param readSettings - live Model Switch settings; read per report so a save lands on the next one.
 * @param hooks - optional observers for the skip/redirect decisions.
 * @returns A service whose only difference is `prepareCall`.
 */
export declare function createTimelineReportLlm(real: TimelineLlmFace, readSettings: () => RouteBearingSettings | undefined, hooks?: TimelineReportShadowHooks): TimelineLlmFace;
/**
 * Shadow `llm` on the Timeline entry's context for every report it builds.
 *
 * The property is an OWN property of the entry context: `Context.extend`
 * children inherit it, and the Loader's `_patchContext` only rewrites the
 * prototype, so a config reload or a row restart keeps the shadow without a
 * re-application hook. Removal restores whatever was there before, which is
 * normally nothing.
 * @param ctx - this plugin's context, used for the loader lookup and the effect.
 * @param readSettings - live Model Switch settings.
 * @param hooks - optional observers forwarded to each shadow.
 * @returns The number of entries shadowed at install time.
 */
export declare function installTimelineReportShadow(ctx: Context, readSettings: () => RouteBearingSettings | undefined, hooks?: TimelineReportShadowHooks): number;
