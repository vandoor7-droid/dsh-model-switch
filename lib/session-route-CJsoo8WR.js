//#region lib/types/provider-group.js
/**
* Provider configuration groups: per-provider presets for the compaction,
* auto-review, session-naming, subagent, memory-distillation, vision, and Timeline
* report routes.
*
* A group is a DERIVED policy, not a write: `src/session-route.ts` resolves the
* routes one session should use from its own provider plus this stored table, so
* switching a session's provider never rewrites deployment-wide settings and two
* sessions on different providers cannot overwrite each other. The field names
* below are the flat settings field names a group pins, which keeps the stored
* shape identical across releases.
*
* All functions here are pure and never throw on malformed storage.
*/
const ROUTE_FIELDS$1 = Object.freeze([
	"compactProvider",
	"compactModel",
	"autoReviewProvider",
	"autoReviewModel",
	"subagentProvider",
	"subagentModel",
	"subagentReasoningEffort",
	"titleProvider",
	"titleModel",
	"memoryProvider",
	"memoryModel",
	"memoryReasoningEffort",
	"visionProvider",
	"visionModel",
	"timelineReportProvider",
	"timelineReportModel",
	"timelineReportReasoningEffort"
]);
/** Own data property, so a literal '__proto__' provider id can never touch a prototype. */
function setKey(target, key, value) {
	Object.defineProperty(target, key, {
		value,
		enumerable: true,
		writable: true,
		configurable: true
	});
}
/** A non-blank string. Blank values behave exactly like an absent field. */
function present$2(value) {
	return typeof value === "string" && value.trim() !== "";
}
/** Normalize one raw entry to its owning provider, group identity and route view; undefined for non-object junk. */
function normalizeEntry$1(value) {
	if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
	const source = value;
	const group = {};
	for (const field of ROUTE_FIELDS$1) {
		const item = source[field];
		if (present$2(item)) group[field] = item;
	}
	return {
		provider: present$2(source.provider) ? source.provider : "",
		groupId: present$2(source.groupId) ? source.groupId : "",
		label: present$2(source.label) ? source.label : "",
		group
	};
}
/**
* Strip a raw stored value to well-formed groups; never throws. Both storage
* shapes are accepted: the stored entry array (keys live in each entry's
* `provider` field) and a hand-written provider → routes map (keys are the
* providers). All-empty entries stay: they pin a provider to every default.
* `-vision` twin groups fold into their base provider (see {@link foldTwinGroups}).
*/
function normalizeProviderGroups(raw) {
	const groups = {};
	const absorb = (provider, group, groupId) => {
		if (provider === "" || groupId !== "") return;
		setKey(groups, provider, group);
	};
	if (Array.isArray(raw)) for (const entry of raw) {
		const view = normalizeEntry$1(entry);
		if (view === void 0) continue;
		absorb(view.provider, view.group, view.groupId);
	}
	else if (raw !== null && typeof raw === "object") for (const [key, value] of Object.entries(raw)) {
		if (key.trim() === "") continue;
		const view = normalizeEntry$1(value);
		if (view === void 0) continue;
		absorb(key, view.group, "");
	}
	return foldTwinGroups(groups);
}
/**
* The additional groups a provider carries, keyed by group id.
*
* Reads the same stored array as {@link normalizeProviderGroups}: entries with a
* non-blank `groupId` land here, entries without one stay in the default map.
* Never throws on malformed storage.
* @param raw - the volatile `providerGroups` setting, in either storage shape.
* @returns provider → group id → extra group; empty when none are stored.
*/
function normalizeProviderGroupExtras(raw) {
	const buckets = {};
	const absorb = (provider, view) => {
		if (provider === "" || view.groupId === "") return;
		const bucket = buckets[provider] ?? (buckets[provider] = {});
		if (Object.prototype.hasOwnProperty.call(bucket, view.groupId)) return;
		setKey(bucket, view.groupId, {
			group: view.group,
			label: view.label
		});
	};
	if (Array.isArray(raw)) for (const entry of raw) {
		const view = normalizeEntry$1(entry);
		if (view === void 0) continue;
		absorb(view.provider, view);
	}
	return buckets;
}
/**
* The base provider id a dsh-vision-router twin route resolves to.
*
* dsh-vision-router materializes a `${provider}-vision` twin route for every
* enabled text provider (its own sync skips ids ending in `-vision`), and a
* session with vision on runs on that twin. Groups are keyed by the base
* provider: one group per provider whether vision is on or off.
* @param provider - the provider id a session or the deployment default names.
* @returns the base id (one trailing `-vision` stripped when the rest is non-empty), else the input unchanged.
*/
function canonicalGroupProvider(provider) {
	if (!provider.endsWith("-vision")) return provider;
	const base = provider.slice(0, -7);
	return base === "" ? provider : base;
}
/**
* Fold `-vision` twin groups into their base provider (read-side merge).
*
* A session with vision on keys its provider as `${base}-vision`, so a group
* saved under that twin id belongs to the same provider. The base entry wins
* on conflicts, the twin fills only fields the base leaves empty, and a twin
* without a base entry is rekeyed to its base. Storage converges on the next
* save, which re-emits entries from this normalized view.
*/
function foldTwinGroups(groups) {
	const source = new Map(Object.entries(groups).map(([key, value]) => [key, value]));
	for (const [key, twin] of source) {
		const base = canonicalGroupProvider(key);
		if (base === key) continue;
		const existing = source.get(base);
		if (existing === void 0) source.set(base, twin);
		else for (const field of ROUTE_FIELDS$1) if (existing[field] === void 0 && twin[field] !== void 0) existing[field] = twin[field];
		source.delete(key);
	}
	const folded = {};
	for (const [key, value] of source) setKey(folded, key, value);
	return folded;
}
/**
* The saved group for a provider, resolving a vision twin to its base first.
*
* The base key wins over the raw twin key, which is what merges a twin group
* into its base; the raw key stays as a fallback so a group saved under a
* twin-only key still resolves before the stored entry is folded.
* @param groups - the normalized provider → group map.
* @param provider - the provider a session runs on or the deployment default names.
* @returns the normalized group, or undefined when neither key has one.
*/
function groupOfCanonical(groups, provider) {
	if (groups === void 0 || provider.trim() === "") return void 0;
	const canonical = canonicalGroupProvider(provider);
	if (canonical !== provider && Object.prototype.hasOwnProperty.call(groups, canonical)) return groups[canonical];
	if (Object.prototype.hasOwnProperty.call(groups, provider)) return groups[provider];
}
/**
* Trim a proposed group id; anything but a string becomes ''.
* @param raw - the untrusted input value.
* @returns the trimmed id, or '' when nothing usable was typed.
*/
function normalizeGroupId(raw) {
	return typeof raw === "string" ? raw.trim() : "";
}
/** Flat settings fields one group's capability routes carry; the frozen list plus the report route. */
const ROUTE_FIELDS = Object.freeze([
	"compactProvider",
	"compactModel",
	"autoReviewProvider",
	"autoReviewModel",
	"subagentProvider",
	"subagentModel",
	"subagentReasoningEffort",
	"titleProvider",
	"titleModel",
	"memoryProvider",
	"memoryModel",
	"memoryReasoningEffort",
	"visionProvider",
	"visionModel",
	...[
		"timelineReportProvider",
		"timelineReportModel",
		"timelineReportReasoningEffort"
	]
]);
/**
* Group ids ending in this suffix are refused: a group provider route is
* `ms-<groupId>`, and dsh-vision-router appends `-vision` to every text
* provider it wraps, so `ms-foo-vision` would otherwise be ambiguous between
* "group foo, vision twin" and "group foo-vision".
*/
const RESERVED_ID_SUFFIX = "-vision";
/** A non-blank string. Blank values behave exactly like an absent field. */
function present$1(value) {
	return typeof value === "string" && value.trim() !== "";
}
/** A positive safe integer, the only shape an override may take. */
function positiveInteger$1(value) {
	return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}
