/**
 * Redirecting the official Timeline plugin's interval reports onto a pinned route.
 *
 * Timeline builds each report on the route the session itself uses, so a long
 * conversation pays its main model for every background summary. The obvious place
 * to rewrite that is `llm.prepareCall`, but the report caller passes only
 * provider and model there; `purpose` and `sessionId` first appear on the request
 * handed to the prepared handle's `stream`. Rewriting the service at that layer
 * would mean displacing the whole official Timeline row, which also drops its
 * client bundle (the Loader skips disabled entries), so the sidebar panel would
 * disappear. This module therefore redirects one level lower, inside the group
 * route adapter this plugin already owns: by the time that adapter dispatches, the
 * full request is in hand and `purpose` decides.
 *
 * Consequence worth stating plainly: only a session running on a group route can
 * be redirected. A session on an ordinary provider has no adapter here to ask.
 *
 * @module
 */

/** The request marker Timeline sets on every report call. */
export const TIMELINE_REPORT_PURPOSE = 'timeline-report'

/** The route one report should run on. */
export interface TimelineReportRoute {
  readonly provider: string
  readonly model: string
  readonly reasoningEffort?: string | undefined
}

/** The adapter face a redirected report needs. */
export interface ReportAdapterFace {
  resolveModel?(provider: string, model: string, signal?: AbortSignal): Promise<ReportModelInfo>
  prepareCall?(provider: string, model: string, signal?: AbortSignal): Promise<ReportPrepared>
  stream(options: Record<string, unknown>): AsyncIterable<unknown>
}

/** Model metadata a redirected report may need to respect. */
export interface ReportModelInfo {
  readonly defaultMaxTokens?: number | undefined
  readonly reasoning?: { readonly efforts?: readonly { readonly id: string }[] } | undefined
}

/** One prepared report call on the pinned adapter. */
export interface ReportPrepared {
  readonly model: ReportModelInfo
  stream(options: Record<string, unknown>): AsyncIterable<unknown>
}

/** Why a report was not redirected; recorded, never thrown. */
export type ReportSkip =
  | 'not-a-report'
  | 'unpinned'
  | 'already-pinned'
  | 'adapter-missing'
  | 'adapter-failed'

export interface ReportRedirectInput {
  /** The request the group adapter received. */
  readonly options: Record<string, unknown>
  /** The pinned report route, when one is configured. */
  readonly route?: TimelineReportRoute | undefined
  /** Dispatch on the route this adapter was asked for. */
  readonly fallback: () => AsyncIterable<unknown>
  /** Look up the adapter owning the pinned provider. */
  readonly adapterFor: (provider: string) => ReportAdapterFace | undefined
  /** Report why the redirect did not happen. */
  readonly onSkip?: (reason: ReportSkip) => void
}

/**
 * Dispatch one report request on the pinned route, or fall back.
 *
 * Every failure mode returns the ordinary dispatch: a report is background work,
 * and failing it would cost the user a Timeline entry to save a few tokens. The
 * controls the caller resolved against the *source* model are re-checked against
 * the pinned one, because an effort or output cap the new model does not offer
 * would fail the request outright.
 * @param input - the request, the pin, and how to reach the pinned adapter.
 * @returns the stream to hand back to the caller.
 */
export async function* redirectTimelineReport(input: ReportRedirectInput): AsyncIterable<unknown> {
  const { options, route, fallback, adapterFor, onSkip } = input
  if (options['purpose'] !== TIMELINE_REPORT_PURPOSE) {
    onSkip?.('not-a-report')
    yield* fallback()
    return
  }
  if (route === undefined) {
    onSkip?.('unpinned')
    yield* fallback()
    return
  }
  const provider = String(options['provider'] ?? '')
  const model = String(options['model'] ?? '')
  if (route.provider === provider && route.model === model) {
    onSkip?.('already-pinned')
    yield* fallback()
    return
  }
  let adapter: ReportAdapterFace | undefined
  try {
    adapter = adapterFor(route.provider)
  } catch {
    adapter = undefined
  }
  if (adapter === undefined) {
    onSkip?.('adapter-missing')
    yield* fallback()
    return
  }
  let prepared: ReportPrepared
  const signal = options['signal'] instanceof AbortSignal ? options['signal'] : undefined
  try {
    prepared = adapter.prepareCall === undefined
      ? { model: await adapter.resolveModel?.(route.provider, route.model, signal) ?? {}, stream: (next) => adapter.stream(next) }
      : await adapter.prepareCall(route.provider, route.model, signal)
  } catch {
    onSkip?.('adapter-failed')
    yield* fallback()
    return
  }
  yield* prepared.stream(shapedReportOptions(options, route, prepared.model))
}

/**
 * Re-shape the request for the pinned model.
 *
 * The caller sized `maxTokens` and picked `reasoningEffort` from the source
 * model's metadata, which the pinned model may not agree with: an unsupported
 * effort or an over-large cap turns a cheap summary into a hard failure. Both are
 * clamped or dropped here rather than trusted.
 * @param options - the request the group adapter received.
 * @param route - the pinned report route.
 * @param model - metadata the pinned adapter resolved.
 * @returns a request safe to dispatch on the pinned adapter.
 */
export function shapedReportOptions(
  options: Record<string, unknown>,
  route: TimelineReportRoute,
  model: ReportModelInfo,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...options, provider: route.provider, model: route.model }
  const efforts = model.reasoning?.efforts ?? []
  const wanted = route.reasoningEffort ?? (typeof options['reasoningEffort'] === 'string' ? options['reasoningEffort'] : undefined)
  if (wanted === undefined) {
    delete next['reasoningEffort']
  } else if (efforts.length === 0 || efforts.some(item => item.id === wanted)) {
    next['reasoningEffort'] = wanted
  } else {
    // The pinned model does not offer it: drop the control and let it use its own
    // default rather than fail the report.
    delete next['reasoningEffort']
  }
  const maxTokens = options['maxTokens']
  const cap = model.defaultMaxTokens
  if (typeof maxTokens === 'number' && typeof cap === 'number' && cap > 0 && maxTokens > cap) {
    next['maxTokens'] = cap
  }
  return next
}
