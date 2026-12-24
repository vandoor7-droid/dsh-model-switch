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

import type { Context } from '@deepseek-ai/cordis'
import type { GenerateOptions, LlmRuntime, StreamChunk } from '@deepseek-ai/dsh-llm'
import { timelineReportRouteOf, type RouteBearingSettings } from './session-route.js'
import { delegationOf, migratePinFor, migrateTimelineBudget } from './auxiliary-model-compat.js'
import {
  redirectTimelineReport,
  TIMELINE_REPORT_PURPOSE,
  TIMELINE_REPORT_REDIRECT_MARKER,
  type ReportLlmFace,
  type TimelineReportRoute,
} from './timeline-report.js'

/** Why one report did or did not move; recorded only as metadata. */
export type TimelineReportRoutingOutcome =
  | 'routed'
  | 'no-route'
  | 'same-route'
  | 'settings-unavailable'
  | 'prepare-failed'

/** One bounded routing observation: routes and identifiers, never prompt content. */
export interface TimelineReportRoutingEntry {
  readonly at: string
  readonly sessionId: string | null
  readonly from: TimelineReportRoute
  readonly to?: TimelineReportRoute
  readonly outcome: TimelineReportRoutingOutcome
  /** Bounded preparation error for `prepare-failed`; never a prompt or model reply. */
  readonly detail?: string
}

/** Process-wide read-only view exposed by the diagnostics endpoint. */
export interface TimelineReportRoutingStatus {
  active: boolean
  observedReports: number
  routed: number
  skipped: number
  last: TimelineReportRoutingEntry[]
}

/** Upper bound on retained observations. */
export const TIMELINE_REPORT_ROUTING_HISTORY_LIMIT = 16

export const timelineReportRoutingStatus: TimelineReportRoutingStatus = {
  active: false,
  observedReports: 0,
  routed: 0,
  skipped: 0,
  last: [],
}

let installedHooks = 0

/** Clear observations; intended for isolated tests, never called by the runtime. */
export function resetTimelineReportRoutingStatus(): void {
  timelineReportRoutingStatus.active = installedHooks > 0
  timelineReportRoutingStatus.observedReports = 0
  timelineReportRoutingStatus.routed = 0
  timelineReportRoutingStatus.skipped = 0
  timelineReportRoutingStatus.last = []
}

/** Optional observers, used by the Host for one concise log line per decision. */
export interface TimelineReportStreamHooks {
  readonly onRouted?: (entry: TimelineReportRoutingEntry) => void
  readonly onSkipped?: (entry: TimelineReportRoutingEntry) => void
}

/** The waterfall callback shape, kept structural so caller `this` is the LLM service. */
export type TimelineReportStreamHandler = (
  this: ReportLlmFace,
  options: Record<string, unknown>,
  next: () => AsyncIterable<unknown>,
) => AsyncIterable<unknown>

function observe(
  outcome: TimelineReportRoutingOutcome,
  from: TimelineReportRoute,
  sessionId: string | undefined,
  hooks: TimelineReportStreamHooks,
  to?: TimelineReportRoute,
  detail?: string,
): void {
  timelineReportRoutingStatus.observedReports += 1
  if (outcome === 'routed') timelineReportRoutingStatus.routed += 1
  else timelineReportRoutingStatus.skipped += 1
  const entry: TimelineReportRoutingEntry = {
    at: new Date().toISOString(),
    sessionId: sessionId ?? null,
    from,
    ...(to === undefined ? {} : { to }),
    outcome,
    ...(detail === undefined ? {} : { detail: detail.slice(0, 240) }),
  }
  timelineReportRoutingStatus.last.push(entry)
  if (timelineReportRoutingStatus.last.length > TIMELINE_REPORT_ROUTING_HISTORY_LIMIT) {
    timelineReportRoutingStatus.last.splice(0, timelineReportRoutingStatus.last.length - TIMELINE_REPORT_ROUTING_HISTORY_LIMIT)
  }
  try {
    if (outcome === 'routed') hooks.onRouted?.(entry)
    else hooks.onSkipped?.(entry)
  } catch {
    // Diagnostics never break a report.
  }
}

