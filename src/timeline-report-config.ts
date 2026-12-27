/**
 * Keep the official Timeline row's own report output budget usable.
 *
 * Timeline builds every interval report through `llm.prepareCall` and clamps the
 * request itself:
 *
 * ```ts
 * maxTokens: Math.min(model.defaultMaxTokens ?? settings.reportMaxTokens, settings.reportMaxTokens)
 * ```
 *
 * So `reportMaxTokens` is a ceiling the service still narrows per model, which
 * makes it safe to raise deployment-wide. That matters because the shipped default
 * is 4096: a reasoning model spends that budget on thinking alone, the stream ends
 * with `length`, and Timeline reports the generic
 * `Timeline summary did not finish normally` — a red line that looks like a plugin
 * failure and is really an undersized budget.
 *
 * `reportReasoningEffort` is deliberately NOT written here. Timeline throws when
 * the effort is absent from the model that actually answers (`does not support
 * reasoning effort`), and this plugin cannot redirect every session's report (see
 * `docs/seam-gap.md`), so a deployment-wide effort would break the reports that
 * keep running on their own model. The effort stays a per-redirect control applied
 * inside `prepareCall`, where the model is known.
 *
 * The write crosses the same released seam the vision adapter uses:
 * `ctx.configEditor.edit(entry, change)`, which validates through Timeline's own
 * Config schema, persists into the profile patch row, and hot-reloads that entry.
 * The official row's `disabled` state is never touched, so the sidebar stays.
 *
 * @module
 */

import type { Context } from '@deepseek-ai/cordis'
import type { Entry } from '@deepseek-ai/cordis-plugin-loader'
/** The official package whose Loader entry owns Timeline interval reports. */
export const TIMELINE_PLUGIN_NAME = '@deepseek-ai/dsh-timeline'

/** Cordis plugin identity; matches the cordis.patch.yml insert row id. */
export const name = 'model-switch-timeline-report-config'

/** The loader is awaited so the official Timeline row is addressable at activation. */
export const inject = ['loader']

/** Official schema bounds from `dsh-timeline/src/config.ts`. */
export const REPORT_MAX_TOKENS_MIN = 1
export const REPORT_MAX_TOKENS_MAX = 32_768

/**
 * Ceiling this plugin will write.
 *
 * Timeline also caps the response at `maxResponseBytes` (default 65,536) and
 * counts reasoning deltas toward it, so a budget far above this would trade a
 * truncation for an exceeded-size failure. 16,384 tokens is the largest value
 * that still fits the default byte cap with room for JSON framing.
 */
export const REPORT_MAX_TOKENS_WRITE_CEILING = 16_384

/** Budget applied when the deployment set no explicit value (official default is 4,096). */
export const REPORT_MAX_TOKENS_TARGET = 8_192

/** The official row id, used when the package name is absent from the entry. */
export const TIMELINE_ROW_ID = 'timeline-experimental'

/** Why this adapter stayed out of the way. */
export type TimelineReportConfigSkip = 'no-row' | 'no-seam' | 'rejected' | 'reconcile-failed'

/** Live adapter state, surfaced next to the settings card. */
export interface TimelineReportConfigStatus {
  /** Whether the running row currently carries the value this plugin wants. */
  installed: boolean
  /** The `reportMaxTokens` in force on the official row. */
  maxTokens?: number | undefined
  /** The value this plugin asked for, when it differs from the row's. */
  wanted?: number | undefined
  /** Why nothing was written, when nothing was. */
  skipped?: TimelineReportConfigSkip | undefined
  /** How many settings-update replays this adapter has run (diagnostics). */
  replays: number
}

/** The state the settings page reads. */
export const timelineReportConfigStatus: TimelineReportConfigStatus = { installed: false, replays: 0 }

/** What this adapter needs from the released ConfigEditor service. */
interface ConfigEditorLike {
  entries?(): Iterable<Entry>
  edit?(entry: Entry, change: (current: Record<string, unknown>, inherited: Record<string, unknown>) => Record<string, unknown>): Promise<void>
}

/** A trimmed string from an untrusted field, or ''. */
function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** Read a value as a plain record. */
function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined
}

/**
 * The output budget one settings snapshot asks for.
 *
 * A non-positive or absent setting means "use the plugin target"; an explicit
 * setting is honoured but never leaves the official schema bounds or the byte-cap
 * ceiling above.
 * @param setting - `timelineReportMaxTokens` from live settings.
 * @returns the value to write on the official row.
 */
