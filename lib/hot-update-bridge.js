import { BRIDGE_PACKAGE, BRIDGE_STATUS_FILE, readBridgeStatus, writeBridgeStatus } from "./hot-update-bridge-child.js";
import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
//#region lib/types/hot-update-bridge.js
/**
* Preserve old package paths through an in-place self-update on DSH rc.5.
*
* The bridge listens only to the released `plugin-manager/operation` event.
* When this package starts an install/update, it copies the standalone child
* out of the soon-to-be-deleted package and starts it detached. The child then
* aliases every old Loader base path to the newly installed version.
*
* @module
*/
/** Cordis identity; matches the row inserted by `cordis.patch.yml`. */
const name = "model-switch-hot-update-bridge";
/** The Loader exposes the package-relative base URL each mounted row uses. */
const inject = ["loader"];
/** Only the start of a new install for this package is a self-update. */
function shouldArmBridge(operation) {
	if (typeof operation !== "object" || operation === null) return false;
	const value = operation;
	return value.phase === "started" && (value.reason === "remove" || value.reason === "install") && value.target === "dsh-model-switch" && typeof value.id === "string" && value.id.length > 0;
}
/** Turn a Loader base URL into the literal package directory it imports from. */
function packageRootFromBase(baseUrl) {
	if (typeof baseUrl !== "string" || !baseUrl.startsWith("file:")) return void 0;
	try {
		const path = fileURLToPath(baseUrl);
		if (basename(path) === "package.json") return dirname(path);
		return path.endsWith("/") || path.endsWith("\\") ? path.slice(0, -1) : path;
	} catch {
		return;
	}
}
/** Whether a literal path is a package directory for this package. */
function isBridgePackageDir(path) {
	try {
		return JSON.parse(readFileSync(join(path, "package.json"), "utf8")).name === BRIDGE_PACKAGE;
	} catch {
		return false;
	}
}
/** Resolve a literal path to the physical package directory Node imports. */
function physicalRoot(path) {
	try {
		const root = realpathSync(path);
		return isBridgePackageDir(root) ? root : void 0;
	} catch {
		return;
	}
}
/** Collect the physical package roots this Loader generation imports from. */
function collectBridgeRoots(rows) {
	const roots = /* @__PURE__ */ new Set();
	for (const row of rows) {
		const moduleName = row.options?.name;
		if (typeof moduleName !== "string") continue;
		if (moduleName !== "dsh-model-switch" && !moduleName.startsWith("dsh-model-switch/")) continue;
		const base = packageRootFromBase(row.parent?.tree?.ctx?.baseUrl);
		if (base === void 0) continue;
		const candidates = [base, join(base, "node_modules", BRIDGE_PACKAGE)];
		for (const candidate of candidates) {
			const root = physicalRoot(candidate);
			if (root !== void 0) roots.add(root);
		}
	}
	return [...roots];
}
function ownPackageRoot() {
	let current = dirname(fileURLToPath(import.meta.url));
	for (let depth = 0; depth < 4; depth += 1) {
		try {
			if (JSON.parse(readFileSync(join(current, "package.json"), "utf8")).name === "dsh-model-switch") return realpathSync(current);
		} catch {}
		const parent = dirname(current);
		if (parent === current) break;
		current = parent;
	}
}
/** Derive `<profile>` from a literal `node_modules/.pnpm` path. */
function profileDirFromRoots(roots) {
	const marker = join("node_modules", ".pnpm");
	for (const root of roots) {
		const comparable = process.platform === "win32" ? root.toLowerCase() : root;
		const needle = process.platform === "win32" ? marker.toLowerCase() : marker;
		const at = comparable.lastIndexOf(needle);
		if (at > 0) return root.slice(0, at).replace(/[\\/]$/u, "");
	}
}
function profileDirOf(ctx, roots) {
	const profile = ctx.get("profileContext");
	if (typeof profile === "object" && profile !== null) {
		const dir = profile.dir;
		if (typeof dir === "string" && isAbsolute(dir)) return dir;
	}
	return profileDirFromRoots(roots);
}
function childBundlePath() {
	try {
		return fileURLToPath(new URL("./hot-update-bridge-child.js", import.meta.url));
	} catch {
		return;
	}
}
function errorCode(cause) {
	const code = typeof cause === "object" && cause !== null ? cause.code : void 0;
	return typeof code === "string" && /^[A-Za-z0-9_-]{1,40}$/u.test(code) ? code : "BRIDGE_ERROR";
}
function safeOperationId(id) {
	return id.replace(/[^A-Za-z0-9_-]/gu, "").slice(0, 80) || "operation";
}
/**
* Copy the child out before pnpm removes this package and start it detached.
* Everything through `spawn` is synchronous, so the public event callback does
* not depend on the old plugin remaining mounted.
*/
function armHotUpdateBridge(ctx, operation, dependencies = {}) {
	const loader = ctx.loader;
	const roots = collectBridgeRoots(loader?.entries() ?? []);
	const own = ownPackageRoot();
	if (own !== void 0 && existsSync(own) && !roots.some((root) => resolve(root) === resolve(own))) roots.push(own);
	const profileDir = profileDirOf(ctx, roots);
	if (profileDir === void 0) return { status: "no-profile" };
	const statusPath = join(profileDir, ".plugin-manager", BRIDGE_STATUS_FILE);
	if (roots.length === 0) {
		writeBridgeStatus(statusPath, {
			phase: "failed",
			at: (/* @__PURE__ */ new Date()).toISOString(),
			oldVersion: "unknown",
			errorCode: "NO_LOADER_ROOTS"
		});
		return { status: "no-roots" };
	}
	const childPath = dependencies.childPath ?? childBundlePath();
	if (childPath === void 0 || !existsSync(childPath)) return { status: "no-child" };
	const oldVersion = (() => {
		for (const root of roots) try {
			const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
			if (typeof manifest.version === "string") return manifest.version;
		} catch {}
		return "unknown";
	})();
	try {
		const managerDir = join(profileDir, ".plugin-manager");
		mkdirSync(managerDir, { recursive: true });
		const scriptPath = join(managerDir, "model-switch-hot-update-bridge-" + safeOperationId(operation.id) + ".mjs");
		(dependencies.copyFile ?? copyFileSync)(childPath, scriptPath);
		const payload = {
			packageName: BRIDGE_PACKAGE,
			oldVersion,
			profileDir,
			oldPackageDirs: roots,
			statusPath
		};
		writeBridgeStatus(statusPath, {
			phase: "watching",
			at: (/* @__PURE__ */ new Date()).toISOString(),
			oldVersion
		});
		const child = (dependencies.spawn ?? spawn)(process.execPath, [scriptPath, Buffer.from(JSON.stringify(payload)).toString("base64url")], {
			detached: true,
			stdio: "ignore",
			windowsHide: true,
			env: {
				...process.env,
				ELECTRON_RUN_AS_NODE: "1"
			}
		});
		child.on("error", () => {
			writeBridgeStatus(statusPath, {
				phase: "failed",
				at: (/* @__PURE__ */ new Date()).toISOString(),
				oldVersion,
				errorCode: "BRIDGE_SPAWN_FAILED"
			});
		});
		child.unref();
		return {
			status: "armed",
			roots: roots.length
		};
	} catch (cause) {
		const code = errorCode(cause);
		writeBridgeStatus(statusPath, {
			phase: "failed",
			at: (/* @__PURE__ */ new Date()).toISOString(),
			oldVersion,
			errorCode: code
		});
		return {
			status: "failed",
			errorCode: code
		};
	}
}
/** Mount the bridge row; the copied child, not this listener, owns the repair. */
function apply(ctx) {
	const profileDir = profileDirOf(ctx, []);
	if (profileDir !== void 0) {
		const previous = readBridgeStatus(join(profileDir, ".plugin-manager", BRIDGE_STATUS_FILE));
		if (previous?.phase === "failed" || previous?.phase === "timeout" || previous?.phase === "old-directory-present") ctx.logger.warn("model-switch hot-update bridge: previous repair ended %s (%s)", previous.phase, previous.errorCode ?? "no-code");
	}
	const seen = /* @__PURE__ */ new Set();
	const eventContext = ctx;
	ctx.effect(() => eventContext.on("plugin-manager/operation", (operation) => {
		if (!shouldArmBridge(operation) || seen.has(operation.id)) return;
		seen.add(operation.id);
		while (seen.size > 64) {
			const oldest = seen.values().next().value;
			if (typeof oldest !== "string") break;
			seen.delete(oldest);
		}
		const result = armHotUpdateBridge(ctx, operation);
		if (result.status === "armed") ctx.logger.info("model-switch hot-update bridge: armed for %d Loader paths", result.roots ?? 0);
		else if (result.status !== "no-profile") ctx.logger.warn("model-switch hot-update bridge: not armed (%s)", result.errorCode ?? result.status);
	}));
}
//#endregion
export { BRIDGE_PACKAGE, BRIDGE_STATUS_FILE, apply, armHotUpdateBridge, collectBridgeRoots, inject, name, packageRootFromBase, profileDirFromRoots, shouldArmBridge };
