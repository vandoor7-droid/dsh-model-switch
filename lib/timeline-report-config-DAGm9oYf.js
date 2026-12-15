import { l as timelineReportRouteOf } from "./session-route-CQbQkm5U.js";
/** Marks a request this module already redirected, so a pinned group route cannot redirect it again. */
const TIMELINE_REPORT_REDIRECT_MARKER = "__modelSwitchTimelineReportRedirected";
/**
* Dispatch one report request on the pinned route, or fall back.
*
* Every failure mode returns the ordinary dispatch: a report is background work,
* and failing it would cost the user a Timeline entry to save a few tokens.
* @param input - the request, the pin, and the service to prepare through.
* @returns the stream to hand back to the caller.
*/
async function* redirectTimelineReport(input) {
	const { options, route, fallback, llm, onSkip } = input;
	if (options["purpose"] !== "timeline-report") {
		onSkip?.("not-a-report");
		yield* fallback();
		return;
	}
	if (options["__modelSwitchTimelineReportRedirected"] === true) {
		onSkip?.("already-redirected");
		yield* fallback();
		return;
	}
	if (route === void 0) {
		onSkip?.("unpinned");
		yield* fallback();
		return;
	}
	const provider = String(options["provider"] ?? "");
	const model = String(options["model"] ?? "");
	if (route.provider === provider && route.model === model) {
		onSkip?.("already-pinned");
		yield* fallback();
		return;
	}
	const signal = options["signal"] instanceof AbortSignal ? options["signal"] : void 0;
	const wanted = route.reasoningEffort ?? (typeof options["reasoningEffort"] === "string" ? options["reasoningEffort"] : void 0);
	const requested = typeof options["maxTokens"] === "number" ? options["maxTokens"] : void 0;
	let prepared;
	let supported;
	try {
		prepared = await llm.prepareCall({
			provider: route.provider,
			model: route.model
		}, signal, (controls, info) => {
			supported = wanted === void 0 ? void 0 : info.reasoning?.efforts?.find((item) => item.id === wanted)?.id;
			const modelCap = info.defaultMaxTokens;
			const cap = requested === void 0 ? modelCap : modelCap === void 0 ? requested : Math.min(requested, modelCap);
			return {
				...controls,
				...supported === void 0 ? {} : { reasoningEffort: supported },
				...cap === void 0 ? {} : { maxTokens: cap }
			};
		});
	} catch {
		onSkip?.("prepare-failed");
		yield* fallback();
		return;
	}
	const resolved = {
		...options,
		...prepared.config
	};
	if (supported === void 0) delete resolved["reasoningEffort"];
	resolved[TIMELINE_REPORT_REDIRECT_MARKER] = true;
	yield* prepared.stream(resolved);
}
/** Read one live settings snapshot; never throws. */
function settingsOf(read) {
	try {
		return read();
	} catch {
		return;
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
function createTimelineReportLlm(real, readSettings, hooks = {}) {
	const prepare = async (config, signal, configure) => {
		const provider = typeof config?.provider === "string" ? config.provider : "";
		const model = typeof config?.model === "string" ? config.model : "";
		const settings = settingsOf(readSettings);
		if (settings === void 0) {
			hooks.onSkip?.("settings-unavailable", provider, model);
			return prepareDirect(real, config, signal, configure);
		}
		const route = timelineReportRouteOf(settings, provider, void 0);
		if (route === void 0) {
			hooks.onSkip?.("no-route", provider, model);
			return prepareDirect(real, config, signal, configure);
		}
		if (route.provider === provider && route.model === model) {
			hooks.onSkip?.("same-route", provider, model);
			return prepareDirect(real, config, signal, configure);
		}
		let prepared;
		try {
			prepared = await real.prepareCall({
				provider: route.provider,
				model: route.model
			}, signal, (controls, info) => pinnedControls(controls, info, route.reasoningEffort, config.maxTokens));
		} catch {
			hooks.onSkip?.("prepare-failed", provider, model);
			return prepareDirect(real, config, signal, configure);
		}
		hooks.onRedirect?.(`${provider}/${model}`, `${route.provider}/${route.model}`);
		return markRedirected(prepared);
	};
	return new Proxy(real, { get: (target, prop) => {
		if (prop === "prepareCall") return prepare;
		const value = Reflect.get(target, prop, target);
		return typeof value === "function" ? value.bind(target) : value;
	} });
}
/** Hand one request to the untouched service, with the caller's own configure. */
function prepareDirect(real, config, signal, configure) {
	return configure === void 0 ? real.prepareCall(config, signal) : real.prepareCall(config, signal, configure);
}
/**
* The controls a redirected report carries.
*
* The pinned model decides: an effort it does not publish is dropped rather
* than raised, because the caller's requested effort belongs to the model it
* expected to run; the output cap never exceeds what the report asked for or
* what the pinned model allows.
*/
function pinnedControls(controls, info, wanted, requested) {
	const supported = wanted === void 0 ? void 0 : info.reasoning?.efforts?.find((item) => item.id === wanted)?.id;
	const cap = info.defaultMaxTokens;
	const maxTokens = cap === void 0 ? requested : requested === void 0 ? cap : Math.min(requested, cap);
	return {
		...controls,
		...supported === void 0 ? {} : { reasoningEffort: supported },
		...maxTokens === void 0 ? {} : { maxTokens }
	};
}
/**
* Mark a redirected prepared call so no later layer redirects it again.
*
* A pinned report target can itself be a group route, and that route's adapter
* also inspects report traffic; the marker is the same one it honours, so the
* second hop is skipped instead of resolving a third route.
*/
function markRedirected(prepared) {
	return {
		config: prepared.config,
		stream: (options) => prepared.stream({
			...options,
			[TIMELINE_REPORT_REDIRECT_MARKER]: true
		})
	};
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
function installTimelineReportShadow(ctx, readSettings, hooks = {}) {
	const shadows = /* @__PURE__ */ new Map();
	const attach = (entry) => {
		if (shadows.has(entry.ctx)) return;
		const real = entry.ctx.llm;
		if (real === void 0 || typeof real.prepareCall !== "function") return;
		const previous = Object.getOwnPropertyDescriptor(entry.ctx, "llm");
		Object.defineProperty(entry.ctx, "llm", {
			value: createTimelineReportLlm(real, readSettings, hooks),
			enumerable: true,
			writable: true,
			configurable: true
		});
		shadows.set(entry.ctx, {
			entry,
			previous
		});
		hooks.onAttach?.(shadows.size);
	};
	const sweep = () => {
		let loader;
		try {
			loader = ctx.get("loader", false);
		} catch {
			loader = void 0;
		}
		if (loader === void 0 || typeof loader.entries !== "function") return;
		try {
			for (const entry of loader.entries()) if (entry?.options?.name === "@deepseek-ai/dsh-timeline") attach(entry);
		} catch {}
	};
	sweep();
	ctx.on("loader/entry-init", (entry) => {
		if (entry.options.name === "@deepseek-ai/dsh-timeline") attach(entry);
	});
	const timers = [
		2e3,
		8e3,
		3e4
	].map((delay) => setTimeout(sweep, delay));
	timers.forEach((timer) => timer.unref?.());
	ctx.effect(() => () => {
		for (const timer of timers) clearTimeout(timer);
		for (const [target, shadow] of shadows) try {
			if (shadow.previous === void 0) delete target.llm;
			else Object.defineProperty(target, "llm", shadow.previous);
		} catch {}
		shadows.clear();
	}, "model-switch: timeline report shadow");
	return shadows.size;
}
//#endregion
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
	const run = async () => {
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
export { TIMELINE_ROW_ID as a, installTimelineReportConfig as c, planTimelineReportConfig as d, reportMaxTokensOf as f, redirectTimelineReport as h, REPORT_MAX_TOKENS_WRITE_CEILING as i, isTimelineRow as l, installTimelineReportShadow as m, REPORT_MAX_TOKENS_MIN as n, apply as o, timelineReportConfigStatus as p, REPORT_MAX_TOKENS_TARGET as r, inject as s, REPORT_MAX_TOKENS_MAX as t, name as u };
