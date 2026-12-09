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
* The rule is deliberately conservative:
*
* - either side missing a capacity means *no* narrowing, because the official
*   engine raises its own `TargetPressureConfigError` and inventing a number
*   here would hide that contract;
* - a narrowing that would leave no positive message or pressure budget is
*   refused, because `resolveCompactSpec` throws on those and a silent
*   configuration failure is worse than an un-narrowed window;
* - equal or larger candidates never rewrite anything, so the default
*   `contextWindowSync: true` still leaves ordinary deployments byte-identical.
*
* @module
*/
/**
* Decide the effective context window for one routed target.
*
* @param main - the session's own route capacity.
* @param compact - the group's compaction model capacity.
* @param headroomTokens - the policy headroom the engine will subtract.
* @returns the narrowed window, or why the original one stands.
*/
function narrowContextWindow(main, compact, headroomTokens) {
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
	const messageBudget = candidate - Math.max(0, Math.floor(compact.reservedCompletionTokens ?? main.reservedCompletionTokens ?? 0));
	if (messageBudget <= 0) return {
		kind: "kept",
		reason: "no-message-budget"
	};
	if (messageBudget - Math.max(0, Math.floor(headroomTokens)) <= 0) return {
		kind: "kept",
		reason: "no-pressure-budget"
	};
	return {
		kind: "narrowed",
		contextWindow: candidate
	};
}
/** A positive safe integer, matching what the engine accepts for `contextWindow`. */
function positiveInteger(value) {
	return Number.isSafeInteger(value) && value > 0;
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
//#endregion
export { narrowContextWindow as n, applyNarrowing as t };
