import { a as memoryRouteOf, i as memoryRouteForGroup } from "./session-route-HunlmkC_.js";
import { n as isPrimeMemoryRow, r as memoryRouteLivePatch, t as deploymentDefaultProviderOf } from "./prime-memory-route--0miaIXM.js";
//#region lib/types/memory-route-target.js
/**
* Which session's group the deployment-wide memory route follows.
*
* `dsh-prime-memory` resolves one live distillation route for the whole process:
* its settings carry no per-session route, and its pipeline has no session of its
* own. A dialog group switch therefore cannot be *per session*; the useful
* contract is "the group the user switched to most recently", which is what this
* module records. Nothing is persisted: a restart falls back to the deployment
* default provider's group, the behaviour before any switch.
*
* @module dsh-model-switch/memory-route-target
*/
let target;
/** Set by a user switch, cleared by the pass that installs it. */
let decisionPending = false;
/**
* Record the session the user just switched a group in.
* @param sessionId - the session; a blank id keeps the previous target.
* @param provider - the provider that session runs ('' resolves the flat pair).
*/
function noteMemoryRouteTarget(sessionId, provider, groupId = "") {
	if (sessionId.trim() === "") return;
	target = {
		sessionId,
		provider: provider.trim(),
		groupId: groupId.trim()
	};
	decisionPending = true;
}
/**
* Consume the pending explicit decision.
*
* One reconciliation pass may treat the recorded route as a user decision (it
* outranks a chain the user set earlier); every later pass returns to the
* background rule, so a restart or a settings change never keeps overriding.
* @returns Whether a decision was pending.
*/
function takeMemoryRouteDecision() {
	const pending = decisionPending;
	decisionPending = false;
	return pending;
}
/** The recorded target, or undefined before the first switch. */
function memoryRouteTargetOf() {
	return target;
}
/** Forget the target (tests, and a profile whose settings were reset). */
function resetMemoryRouteTarget() {
	target = void 0;
	decisionPending = false;
}
//#endregion
//#region lib/types/prime-memory-compat.js
/**
* Adapt `dsh-prime-memory`'s distillation route to this plugin's route.
*
* The memory plugin resolves its distillation route from its own runtime
* settings section (`live.distillChain`, legacy `live.distillProvider/Model`,
* else the deployment default model), and it WRITES that section through the
* host's settings-forms service:
*
*   await forms.update('dsh-memory', { live: next })
*
* Its row config is read once at plugin init, so patching
* `entry.options.config.llm.*` afterwards has no effect (verified on 0.2.1-rc.3:
* the model kept being the deployment default). This adapter therefore writes
* the same section the plugin itself writes, and only that key:
*
* - a chain that is already set and is not the one this adapter wrote counts as
*   user intent and is left alone (`user-set`);
* - an empty Model Switch route means "leave it alone" (`no-route`);
* - nothing is persisted by us beyond that section, and no other `live` key
*   (capture, trace, embedding, memory mutation) is touched.
*
* The route itself is provider-group based: the group of the deployment default
* provider (read from the `agent-default-model` row), falling back to the flat
* memory pair.
*/
/** Row name and dependencies, mirroring the sibling adapter row. */
const name = "model-switch-prime-memory-compat";
const inject = ["loader", "settings"];
/** The loader row id prime-memory is composed under (fixed by its bundle patch). */
const MEMORY_ENTRY_ID = "dsh-memory";
/** The state the settings page reads. */
const primeMemoryCompatStatus = {
	installed: false,
	replays: 0
};
/**
* Characters a pin value may contain.
*
* The pin is written as a plain YAML scalar, so a colon (a mapping), a `#` (a
* comment) or a quote (an unbalanced document) would rewrite the row instead of
* naming a route — and a row the loader cannot parse fails the whole profile's
* composition. Values outside this set are refused rather than quoted: an id that
* needs quoting is not one this adapter should be pinning.
*/
const PIN_VALUE_PATTERN = /^[A-Za-z0-9._/-]+$/;
/**
* One value safe to write into the pin.
* @param value - the untrusted id.
* @returns the trimmed id, or undefined when it cannot be written safely.
*/
function pinValue(value) {
	const trimmed = value.trim();
	return trimmed !== "" && PIN_VALUE_PATTERN.test(trimmed) ? trimmed : void 0;
}
/** The document's own line ending, so a pin never mixes styles into the file. */
function documentEol(text) {
	return text.includes("\r\n") ? "\r\n" : "\n";
}
/**
* Split one loader row into lines, terminators included.
* @param row - one `- id:` separated row.
* @returns the lines, each with the terminator that followed it.
*/
function splitRow(row) {
	const parts = row.split(/(\r?\n)/);
	const lines = [];
	for (let index = 0; index < parts.length; index += 2) lines.push({
		text: parts[index] ?? "",
		sep: parts[index + 1] ?? ""
	});
	return lines;
}
/**
* Re-join a row exactly as {@link splitRow} split it.
* @param lines - the lines to join.
* @returns the row text.
*/
function joinRow(lines) {
	return lines.map((line) => line.text + line.sep).join("");
}
/**
* Locate one row's `llm:` pin block.
*
* A regular expression over the row cannot see the end of a file with no trailing
* newline, and a greedy tail would swallow the next four-space key. Indentation
* defines the block instead: `llm:` at four spaces, its values at six, and every
* other line ends it.
* @param lines - the row's lines.
* @returns the block bounds and the pin it names, or undefined without a block.
*/
function pinBlockBounds(lines) {
	const start = lines.findIndex((line) => /^ {4}llm:\s*$/.test(line.text));
	if (start < 0) return void 0;
	let end = start + 1;
	while (end < lines.length && /^ {6}\S/.test(lines[end].text)) end += 1;
	const field = (name) => {
		const prefix = new RegExp("^ {6}" + name + ": ");
		const line = lines.slice(start + 1, end).find((candidate) => prefix.test(candidate.text));
		return line === void 0 ? "" : line.text.replace(prefix, "").trim();
	};
	const provider = field("provider");
	const model = field("model");
	const pin = provider === "" || model === "" ? void 0 : {
		provider,
		model
	};
	return pin === void 0 ? {
		start,
		end
	} : {
		start,
		end,
		pin
	};
}
/**
* Write the whole document atomically.
*
* The profile patch is a live composition input: a truncated write (a crash, a
* concurrent editor) leaves the loader unable to parse the profile at all. The
* rename is what makes the swap atomic.
* @param documentPath - the profile patch document.
* @param text - the complete new content.
* @returns whether the swap landed.
*/
async function replaceDocument(documentPath, text) {
	const { rename, rm, writeFile } = await import("node:fs/promises");
	const temporary = `${documentPath}.tmp-${process.pid}-${String(Date.now())}`;
	try {
		await writeFile(temporary, text, "utf8");
		await rename(temporary, documentPath);
		return true;
	} catch {
		try {
			await rm(temporary, { force: true });
		} catch {}
		return false;
	}
}
/**
* Drop one row's `llm:` block.
* @param row - the row to edit.
* @returns the row without the block, and the pin it carried.
*/
function takePinBlock(row) {
	const lines = splitRow(row);
	const bounds = pinBlockBounds(lines);
	if (bounds === void 0) return { row };
	const kept = lines.filter((_, index) => index < bounds.start || index >= bounds.end);
	return bounds.pin === void 0 ? { row: joinRow(kept) } : {
		row: joinRow(kept),
		pin: bounds.pin
	};
}
/**
* Remove the static pin from the memory row.
*
* The adapter used to delete any `llm:` block on that row, so a pin the human wrote
* by hand disappeared on the next confirmed live write. `expected` is what makes
* this safe: only a block naming exactly that route is removed.
* @param documentPath - the profile patch document that holds the memory row.
* @param expected - the route this adapter wrote; omit to remove whatever is there.
* @returns what happened, so the caller can log it without guessing.
*/
async function clearStaticPin(documentPath, expected) {
	const { readFile } = await import("node:fs/promises");
	let text;
	try {
		text = await readFile(documentPath, "utf8");
	} catch {
		return "missing";
	}
	const rows = text.split(/(?=^- id: )/m);
	const index = rows.findIndex((row) => /^- id: dsh-memory\r?\n/.test(row));
	if (index < 0) return "missing";
	const row = rows[index];
	const taken = takePinBlock(row);
	if (taken.row === row) return "absent";
	if (taken.pin === void 0) return "foreign";
	if (expected !== void 0 && (taken.pin.provider !== expected.provider || taken.pin.model !== expected.model)) return "foreign";
	rows[index] = taken.row;
	if (!await replaceDocument(documentPath, rows.join(""))) return "missing";
	return "cleared";
}
/**
* Write the static pin into the memory row.
*
* This is the fallback for a host whose live RPC never confirms: the pin is read
* only at plugin start, so it must be written in a form the loader can parse, and
* it must never be a value this adapter would not itself accept back.
* @param documentPath - the profile patch document that holds the memory row.
* @param provider - the provider id to pin.
* @param model - the model id to pin.
* @returns what happened, so the caller can log it without guessing.
*/
async function writeStaticPin(documentPath, provider, model) {
	const pinProvider = pinValue(provider);
	const pinModel = pinValue(model);
	if (pinProvider === void 0 || pinModel === void 0) return "invalid";
	const { readFile } = await import("node:fs/promises");
	let text;
	try {
		text = await readFile(documentPath, "utf8");
	} catch {
		return "missing";
	}
	const rows = text.split(/(?=^- id: )/m);
	const index = rows.findIndex((row) => /^- id: dsh-memory\r?\n/.test(row));
	if (index < 0) return "missing";
	const row = rows[index];
	const eol = documentEol(text);
	const block = [
		`    llm:`,
		`      provider: ${pinProvider}`,
		`      model: ${pinModel}`
	];
	const lines = splitRow(row);
	const bounds = pinBlockBounds(lines);
	let next;
	if (bounds !== void 0) {
		const last = lines[bounds.end - 1];
		const terminator = last === void 0 ? eol : last.sep === "" ? eol : last.sep;
		const inserted = block.map((line, position) => ({
			text: line,
			sep: position === block.length - 1 ? terminator : eol
		}));
		next = joinRow([
			...lines.slice(0, bounds.start),
			...inserted,
			...lines.slice(bounds.end)
		]);
	} else if (/^ {2}config:\s*$/m.test(row)) {
		const at = lines.findIndex((line) => /^ {2}config:\s*$/.test(line.text));
		const header = lines[at];
		const sep = header.sep === "" ? eol : header.sep;
		const inserted = [{
			text: header.text,
			sep
		}, ...block.map((line, position) => ({
			text: line,
			sep: position === block.length - 1 ? lines[at + 1] === void 0 ? "" : eol : eol
		}))];
		next = joinRow([
			...lines.slice(0, at),
			...inserted,
			...lines.slice(at + 1)
		]);
	} else {
		const at = lines.findIndex((line) => /^- id: dsh-memory\s*$/.test(line.text));
		if (at < 0) return "missing";
		const header = lines[at];
		const sep = header.sep === "" ? eol : header.sep;
		const inserted = [
			{
				text: header.text,
				sep
			},
			{
				text: "  config:",
				sep: eol
			},
			...block.map((line, position) => ({
				text: line,
				sep: position === block.length - 1 ? lines[at + 1] === void 0 ? "" : eol : eol
			}))
		];
		next = joinRow([
			...lines.slice(0, at),
			...inserted,
			...lines.slice(at + 1)
		]);
	}
	if (next === row) return "unchanged";
	rows[index] = next;
	if (!await replaceDocument(documentPath, rows.join(""))) return "missing";
	return "written";
}
/** A non-blank string. */
function text(value) {
	return typeof value === "string" ? value.trim() : "";
}
/** Read a value as a plain record. */
function asRecord(value) {
	return value !== null && typeof value === "object" && !Array.isArray(value) ? value : void 0;
}
/**
* The live section inside a settings-form value.
*
* The host projects a row's volatile schema into a form-shaped object, so a
* descriptor's `value` wraps the live section as `{ live: {...} }`; the plugin's
* own RPC returns the bare section. Both shapes are accepted so the user-set
* guard and the post-write read-back do not go blind when the seam is the form.
* @param value - a bare live section or a whole form value.
* @returns the live section, when one is present.
*/
function liveSectionOf(value) {
	const outer = asRecord(value);
	if (outer === void 0) return void 0;
	return asRecord(outer.live) ?? outer;
}
/**
* The distillation chain a settings section currently carries.
*
* Accepts the chain form and the legacy provider/model pair, so a user who set
* the old two fields is still recognised as user intent.
* @param section - the `live` section (or a whole settings view) to read.
* @returns The chain entries; empty when nothing is set.
*/
function chainOf(section) {
	const live = liveSectionOf(section);
	if (live === void 0) return [];
	const chain = live.distillChain;
	if (Array.isArray(chain) && chain.length > 0) {
		const entries = [];
		for (const item of chain) {
			const entry = asRecord(item);
			const provider = text(entry?.provider);
			const model = text(entry?.model);
			if (provider === "" || model === "") continue;
			const effort = text(entry?.reasoningEffort);
			entries.push(effort === "" ? {
				provider,
				model
			} : {
				provider,
				model,
				reasoningEffort: effort
			});
		}
		return entries;
	}
	const provider = text(live.distillProvider);
	const model = text(live.distillModel);
	return provider === "" || model === "" ? [] : [{
		provider,
		model
	}];
}
/**
* Decide the route config one memory row would run with from its config alone.
*
* Kept for the settings-free path (a profile that pins `config.llm.*`): the
* runtime path writes the settings section instead, because the plugin reads its
* config only at init.
* @param config - the row's current config (any JSON-ish value).
* @param route - this plugin's distillation route; an incomplete pair counts as unset.
* @param adoptedRoute - a `provider/model` this adapter wrote on an earlier pass.
* @returns The config to install, whether it changed, and what was applied.
*/
function planPrimeMemoryRoute(config, route, adoptedRoute) {
	const base = asRecord(config);
	if (base === void 0) return {
		config: {},
		changed: false,
		skipped: "no-route"
	};
	const llm = asRecord(base.llm) ?? {};
	const declaredProvider = text(llm.provider);
	const declaredModel = text(llm.model);
	const declaredRoute = declaredProvider !== "" && declaredModel !== "" ? `${declaredProvider}/${declaredModel}` : void 0;
	if (!(declaredRoute !== void 0 && adoptedRoute !== void 0 && declaredRoute === adoptedRoute) && (declaredProvider !== "" || declaredModel !== "")) return {
		config: base,
		changed: false,
		skipped: "user-set"
	};
	const provider = text(route?.provider);
	const model = text(route?.model);
	if (provider === "" || model === "") return {
		config: base,
		changed: false,
		skipped: "no-route"
	};
	return {
		config: {
			...base,
			llm: {
				...llm,
				provider,
				model
			}
		},
		changed: true,
		route: `${provider}/${model}`
	};
}
/** The endpoint the memory plugin registers for its own runtime settings writes. */
const MEMORY_RPC_PATH = "/dsh-memory/rpc/settings-set";
/**
* Whether the memory row's live section already carries exactly our route.
*
* The RPC write path persists the live section to the profile document on every
* call, and a document change reloads the composition — so pushing an unchanged
* route re-triggers this adapter forever (a ~6 s recompose loop, observed with
* `dsh-prime-memory@0.26.10`). Comparing first is what makes the push idempotent
* across reloads. The reasoning effort compares on both the global field and
* every layer entry; the plugin's schema defaults both to `''` (auto).
*
* @param value - the memory row's live settings object, as the forms describe it.
* @param provider - route provider to compare against.
* @param model - route model to compare against.
* @param effort - route reasoning effort to compare against; undefined means auto.
* @returns true when a push would change nothing.
*/
function memoryLiveMatchesRoute(value, provider, model, effort) {
	const outer = value === null || typeof value !== "object" ? void 0 : value;
	if (outer === void 0) return false;
	const inner = outer.live;
	const live = inner !== null && typeof inner === "object" ? inner : outer;
	if (live.distillProvider !== provider || live.distillModel !== model) return false;
	const wanted = effort ?? "";
	if ((typeof live.reasoningEffort === "string" ? live.reasoningEffort : "") !== wanted) return false;
	const chain = live.distillChain;
	if (Array.isArray(chain) && chain.length !== 0) return false;
	const layers = live.distillLayerChains;
	if (layers === null || typeof layers !== "object") return false;
	for (const key of [
		"l1",
		"l2",
		"l3"
	]) {
		const layer = layers[key];
		if (!Array.isArray(layer) || layer.length !== 1) return false;
		const first = layer[0];
		if (first === void 0 || first.provider !== provider || first.model !== model) return false;
		if ((typeof first.reasoningEffort === "string" ? first.reasoningEffort : "") !== wanted) return false;
	}
	return true;
}
/**
* Hand the route to the memory plugin through the RPC it registers for its own
* settings page.
*
* This endpoint is the plugin's own documented runtime write path. A host may
* reject cookie-less loopback calls (401/403), so the outcome distinguishes an
* authentication refusal from an absent endpoint; the caller then falls back to
* the host settings form instead of treating both as "plugin not installed".
*/
/**
* Deadline for one loopback RPC.
*
* The whole retry budget is built on "a failed call returns": a loopback
* handler that accepts the socket and never answers would otherwise hang the
* pump forever, and with it every later replay and the static-pin fallback.
*/
const MEMORY_RPC_TIMEOUT_MS = 4e3;
async function pushMemoryRoute(ctx, route) {
	const server = ctx.get("webServer", false);
	const port = server?.port ?? server?.address?.port;
	if (typeof port !== "number" || port <= 0) return "absent";
	try {
		const response = await fetch(`http://127.0.0.1:${port}${MEMORY_RPC_PATH}`, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(memoryRouteLivePatch(route)),
			signal: AbortSignal.timeout(MEMORY_RPC_TIMEOUT_MS)
		});
		if (response.status === 401 || response.status === 403) return "unauthorized";
		if (response.status === 404 || response.status === 405) return "absent";
		return response.ok ? "pushed" : "rejected";
	} catch {
		return "absent";
	}
}
/** The endpoint the memory plugin registers for its own runtime settings reads. */
const MEMORY_RPC_GET_PATH = "/dsh-memory/rpc/settings-get";
/**
* Read the memory plugin's live settings through the RPC its panel posts to.
*
* The probe separates auth refusal from absence/unavailability so the caller can
* keep a precise status and try the host settings form. A 200 with no settings
* payload is not a successful read.
* @param ctx - this row's context; the host web server supplies the port.
* @returns The live settings, or the classified failure.
*/
async function readMemoryLive(ctx) {
	const server = ctx.get("webServer", false);
	const port = server?.port ?? server?.address?.port;
	if (typeof port !== "number" || port <= 0) return {
		ok: false,
		failure: "absent"
	};
	try {
		const response = await fetch(`http://127.0.0.1:${port}${MEMORY_RPC_GET_PATH}`, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ method: "settings-get" }),
			signal: AbortSignal.timeout(MEMORY_RPC_TIMEOUT_MS)
		});
		if (response.status === 401 || response.status === 403) return {
			ok: false,
			failure: "unauthorized"
		};
		if (response.status === 404 || response.status === 405) return {
			ok: false,
			failure: "absent"
		};
		if (!response.ok) return {
			ok: false,
			failure: "unreachable"
		};
		const body = await response.json();
		if (body?.ok === false) {
			const code = typeof body.error?.code === "string" ? body.error.code : "";
			return {
				ok: false,
				failure: code === "forbidden" || code === "unauthorized" ? "unauthorized" : "unreachable"
			};
		}
		if (body?.value?.settings === void 0) return {
			ok: false,
			failure: "unreachable"
		};
		return {
			ok: true,
			settings: body.value.settings
		};
	} catch {
		return {
			ok: false,
			failure: "unreachable"
		};
	}
}
/** The `settings` service the memory plugin itself writes through. */
function formsOf(ctx) {
	try {
		return ctx.get("settings", false);
	} catch {
		return;
	}
}
/**
* Live attempts to spend before falling back to the static pin.
*
* Kept at half the retry budget: the pin suppresses every live form, so it must
* not fire while the extended live window still has a realistic chance.
*/
const PIN_AFTER_ATTEMPTS = 8;
function installPrimeMemoryCompat(ctx, loader, routeOf, options = {}) {
	/** The route this adapter wrote last, so it may replace its own value only. */
	let adoptedRoute;
	let pending;
	let running;
	let rerunRequested = false;
	let disposed = false;
	let attempt = 0;
	let replayRequested = false;
	let retryAt = 0;
	let pump;
	const primeMemoryEntry = () => {
		for (const entry of loader?.entries?.() ?? []) if (isPrimeMemoryRow(entry)) return entry;
	};
	const memoryRowPresent = () => primeMemoryEntry() !== void 0;
	/** The live section the memory plugin registered, read back through the host. */
	const sectionOf = (forms) => {
		try {
			return (forms.describe?.({ redactSecrets: true }) ?? []).find((item) => item.ns === MEMORY_ENTRY_ID);
		} catch {
			return;
		}
	};
	const scheduleRetry = () => {
		if (attempt >= 16) return;
		const delay = Math.min(1e4, 200 * 2 ** attempt);
		attempt += 1;
		retryAt = Date.now() + delay;
	};
	/**
	* Last resort for a host whose live seams never accept the route.
	*
	* Writing the static pin disables every live form (`pinned` in `effectiveCfg`), so it must
	* not happen while the live attempts still have a chance: a pin written on a slow start is
	* what kept overriding later pushes. It therefore waits for the retry budget to run out.
	*
	* @param forms - the settings service describing the memory row.
	* @param provider - route provider to pin.
	* @param model - route model to pin.
	* @param wanted - `provider/model`, for the log line.
	*/
	const pinAsFallback = async (forms, provider, model, wanted) => {
		if (attempt < PIN_AFTER_ATTEMPTS) {
			scheduleRetry();
			return;
		}
		const documentPath = forms.documentPath;
		if (typeof documentPath !== "string" || documentPath === "") return;
		try {
			if (await writeStaticPin(documentPath, provider, model) === "written") ctx.logger.info(`model-switch: pinned the dsh-prime-memory distillation route to ${wanted} after ${attempt} live attempts (applies from the next start)`);
		} catch (cause) {
			ctx.logger.warn(`model-switch: could not pin the dsh-prime-memory route (${String(cause)})`);
		}
	};
	/**
	* Drop a pin left over from an earlier release.
	*
	* A static `llm.provider/model` pin sets `pinned`, which makes the plugin's
	* `effectiveCfg` ignore the chain *and* the live pair, so the live route decides
	* nothing on that host until the pin is gone.
	*
	* Only the pin naming this adapter's own route is removed: a `llm:` block the
	* human wrote on the same row must survive a release that never owned it.
	* @param forms - the settings seam, when this host exposes it.
	* @param provider - the confirmed provider.
	* @param model - the confirmed model.
	*/
	const clearStalePin = async (forms, provider, model) => {
		const pinnedDocument = forms?.documentPath;
		if (typeof pinnedDocument !== "string" || pinnedDocument === "") return;
		try {
			const outcome = await clearStaticPin(pinnedDocument, {
				provider,
				model
			});
			if (outcome === "cleared") ctx.logger.info("model-switch: removed the stale dsh-prime-memory static pin; the live route decides now");
			else if (outcome === "foreign") ctx.logger.info("model-switch: the dsh-prime-memory row carries an `llm:` pin this adapter did not write; leaving it in place");
		} catch (cause) {
			ctx.logger.warn(`model-switch: could not clear the dsh-prime-memory static pin (${String(cause)})`);
		}
	};
	/**
	* Accept one confirmed route write and drop any leftover static pin.
	* @param forms - the settings service, when present (it knows the profile document path).
	* @param provider - the confirmed provider.
	* @param model - the confirmed model.
	*/
	const markInstalled = async (forms, provider, model) => {
		const wanted = `${provider}/${model}`;
		adoptedRoute = wanted;
		attempt = 0;
		primeMemoryCompatStatus.installed = true;
		primeMemoryCompatStatus.route = wanted;
		delete primeMemoryCompatStatus.routeSkipped;
		await clearStalePin(forms, provider, model);
	};
	/**
	* Whether a section names a route the user set, rather than one this adapter
	* wrote earlier. A chain this adapter adopted in an earlier pass looks identical
	* after a reload, so the comparison includes our adopted route.
	* @param section - a bare live section or the form value carrying it.
	* @param wanted - the route this pass wants to install.
	* @returns true when the section belongs to the user and must be left alone.
	*/
	const userSetIn = (section, wanted) => {
		const declared = chainOf(section);
		const declaredRoute = declared.length > 0 ? `${text(declared[0]?.provider)}/${text(declared[0]?.model)}` : "";
		return declaredRoute !== "" && declaredRoute !== wanted && declaredRoute !== adoptedRoute;
	};
	/**
	* One reconciliation pass.
	*
	* Primary seam: the memory plugin's own runtime RPC (`settings-get` / `settings-set`).
	* A cookie-less loopback call may be refused with 401/403 on authenticated hosts;
	* that is not proof the plugin is absent. When the RPC cannot read or write, the
	* host settings form is the second live seam: `live` is a volatile section, so
	* `forms.update` commits into the running reference (loader/volatile-update)
	* without a restart. Only when both live seams fail do we fall back to a static pin.
	*/
	const reconcile = async () => {
		const userDirected = options.takeUserDirected?.() === true;
		if (!memoryRowPresent()) {
			primeMemoryCompatStatus.routeSkipped = "no-row";
			return;
		}
		const route = routeOf();
		const provider = text(route?.provider);
		const model = text(route?.model);
		const effort = text(route?.reasoningEffort);
		if (provider === "" || model === "") {
			primeMemoryCompatStatus.routeSkipped = "no-route";
			return;
		}
		const wanted = `${provider}/${model}`;
		const forms = formsOf(ctx);
		const nextRoute = {
			provider,
			model,
			...effort === "" ? {} : { reasoningEffort: effort }
		};
		let failure;
		const probe = await readMemoryLive(ctx);
		if (probe.ok) {
			const live = probe.settings;
			if (memoryLiveMatchesRoute(live, provider, model, effort)) {
				await markInstalled(forms, provider, model);
				return;
			}
			if (!userDirected && userSetIn(live, wanted)) {
				primeMemoryCompatStatus.routeSkipped = "user-set";
				primeMemoryCompatStatus.route = void 0;
				return;
			}
			const pushed = await pushMemoryRoute(ctx, nextRoute);
			if (pushed === "pushed") {
				const after = await readMemoryLive(ctx);
				if (after.ok && memoryLiveMatchesRoute(after.settings, provider, model, effort)) {
					await markInstalled(forms, provider, model);
					return;
				}
				failure = !after.ok && after.failure === "unauthorized" ? "live-unauthorized" : !after.ok && after.failure === "absent" ? "live-absent" : "live-rejected";
			} else if (pushed === "unauthorized") failure = "live-unauthorized";
			else if (pushed === "absent") failure = "live-absent";
			else failure = "live-rejected";
		} else failure = probe.failure === "unauthorized" ? "live-unauthorized" : probe.failure === "absent" ? "live-absent" : "live-unavailable";
		if (forms === void 0 || forms.update === void 0 || forms.describe === void 0) {
			primeMemoryCompatStatus.routeSkipped = failure ?? "live-unavailable";
			scheduleRetry();
			return;
		}
		const section = sectionOf(forms);
		const sectionLive = section === void 0 ? void 0 : liveSectionOf(section.value);
		if (section === void 0 || sectionLive === void 0) {
			primeMemoryCompatStatus.routeSkipped = failure ?? "live-unavailable";
			await pinAsFallback(forms, provider, model, wanted);
			return;
		}
		if (!probe.ok) {
			if (!userDirected && userSetIn(sectionLive, wanted)) {
				primeMemoryCompatStatus.routeSkipped = "user-set";
				primeMemoryCompatStatus.route = void 0;
				return;
			}
			if (memoryLiveMatchesRoute(section.value, provider, model, effort)) {
				await markInstalled(forms, provider, model);
				return;
			}
		}
		pending = forms.update(MEMORY_ENTRY_ID, { live: memoryRouteLivePatch(nextRoute) }, section.revision).then(async () => {
			const applied = sectionOf(forms);
			if (applied !== void 0 && memoryLiveMatchesRoute(applied.value, provider, model, effort)) {
				ctx.logger.info(`model-switch: wrote the dsh-prime-memory distillation route to ${wanted} through the settings form (live RPC: ${failure ?? "unused"})`);
				await markInstalled(forms, provider, model);
				return;
			}
			primeMemoryCompatStatus.routeSkipped = "live-rejected";
			await pinAsFallback(forms, provider, model, wanted);
		}).catch(async (cause) => {
			if (cause instanceof Error && /HMR transactions cannot be nested/.test(cause.message)) {
				scheduleRetry();
				return;
			}
			primeMemoryCompatStatus.routeSkipped = failure ?? "live-rejected";
			ctx.logger.warn(`model-switch: could not write the dsh-prime-memory distillation route (${String(cause)})`);
			await pinAsFallback(forms, provider, model, wanted);
		}).finally(() => {
			pending = void 0;
		});
		return pending;
	};
	/**
	* Serialize reconciliation: boot emits several loader events in quick
	* succession, and two overlapping form writes race on the same revision.
	* A request that arrives while one pass is running sets a single rerun flag,
	* so the final settings snapshot is applied after the current pass settles.
	*/
	const run = () => {
		if (disposed) return Promise.resolve();
		if (running !== void 0) {
			rerunRequested = true;
			return running;
		}
		const handle = {};
		handle.current = reconcile().catch((cause) => {
			primeMemoryCompatStatus.routeSkipped = primeMemoryCompatStatus.routeSkipped ?? "reconcile-failed";
			ctx.logger.warn(`model-switch: could not reconcile the dsh-prime-memory route (${String(cause)})`);
		}).finally(() => {
			if (running !== handle.current) return;
			running = void 0;
			if (!disposed && rerunRequested) {
				rerunRequested = false;
				run();
			}
		});
		running = handle.current;
		return handle.current;
	};
	const replay = () => {
		primeMemoryCompatStatus.replays += 1;
		replayRequested = true;
		return true;
	};
	pump = setInterval(() => {
		if (disposed) return;
		if (replayRequested) {
			replayRequested = false;
			retryAt = 0;
			run();
			return;
		}
		if (retryAt !== 0 && Date.now() >= retryAt) {
			retryAt = 0;
			run();
		}
	}, 20);
	pump.unref?.();
	run();
	const offPatch = ctx.on("loader/patch-context", function(first, second) {
		const nextFn = typeof first === "function" ? first : second;
		const candidate = typeof first === "function" ? this : first;
		if (isPrimeMemoryRow(candidate)) run();
		return nextFn === void 0 ? void 0 : nextFn();
	});
	const offInit = ctx.on("loader/entry-init", function(first) {
		const candidate = first ?? this;
		if (candidate !== void 0 && isPrimeMemoryRow(candidate)) run();
	});
	const offService = ctx.on("internal/service", (name) => {
		if (name === "settings") run();
	});
	const lateSweep = setTimeout(() => {
		run();
	}, 1500);
	return {
		dispose: () => {
			disposed = true;
			offPatch();
			offInit();
			offService();
			clearTimeout(lateSweep);
			if (pump !== void 0) clearInterval(pump);
		},
		replay
	};
}
/**
* Row entry point: adapt the memory plugin on activation and on remount.
* @param ctx - this row's context.
*/
function apply(ctx) {
	ctx.inject(["modelSwitch"], (withProvider) => {
		withProvider.inject(["webServer"], (scope) => scope.effect(() => {
			const runtime = scope.modelSwitch;
			const loader = scope.get("loader", false);
			const routeOf = () => {
				const target = memoryRouteTargetOf();
				const fallback = deploymentDefaultProviderOf(loader);
				const provider = target === void 0 || target.provider === "" ? fallback : target.provider;
				const settings = runtime.currentSettings();
				if (target !== void 0) return memoryRouteForGroup(settings, target.groupId, provider);
				return memoryRouteOf(settings, provider);
			};
			const adapter = installPrimeMemoryCompat(scope, loader, routeOf, { takeUserDirected: () => takeMemoryRouteDecision() });
			const off = scope.on("model-switch/settings-update", () => {
				if (adapter.replay()) scope.logger.info("model-switch: re-applied the dsh-prime-memory distillation route after a settings change");
			});
			const offTarget = scope.on("model-switch/memory-route-target", () => {
				if (adapter.replay()) scope.logger.info("model-switch: re-applied the dsh-prime-memory distillation route after a session group switch");
			});
			return () => {
				off();
				offTarget();
				adapter.dispose();
			};
		}, "model-switch: keep the dsh-prime-memory route aligned with the settings"));
	});
}
//#endregion
export { resetMemoryRouteTarget as _, inject as a, memoryLiveMatchesRoute as c, primeMemoryCompatStatus as d, pushMemoryRoute as f, noteMemoryRouteTarget as g, memoryRouteTargetOf as h, clearStaticPin as i, name as l, writeStaticPin as m, apply as n, installPrimeMemoryCompat as o, readMemoryLive as p, chainOf as r, liveSectionOf as s, MEMORY_RPC_TIMEOUT_MS as t, planPrimeMemoryRoute as u };
