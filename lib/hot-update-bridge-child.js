import { lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
//#region lib/types/hot-update-bridge-child.js
/**
* Standalone repair process for an in-place dsh-model-switch update.
*
* DSH 0.2.2-rc.5 reloads package rows through the absolute package directory
* captured before pluginManager.updateBundle removed the old package. This
* file is copied out of the package before removal and run detached, so it can
* re-point those old paths at the newly installed package after pnpm finishes.
* It imports only Node built-ins and never deletes a real directory.
*
* @module
*/
/** The only package this bridge may repair. */
const BRIDGE_PACKAGE = "dsh-model-switch";
/** Shared bounded audit file below `<profile>/.plugin-manager`. */
const BRIDGE_STATUS_FILE = "model-switch-hot-update-bridge.json";
/** Registry of paths this bridge created or adopted. */
const BRIDGE_ALIAS_FILE = "model-switch-hot-update-bridge-aliases.json";
const DEFAULT_WAIT_MS = 12e4;
const DEFAULT_SETTLE_MS = 1e4;
const DEFAULT_POLL_MS = 100;
const DEFAULT_STABLE_SAMPLES = 3;
function sleep(ms) {
	return new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
}
function readJson(path) {
	try {
		return JSON.parse(readFileSync(path, "utf8"));
	} catch {
		return;
	}
}
function asRecord(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value) ? value : void 0;
}
/** Write one status through a same-directory temporary file. */
function writeBridgeStatus(path, status) {
	try {
		mkdirSync(dirname(path), { recursive: true });
		const temporary = path + ".tmp-" + process.pid;
		writeFileSync(temporary, JSON.stringify(status) + "\n", "utf8");
		renameSync(temporary, path);
	} catch {}
}
/** Read the bounded status, tolerating a truncated or malformed file. */
function readBridgeStatus(path) {
	const value = asRecord(readJson(path));
	if (value === void 0) return void 0;
	const phase = value.phase;
	if (phase !== "watching" && phase !== "in-place" && phase !== "alias-created" && phase !== "rolled-back" && phase !== "timeout" && phase !== "failed" && phase !== "old-directory-present" && phase !== "foreign-alias") return void 0;
	if (typeof value.at !== "string" || typeof value.oldVersion !== "string") return void 0;
	return {
		phase,
		at: value.at,
		oldVersion: value.oldVersion,
		...typeof value.targetVersion === "string" ? { targetVersion: value.targetVersion } : {},
		...typeof value.aliases === "number" ? { aliases: value.aliases } : {},
		...typeof value.errorCode === "string" ? { errorCode: value.errorCode } : {}
	};
}
function statusOf(phase, oldVersion, extra = {}) {
	return {
		phase,
		at: (/* @__PURE__ */ new Date()).toISOString(),
		oldVersion,
		...extra.targetVersion === void 0 ? {} : { targetVersion: extra.targetVersion },
		...extra.aliases === void 0 ? {} : { aliases: extra.aliases },
		...extra.errorCode === void 0 ? {} : { errorCode: extra.errorCode }
	};
}
function errorCode(cause) {
	const raw = asRecord(cause);
	const code = typeof raw?.code === "string" ? raw.code : cause instanceof Error ? cause.name : "BRIDGE_ERROR";
	return /^[A-Za-z0-9_-]{1,40}$/u.test(code) ? code : "BRIDGE_ERROR";
}
/** Read the package now linked from the profile's `node_modules`. */
function readInstalledPackage(profileDir, packageName) {
	const link = join(profileDir, "node_modules", packageName);
	const manifest = asRecord(readJson(join(link, "package.json")));
	if (manifest?.name !== packageName || typeof manifest.version !== "string") return void 0;
	try {
		return {
			root: realpathSync(link),
			version: manifest.version
		};
	} catch {
		return;
	}
}
/** Read the managed-alias registry; malformed input means none are owned. */
const BRIDGE_ALIAS_LIMIT = 32;
/** Read the managed-alias registry; malformed input means none are owned. */
function readAliasRegistry(profileDir) {
	const value = asRecord(readJson(join(profileDir, ".plugin-manager", BRIDGE_ALIAS_FILE)));
	const managed = Array.isArray(value?.managed) ? value.managed : [];
	return new Set(managed.filter((entry) => typeof entry === "string" && isAbsolute(entry)).slice(-32));
}
function writeAliasRegistry(profileDir, managed) {
	const path = join(profileDir, ".plugin-manager", BRIDGE_ALIAS_FILE);
	try {
		mkdirSync(dirname(path), { recursive: true });
		const temporary = path + ".tmp-" + process.pid;
		const body = { managed: [...managed].slice(-32) };
		writeFileSync(temporary, JSON.stringify(body) + "\n", "utf8");
		renameSync(temporary, path);
	} catch {}
}
function forgetAlias(profileDir, path, managed) {
	managed.delete(path);
	writeAliasRegistry(profileDir, managed);
}
function rememberAlias(profileDir, path, managed) {
	managed.add(resolve(path));
	writeAliasRegistry(profileDir, managed);
}
/** Whether this bridge, not merely a symlink shape, owns a path. */
function isManagedAlias(profileDir, path, managed = readAliasRegistry(profileDir)) {
	return managed.has(resolve(path));
}
/** Remove one managed alias only while it is a symlink; never traverse a real directory. */
function removeManagedAlias(profileDir, path, managed) {
	if (!managed.has(resolve(path))) return false;
	try {
		if (lstatSync(path).isSymbolicLink()) unlinkSync(path);
	} catch {}
	forgetAlias(profileDir, path, managed);
	return true;
}
/**
* Create or retarget one old package path. A real directory is never removed,
* and an unregistered symlink is treated as foreign and left untouched.
*/
function ensureManagedAlias(profileDir, oldPath, targetRoot, managed) {
	const previous = managed.has(resolve(oldPath));
	let existing;
	try {
		existing = lstatSync(oldPath);
	} catch {
		existing = void 0;
	}
	if (existing !== void 0) {
		if (!existing.isSymbolicLink()) throw Object.assign(/* @__PURE__ */ new Error("old package path is a real directory"), { code: "OLD_PATH_NOT_LINK" });
		if (!previous) throw Object.assign(/* @__PURE__ */ new Error("old package path is a foreign symlink"), { code: "FOREIGN_ALIAS" });
		let current;
		try {
			current = realpathSync(oldPath);
		} catch {
			current = void 0;
		}
		if (current === targetRoot) return "present";
		unlinkSync(oldPath);
	}
	mkdirSync(dirname(oldPath), { recursive: true });
	symlinkSync(targetRoot, oldPath, process.platform === "win32" ? "junction" : "dir");
	rememberAlias(profileDir, oldPath, managed);
	return existing === void 0 ? "created" : "retargeted";
}
function validOptions(value) {
	const record = asRecord(value);
	return record !== void 0 && record.packageName === "dsh-model-switch" && typeof record.oldVersion === "string" && typeof record.profileDir === "string" && isAbsolute(record.profileDir) && typeof record.statusPath === "string" && isAbsolute(record.statusPath) && Array.isArray(record.oldPackageDirs) && record.oldPackageDirs.length > 0 && record.oldPackageDirs.length <= 32 && record.oldPackageDirs.every((entry) => typeof entry === "string" && isAbsolute(entry));
}
function compareVersions(left, right) {
	const parse = (value) => {
		const [core = "", pre = ""] = value.split("-", 2);
		return {
			numbers: core.split(".").map((part) => Number.parseInt(part, 10) || 0),
			pre: pre === "" ? void 0 : pre.split(".")
		};
	};
	const a = parse(left), b = parse(right);
	for (let index = 0; index < Math.max(a.numbers.length, b.numbers.length); index += 1) {
		const difference = (a.numbers[index] ?? 0) - (b.numbers[index] ?? 0);
		if (difference !== 0) return difference;
	}
	if (a.pre === void 0 && b.pre === void 0) return 0;
	if (a.pre === void 0) return 1;
	if (b.pre === void 0) return -1;
	for (let index = 0; index < Math.max(a.pre.length, b.pre.length); index += 1) {
		const x = a.pre[index], y = b.pre[index];
		if (x === void 0) return -1;
		if (y === void 0) return 1;
		if (x === y) continue;
		const xn = /^\d+$/u.test(x), yn = /^\d+$/u.test(y);
		if (xn && yn) return Number(x) - Number(y);
		if (xn) return -1;
		if (yn) return 1;
		return x.localeCompare(y);
	}
	return 0;
}
function boundedInteger(value, fallback, minimum, maximum) {
	return typeof value === "number" && Number.isInteger(value) ? Math.min(Math.max(value, minimum), maximum) : fallback;
}
/** Wait for a newer profile link, then keep every old Loader base importable. */
async function runHotUpdateBridgeChild(options) {
	const waitMs = boundedInteger(options.waitMs, DEFAULT_WAIT_MS, 1e3, 3e5);
	const settleMs = boundedInteger(options.settleMs, DEFAULT_SETTLE_MS, 0, 6e4);
	const pollMs = boundedInteger(options.pollMs, DEFAULT_POLL_MS, 20, 1e3);
	const stableSamples = boundedInteger(options.stableSamples, DEFAULT_STABLE_SAMPLES, 1, 20);
	const deadline = Date.now() + waitMs;
	const managed = readAliasRegistry(options.profileDir);
	let stable = 0;
	let lastRoot;
	let lastVersion;
	let anyAlias = false;
	writeBridgeStatus(options.statusPath, statusOf("watching", options.oldVersion));
	while (Date.now() < deadline) {
		const installed = readInstalledPackage(options.profileDir, options.packageName);
		if (installed === void 0) {
			stable = 0;
			await sleep(pollMs);
			continue;
		}
		if (installed.version !== options.oldVersion && compareVersions(installed.version, options.oldVersion) < 0) {
			let removed = false;
			for (const oldPath of [...managed]) removed = removeManagedAlias(options.profileDir, oldPath, managed) || removed;
			const status = statusOf("rolled-back", options.oldVersion, {
				targetVersion: installed.version,
				aliases: 0,
				...removed ? {} : { errorCode: "ROLLED_BACK" }
			});
			writeBridgeStatus(options.statusPath, status);
			return status;
		}
		if (installed.version === options.oldVersion) {
			let removed = false;
			for (const oldPath of options.oldPackageDirs) removed = removeManagedAlias(options.profileDir, oldPath, managed) || removed;
			if (anyAlias || removed) {
				const status = statusOf("rolled-back", options.oldVersion, { aliases: 0 });
				writeBridgeStatus(options.statusPath, status);
				return status;
			}
			stable = 0;
			await sleep(pollMs);
			continue;
		}
		if (installed.root === lastRoot && installed.version === lastVersion) stable += 1;
		else {
			stable = 1;
			lastRoot = installed.root;
			lastVersion = installed.version;
		}
		if (stable < stableSamples) {
			await sleep(pollMs);
			continue;
		}
		const aliasPaths = options.oldPackageDirs.filter((path) => resolve(path) !== installed.root);
		const phase = aliasPaths.length === 0 ? "in-place" : "alias-created";
		if (aliasPaths.some((oldPath) => {
			try {
				return !lstatSync(oldPath).isSymbolicLink();
			} catch {
				return false;
			}
		})) {
			writeBridgeStatus(options.statusPath, statusOf("old-directory-present", options.oldVersion, { targetVersion: installed.version }));
			await sleep(pollMs);
			continue;
		}
		let changed = false;
		let foreign = false;
		for (const oldPath of aliasPaths) try {
			changed = ensureManagedAlias(options.profileDir, oldPath, installed.root, managed) !== "present" || changed;
		} catch (cause) {
			const code = errorCode(cause);
			if (code === "FOREIGN_ALIAS") {
				foreign = true;
				continue;
			}
			const status = statusOf("failed", options.oldVersion, {
				targetVersion: installed.version,
				errorCode: code
			});
			writeBridgeStatus(options.statusPath, status);
			return status;
		}
		if (foreign) {
			const status = statusOf("foreign-alias", options.oldVersion, {
				targetVersion: installed.version,
				errorCode: "FOREIGN_ALIAS"
			});
			writeBridgeStatus(options.statusPath, status);
			return status;
		}
		if (changed || !anyAlias) {
			anyAlias = true;
			writeBridgeStatus(options.statusPath, statusOf(phase, options.oldVersion, {
				targetVersion: installed.version,
				aliases: aliasPaths.length
			}));
		}
		const settleUntil = Date.now() + settleMs;
		while (Date.now() < settleUntil) {
			await sleep(pollMs);
			const current = readInstalledPackage(options.profileDir, options.packageName);
			if (current === void 0) continue;
			if (current.version === options.oldVersion) {
				for (const oldPath of [...managed]) removeManagedAlias(options.profileDir, oldPath, managed);
				const status = statusOf("rolled-back", options.oldVersion, { aliases: 0 });
				writeBridgeStatus(options.statusPath, status);
				return status;
			}
			if (current.root !== installed.root) {
				lastRoot = current.root;
				lastVersion = current.version;
				stable = 1;
				break;
			}
		}
		if (Date.now() < deadline) {
			const status = statusOf(phase, options.oldVersion, {
				targetVersion: installed.version,
				aliases: aliasPaths.length
			});
			writeBridgeStatus(options.statusPath, status);
			return status;
		}
	}
	const status = statusOf("timeout", options.oldVersion, { errorCode: "WAIT_TIMEOUT" });
	writeBridgeStatus(options.statusPath, status);
	return status;
}
function decodeOptions(argument) {
	const value = JSON.parse(Buffer.from(argument, "base64url").toString("utf8"));
	if (!validOptions(value)) throw Object.assign(/* @__PURE__ */ new Error("invalid bridge payload"), { code: "INVALID_PAYLOAD" });
	return value;
}
async function main() {
	const argument = process.argv[2];
	if (argument === void 0) return;
	let statusPath;
	try {
		const candidate = asRecord(JSON.parse(Buffer.from(argument, "base64url").toString("utf8")))?.statusPath;
		if (typeof candidate === "string") statusPath = candidate;
		await runHotUpdateBridgeChild(decodeOptions(argument));
	} catch (cause) {
		if (statusPath !== void 0) writeBridgeStatus(statusPath, statusOf("failed", "unknown", { errorCode: errorCode(cause) }));
	}
}
if (process.argv[1] !== void 0 && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) main();
//#endregion
export { BRIDGE_ALIAS_FILE, BRIDGE_ALIAS_LIMIT, BRIDGE_PACKAGE, BRIDGE_STATUS_FILE, ensureManagedAlias, isManagedAlias, readAliasRegistry, readBridgeStatus, readInstalledPackage, removeManagedAlias, runHotUpdateBridgeChild, writeBridgeStatus };