/**
 * Build the waterfall handler. Ordinary conversation traffic pays only two
 * property checks and a direct pass-through to `next`.
 * @param readSettings - live Model Switch settings, read per report.
 * @param hooks - optional observers for routed/skipped decisions.
 * @returns the `llm/stream` listener.
 */
export function createTimelineReportStreamHandler(
  readSettings: () => RouteBearingSettings | undefined,
  hooks: TimelineReportStreamHooks = {},
): TimelineReportStreamHandler {
  return async function* routeTimelineReport(this: ReportLlmFace, options, next) {
    if (options.purpose !== TIMELINE_REPORT_PURPOSE || options[TIMELINE_REPORT_REDIRECT_MARKER] === true) {
      yield* next()
      return
    }
    const provider = typeof options.provider === 'string' ? options.provider : ''
    const model = typeof options.model === 'string' ? options.model : ''
    const sessionId = typeof options.sessionId === 'string' && options.sessionId !== '' ? options.sessionId : undefined
    const from: TimelineReportRoute = { provider, model }
    let settings: RouteBearingSettings | undefined
    try {
      settings = readSettings()
    } catch {
      settings = undefined
    }
    if (settings === undefined) {
      observe('settings-unavailable', from, sessionId, hooks)
      yield* next()
      return
    }
    const route = timelineReportRouteOf(settings, provider, sessionId)
    if (route === undefined) {
      observe('no-route', from, sessionId, hooks)
      yield* next()
      return
    }
    if (route.provider === provider && route.model === model) {
      observe('same-route', from, sessionId, hooks, route)
      yield* next()
      return
    }
    yield* redirectTimelineReport({
      options,
      route,
      fallback: next,
      llm: this,
      onRedirect: to => { observe('routed', from, sessionId, hooks, to) },
      onSkip: (_reason, detail) => { observe('prepare-failed', from, sessionId, hooks, route, detail) },
    })
  }
}

/**
 * Register the report router on the public LLM routing waterfall for every
 * context. Returns a disposer; the Host also ties it to its plugin lifetime.
 * @param ctx - Model Switch's Host context.
 * @param readSettings - live settings getter.
 * @param hooks - optional observers.
 * @returns idempotent disposer.
 */
export function installTimelineReportStreamRouting(
  ctx: Context,
  readSettings: () => RouteBearingSettings | undefined,
  hooks: TimelineReportStreamHooks = {},
): () => void {
  // Once the official auxiliary-model plane owns timeline reports, rewriting
  // the stream here would compute a second route on top of the official one and
  // the two could disagree. Withdraw instead of racing it.
  if (delegationOf(ctx, 'auto').state === 'official') {
    // Hand the pinned report route over once so the official row keeps sending
    // reports where the operator already pointed them.
    const current = readSettings()
    const budget = (current as { timelineReportMaxTokens?: unknown } | undefined)?.timelineReportMaxTokens
    if (typeof budget === 'number') migrateTimelineBudget(ctx, budget)
    migratePinFor(ctx, {
      timelineReportProvider: current?.timelineReportProvider,
      timelineReportModel: current?.timelineReportModel,
      timelineReportReasoningEffort: current?.timelineReportReasoningEffort,
    })
    ctx.logger.info('model-switch: the official auxiliary-model plane owns timeline reports; stream rewriting stays off')
    timelineReportRoutingStatus.active = false
    return () => {}
  }
  const handler = createTimelineReportStreamHandler(readSettings, hooks)
  const listener = handler as unknown as (
    this: LlmRuntime,
    options: GenerateOptions,
    next: () => AsyncIterable<StreamChunk>,
  ) => AsyncIterable<StreamChunk>
  const off = ctx.on('llm/stream', listener, { global: true, prepend: true })
  installedHooks += 1
  timelineReportRoutingStatus.active = true
  let disposed = false
  const dispose = (): void => {
    if (disposed) return
    disposed = true
    try { off() } catch { /* a disposed context already removed its listeners */ }
    installedHooks = Math.max(0, installedHooks - 1)
    timelineReportRoutingStatus.active = installedHooks > 0
  }
  ctx.effect(() => dispose, 'model-switch: timeline report stream routing')
  return dispose
}
