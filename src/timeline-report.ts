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
 * The redirect goes through the service's own `prepareCall`, not the pinned
 * adapter's, because the service is where request controls are validated against
 * a model's capabilities and where the one-shot handle checks that the dispatched
 * request still matches the configuration it was prepared with. Preparing through
 * the service keeps both guarantees: the pinned model's own reasoning efforts and
 * output cap decide the controls, and the dispatched request matches.
 *
 * Consequence worth stating plainly: only a session running on a group route can
 * be redirected. A session on an ordinary provider has no adapter here to ask.
 *
 * @module
 */

/** The request marker Timeline sets on every report call. */
export const TIMELINE_REPORT_PURPOSE = 'timeline-report'

/** Marks a request this module already redirected, so a pinned group route cannot redirect it again. */
export const TIMELINE_REPORT_REDIRECT_MARKER = '__modelSwitchTimelineReportRedirected'

/** The route one report should run on. */
export interface TimelineReportRoute {
  readonly provider: string
  readonly model: string
  readonly reasoningEffort?: string | undefined
}

/** The model metadata the service hands to a control-selection callback. */
export interface ReportModelInfo {
  readonly defaultMaxTokens?: number | undefined
  readonly reasoning?: { readonly efforts?: readonly { readonly id: string }[] } | undefined
}

/** The controls a prepared report carries. */
export interface ReportControls {
  readonly maxTokens?: number | undefined
  readonly reasoningEffort?: string | undefined
}

/** One prepared call, the shape the service returns. */
export interface ReportPrepared {
  readonly config: Record<string, unknown>
  stream(options: Record<string, unknown>): AsyncIterable<unknown>
}

/** The service face this module prepares a redirected report through. */
export interface ReportLlmFace {
  prepareCall(
    config: { provider: string; model: string; maxTokens?: number; reasoningEffort?: string },
    signal?: AbortSignal,
    configure?: (controls: ReportControls, model: ReportModelInfo) => ReportControls,
  ): Promise<ReportPrepared>
}

/** Why a report was not redirected; recorded, never thrown. */
export type ReportSkip =
  | 'not-a-report'
  | 'already-redirected'
  | 'unpinned'
  | 'already-pinned'
  | 'prepare-failed'

export interface ReportRedirectInput {
  /** The request the group adapter received. */
  readonly options: Record<string, unknown>
  /** The pinned report route, when one is configured. */
  readonly route?: TimelineReportRoute | undefined
  /** Dispatch on the route this adapter was asked for. */
  readonly fallback: () => AsyncIterable<unknown>
  /** The service used to prepare the redirected call. */
  readonly llm: ReportLlmFace
  /** Report why the redirect did not happen. */
  readonly onSkip?: (reason: ReportSkip) => void
}

/**
 * Dispatch one report request on the pinned route, or fall back.
 *
 * Every failure mode returns the ordinary dispatch: a report is background work,
 * and failing it would cost the user a Timeline entry to save a few tokens.
 * @param input - the request, the pin, and the service to prepare through.
 * @returns the stream to hand back to the caller.
 */
export async function* redirectTimelineReport(input: ReportRedirectInput): AsyncIterable<unknown> {
  const { options, route, fallback, llm, onSkip } = input
  if (options['purpose'] !== TIMELINE_REPORT_PURPOSE) {
    onSkip?.('not-a-report')
    yield* fallback()
    return
  }
  if (options[TIMELINE_REPORT_REDIRECT_MARKER] === true) {
    onSkip?.('already-redirected')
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
  const signal = options['signal'] instanceof AbortSignal ? options['signal'] : undefined
  const wanted = route.reasoningEffort ?? (typeof options['reasoningEffort'] === 'string' ? options['reasoningEffort'] : undefined)
  const requested = typeof options['maxTokens'] === 'number' ? options['maxTokens'] : undefined
  let prepared: ReportPrepared
  let supported: string | undefined
  try {
    prepared = await llm.prepareCall(
      { provider: route.provider, model: route.model },
      signal,
      (controls, info) => {
        // The pinned model decides: an effort it does not publish is dropped, and the
        // output cap never exceeds what the report asked for or what the model allows.
        supported = wanted === undefined
          ? undefined
          : info.reasoning?.efforts?.find(item => item.id === wanted)?.id
        const modelCap = info.defaultMaxTokens
        const cap = requested === undefined
          ? modelCap
          : modelCap === undefined ? requested : Math.min(requested, modelCap)
        return {
          ...controls,
          ...(supported === undefined ? {} : { reasoningEffort: supported }),
          ...(cap === undefined ? {} : { maxTokens: cap }),
        }
      },
    )
  } catch {
    onSkip?.('prepare-failed')
    yield* fallback()
    return
  }
  // The prepared configuration wins over the request, exactly as the official caller
  // does; the effort is removed when the pinned model cannot serve it, so the
  // dispatched request still matches what was prepared.
  const resolved: Record<string, unknown> = { ...options, ...prepared.config }
  if (supported === undefined) delete resolved['reasoningEffort']
  resolved[TIMELINE_REPORT_REDIRECT_MARKER] = true
  yield* prepared.stream(resolved)
}
