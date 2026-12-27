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
import type { Context } from '@deepseek-ai/cordis';
import type { Entry } from '@deepseek-ai/cordis-plugin-loader';
/** The official package whose Loader entry owns Timeline interval reports. */
export declare const TIMELINE_PLUGIN_NAME = "@deepseek-ai/dsh-timeline";
/** Cordis plugin identity; matches the cordis.patch.yml insert row id. */
export declare const name = "model-switch-timeline-report-config";
/** The loader is awaited so the official Timeline row is addressable at activation. */
export declare const inject: string[];
/** Official schema bounds from `dsh-timeline/src/config.ts`. */
export declare const REPORT_MAX_TOKENS_MIN = 1;
export declare const REPORT_MAX_TOKENS_MAX = 32768;
/**
 * Ceiling this plugin will write.
 *
 * Timeline also caps the response at `maxResponseBytes` (default 65,536) and
 * counts reasoning deltas toward it, so a budget far above this would trade a
 * truncation for an exceeded-size failure. 16,384 tokens is the largest value
 * that still fits the default byte cap with room for JSON framing.
 */
export declare const REPORT_MAX_TOKENS_WRITE_CEILING = 16384;
/** Budget applied when the deployment set no explicit value (official default is 4,096). */
export declare const REPORT_MAX_TOKENS_TARGET = 8192;
/** The official row id, used when the package name is absent from the entry. */
export declare const TIMELINE_ROW_ID = "timeline-experimental";
/** Why this adapter stayed out of the way. */
export type TimelineReportConfigSkip = 'no-row' | 'no-seam' | 'rejected' | 'reconcile-failed';
/** Live adapter state, surfaced next to the settings card. */
export interface TimelineReportConfigStatus {
    /** Whether the running row currently carries the value this plugin wants. */
    installed: boolean;
    /** The `reportMaxTokens` in force on the official row. */
    maxTokens?: number | undefined;
    /** The value this plugin asked for, when it differs from the row's. */
    wanted?: number | undefined;
    /** Why nothing was written, when nothing was. */
    skipped?: TimelineReportConfigSkip | undefined;
    /** How many settings-update replays this adapter has run (diagnostics). */
    replays: number;
}
/** The state the settings page reads. */
export declare const timelineReportConfigStatus: TimelineReportConfigStatus;
/**
 * The output budget one settings snapshot asks for.
 *
 * A non-positive or absent setting means "use the plugin target"; an explicit
 * setting is honoured but never leaves the official schema bounds or the byte-cap
 * ceiling above.
 * @param setting - `timelineReportMaxTokens` from live settings.
 * @returns the value to write on the official row.
 */
export declare function reportMaxTokensOf(setting: unknown): number;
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
export declare function isTimelineRow(entry: Entry | undefined): boolean;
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
export declare function planTimelineReportConfig(current: Record<string, unknown> | undefined, maxTokens: number): {
    changed: boolean;
    config: Record<string, unknown>;
};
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
export declare function installTimelineReportConfig(ctx: Context, budgetOf: () => number): {
    dispose: () => void;
    replay: () => boolean;
};
/**
 * Row entry point: align the official Timeline row's output budget on activation.
 * @param ctx - this row's context.
 */
export declare function apply(ctx: Context): void;