/** Whether one id is usable as a global group id. */
function usableGroupId(id) {
	if (id === "" || id.length > 32) return false;
	if (!/^[A-Za-z0-9_-]+$/.test(id)) return false;
	return !id.toLowerCase().endsWith(RESERVED_ID_SUFFIX);
}
/** Normalize one raw entry; undefined for anything that is not a usable group. */
function normalizeEntry(value) {
	if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
	const source = value;
	const groupId = normalizeGroupId(source["groupId"]);
	if (!usableGroupId(groupId)) return void 0;
	const routes = {};
	for (const field of ROUTE_FIELDS) {
		const item = source[field];
		if (present$1(item)) routes[field] = item;
	}
	const mainProvider = present$1(source["mainProvider"]) ? source["mainProvider"] : "";
	const mainModel = present$1(source["mainModel"]) ? source["mainModel"] : "";
	const mainEffort = present$1(source["mainReasoningEffort"]) ? source["mainReasoningEffort"] : "";
	const main = mainProvider === "" || mainModel === "" ? void 0 : mainEffort === "" ? {
		provider: mainProvider,
		model: mainModel
	} : {
		provider: mainProvider,
		model: mainModel,
		reasoningEffort: mainEffort
	};
	const label = present$1(source["label"]) ? source["label"] : "";
	const contextWindow = source["contextWindow"];
	const maxOutputTokens = source["maxOutputTokens"];
	return {
		groupId,
		label,
		main,
		routes,
		...positiveInteger$1(contextWindow) ? { contextWindow } : {},
		...positiveInteger$1(maxOutputTokens) ? { maxOutputTokens } : {}
	};
}
/**
* Strip a raw stored value to well-formed groups, in stored order.
*
* Entries without a usable id are dropped rather than repaired: a group id
* names a provider route, so a malformed one must never reach the registry.
* The first entry wins when an id repeats.
*/
function normalizeConfigGroups(raw) {
	if (!Array.isArray(raw)) return [];
	const groups = [];
	const seen = /* @__PURE__ */ new Set();
	for (const entry of raw) {
		const group = normalizeEntry(entry);
		if (group === void 0 || seen.has(group.groupId)) continue;
		seen.add(group.groupId);
		groups.push(group);
	}
	return groups;
}
/** One group by id; undefined when no such group is configured. */
function configGroupOf(groups, groupId) {
	if (groups === void 0) return void 0;
	const id = normalizeGroupId(groupId);
	return id === "" ? void 0 : groups.find((group) => group.groupId === id);
}
/** Normalize one raw state entry; undefined for anything unusable. */
function normalizeStateEntry(value) {
	if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
	const source = value;
	const session = present$1(source["session"]) ? source["session"].trim() : "";
	if (session === "") return void 0;
	const groupId = present$1(source["groupId"]) ? source["groupId"].trim() : "";
	const homeProvider = present$1(source["homeProvider"]) ? source["homeProvider"] : "";
	const homeModel = present$1(source["homeModel"]) ? source["homeModel"] : "";
	const homeEffort = present$1(source["homeReasoningEffort"]) ? source["homeReasoningEffort"] : "";
	const home = homeProvider === "" || homeModel === "" ? void 0 : homeEffort === "" ? {
		provider: homeProvider,
		model: homeModel
	} : {
		provider: homeProvider,
		model: homeModel,
		reasoningEffort: homeEffort
	};
	if (groupId === "" && home === void 0) return void 0;
	return {
		session,
		state: home === void 0 ? { groupId } : {
			groupId,
			home
		}
	};
}
/**
* Strip raw session states to well-formed entries, keyed by session id; the
* last entry wins when a session repeats. Never throws.
*/
function normalizeSessionGroupState(raw) {
	const states = {};
	if (!Array.isArray(raw)) return states;
	for (const entry of raw) {
		const view = normalizeStateEntry(entry);
		if (view === void 0) continue;
		Object.defineProperty(states, view.session, {
			value: view.state,
			enumerable: true,
			writable: true,
			configurable: true
		});
	}
	return states;
}
/** One well-formed stored entry. */
function storedEntryOf(view) {
	return {
		session: view.session,
		groupId: view.state.groupId,
		homeProvider: view.state.home?.provider ?? "",
		homeModel: view.state.home?.model ?? "",
		homeReasoningEffort: view.state.home?.reasoningEffort ?? ""
	};
}
/**
* One session's state list without that session, home included: what releasing
* a session's stored group does. Every other session keeps its order, and the
* input is never mutated.
*/
function dropSessionGroupState(raw, session) {
	const id = typeof session === "string" ? session.trim() : "";
	const kept = [];
	if (Array.isArray(raw)) for (const entry of raw) {
		const view = normalizeStateEntry(entry);
		if (view === void 0 || view.session === id) continue;
		kept.push(storedEntryOf(view));
	}
	return kept.length > 256 ? kept.slice(-256) : kept;
}
/** Suffix dsh-vision-router appends to a text provider it wraps. */
const VISION_TWIN_SUFFIX = "-vision";
/** compaction-basic's own retention fraction, used when a policy names neither retention form. */
const ENGINE_RETAIN_RATIO = .16;
/** The provider route one group materializes as. */
function twinRouteOf(groupId) {
	return "ms-" + groupId.trim();
}
/**
* The group id a provider route belongs to, or undefined for a real provider.
*
* One trailing `-vision` is folded first, so a vision twin of a group route
* resolves to the same group. Group ids ending in `-vision` are refused by
* `validateConfigGroupId`, which keeps this mapping unambiguous.
*/
function groupIdOfTwinRoute(provider) {
	const raw = typeof provider === "string" ? provider.trim() : "";
	if (raw === "") return void 0;
	const folded = raw.endsWith(VISION_TWIN_SUFFIX) ? raw.slice(0, -7) : raw;
	if (!folded.startsWith("ms-")) return void 0;
	const id = folded.slice(3);
	return id === "" ? void 0 : id;
}
/**
* Output caps by effective window, largest window first.
*
* A window below the smallest tier has no tier of its own; it is capped by the
* engine-safe bound alone, which is always the tighter number there.
*/
const OUTPUT_TIERS = Object.freeze([
	Object.freeze({
		minWindow: 5e5,
		maxOutput: 131072
	}),
	Object.freeze({
		minWindow: 256e3,
		maxOutput: 65536
	}),
	Object.freeze({
		minWindow: 16e4,
		maxOutput: 32768
	}),
	Object.freeze({
		minWindow: 1e5,
		maxOutput: 16384
	})
]);
/** The tiered output cap for one window; undefined below the smallest tier. */
function outputTierFor(window) {
	if (!Number.isSafeInteger(window) || window <= 0) return void 0;
	for (const tier of OUTPUT_TIERS) if (window >= tier.minWindow) return tier.maxOutput;
}
/**
* The largest output reservation that keeps every `resolveCompactSpec`
* invariant at one window, or a non-positive number when none does.
*
* With message budget `m = W - reserved` the engine needs `m - headroom > 0`
* and `retain < threshold`, where `threshold = floor(min(W * ratio, m -
* headroom))` and `retain` is the absolute cap or `floor(m * retainRatio)`.
* The absolute form needs `m >= headroom + retain + 1`; the ratio form needs
* `floor(m * r) <= floor(m - headroom) - 1`, which `m >= ceil((headroom + 1)
* / (1 - r))` guarantees. Callers still verify the priced threshold, because
* the window-fraction side of the threshold is not a function of `m` alone.
*/
function engineSafeMaxOutput(window, policy) {
	if (!Number.isSafeInteger(window) || window <= 0) return 0;
	const headroom = Math.max(0, Math.floor(policy.headroomTokens));
	if (policy.wholeWindowPressure === true) {
		const threshold = Math.floor(Math.min(window * policy.thresholdRatio, window - headroom));
		if (threshold <= 0) return 0;
		if (policy.retainTail === false) return window - 1;
		if (policy.retainTokens !== void 0) return policy.retainTokens < threshold ? window - 1 : 0;
		return window - 1;
	}
	if (policy.retainTokens !== void 0) {
		const retain = Math.max(0, Math.floor(policy.retainTokens));
		if (retain >= Math.floor(window * policy.thresholdRatio)) return 0;
		return window - (headroom + retain + 1);
	}
	const ratio = policy.retainRatio ?? ENGINE_RETAIN_RATIO;
	if (!(ratio >= 0) || ratio >= policy.thresholdRatio) return 0;
	return window - Math.ceil((headroom + 1) / (1 - ratio));
}
/**
* The threshold the engine prices for one window and output reservation, or
* undefined when any invariant fails — the same refusal the engine raises as
* `TargetPressureConfigError`.
*/
function engineThresholdFor(window, reserved, policy) {
	if (!Number.isSafeInteger(window) || window <= 0) return void 0;
	if (!Number.isSafeInteger(reserved) || reserved < 0) return void 0;
	const messageBudget = window - reserved;
	if (messageBudget <= 0) return void 0;
	const pressureBudget = (policy.wholeWindowPressure === true ? window : messageBudget) - Math.max(0, Math.floor(policy.headroomTokens));
	if (pressureBudget <= 0) return void 0;
	const thresholdTokens = Math.floor(Math.min(window * policy.thresholdRatio, pressureBudget));
	if (!Number.isFinite(thresholdTokens) || thresholdTokens <= 0) return void 0;
	const retainTokens = policy.wholeWindowPressure === true && policy.retainTail === false ? 0 : policy.retainTokens !== void 0 ? Math.max(0, Math.floor(policy.retainTokens)) : Math.floor(messageBudget * (policy.retainRatio ?? ENGINE_RETAIN_RATIO));
	if (!Number.isFinite(retainTokens) || retainTokens >= thresholdTokens) return void 0;
	return thresholdTokens;
}
/** A positive safe integer, the only shape a capacity may take. */
function positiveInteger(value) {
	return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}
