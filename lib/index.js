import { a as delegationPlane, i as migrateTimelineBudget, n as delegationOf, r as migratePinFor, t as auxiliaryDelegationStatus } from "./auxiliary-model-compat-UoayVZYP.js";
import { C as normalizeProviderGroupExtras, _ as twinRouteOf, a as modelSelectionStateOf, b as normalizeConfigGroups, c as sessionProviderOf, g as groupIdOfTwinRoute, h as deriveTwinCapacity, m as shouldReleaseGroupOnPick, o as prepareModelSelectionProjection, p as routesOnlyGroupApplies, s as resolveCapabilityRoute, u as timelineReportRouteOf, v as configGroupOf, w as normalizeProviderGroups, x as normalizeSessionGroupState, y as dropSessionGroupState } from "./session-route-C8Cz3f1x.js";
import { r as resolveToolSource, t as DEFAULT_READ_ONLY_TOOLS } from "./tool-allowlist-CUkV0nzm.js";
import { i as autoReviewStatus } from "./auto-review-DOoNbFfd.js";
import { ModelSwitchAdapterRegistry } from "./adapter-registry.js";
import { automodeCompatView } from "./automode-compat.js";
import { s as subagentDiscoveryHintStatus } from "./subagent-runtime-DSR_aH14.js";
import { d as MODEL_SWITCH_CONFIG_ID, u as reviewTimeoutStatus } from "./review-timeout-lKX_Mx2o.js";
import { h as noteMemoryRouteTarget, m as memoryRouteTargetOf, u as primeMemoryCompatStatus } from "./prime-memory-compat-DaAFqoHl.js";
import { a as visionRouterCompatStatus } from "./vision-router-compat-CxQ7Ejro.js";
import { timelineReportConfigStatus } from "./timeline-report-config.js";
import { E as officialCompactionEntry, F as autoHeadroomPolicy, I as planEffectiveContext, L as resolveEnginePolicy, S as forwardedConfig, b as effectiveCompactionConfig, g as compactionMountTelemetry, m as compactionDiagnostics } from "./compaction-CFwKtC_O.js";
import { n as titleRoutingStatus } from "./title-routing-diagnostics-CdjRac7E.js";
import { planReviewRetentionStatus } from "./plan-review-retention.js";
import { createRequire } from "node:module";
import z from "@deepseek-ai/schemastery";
import { Service } from "@deepseek-ai/cordis";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { clientRequestSchema } from "@deepseek-ai/dsh-client-connection";
import { createHash } from "node:crypto";
//#region lib/types/session-pin.js
/**
* Strip raw session pins to well-formed entries; never throws.
*
* A blank session, provider or group id is dropped rather than stored: a pin
* with no group is indistinguishable from 'no pin', and keeping it would leak
* junk into the settings file on every switch.
* @param raw - the volatile `sessionGroupPins` array.
* @returns session id → pin; empty when nothing usable is stored.
*/
function normalizeSessionGroupPins(raw) {
	const pins = {};
	if (!Array.isArray(raw)) return pins;
	for (const entry of raw) {
		if (entry === null || typeof entry !== "object" || Array.isArray(entry)) continue;
		const record = entry;
		const session = typeof record["session"] === "string" ? record["session"].trim() : "";
		const provider = typeof record["provider"] === "string" ? record["provider"].trim() : "";
		const groupId = typeof record["groupId"] === "string" ? record["groupId"].trim() : "";
		if (session === "" || provider === "" || groupId === "") continue;
		Object.defineProperty(pins, session, {
			value: {
				provider,
				groupId
			},
			enumerable: true,
			writable: true,
			configurable: true
		});
	}
	return pins;
}
//#endregion
//#region lib/types/host-settings.js
/** Stored form of one session's pin. */
/**
* Annotated rather than inferred: the nested entry schema's inferred type
* expands to cosmokit internals (`Dict`) that cannot be named in the emitted
* declaration, and the annotation pins the output shape to this interface.
*/
const Config = z.object({
	subagentMode: z.union(["follow-main", "fixed"]).default("follow-main").volatile(),
	subagentProvider: z.string().volatile(),
	subagentModel: z.string().volatile(),
	subagentReasoningEffort: z.string().volatile(),
	autoReviewProvider: z.string().volatile(),
	autoReviewModel: z.string().volatile(),
	autoReviewSkipReadOnly: z.boolean().default(false).volatile(),
	autoReviewAllowlist: z.array(z.string()).default([...DEFAULT_READ_ONLY_TOOLS]).volatile(),
	/** Reviewer stream idle timeout in ms; 0 = cancel (upstream ceiling); absent = provider default. */
	autoReviewTimeoutMs: z.number().step(1).min(0).max(2147483647).volatile(),
	compactProvider: z.string().volatile(),
	compactModel: z.string().volatile(),
	titleProvider: z.string().volatile(),
	titleModel: z.string().volatile(),
	memoryProvider: z.string().volatile(),
	memoryModel: z.string().volatile(),
	memoryReasoningEffort: z.string().volatile(),
	visionProvider: z.string().volatile(),
	visionModel: z.string().volatile(),
	timelineReportProvider: z.string().volatile(),
	timelineReportModel: z.string().volatile(),
	timelineReportReasoningEffort: z.string().volatile(),
	timelineReportMaxTokens: z.number().step(1).min(0).max(32768).volatile(),
	/** Read-only projection of the live delegation plane; nothing writes it back. */
	auxiliaryDelegated: z.boolean().default(false),
	providerGroups: z.array(z.object({
		provider: z.string().default(""),
		/** Group identity within the provider; '' is that provider's default group. */
		groupId: z.string().default(""),
		/** Display name for an extra group; '' falls back to the id. */
		label: z.string().default(""),
		compactProvider: z.string().default(""),
		compactModel: z.string().default(""),
		autoReviewProvider: z.string().default(""),
		autoReviewModel: z.string().default(""),
		subagentProvider: z.string().default(""),
		subagentModel: z.string().default(""),
		subagentReasoningEffort: z.string().default(""),
		titleProvider: z.string().default(""),
		titleModel: z.string().default(""),
		memoryProvider: z.string().default(""),
		memoryModel: z.string().default(""),
		memoryReasoningEffort: z.string().default(""),
		visionProvider: z.string().default(""),
		visionModel: z.string().default(""),
		timelineReportProvider: z.string().default(""),
		timelineReportModel: z.string().default(""),
		timelineReportReasoningEffort: z.string().default("")
	})).default([]).volatile(),
	sessionGroupPins: z.array(z.object({
		session: z.string().default(""),
		provider: z.string().default(""),
		groupId: z.string().default("")
	})).default([]).volatile(),
	configGroups: z.array(z.object({
		groupId: z.string().default(""),
		label: z.string().default(""),
		mainProvider: z.string().default(""),
		mainModel: z.string().default(""),
		mainReasoningEffort: z.string().default(""),
		compactProvider: z.string().default(""),
		compactModel: z.string().default(""),
		autoReviewProvider: z.string().default(""),
		autoReviewModel: z.string().default(""),
		subagentProvider: z.string().default(""),
		subagentModel: z.string().default(""),
		subagentReasoningEffort: z.string().default(""),
		titleProvider: z.string().default(""),
		titleModel: z.string().default(""),
		memoryProvider: z.string().default(""),
		memoryModel: z.string().default(""),
		memoryReasoningEffort: z.string().default(""),
		visionProvider: z.string().default(""),
		visionModel: z.string().default(""),
		timelineReportProvider: z.string().default(""),
		timelineReportModel: z.string().default(""),
		timelineReportReasoningEffort: z.string().default(""),
		/** Explicit effective window; 0 derives min(main model, compaction model). */
		contextWindow: z.number().step(1).min(0).default(0),
		/** Explicit output cap; 0 derives the window's tier. */
		maxOutputTokens: z.number().step(1).min(0).default(0)
	})).default([]).volatile(),
	sessionGroupState: z.array(z.object({
		session: z.string().default(""),
		groupId: z.string().default(""),
		homeProvider: z.string().default(""),
		homeModel: z.string().default(""),
		homeReasoningEffort: z.string().default("")
	})).default([]).volatile(),
	configGroupsEnabled: z.boolean().default(true).volatile(),
	contextWindowSync: z.boolean().default(true).volatile(),
	/** 0 is treated as unset, like the other numeric overrides in this schema. */
	compactionHeadroomTokens: z.number().step(1).min(0).max(4e6).volatile(),
	compactionAutoHeadroom: z.boolean().default(false).volatile(),
	compactionMaxTokens: z.number().step(1).min(0).max(1e6).volatile()
});
function readConfig(config) {
	const subagentProvider = config.subagentProvider.get();
	const subagentModel = config.subagentModel.get();
	const subagentReasoningEffort = config.subagentReasoningEffort.get();
	const autoReviewProvider = config.autoReviewProvider.get();
	const autoReviewModel = config.autoReviewModel.get();
	const autoReviewSkipReadOnly = config.autoReviewSkipReadOnly.get();
	const autoReviewAllowlist = config.autoReviewAllowlist.get();
	const autoReviewTimeoutMs = config.autoReviewTimeoutMs.get();
	const compactProvider = config.compactProvider.get();
	const compactModel = config.compactModel.get();
	const titleProvider = config.titleProvider.get();
	const titleModel = config.titleModel.get();
	const memoryProvider = config.memoryProvider.get();
	const memoryModel = config.memoryModel.get();
	const memoryReasoningEffort = config.memoryReasoningEffort.get();
	const visionProvider = config.visionProvider.get();
	const visionModel = config.visionModel.get();
	const timelineReportProvider = config.timelineReportProvider.get();
	const timelineReportModel = config.timelineReportModel.get();
	const timelineReportReasoningEffort = config.timelineReportReasoningEffort.get();
	const timelineReportMaxTokens = config.timelineReportMaxTokens.get();
	const compactionHeadroomTokens = config.compactionHeadroomTokens.get();
	const compactionAutoHeadroom = config.compactionAutoHeadroom.get();
	const compactionMaxTokens = config.compactionMaxTokens.get();
	const providerGroups = normalizeProviderGroups(config.providerGroups.get());
	const providerGroupExtras = normalizeProviderGroupExtras(config.providerGroups.get());
	const sessionGroupPins = normalizeSessionGroupPins(config.sessionGroupPins.get());
	const configGroups = normalizeConfigGroups(config.configGroups.get());
	const sessionGroupState = normalizeSessionGroupState(config.sessionGroupState.get());
	return {
		...delegationPlane.current === "official" ? { auxiliaryDelegated: true } : {},
		subagentMode: config.subagentMode.get(),
		...subagentProvider === void 0 ? {} : { subagentProvider },
		...subagentModel === void 0 ? {} : { subagentModel },
		...subagentReasoningEffort === void 0 ? {} : { subagentReasoningEffort },
		...autoReviewProvider === void 0 || autoReviewProvider === "" ? {} : { autoReviewProvider },
		...autoReviewModel === void 0 || autoReviewModel === "" ? {} : { autoReviewModel },
		...autoReviewSkipReadOnly ? { autoReviewSkipReadOnly } : {},
		...Array.isArray(autoReviewAllowlist) ? { autoReviewAllowlist: [...autoReviewAllowlist] } : {},
		...autoReviewTimeoutMs === void 0 ? {} : { autoReviewTimeoutMs },
		...compactProvider === void 0 || compactProvider === "" ? {} : { compactProvider },
		...compactModel === void 0 || compactModel === "" ? {} : { compactModel },
		...titleProvider === void 0 || titleProvider === "" ? {} : { titleProvider },
		...titleModel === void 0 || titleModel === "" ? {} : { titleModel },
		...memoryProvider === void 0 || memoryProvider === "" ? {} : { memoryProvider },
		...memoryModel === void 0 || memoryModel === "" ? {} : { memoryModel },
		...memoryReasoningEffort === void 0 || memoryReasoningEffort === "" ? {} : { memoryReasoningEffort },
		...visionProvider === void 0 || visionProvider === "" ? {} : { visionProvider },
		...visionModel === void 0 || visionModel === "" ? {} : { visionModel },
		...timelineReportProvider === void 0 || timelineReportProvider === "" ? {} : { timelineReportProvider },
		...timelineReportModel === void 0 || timelineReportModel === "" ? {} : { timelineReportModel },
		...timelineReportReasoningEffort === void 0 || timelineReportReasoningEffort === "" ? {} : { timelineReportReasoningEffort },
		...timelineReportMaxTokens === void 0 || timelineReportMaxTokens === 0 ? {} : { timelineReportMaxTokens },
		...Object.keys(providerGroups).length === 0 ? {} : { providerGroups },
		...Object.keys(providerGroupExtras).length === 0 ? {} : { providerGroupExtras },
		...Object.keys(sessionGroupPins).length === 0 ? {} : { sessionGroupPins },
		...configGroups.length === 0 ? {} : { configGroups },
		...Object.keys(sessionGroupState).length === 0 ? {} : { sessionGroupState },
		...config.configGroupsEnabled.get() ? {} : { configGroupsEnabled: false },
		...config.contextWindowSync.get() ? {} : { contextWindowSync: false },
		...compactionHeadroomTokens === void 0 || compactionHeadroomTokens === 0 ? {} : { compactionHeadroomTokens },
		...compactionAutoHeadroom ? { compactionAutoHeadroom: true } : {},
		...compactionMaxTokens === void 0 || compactionMaxTokens === 0 ? {} : { compactionMaxTokens }
	};
}
//#endregion
//#region lib/types/runtime-capabilities.js
const RUNTIME_CAPABILITIES = Object.freeze({
	mainDefaults: Object.freeze({ available: true }),
	settings: Object.freeze({ available: true }),
	centralSubagentRouting: Object.freeze({ available: true }),
	packagedPresetRoots: Object.freeze({
		available: false,
		reason: "packaged-preset-roots"
	}),
	toolOwnerSuppression: Object.freeze({
		available: false,
		reason: "tool-owner-suppression"
	}),
	visionProviderAdapters: Object.freeze({
		available: false,
		reason: "vision-provider-adapters"
	}),
	autoReview: Object.freeze({ available: true }),
	auxiliaryDelegation: Object.freeze({
		state: "plugin",
		tasks: Object.freeze([])
	})
});
//#endregion
//#region lib/types/tool-catalog.js
function descriptionOf(entry) {
	const raw = entry.description;
	if (typeof raw !== "string") return "";
	return (raw.split("\n", 1)[0] ?? "").trim();
}
/**
* Read the Host's current tool set.
*
* Structural and best-effort: a deployment without the tools registry (or a
* registry that throws while listing) yields an empty catalog instead of failing
* the settings page.
*
* @param ctx - any host context on the profile.
* @returns Every exposed tool with its resolved origin, name-sorted.
*/
function readToolCatalog(ctx) {
	let tools;
	try {
		tools = ctx.get("tools", false);
	} catch {
		return [];
	}
	const schemas = tools?.schemas;
	if (typeof schemas !== "function") return [];
	let listed;
	try {
		listed = schemas.call(tools);
	} catch {
		return [];
	}
	if (!Array.isArray(listed)) return [];
	const catalog = [];
	for (const entry of listed) {
		const name = entry.name;
		if (typeof name !== "string" || name === "") continue;
		catalog.push({
			name,
			description: descriptionOf(entry),
			source: resolveToolSource(name)
		});
	}
	catalog.sort((left, right) => left.name.localeCompare(right.name));
	return catalog;
}
//#endregion
//#region lib/types/preset-sync.js
/** The presentation row every preset uses for its child plugin list. */
const PRESET_PACKAGE = "@deepseek-ai/dsh-agent-preset";
/** DSH's own compaction engine inside a preset's compaction group. */
const OFFICIAL_COMPACTION_NAME = "@deepseek-ai/dsh-compaction-basic";
/** This plugin's routed engine row. */
const BRIDGED_COMPACTION_ID = "model-switch-compaction";
const BRIDGED_COMPACTION_NAME = "dsh-model-switch/compaction";
function isRecord(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isOfficialCompaction(row) {
	return row.name === OFFICIAL_COMPACTION_NAME;
}
function isBridgedCompaction(row) {
	return row !== void 0 && row.id === BRIDGED_COMPACTION_ID && row.name === BRIDGED_COMPACTION_NAME;
}
/**
* Swap the nested official compaction engine for this plugin's routed engine.
*
* Recurses through every nested entry list, so a preset that wraps its
* compaction group differently is still bridged. A list that carries no
* official engine is returned untouched. The transform is idempotent: a list
* whose official row is already disabled and already followed by the routed row
* reports `changed: false`.
* @param rows - one plugin list (a preset's `plugins` or a nested group's `config`).
* @returns The new list and whether anything changed.
*/
function bridgePresetPlugins(rows) {
	let changed = false;
	const bridged = [];
	for (let index = 0; index < rows.length; index += 1) {
		const source = rows[index];
		let row = source;
		if (Array.isArray(source.config)) {
			const nested = bridgePresetPlugins(source.config);
			if (nested.changed) {
				row = {
					...source,
					config: nested.rows
				};
				changed = true;
			}
		}
		if (isOfficialCompaction(row)) {
			const follower = rows[index + 1];
			const already = isBridgedCompaction(follower);
			if (!already || row.disabled !== true) {
				bridged.push({
					...row,
					disabled: true
				});
				if (!already) bridged.push({
					id: BRIDGED_COMPACTION_ID,
					name: BRIDGED_COMPACTION_NAME
				});
				changed = true;
				continue;
			}
		}
		bridged.push(row);
	}
	return {
		rows: bridged,
		changed
	};
}
/**
* Bridge one preset definition's plugin list.
* @param config - the preset row's stored config (`{ id, order, plugins }`).
* @returns The bridged config and whether anything changed.
*/
function bridgePresetConfig(config) {
	if (!isRecord(config) || !Array.isArray(config.plugins)) return {
		config,
		changed: false
	};
	const { rows, changed } = bridgePresetPlugins(config.plugins);
	if (!changed) return {
		config,
		changed: false
	};
	return {
		config: {
			...config,
			plugins: rows
		},
		changed: true
	};
}
/**
* Every agent-preset declaring row in the loader tree.
*
* DSH 0.3 mounts its roster from the composition instead of a fixed list this
* plugin knows: `standard`, `chat`, `ptc`, `minimal`, and `cordis` all declare
* the same package, and a deployment can add or rename one. Matching on the
* declaring package rather than on the row id keeps every present and future
* preset on the routed engine.
* @param loader - the host loader.
* @returns The declaring entries in tree order; empty without a loader.
*/
function presetEntries(loader) {
	if (!loader) return [];
	const entries = [];
	for (const entry of loader.entries()) if (entry.options?.name === PRESET_PACKAGE) entries.push(entry);
	return entries;
}
/**
* The preset id one declaring row names, for logs and reports.
* @param entry - one declaring entry.
* @returns The preset id its config names, else the loader row id.
*/
function presetIdOf(entry) {
	const config = entry.options?.config;
	if (isRecord(config) && typeof config.id === "string") return config.id;
	return String(entry.options?.id ?? "unknown");
}
/**
* Swap one declaring row's nested official engine for the routed one, in place.
*
* The Loader reads `entry.options.config` when it mounts or reloads the row, and
* a preset registry keeps that same object as its registered definition, so
* rewriting the raw config is enough to make the next mount carry the bridge.
* The transform is idempotent, so a second pass changes nothing.
* @param entry - one loader entry; a row declaring another package is ignored.
* @returns Whether the row's stored config changed.
*/
function bridgePresetEntry(entry) {
	if (entry.options?.name !== PRESET_PACKAGE) return false;
	const { config, changed } = bridgePresetConfig(entry.options?.config);
	if (!changed) return false;
	entry.options.config = config;
	return true;
}
/** Read-only counters explaining whether the preset bridge reached live declarations. */
const presetBridgeDiagnostics = {
	installed: false,
	patchEvents: 0,
	initEvents: 0,
	entriesScanned: 0,
	embeddedChanged: 0,
	startupEntries: 0,
	bridgedIds: [],
	failures: []
};
/** Contexts whose Loader listeners are already installed. */
const bridgeInstalled = /* @__PURE__ */ new WeakSet();
/**
* Keep every declaration bridged as the Loader creates and mounts it.
*
* The waterfall listener runs before the Loader starts the row (prepended, so
* the raw config is rewritten before any other listener reads it), which covers
* a session mounting its preset subtree and a profile edit reloading the
* declaration. The entry-init listener covers an entry the Loader has just
* constructed: its constructor fires before the options are assigned, so that
* bridge runs on the next microtask, still ahead of the entry's own import.
* @param ctx - the Host plugin context that owns the listeners.
*/
function installPresetBridge(ctx) {
	if (typeof ctx.on !== "function") return;
	if (bridgeInstalled.has(ctx)) return;
	bridgeInstalled.add(ctx);
	presetBridgeDiagnostics.installed = true;
	const bridge = (entry) => {
		try {
			if (entry.options?.name === PRESET_PACKAGE) {
				presetBridgeDiagnostics.entriesScanned += 1;
				if (bridgePresetEntry(entry)) {
					presetBridgeDiagnostics.embeddedChanged += 1;
					const bridgedId = presetIdOf(entry);
					if (!presetBridgeDiagnostics.bridgedIds.includes(bridgedId)) presetBridgeDiagnostics.bridgedIds.push(bridgedId);
				}
			}
		} catch (cause) {
			const message = `${presetIdOf(entry)}: ${String(cause)}`;
			presetBridgeDiagnostics.failures.push(message.slice(0, 300));
			if (presetBridgeDiagnostics.failures.length > 32) presetBridgeDiagnostics.failures.shift();
			ctx.logger.warn(`model-switch: failed to bridge agent preset ${presetIdOf(entry)}`);
			ctx.logger.warn(cause);
		}
	};
	ctx.on("loader/patch-context", async (entry, next) => {
		presetBridgeDiagnostics.patchEvents += 1;
		bridge(entry);
		await next();
	}, { prepend: true });
	ctx.on("loader/entry-init", (entry) => {
		presetBridgeDiagnostics.initEvents += 1;
		Promise.resolve().then(() => bridge(entry));
	});
}
/**
* Bridge every agent-preset declaration in the running composition.
*
* Runs at Host startup, before any session can use a preset, so the wrapped
* engine is in place for the first session. An entry that has not started yet
* has its raw config replaced (so the first activation already carries the
* bridge); a started entry is reloaded through the public loader update. A
* preset without a compaction group is skipped, and a bridge failure is logged
* without failing the row: the official presets keep working.
*
* The same call installs the Loader listeners that keep the bridge in place
* afterwards: DSH 0.3 mounts a preset subtree per session and a profile edit
* rewrites the declaration, so a startup-only pass would be bypassed by the
* next mount.
* @param ctx - the Host plugin context.
* @returns The preset ids that were bridged.
*/
async function bridgeAgentPresets(ctx) {
	let loader;
	try {
		loader = ctx.get("loader", false);
	} catch {
		loader = void 0;
	}
	if (loader === void 0) return [];
	installPresetBridge(ctx);
	const bridged = [];
	const liveEntries = presetEntries(loader);
	presetBridgeDiagnostics.startupEntries = liveEntries.length;
	for (const entry of liveEntries) {
		const id = presetIdOf(entry);
		try {
			const { config, changed } = bridgePresetConfig(entry.options?.config);
			if (!changed) continue;
			if (entry.fiber === void 0) entry.options.config = config;
			else await entry.update({ config });
			bridged.push(id);
		} catch (error) {
			presetBridgeDiagnostics.failures.push(`${id}: ${String(error)}`.slice(0, 300));
			if (presetBridgeDiagnostics.failures.length > 32) presetBridgeDiagnostics.failures.shift();
			ctx.logger.warn(`model-switch: failed to bridge agent preset ${id}: ${String(error)}`);
		}
	}
	return bridged;
}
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
	const { options, route, fallback, llm, onSkip, onRedirect } = input;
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
	const maxTokens = typeof options["maxTokens"] === "number" ? options["maxTokens"] : void 0;
	const reasoningEffort = typeof options["reasoningEffort"] === "string" ? options["reasoningEffort"] : void 0;
	let prepared;
	try {
		prepared = await llm.prepareCall({
			provider: route.provider,
			model: route.model
		}, signal, () => ({
			...maxTokens === void 0 ? {} : { maxTokens },
			...reasoningEffort === void 0 ? {} : { reasoningEffort }
		}));
	} catch (error) {
		onSkip?.("prepare-failed", error instanceof Error ? error.message : String(error));
		yield* fallback();
		return;
	}
	onRedirect?.({
		provider: route.provider,
		model: route.model
	});
	const resolved = {
		...options,
		...prepared.config
	};
	resolved[TIMELINE_REPORT_REDIRECT_MARKER] = true;
	yield* prepared.stream(resolved);
}
const timelineReportRoutingStatus = {
	active: false,
	observedReports: 0,
	routed: 0,
	skipped: 0,
	last: []
};
let installedHooks = 0;
function observe(outcome, from, sessionId, hooks, to, detail) {
	timelineReportRoutingStatus.observedReports += 1;
	if (outcome === "routed") timelineReportRoutingStatus.routed += 1;
	else timelineReportRoutingStatus.skipped += 1;
	const entry = {
		at: (/* @__PURE__ */ new Date()).toISOString(),
		sessionId: sessionId ?? null,
		from,
		...to === void 0 ? {} : { to },
		outcome,
		...detail === void 0 ? {} : { detail: detail.slice(0, 240) }
	};
	timelineReportRoutingStatus.last.push(entry);
	if (timelineReportRoutingStatus.last.length > 16) timelineReportRoutingStatus.last.splice(0, timelineReportRoutingStatus.last.length - 16);
	try {
		if (outcome === "routed") hooks.onRouted?.(entry);
		else hooks.onSkipped?.(entry);
	} catch {}
}
/**
* Build the waterfall handler. Ordinary conversation traffic pays only two
* property checks and a direct pass-through to `next`.
* @param readSettings - live Model Switch settings, read per report.
* @param hooks - optional observers for routed/skipped decisions.
* @returns the `llm/stream` listener.
*/
function createTimelineReportStreamHandler(readSettings, hooks = {}) {
	return async function* routeTimelineReport(options, next) {
		if (options.purpose !== "timeline-report" || options["__modelSwitchTimelineReportRedirected"] === true) {
			yield* next();
			return;
		}
		const provider = typeof options.provider === "string" ? options.provider : "";
		const model = typeof options.model === "string" ? options.model : "";
		const sessionId = typeof options.sessionId === "string" && options.sessionId !== "" ? options.sessionId : void 0;
		const from = {
			provider,
			model
		};
		let settings;
		try {
			settings = readSettings();
		} catch {
			settings = void 0;
		}
		if (settings === void 0) {
			observe("settings-unavailable", from, sessionId, hooks);
			yield* next();
			return;
		}
		const route = timelineReportRouteOf(settings, provider, sessionId);
		if (route === void 0) {
			observe("no-route", from, sessionId, hooks);
			yield* next();
			return;
		}
		if (route.provider === provider && route.model === model) {
			observe("same-route", from, sessionId, hooks, route);
			yield* next();
			return;
		}
		yield* redirectTimelineReport({
			options,
			route,
			fallback: next,
			llm: this,
			onRedirect: (to) => {
				observe("routed", from, sessionId, hooks, to);
			},
			onSkip: (_reason, detail) => {
				observe("prepare-failed", from, sessionId, hooks, route, detail);
			}
		});
	};
}
/**
* Register the report router on the public LLM routing waterfall for every
* context. Returns a disposer; the Host also ties it to its plugin lifetime.
* @param ctx - Model Switch's Host context.
* @param readSettings - live settings getter.
* @param hooks - optional observers.
* @returns idempotent disposer.
*/
function installTimelineReportStreamRouting(ctx, readSettings, hooks = {}) {
	if (delegationOf(ctx, "auto").state === "official") {
		const current = readSettings();
		const budget = current?.timelineReportMaxTokens;
		if (typeof budget === "number") migrateTimelineBudget(ctx, budget);
		migratePinFor(ctx, {
			timelineReportProvider: current?.timelineReportProvider,
			timelineReportModel: current?.timelineReportModel,
			timelineReportReasoningEffort: current?.timelineReportReasoningEffort
		});
		ctx.logger.info("model-switch: the official auxiliary-model plane owns timeline reports; stream rewriting stays off");
		timelineReportRoutingStatus.active = false;
		return () => {};
	}
	const listener = createTimelineReportStreamHandler(readSettings, hooks);
	const off = ctx.on("llm/stream", listener, {
		global: true,
		prepend: true
	});
	installedHooks += 1;
	timelineReportRoutingStatus.active = true;
	let disposed = false;
	const dispose = () => {
		if (disposed) return;
		disposed = true;
		try {
			off();
		} catch {}
		installedHooks = Math.max(0, installedHooks - 1);
		timelineReportRoutingStatus.active = installedHooks > 0;
	};
	ctx.effect(() => dispose, "model-switch: timeline report stream routing");
	return dispose;
}
//#endregion
//#region lib/types/config-group-view.js
/**
* The global-group switch view: what a session can switch to, and why not.
*
* One row is the session's own default (the blank id, back to the provider's
* default group), one row per configured global group. A group whose route is
* not registered is listed as unavailable with the reason the runtime reports,
* so a broken seam is visible instead of being a switch that silently does
* nothing. A group whose declared window is already below the session's
* measured context is blocked until the session is compacted.
*
* The pure function is browser-safe and shared with the client; the host
* wrapper adds the live facts (measured tokens, route state, capacities).
*
* @module
*/
/**
* The group a session is in: its provider's group route when it runs on one,
* else the group its stored state names when that group pins no main model
* (entering such a group only swaps capability routes), else the default.
*/
function activeGroupId(settings, provider, sessionId) {
	const twin = groupIdOfTwinRoute(provider);
	if (twin !== void 0) return configGroupOf(settings?.configGroups, twin) === void 0 ? "" : twin;
	const state = sessionId === void 0 ? void 0 : settings?.sessionGroupState?.[sessionId];
	if (state === void 0 || state.groupId === "") return "";
	const group = configGroupOf(settings?.configGroups, state.groupId);
	return group !== void 0 && group.main === void 0 && routesOnlyGroupApplies(state, provider) ? group.groupId : "";
}
/**
* The source model a group runs.
*
* The group route keeps the source model id, so this is also what the wire
* sees. The switcher shows it next to the group name: the official model seat
* cannot resolve a hidden route and falls back to its placeholder.
*/
function mainOf(group) {
	return group.main === void 0 ? {} : {
		mainProvider: group.main.provider,
		mainModel: group.main.model
	};
}
/** Build one session's menu. */
function configGroupSwitchView(settings, input) {
	const activeId = activeGroupId(settings, input.provider, input.sessionId);
	const groups = [{
		id: "",
		label: "",
		active: activeId === ""
	}];
	for (const group of settings?.configGroups ?? []) {
		const label = group.label === "" ? group.groupId : group.label;
		if (group.groupId === activeId) {
			const window = input.windowOf?.(group.groupId);
			groups.push({
				id: group.groupId,
				label,
				active: true,
				blocked: "already-active",
				...mainOf(group),
				...window === void 0 ? {} : { windowTokens: window.contextWindow }
			});
			continue;
		}
		const unavailable = input.unavailableOf?.(group.groupId);
		if (unavailable !== void 0) {
			groups.push({
				id: group.groupId,
				label,
				active: false,
				blocked: "unavailable",
				detail: unavailable,
				...mainOf(group)
			});
			continue;
		}
		const window = input.windowOf?.(group.groupId);
		const over = window !== void 0 && input.usedTokens !== void 0 && input.usedTokens >= window.thresholdTokens;
		groups.push({
			id: group.groupId,
			label,
			active: false,
			...mainOf(group),
			...window === void 0 ? {} : { windowTokens: window.contextWindow },
			...over ? { blocked: "over-threshold" } : {}
		});
	}
	return {
		provider: input.provider,
		activeId,
		groups
	};
}
/** A trimmed string from an untrusted field, or ''. */
function textOf$3(value) {
	return typeof value === "string" ? value.trim() : "";
}
/** The session behind one id, when both the service and the session exist. */
function serviceOf$3(ctx, name) {
	try {
		return ctx.get(name, false);
	} catch {
		return;
	}
}
/** The session behind one id, when both the service and the session exist. */
function sessionOf(ctx, sessionId) {
	if (sessionId === "") return void 0;
	try {
		return serviceOf$3(ctx, "sessions")?.get?.(sessionId);
	} catch {
		return;
	}
}
/** The session's measured context, when the meter can price it. */
function usedTokensOf(ctx, session) {
	if (session === void 0) return void 0;
	try {
		const measured = serviceOf$3(ctx, "tokenMeter")?.measure(session);
		return measured !== void 0 && Number.isFinite(measured.totalTokens) ? measured.totalTokens : void 0;
	} catch {
		return;
	}
}
/** Human text for one route-skip reason. */
const SKIP_TEXT = {
	disabled: "全局配置组已在设置中关闭",
	"llm-unavailable": "宿主没有 llm 服务",
	"source-provider-missing": "主模型所属供应商未注册",
	"adapter-seam-missing": "宿主未暴露适配器注册表",
	"route-taken": "该路由名已被其他适配器占用",
	"registration-failed": "注册失败，见宿主日志"
};
/**
* Answer one `groups` request from the Host.
* @param ctx - the Host context.
* @param settings - live Model Switch settings.
* @param runtime - the group-route registry.
* @param request - the untrusted request body.
* @returns the menu, priced against the session's live state.
*/
async function answerConfigGroupView(ctx, settings, runtime, request) {
	const body = request !== null && typeof request === "object" ? request : {};
	const sessionId = textOf$3(body.sessionId);
	const session = sessionOf(ctx, sessionId);
	const provider = sessionProviderOf(ctx, session, textOf$3(body.provider)) ?? "";
	const windows = /* @__PURE__ */ new Map();
	const unavailable = /* @__PURE__ */ new Map();
	for (const group of settings?.configGroups ?? []) {
		const status = runtime.statusOf(group.groupId);
		if (group.main !== void 0 && status?.registered !== true) {
			unavailable.set(group.groupId, SKIP_TEXT[status?.reason ?? "registration-failed"] ?? "路由不可用");
			continue;
		}
		const capacity = await runtime.capacityOf(group.groupId);
		windows.set(group.groupId, capacity.kind === "narrowed" ? {
			contextWindow: capacity.capacity.contextWindow,
			thresholdTokens: capacity.capacity.thresholdTokens
		} : void 0);
	}
	return configGroupSwitchView(settings, {
		provider,
		sessionId,
		usedTokens: usedTokensOf(ctx, session),
		windowOf: (groupId) => windows.get(groupId),
		unavailableOf: (groupId) => unavailable.get(groupId)
	});
}
//#endregion
//#region lib/types/context-budget.js
function textOf$2(value) {
	return typeof value === "string" ? value.trim() : "";
}
function serviceOf$2(ctx, name) {
	try {
		return ctx.get(name, false);
	} catch {
		return;
	}
}
/**
* The deployment default route, for a brand-new conversation that has no
* selection projection or request header yet.
* @param ctx - Host context exposing the official `agentDefaultModel` service.
* @returns The complete default pair, or undefined when no complete pair exists.
*/
function deploymentDefaultRouteOf(ctx) {
	try {
		const selection = serviceOf$2(ctx, "agentDefaultModel")?.currentSelection?.();
		const provider = textOf$2(selection?.provider);
		const model = textOf$2(selection?.model);
		return provider === "" || model === "" ? void 0 : {
			provider,
			model
		};
	} catch {
		return;
	}
}
/**
* Price the effective window and trigger for one session's current route.
* @param ctx - Host context.
* @param settings - live Model Switch settings.
* @param request - connection payload carrying at least `sessionId` (provider optional).
* @returns the effective plan, or undefined when the route cannot be priced.
*/
async function effectiveContextForSession(ctx, settings, request) {
	const body = request !== null && typeof request === "object" ? request : {};
	const sessionId = textOf$2(body.sessionId);
	const session = sessionId === "" ? void 0 : serviceOf$2(ctx, "sessions")?.get?.(sessionId);
	let config;
	try {
		config = session?.requestHeader?.()?.config;
	} catch {
		config = void 0;
	}
	let provider = textOf$2(body.provider) || textOf$2(config?.provider);
	let model = textOf$2(body.model) || textOf$2(config?.model);
	if (provider === "" && model === "") {
		const fallback = deploymentDefaultRouteOf(ctx);
		if (fallback !== void 0) {
			provider = fallback.provider;
			model = fallback.model;
		}
	}
	if (provider === "" || model === "") return void 0;
	const llm = serviceOf$2(ctx, "llm");
	if (llm === void 0) return void 0;
	let info;
	try {
		info = await llm.resolveModelInfo(provider, model);
	} catch {
		return;
	}
	const native = info.context?.contextWindow;
	if (native === void 0) return void 0;
	const route = resolveCapabilityRoute(settings, provider, "compaction", sessionId === "" ? void 0 : sessionId);
	let compactWindow;
	if (route !== void 0) try {
		compactWindow = (await llm.resolveModelInfo(route.provider, route.model)).context?.contextWindow;
	} catch {
		compactWindow = void 0;
	}
	const loader = serviceOf$2(ctx, "loader");
	const entry = officialCompactionEntry(loader);
	const forwarded = entry === void 0 ? {} : forwardedConfig(entry);
	const policy = resolveEnginePolicy(forwarded, provider, model);
	const reserved = (typeof config?.maxTokens === "number" && Number.isSafeInteger(config.maxTokens) && config.maxTokens >= 0 ? config.maxTokens : void 0) ?? info.defaultMaxTokens ?? 0;
	return planEffectiveContext({
		nativeWindowTokens: native,
		compactWindowTokens: compactWindow,
		windowSync: settings?.contextWindowSync !== false,
		reservedCompletionTokens: reserved,
		policy,
		autoHeadroom: settings?.compactionAutoHeadroom === true,
		manualHeadroomTokens: settings?.compactionHeadroomTokens
	});
}
//#endregion
//#region lib/types/session-group-apply.js
/**
* Applying a session's stored group to its live agent.
*
* The stored state (`sessionGroupState`) is the intent; this module makes the
* live agent match it. A session with a live agent is switched immediately
* through the public `agent.model.select`; a cold session has no agent yet, so
* the intent is recorded and applied the first time an agent event arrives
* (`agent/status` or `agent/pre-step`). Hidden group routes cannot be chosen
* through the model catalog, so this is the only path into a group.
*
* @module
*/
/** A trimmed string from an untrusted field, or ''. */
function textOf$1(value) {
	return typeof value === "string" ? value.trim() : "";
}
/**
* Per-process markers, keyed by the Session object.
*
* `selecting` is set while this module itself selects, so its own
* `model/selection` events are never read as a user's pick. `applied` remembers
* the sessions this process moved onto a group route. `left` remembers the
* sessions a user took out of their group through the official model seat:
* their stored state is not applied again until they enter a group on purpose.
*/
const selecting = /* @__PURE__ */ new WeakSet();
const applied = /* @__PURE__ */ new WeakSet();
const left = /* @__PURE__ */ new WeakSet();
/** The Session object behind one id, when the Host still has it. */
function sessionObjectOf(ctx, sessionId) {
	if (sessionId === "") return void 0;
	try {
		const session = serviceOf$1(ctx, "sessions")?.get?.(sessionId);
		return session !== null && typeof session === "object" ? session : void 0;
	} catch {
		return;
	}
}
/** The provider of the selection the session's last request consumed. */
function lastUsedProviderOf(ctx, session) {
	return textOf$1(modelSelectionStateOf(ctx, session)?.lastUsed?.provider);
}
/** The live agent behind one session id, when one is mounted. */
function serviceOf$1(ctx, name) {
	try {
		return ctx.get(name, false);
	} catch {
		return;
	}
}
/** The live agent behind one session id, when one is mounted. */
function agentOf(ctx, sessionId) {
	if (sessionId === "") return void 0;
	try {
		const agent = serviceOf$1(ctx, "agents")?.get?.(sessionId);
		return agent !== null && typeof agent === "object" ? agent : void 0;
	} catch {
		return;
	}
}
/** The deployment-wide default selection, used when a session left no home model. */
function defaultSelection(ctx) {
	try {
		const selection = serviceOf$1(ctx, "agentDefaultModel")?.currentSelection?.();
		const provider = textOf$1(selection?.provider);
		const model = textOf$1(selection?.model);
		if (provider === "" || model === "") return void 0;
		const effort = textOf$1(selection?.reasoningEffort);
		return effort === "" ? {
			provider,
			model
		} : {
			provider,
			model,
			reasoningEffort: effort
		};
	} catch {
		return;
	}
}
/** One group's target selection, or why it has none. */
function groupSelection(group) {
	if (group.main === void 0) return void 0;
	return group.main.reasoningEffort === void 0 ? {
		provider: twinRouteOf(group.groupId),
		model: group.main.model
	} : {
		provider: twinRouteOf(group.groupId),
		model: group.main.model,
		reasoningEffort: group.main.reasoningEffort
	};
}
/** Whether the agent already runs one selection (effort is optional on both sides). */
function sameSelection(current, target) {
	if (current.provider !== target.provider || current.model !== target.model) return false;
	return target.reasoningEffort === void 0 || current.effort === target.reasoningEffort;
}
/**
* The selection one session's stored state asks for.
* @param ctx - the Host context.
* @param settings - live Model Switch settings.
* @param runtime - the group-route registry.
* @param sessionId - the session being applied.
* @param currentProvider - the provider the agent runs right now.
* @returns the target selection, `none` when nothing should change, or a reason.
*/
function desiredSelection(ctx, settings, runtime, sessionId, currentProvider) {
	const state = settings?.sessionGroupState?.[sessionId];
	if (state === void 0) return { kind: "none" };
	const onTwin = groupIdOfTwinRoute(currentProvider) !== void 0;
	if (state.groupId === "") {
		if (!onTwin) return { kind: "none" };
		const home = state.home ?? defaultSelection(ctx);
		if (home === void 0) return {
			kind: "unavailable",
			reason: "no-home-selection"
		};
		return {
			kind: "target",
			selection: home.reasoningEffort === void 0 ? {
				provider: home.provider,
				model: home.model
			} : {
				provider: home.provider,
				model: home.model,
				reasoningEffort: home.reasoningEffort
			}
		};
	}
	const group = configGroupOf(settings?.configGroups, state.groupId);
	if (group === void 0) return {
		kind: "unavailable",
		reason: "unknown-group"
	};
	const selection = groupSelection(group);
	if (selection === void 0) return { kind: "none" };
	const status = runtime.statusOf(group.groupId);
	if (status?.registered !== true) return {
		kind: "unavailable",
		reason: status?.reason ?? "route-unavailable"
	};
	return {
		kind: "target",
		selection
	};
}
/**
* Make one live agent match its stored group.
* @param ctx - the Host context.
* @param settings - live Model Switch settings.
* @param runtime - the group-route registry.
* @param agent - the live agent (or anything shaped like one).
* @returns what happened; `unchanged` when the agent is not one this Host can switch.
*/
function applyAgentGroup(ctx, settings, runtime, agent) {
	if (agent === null || typeof agent !== "object") return { status: "unchanged" };
	const face = agent;
	const sessionId = textOf$1(face.session?.id);
	if (sessionId === "") return { status: "unchanged" };
	const select = face.model?.select;
	if (typeof select !== "function") return { status: "unchanged" };
	const session = face.session !== null && typeof face.session === "object" ? face.session : void 0;
	if (session !== void 0 && left.has(session)) return { status: "unchanged" };
	let currentProvider = "";
	let currentModel = "";
	let currentEffort = "";
	try {
		const current = face.model?.current?.();
		currentProvider = textOf$1(current?.provider);
		currentModel = textOf$1(current?.model);
		currentEffort = textOf$1(current?.reasoningEffort);
	} catch {
		return {
			status: "unavailable",
			reason: "model-state-unreadable"
		};
	}
	const desired = desiredSelection(ctx, settings, runtime, sessionId, currentProvider);
	if (desired.kind === "none") return { status: "unchanged" };
	if (desired.kind === "unavailable") return desired.reason === "unknown-group" ? {
		status: "unknown-group",
		reason: desired.reason
	} : {
		status: "unavailable",
		reason: desired.reason
	};
	if (sameSelection({
		provider: currentProvider,
		model: currentModel,
		effort: currentEffort
	}, desired.selection)) return { status: "unchanged" };
	try {
		if (session !== void 0) selecting.add(session);
		select.call(face.model, desired.selection);
		if (session !== void 0) {
			if (groupIdOfTwinRoute(desired.selection.provider) !== void 0) applied.add(session);
			else applied.delete(session);
		}
	} catch (cause) {
		return {
			status: "unavailable",
			reason: cause instanceof Error ? cause.message : String(cause)
		};
	} finally {
		if (session !== void 0) selecting.delete(session);
	}
	return { status: "applied" };
}
/** The provider a live agent runs, or '' when it is not readable. */
function agentProviderOf(agent) {
	try {
		return textOf$1(agent?.model?.current?.()?.provider);
	} catch {
		return "";
	}
}
/**
* Record which session's group the deployment-wide memory route follows.
*
* `dsh-prime-memory` owns one live route for the whole process, so a dialog
* switch cannot be per session; the contract shipped here is "the group switched
* to most recently". The provider decides how that group resolves: the agent's
* live route once it moved, else the stored home, else whatever the session last
* ran, and `''` for a cold session (a stored group resolves without a provider).
* @param ctx - the Host context.
* @param settings - live Model Switch settings.
* @param sessionId - the session the switch happened in.
* @param agent - that session's live agent, when mounted.
* @param session - the session object, when the Host still has it.
*/
function recordMemoryTarget(ctx, settings, sessionId, groupId, agent, session) {
	const provider = agentProviderOf(agent) || textOf$1(settings?.sessionGroupState?.[sessionId]?.home?.provider) || (session === void 0 ? "" : lastUsedProviderOf(ctx, session));
	noteMemoryRouteTarget(sessionId, provider, groupId);
	try {
		ctx.emit?.("model-switch/memory-route-target");
	} catch {}
}
/**
* Answer one `switch-group` request: the client has already written the
* session's state, and this applies it to the live agent at once when there is
* one. The block decision is re-priced here, because the session's context may
* have grown since the menu was opened.
* @param ctx - the Host context.
* @param settings - live Model Switch settings.
* @param runtime - the group-route registry.
* @param request - the untrusted request body: `{ sessionId, groupId }`.
* @returns what happened.
*/
async function answerSwitchGroup(ctx, settings, runtime, request) {
	const body = request !== null && typeof request === "object" ? request : {};
	const sessionId = textOf$1(body.sessionId);
	const groupId = textOf$1(body.groupId);
	if (sessionId === "") return {
		status: "unavailable",
		reason: "no-session"
	};
	if (groupId !== "" && configGroupOf(settings?.configGroups, groupId) === void 0) return {
		status: "unknown-group",
		reason: "unknown-group"
	};
	const option = (await answerConfigGroupView(ctx, settings, runtime, { sessionId })).groups.find((row) => row.id === groupId);
	if (option === void 0) return {
		status: "unknown-group",
		reason: "unknown-group"
	};
	if (option.blocked !== void 0 && option.blocked !== "already-active") return {
		status: "blocked",
		reason: option.detail ?? option.blocked
	};
	const session = sessionObjectOf(ctx, sessionId);
	if (session !== void 0) left.delete(session);
	const agent = agentOf(ctx, sessionId);
	const result = agent === void 0 ? { status: "queued" } : applyAgentGroup(ctx, settings, runtime, agent);
	recordMemoryTarget(ctx, settings, sessionId, groupId, agent, session);
	return result;
}
/** The durable entry list a settings write patches back. */
function sessionGroupEntries(settings) {
	return Object.entries(settings?.sessionGroupState ?? {}).map(([session, row]) => ({
		session,
		groupId: row.groupId,
		homeProvider: row.home?.provider ?? "",
		homeModel: row.home?.model ?? "",
		homeReasoningEffort: row.home?.reasoningEffort ?? ""
	}));
}
/** Sessions whose stored group is being dropped right now, so events never stack writes. */
const droppingGroups = /* @__PURE__ */ new Set();
/**
* Drop one session's stored group without asking the release policy.
*
* Used when the Host itself observed the user leaving (an official `model/selection`
* on another supplier): the decision is already made, only the durable write is
* left. `left` alone would not survive a restart or a hot reload, and the stale
* entry would put the session back into the group on the next agent event.
* @param ctx - the Host context.
* @param settings - live Model Switch settings (read again by the caller on retry).
* @param sessionId - the session whose entry is removed.
* @returns Whether the entry was written away.
*/
async function dropStoredGroup(ctx, settings, sessionId) {
	if (settings?.sessionGroupState?.[sessionId] === void 0) return false;
	if (droppingGroups.has(sessionId)) return false;
	droppingGroups.add(sessionId);
	try {
		const next = dropSessionGroupState(sessionGroupEntries(settings), sessionId);
		const forms = serviceOf$1(ctx, "settings");
		if (typeof forms?.update !== "function") return false;
		await forms.update(MODEL_SWITCH_CONFIG_ID, { sessionGroupState: next });
		return true;
	} catch (cause) {
		ctx.logger?.debug?.("model-switch: failed to drop a stored configuration group: " + (cause instanceof Error ? cause.message : String(cause)));
		return false;
	} finally {
		droppingGroups.delete(sessionId);
	}
}
/**
* Forget one session's stored group.
*
* The official model seat cannot resolve a hidden route, so a user who picks a
* model there has left the group without the switcher knowing. The client asks
* for this write instead of making it: its own settings snapshot can be older
* than the state (another window, a script or a TUI wrote it), while here the
* read and the write are both against the live settings. Other sessions keep
* their state; the session is also marked as having left, so a state that
* reappears cannot be applied before the user enters a group again.
* @param ctx - the Host context.
* @param settings - live Model Switch settings.
* @param request - the untrusted request body: `{ sessionId }`.
* @returns what happened.
*/
async function releaseStoredGroup(ctx, settings, request) {
	const body = request !== null && typeof request === "object" ? request : {};
	const sessionId = textOf$1(body.sessionId);
	const nextProvider = textOf$1(body.provider);
	if (sessionId === "") return {
		status: "unavailable",
		reason: "no-session"
	};
	const stored = settings?.sessionGroupState?.[sessionId];
	if (stored === void 0 || stored.groupId === "") return { status: "absent" };
	const group = configGroupOf(settings?.configGroups, stored.groupId);
	if (group !== void 0 && group.main === void 0) {
		if (nextProvider === "" || groupIdOfTwinRoute(nextProvider) !== void 0) return { status: "kept" };
		if (!shouldReleaseGroupOnPick(stored, group, nextProvider)) return { status: "kept" };
	}
	const next = dropSessionGroupState(sessionGroupEntries(settings), sessionId);
	const forms = serviceOf$1(ctx, "settings");
	if (typeof forms?.update !== "function") return {
		status: "unavailable",
		reason: "settings-seam-missing"
	};
	try {
		await forms.update(MODEL_SWITCH_CONFIG_ID, { sessionGroupState: next });
	} catch (cause) {
		return {
			status: "unavailable",
			reason: cause instanceof Error ? cause.message : String(cause)
		};
	}
	const session = sessionObjectOf(ctx, sessionId);
	if (session !== void 0) left.add(session);
	return { status: "released" };
}
/**
* Apply stored groups as agents come and go.
*
* Both listeners are the ones the official compaction engine already uses, so
* they fire for every agent in the process. Applying is idempotent: an agent
* that already matches its state is left alone.
*/
function installSessionGroupApply(ctx, readSettings, runtime) {
	const apply = (agent) => {
		try {
			applyAgentGroup(ctx, readSettings(), runtime, agent);
		} catch (cause) {
			ctx.logger.warn("model-switch: failed to apply a stored configuration group");
			ctx.logger.warn(cause);
		}
	};
	prepareModelSelectionProjection(ctx);
	const on = ctx.on.bind(ctx);
	on("agent/status", (payload) => {
		apply(payload?.agent);
	});
	on("agent/pre-step", (payload, next) => {
		apply(payload?.agent);
		return typeof next === "function" ? next() : void 0;
	});
	ctx.on.bind(ctx)("session/event", (session, event) => {
		if (session === null || typeof session !== "object") return;
		if (selecting.has(session)) return;
		const record = event !== null && typeof event === "object" ? event : void 0;
		if (record?.type !== "model/selection") return;
		const data = record.data !== null && typeof record.data === "object" ? record.data : void 0;
		const provider = textOf$1(data?.provider);
		const model = textOf$1(data?.model);
		if (provider === "" || model === "") return;
		const sessionId = textOf$1(session.id);
		if (sessionId === "") return;
		const settings = readSettings();
		const state = settings?.sessionGroupState?.[sessionId];
		if (state === void 0 || state.groupId === "") return;
		const group = configGroupOf(settings?.configGroups, state.groupId);
		const leave = () => {
			left.add(session);
			dropStoredGroup(ctx, settings, sessionId);
		};
		if (group?.main === void 0) {
			if (group === void 0) return;
			const home = (state.home?.provider ?? "").trim();
			if (home !== "") {
				if (provider === home) return;
				leave();
				return;
			}
			const previous = lastUsedProviderOf(ctx, session);
			if (previous === "" || previous === provider) return;
			leave();
			return;
		}
		if (groupIdOfTwinRoute(provider) === group.groupId) return;
		if (!applied.has(session) && groupIdOfTwinRoute(lastUsedProviderOf(ctx, session)) !== group.groupId) return;
		leave();
	});
}
//#endregion
//#region lib/types/plan-file.js
/**
* The plan document a reviewed Plan leaves in the project.
*
* A goal objective can point at the session log instead, but a log entry is not
* an artifact: it cannot be opened, edited, diffed or handed to another session.
* The document is written under the session workspace so the same relative path
* resolves for the model (`read` resolves against its working directory), for the
* user, and for any later session in that project.
*
* Every write is best-effort: a read-only workspace or a refused directory drops
* the path and leaves the objective on its log pointer. Losing the file must
* never lose the goal.
*
* @module
*/
/** Directory the plan documents live in, relative to the session workspace. */
const PLAN_DIR = ".dsh/plan";
/** What {@link PLAN_IGNORE} contains: only the plan directory, relative to itself. */
const PLAN_IGNORE_CONTENT = "plan/\n";
/** Absolute workspace root a document is written under, or undefined when unusable. */
function workspaceRoot(workspace) {
	if (typeof workspace !== "string") return void 0;
	const trimmed = workspace.trim();
	if (trimmed === "" || !isAbsolute(trimmed)) return void 0;
	return trimmed;
}
/**
* Local-time stamp of one write, precise to the second.
*
* Windows file names cannot carry `:`, so the time separator is `-`; the value
* still sorts chronologically inside one directory.
* @param at - the moment the plan was armed.
* @returns `YYYYMMDD-HHmmss`.
*/
function planStamp(at) {
	const pad = (value) => String(value).padStart(2, "0");
	return `${String(at.getFullYear()) + pad(at.getMonth() + 1) + pad(at.getDate())}-${pad(at.getHours())}${pad(at.getMinutes())}${pad(at.getSeconds())}`;
}
/**
* Short, file-name-safe form of a session id.
*
* The full id lives in the document header; the name only has to say which
* session armed the goal, so the first eight characters of the uuid are enough
* and keep the name readable.
* @param sessionId - the owning session.
* @returns eight characters, or `anon` when nothing usable is left.
*/
function shortSessionId(sessionId) {
	const bare = sessionId.trim().replace(/^session-/, "").replace(/[^A-Za-z0-9]/g, "");
	return bare === "" ? "anon" : bare.slice(0, 8);
}
/**
* File name of one plan document.
*
* The timestamp comes first so a directory listing reads chronologically; the
* session suffix says which session armed it.
* @param input - write time and owning session.
* @returns `plan_<YYYYMMDD-HHmmss>_<session>.md`.
*/
function planFileName(input) {
	return `plan_${planStamp(input.at)}_${shortSessionId(input.sessionId)}.md`;
}
/**
* Render one document: a provenance header, then the plan verbatim.
*
* The header is an HTML comment so markdown renderers ignore it, while the model
* and a human can both tell which logged call this file came from and whether the
* body still matches what was approved (the digest is over the body alone).
* @param input - the plan and its provenance.
* @returns the file contents.
*/
function renderPlanDocument(input) {
	const body = input.plan.replace(/\r\n/g, "\n");
	const digest = createHash("sha256").update(body, "utf8").digest("hex");
	return [...[
		"<!-- dsh-model-switch plan",
		`session: ${input.sessionId}`,
		`seq: ${input.seq}`,
		...input.callId === void 0 ? [] : [`call: ${input.callId}`],
		`created: ${input.at.toISOString()}`,
		`sha256: ${digest}`,
		"-->",
		""
	], body].join("\n");
}
/**
* Keep only the newest documents of one directory.
*
* Best-effort by design: a lock or a permission error leaves the extra files in
* place, because losing an old plan is worse than keeping one too many.
* @param dir - the plan directory.
* @param keep - how many documents to keep.
*/
function prunePlanFiles(dir, keep = 10) {
	try {
		const documents = readdirSync(dir).filter((name) => name.startsWith("plan_") && name.endsWith(".md")).map((name) => ({
			name,
			at: statSync(join(dir, name)).mtimeMs
		})).sort((left, right) => right.at - left.at);
		for (const stale of documents.slice(keep)) rmSync(join(dir, stale.name), { force: true });
	} catch {}
}
/**
* Create the plan-directory ignore, or narrow the one an older version wrote.
*
* Three cases, and only the first two write: a missing file gets the current
* content; a file byte-identical to PLAN_IGNORE_LEGACY is narrowed to
* PLAN_IGNORE_CONTENT; anything else is the user own rule set and is left alone,
* so a hand-written ignore survives an upgrade.
* @param file - absolute path of the `.dsh/.gitignore` to settle.
*/
function ensurePlanIgnore(file) {
	try {
		if (!existsSync(file)) {
			writeFileSync(file, PLAN_IGNORE_CONTENT, "utf8");
			return;
		}
		if (readFileSync(file, "utf8") === "*\n") writeFileSync(file, PLAN_IGNORE_CONTENT, "utf8");
	} catch {}
}
/**
* Write one plan document under a workspace.
*
* @param workspace - the session workspace root (absolute).
* @param input - the plan and its provenance.
* @returns the relative and absolute paths, or undefined when nothing was written.
*/
function writePlanDocument(workspace, input) {
	const root = workspaceRoot(workspace);
	if (root === void 0) return void 0;
	const plan = input.plan.trim();
	if (plan === "" || plan.length > 1048576) return void 0;
	try {
		const dotDsh = join(root, ".dsh");
		const dir = join(dotDsh, "plan");
		mkdirSync(dir, { recursive: true });
		ensurePlanIgnore(join(dotDsh, ".gitignore"));
		const name = uniquePlanName(dir, planFileName(input));
		const absolute = join(dir, name);
		writeFileSync(absolute, renderPlanDocument({
			...input,
			plan
		}), "utf8");
		prunePlanFiles(dir);
		return {
			path: `${PLAN_DIR}/${name}`,
			absolute
		};
	} catch {
		return;
	}
}
/**
* One free file name in a directory: the plain name, else `-2`, `-3`…
* @param dir - the plan directory.
* @param name - the preferred name.
* @returns a name no file in `dir` uses.
*/
function uniquePlanName(dir, name) {
	if (!existsSync(join(dir, name))) return name;
	const stem = name.endsWith(".md") ? name.slice(0, -3) : name;
	for (let index = 2; index < 10; index += 1) {
		const candidate = `${stem}-${index}.md`;
		if (!existsSync(join(dir, candidate))) return candidate;
	}
	return name;
}
//#endregion
//#region lib/types/rpc-payload.js
/**
* Small readers for the untrusted JSON payloads that arrive on this plugin's own
* RPC endpoints.
*
* An endpoint handler must never throw on a malformed body and never read an
* unknown field as a value: every helper answers a neutral default for anything
* that is not the expected shape, so a bad request becomes an empty answer
* instead of a 500.
*
* @module
*/
/** A trimmed string, or '' for anything else. */
function textOf(value) {
	return typeof value === "string" ? value.trim() : "";
}
/** A plain record view of an untrusted payload, or undefined for arrays, null and primitives. */
function recordOf(value) {
	return value !== null && typeof value === "object" && !Array.isArray(value) ? value : void 0;
}
/**
* Read one optional service without throwing on a context that lacks it.
*
* Callers pass the service name as a plain string and get the live service back,
* which keeps every optional read a one-liner instead of a try around ctx.get.
* @param ctx - the row's context.
* @param name - the service name.
* @returns the service, or undefined when it is absent or unreadable.
*/
function optionalService(ctx, name) {
	if (ctx === null || typeof ctx !== "object") return void 0;
	try {
		const get = ctx.get;
		if (typeof get !== "function") return void 0;
		return get.call(ctx, name, false);
	} catch {
		return;
	}
}
/** Event type of a logged tool call; a result event never carries the arguments. */
const TOOL_CALL_EVENT = "tool/call";
/**
* How far back the cold read looks.
*
* A plan call is recent by construction (the card arms the goal while the review
* is on screen), and a whole-log read on a compacted session is the expensive
* case this module exists to avoid. 4000 events covers a long turn.
*/
const TAIL_WINDOW = 8e3;
/**
* The plan text inside one logged plan call.
*
* The arguments are the tool-input JSON the model produced, so this is the plan
* exactly as approved, not a re-rendered copy.
* @param event - one untrusted log event.
* @returns the plan markdown, or undefined when the event is not a usable call.
*/
function planTextOf(event) {
	const record = recordOf(event);
	if (record === void 0) return void 0;
	if (textOf(record["type"]) !== TOOL_CALL_EVENT) return void 0;
	const data = recordOf(record["data"]);
	if (textOf(data?.["name"]) !== "exit_plan_mode") return void 0;
	const raw = data?.["arguments"];
	if (typeof raw !== "string" || raw === "") return void 0;
	try {
		const plan = recordOf(JSON.parse(raw))?.["plan"];
		return typeof plan === "string" && plan.trim() !== "" ? plan : void 0;
	} catch {
		return;
	}
}
/**
* Newest plan call in one event list.
*
* The log is order-preserving, but the caller may hand a filtered or reordered
* window, so the maximum is taken rather than the last entry. The text rides
* along when that same event carries it, which saves a second read.
* @param events - untrusted events, in log order or not.
* @returns the call, or undefined when the window holds none.
*/
function newestPlanCall(events) {
	if (!Array.isArray(events)) return void 0;
	let newest;
	for (const item of events) {
		const record = recordOf(item);
		if (record === void 0) continue;
		if (textOf(record["type"]) !== TOOL_CALL_EVENT) continue;
		const data = recordOf(record["data"]);
		if (textOf(data?.["name"]) !== "exit_plan_mode") continue;
		const seq = record["seq"];
		if (typeof seq !== "number" || !Number.isSafeInteger(seq) || seq < 0) continue;
		if (newest !== void 0 && seq <= newest.seq) continue;
		const plan = planTextOf(item);
		const callId = textOf(data?.["callId"]);
		newest = {
			seq,
			...plan === void 0 ? {} : { plan },
			...callId === "" ? {} : { callId }
		};
	}
	return newest;
}
/**
* Newest plan-call seq in one event list.
* @param events - untrusted events, in log order or not.
* @returns the highest safe-integer seq of a plan call, or undefined.
*/
function newestPlanCallSeq(events) {
	return newestPlanCall(events)?.seq;
}
/** Newest plan call this process saw, per session id. */
const planSeqs = /* @__PURE__ */ new Map();
/** Documents already written this process, keyed by session id and seq. */
const planPaths = /* @__PURE__ */ new Map();
/**
* Record every plan call this process sees.
*
* The tap is the cheap path: a plan reviewed in a live session is answered from
* memory, with no log read at all. It stays a plain map keyed by session id, so a
* resumed session simply misses and falls back to the tail read.
* @param ctx - the Host context that owns the tap.
*/
function watchPlanCalls(ctx) {
	ctx.on.bind(ctx)("session/event", (session, event) => {
		const sessionId = textOf(recordOf(session)?.["id"]);
		if (sessionId === "") return;
		const seq = newestPlanCallSeq([event]);
		if (seq === void 0) return;
		const previous = planSeqs.get(sessionId);
		if (previous === void 0 || seq > previous) planSeqs.set(sessionId, seq);
	});
}
/** One exact event, read through whichever path the session exposes. */
async function eventAt(session, seq) {
	if (session.readEvents !== void 0) return (await session.readEvents(seq, seq + 1))[0];
	return session.snapshotEvents?.(seq, seq + 1)?.[0];
}
/**
* Write the document for one plan call, reusing an earlier write in this process.
*
* @param session - the owning session, when the Host still has it.
* @param sessionId - the owning session id.
* @param call - the plan call to write.
* @returns the project-relative path, or undefined when nothing was written.
*/
async function persistPlan(session, sessionId, call) {
	const key = sessionId + ":" + String(call.seq);
	const cached = planPaths.get(key);
	if (cached !== void 0) return cached;
	if (session === void 0) return void 0;
	let plan = call.plan;
	if (plan === void 0) plan = planTextOf(await eventAt(session, call.seq));
	if (plan === void 0) return void 0;
	const written = writePlanDocument(session.header?.cwd, {
		sessionId,
		seq: call.seq,
		...call.callId === void 0 ? {} : { callId: call.callId },
		at: /* @__PURE__ */ new Date(),
		plan
	});
	if (written === void 0) return void 0;
	planPaths.set(key, written.path);
	return written.path;
}
/**
* Resolve whether this session plan can be read from its own event log.
*
* Every failure (no session id, no sessions service, a storage error, no plan
* call in the window) answers readable: false instead of throwing: the card still
* arms the goal, and its objective then carries the plan body.
* @param ctx - the row context.
* @param payload - the untrusted client payload: `sessionId`, and `persist` when
* the caller is arming a goal and wants the document written.
* @returns the pointer, with the seq only when the read is known to work.
*/
async function resolvePlanEvent(ctx, payload) {
	const body = recordOf(payload);
	const sessionId = textOf(body?.["sessionId"]);
	if (sessionId === "") return { readable: false };
	const persist = body?.["persist"] === true;
	const sessionOf = () => optionalService(ctx, "sessions")?.get?.(sessionId);
	const tapped = planSeqs.get(sessionId);
	if (tapped !== void 0) {
		const path = persist ? await persistPlan(sessionOf(), sessionId, { seq: tapped }) : void 0;
		return path === void 0 ? {
			readable: true,
			seq: tapped
		} : {
			readable: true,
			seq: tapped,
			path
		};
	}
	const session = sessionOf();
	if (session === void 0) return { readable: false };
	const total = typeof session.seq === "number" && Number.isSafeInteger(session.seq) ? session.seq : void 0;
	const call = await locatePlanCall(session, total === void 0 ? void 0 : Math.max(0, total - TAIL_WINDOW), textOf(body?.["callId"]));
	if (call === void 0) return { readable: false };
	planSeqs.set(sessionId, call.seq);
	const path = persist ? await persistPlan(session, sessionId, call) : void 0;
	return path === void 0 ? {
		readable: true,
		seq: call.seq
	} : {
		readable: true,
		seq: call.seq,
		path
	};
}
/**
* Find the plan call in a bounded tail of the log.
*
* Three fallbacks, each covering a real failure the cold path hits: a log read
* that throws (the async reader is the newer API, the snapshot is the older one),
* a call whose id the caller already knows (matching it beats "newest wins" when a
* session ran plan mode twice), and a tail that simply predates the call, which a
* second look at the whole log answers when the session is not huge.
* @param session - the owning session.
* @param from - first seq of the tail window.
* @param callId - the call id the client named, when it named one.
* @returns the newest usable plan call, or undefined.
*/
async function locatePlanCall(session, from, callId) {
	const readWindow = async (start) => {
		if (session.readEvents !== void 0) try {
			return await session.readEvents(start);
		} catch {}
		return session.snapshotEvents?.(start) ?? [];
	};
	try {
		const events = await readWindow(from);
		const call = (callId === "" ? void 0 : findPlanCallById(events, callId)) ?? newestPlanCall(events);
		if (call !== void 0) return call;
		if (from === void 0 || from === 0) return void 0;
		const all = await readWindow(0);
		return (callId === "" ? void 0 : findPlanCallById(all, callId)) ?? newestPlanCall(all);
	} catch {
		return;
	}
}
/**
* The plan call whose logged id matches, when the client named one.
*
* A session that ran plan mode twice has two calls; the card knows which review it
* is arming, so its id decides instead of "the newest wins".
* @param events - untrusted events.
* @param callId - the call id to match.
* @returns the matching call, or undefined.
*/
function findPlanCallById(events, callId) {
	if (!Array.isArray(events)) return void 0;
	for (const item of events) {
		const record = recordOf(item);
		if (record === void 0) continue;
		if (textOf(record["type"]) !== TOOL_CALL_EVENT) continue;
		const data = recordOf(record["data"]);
		if (textOf(data?.["name"]) !== "exit_plan_mode") continue;
		if (textOf(data?.["callId"]) !== callId) continue;
		const seq = record["seq"];
		if (typeof seq !== "number" || !Number.isSafeInteger(seq) || seq < 0) continue;
		const plan = planTextOf(item);
		return {
			seq,
			...plan === void 0 ? {} : { plan },
			callId
		};
	}
}
/**
* Write one plan document from the text the caller already holds.
*
* Arming a goal must not depend on locating the call in the session log: the card
* carries the approved text itself, and the log is only where a fallback pointer
* comes from. Reading the log first made the document unreachable whenever the
* call sat outside the tail window, which is exactly the case a long session hits.
* @param ctx - the row context.
* @param payload - the untrusted client payload: `sessionId`, `plan`, optional `callId`.
* @returns the written path, or the reason it could not be written.
*/
async function writePlanFromClient(ctx, payload) {
	const body = recordOf(payload);
	const sessionId = textOf(body?.["sessionId"]);
	if (sessionId === "") return { reason: "no-session" };
	const plan = body?.["plan"];
	if (typeof plan !== "string" || plan.trim() === "") return { reason: "no-plan" };
	if (plan.length > 1048576) return { reason: "plan-too-long" };
	const workspace = (optionalService(ctx, "sessions")?.get?.(sessionId))?.header?.cwd;
	if (workspace === void 0) return { reason: "no-workspace" };
	const callId = textOf(body?.["callId"]);
	const written = writePlanDocument(workspace, {
		sessionId,
		seq: planSeqs.get(sessionId) ?? 0,
		...callId === "" ? {} : { callId },
		at: /* @__PURE__ */ new Date(),
		plan
	});
	if (written === void 0) return { reason: "write-failed" };
	if (callId !== "") planPaths.set(sessionId + ":" + callId, written.path);
	return { path: written.path };
}
/**
* Resolve the Peer a Fetch-route RPC dispatches as.
*
* The 0.2/0.3 `HostConnectionHandle` exposes the owner Peer as `browserPeer`;
* Hosts built against the older connection API named the same dispatch
* identity `operator`. Both are read structurally so either Host works, and
* neither being present is tolerated: the endpoints below never read the
* argument, so the route still registers instead of failing the row.
*
* @param connection - the Host `connection` service, whatever shape it has.
* @returns the Host dispatch Peer, or undefined when the Host exposes none.
*/
function connectionPeerOf(connection) {
	if (connection === null || typeof connection !== "object") return void 0;
	const handle = connection;
	return handle.browserPeer ?? handle.operator;
}
function statusResponse(status) {
	return new Response(status === 415 ? "Unsupported Media Type" : status === 500 ? "Internal Server Error" : "Bad Request", { status });
}
function binaryResponse(rpcId, result) {
	const response = {
		type: "server-response",
		rpcId,
		result
	};
	if (!result.ok) return Response.json(response);
	const { attachments, ...value } = result;
	const envelope = {
		...response,
		result: value
	};
	if (attachments === void 0 || attachments.length === 0) return Response.json(envelope);
	const parts = new FormData();
	const attachmentMetadata = attachments.map((attachment, index) => {
		const part = `bytes-${index}`;
		parts.set(part, new Blob([new Uint8Array(attachment.bytes)]));
		return {
			path: [...attachment.path],
			codec: "bytes",
			part
		};
	});
	parts.set("metadata", JSON.stringify({
		...envelope,
		attachments: attachmentMetadata
	}));
	return new Response(parts);
}
async function handleFetchRpc(request, handler, peer) {
	if (request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase() !== "application/json") return statusResponse(415);
	let body;
	try {
		body = await request.json();
	} catch {
		return statusResponse(400);
	}
	const parsed = clientRequestSchema.safeParse(body);
	if (!parsed.success || parsed.data.method !== "plugin-rpc/model-switch") return statusResponse(400);
	const wrapped = parsed.data.payload;
	if (typeof wrapped !== "object" || wrapped === null || Array.isArray(wrapped)) return statusResponse(400);
	if (Object.keys(wrapped).some((key) => key !== "endpoint" && key !== "payload")) return statusResponse(400);
	const { endpoint, payload } = wrapped;
	if (typeof endpoint !== "string") return statusResponse(400);
	try {
		const result = await handler(endpoint, payload, request.signal, peer);
		return binaryResponse(parsed.data.rpcId, result);
	} catch {
		return statusResponse(500);
	}
}
/** Bounded long-poll on the existing registry; each caller owns and disposes its subscription. */
function capabilitiesRpc(registry, snapshot, lifetime, catalog = () => ({
	tools: [],
	recommended: [...DEFAULT_READ_ONLY_TOOLS]
}), status = () => ({
	held: false,
	allowedCalls: 0,
	skippedReadOnly: 0
}), groups, switchGroup, releaseGroup, planEvent, planWrite) {
	let revision = 0;
	let previous;
	const read = () => {
		const capabilities = snapshot();
		const signature = JSON.stringify({
			capabilities,
			providers: registry.list().map((entry) => entry.provider)
		});
		if (previous !== void 0 && signature !== previous) revision++;
		previous = signature;
		return {
			revision,
			capabilities
		};
	};
	return async (endpoint, payload, signal) => {
		if (endpoint === "tools") {
			if (payload === null || typeof payload !== "object" || Array.isArray(payload) || Object.keys(payload).length !== 0) return {
				ok: false,
				error: {
					details: {},
					code: "invalid-request",
					message: "Expected an empty payload"
				}
			};
			return {
				ok: true,
				value: {
					...catalog(),
					status: status()
				}
			};
		}
		if (endpoint === "groups") {
			if (groups === void 0) return {
				ok: false,
				error: {
					details: {},
					code: "unsupported",
					message: "Group switching is unavailable in this Host"
				}
			};
			return {
				ok: true,
				value: await groups(payload)
			};
		}
		if (endpoint === "switch-group") {
			if (switchGroup === void 0) return {
				ok: false,
				error: {
					details: {},
					code: "unsupported",
					message: "Group switching is unavailable in this Host"
				}
			};
			return {
				ok: true,
				value: await switchGroup(payload)
			};
		}
		if (endpoint === "release-group") {
			if (releaseGroup === void 0) return {
				ok: false,
				error: {
					details: {},
					code: "unsupported",
					message: "Group switching is unavailable in this Host"
				}
			};
			return {
				ok: true,
				value: await releaseGroup(payload)
			};
		}
		if (endpoint === "plan-event") {
			if (planEvent === void 0) return {
				ok: false,
				error: {
					details: {},
					code: "unsupported",
					message: "Plan documents are unavailable in this Host"
				}
			};
			return {
				ok: true,
				value: await planEvent(payload)
			};
		}
		if (endpoint === "plan-write") {
			if (planWrite === void 0) return {
				ok: false,
				error: {
					details: {},
					code: "unsupported",
					message: "Plan documents are unavailable in this Host"
				}
			};
			return {
				ok: true,
				value: await planWrite(payload)
			};
		}
		if (endpoint === "diagnostics") return {
			ok: true,
			value: {
				compaction: compactionDiagnostics,
				presetBridge: presetBridgeDiagnostics,
				timelineReportRouting: timelineReportRoutingStatus,
				titleRouting: titleRoutingStatus,
				planReviewRetention: planReviewRetentionStatus
			}
		};
		if (endpoint !== "capabilities") return {
			ok: false,
			error: {
				details: {},
				code: "unknown-endpoint",
				message: "Unknown Model Switch endpoint"
			}
		};
		if (payload === null || typeof payload !== "object" || Array.isArray(payload) || Object.keys(payload).some((key) => key !== "revision")) return {
			ok: false,
			error: {
				details: {},
				code: "invalid-request",
				message: "Expected optional revision"
			}
		};
		const requested = payload.revision;
		if (requested !== void 0 && (typeof requested !== "number" || !Number.isSafeInteger(requested) || requested < 0)) return {
			ok: false,
			error: {
				details: {},
				code: "invalid-request",
				message: "Invalid capabilities revision"
			}
		};
		if (requested === read().revision && !lifetime.aborted && !signal.aborted) await new Promise((resolve) => {
			const finish = () => {
				clearTimeout(timer);
				unsubscribe();
				signal.removeEventListener("abort", finish);
				lifetime.removeEventListener("abort", finish);
				resolve();
			};
			const unsubscribe = registry.subscribe(finish);
			const timer = setTimeout(finish, 2e4);
			signal.addEventListener("abort", finish, { once: true });
			lifetime.addEventListener("abort", finish, { once: true });
		});
		if (lifetime.aborted || signal.aborted) return {
			ok: false,
			error: {
				details: {},
				code: "cancelled",
				message: "Capabilities subscription closed"
			}
		};
		return {
			ok: true,
			value: read()
		};
	};
}
function installCapabilitiesRpc(ctx, registry, snapshot, groupProviders) {
	ctx.inject(["connection"], (scope) => scope.effect(() => {
		const lifetime = new AbortController();
		const handler = capabilitiesRpc(registry, snapshot, lifetime.signal, () => ({
			tools: readToolCatalog(ctx),
			recommended: [...DEFAULT_READ_ONLY_TOOLS]
		}), () => ({
			held: autoReviewStatus.held,
			allowedCalls: autoReviewStatus.allowedCalls,
			skippedReadOnly: autoReviewStatus.skippedReadOnly,
			automode: automodeCompatView(),
			primeMemory: {
				installed: primeMemoryCompatStatus.installed,
				route: primeMemoryCompatStatus.route,
				routeSkipped: primeMemoryCompatStatus.routeSkipped,
				replays: primeMemoryCompatStatus.replays,
				target: memoryRouteTargetOf() ?? null
			},
			visionRouter: {
				installed: visionRouterCompatStatus.installed,
				route: visionRouterCompatStatus.route,
				routeSkipped: visionRouterCompatStatus.routeSkipped,
				replays: visionRouterCompatStatus.replays
			},
			timelineReport: {
				installed: timelineReportConfigStatus.installed,
				maxTokens: timelineReportConfigStatus.maxTokens,
				wanted: timelineReportConfigStatus.wanted,
				routeSkipped: timelineReportConfigStatus.skipped,
				replays: timelineReportConfigStatus.replays
			},
			auxiliaryModel: {
				state: auxiliaryDelegationStatus.state,
				override: auxiliaryDelegationStatus.override,
				tasks: auxiliaryDelegationStatus.tasks,
				missing: auxiliaryDelegationStatus.missing,
				migratedAt: auxiliaryDelegationStatus.migratedAt,
				hookAt: auxiliaryDelegationStatus.hookAt,
				migrationFailed: auxiliaryDelegationStatus.migrationFailed,
				probe: auxiliaryDelegationStatus.probe
			},
			compaction: {
				mounts: compactionMountTelemetry.mounts,
				...compactionMountTelemetry.lastMountAt === 0 ? {} : { lastMountAt: compactionMountTelemetry.lastMountAt }
			},
			reviewTimeout: {
				configuredMs: reviewTimeoutStatus.configuredMs,
				applied: reviewTimeoutStatus.applied,
				hotApplied: reviewTimeoutStatus.hotApplied,
				hot: reviewTimeoutStatus.hot,
				hotReason: reviewTimeoutStatus.hotReason
			},
			subagentDiscoveryHint: {
				installed: subagentDiscoveryHintStatus.installed,
				toolWrapped: subagentDiscoveryHintStatus.toolWrapped
			}
		}), async (payload) => {
			const settings = currentSettings(ctx);
			const view = await answerConfigGroupView(ctx, settings, groupProviders, payload);
			const effective = await effectiveContextForSession(ctx, settings, payload);
			return effective === void 0 ? view : {
				...view,
				effective
			};
		}, (payload) => answerSwitchGroup(ctx, currentSettings(ctx), groupProviders, payload), (payload) => releaseStoredGroup(ctx, currentSettings(ctx), payload), (payload) => resolvePlanEvent(ctx, payload), (payload) => writePlanFromClient(ctx, payload));
		/** Live Model Switch settings, when the host service is reachable. */
		function currentSettings(ctx) {
			try {
				return ctx.get("modelSwitch", false)?.currentSettings();
			} catch {
				return;
			}
		}
		const dispose = scope.connection.fetch.register({
			path: "/api/plugin-rpc/model-switch",
			methods: ["POST"],
			requestBody: "buffered",
			fetch: (request) => handleFetchRpc(request, handler, connectionPeerOf(scope.connection))
		});
		return async () => {
			lifetime.abort();
			await dispose();
		};
	}, "Model Switch: lifecycle-owned capability metadata"));
}
//#endregion
//#region lib/types/twin-adapter.js
/**
* Group provider routes: one hidden provider per global configuration group.
*
* A group that names a main model materializes as the provider route
* `ms-<groupId>`. Its adapter delegates to the SOURCE provider's own adapter
* with the model id untouched, so the wire request is the source model's; the
* only difference is what the route declares — the effective context window
* and the output cap the official engine prices from `resolveModelInfo`.
*
* `listModels` advertises the group's main model under the source model's own
* id, so the official model seat can resolve a session that runs on the route
* (it looks the current selection up in the catalog). The client projection
* (`client/model-directory-projection.ts`) keeps the route out of the picker
* and shows the source model instead; pickers that read the catalog directly
* (Settings › 子代理, the liveshare viewer) still list it. A session enters the group
* through `agent.model.select` (see `session-group-apply.ts`).
*
* Reaching the source adapter needs `ctx.llm.registration(provider).adapter`,
* which the official type declarations mark private. That one seam is the
* whole price of this design: when it is absent, or the source provider has no
* adapter, the route is NOT registered and the group reports why — nothing is
* faked and nothing silently degrades.
*
* @module
*/
/** The kept result every absent route reports until a capacity is derived. */
const KEPT_NO_MAIN = Object.freeze({
	kind: "kept",
	reason: "no-main-capacity"
});
/** Whether one value is an adapter this module can delegate to. */
function isNativeAdapter(value) {
	if (value === null || typeof value !== "object") return false;
	const candidate = value;
	return typeof candidate.resolveModel === "function" && typeof candidate.stream === "function";
}
/** One optional Host service by name; structural so an undeclared service never breaks the build. */
function serviceOf(ctx, name) {
	try {
		return ctx.get(name, false);
	} catch {
		return;
	}
}
/** The registry behind `ctx.llm`, when one is reachable. */
function registryOf(ctx) {
	const llm = serviceOf(ctx, "llm");
	return llm !== void 0 && typeof llm.registerAdapter === "function" ? llm : void 0;
}
/**
* The config the routed policy is priced from, or undefined when the row is absent.
*
* The official row's own config with this plugin's threshold overrides applied —
* the same composition the engine is constructed with, so the window badge and the
* "compact before switching" gate price exactly what the engine will use.
*/
function officialConfig(ctx) {
	const loader = serviceOf(ctx, "loader");
	const entry = officialCompactionEntry(loader);
	if (entry === void 0) return void 0;
	const settings = serviceOf(ctx, "modelSwitch")?.currentSettings?.();
	return effectiveCompactionConfig(forwardedConfig(entry), {
		headroomTokens: settings?.compactionHeadroomTokens,
		maxTokens: settings?.compactionMaxTokens
	});
}
/** One route's adapter capacity, or undefined when it declares none. */
async function capacityOfRoute(llm, provider, model) {
	try {
		const info = await llm.resolveModelInfo(provider, model);
		if (info.context === void 0 || !Number.isSafeInteger(info.context.contextWindow) || info.context.contextWindow <= 0) return void 0;
		return typeof info.defaultMaxTokens === "number" ? {
			contextWindow: info.context.contextWindow,
			reservedCompletionTokens: info.defaultMaxTokens
		} : { contextWindow: info.context.contextWindow };
	} catch {
		return;
	}
}
/**
* Rewrite a request for the source adapter.
*
* The source adapter selects its profile by `options.provider` and reads the
* replay state of assistant messages whose `source.provider` it owns, so both
* name the source route here. The runtime kept the replay state of messages
* this route authored (same adapter instance) and already stripped the state
* of messages other adapters authored; this only restores the provenance the
* source adapter expects.
*/
function delegateOptions(options, route, sourceProvider) {
	const messages = options.messages;
	if (!Array.isArray(messages)) return {
		...options,
		provider: sourceProvider
	};
	let changed = false;
	const rebound = messages.map((message) => {
		if (message === null || typeof message !== "object") return message;
		const record = message;
		if (record.role !== "assistant" || record.source === null || typeof record.source !== "object") return message;
		const source = record.source;
		if (source.kind !== "model" || source.provider !== route) return message;
		changed = true;
		return {
			...message,
			source: {
				...source,
				provider: sourceProvider
			}
		};
	});
	return changed ? {
		...options,
		provider: sourceProvider,
		messages: rebound
	} : {
		...options,
		provider: sourceProvider
	};
}
/** The model metadata one group route declares for its main model. */
function declaredInfo(native, route, model, group, capacity) {
	const info = {
		...native,
		provider: route
	};
	if (capacity.kind !== "narrowed" || group.main === void 0 || group.main.model !== model) return info;
	return {
		...info,
		context: { contextWindow: capacity.capacity.contextWindow },
		defaultMaxTokens: capacity.capacity.maxOutput
	};
}
/** Whether one source model entry can be advertised under the group route. */
function isAdvertisable(entry, model) {
	if (entry === null || typeof entry !== "object") return false;
	const candidate = entry;
	if (candidate.id !== model) return false;
	if (typeof candidate.name !== "string" || candidate.name.length === 0) return false;
	return candidate.description === void 0 || typeof candidate.description === "string";
}
/** The adapter one group route registers. */
function createTwinAdapter(input) {
	const { route, sourceProvider, group, native, capacityOf, reportRoute, llm } = input;
	const reportOr = (options, fallback) => {
		const sessionId = typeof options["sessionId"] === "string" ? options["sessionId"] : void 0;
		const pinned = reportRoute(sessionId);
		if (llm.prepareCall === void 0) return fallback();
		return redirectTimelineReport({
			options,
			...pinned === void 0 ? {} : { route: pinned },
			fallback,
			llm
		});
	};
	const resolve = async (model, signal) => {
		return declaredInfo(signal === void 0 ? await native.resolveModel(sourceProvider, model) : await native.resolveModel(sourceProvider, model, signal), route, model, group, await capacityOf());
	};
	return {
		providerInfo: (provider) => ({
			id: provider,
			name: "配置组 · " + (group.label === "" ? group.groupId : group.label)
		}),
		providerRetryPolicy: () => native.providerRetryPolicy?.(sourceProvider),
		imageRequestPricing: (_provider, model) => native.imageRequestPricing?.(sourceProvider, model),
		imageRequestTarget: (_provider, model, image) => native.imageRequestTarget?.(sourceProvider, model, image),
		listModels: async () => {
			const main = group.main;
			if (main === void 0) return [];
			let models;
			try {
				models = await native.listModels(sourceProvider);
			} catch {
				return [];
			}
			const entry = models.find((model) => isAdvertisable(model, main.model));
			return entry === void 0 ? [] : [declaredInfo(entry, route, main.model, group, await capacityOf())];
		},
		resolveModel: (_provider, model, signal) => resolve(model, signal),
		prepareCall: async (_provider, model, signal) => {
			const prepared = native.prepareCall === void 0 ? {
				model: await native.resolveModel(sourceProvider, model, signal),
				stream: (options) => native.stream(options)
			} : await native.prepareCall(sourceProvider, model, signal);
			return {
				model: declaredInfo(prepared.model, route, model, group, await capacityOf()),
				stream: (options) => reportOr(options, () => prepared.stream(delegateOptions(options, route, sourceProvider)))
			};
		},
		stream: (options) => reportOr(options, () => native.stream(delegateOptions(options, route, sourceProvider)))
	};
}
/**
* Keep one hidden provider route per configured group in step with settings.
*
* Routes are reconciled on `model-switch/settings-update` and on
* `llm/adapters-updated` (a source provider can appear or disappear), and
* every route is unregistered with the fiber. A group whose source provider
* has no adapter, or whose route name another adapter already owns, is
* reported with its reason instead of being retried in a loop.
*/
function installGroupProviders(ctx, readSettings) {
	const registrations = /* @__PURE__ */ new Map();
	const skipped = /* @__PURE__ */ new Map();
	const capacities = /* @__PURE__ */ new Map();
	let version = 0;
	let chain = Promise.resolve();
	let disposed = false;
	const liveSettings = () => {
		try {
			return readSettings();
		} catch {
			return;
		}
	};
	const capacityOf = (groupId) => {
		const cached = capacities.get(groupId);
		if (cached !== void 0 && cached.version === version) return cached.value;
		const value = (async () => {
			const settings = liveSettings();
			const group = configGroupOf(settings?.configGroups, groupId);
			const llm = registryOf(ctx);
			if (group === void 0 || group.main === void 0 || llm === void 0) return KEPT_NO_MAIN;
			const main = await capacityOfRoute(llm, group.main.provider, group.main.model);
			const compactOwner = group.routes.compactProvider ?? "";
			const compactModel = group.routes.compactModel ?? "";
			const compact = compactOwner === "" || compactModel === "" ? void 0 : await capacityOfRoute(llm, compactOwner, compactModel);
			const basePolicy = resolveEnginePolicy(officialConfig(ctx), twinRouteOf(group.groupId), group.main.model);
			let policy = basePolicy;
			const input = {
				main,
				...compact === void 0 ? {} : { compact },
				...group.contextWindow === void 0 ? {} : { contextWindow: group.contextWindow },
				...group.maxOutputTokens === void 0 ? {} : { maxOutputTokens: group.maxOutputTokens }
			};
			const first = deriveTwinCapacity({
				...input,
				policy: basePolicy
			});
			if (first.kind === "narrowed" && liveSettings()?.compactionAutoHeadroom === true) {
				const auto = autoHeadroomPolicy({
					windowTokens: first.capacity.contextWindow,
					reservedCompletionTokens: first.capacity.maxOutput,
					thresholdRatio: basePolicy.thresholdRatio
				});
				if (auto !== void 0) policy = {
					...basePolicy,
					headroomTokens: auto.headroomTokens
				};
			}
			return deriveTwinCapacity({
				...input,
				policy
			});
		})();
		capacities.set(groupId, {
			version,
			value
		});
		return value;
	};
	const unregister = (route) => {
		const registration = registrations.get(route);
		if (registration === void 0) return;
		registrations.delete(route);
		try {
			registration.handle();
		} catch (cause) {
			ctx.logger.warn(`model-switch: failed to unregister the group route ${route}`);
			ctx.logger.warn(cause);
		}
	};
	const register = (group, route) => {
		const llm = registryOf(ctx);
		if (llm === void 0) {
			skipped.set(route, "llm-unavailable");
			return;
		}
		if (typeof llm.registration !== "function") {
			skipped.set(route, "adapter-seam-missing");
			return;
		}
		let native;
		try {
			native = llm.registration(group.main.provider)?.adapter;
		} catch {
			native = void 0;
		}
		if (native === void 0) {
			skipped.set(route, "source-provider-missing");
			return;
		}
		if (!isNativeAdapter(native)) {
			skipped.set(route, "adapter-seam-missing");
			return;
		}
		try {
			const handle = llm.registerAdapter([route], createTwinAdapter({
				route,
				sourceProvider: group.main.provider,
				group,
				native,
				capacityOf: () => capacityOf(group.groupId),
				reportRoute: (sessionId) => timelineReportRouteOf(liveSettings(), route, sessionId),
				llm
			}));
			registrations.set(route, {
				handle: () => {
					handle();
				},
				groupId: group.groupId,
				sourceProvider: group.main.provider,
				model: group.main.model,
				label: group.label
			});
			skipped.delete(route);
		} catch (cause) {
			const code = cause?.code;
			skipped.set(route, code === "DUPLICATE_ADAPTER" ? "route-taken" : "registration-failed");
			ctx.logger.warn(`model-switch: the group route ${route} was not registered`);
			ctx.logger.warn(cause);
		}
	};
	const reconcile = () => {
		if (disposed) return;
		version += 1;
		const settings = liveSettings();
		const groups = settings?.configGroups ?? [];
		const enabled = settings?.configGroupsEnabled !== false;
		const wanted = /* @__PURE__ */ new Map();
		if (enabled) {
			for (const group of groups) if (group.main !== void 0) wanted.set(twinRouteOf(group.groupId), group);
		}
		for (const route of [...registrations.keys()]) {
			const registration = registrations.get(route);
			const group = wanted.get(route);
			if (group === void 0 || group.main === void 0 || group.main.provider !== registration.sourceProvider || group.main.model !== registration.model || group.label !== registration.label) unregister(route);
		}
		for (const [route, group] of wanted) {
			if (registrations.has(route)) {
				skipped.delete(route);
				continue;
			}
			register(group, route);
		}
		for (const route of [...skipped.keys()]) if (!wanted.has(route)) skipped.delete(route);
	};
	const sync = () => {
		chain = chain.then(() => {
			reconcile();
		}).catch((cause) => {
			ctx.logger.warn("model-switch: group route reconcile failed");
			ctx.logger.warn(cause);
		});
		return chain;
	};
	const statusOf = (groupId) => {
		const group = configGroupOf(liveSettings()?.configGroups, groupId);
		if (group === void 0) return void 0;
		const route = twinRouteOf(groupId);
		const registration = registrations.get(route);
		if (group.main === void 0) return {
			groupId,
			route,
			registered: false,
			reason: "no-main-model"
		};
		if (registration !== void 0 && registration.groupId === groupId) return {
			groupId,
			route,
			registered: true
		};
		return {
			groupId,
			route,
			registered: false,
			reason: skipped.get(route) ?? (liveSettings()?.configGroupsEnabled === false ? "disabled" : "source-provider-missing")
		};
	};
	ctx.on("model-switch/settings-update", () => {
		sync();
	}, { global: true });
	ctx.on("llm/adapters-updated", () => {
		sync();
	}, { global: true });
	ctx.effect(() => () => {
		disposed = true;
		for (const route of [...registrations.keys()]) unregister(route);
	}, "model-switch: group provider routes");
	sync();
	return {
		status: () => (liveSettings()?.configGroups ?? []).map((group) => statusOf(group.groupId)).filter((status) => status !== void 0),
		statusOf,
		capacityOf,
		sync,
		dispose: () => {
			disposed = true;
			for (const route of [...registrations.keys()]) unregister(route);
		}
	};
}
//#endregion
//#region lib/types/compatibility.js
/**
* Parse a dotted DSH version, tolerating a prerelease suffix.
* @param version - the raw version text.
* @returns the parsed parts, or undefined when the shape is unknown.
*/
function parseVersion(version) {
	const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(version.trim());
	if (match === null) return void 0;
	return {
		base: [
			Number(match[1]),
			Number(match[2]),
			Number(match[3])
		],
		pre: match[4] === void 0 ? [] : match[4].split(".")
	};
}
/** Semver prerelease ordering for one identifier pair. */
function compareIdentifier(left, right) {
	const leftNumeric = /^\d+$/.test(left);
	const rightNumeric = /^\d+$/.test(right);
	if (leftNumeric && rightNumeric) return Number(left) - Number(right);
	if (leftNumeric) return -1;
	if (rightNumeric) return 1;
	return left < right ? -1 : left > right ? 1 : 0;
}
/**
* Order two DSH versions with prerelease semantics (`rc.2 < rc.3 < release`).
* @param left - first version.
* @param right - second version.
* @returns -1/0/1, or undefined when either side is unparsable.
*/
function compareDshVersions(left, right) {
	const a = parseVersion(left);
	const b = parseVersion(right);
	if (a === void 0 || b === void 0) return void 0;
	for (let index = 0; index < 3; index += 1) {
		const difference = a.base[index] - b.base[index];
		if (difference !== 0) return difference < 0 ? -1 : 1;
	}
	if (a.pre.length === 0 && b.pre.length === 0) return 0;
	if (a.pre.length === 0) return 1;
	if (b.pre.length === 0) return -1;
	const shared = Math.min(a.pre.length, b.pre.length);
	for (let index = 0; index < shared; index += 1) {
		const difference = compareIdentifier(a.pre[index], b.pre[index]);
		if (difference !== 0) return difference < 0 ? -1 : 1;
	}
	if (a.pre.length === b.pre.length) return 0;
	return a.pre.length < b.pre.length ? -1 : 1;
}
/**
* Read the floor out of a declared runtime range.
*
* Only the open-ended `>=x.y.z` form is understood: the declaration promises
* "this release and everything after it", so a bounded range is a different
* statement and is ignored rather than half-honoured.
*
* @param range - the declared range text.
* @returns the floor version, or undefined when absent/misunderstood.
*/
function runtimeFloorOf(range) {
	if (typeof range !== "string") return void 0;
	const match = /^\s*>=\s*([0-9A-Za-z.-]+)\s*$/.exec(range);
	return match === null ? void 0 : match[1];
}
/**
* Classify one runtime without treating the verified table as an allowlist.
*
* Precedence: a blocked version wins over everything; a version named in the
* evidence table is verified; otherwise a declared `dshRuntime` floor marks every
* runtime at or above it verified. Anything else stays unverified, and the mount
* path remains fail-open for it.
*
* @param version - Resolved DSH runtime version.
* @param verified - Releases with direct compatibility evidence.
* @param blocklist - Versions excluded after reproduced failures.
* @param runtimeRange - Declared open-ended floor (`>=x.y.z`).
* @returns The fail-open mount decision.
*/
function classifyDshRuntime(version, verified, blocklist = {}, runtimeRange) {
	const reason = blocklist[version];
	if (typeof reason === "string" && reason.trim() !== "") return {
		kind: "blocked",
		reason
	};
	if (verified.has(version)) return { kind: "verified" };
	const floor = runtimeFloorOf(runtimeRange);
	if (floor !== void 0) {
		const order = compareDshVersions(version, floor);
		if (order !== void 0 && order >= 0) return { kind: "verified" };
	}
	return { kind: "unverified" };
}
/**
* Apply the fail-open decision and emit at most one visible warning.
* @param logger - Host logger receiving compatibility warnings.
* @param pluginName - Plugin identifier used in diagnostics.
* @param version - Resolved DSH runtime version.
* @param verified - Releases with direct compatibility evidence.
* @param blocklist - Versions excluded after reproduced failures.
* @param runtimeRange - Declared open-ended floor (`>=x.y.z`).
* @returns Whether the host mount should continue.
*/
function shouldMountDshRuntime(logger, pluginName, version, verified, blocklist = {}, runtimeRange) {
	const decision = classifyDshRuntime(version, verified, blocklist, runtimeRange);
	if (decision.kind === "blocked") {
		logger.warn(`[${pluginName}] blocked on DSH ${version}: ${decision.reason}; see package.json#dsh.compatibility.blocklist`);
		return false;
	}
	if (decision.kind === "unverified") logger.warn(`[${pluginName}] best-effort on unverified runtime ${version}`);
	return true;
}
function readManifest() {
	try {
		return JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
	} catch {
		return {};
	}
}
function packageVersion(packageName) {
	try {
		const require = createRequire(import.meta.url);
		let directory = dirname(require.resolve(packageName));
		for (;;) {
			try {
				const manifest = JSON.parse(readFileSync(join(directory, "package.json"), "utf8"));
				if (typeof manifest.version === "string" && manifest.version !== "") return manifest.version;
			} catch {}
			const parent = dirname(directory);
			if (parent === directory) return void 0;
			directory = parent;
		}
	} catch {
		return;
	}
}
/**
* Warn once for an unknown runtime while keeping the normal host mount path.
* @param logger - Host logger receiving compatibility warnings.
* @param pluginName - Plugin identifier used in diagnostics.
* @param candidates - DSH peer packages used to resolve the host version.
* @returns Whether the host mount should continue.
*/
function allowDshRuntime(logger, pluginName, candidates) {
	const version = process.env.DSH_VERSION?.trim() || candidates.map(packageVersion).find((value) => value !== void 0) || "unknown";
	const compatibility = readManifest().dsh?.compatibility;
	return shouldMountDshRuntime(logger, pluginName, version, new Set(Object.entries(compatibility?.dshReleases ?? {}).filter(([, status]) => status === "compatible" || status === "verified").map(([release]) => release)), compatibility?.blocklist, compatibility?.dshRuntime);
}
//#endregion
//#region lib/types/host-runtime.js
/** Host owner for Model Switch settings. */
var ModelSwitchRuntime = class extends Service {
	static Config = Config;
	get capabilities() {
		return {
			...RUNTIME_CAPABILITIES,
			autoReview: autoReviewStatus.held ? { available: true } : {
				available: false,
				reason: "auto-review-takeover"
			},
			auxiliaryDelegation: {
				state: auxiliaryDelegationStatus.state,
				tasks: auxiliaryDelegationStatus.tasks
			}
		};
	}
	adapters = new ModelSwitchAdapterRegistry();
	source;
	constructor(ctx, entry) {
		super(ctx, "modelSwitch");
		this.source = () => readConfig(entry);
		try {
			ctx.inject(["settings"], (scope) => scope.effect(() => scope.settings.configure({ auto: false }, ctx.fiber), "Model Switch: disable automatic settings form"));
			if (!allowDshRuntime(ctx.logger, "dsh-model-switch", ["@deepseek-ai/dsh-agent"])) return;
			const groupProviders = installGroupProviders(ctx, () => this.currentSettings());
			installSessionGroupApply(ctx, () => this.currentSettings(), groupProviders);
			installTimelineReportStreamRouting(ctx, () => this.currentSettings(), {
				onRouted: (entry) => ctx.logger.info(`model-switch: timeline report routed ${entry.sessionId ?? "unknown-session"} ${entry.from.provider}/${entry.from.model} -> ${entry.to?.provider ?? "?"}/${entry.to?.model ?? "?"}`),
				onSkipped: (entry) => {
					if (entry.outcome === "prepare-failed") ctx.logger.warn(`model-switch: timeline report kept on ${entry.from.provider}/${entry.from.model}; ${entry.to?.provider ?? "?"}/${entry.to?.model ?? "?"} could not be prepared${entry.detail === void 0 ? "" : ` (${entry.detail})`}`);
				}
			});
			watchPlanCalls(ctx);
			installCapabilitiesRpc(ctx, this.adapters, () => this.capabilities, groupProviders);
			ctx.on("loader/volatile-update", () => {
				ctx.emit("model-switch/settings-update");
			});
			ctx.emit("model-switch/settings-update");
			bridgeAgentPresets(ctx).then((bridged) => {
				if (bridged.length > 0) ctx.logger.info(`model-switch: bridged agent preset compaction rows (${bridged.join(", ")})`);
			}).catch((error) => ctx.logger.warn(`model-switch: agent preset bridge failed: ${String(error)}`));
		} catch (error) {
			ctx.logger.error("Model Switch: the host runtime could not finish installing; the modelSwitch service stays registered so dependent rows keep loading");
			ctx.logger.error(error);
		}
	}
	currentSettings() {
		return { ...this.source() };
	}
};
const CONTEXT_SUFFIX = /-(\d+)(k|m)$/iu;
/** Peel Fast and `-<n>k` / `-<n>m` in either order. Product names like `-max` stay. */
function parsePickerId(id) {
	let rest = id;
	let fast = false;
	let contextTier = null;
	let contextTokens;
	for (;;) {
		if (rest.endsWith("-fast") && rest.length > 5) {
			rest = rest.slice(0, -5);
			fast = true;
			continue;
		}
		const match = CONTEXT_SUFFIX.exec(rest);
		if (match !== null && match.index > 0) {
			const n = Number(match[1]);
			const unit = match[2].toLowerCase();
			rest = rest.slice(0, match.index);
			contextTier = `${n}${unit}`;
			contextTokens = unit === "m" ? n * 1e6 : n * 1e3;
			continue;
		}
		break;
	}
	return {
		base: rest,
		fast,
		contextTier,
		...contextTokens === void 0 ? {} : { contextTokens }
	};
}
function memberOf(model) {
	const parsed = parsePickerId(model.id);
	return {
		model,
		fast: parsed.fast,
		contextTier: parsed.contextTier,
		...parsed.contextTokens === void 0 ? {} : { contextTokens: parsed.contextTokens },
		thinking: model.reasoning !== void 0
	};
}
/** Group directory rows by provider + peeled base. */
function groupFamilies(groups) {
	const families = [];
	const index = /* @__PURE__ */ new Map();
	for (const group of groups) for (const model of group.models) {
		const parsed = parsePickerId(model.id);
		const key = `${group.id}\0${parsed.base}`;
		let family = index.get(key);
		if (family === void 0) {
			family = {
				provider: group.id,
				providerName: group.name,
				base: parsed.base,
				name: displayNameOf(model.name, parsed),
				members: []
			};
			index.set(key, family);
			families.push(family);
		}
		family.members.push(memberOf(model));
		if (!parsed.fast && parsed.contextTier === null) family.name = displayNameOf(model.name, parsed);
	}
	return families.flatMap(splitWithoutStandardRow);
}
/**
* Split a family that has no standard row back into one row per model.
*
* A vendor always ships the untiered id next to its tiered variants, so a family
* whose members are ALL tiered is a naming collision, not one model with two
* windows: Magpie's `group/free-1m` and `group/free-200k` are two routing groups
* that happened to end in a window-shaped suffix. Splitting keeps both visible
* instead of hiding one behind a context selector that changes the upstream.
* @param family - one suffix family.
* @returns the family, or one family per member when no standard row exists.
*/
function splitWithoutStandardRow(family) {
	if (family.members.length < 2) return [family];
	if (family.members.some((member) => member.contextTier === null)) return [family];
	return family.members.map((member) => ({
		provider: family.provider,
		providerName: family.providerName,
		base: member.model.id,
		name: displayNameOf(member.model.name, {
			base: member.model.id,
			fast: member.fast,
			contextTier: null
		}),
		members: [{
			model: member.model,
			fast: member.fast,
			thinking: member.thinking,
			contextTier: null
		}]
	}));
}
function displayNameOf(name, parsed) {
	let next = name;
	if (parsed.fast) next = next.replace(/\s+Fast$/iu, "");
	if (parsed.contextTier !== null) next = next.replace(/\s+(?:Max|1M)$/iu, "");
	return next.replace(/\s+/gu, " ").trim() || name;
}
//#endregion
//#region lib/types/picker/plan-review.js
function planReviewOf(questions) {
	if (questions.length !== 1) return void 0;
	const question = questions[0];
	if (question === void 0) return void 0;
	const intent = question.intent;
	if (intent?.kind !== "plan-review" || question.detail === void 0 || question.multiSelect === true) return void 0;
	const options = question.options ?? [];
	if (options.length > 2) return void 0;
	const approve = options.find((option) => option.label === intent.approve);
	if (approve === void 0) return void 0;
	const decline = options.find((option) => option.label !== intent.approve);
	return {
		id: question.id,
		question: question.question,
		plan: question.detail,
		...intent.callId === void 0 ? {} : { callId: intent.callId },
		approve,
		...decline === void 0 ? {} : { decline }
	};
}
function selectPlanReview(owner) {
	const interaction = owner.pendingInteraction;
	if (interaction === void 0 || interaction.kind !== "question" && interaction.kind !== "plan-review") return null;
	return planReviewOf(interaction.questions) === void 0 ? null : interaction;
}
/**
* Commit the execution model a Plan card holds, then run its exit.
*
* Shared by every exit (approve, keep, discuss, run-as-goal): the card's picker
* is a draft, so an exit that skipped this call left the session on the model
* the review opened with. An unchanged selection short-circuits without a
* second commit, and a refused commit returns `false` **without** running the
* exit, so the caller can keep the card open and show the error.
*
* @param args.select - commits one selection onto the session.
* @param args.selection - the execution model the card currently holds.
* @param args.current - the session's committed selection, for the short-circuit.
* @param args.answer - the exit to run once the commit landed.
* @returns whether the exit ran.
*/
async function approvePlanReview(args) {
	const current = args.current;
	if (!(current !== void 0 && current !== null && current.provider === args.selection.provider && current.model === args.selection.model && current.reasoningEffort === args.selection.reasoningEffort ? { committed: true } : await args.select(args.selection)).committed) return false;
	await args.answer();
	return true;
}
//#endregion
//#region lib/types/index.js
const name = "dsh-model-switch";
//#endregion
export { Config, ModelSwitchAdapterRegistry, ModelSwitchRuntime, ModelSwitchRuntime as default, RUNTIME_CAPABILITIES, approvePlanReview, groupFamilies, name, parsePickerId, planReviewOf, readConfig, selectPlanReview };
