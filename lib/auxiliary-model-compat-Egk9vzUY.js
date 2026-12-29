//#region lib/types/delegation-state.js
/**
* The one word the client needs to know about delegation: who owns naming,
* auto review and timeline reports right now.
*
* Kept in a dependency-free module so the settings projection (shared with the
* client bundle) can read it without pulling in the host-only compat module.
*/
/** Live plane, written by the host compat module on every decision. */
const delegationPlane = { current: "plugin" };
//#endregion
//#region lib/types/auxiliary-model-compat.js
/**
* Version-adaptive delegation to the official auxiliary-model plane.
*
* DSH 0.4.0-alpha.1 added `ctx.auxiliaryModel`: plugins declare a task
* (`session-title`, `auto-review`, `timeline-report`, `translation`) and the
* official service resolves the route from the shared `auxiliary-model` row
* plus one `auxiliary-model-<task>` preference row.
*
* The official plane already owns those three tasks we used to take over, so
* ownership has to be single: on a host that exposes the service we withdraw
* completely (no provider registration, no stream rewrite, no settings card)
* and hand the legacy choices over to the official preference rows once. On an
* older host the service is absent and nothing changes.
*/
/** Tasks we withdraw from once the official plane covers them. */
const DELEGATED_TASKS = [
	"session-title",
	"auto-review",
	"timeline-report"
];
/** Live status for diagnostics and the settings surface. */
const auxiliaryDelegationStatus = {
	state: "plugin",
	override: "auto",
	tasks: [],
	missing: [],
	migratedAt: null,
	/** Set the first time the delegation hook sees the service, for diagnosis. */
	hookAt: null,
	/** Official settings namespaces already written, so each task migrates once. */
	migrated: [],
	migrationFailed: null,
	probe: null
};
/**
* Read the official service when the host provides one.
* @param get - the Cordis context lookup, called with `strict: false`.
* @returns the service, or undefined on hosts without the seam.
*/
function auxiliaryServiceOf(get) {
	const probe = {
		found: false,
		isObject: false,
		listType: "absent",
		taskCount: null,
		error: null
	};
	auxiliaryDelegationStatus.probe = probe;
	let candidate;
	try {
		candidate = get("auxiliaryModel", false);
	} catch (error) {
		probe.error = String(error?.message ?? error).slice(0, 120);
		return;
	}
	probe.found = candidate !== void 0 && candidate !== null;
	if (!probe.found) return void 0;
	probe.isObject = typeof candidate === "object";
	const list = candidate.list;
	probe.listType = typeof list;
	if (typeof list !== "function") return void 0;
	try {
		const rows = list.call(candidate);
		probe.taskCount = Array.isArray(rows) ? rows.length : null;
	} catch (error) {
		probe.error = String(error?.message ?? error).slice(0, 120);
	}
	return candidate;
}
/**
* Read the declared task ids without contacting any provider.
* @param service - the official service.
* @returns declared ids; an unreadable list reads as empty.
*/
function declaredTasksOf(service) {
	try {
		const rows = service.list();
		if (!Array.isArray(rows)) return [];
		return rows.map((row) => typeof row?.id === "string" ? row.id : "").filter((id) => id !== "");
	} catch {
		return [];
	}
}
/**
* Decide who owns the three tasks.
*
* `auto` requires the service AND all three task declarations: a host that
* `auto` withdraws as soon as the service exists. The task declarations are
* NOT a usable condition: the shipped slot rows only register preferences
* (`registerPreference(id.slice(16))`) and never declare a task themselves, so
* on a base+web profile `list()` stays empty while the official naming chain
* works. Requiring declarations would keep the plugin plane forever — and that
* plane already fails on this host. Declarations are diagnostic only.
* @param service - the official service, or undefined.
* @param override - operator override from settings.
* @returns the state plus what the official plane is missing.
*/
function delegationStateOf(service, override = "auto") {
	const tasks = service === void 0 ? [] : declaredTasksOf(service);
	const missing = DELEGATED_TASKS.filter((task) => !tasks.includes(task));
	if (override === "plugin") return {
		state: "plugin",
		tasks,
		missing
	};
	if (override === "official") return {
		state: "official",
		tasks,
		missing
	};
	return {
		state: service !== void 0 ? "official" : "plugin",
		tasks,
		missing
	};
}
const pairOf = (provider, model) => {
	const p = typeof provider === "string" ? provider.trim() : "";
	const m = typeof model === "string" ? model.trim() : "";
	return p === "" || m === "" ? void 0 : {
		provider: p,
		model: m
	};
};
const effortOf = (effort) => {
	const value = typeof effort === "string" ? effort.trim() : "";
	return value === "" ? void 0 : value;
};
/**
* Turn the legacy per-task choices into official preference writes.
*
* Only explicit plugin-level pins migrate: a task that followed the deployment
* default keeps following the official default, which is the same idea in the
* official vocabulary.
* @param settings - current Model Switch settings.
* @returns one write per task that had an explicit pin.
*/
function migrationWritesOf(settings) {
	const writes = [];
	const add = (task, provider, model, effort) => {
		const pair = pairOf(provider, model);
		if (pair === void 0) return;
		const reasoningEffort = effortOf(effort);
		writes.push({
			ns: "auxiliary-model-" + task,
			value: reasoningEffort === void 0 ? { model: pair } : {
				model: pair,
				reasoningEffort
			}
		});
	};
	add("session-title", settings.titleProvider, settings.titleModel, settings.titleReasoningEffort);
	add("auto-review", settings.autoReviewProvider, settings.autoReviewModel, settings.autoReviewReasoningEffort);
	add("timeline-report", settings.timelineReportProvider, settings.timelineReportModel, settings.timelineReportReasoningEffort);
	return writes;
}
/**
* Write the migrated choices once and record the outcome.
*
* A failure never blocks the host: the tasks simply keep the official defaults
* and the status carries the reason so the surface can say so once.
* @param writes - the rows to write.
* @param update - the host settings writer.
* @returns true when every write succeeded.
*/
async function applyMigration(writes, update) {
	if (writes.length === 0) return true;
	try {
		for (const write of writes) {
			if (auxiliaryDelegationStatus.migrated.includes(write.ns)) continue;
			await update(write.ns, write.value);
			auxiliaryDelegationStatus.migrated.push(write.ns);
		}
		auxiliaryDelegationStatus.migratedAt = (/* @__PURE__ */ new Date()).toISOString();
		auxiliaryDelegationStatus.migrationFailed = null;
		return true;
	} catch (error) {
		auxiliaryDelegationStatus.migrationFailed = String(error?.message ?? error).slice(0, 200);
		return false;
	}
}
/**
* Hand one task's legacy pin over to the official preference row, at most once.
*
* Called from the withdrawing row itself, so each row only migrates its own
* task. A host without the settings face, or a read that yields no pin, simply
* leaves the official default in place: withdrawal must never fail because the
* migration could not run.
* @param ctx - the withdrawing row's context.
* @param values - that row's legacy pin.
*/
/**
* Hand the timeline report output budget to the official row.
*
* The official \`@deepseek-ai/dsh-timeline\` row owns \`reportMaxTokens\` in its own
* settings namespace, so a budget the operator set here would otherwise be lost
* and reports would silently shrink to the official default.
* @param ctx - the withdrawing row's context.
* @param maxTokens - the budget this plugin was applying.
*/
function migrateTimelineBudget(ctx, maxTokens) {
	if (!Number.isFinite(maxTokens) || maxTokens <= 0) return;
	const face = settingsFaceOf(ctx);
	if (face === void 0) return;
	applyMigration([{
		ns: "timeline",
		value: { reportMaxTokens: Math.trunc(maxTokens) }
	}], (ns, value) => face.update(ns, value));
}
/** The settings face, or undefined when this host does not expose it. */
function settingsFaceOf(ctx) {
	let face;
	try {
		face = ctx.get("settings", false);
	} catch {
		return;
	}
	return typeof face?.update === "function" ? face : void 0;
}
function migratePinFor(ctx, values) {
	const writes = migrationWritesOf(values);
	if (writes.length === 0) return;
	let face;
	try {
		face = ctx.get("settings", false);
	} catch {
		return;
	}
	const update = face?.update;
	if (typeof update !== "function") return;
	applyMigration(writes, (ns, value) => update.call(face, ns, value));
}
/**
* Record one decision for diagnostics and for the settings surface.
* @param decision - the state plus what is missing.
*/
function noteDelegation(decision) {
	auxiliaryDelegationStatus.state = decision.state;
	delegationPlane.current = decision.state;
	auxiliaryDelegationStatus.tasks = decision.tasks;
	auxiliaryDelegationStatus.missing = decision.missing;
}
/**
* Whether the official auxiliary-model row is declared and enabled in the loader tree.
*
* The row can be declared before its service is live (the RC.1 loader may finish
* service registration after plugin rows run, and a hot bundle enable/disable
* rewrites the tree). A row that delegates to the official plane must check both
* the live service and this declaration so it never claims a naming slot the
* official plane already owns or is about to own.
* @param ctx - host context exposing the optional loader service.
* @returns true when the official auxiliary-model row is present and enabled.
*/
function hasOfficialAuxiliaryRow(ctx) {
	let loader;
	try {
		loader = ctx.get("loader", false);
	} catch {
		return false;
	}
	if (loader === null || typeof loader !== "object") return false;
	const entries = loader.entries;
	if (typeof entries !== "function") return false;
	try {
		for (const entry of entries.call(loader)) {
			if (entry === null || typeof entry !== "object") continue;
			const options = entry.options;
			if (options === null || typeof options !== "object") continue;
			if (options.name !== "@deepseek-ai/dsh-auxiliary-model") continue;
			if (entry.disabled === true) continue;
			if (options.disabled === true) continue;
			return true;
		}
	} catch {
		return false;
	}
	return false;
}
/**
* Convenience wrapper: read the service off a live context and decide.
* @param ctx - host context.
* @param override - operator override.
*/
function delegationOf(ctx, override = "auto") {
	const service = auxiliaryServiceOf((name) => ctx.get(name, false));
	const decision = delegationStateOf(service, override);
	noteDelegation(decision);
	auxiliaryDelegationStatus.override = override;
	return {
		service,
		...decision
	};
}
//#endregion
export { migrateTimelineBudget as a, migratePinFor as i, delegationOf as n, delegationPlane as o, hasOfficialAuxiliaryRow as r, auxiliaryDelegationStatus as t };
