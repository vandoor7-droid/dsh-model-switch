import { n as groupRoute, o as resolveCapabilityRoute, s as sessionProviderOf } from "./session-route-BqqzoXDr.js";
import { AsyncLocalStorage } from "node:async_hooks";
//#region lib/types/context-window-sync.js
/**
* Narrow a route's effective context window to the smaller of its own capacity
* and the compaction model's capacity.
*
* The official `compaction-basic` prices a session's pressure budget from
* `resolveModelInfo(target).context.contextWindow` (index.ts:327) and has no
* session-level window override: `ctx.get` only reaches `toolResultPruner`, and
* the row declares no window service. So the only place this plugin can make a
* window smaller is the `ctx.llm` it shadows for the engine — which it already
* does for `stream`.
*
* The decision mirrors `resolveCompactSpec` (config.ts:153) exactly, because a
* narrowing the engine would reject is worse than no narrowing: the engine
* throws `TargetPressureConfigError` on every call site that prices the window,
* the pre-step listener swallows it as a warning, and the session silently
* loses automatic compaction. For a narrowed window W the engine requires all of
*
*   messageBudget  = W - reserved                    > 0
*   pressureBudget = messageBudget - headroomTokens  > 0
*   thresholdTokens = floor(min(W * thresholdRatio, pressureBudget))
*   retainTokens   = explicit ?? floor(messageBudget * retainRatio)  < thresholdTokens
*
* where `reserved` is the MAIN route's own output reservation — the engine takes
* `header.config.maxTokens ?? info.defaultMaxTokens` (index.ts:65) from the
* request it prices, never from the summarization model. The rule is
* deliberately conservative:
*
* - either side missing a capacity means *no* narrowing, because the official
*   engine raises its own `TargetPressureConfigError` and inventing a number
*   here would hide that contract;
* - a window failing any engine invariant is refused, so a silent configuration
*   failure is never manufactured by this plugin;
* - equal or larger candidates never rewrite anything, so the default
*   `contextWindowSync: true` still leaves ordinary deployments byte-identical.
*
* @module
*/
/** compaction-basic's own retention fraction (config.ts:23). */
const ENGINE_RETAIN_RATIO = .16;
/** compaction-basic's own defaults (config.ts:20,23,75). */
const DEFAULT_ENGINE_POLICY = Object.freeze({
	headroomTokens: 65536,
	thresholdRatio: .8,
	retainRatio: ENGINE_RETAIN_RATIO
});
/**
* Decide the effective context window for one routed target.
*
* @param main - the session's own route capacity (with its output reservation).
* @param compact - the group's compaction-model capacity.
* @param policy - the merged engine policy for the priced route.
* @returns the narrowed window with its threshold, or why the original one stands.
*/
function narrowContextWindow(main, compact, policy) {
	if (main === void 0 || !positiveInteger(main.contextWindow)) return {
		kind: "kept",
		reason: "no-main-capacity"
	};
	if (compact === void 0 || !positiveInteger(compact.contextWindow)) return {
		kind: "kept",
		reason: "no-compact-capacity"
	};
	const candidate = Math.min(main.contextWindow, compact.contextWindow);
	if (candidate >= main.contextWindow) return {
		kind: "kept",
		reason: "not-smaller"
	};
	const messageBudget = candidate - Math.max(0, Math.floor(main.reservedCompletionTokens ?? 0));
	if (messageBudget <= 0) return {
		kind: "kept",
		reason: "no-message-budget"
	};
	const pressureBudget = messageBudget - Math.max(0, Math.floor(policy.headroomTokens));
	if (pressureBudget <= 0) return {
		kind: "kept",
		reason: "no-pressure-budget"
	};
	const thresholdTokens = Math.floor(Math.min(candidate * policy.thresholdRatio, pressureBudget));
	if (!Number.isFinite(thresholdTokens) || thresholdTokens <= 0) return {
		kind: "kept",
		reason: "no-pressure-budget"
	};
	const retainTokens = policy.retainTokens !== void 0 ? Math.max(0, Math.floor(policy.retainTokens)) : Math.floor(messageBudget * (policy.retainRatio ?? ENGINE_RETAIN_RATIO));
	if (!Number.isFinite(retainTokens) || retainTokens >= thresholdTokens) return {
		kind: "kept",
		reason: "retention-exceeds-threshold"
	};
	return {
		kind: "narrowed",
		contextWindow: candidate,
		thresholdTokens
	};
}
/** A positive safe integer, matching what the engine accepts for `contextWindow`. */
function positiveInteger(value) {
	return Number.isSafeInteger(value) && value > 0;
}
/**
* Merge one route's engine policy exactly as `resolveTargetPolicy` does.
*
* Reads the (unvalidated) config the official row was stored with, so every
* non-finite or negative value falls back to the documented default instead of
* poisoning the narrowing arithmetic. A malformed `modelPolicies` array only
* loses the override, never the defaults.
* @param config - the official compaction row's forwarded config.
* @param provider - the route being priced.
* @param model - the route being priced.
* @returns the merged policy, defaulting every absent field.
*/
function resolveEnginePolicy(config, provider, model) {
	let override;
	try {
		override = config?.modelPolicies?.find((entry) => entry !== null && typeof entry === "object" && entry.provider === provider && entry.model === model);
	} catch {
		override = void 0;
	}
	const headroomTokens = nonNegative(override?.headroomTokens ?? config?.headroomTokens, DEFAULT_ENGINE_POLICY.headroomTokens);
	const thresholdRatio = ratio(override?.thresholdRatio ?? config?.thresholdRatio, DEFAULT_ENGINE_POLICY.thresholdRatio);
	const retainTokens = optionalNonNegative(override?.retainTokens ?? config?.retainTokens);
	if (retainTokens !== void 0) return {
		headroomTokens,
		thresholdRatio,
		retainTokens
	};
	return {
		headroomTokens,
		thresholdRatio,
		retainRatio: ratio(override?.retainRatio ?? config?.retainRatio, ENGINE_RETAIN_RATIO)
	};
}
/** A finite non-negative number, or the fallback. */
function nonNegative(value, fallback) {
	return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback;
}
/** A finite non-negative number, or undefined when absent or malformed. */
function optionalNonNegative(value) {
	return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : void 0;
}
/** A finite number in (0, 1] (the engine's own `assertRatio`), or the fallback. */
function ratio(value, fallback) {
	return typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 1 ? value : fallback;
}
/**
* Apply one narrowing decision to an already-resolved model info object.
*
* Returns a detached info with the narrowed `context.contextWindow`, or the
* original object untouched when nothing is narrowed — callers never have to
* test the branch themselves.
* @param info - the object `resolveModelInfo` produced.
* @param result - the decision from {@link narrowContextWindow}.
* @returns the narrowed info, or the input when no narrowing applies.
*/
function applyNarrowing(info, result) {
	if (result.kind === "kept" || info.context === void 0) return info;
	return {
		...info,
		context: {
			...info.context,
			contextWindow: result.contextWindow
		}
	};
}
/** Smallest headroom the automatic mode will ever choose (same floor as the manual override). */
const MIN_AUTO_HEADROOM_TOKENS = 1024;
/** A finite non-negative integer, or undefined. */
function nonNegativeInteger(value) {
	return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : void 0;
}
/**
* Derive the largest headroom that still lets the official threshold reach its ratio cap.
*
* The official trigger is `min(r * W, W - O - H)`. Choosing
* `H = clamp(floor((1 - r) * W) - O, MIN, 65_536)` gives `H <= (1 - r)W - O`
* whenever that margin is positive, so the trigger sits at `r * W` (80% by default).
* Capping at the official default keeps a large window on the official value; when
* the output reservation already eats the whole margin the minimum is used, which
* is the largest threshold still affordable without pretending 80% is reachable.
* @param input - window, output reservation and threshold fraction of one priced route.
* @returns the headroom and the resulting threshold, or undefined for malformed input.
*/
function autoHeadroomPolicy(input) {
	const windowTokens = positiveIntValue(input.windowTokens);
	const reserved = nonNegativeInteger(input.reservedCompletionTokens);
	const ratio = input.thresholdRatio;
	if (windowTokens === void 0 || reserved === void 0) return void 0;
	if (!Number.isFinite(ratio) || ratio <= 0 || ratio > 1) return void 0;
	const margin = Math.floor((1 - ratio) * windowTokens + 1e-6) - reserved;
	const headroomTokens = Math.min(DEFAULT_ENGINE_POLICY.headroomTokens, Math.max(MIN_AUTO_HEADROOM_TOKENS, margin));
	const pressureBudget = windowTokens - reserved - headroomTokens;
	if (pressureBudget <= 0) return {
		headroomTokens,
		thresholdTokens: 0,
		thresholdRatio: ratio,
		reachesRatio: false
	};
	const thresholdTokens = Math.floor(Math.min(windowTokens * ratio, pressureBudget));
	if (!Number.isFinite(thresholdTokens) || thresholdTokens <= 0) return {
		headroomTokens,
		thresholdTokens: 0,
		thresholdRatio: ratio,
		reachesRatio: false
	};
	return {
		headroomTokens,
		thresholdTokens,
		thresholdRatio: ratio,
		reachesRatio: thresholdTokens >= Math.floor(windowTokens * ratio)
	};
}
/** A positive safe integer. */
function positiveIntValue(value) {
	return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : void 0;
}
/**
* Price the effective context and compaction trigger for one session route.
*
* This is the single arithmetic the engine proxy, the twin pricing and the visible
* readout all call, so a displayed threshold cannot drift from the engine's.
* @param input - native capacities, narrowing switch and headroom selection.
* @returns the effective numbers, or undefined when the native window is malformed.
*/
function planEffectiveContext(input) {
	const native = positiveIntValue(input.nativeWindowTokens);
	if (native === void 0) return void 0;
	const compact = positiveIntValue(input.compactWindowTokens);
	const effective = input.windowSync && compact !== void 0 ? Math.min(native, compact) : native;
	const narrowed = effective < native;
	const reserved = nonNegativeInteger(input.reservedCompletionTokens) ?? 0;
	const ratio = input.policy.thresholdRatio;
	const manual = nonNegativeInteger(input.manualHeadroomTokens);
	let headroomTokens = manual ?? input.policy.headroomTokens;
	let source = manual === void 0 ? "official" : "manual";
	let autoApplied = false;
	let reachesRatio = false;
	let thresholdTokens = 0;
	if (input.autoHeadroom) {
		const auto = autoHeadroomPolicy({
			windowTokens: effective,
			reservedCompletionTokens: reserved,
			thresholdRatio: ratio
		});
		if (auto !== void 0) {
			headroomTokens = auto.headroomTokens;
			source = "auto";
			autoApplied = true;
			reachesRatio = auto.reachesRatio;
			thresholdTokens = auto.thresholdTokens;
		}
	}
	if (!autoApplied) {
		const pressureBudget = effective - reserved - headroomTokens;
		const threshold = pressureBudget > 0 ? Math.floor(Math.min(effective * ratio, pressureBudget)) : 0;
		thresholdTokens = Number.isFinite(threshold) && threshold > 0 ? threshold : 0;
		reachesRatio = Number.isFinite(ratio) && ratio > 0 && thresholdTokens >= Math.floor(effective * ratio);
	}
	const percent = effective > 0 ? Math.round(thresholdTokens / effective * 1e3) / 10 : 0;
	return {
		nativeWindowTokens: native,
		effectiveWindowTokens: effective,
		narrowed,
		reservedCompletionTokens: reserved,
		thresholdRatio: ratio,
		headroomTokens,
		headroomSource: source,
		autoApplied,
		thresholdTokens,
		thresholdPercent: percent,
		reachesRatio
	};
}
//#endregion
//#region lib/types/compaction.js
/** Official compaction row this module supersedes. */
const OFFICIAL_COMPACTION_ROW = "compaction-basic";
/** Official compaction package this module mounts in its place. */
const OFFICIAL_COMPACTION_PACKAGE = "@deepseek-ai/dsh-compaction-basic";
/** Cordis plugin identity; matches the cordis.patch.yml insert row id. */
const name = "model-switch-compaction";
/** The loader is awaited at row activation; settings and the official row are still read structurally so stock compaction survives a disabled Model Switch row. */
const inject = ["loader"];
/**
* How long one engine mount may stay pending before the row reports it.
*
* DSH 0.3's engine registers its Session projection from `[Service.init]`, so a
* profile that cannot satisfy that registration leaves the fiber loading
* forever (awaiting a Cordis fiber settles only when its lifecycle work does).
* The deadline turns that silence into a logged failure the next settings
* change retries, instead of a row that never activates and never explains why.
*/
const MOUNT_TIMEOUT_MS = 3e4;
/**
* Minimum spacing between two real engine mounts on one row.
*
* The signature gate already prevents remounting for settings the engine does
* not read; this spacing is the second layer, against a writer that replays the
* loader patch context every minute (Magpie's `wrote dsh's route again` loop has
* done 11k of those). Each replay asks the row to mount for the *same* config
* again, and every dispose/activate cycle cancels the in-flight work of the
* previous one. A reconcile that arrives inside the window is not dropped: one
* deferred pass runs after the cooldown and still reads the settled settings,
* so a genuine change is applied late rather than lost.
*/
const MOUNT_COOLDOWN_MS = 5e3;
/**
* Remaining wait before the next real mount is allowed, or undefined to run now.
* @param lastMountAt - when the row last finished a successful mount (0 = never).
* @param now - current clock, same unit as `lastMountAt`.
* @param cooldownMs - spacing policy; defaults to {@link MOUNT_COOLDOWN_MS}.
*/
function remountDelayOf(lastMountAt, now, cooldownMs = MOUNT_COOLDOWN_MS) {
	if (lastMountAt <= 0) return void 0;
	const elapsed = now - lastMountAt;
	return elapsed >= cooldownMs ? void 0 : cooldownMs - elapsed;
}
/** The process-wide mount ledger, readable from a probe or a status line. */
const compactionMountTelemetry = {
	mounts: 0,
	lastMountAt: 0
};
/**
* Read-only production diagnostics for the manual and automatic routing seams.
*
* `manualCalls` advances only when the wrapped `compactNow` actually ran; an
* unwrapped service leaves it at zero while still writing a summary row. The
* mount counters say whether the live `ctx.compaction` service carried the
* wrapper marker after the row awaited it.
*/
const compactionDiagnostics = {
	mountsChecked: 0,
	mountsOwned: 0,
	mountsUnwrapped: 0,
	manualCalls: 0,
	lastManual: void 0
};
/**
* Record one successful mount.
*
* The gap to the previous mount is the churn signature this row cares about: a
* replay-driven remount lands seconds after its predecessor, while a genuine
* settings change is minutes apart.
* @param telemetry - the ledger to update.
* @param now - current clock, same unit as `lastMountAt`.
* @returns A short label for the row's log line.
*/
function recordMount(telemetry, now) {
	const previous = telemetry.lastMountAt;
	telemetry.mounts += 1;
	telemetry.lastMountAt = now;
	return previous === 0 ? `#${telemetry.mounts}` : `#${telemetry.mounts}, ${now - previous} ms after the previous one`;
}
/** One engine mount that stayed pending past its deadline. */
var MountTimeoutError = class extends Error {
	timeoutMs;
	constructor(timeoutMs) {
		super(`the compaction engine did not activate within ${timeoutMs} ms`);
		this.timeoutMs = timeoutMs;
		this.name = "MountTimeoutError";
	}
};
/**
* Resolve the configurable summarization route from live settings.
* @param settings - Model Switch settings carrying the optional compaction pair.
* @returns Both identifiers trimmed and non-empty, or undefined (official default).
*/
function compactionRouteOf(settings) {
	const provider = settings?.compactProvider?.trim();
	const model = settings?.compactModel?.trim();
	if (provider === void 0 || provider === "" || model === void 0 || model === "") return void 0;
	return {
		provider,
		model
	};
}
/**
* Session id bound to the compaction call in flight.
*
* The engine prices its pressure budget from
* `resolveModelInfo(target.provider, target.model, signal)`, and that signature
* carries no session — so without this binding the effective window can only
* follow the provider's DEFAULT group, never the group a session pinned. The
* engine's own `compactIfNeeded` is public and documented as dynamically
* dispatched ("subclass overrides are honored at event time"), so
* {@link sessionBoundEngine} binds `agent.session.id` around the super call and
* the narrowing reads it back here.
*
* Module-level on purpose: every `model-switch-compaction` row in one process
* (including the per-preset rows the Host bridges) shares it, and an
* AsyncLocalStorage run is scoped to its own async context, so two sessions
* compacting at once never see each other's id. A call that binds nothing
* (no session exposed by the Host) reads undefined and keeps the default group,
* which is the pre-binding behaviour.
*/
const compactionSession = new AsyncLocalStorage();
/**
* Summarization output cap for one shrink retry; undefined outside a retry.
*
* The official engine refuses a checkpoint that is not smaller than the span it
* replaces (`summary is not smaller than the shadowed content`). A retry with a
* capped summary is the only way to land a smaller checkpoint without changing
* the engine, so this binding carries the cap from the wrapper that caught the
* refusal down to the `ctx.llm` proxy that shapes the summarization request.
*/
const compactionRetryCap = new AsyncLocalStorage();
/**
* One retry budget shared by every `compactRegion` call inside a single
* `compactIfNeeded` invocation.
*
* The official pressure loop can hit the shrink check more than once per call
* (step pressure, then a switch or overflow trigger on the same tail span).
* Without a budget the wrapper would spend one extra summarization request per
* refusal; with it one call costs at most one retry, so a refusal can never
* turn into a retry storm.
*/
const compactionRetryBudget = new AsyncLocalStorage();
/**
* Per-call resolved engine config carrying an automatic headroom. Absent outside
* `compactIfNeeded`, where the instance's frozen base config remains in charge.
*/
const autoHeadroomConfig = new AsyncLocalStorage();
const manualCompactionOverride = new AsyncLocalStorage();
const manualBindings = /* @__PURE__ */ new Map();
let manualBindingToken = 0;
function activeManualBinding(sessionId) {
	if (sessionId === void 0) return void 0;
	const stack = manualBindings.get(sessionId);
	return stack === void 0 || stack.length === 0 ? void 0 : stack[stack.length - 1]?.value;
}
/** The official refusal when a framed summary is not smaller than the span it replaces. */
const SHRINK_REFUSAL = /summary is not smaller than the shadowed content \((\d+) estimated framed tokens >= (\d+)\)/;
/** Smallest replaced span a capped retry can still summarize; below it nothing helps. */
const SHRINK_RETRY_MIN_SHADOWED = 512;
/** Floor for a retry cap, so a retry never asks for a degenerate summary. */
const SHRINK_RETRY_MIN_CAP = 256;
/** Share of the replaced span one retry may spend on its summary. */
const SHRINK_RETRY_RATIO = .5;
/**
* Heuristic tokens the official checkpoint framing costs.
*
* `frameSummary` wraps the model output in a preamble block that ends with
* `<compacted-summary>` plus a closing-tag block, and the shrink check prices
* the whole message with the token meter fixed density (4 characters per token,
* 4 tokens of block overhead, 4 tokens of role framing). That framing is
* charged against the replaced span before the summary itself, so a retry cap
* that ignores it can ask for a summary the same check must reject again - and
* a cap smaller than the framing guarantees a truncation instead of an answer.
*
* 85 (preamble + open tag) + 9 (close tag) + 4 (role framing) = 98.
*/
const SHRINK_RETRY_FRAMING_TOKENS = 98;
/**
* Read the official shrink refusal out of an engine error.
* @param error - whatever `compactRegion` threw.
* @returns both token counts, or undefined for any other failure.
*/
function shrinkRefusalOf(error) {
	const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
	const match = SHRINK_REFUSAL.exec(message);
	if (match === null) return void 0;
	const framed = Number(match[1]);
	const shadowed = Number(match[2]);
	if (!Number.isSafeInteger(framed) || !Number.isSafeInteger(shadowed)) return void 0;
	return {
		framed,
		shadowed
	};
}
/**
* The summary output cap one retry may use for a refused span.
* @param refusal - the parsed official refusal.
* @returns the cap left after the checkpoint framing, or undefined when the span
*   is too small to summarize usefully (then the official refusal is the whole story).
*/
function shrinkRetryCapOf(refusal) {
	if (refusal.shadowed < 512) return void 0;
	const budget = Math.floor(refusal.shadowed * SHRINK_RETRY_RATIO) - 98;
	return budget < 256 ? void 0 : budget;
}
/**
* The session id one engine call belongs to.
* @param agent - the agent the engine was handed.
* @returns the id, or undefined when the Host exposes no usable one.
*/
function sessionIdOfAgent(agent) {
	if (agent === null || typeof agent !== "object") return void 0;
	const session = agent.session;
	if (session === null || typeof session !== "object") return void 0;
	const id = session.id;
	return typeof id === "string" && id.trim() !== "" ? id : void 0;
}
/**
* The compaction pair one provider resolves to inside the bound session.
*
* This is the same group → flat default layering every capability route uses;
* what the binding adds is the `sessionId` that makes a pinned group win.
* @param settings - live Model Switch settings.
* @param provider - the route the engine is pricing.
* @returns the pair the group names, or undefined when it pins none.
*/
function boundCompactionRoute(settings, provider) {
	return groupRoute(settings, provider, "compaction", compactionSession.getStore());
}
/**
* Wrap the official engine class so every `compactIfNeeded` call carries its session.
*
* A Host that renames or drops that entry leaves the official class untouched:
* the narrowing then falls back to the provider's default group instead of
* failing, which is exactly the pre-binding behaviour.
* @param base - the official engine class.
* @param onShrinkRetry - optional diagnostic sink for one capped shrink retry.
* @param onShrinkRetryFailure - optional diagnostic sink for a retry that did not land.
* @param options - optional automatic-headroom switch and diagnostic sink.
* @returns the wrapped class, or `base` when the entry is not overridable.
*/
function sessionBoundEngine(base, onShrinkRetry, onShrinkRetryFailure, options) {
	if (typeof base.prototype["compactIfNeeded"] !== "function") return base;
	/** Official BasicCompactionEngine.summarize hook. */
	const officialSummarize = Reflect.get(base.prototype, "summarize");
	class SessionBoundEngine extends base {
		/** Marks the one wrapper that carries live per-session compaction routes. */
		isModelSwitchCompactionEngine() {
			return true;
		}
		/**
		* Route a manual summary at the official subclass hook itself.
		*
		* Why this exists next to the llm proxy: in a preset realm the engine's
		* this.ctx.llm is not guaranteed to be the proxy built by this module's row
		* (DSH 0.3 mounts the engine in its own isolated compaction group), and the
		* two module instances do not share the ALS or the explicit binding map.
		* The proxy remains the automatic path's routing seam. For manual /compact,
		* the official hook reads a per-call resolved config; resolveTargetPolicy
		* turns our explicit provider/model into the summary target while keeping
		* official response validation and the truthful compaction/summary record.
		* A shallow scope inherits ctx, config and the answered-route promise from
		* the real instance, so concurrent automatic calls never observe it.
		* @param input - replayed conversation region supplied by the official engine.
		* @param agent - idle agent being compacted.
		* @param signal - cancellation for this manual call.
		* @returns the official summary result, written by the resolved group route.
		*/
		async summarize(input, agent, signal) {
			const session = sessionIdOfAgent(agent);
			const manual = manualCompactionOverride.getStore() ?? activeManualBinding(session);
			const route = manual?.route;
			if (route === void 0 || typeof officialSummarize !== "function") return super.summarize(input, agent, signal);
			const actual = this;
			const baseConfig = actual.config;
			if (baseConfig === void 0) return super.summarize(input, agent, signal);
			const retryCap = compactionRetryCap.getStore();
			let maxTokens = typeof baseConfig.maxTokens === "number" ? baseConfig.maxTokens : void 0;
			if (manual?.maxTokens !== void 0) maxTokens = manual.maxTokens;
			if (retryCap !== void 0 && (maxTokens === void 0 || maxTokens > retryCap)) maxTokens = retryCap;
			const effective = {
				...baseConfig,
				summarizationProvider: route.provider,
				summarizationModel: route.model,
				modelPolicies: [],
				...maxTokens === void 0 ? {} : { maxTokens }
			};
			const scope = Object.create(actual);
			Object.defineProperty(scope, "config", {
				value: effective,
				enumerable: true,
				configurable: true
			});
			Object.defineProperty(scope, "answeredRoute", {
				value: Reflect.get(actual, "answeredRoute"),
				enumerable: false,
				configurable: true
			});
			return officialSummarize.call(scope, input, agent, signal);
		}
		async compactNow(agent, signal, sourceCommandId) {
			const session = sessionIdOfAgent(agent);
			const snapshot = () => {
				try {
					return options?.manualMeasure?.(agent);
				} catch {
					return;
				}
			};
			const before = snapshot();
			let route;
			try {
				route = options?.manualRoute?.(agent);
			} catch {
				route = void 0;
			}
			const maxTokens = options?.manualMaxTokens;
			const override = route === void 0 && maxTokens === void 0 ? void 0 : {
				...route === void 0 ? {} : { route },
				...maxTokens === void 0 ? {} : { maxTokens }
			};
			const invoke = async () => super.compactNow(agent, signal, sourceCommandId);
			let token;
			const release = () => {
				if (token === void 0 || session === void 0) return;
				const stack = manualBindings.get(session);
				if (stack !== void 0) {
					const kept = stack.filter((entry) => entry.token !== token);
					if (kept.length === 0) manualBindings.delete(session);
					else manualBindings.set(session, kept);
				}
				token = void 0;
			};
			if (override !== void 0 && session !== void 0) {
				token = ++manualBindingToken;
				const stack = manualBindings.get(session) ?? [];
				stack.push({
					token,
					value: override
				});
				manualBindings.set(session, stack);
			}
			const run = async () => {
				try {
					return await invoke();
				} finally {
					release();
				}
			};
			let result;
			try {
				result = override === void 0 ? await invoke() : await manualCompactionOverride.run(override, run);
			} catch (cause) {
				release();
				options?.onManualCompaction?.({
					sessionId: session,
					route,
					maxTokens,
					result: void 0,
					before
				});
				throw cause;
			}
			options?.onManualCompaction?.({
				sessionId: session,
				route,
				maxTokens,
				result,
				before,
				after: snapshot()
			});
			return result;
		}
		async compactIfNeeded(agent, trigger, signal) {
			const session = sessionIdOfAgent(agent);
			const budget = { used: false };
			const self = this;
			const ordinary = () => super.compactIfNeeded(agent, trigger, signal);
			const run = async () => {
				if (options?.autoHeadroom?.() !== true) return ordinary();
				let state = self.__modelSwitchAuto;
				if (state === void 0) {
					const desc = Object.getOwnPropertyDescriptor(this, "config");
					if (desc === void 0 || desc.writable !== true || !("value" in desc)) {
						self.__modelSwitchAuto = null;
						options.onAutoHeadroom?.({
							sessionId: session,
							applied: false,
							reason: "config-not-redefinable"
						});
						return ordinary();
					}
					const baseConfig = desc.value;
					Object.defineProperty(this, "config", {
						configurable: true,
						enumerable: desc.enumerable ?? true,
						get: () => autoHeadroomConfig.getStore()?.config ?? baseConfig
					});
					state = { base: baseConfig };
					self.__modelSwitchAuto = state;
				}
				if (state === null) return ordinary();
				let provider = "";
				let model = "";
				let windowTokens;
				let reserved;
				let ratio;
				try {
					const config = agent.session?.requestHeader?.()?.config;
					provider = typeof config?.provider === "string" ? config.provider : "";
					model = typeof config?.model === "string" ? config.model : "";
					if (provider === "" || model === "" || self.ctx?.llm === void 0) {
						options?.onAutoHeadroom?.({
							sessionId: session,
							applied: false,
							reason: "no-route"
						});
						return ordinary();
					}
					const info = await self.ctx.llm.resolveModelInfo(provider, model, signal);
					windowTokens = info.context?.contextWindow;
					reserved = typeof config?.maxTokens === "number" && Number.isSafeInteger(config.maxTokens) && config.maxTokens >= 0 ? config.maxTokens : info.defaultMaxTokens;
					if (windowTokens === void 0 || reserved === void 0) {
						options?.onAutoHeadroom?.({
							sessionId: session,
							provider,
							model,
							windowTokens,
							reservedCompletionTokens: reserved,
							applied: false,
							reason: "missing-capacity"
						});
						return ordinary();
					}
					const override = (Array.isArray(state.base.modelPolicies) ? state.base.modelPolicies : []).find((entry) => entry.provider === provider && entry.model === model);
					if (typeof override?.headroomTokens === "number") {
						options?.onAutoHeadroom?.({
							sessionId: session,
							provider,
							model,
							windowTokens,
							reservedCompletionTokens: reserved,
							applied: false,
							reason: "policy-override"
						});
						return ordinary();
					}
					ratio = typeof override?.thresholdRatio === "number" ? override.thresholdRatio : typeof state.base.thresholdRatio === "number" ? state.base.thresholdRatio : .8;
					const thresholdRatio = ratio ?? .8;
					const plan = autoHeadroomPolicy({
						windowTokens,
						reservedCompletionTokens: reserved,
						thresholdRatio
					});
					if (plan === void 0) {
						options?.onAutoHeadroom?.({
							sessionId: session,
							provider,
							model,
							windowTokens,
							reservedCompletionTokens: reserved,
							thresholdRatio,
							applied: false,
							reason: "invalid-input"
						});
						return ordinary();
					}
					const adjusted = {
						...state.base,
						headroomTokens: plan.headroomTokens
					};
					options?.onAutoHeadroom?.({
						sessionId: session,
						provider,
						model,
						windowTokens,
						reservedCompletionTokens: reserved,
						thresholdRatio,
						headroomTokens: plan.headroomTokens,
						thresholdTokens: plan.thresholdTokens,
						applied: true
					});
					return await autoHeadroomConfig.run({ config: adjusted }, ordinary);
				} catch (cause) {
					options?.onAutoHeadroom?.({
						sessionId: session,
						provider,
						model,
						windowTokens,
						reservedCompletionTokens: reserved,
						thresholdRatio: ratio,
						applied: false,
						reason: cause instanceof Error ? cause.message : String(cause)
					});
					return ordinary();
				}
			};
			const invoke = () => compactionRetryBudget.run(budget, run);
			if (session === void 0) return invoke();
			return compactionSession.run(session, invoke);
		}
	}
	const wrapped = SessionBoundEngine;
	wrapCompactRegion(wrapped, onShrinkRetry, onShrinkRetryFailure);
	return wrapped;
}
/**
* Retry one refused region once with a capped summary.
*
* `compactRegion` is the entry every automatic trigger funnels through (step
* pressure, model switch, context overflow), so wrapping it on the subclass
* prototype covers all of them without touching the engine. The manual
* `compactNow` path calls the region helper directly and keeps the official
* behaviour. The engine refuses a checkpoint that is not smaller than the span
* it replaces; when that span is small the model's own summary length decides,
* and one retry with the summary capped below the span is the only way to land
* a smaller checkpoint. One call spends at most one such retry, and a retry that
* fails leaves the engine's own refusal in charge, so the surface never sees a
* secondary error where the real diagnosis belonged. Every other failure and an
* aborted signal stay exactly as the engine raised them.
* @param wrapped - the session-bound engine class.
* @param onShrinkRetry - optional diagnostic sink for the retry.
* @param onShrinkRetryFailure - optional sink for a retry that did not land.
*/
function wrapCompactRegion(wrapped, onShrinkRetry, onShrinkRetryFailure) {
	const proto = wrapped.prototype;
	const official = proto["compactRegion"];
	if (typeof official !== "function") return;
	const call = official;
	proto["compactRegion"] = async function(start, end, agent, signal) {
		try {
			return await call.call(this, start, end, agent, signal);
		} catch (error) {
			const refusal = shrinkRefusalOf(error);
			const cap = refusal === void 0 ? void 0 : shrinkRetryCapOf(refusal);
			const budget = compactionRetryBudget.getStore();
			if (refusal === void 0 || cap === void 0 || signal?.aborted === true || budget?.used === true) throw error;
			if (budget !== void 0) budget.used = true;
			const sessionId = sessionIdOfAgent(agent);
			onShrinkRetry?.({
				sessionId,
				framed: refusal.framed,
				shadowed: refusal.shadowed,
				cap
			});
			try {
				return await compactionRetryCap.run(cap, () => call.call(this, start, end, agent, signal));
			} catch (retryError) {
				onShrinkRetryFailure?.({
					sessionId,
					framed: refusal.framed,
					shadowed: refusal.shadowed,
					cap,
					cause: retryError
				});
				throw error;
			}
		}
	};
}
/**
* Merge the resolved route over the official row's own config.
* @param forwarded - config the official compaction-basic row was configured with.
* @param route - resolved summarization route; undefined keeps official behavior.
* @returns A detached config safe to hand to a fresh engine construction.
*/
function composeCompactionConfig(forwarded, route) {
	if (!route) return { ...forwarded };
	return {
		...forwarded,
		summarizationProvider: route.provider,
		summarizationModel: route.model
	};
}
/**
* The official `compaction-basic` headroom default (`config.ts:75`), in tokens.
*
* It is a FIXED subtraction, not a fraction: the engine triggers at
* `min(0.8W, W - reserved - headroom)`, so on any window below roughly 330k this
* term — not the 80% fraction — decides when a session compacts, and a 200k group
* compacts at about half full.
*/
const OFFICIAL_HEADROOM_TOKENS = 65536;
/** Smallest headroom this plugin will write; below it no window can hold a session. */
const MIN_HEADROOM_TOKENS = 1024;
/** Smallest summarization budget this plugin will write. */
const MIN_SUMMARY_TOKENS = 256;
/** A token count this module accepts, or undefined for anything else. */
function tokenCountOf(value, minimum) {
	return typeof value === "number" && Number.isSafeInteger(value) && value >= minimum ? value : void 0;
}
/**
* The official row's config with this plugin's threshold overrides applied.
*
* Both consumers must read the SAME config or the settings page and the engine
* disagree about when a session compacts: the engine this row constructs, and the
* policy the group routes price (see `officialConfig` in `twin-adapter.ts`).
*
* Only the two threshold keys are touched. A deployment that set neither gets the
* forwarded object back unchanged, so its behaviour is byte-identical, and a
* malformed value is ignored rather than handed to the engine (which answers a bad
* policy by throwing on every pressure check, silently disabling compaction).
* @param forwarded - config the official compaction-basic row was configured with.
* @param overrides - the two values live settings ask for.
* @returns The config to construct the engine with.
*/
function effectiveCompactionConfig(forwarded, overrides) {
	const headroomTokens = tokenCountOf(overrides.headroomTokens, MIN_HEADROOM_TOKENS);
	const explicitTokens = tokenCountOf(overrides.maxTokens, 256);
	const auto = overrides.auto === true;
	if (headroomTokens === void 0 && explicitTokens === void 0 && !auto) return forwarded;
	const carried = forwarded;
	const maxTokens = explicitTokens ?? tokenCountOf(carried.maxTokens, 256) ?? tokenCountOf(carried.headroomTokens, 256) ?? 65536;
	return {
		...forwarded,
		...headroomTokens === void 0 ? {} : { headroomTokens },
		maxTokens
	};
}
/**
* Locate the official compaction row in the loader tree.
* Disabled entries stay in the tree, so a name-matched disable still matches.
* @param loader - the host loader, when one is reachable.
* @returns The official entry, or undefined when this profile has no such row.
*/
function officialCompactionEntry(loader) {
	if (!loader) return void 0;
	for (const entry of loader.entries()) {
		if (entry.id === OFFICIAL_COMPACTION_ROW) return entry;
		if (entry.options?.name === OFFICIAL_COMPACTION_PACKAGE) return entry;
	}
}
/**
* Copy the official row's stored config, ignoring non-object payloads.
* @param entry - the official compaction entry.
* @returns A plain object spread; missing or invalid configs become `{}`.
*/
function forwardedConfig(entry) {
	const raw = entry.options?.config;
	if (raw && typeof raw === "object" && !Array.isArray(raw)) return raw;
	return {};
}
/**
* Read the live summarization route from the Model Switch host.
*
* The host is read structurally instead of injected so this row keeps mounting
* the official engine (on official defaults) when the `model-switch` row is
* disabled.
* @param ctx - this row's context.
* @returns The configured route, or undefined when unset or host-unavailable.
*/
function currentCompactionRoute(ctx) {
	let settings;
	try {
		settings = ctx.get("modelSwitch", false)?.currentSettings();
	} catch {
		settings = void 0;
	}
	if (!settings) {
		ctx.logger.info("model-switch: host settings unavailable; compaction uses the official summarization default");
		return;
	}
	return compactionRouteOf(settings);
}
/**
* The threshold overrides live settings ask for.
*
* Read structurally, exactly like the summarization route above, so this row keeps
* working on official defaults when the `model-switch` host row is disabled.
* @param ctx - a context that can reach the host settings.
* @returns The two overrides; both absent unless the deployment set them.
*/
function thresholdOverridesOf(ctx) {
	let settings;
	try {
		settings = ctx.get("modelSwitch", false)?.currentSettings();
	} catch {
		settings = void 0;
	}
	return {
		...settings?.compactionHeadroomTokens === void 0 ? {} : { headroomTokens: settings.compactionHeadroomTokens },
		...settings?.compactionAutoHeadroom === true ? { auto: true } : {},
		...settings?.compactionMaxTokens === void 0 ? {} : { maxTokens: settings.compactionMaxTokens }
	};
}
/**
* Resolve the compaction summarization route for one session id.
*
* Looks up the session from `ctx.sessions` when available, derives its current
* provider (`pending` selection preferred over `lastUsed`, then logged routes),
* and resolves the provider group's compaction pair before falling back to the
* deployment-wide compaction pair.
* @param ctx - this row's context.
* @param sessionId - the session id carried on `GenerateOptions.sessionId`.
* @returns The derived compaction route, or undefined for the engine's own route.
*/
function resolveSessionCompactionRoute(ctx, sessionId) {
	if (typeof sessionId !== "string" || sessionId.trim() === "") return void 0;
	let settings;
	try {
		settings = ctx.get("modelSwitch", false)?.currentSettings();
	} catch {
		settings = void 0;
	}
	if (!settings) return void 0;
	let session;
	try {
		session = ctx.get("sessions", false)?.get?.(sessionId);
	} catch {
		session = void 0;
	}
	const provider = sessionProviderOf(ctx, session);
	return resolveCapabilityRoute(settings, provider, "compaction", sessionId);
}
/** Manual `/compact` route resolved from the live agent's own session, not a registry lookup. */
function manualCompactionRouteOf(ctx, agent) {
	let settings;
	try {
		settings = ctx.get("modelSwitch", false)?.currentSettings();
	} catch {
		settings = void 0;
	}
	if (!settings) return void 0;
	const session = agent?.session;
	if (session === void 0) return void 0;
	const provider = sessionProviderOf(ctx, session);
	return resolveCapabilityRoute(settings, provider, "compaction", sessionIdOfAgent(agent));
}
function compactionLlm(real, resolve, onError, narrowing) {
	return new Proxy(real, { get(target, property, _receiver) {
		if (property === "stream") return (options) => {
			const sessionId = typeof options.sessionId === "string" && options.sessionId.trim() !== "" ? options.sessionId : void 0;
			const manual = options.purpose === "compaction" ? manualCompactionOverride.getStore() ?? activeManualBinding(sessionId) : void 0;
			let route = manual?.route;
			if (route === void 0 && options.purpose === "compaction" && sessionId !== void 0) try {
				route = resolve(sessionId);
			} catch (cause) {
				onError?.(cause);
				route = void 0;
			}
			const cap = options.purpose === "compaction" ? compactionRetryCap.getStore() : void 0;
			const manualCap = options.purpose === "compaction" && cap === void 0 ? manual?.maxTokens : void 0;
			if (route === void 0 && cap === void 0 && manualCap === void 0) return target.stream(options);
			const shaped = Object.isFrozen(options) ? { ...options } : options;
			if (route !== void 0) {
				shaped.provider = route.provider;
				shaped.model = route.model;
			}
			if (cap !== void 0 && typeof shaped.maxTokens === "number" && shaped.maxTokens > cap) shaped.maxTokens = cap;
			if (manualCap !== void 0 && (typeof shaped.maxTokens !== "number" || shaped.maxTokens > manualCap)) shaped.maxTokens = manualCap;
			return target.stream(shaped);
		};
		if (property === "resolveModelInfo" && narrowing !== void 0) return async (provider, model, signal) => {
			const info = signal === void 0 ? await real.resolveModelInfo(provider, model) : await real.resolveModelInfo(provider, model, signal);
			if (!narrowing.enabled) return info;
			return applyNarrowing(info, narrowContextWindow(info.context === void 0 ? void 0 : {
				contextWindow: info.context.contextWindow,
				...narrowing.reservedFor(provider, model) === void 0 && typeof info.defaultMaxTokens !== "number" ? {} : { reservedCompletionTokens: narrowing.reservedFor(provider, model) ?? info.defaultMaxTokens }
			}, narrowing.compactCapacity(provider), narrowing.policyFor(provider, model)));
		};
		const value = Reflect.get(target, property, target);
		return typeof value === "function" ? value.bind(target) : value;
	} });
}
/**
* Build the child context the compaction engine mounts under.
*
* When `ctx.llm` is present, shadows it with {@link compactionLlm} on an
* extended context so the child engine fiber resolves the per-session wrapper
* while registering `ctx.compaction` on the shared context tree.
* @param ctx - this row's context.
* @returns A context shadowing `llm` when available, else `ctx`.
*/
function compactionScope(ctx, config) {
	let real;
	try {
		real = ctx.get("llm", false);
	} catch {
		real = void 0;
	}
	if (real === void 0) return ctx;
	return ctx.extend({ llm: compactionLlm(real, (sessionId) => resolveSessionCompactionRoute(ctx, sessionId), (cause) => {
		ctx.logger.error("model-switch: failed to resolve per-session compaction route; keeping the engine route");
		ctx.logger.error(cause);
	}, windowNarrowingOf(ctx, real, config)) });
}
/**
* Build the window-narrowing capability from live settings.
*
* `compactCapacity` answers with the capacity of the model the *group* names
* for compaction. It resolves through `ctx.llm` (the real one, not this proxy)
* so the value is the adapter's own number rather than our narrowed one —
* re-entering the proxy here would recurse.
*
* A provider whose group pins no compaction route has no capacity to compare
* against, which is what keeps an unconfigured deployment byte-identical.
* @param ctx - this row's context.
* @param real - the host llm used for capacity lookups.
* @returns the capability, disabled when settings are unreachable.
*/
function windowNarrowingOf(ctx, real, config) {
	const settings = () => {
		try {
			return ctx.get("modelSwitch", false)?.currentSettings();
		} catch {
			return;
		}
	};
	return {
		get enabled() {
			return settings()?.contextWindowSync !== false;
		},
		compactCapacity(provider) {
			const live = settings();
			if (live === void 0) return void 0;
			const route = boundCompactionRoute(live, provider);
			if (route === void 0) return void 0;
			const owner = route.provider;
			const candidate = route.model;
			const cached = capacityCache.get(`${owner}/${candidate}`);
			if (cached !== void 0) return cached;
			real.resolveModelInfo(owner, candidate).then((info) => {
				if (info.context !== void 0) capacityCache.set(`${owner}/${candidate}`, {
					contextWindow: info.context.contextWindow,
					...typeof info.defaultMaxTokens === "number" ? { reservedCompletionTokens: info.defaultMaxTokens } : {}
				});
			}, () => void 0);
		},
		policyFor: (provider, model) => resolveEnginePolicy(config, provider, model),
		reservedFor(provider, model) {
			const sessionId = compactionSession.getStore();
			if (sessionId === void 0) return void 0;
			try {
				const header = ctx.get("sessions", false)?.get?.(sessionId)?.requestHeader?.()?.config;
				if (header === void 0) return void 0;
				if (text(header.provider) !== provider || text(header.model) !== model) return void 0;
				return typeof header.maxTokens === "number" && Number.isSafeInteger(header.maxTokens) && header.maxTokens >= 0 ? header.maxTokens : void 0;
			} catch {
				return;
			}
		}
	};
}
/** A trimmed string from an untrusted header field, or ''. */
function text(value) {
	return typeof value === "string" ? value.trim() : "";
}
/**
* Last known compaction-model capacities, keyed by `provider/model`.
*
* `resolveModelInfo` is asynchronous while the engine's call sites are not
* awaiting a cache, so the first consultation returns no capacity (no narrowing,
* the official behaviour) and the fetched value serves the calls that follow.
* Entries are refreshed on every miss, so a model switch converges within one
* request without holding a stale number forever.
*/
const capacityCache = /* @__PURE__ */ new Map();
/**
* Whether the compaction capability is actually served from this context.
*
* Awaiting a plugin fiber settles even when the plugin's injections were never
* satisfied, so the mount is confirmed through the public service instead of by
* the absence of an error: an unactivated engine must never be recorded as the
* live engine, or the row would stop retrying while `/compact` had no service.
* @param ctx - this row's context.
* @returns true when `ctx.compaction` exposes the engine's public entry points.
*/
function engineActive(ctx) {
	try {
		const service = ctx.get("compaction", false);
		return service !== void 0 && typeof service.compactIfNeeded === "function";
	} catch {
		return false;
	}
}
/**
* Whether the live compaction service is this module's routed wrapper rather
* than an unwrapped official engine that only knows the conversation route.
* @param service - the service resolved from `ctx.compaction`.
* @returns true only for an instance of the wrapper built here.
*/
function isWrappedCompactionEngine(service) {
	return service !== null && typeof service === "object" && typeof service.isModelSwitchCompactionEngine === "function" && service.isModelSwitchCompactionEngine() === true;
}
/** Read one service by a name this module only learns at runtime. */
function serviceByName(ctx, name) {
	try {
		return ctx.get(name, false);
	} catch {
		return;
	}
}
/** Declared service names this context cannot resolve right now. */
function missingServices(ctx, names) {
	return names.filter((name) => serviceByName(ctx, name) === void 0);
}
/** Required service names one engine class declares, when it declares any. */
function requiredServicesOf(engine) {
	const declared = engine.inject;
	if (Array.isArray(declared)) return declared.filter((name) => typeof name === "string");
	if (declared !== null && typeof declared === "object") return Object.keys(declared);
	return [];
}
/** Services one fiber is still waiting for, read from its resolved injections. */
function pendingServicesOf(ctx, fiber) {
	const inject = fiber.inject;
	if (inject === null || typeof inject !== "object") return [];
	return missingServices(ctx, Object.keys(inject));
}
/**
* Await one engine fiber, or its mount deadline.
*
* Awaiting a Cordis fiber settles only when its lifecycle work does, so a
* `[Service.init]` that never resolves (DSH 0.3's projection registration on a
* profile that cannot serve it) keeps the caller waiting forever. Racing the
* deadline turns that silence into a failure the caller logs and retries.
* @param fiber - the fiber `ctx.plugin()` returned.
* @param timeoutMs - deadline in milliseconds.
* @returns once the fiber settled; rejects with {@link MountTimeoutError} on the deadline.
*/
async function awaitMount(fiber, timeoutMs = MOUNT_TIMEOUT_MS) {
	let timer;
	const deadline = new Promise((resolve) => {
		timer = setTimeout(() => {
			resolve("timeout");
		}, timeoutMs);
		timer.unref();
	});
	try {
		if (await Promise.race([(async () => {
			await fiber;
			return "settled";
		})(), deadline]) === "timeout") throw new MountTimeoutError(timeoutMs);
	} finally {
		if (timer !== void 0) clearTimeout(timer);
	}
}
/**
* Load and mount the official basic compaction engine under `config`.
* @param ctx - this row's context; the engine mounts unisolated so `/compact` sees it.
* @param config - composed engine config.
* @param label - which config attempt failed, for the error message.
* @returns The mounted fiber, or undefined with an explicit error log.
*/
async function mountEngine(ctx, config, label) {
	let loaded;
	try {
		loaded = await import("@deepseek-ai/dsh-compaction-basic");
	} catch (cause) {
		ctx.logger.error("model-switch: failed to load the official compaction engine package");
		ctx.logger.error(cause);
		return;
	}
	const engine = loaded.default;
	let fiber;
	try {
		fiber = compactionScope(ctx, config).plugin(sessionBoundEngine(engine, (event) => {
			ctx.logger.warn(`model-switch: the compaction summary was not smaller than the span it replaces (${event.framed} >= ${event.shadowed} estimated tokens)${event.sessionId === void 0 ? "" : ` for session ${event.sessionId}`}; retrying once with the summary capped at ${event.cap} tokens`);
		}, (event) => {
			ctx.logger.warn(`model-switch: the capped compaction retry did not land (cap ${event.cap}; ${event.cause instanceof Error ? event.cause.message : String(event.cause)})${event.sessionId === void 0 ? "" : ` for session ${event.sessionId}`}; reporting the original shrink refusal instead`);
		}, {
			manualRoute: (agent) => manualCompactionRouteOf(ctx, agent),
			...typeof config.maxTokens === "number" ? { manualMaxTokens: config.maxTokens } : {},
			manualMeasure: (agent) => {
				try {
					const meter = ctx.get("tokenMeter", false);
					const session = agent?.session;
					if (meter?.measure === void 0 || session === void 0) return void 0;
					const m = meter.measure(session);
					return {
						totalTokens: m.totalTokens,
						nodes: m.nodes.map((node) => ({
							seq: node.seq,
							heuristicTokens: node.heuristicTokens
						}))
					};
				} catch {
					return;
				}
			},
			onManualCompaction: (event) => {
				try {
					compactionDiagnostics.manualCalls += 1;
					compactionDiagnostics.lastManual = {
						sessionId: event.sessionId,
						route: event.route === void 0 ? "unchanged" : `${event.route.provider}/${event.route.model}`,
						maxTokens: event.maxTokens,
						status: event.result === void 0 ? "error" : event.result === null ? "none" : "done"
					};
					const beforeIds = new Set(event.before?.nodes.map((node) => node.seq) ?? []);
					const afterIds = new Set(event.after?.nodes.map((node) => node.seq) ?? []);
					const added = event.after?.nodes.filter((node) => !beforeIds.has(node.seq)).reduce((sum, node) => sum + node.heuristicTokens, 0);
					const removed = event.before?.nodes.filter((node) => !afterIds.has(node.seq)).reduce((sum, node) => sum + node.heuristicTokens, 0);
					const last = event.after?.nodes[event.after.nodes.length - 1];
					const route = event.route === void 0 ? "unchanged" : `${event.route.provider}/${event.route.model}`;
					const status = event.result === void 0 ? "error" : event.result === null ? "none" : "done";
					ctx.logger.info(`model-switch: manual compaction session=${event.sessionId ?? "unknown"} route=${route} maxTokens=${event.maxTokens ?? "unchanged"} status=${status} before=${event.before?.totalTokens ?? "?"} after=${event.after?.totalTokens ?? "?"} added=${added ?? "?"} removed=${removed ?? "?"} systemFloor=${event.after?.nodes[0]?.heuristicTokens ?? "?"} newestRetained=${last === void 0 ? "?" : `${last.seq}/${last.heuristicTokens}`}`);
				} catch {}
			},
			autoHeadroom: () => thresholdOverridesOf(ctx).auto === true,
			onAutoHeadroom: (event) => {
				const fields = [
					`session=${event.sessionId ?? "unknown"}`,
					`${event.provider ?? "?"}/${event.model ?? "?"}`,
					`window=${event.windowTokens ?? "?"}`,
					`reserved=${event.reservedCompletionTokens ?? "?"}`,
					`ratio=${event.thresholdRatio ?? "?"}`,
					`headroom=${event.headroomTokens ?? "?"}`,
					`threshold=${event.thresholdTokens ?? "?"}`,
					event.applied ? "applied" : `skipped (${event.reason ?? "unknown"})`
				].join(" ");
				if (event.applied) ctx.logger.info(`model-switch: auto compaction headroom ${fields}`);
				else ctx.logger.warn(`model-switch: auto compaction headroom ${fields}`);
			}
		}), config);
		await awaitMount(fiber, MOUNT_TIMEOUT_MS);
	} catch (cause) {
		const pending = cause instanceof MountTimeoutError && fiber !== void 0 ? pendingServicesOf(ctx, fiber) : [];
		if (fiber) try {
			await fiber.dispose();
		} catch {}
		if (cause instanceof MountTimeoutError) {
			ctx.logger.error(`model-switch: the compaction engine did not activate within ${MOUNT_TIMEOUT_MS} ms with ${label}${pending.length === 0 ? "" : `; still waiting for ${pending.join(", ")}`}; unloading it so the next settings change retries`);
			return;
		}
		ctx.logger.error(`model-switch: failed to mount the compaction engine with ${label}`);
		ctx.logger.error(cause);
		const absent = missingServices(ctx, requiredServicesOf(engine));
		if (absent.length > 0) ctx.logger.error(`model-switch: the compaction engine requires ${absent.join(", ")}, which this profile does not provide`);
		return;
	}
	if (engineActive(ctx)) {
		try {
			const owned = isWrappedCompactionEngine(ctx.get("compaction", false));
			compactionDiagnostics.mountsChecked += 1;
			if (owned) compactionDiagnostics.mountsOwned += 1;
			else compactionDiagnostics.mountsUnwrapped += 1;
			if (!owned) ctx.logger.error("model-switch: the active compaction service is not the wrapped engine; manual /compact cannot follow group routes");
		} catch {}
		return fiber;
	}
	ctx.logger.error(`model-switch: the compaction engine mounted with ${label} but never activated; unloading it so the next settings change retries`);
	try {
		await fiber.dispose();
	} catch (cause) {
		ctx.logger.error("model-switch: failed to unload the unactivated compaction engine");
		ctx.logger.error(cause);
	}
}
/**
* Dispose the live engine, keeping the ledger clean for the next mount.
* @param ctx - this row's context.
* @param state - the row's reconcile ledger.
*/
async function disposeEngine(ctx, state) {
	const previous = state.engine;
	state.engine = void 0;
	if (!previous) return;
	try {
		await previous.dispose();
	} catch (cause) {
		ctx.logger.error("model-switch: failed to dispose the previous compaction engine");
		ctx.logger.error(cause);
	}
}
/**
* Reconcile one compaction mount: remount only when the composed config changed.
*
* A settings change that leaves the composed config identical — every session
* naming, subagent, or provider-group save — returns after the signature check,
* so the engine is never unloaded for settings it does not read. A mount that
* fails to activate stays unmounted with an explicit error and the next settings
* change retries with a fresh read.
* @param ctx - this row's context.
* @param state - the row's reconcile ledger.
*/
async function runReconcile(ctx, state) {
	const entry = officialCompactionEntry(ctx.get("loader", false));
	if (!entry) {
		if (!state.missingRow) {
			state.missingRow = true;
			ctx.logger.info("model-switch: no official compaction-basic row in this profile; the compaction engine stays unmounted");
		}
		return;
	}
	state.missingRow = false;
	const config = composeCompactionConfig(effectiveCompactionConfig(forwardedConfig(entry), thresholdOverridesOf(ctx)), currentCompactionRoute(ctx));
	const signature = JSON.stringify(config);
	if (state.signature === signature && state.engine) return;
	await disposeEngine(ctx, state);
	state.signature = signature;
	const fiber = await mountEngine(ctx, config, "the configured summarization route");
	if (fiber) {
		state.engine = fiber;
		state.lastMountAt = Date.now();
		ctx.logger.info(`model-switch: compaction engine mounted (${recordMount(compactionMountTelemetry, state.lastMountAt)})`);
		return;
	}
	ctx.logger.error("model-switch: compaction engine is unmounted; /compact and automatic compaction are unavailable until settings change");
}
/**
* Queue one reconcile behind the row's serialized chain, absorbing failures.
* @param ctx - this row's context.
* @param state - the row's reconcile ledger.
* @param coalesce - collapse a burst of triggers into the single pass that reads the settled settings.
* @returns The chain tail; never rejects.
*/
function scheduleReconcile(ctx, state, coalesce) {
	if (coalesce) {
		if (state.queued) return state.chain;
		state.queued = true;
	}
	state.chain = state.chain.then(async () => {
		state.queued = false;
		await runReconcile(ctx, state);
	}).catch((cause) => {
		state.queued = false;
		ctx.logger.error("model-switch: compaction engine reconcile failed");
		ctx.logger.error(cause);
	});
	return state.chain;
}
/**
* Mount the Model Switch compaction engine for this profile.
*
* Installs a sibling row that replaces the official compaction-basic engine
* with the same package under the configurable summarization route. Host
* settings and the loader are read structurally so a disabled `model-switch`
* row leaves official compaction untouched. Reconciles run on
* `model-switch/settings-update` (emitted by the host at construction, on
* volatile commits, and on ordinary saves) and read the settled settings, so one
* save costs at most one remount; the listener is global so instances of this
* row inside agent-preset realms still hear the host row's emission. The initial
* reconcile is awaited so `/compact` resolves the service as soon as this row
* completes.
* @param ctx - this row's context.
*/
async function apply(ctx) {
	const state = {
		chain: Promise.resolve(),
		queued: false,
		signature: null,
		engine: void 0,
		missingRow: false,
		lastMountAt: 0,
		deferredRemounts: 0
	};
	ctx.on("model-switch/settings-update", () => {
		scheduleReconcile(ctx, state, true);
	}, { global: true });
	await scheduleReconcile(ctx, state, false);
}
//#endregion
export { sessionBoundEngine as A, inject as C, recordMount as D, officialCompactionEntry as E, autoHeadroomPolicy as F, planEffectiveContext as I, resolveEnginePolicy as L, shrinkRefusalOf as M, shrinkRetryCapOf as N, remountDelayOf as O, thresholdOverridesOf as P, forwardedConfig as S, name as T, compactionRouteOf as _, MountTimeoutError as a, effectiveCompactionConfig as b, SHRINK_RETRY_MIN_CAP as c, apply as d, awaitMount as f, compactionMountTelemetry as g, compactionLlm as h, MOUNT_TIMEOUT_MS as i, sessionIdOfAgent as j, resolveSessionCompactionRoute as k, SHRINK_RETRY_MIN_SHADOWED as l, compactionDiagnostics as m, MIN_SUMMARY_TOKENS as n, OFFICIAL_HEADROOM_TOKENS as o, boundCompactionRoute as p, MOUNT_COOLDOWN_MS as r, SHRINK_RETRY_FRAMING_TOKENS as s, MIN_HEADROOM_TOKENS as t, SHRINK_RETRY_RATIO as u, compactionScope as v, isWrappedCompactionEngine as w, engineActive as x, composeCompactionConfig as y };
