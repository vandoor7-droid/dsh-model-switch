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

import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/cordis-plugin-loader'
import {
  TIMELINE_REPORT_REDIRECT_MARKER,
  type ReportControls,
  type ReportModelInfo,
  type ReportPrepared,
} from './timeline-report.js'
import { timelineReportRouteOf, type RouteBearingSettings } from './session-route.js'

/** The official package whose Loader entry gets the shadowed `llm`. */
export const TIMELINE_PLUGIN_NAME = '@deepseek-ai/dsh-timeline'

/** One request configuration a caller hands to `prepareCall`. */
export interface ReportPrepareConfig {
  readonly provider: string
  readonly model: string
  readonly maxTokens?: number
  readonly reasoningEffort?: string
}

/** The slice of `ctx.llm` this module wraps. */
export interface TimelineLlmFace {
  prepareCall(
    config: ReportPrepareConfig,
    signal?: AbortSignal,
    configure?: (controls: ReportControls, model: ReportModelInfo) => ReportControls,
  ): Promise<ReportPrepared>
  readonly [key: string]: unknown
}

/** What one redirect attempt decided; recorded, never thrown. */
export type ReportRouteSkip =
  | 'no-route'
  | 'same-route'
  | 'settings-unavailable'
  | 'prepare-failed'

/** Hooks a caller may pass to observe the shadow's decisions. */
export interface TimelineReportShadowHooks {
  readonly onSkip?: (reason: ReportRouteSkip, provider: string, model: string) => void
  readonly onRedirect?: (from: string, to: string) => void
}