export function reportMaxTokensOf(setting: unknown): number {
  const wanted = typeof setting === 'number' && Number.isFinite(setting) ? Math.floor(setting) : 0
  const base = wanted > 0 ? wanted : REPORT_MAX_TOKENS_TARGET
  return Math.min(Math.max(base, REPORT_MAX_TOKENS_MIN), REPORT_MAX_TOKENS_WRITE_CEILING)
}

/**
 * Whether the official row is this one.
 *
 * `loader/entry-init` fires from the Entry constructor, before the entry is
 * attached to the tree, and the Loader's `id` getter dereferences that tree —
 * so reading `entry.id` there throws `Cannot read properties of undefined
 * (reading 'tree')` and takes the row's own initialization down with it. The
 * package name lives on `options`, which exists from the start, so the name is
 * the only safe read here.
 * @param entry - a loader entry, possibly mid-construction.
 * @returns true for the official Timeline row.
 */
export function isTimelineRow(entry: Entry | undefined): boolean {
  if (entry === undefined || entry === null) return false
  const options = asRecord((entry as { options?: unknown }).options)
  if (text(options?.name) === TIMELINE_PLUGIN_NAME) return true
  if (text(options?.id) === TIMELINE_ROW_ID) return true
  // The id getter is only safe once the entry is attached; the name check above
  // already answered for every real composition.
  try {
    return text((entry as { id?: unknown }).id) === TIMELINE_ROW_ID
  } catch {
    return false
  }
}

/**
 * Plan one row-config write.
 *
 * Only `reportMaxTokens` is touched; every other key — including the prompt
 * fields, the cadence, and a user's own `reportReasoningEffort` — is carried
 * through untouched, because this write lands in a profile document the user owns.
 * @param current - the row's current config, when it has one.
 * @param maxTokens - the budget to install.
 * @returns the next config and whether it differs from the current one.
 */
export function planTimelineReportConfig(
  current: Record<string, unknown> | undefined,
  maxTokens: number,
): { changed: boolean; config: Record<string, unknown> } {
  const base = asRecord(current) ?? {}
  if (base.reportMaxTokens === maxTokens) return { changed: false, config: base }
  return { changed: true, config: { ...base, reportMaxTokens: maxTokens } }
}

/**
 * Install the writer for the whole profile.
 *
 * Runs on activation, on every `loader/patch-context` / `loader/entry-init` that
 * concerns the Timeline row, when the `configEditor` service appears, and on each
 * settings change. Every pass compares before writing: a ConfigEditor edit
 * reconciles the profile and re-enters this adapter, so an unchanged value must
 * not produce another write.
 * @param ctx - this row's context.
 * @param budgetOf - resolves the budget from live settings.
 * @returns the disposer and a replay hook.
 */
