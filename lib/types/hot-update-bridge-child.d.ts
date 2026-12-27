/** The only package this bridge may repair. */
export declare const BRIDGE_PACKAGE = "dsh-model-switch";
/** Shared bounded audit file below `<profile>/.plugin-manager`. */
export declare const BRIDGE_STATUS_FILE = "model-switch-hot-update-bridge.json";
/** Registry of paths this bridge created or adopted. */
export declare const BRIDGE_ALIAS_FILE = "model-switch-hot-update-bridge-aliases.json";
export type BridgePhase = 'watching' | 'in-place' | 'alias-created' | 'rolled-back' | 'timeout' | 'failed' | 'old-directory-present' | 'foreign-alias';
/** Bounded facts written for the next Host start; never package contents. */
export interface BridgeStatus {
    readonly phase: BridgePhase;
    readonly at: string;
    readonly oldVersion: string;
    readonly targetVersion?: string | undefined;
    readonly aliases?: number | undefined;
    readonly errorCode?: string | undefined;
}
export interface BridgeChildOptions {
    readonly packageName: string;
    readonly oldVersion: string;
    readonly profileDir: string;
    readonly oldPackageDirs: readonly string[];
    readonly statusPath: string;
    readonly waitMs?: number | undefined;
    readonly settleMs?: number | undefined;
    readonly pollMs?: number | undefined;
    readonly stableSamples?: number | undefined;
}
interface InstalledPackage {
    readonly root: string;
    readonly version: string;
}
/** Write one status through a same-directory temporary file. */
export declare function writeBridgeStatus(path: string, status: BridgeStatus): void;
/** Read the bounded status, tolerating a truncated or malformed file. */
export declare function readBridgeStatus(path: string): BridgeStatus | undefined;
/** Read the package now linked from the profile's `node_modules`. */
export declare function readInstalledPackage(profileDir: string, packageName: string): InstalledPackage | undefined;
/** Read the managed-alias registry; malformed input means none are owned. */
export declare const BRIDGE_ALIAS_LIMIT = 32;
/** Read the managed-alias registry; malformed input means none are owned. */
export declare function readAliasRegistry(profileDir: string): Set<string>;
/** Whether this bridge, not merely a symlink shape, owns a path. */
export declare function isManagedAlias(profileDir: string, path: string, managed?: Set<string>): boolean;
/** Remove one managed alias only while it is a symlink; never traverse a real directory. */
export declare function removeManagedAlias(profileDir: string, path: string, managed: Set<string>): boolean;
/**
 * Create or retarget one old package path. A real directory is never removed,
 * and an unregistered symlink is treated as foreign and left untouched.
 */
export declare function ensureManagedAlias(profileDir: string, oldPath: string, targetRoot: string, managed: Set<string>): 'created' | 'retargeted' | 'present';
/** Wait for a newer profile link, then keep every old Loader base importable. */
export declare function runHotUpdateBridgeChild(options: BridgeChildOptions): Promise<BridgeStatus>;
export {};