/**
* Derive what a group route declares for its main model.
*
* The window is the explicit override or `min(source main window, group
* compaction window)`; a group that narrows nothing needs no route of its own
* and reports why. The output cap is the smallest of the tier, the source
* model's own cap and the engine-safe bound, so a route never claims more
* output than its source has and never leaves the engine a budget it would
* reject.
*/
function deriveTwinCapacity(input) {
	const main = input.main;
	if (main === void 0 || !positiveInteger(main.contextWindow)) return {
		kind: "kept",
		reason: "no-main-capacity"
	};
	let window;
	if (input.contextWindow !== void 0) {
		if (!positiveInteger(input.contextWindow)) return {
			kind: "kept",
			reason: "invalid-override"
		};
		if (input.contextWindow > main.contextWindow) return {
			kind: "kept",
			reason: "override-exceeds-source"
		};
		window = input.contextWindow;
	} else {
		const compact = input.compact;
		if (compact === void 0 || !positiveInteger(compact.contextWindow)) return {
			kind: "kept",
			reason: "no-compact-capacity"
		};
		window = Math.min(main.contextWindow, compact.contextWindow);
	}
	if (window >= main.contextWindow) return {
		kind: "kept",
		reason: "not-smaller"
	};
	const safe = engineSafeMaxOutput(window, input.policy);
	if (safe <= 0) return {
		kind: "kept",
		reason: "no-safe-output"
	};
	const caps = [safe];
	const tier = outputTierFor(window);
	if (tier !== void 0) caps.push(tier);
	if (positiveInteger(main.reservedCompletionTokens)) caps.push(main.reservedCompletionTokens);
	if (input.maxOutputTokens !== void 0) {
		if (!positiveInteger(input.maxOutputTokens)) return {
			kind: "kept",
			reason: "invalid-override"
		};
		caps.push(input.maxOutputTokens);
	}
	const maxOutput = Math.min(...caps);
	if (maxOutput <= 0) return {
		kind: "kept",
		reason: "no-safe-output"
	};
	const thresholdTokens = engineThresholdFor(window, maxOutput, input.policy);
	if (thresholdTokens === void 0) return {
		kind: "kept",
		reason: "no-safe-output"
	};
	return {
		kind: "narrowed",
		capacity: {
			contextWindow: window,
			maxOutput,
			thresholdTokens
		}
	};
}
//#endregion
//#region lib/types/group-pick-policy.js
/**
* Whether a routes-only group still belongs to the supplier this session runs.
*
* The stored home provider is the ordinary provider the session ran before it
* entered the group. A blank home (a cold session that never ran) keeps the
* group; otherwise only that same supplier keeps it selected. Switching the
* main model to another supplier leaves the group immediately, before the
* release write has landed.
* @param state - the session's stored group state, when it has one.
* @param provider - the provider the session is running or about to run.
* @returns whether the routes-only group still applies.
*/
function routesOnlyGroupApplies(state, provider) {
	const home = (state?.home?.provider ?? "").trim();
	const current = (provider ?? "").trim();
	return home === "" || current === "" || home === current;
}
function shouldReleaseGroupOnPick(state, group, nextProvider) {
	if (state === void 0 || state.groupId === "") return false;
	if (group !== void 0 && group.main !== void 0) return true;
	const home = state.home?.provider ?? "";
	const next = nextProvider.trim();
	return home !== "" && next !== "" && next !== home;
}
//#endregion
//#region lib/types/session-route.js
/**
* Per-session capability route derivation.
*
* Model Switch stores one deployment-wide route per capability (the flat
* settings fields) plus, per provider, a saved provider group. Nothing is
* written when a session changes provider: this module DERIVES the route a
* capability should use for one session from (a) the session's own provider and
* (b) the stored group table. Two sessions on different providers therefore
* resolve independently, and no session's actions rewrite another session's
* route.
*
* The session's provider is read from durable, official state in this order:
* the `modelSelection` session projection (`pending` before `lastUsed`, so a
* selection the user just made counts), then the latest logged request-context
* route, then the latest `request/header` route. Every read is optional: a
* session with no observable provider, an unregistered projection, or a
* profile without the projection package all resolve to the deployment default,
* which is exactly the pre-derivation behavior.
*
* All functions are pure except the readers, which never throw and never write.
*/
/** Flat deployment-default fields per capability, in group-storage field names. */
const CAPABILITY_FIELDS = Object.freeze({
	compaction: {
		provider: "compactProvider",
		model: "compactModel"
	},
	autoReview: {
		provider: "autoReviewProvider",
		model: "autoReviewModel"
	},
	title: {
		provider: "titleProvider",
		model: "titleModel"
	},
	subagent: {
		provider: "subagentProvider",
		model: "subagentModel"
	},
	memory: {
		provider: "memoryProvider",
		model: "memoryModel"
	},
	timelineReport: {
		provider: "timelineReportProvider",
		model: "timelineReportModel"
	},
	vision: {
		provider: "visionProvider",
		model: "visionModel"
	}
});
/** A non-blank string; blank values behave exactly like an absent field. */
function present(value) {
	return typeof value === "string" && value.trim() !== "";
}
/** Read one capability's pair from a flat route record; undefined unless both halves are present. */
function pairOf(source, fields) {
	if (source === void 0) return void 0;
	const record = source;
	const provider = record[fields.provider];
	const model = record[fields.model];
	if (!present(provider) || !present(model)) return void 0;
	return {
		provider,
		model
	};
}
/**
* The deployment-wide route for one capability: the flat settings pair.
* @param settings - live Model Switch settings; undefined means none are reachable.
* @param capability - capability whose flat pair is read.
* @returns The complete pair, or undefined when the capability stays at its official/derived default.
*/
function deploymentRoute(settings, capability) {
	return pairOf(settings, CAPABILITY_FIELDS[capability]);
}
/**
* The distillation route one deployment should use.
*
* Distillation is a background pipeline with no session of its own, so a caller
* without a session resolves through the deployment default provider (the
* provider the profile starts sessions on). A caller that knows the session
* passes both: the session's group then outranks that provider's default group,
* which is what makes the dialog group switch move the distillation route. A
* group without a memory pin falls back to the flat memory pair; an empty pair
* leaves the memory plugin at its own default. The reasoning effort rides the
* same layering: the group's effort, else the flat effort, else the memory
* plugin's own auto resolution.
* @param settings - live Model Switch settings.
* @param provider - the session's provider (or the deployment default, without a session).
* @param sessionId - the session whose stored group should win, when known.
* @returns The complete route, or undefined when nothing is pinned.
*/
function memoryRouteOf(settings, provider, sessionId) {
	const group = groupRoute(settings, provider, "memory", sessionId);
	if (group !== void 0) {
		const effort = sessionGroupOf(settings, provider, sessionId)?.memoryReasoningEffort;
		return present(effort) ? {
			...group,
			reasoningEffort: effort
		} : group;
	}
	const flat = deploymentRoute(settings, "memory");
	if (flat === void 0) return void 0;
	const flatEffort = settings?.memoryReasoningEffort;
	return present(flatEffort) ? {
		...flat,
		reasoningEffort: flatEffort
	} : flat;
}
/**
* The distillation route one explicit group asks for.
*
* A dialog switch names the group outright, which outranks any stored session
* state: the pick has to move the route even when the state write has not
* reached the Host yet, or the two seats disagree for as long as that write
* takes. A group without a memory pin falls back to the provider's default
* group (and then the flat pair), exactly like the session form.
* @param settings - live Model Switch settings.
* @param groupId - the group named by the switch; `''` asks for the default group.
* @param provider - the provider that session runs, when one is observable.
* @returns The complete route, or undefined when nothing is pinned.
*/
function memoryRouteForGroup(settings, groupId, provider) {
	const group = groupId === "" ? void 0 : configGroupOf(settings?.configGroups, groupId);
	const pair = group === void 0 ? void 0 : pairOf(group.routes, CAPABILITY_FIELDS.memory);
	if (pair !== void 0) {
		const effort = group?.routes.memoryReasoningEffort;
		return present(effort) ? {
			...pair,
			reasoningEffort: effort
		} : pair;
	}
	return memoryRouteOf(settings, provider);
}
/**
* The vision backend route one deployment should use.
*
* dsh-vision-router's backend chain is deployment-wide with no session of its
* own, so the group key is the deployment default provider — the same key the
* memory route uses. A provider without a group falls back to the flat vision
* pair; an empty pair leaves the vision plugin on its own chain.
* @param settings - live Model Switch settings.
* @param provider - the deployment default provider, when one is observable.
* @returns The complete pair, or undefined when nothing is pinned.
*/
function visionRouteOf(settings, provider) {
	return groupRoute(settings, provider, "vision") ?? deploymentRoute(settings, "vision");
}
/**
* The route a subagent spawn should use for one parent-session provider.
*
* A saved group for that provider pins the spawn; otherwise the flat Subagent
* card pins it, but only in `fixed` mode — `follow-main` IS the official inherit
* path, expressed by leaving the request untouched rather than by naming it.
* @param settings - live Model Switch settings.
* @param provider - the delegating session's provider, when one is observable.
* @returns The complete route, or undefined for official inherit.
*/
function subagentRouteOf(settings, provider, sessionId) {
	const group = groupRoute(settings, provider, "subagent", sessionId);
	if (group !== void 0) {
		const effort = sessionGroupOf(settings, provider, sessionId)?.subagentReasoningEffort;
		return present(effort) ? {
			...group,
			reasoningEffort: effort
		} : group;
	}
	if (settings?.subagentMode !== "fixed") return void 0;
	const fixed = deploymentRoute(settings, "subagent");
	if (fixed === void 0) return void 0;
	return present(settings.subagentReasoningEffort) ? {
		...fixed,
		reasoningEffort: settings.subagentReasoningEffort
	} : fixed;
}
/**
* One provider's saved route for one capability.
* @param settings - live Model Switch settings carrying the group table.
* @param provider - the session's provider; blank or unknown resolves to undefined.
* @param capability - capability whose group pin is read.
* @returns The complete group pair, or undefined when the group pins nothing here.
*/
function groupRoute(settings, provider, capability, sessionId) {
	return pairOf(sessionGroupOf(settings, provider, sessionId), CAPABILITY_FIELDS[capability]);
}
/**
* Title routing may observe only the real supplier when an older host folds a
* twin selection into its logged request header. The stored full group's main
* supplier is then additional public evidence that this session still runs it.
* Routes-only groups keep the stricter ownership rule in sessionGroupOf.
*/
function titleGroupRouteOf(settings, provider, sessionId) {
	const observed = provider ?? "";
	const twin = groupIdOfTwinRoute(observed);
	if (twin !== void 0) {
		const route = pairOf(configGroupOf(settings?.configGroups, twin)?.routes, CAPABILITY_FIELDS.title);
		return route === void 0 ? void 0 : {
			route,
			groupId: twin
		};
	}
	if (present(observed) && sessionId !== void 0) {
		const state = settings?.sessionGroupState?.[sessionId];
		const group = state === void 0 || state.groupId === "" ? void 0 : configGroupOf(settings?.configGroups, state.groupId);
		if (group?.main !== void 0 && group.main.provider === observed) {
			const route = pairOf(group.routes, CAPABILITY_FIELDS.title);
			if (route !== void 0) return {
				route,
				groupId: group.groupId
			};
		}
	}
	const route = groupRoute(settings, provider, "title", sessionId);
	if (route === void 0) return void 0;
	const state = sessionId === void 0 ? void 0 : settings?.sessionGroupState?.[sessionId];
	return state?.groupId === void 0 ? {
		route,
		groupId: "provider-default"
	} : {
		route,
		groupId: state.groupId
	};
}
/**
* The group a session actually runs.
*
* The session's provider decides it: a group route (`ms-<groupId>`) names its
* global group, and any real provider resolves that provider's single default
* group. The stored state only fills the two cases the provider cannot answer:
* a caller that knows the session but not its provider (the reviewer request
* carries only the session id), and a group that pins no main model at all —
* entering such a group swaps capability routes and leaves the main model
* where it is.
* @param settings - live Model Switch settings.
* @param provider - the session's provider; blank means "not known".
* @param sessionId - the session whose stored state is read.
* @returns the resolved group, or undefined when nothing names one.
*/
function sessionGroupOf(settings, provider, sessionId) {
	const twinGroupId = groupIdOfTwinRoute(provider ?? "");
	if (twinGroupId !== void 0) return configGroupOf(settings?.configGroups, twinGroupId)?.routes;
	const state = sessionId === void 0 ? void 0 : settings?.sessionGroupState?.[sessionId];
	const group = state === void 0 || state.groupId === "" ? void 0 : configGroupOf(settings?.configGroups, state.groupId);
	if (!present(provider)) return group?.routes;
	if (group !== void 0 && group.main === void 0 && routesOnlyGroupApplies(state, provider)) return group.routes;
	return groupOfCanonical(settings?.providerGroups, provider);
}
/**
* The route one capability should use for one session.
*
* A saved provider group for the session's provider wins; otherwise the flat
* deployment default applies. An unknown session provider skips every group, so
* a session Model Switch cannot attribute keeps the deployment default.
* @param settings - live Model Switch settings.
* @param provider - the session's provider, when one is observable.
* @param capability - capability being resolved.
* @returns The complete pair, or undefined for the capability's official default.
*/
function resolveCapabilityRoute(settings, provider, capability, sessionId) {
	return groupRoute(settings, provider, capability, sessionId) ?? deploymentRoute(settings, capability);
}
/**
* The route one Timeline interval report should run on.
*
* Four layers, highest first: the global group the session actually runs, that
* provider's own default group, the deployment-wide report pair, then the
* conversation route (undefined). The second layer is what a session outside any
* group receives, which is why an ordinary provider's group now reaches reports
* too — the group table is read for the provider a report is about to use, not
* only for the group routes this plugin registers adapters for.
*
* Only the pair is answered. The report's controls — reasoning effort, output
* budget — belong to the official Timeline row that builds the request, and this
* plugin never supplies them: a pin decides which model answers, nothing else.
* @param settings - live Model Switch settings.
* @param provider - the provider the report would otherwise use (the session's).
* @param sessionId - the session the report belongs to, when known.
* @returns The complete route, or undefined to keep the conversation route.
*/
function timelineReportRouteOf(settings, provider, sessionId) {
	const globalGroup = timelineReportGlobalGroup(settings, provider, sessionId);
	const fromGroup = pairOf(globalGroup?.routes, CAPABILITY_FIELDS.timelineReport);
	if (fromGroup !== void 0) return fromGroup;
	const groupProvider = globalGroup?.main?.provider ?? provider ?? "";
	const fromProvider = pairOf(groupOfCanonical(settings?.providerGroups, groupProvider), CAPABILITY_FIELDS.timelineReport);
	if (fromProvider !== void 0) return fromProvider;
	return deploymentRoute(settings, "timelineReport");
}
/**
* The global group whose report pin outranks everything for one session.
*
* Mirrors {@link sessionGroupOf}: a group route names its group outright, and a
* stored state only counts for a real provider when that group pins no main model
* (a stale state after the user moved the session by hand names no group).
* @param settings - live Model Switch settings.
* @param provider - the provider a report would otherwise use.
* @param sessionId - the session the report belongs to, when known.
* @returns The group, or undefined when no global group applies.
*/
function timelineReportGlobalGroup(settings, provider, sessionId) {
	const twinGroupId = groupIdOfTwinRoute(provider ?? "");
	if (twinGroupId !== void 0) return configGroupOf(settings?.configGroups, twinGroupId);
	if (sessionId === void 0) return void 0;
	const state = settings?.sessionGroupState?.[sessionId];
	if (state === void 0 || state.groupId === "") return void 0;
	const group = configGroupOf(settings?.configGroups, state.groupId);
	if (group?.main !== void 0) return void 0;
	return routesOnlyGroupApplies(state, provider) ? group : void 0;
}
/** Per-registry bindings, keyed by the registry object so one process registers once. */
const projectionBindings = /* @__PURE__ */ new WeakMap();
/**
* Whether a value is awaitable.
*
* Cordis registration results are callable thenables rather than native
* promises, so `instanceof Promise` would miss them.
* @param value - the value a registration returned.
* @returns whether awaiting it yields a result.
*/
function isThenable(value) {
	if (value === null || typeof value !== "object" && typeof value !== "function") return false;
	return typeof value.then === "function";
}
/**
* Load the durable model-selection definition from its owning package.
*
* The definition is the owner's own fold, so registering it joins the existing
* unit instead of defining a second one; the import stays optional because a
* profile that does not mount the owning package keeps the legacy read.
* @returns The definition, or undefined when no installed package exports one.
*/
async function loadModelSelectionDefinition() {
	try {
		const exported = await import("@deepseek-ai/dsh-agent");
		return exported["modelSelectionProjectionDefinition"] ?? exported["modelSelectionProjection"];
	} catch {
		return;
	}
}
/**
* Retain one handle for the model-selection projection of one registry.
*
* DSH deprecated `registry.stateOf(session, key)`: it answers nothing once no
* plugin holds the key and warns on first use. Registering the owner's own
* definition shares the unit (registrations are reference counted), so the
* retained handle reads the same fold the Agent writes. A host whose `register`
* is absent, not awaitable (an old disposer-shaped API), or that rejects keeps
* the deprecated read, so both are feature probes rather than requirements.
* @param registry - the `sessionProjections` service.
* @returns The binding; its `ready` settles once preparation finished.
*/
function bindingOf(registry) {
	const existing = projectionBindings.get(registry);
	if (existing !== void 0) return existing;
	const reader = registry;
	const binding = { ready: Promise.resolve(false) };
	projectionBindings.set(registry, binding);
	if (typeof reader.register !== "function") return binding;
	binding.ready = (async () => {
		try {
			const definition = await loadModelSelectionDefinition();
			if (definition === void 0) return false;
			const registration = reader.register(definition);
			if (!isThenable(registration)) return false;
			const handle = await registration;
			if (handle === null || typeof handle !== "object") return false;
			if (typeof handle.stateOf !== "function") return false;
			binding.handle = handle;
			return true;
		} catch {
			return false;
		}
	})();
	return binding;
}
/** Narrow one untrusted projection read to the shape this module reads. */
function asModelSelectionState(value) {
	if (value === null || typeof value !== "object") return void 0;
	return value;
}
/**
* Read the state of the durable model-selection projection.
*
* Prefers the retained handle and falls back to the deprecated registry-level
* read while preparation runs, or on a host that never had the handle API. Both
* faces are synchronous, so every caller keeps its synchronous contract; a
* profile without the projection package resolves to undefined, which callers
* already treat as "no observable provider".
* @param ctx - context that may expose `sessionProjections`.
* @param session - the session whose selection is read.
* @returns The projection state, or undefined when none is readable.
*/
function modelSelectionStateOf(ctx, session) {
	let registry;
	try {
		registry = ctx.get("sessionProjections", false);
	} catch {
		registry = void 0;
	}
	if (registry === void 0 || registry === null) return void 0;
	const binding = bindingOf(registry);
	if (binding.handle !== void 0) try {
		return asModelSelectionState(binding.handle.stateOf(session));
	} catch {
		return;
	}
	try {
		return asModelSelectionState(registry.stateOf?.(session, "modelSelection"));
	} catch {
		return;
	}
}
/**
* Start (or reuse) the handle registration behind {@link modelSelectionStateOf}.
*
* Callers may await this to install the handle before the first read; readers
* that do not await it simply keep using the deprecated face until it settles.
* @param ctx - context that may expose `sessionProjections`.
* @returns Whether a handle was retained once preparation settled.
*/
function prepareModelSelectionProjection(ctx) {
	let registry;
	try {
		registry = ctx.get("sessionProjections", false);
	} catch {
		registry = void 0;
	}
	if (registry === void 0 || registry === null) return Promise.resolve(false);
	return bindingOf(registry).ready;
}
/**
* Read the provider from the durable model-selection projection.
* @param ctx - context that may expose `sessionProjections`.
* @param session - the session whose selection is read.
* @returns The pending provider, else the last-used provider, else undefined.
*/
function projectionProvider(ctx, session) {
	const state = modelSelectionStateOf(ctx, session);
	if (state === void 0) return void 0;
	const next = state.pending ?? state.next ?? void 0;
	if (present(next?.provider)) return next.provider;
	if (present(state.lastUsed?.provider)) return state.lastUsed.provider;
}
/**
* The provider one session is using, from official durable state.
*
* Preferred source is the session's own model selection (it covers a switch the
* client has sent but no request has consumed yet); the logged request-context
* and request-header routes cover profiles without the projection package and
* replayed sessions that never emitted a selection.
* @param ctx - context used for the optional projection read.
* @param session - the session to resolve; undefined resolves to undefined.
* @returns The provider, or undefined when nothing durable names one.
*/
function sessionProviderOf(ctx, session, fallbackProvider) {
	const fallback = present(fallbackProvider) ? fallbackProvider.trim() : void 0;
	if (session === void 0) return fallback;
	const selected = projectionProvider(ctx, session);
	if (selected !== void 0) return selected;
	try {
		const context = session.requestContext?.()?.provider;
		if (present(context)) return context;
	} catch {}
	try {
		const header = session.requestHeader?.()?.config?.provider;
		if (present(header)) return header;
	} catch {}
	return fallback;
}
/**
* The subagent route one exact session's spawns should use.
* @param ctx - context used for the optional session reads.
* @param session - the delegating session; undefined keeps official inherit.
* @param settings - live Model Switch settings.
* @returns The complete route, or undefined for official inherit.
*/
function sessionSubagentRouteOf(ctx, session, settings) {
	return subagentRouteOf(settings, sessionProviderOf(ctx, session), session?.id);
}
//#endregion
export { normalizeProviderGroupExtras as C, canonicalGroupProvider as S, twinRouteOf as _, modelSelectionStateOf as a, normalizeConfigGroups as b, sessionProviderOf as c, titleGroupRouteOf as d, visionRouteOf as f, groupIdOfTwinRoute as g, deriveTwinCapacity as h, memoryRouteOf as i, sessionSubagentRouteOf as l, shouldReleaseGroupOnPick as m, groupRoute as n, prepareModelSelectionProjection as o, routesOnlyGroupApplies as p, memoryRouteForGroup as r, resolveCapabilityRoute as s, deploymentRoute as t, timelineReportRouteOf as u, configGroupOf as v, normalizeProviderGroups as w, normalizeSessionGroupState as x, dropSessionGroupState as y };
