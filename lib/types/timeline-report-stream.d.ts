/**
 * Session-aware routing for official Timeline interval reports.
 *
 * Timeline reports start from the conversation's provider/model, but the
 * official caller passes only that pair to `llm.prepareCall`. The report's
 * purpose and owning session first appear on the request handed to the public
 * `llm/stream` waterfall. Routing here therefore sees the whole request,
 * including the session whose configured group must decide the report route.
 *
 * Only `timeline-report` requests with a different pinned pair are touched.
 * The target is prepared through the LLM service so its own controls are
 * validated, then dispatched with the redirect marker so this hook runs at most
 * once. Any preparation failure falls back to the original dispatch.
 *
 * @module
 */
import type { Context } from '@deepseek-ai/cordis';
import { type RouteBearingSettings } from './session-route.js';
import { type ReportLlmFace, type TimelineReportRoute } from './timeline-report.js';
/** Why one report did or did not move; recorded only as metadata. */
export type TimelineReportRoutingOutcome = 'routed' | 'no-route' | 'same-route' | 'settings-unavailable' | 'prepare-failed';
/** One bounded routing observation: routes and identifiers, never prompt content. */
export interface TimelineReportRoutingEntry {
    readonly at: string;
    readonly sessionId: string | null;
    readonly from: TimelineReportRoute;
    readonly to?: TimelineReportRoute;
    readonly outcome: TimelineReportRoutingOutcome;
    /** Bounded preparation error for `prepare-failed`; never a prompt or model reply. */
    readonly detail?: string;
}
/** Process-wide read-only view exposed by the diagnostics endpoint. */
export interface TimelineReportRoutingStatus {
    active: boolean;
    observedReports: number;
    routed: number;
    skipped: number;
    last: TimelineReportRoutingEntry[];
}
/** Upper bound on retained observations. */
export declare const TIMELINE_REPORT_ROUTING_HISTORY_LIMIT = 16;
export declare const timelineReportRoutingStatus: TimelineReportRoutingStatus;
/** Clear observations; intended for isolated tests, never called by the runtime. */
export declare function resetTimelineReportRoutingStatus(): void;
/** Optional observers, used by the Host for one concise log line per decision. */
export interface TimelineReportStreamHooks {
    readonly onRouted?: (entry: TimelineReportRoutingEntry) => void;
    readonly onSkipped?: (entry: TimelineReportRoutingEntry) => void;
}
/** The waterfall callback shape, kept structural so caller `this` is the LLM service. */
export type TimelineReportStreamHandler = (this: ReportLlmFace, options: Record<string, unknown>, next: () => AsyncIterable<unknown>) => AsyncIterable<unknown>;
/**
 * Build the waterfall handler. Ordinary conversation traffic pays only two
 * property checks and a direct pass-through to `next`.
 * @param readSettings - live Model Switch settings, read per report.
 * @param hooks - optional observers for routed/skipped decisions.
 * @returns the `llm/stream` listener.
 */
export declare function createTimelineReportStreamHandler(readSettings: () => RouteBearingSettings | undefined, hooks?: TimelineReportStreamHooks): TimelineReportStreamHandler;
/**
 * Register the report router on the public LLM routing waterfall for every
 * context. Returns a disposer; the Host also ties it to its plugin lifetime.
 * @param ctx - Model Switch's Host context.
 * @param readSettings - live settings getter.
 * @param hooks - optional observers.
 * @returns idempotent disposer.
 */
export declare function installTimelineReportStreamRouting(ctx: Context, readSettings: () => RouteBearingSettings | undefined, hooks?: TimelineReportStreamHooks): () => void;
