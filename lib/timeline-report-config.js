//#region lib/types/timeline-report-config.js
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
/** The official package whose Loader entry owns Timeline interval reports. */
const TIMELINE_PLUGIN_NAME = "@deepseek-ai/dsh-timeline";
/** Cordis plugin identity; matches the cordis.patch.yml insert row id. */
const name = "model-switch-timeline-report-config";
/** The loader is awaited so the official Timeline row is addressable at activation. */
const inject = ["loader"];
/** Official schema bounds from `dsh-timeline/src/config.ts`. */
const REPORT_MAX_TOKENS_MIN = 1;
const REPORT_MAX_TOKENS_MAX = 32768;
/**
* Ceiling this plugin will write.
*
* Timeline also caps the response at `maxResponseBytes` (default 65,536) and
* counts reasoning deltas toward it, so a budget far above this would trade a
* truncation for an exceeded-size failure. 16,384 tokens is the largest value
* that still fits the default byte cap with room for JSON framing.
*/
const REPORT_MAX_TOKENS_WRITE_CEILING = 16384;
/** Budget applied when the deployment set no explicit value (official default is 4,096). */
const REPORT_MAX_TOKENS_TARGET = 8192;
/** The official row id, used when the package name is absent from the entry. */
const TIMELINE_ROW_ID = "timeline-experimental";
/** The state the settings page reads. */
const timelineReportConfigStatus = {
	installed: false,
	replays: 0
};
/** A trimmed string from an untrusted field, or ''. */
function text(value) {
	return typeof value === "string" ? value.trim() : "";
}
/** Read a value as a plain record. */
function asRecord(value) {
	return value !== null && typeof value === "object" && !Array.isArray(value) ? value : void 0;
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
function reportMaxTokensOf(setting) {
	const wanted = typeof setting === "number" && Number.isFinite(setting) ? Math.floor(setting) : 0;
	return Math.min(Math.max(wanted > 0 ? wanted : REPORT_MAX_TOKENS_TARGET, 1), REPORT_MAX_TOKENS_WRITE_CEILING);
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
function isTimelineRow(entry) {
	if (entry === void 0 || entry === null) return false;
	const options = asRecord(entry.options);
	if (text(options?.name) === "@deepseek-ai/dsh-timeline") return true;
	if (text(options?.id) === "timeline-experimental") return true;
	try {
		return text(entry.id) === TIMELINE_ROW_ID;
	} catch {
		return false;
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
function planTimelineReportConfig(current, maxTokens) {
	const base = asRecord(current) ?? {};
	if (base.reportMaxTokens === maxTokens) return {
		changed: false,
		config: base
	};
	return {
		changed: true,
		config: {
			...base,
			reportMaxTokens: maxTokens
		}
	};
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
function installTimelineReportConfig(ctx, budgetOf) {
	let pending;
	let attempt = 0;
	const timers = [];
	const scheduleRetry = () => {
		if (attempt >= 16) return;
		const delay = Math.min(1e4, 200 * 2 ** attempt);
		attempt += 1;
		const timer = setTimeout(() => {
			run();
		}, delay);
		timer.unref?.();
		timers.push(timer);
	};
	const entryOf = (editor) => {
		for (const candidate of editor.entries?.() ?? []) if (isTimelineRow(candidate)) return candidate;
	};
	const pass = async () => {
		if (pending !== void 0) return pending;
		let editor;
		try {
			editor = ctx.get("configEditor", false);
		} catch {
			editor = void 0;
		}
		if (editor === void 0 || typeof editor.entries !== "function" || typeof editor.edit !== "function") {
			timelineReportConfigStatus.skipped = "no-seam";
			return;
		}
		const entry = entryOf(editor);
		if (entry === void 0) {
			timelineReportConfigStatus.skipped = "no-row";
			scheduleRetry();
			return;
		}
		const editRow = editor.edit.bind(editor);
		const maxTokens = budgetOf();
		timelineReportConfigStatus.wanted = maxTokens;
		if (!planTimelineReportConfig(asRecord(entry.options?.config), maxTokens).changed) {
			timelineReportConfigStatus.installed = true;
			timelineReportConfigStatus.maxTokens = maxTokens;
			delete timelineReportConfigStatus.skipped;
			return;
		}
		pending = (async () => {
			try {
				await editRow(entry, (current) => planTimelineReportConfig(asRecord(current), maxTokens).config);
				if (!planTimelineReportConfig(asRecord(entryOf(editor)?.options?.config), maxTokens).changed) {
					timelineReportConfigStatus.installed = true;
					timelineReportConfigStatus.maxTokens = maxTokens;
					delete timelineReportConfigStatus.skipped;
					attempt = 0;
				} else timelineReportConfigStatus.skipped = "rejected";
			} catch (cause) {
				timelineReportConfigStatus.skipped = "rejected";
				ctx.logger.warn(`model-switch: could not set the Timeline report output budget (${String(cause)})`);
				scheduleRetry();
			} finally {
				pending = void 0;
			}
		})();
		return pending;
	};
	/**
	* Run one reconcile pass, recording a fault instead of throwing it.
	*
	* `budgetOf` reads the live settings service, and the pump and the loader
	* listeners call this without awaiting it: a rejection there is an unhandled
	* rejection at host level, not a skipped budget write.
	*/
	const run = async () => {
		try {
			await pass();
		} catch (cause) {
			timelineReportConfigStatus.skipped = "reconcile-failed";
			ctx.logger.warn(`model-switch: could not reconcile the Timeline report budget (${String(cause)})`);
		}
	};
	const replay = () => {
		timelineReportConfigStatus.replays += 1;
		run();
		return true;
	};
	run();
	const offPatch = ctx.on("loader/patch-context", function(first, second) {
		const nextFn = typeof first === "function" ? first : second;
		const candidate = typeof first === "function" ? this : first;
		try {
			if (isTimelineRow(candidate)) run();
		} catch {}
		return nextFn === void 0 ? void 0 : nextFn();
	});
	const offInit = ctx.on("loader/entry-init", function(first) {
		try {
			if (isTimelineRow(first ?? this)) run();
		} catch {}
	});
	const offService = ctx.on("internal/service", (serviceName) => {
		if (serviceName === "configEditor") run();
	});
	const lateSweep = setTimeout(() => {
		run();
	}, 1500);
	lateSweep.unref?.();
	return {
		dispose: () => {
			offPatch();
			offInit();
			offService();
			clearTimeout(lateSweep);
			for (const timer of timers) clearTimeout(timer);
		},
		replay
	};
}
/**
* Row entry point: align the official Timeline row's output budget on activation.
* @param ctx - this row's context.
*/
function apply(ctx) {
	ctx.inject(["modelSwitch"], (scope) => scope.effect(() => {
		const runtime = scope.modelSwitch;
		const adapter = installTimelineReportConfig(ctx, () => reportMaxTokensOf(runtime.currentSettings().timelineReportMaxTokens));
		const off = ctx.on("model-switch/settings-update", () => {
			if (adapter.replay()) ctx.logger.info("model-switch: re-applied the Timeline report output budget after a settings change");
		});
		const armed = setTimeout(() => {
			ctx.logger.info(timelineReportConfigStatus.installed ? `model-switch: Timeline report output budget armed at ${String(timelineReportConfigStatus.maxTokens)} tokens` : `model-switch: Timeline report output budget idle (${String(timelineReportConfigStatus.skipped ?? "unknown")})`);
		}, 4e3);
		armed.unref?.();
		return () => {
			clearTimeout(armed);
			off();
			adapter.dispose();
		};
	}, "model-switch: keep the Timeline report output budget usable"));
}
//#endregion
export { REPORT_MAX_TOKENS_MAX, REPORT_MAX_TOKENS_MIN, REPORT_MAX_TOKENS_TARGET, REPORT_MAX_TOKENS_WRITE_CEILING, TIMELINE_PLUGIN_NAME, TIMELINE_ROW_ID, apply, inject, installTimelineReportConfig, isTimelineRow, name, planTimelineReportConfig, reportMaxTokensOf, timelineReportConfigStatus };
