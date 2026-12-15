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
 * whose `prepareCall` resolves the report route first. It is installed ONLY
 * while the entry context already resolves a live service: the rc.2 lab plane
 * proved that occupying the slot of a context that resolves through Cordis'
 * proxy (`loader/entry-init` fires from the Entry constructor, long before any
 * service exists) makes the Timeline's OWN `ctx.llm` read undefined and breaks
 * every model report (`Cannot read properties of undefined (reading
 * 'prepareCall')`). Unresolved contexts are therefore left untouched — official
 * behaviour, never a crash — with bounded retries covering services that
 * resolve shortly after boot. Where the context never resolves through a plain
 * property, the redirect needs an upstream seam (see `docs/seam-gap.md`).
 *
 * Only `prepareCall` is redirected, and only its `(provider, model)` pair. The
 * caller's own control configurator is passed straight through, because that
 * callback is where Timeline resolves the report's controls — its row's
 * `reportReasoningEffort`, and `min(model.defaultMaxTokens, reportMaxTokens)` for
 * the output budget. Providing a configurator of our own would answer "which
 * model" AND "with what budget", and the row's own settings would silently stop
 * applying to a redirected report. Timeline is the sole consumer of that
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
    /** Fires on every successful attach, including the retries after boot. */
    readonly onAttach?: (count: number) => void;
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
