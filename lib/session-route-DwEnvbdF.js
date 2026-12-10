//#region lib/types/provider-group.js
/**
* Provider configuration groups: per-provider presets for the compaction,
* auto-review, session-naming, subagent, memory-distillation, and vision routes.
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
	"visionModel"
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
function present$1(value) {
	return typeof value === "string" && value.trim() !== "";
}
/** Normalize one raw entry to its owning provider, group identity and route view; undefined for non-object junk. */
function normalizeEntry(value) {
	if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
	const source = value;
	const group = {};
	for (const field of ROUTE_FIELDS) {
		const item = source[field];
		if (present$1(item)) group[field] = item;
	}
	return {
		provider: present$1(source.provider) ? source.provider : "",
		groupId: present$1(source.groupId) ? source.groupId : "",
		label: present$1(source.label) ? source.label : "",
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
		const view = normalizeEntry(entry);
		if (view === void 0) continue;
		absorb(view.provider, view.group, view.groupId);
	}
	else if (raw !== null && typeof raw === "object") for (const [key, value] of Object.entries(raw)) {
		if (key.trim() === "") continue;
		const view = normalizeEntry(value);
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
		const view = normalizeEntry(entry);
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
		else for (const field of ROUTE_FIELDS) if (existing[field] === void 0 && twin[field] !== void 0) existing[field] = twin[field];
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
* One provider's group by id, falling back to that provider's default group.
*
* A blank or unknown id resolves the default, which is what makes an
* un-pinned session — and every session created before a switch — follow the
* provider's default group instead of failing.
* @param groups - the normalized provider → default group map.
* @param extras - the normalized provider → extra groups map.
* @param provider - the provider a session runs on.
* @param groupId - the group the session pinned; '' or unknown means default.
* @returns the resolved group, or undefined when the provider has none.
*/
function groupOfId(groups, extras, provider, groupId) {
	if (provider.trim() === "" || groupId.trim() === "") return groupOfCanonical(groups, provider);
	const canonical = canonicalGroupProvider(provider);
	const bucket = extras?.[canonical] ?? extras?.[provider];
	const hit = bucket !== void 0 && Object.prototype.hasOwnProperty.call(bucket, groupId) ? bucket[groupId] : void 0;
	return hit === void 0 ? groupOfCanonical(groups, provider) : hit.group;
}
/**
* Every group id a provider exposes, the default (`''`) first.
*
* The composer switcher lists groups by id and persists the chosen id; `''`
* names the default group so a user can return to it explicitly.
* @param groups - the normalized provider → default group map.
* @param extras - the normalized provider → extra groups map.
* @param provider - the provider whose group ids are listed.
* @returns the ids in stable order; `['']` when the provider has only a default.
*/
function groupIdsOf(groups, extras, provider) {
	const canonical = canonicalGroupProvider(provider);
	const bucket = extras?.[canonical] ?? extras?.[provider];
	const ids = bucket === void 0 ? [] : Object.keys(bucket);
	if (!(groupOfCanonical(groups, provider) !== void 0) && ids.length === 0) return [];
	return ["", ...ids];
}
/** Display name for one group id; '' or an unknown id falls back to the id itself. */
function groupLabelOf(extras, provider, groupId) {
	const canonical = canonicalGroupProvider(provider);
	const item = (extras?.[canonical] ?? extras?.[provider])?.[groupId];
	return item === void 0 || item.label === "" ? groupId : item.label;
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
* Distillation is a background pipeline with no session of its own, so the group
* key is the deployment default provider (the provider the profile starts
* sessions on) rather than a session's provider. A provider without a group falls
* back to the flat memory pair; an empty pair leaves the memory plugin at its own
* default. The reasoning effort rides the same layering: the group's effort,
* else the flat effort, else the memory plugin's own auto resolution.
* @param settings - live Model Switch settings.
* @param provider - the deployment default provider, when one is observable.
* @returns The complete route, or undefined when nothing is pinned.
*/
function memoryRouteOf(settings, provider) {
	const group = groupRoute(settings, provider, "memory");
	if (group !== void 0) {
		const effort = groupOfCanonical(settings?.providerGroups, provider ?? "")?.memoryReasoningEffort;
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
		const effort = (sessionGroupOf(settings, provider ?? "", sessionId) ?? groupOfCanonical(settings?.providerGroups, provider ?? ""))?.subagentReasoningEffort;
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
	if (!present(provider)) return void 0;
	return pairOf(sessionGroupOf(settings, provider, sessionId), CAPABILITY_FIELDS[capability]);
}
/**
* The group a session actually runs for one provider.
*
* A session that pinned a group resolves that group; everything else — a new
* session, a session created before a switch, or a pin pointing at a group
* that no longer exists — resolves the provider's default group. That is what
* makes switching hot and session-local without a deployment-wide write.
* @param settings - live Model Switch settings.
* @param provider - the session's provider.
* @param sessionId - the session whose pin is read; absent means the default.
* @returns the resolved group, or undefined when the provider has none.
*/
function sessionGroupOf(settings, provider, sessionId) {
	const pin = sessionId === void 0 ? void 0 : settings?.sessionGroupPins?.[sessionId];
	const owner = present(provider) ? provider : pin?.provider ?? "";
	if (!present(owner)) return void 0;
	const groupId = pin !== void 0 && pin.provider === owner ? pin.groupId : "";
	return groupOfId(settings?.providerGroups, settings?.providerGroupExtras, owner, groupId);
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
* Read the provider from the durable model-selection projection.
* @param ctx - context that may expose `sessionProjections`.
* @param session - the session whose selection is read.
* @returns The pending provider, else the last-used provider, else undefined.
*/
function projectionProvider(ctx, session) {
	let state;
	try {
		state = ctx.get("sessionProjections", false)?.stateOf(session, "modelSelection");
	} catch {
		state = void 0;
	}
	if (state === void 0) return void 0;
	if (present(state.pending?.provider)) return state.pending.provider;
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
function sessionProviderOf(ctx, session) {
	if (session === void 0) return void 0;
	const selected = projectionProvider(ctx, session);
	if (selected !== void 0) return selected;
	try {
		const context = session.requestContext()?.provider;
		if (present(context)) return context;
		const header = session.requestHeader()?.config.provider;
		if (present(header)) return header;
	} catch {
		return;
	}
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
export { sessionGroupOf as a, visionRouteOf as c, groupLabelOf as d, groupOfId as f, resolveCapabilityRoute as i, canonicalGroupProvider as l, normalizeProviderGroups as m, groupRoute as n, sessionProviderOf as o, normalizeProviderGroupExtras as p, memoryRouteOf as r, sessionSubagentRouteOf as s, deploymentRoute as t, groupIdsOf as u };