export function installTimelineReportConfig(
  ctx: Context,
  budgetOf: () => number,
): { dispose: () => void; replay: () => boolean } {
  let pending: Promise<void> | undefined
  let attempt = 0
  const timers: ReturnType<typeof setTimeout>[] = []

  const scheduleRetry = (): void => {
    if (attempt >= 16) return
    const delay = Math.min(10_000, 200 * 2 ** attempt)
    attempt += 1
    const timer = setTimeout(() => { void run() }, delay)
    timer.unref?.()
    timers.push(timer)
  }

  const entryOf = (editor: ConfigEditorLike): Entry | undefined => {
    for (const candidate of editor.entries?.() ?? []) if (isTimelineRow(candidate)) return candidate
    return undefined
  }

  const pass = async (): Promise<void> => {
    if (pending !== undefined) return pending
    let editor: ConfigEditorLike | undefined
    try {
      editor = ctx.get('configEditor', false) as ConfigEditorLike | undefined
    } catch {
      editor = undefined
    }
    if (editor === undefined || typeof editor.entries !== 'function' || typeof editor.edit !== 'function') {
      timelineReportConfigStatus.skipped = 'no-seam'
      return
    }
    const entry = entryOf(editor)
    if (entry === undefined) {
      // Timeline may be an optional bundle this profile never enabled; a bounded
      // retry also covers a row that is still being composed after this one.
      timelineReportConfigStatus.skipped = 'no-row'
      scheduleRetry()
      return
    }
    const editRow = editor.edit.bind(editor)
    const maxTokens = budgetOf()
    timelineReportConfigStatus.wanted = maxTokens
    const preview = planTimelineReportConfig(asRecord((entry.options as { config?: unknown } | undefined)?.config), maxTokens)
    if (!preview.changed) {
      timelineReportConfigStatus.installed = true
      timelineReportConfigStatus.maxTokens = maxTokens
      delete timelineReportConfigStatus.skipped
      return
    }
    pending = (async () => {
      try {
        await editRow(entry, current => planTimelineReportConfig(asRecord(current), maxTokens).config)
        // Re-find the entry: the reconcile an edit triggers may replace the object.
        const verify = planTimelineReportConfig(
          asRecord((entryOf(editor)?.options as { config?: unknown } | undefined)?.config),
          maxTokens,
        )
        if (!verify.changed) {
          timelineReportConfigStatus.installed = true
          timelineReportConfigStatus.maxTokens = maxTokens
          delete timelineReportConfigStatus.skipped
          attempt = 0
        } else {
          timelineReportConfigStatus.skipped = 'rejected'
        }
      } catch (cause: unknown) {
        timelineReportConfigStatus.skipped = 'rejected'
        ctx.logger.warn(`model-switch: could not set the Timeline report output budget (${String(cause)})`)
        scheduleRetry()
      } finally {
        pending = undefined
      }
    })()
    return pending
  }

  /**
   * Run one reconcile pass, recording a fault instead of throwing it.
   *
   * `budgetOf` reads the live settings service, and the pump and the loader
   * listeners call this without awaiting it: a rejection there is an unhandled
   * rejection at host level, not a skipped budget write.
   */
  const run = async (): Promise<void> => {
    try {
      await pass()
    } catch (cause: unknown) {
      timelineReportConfigStatus.skipped = 'reconcile-failed'
      ctx.logger.warn(`model-switch: could not reconcile the Timeline report budget (${String(cause)})`)
    }
  }

  const replay = (): boolean => {
    timelineReportConfigStatus.replays += 1
    void run()
    return true
  }

  void run()

  const offPatch = ctx.on('loader/patch-context', function (this: unknown, first: unknown, second?: unknown): void | Promise<void> {
    const nextFn = (typeof first === 'function' ? first : second) as (() => void | Promise<void>) | undefined
    const candidate = typeof first === 'function' ? this : first
    try {
      if (isTimelineRow(candidate as Entry | undefined)) void run()
    } catch {
      // Same rule as `loader/entry-init`: a waterfall listener never throws.
    }
    return nextFn === undefined ? undefined : nextFn()
  })
  const offInit = ctx.on('loader/entry-init', function (this: unknown, first?: unknown) {
    // This fires from the Entry constructor, so nothing here may throw: a
    // throwing listener aborts the row being constructed.
    try {
      if (isTimelineRow((first ?? this) as Entry | undefined)) void run()
    } catch {
      // A mid-construction entry is simply not addressable yet; the sweep covers it.
    }
  })
  const offService = ctx.on('internal/service', (serviceName: unknown) => {
    if (serviceName === 'configEditor') void run()
  })
  const lateSweep = setTimeout(() => { void run() }, 1_500)
  lateSweep.unref?.()
  return {
    dispose: () => {
      offPatch()
      offInit()
      offService()
      clearTimeout(lateSweep)
      for (const timer of timers) clearTimeout(timer)
    },
    replay,
  }
}

/**
 * Row entry point: align the official Timeline row's output budget on activation.
 * @param ctx - this row's context.
 */
export function apply(ctx: Context): void {
  // Optional dependencies on purpose: a hard inject would leave this row pending
  // whenever a service is absent, and a pending row blocks every row after it.
  ctx.inject(['modelSwitch'], (scope: Context) => scope.effect(() => {
    const runtime = scope.modelSwitch
    const adapter = installTimelineReportConfig(ctx, () => reportMaxTokensOf(runtime.currentSettings().timelineReportMaxTokens))
    const off = ctx.on('model-switch/settings-update', () => {
      if (adapter.replay()) ctx.logger.info('model-switch: re-applied the Timeline report output budget after a settings change')
    })
    const armed = setTimeout(() => {
      ctx.logger.info(
        timelineReportConfigStatus.installed
          ? `model-switch: Timeline report output budget armed at ${String(timelineReportConfigStatus.maxTokens)} tokens`
          : `model-switch: Timeline report output budget idle (${String(timelineReportConfigStatus.skipped ?? 'unknown')})`,
      )
    }, 4_000)
    armed.unref?.()
    return () => {
      clearTimeout(armed)
      off()
      adapter.dispose()
    }
  }, 'model-switch: keep the Timeline report output budget usable'))
}