/** Read one live settings snapshot; never throws. */
function settingsOf(read: () => RouteBearingSettings | undefined): RouteBearingSettings | undefined {
  try {
    return read()
  } catch {
    return undefined
  }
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
export function createTimelineReportLlm(
  real: TimelineLlmFace,
  readSettings: () => RouteBearingSettings | undefined,
  hooks: TimelineReportShadowHooks = {},
): TimelineLlmFace {
  const prepare = async (
    config: ReportPrepareConfig,
    signal?: AbortSignal,
    configure?: (controls: ReportControls, model: ReportModelInfo) => ReportControls,
  ): Promise<ReportPrepared> => {
    const provider = typeof config?.provider === 'string' ? config.provider : ''
    const model = typeof config?.model === 'string' ? config.model : ''
    const settings = settingsOf(readSettings)
    if (settings === undefined) {
      hooks.onSkip?.('settings-unavailable', provider, model)
      return prepareDirect(real, config, signal, configure)
    }
    const route = timelineReportRouteOf(settings, provider, undefined)
    if (route === undefined) {
      hooks.onSkip?.('no-route', provider, model)
      return prepareDirect(real, config, signal, configure)
    }
    if (route.provider === provider && route.model === model) {
      hooks.onSkip?.('same-route', provider, model)
      return prepareDirect(real, config, signal, configure)
    }
    let prepared: ReportPrepared
    try {
      prepared = await real.prepareCall(
        { provider: route.provider, model: route.model },
        signal,
        (controls, info) => pinnedControls(controls, info, route.reasoningEffort, config.maxTokens),
      )
    } catch {
      hooks.onSkip?.('prepare-failed', provider, model)
      return prepareDirect(real, config, signal, configure)
    }
    hooks.onRedirect?.(`${provider}/${model}`, `${route.provider}/${route.model}`)
    return markRedirected(prepared)
  }
  return new Proxy(real, {
    get: (target, prop) => {
      if (prop === 'prepareCall') return prepare
      const value = Reflect.get(target, prop, target)
      // Service methods read `this`, so they stay bound to the real instance.
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
}

/** Hand one request to the untouched service, with the caller's own configure. */
function prepareDirect(
  real: TimelineLlmFace,
  config: ReportPrepareConfig,
  signal?: AbortSignal,
  configure?: (controls: ReportControls, model: ReportModelInfo) => ReportControls,
): Promise<ReportPrepared> {
  return configure === undefined
    ? real.prepareCall(config, signal)
    : real.prepareCall(config, signal, configure)
}

/**
 * The controls a redirected report carries.
 *
 * The pinned model decides: an effort it does not publish is dropped rather
 * than raised, because the caller's requested effort belongs to the model it
 * expected to run; the output cap never exceeds what the report asked for or
 * what the pinned model allows.
 */
function pinnedControls(
  controls: ReportControls,
  info: ReportModelInfo,
  wanted: string | undefined,
  requested: number | undefined,
): ReportControls {
  const supported = wanted === undefined
    ? undefined
    : info.reasoning?.efforts?.find(item => item.id === wanted)?.id
  const cap = info.defaultMaxTokens
  const maxTokens = cap === undefined
    ? requested
    : requested === undefined ? cap : Math.min(requested, cap)
  return {
    ...controls,
    ...(supported === undefined ? {} : { reasoningEffort: supported }),
    ...(maxTokens === undefined ? {} : { maxTokens }),
  }
}

/**
 * Mark a redirected prepared call so no later layer redirects it again.
 *
 * A pinned report target can itself be a group route, and that route's adapter
 * also inspects report traffic; the marker is the same one it honours, so the
 * second hop is skipped instead of resolving a third route.
 */
function markRedirected(prepared: ReportPrepared): ReportPrepared {
  return {
    config: prepared.config,
    stream: options => prepared.stream({ ...options, [TIMELINE_REPORT_REDIRECT_MARKER]: true }),
  }
}

/** The Loader entry shape this module reads. */
interface TimelineEntry {
  readonly options: { readonly name: string }
  readonly ctx: Context
}

/** The `loader` slice this module reads. */
interface LoaderFace {
  entries(): Iterable<TimelineEntry>
}

/** One installed shadow, so its removal restores the untouched context. */
interface Shadow {
  readonly entry: TimelineEntry
  readonly previous: PropertyDescriptor | undefined
}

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
export function installTimelineReportShadow(
  ctx: Context,
  readSettings: () => RouteBearingSettings | undefined,
  hooks: TimelineReportShadowHooks = {},
): number {
  const shadows = new Map<object, Shadow>()
  const attach = (entry: TimelineEntry): void => {
    if (shadows.has(entry.ctx)) return
    const real = (entry.ctx as unknown as { llm?: TimelineLlmFace }).llm
    if (real === undefined || typeof real.prepareCall !== 'function') return
    const previous = Object.getOwnPropertyDescriptor(entry.ctx, 'llm')
    Object.defineProperty(entry.ctx, 'llm', {
      value: createTimelineReportLlm(real, readSettings, hooks),
      enumerable: true,
      writable: true,
      configurable: true,
    })
    shadows.set(entry.ctx, { entry, previous })
  }
  const sweep = (): void => {
    let loader: LoaderFace | undefined
    try {
      loader = (ctx as unknown as { get(name: string, strict?: boolean): unknown }).get('loader', false) as LoaderFace | undefined
    } catch {
      loader = undefined
    }
    if (loader === undefined || typeof loader.entries !== 'function') return
    try {
      for (const entry of loader.entries()) {
        if (entry?.options?.name === TIMELINE_PLUGIN_NAME) attach(entry)
      }
    } catch {
      // A Loader that cannot enumerate keeps whatever it already shadowed.
    }
  }
  sweep()
  // A row created after this plugin loaded (an install, or a re-enabled row)
  // still gets the shadow: entry-init fires from the Entry constructor.
  ctx.on('loader/entry-init', entry => {
    if (entry.options.name === TIMELINE_PLUGIN_NAME) attach(entry as unknown as TimelineEntry)
  })
  ctx.effect(() => () => {
    for (const [target, shadow] of shadows) {
      try {
        if (shadow.previous === undefined) delete (target as { llm?: unknown }).llm
        else Object.defineProperty(target, 'llm', shadow.previous)
      } catch {
        // A context already torn down needs no restoration.
      }
    }
    shadows.clear()
  }, 'model-switch: timeline report shadow')
  return shadows.size
}
