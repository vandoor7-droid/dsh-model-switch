import { v as canonicalGroupProvider } from "./session-route-csqMGFNg.js";
//#region lib/types/prime-memory-route.js
/**
* Model Switch's adapter to `dsh-prime-memory`'s distillation route.
*
* prime-memory owns its distillation route: a `distillChain` in the volatile
* `live` settings section (`distillProvider`/`distillModel` before 0.x chains
* existed), read through its own settings handle and committed with
* `ctx.settings.update('dsh-memory', { live })` — a volatile-only commit that
* does not remount the plugin. This module only builds the write Model Switch
* offers; it never runs a distillation call, never rewrites the plugin, and
* never changes a route the user did not ask to change.
*
* All functions here are pure.
*/
/** The loader row id prime-memory is composed under (fixed by its bundle patch). */
const PRIME_MEMORY_ENTRY_ID = "dsh-memory";
/** The package name that identifies the row; the authoritative identity. */
const PRIME_MEMORY_PACKAGE = "dsh-prime-memory";
/** A non-blank string; blank values behave exactly like an absent field. */
function present(value) {
	return typeof value === "string" && value.trim() !== "";
}
/**
* Whether one loader entry is prime-memory.
*
* The package name wins over the row id: a profile layer may rename the row,
* while an unrelated row could recycle the id.
* @param entry - the loader entry to test.
* @returns True for prime-memory's row.
*/
function isPrimeMemoryRow(entry) {
	const name = entry?.options?.name;
	if (present(name)) return name === PRIME_MEMORY_PACKAGE;
	return entry?.options?.id === PRIME_MEMORY_ENTRY_ID;
}
/**
* The live-section fields that carry one distillation route.
*
* Both write seams send the same shape: the plugin RPC accepts these fields as
* its sanitized patch, and the host settings form accepts them under `live`.
* Keeping one builder prevents the runtime route and the settings fallback from
* drifting apart. The legacy provider/model pair carries the primary route (so
* `effectiveCfg` never sees a chain that its static-pin rule would ignore), and
* every layer gets the same one-entry chain so layered pipelines resolve the
* same model without a restart.
* @param route - the distillation route to encode.
* @returns the live-section patch.
*/
function memoryRouteLivePatch(route) {
	const effort = route.reasoningEffort ?? "";
	const entry = effort === "" ? {
		provider: route.provider,
		model: route.model
	} : {
		provider: route.provider,
		model: route.model,
		reasoningEffort: effort
	};
	return {
		distillChain: [],
		distillLayerChains: {
			l1: [entry],
			l2: [entry],
			l3: [entry]
		},
		distillProvider: route.provider,
		distillModel: route.model,
		reasoningEffort: effort
	};
}
/** A non-blank string. */
function nonBlank(value) {
	return typeof value === "string" && value.trim() !== "";
}
/**
* The deployment default provider, canonicalized for group keying.
*
* The `agent-default-model` row names the provider new sessions start on; a
* deployment whose default is a dsh-vision-router twin (`${provider}-vision`)
* keys its deployment-wide groups under the base provider, so the twin suffix
* is stripped here.
* @param loader - the loader service, when present.
* @returns The base provider id, or undefined when the row or its provider is absent.
*/
function deploymentDefaultProviderOf(loader) {
	if (typeof loader?.entries !== "function") return void 0;
	for (const entry of loader.entries()) {
		if (entry?.options?.id !== "agent-default-model") continue;
		const config = entry.options.config;
		const provider = config !== null && typeof config === "object" && !Array.isArray(config) ? config.provider : void 0;
		if (nonBlank(provider)) return canonicalGroupProvider(provider);
	}
}
//#endregion
export { isPrimeMemoryRow as n, memoryRouteLivePatch as r, deploymentDefaultProviderOf as t };
