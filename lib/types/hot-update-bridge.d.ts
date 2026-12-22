import { copyFileSync } from 'node:fs';
import type { Context } from '@deepseek-ai/cordis';
import { BRIDGE_PACKAGE, BRIDGE_STATUS_FILE } from './hot-update-bridge-child.js';
export { BRIDGE_PACKAGE, BRIDGE_STATUS_FILE };
/** Cordis identity; matches the row inserted by `cordis.patch.yml`. */
export declare const name = "model-switch-hot-update-bridge";
/** The Loader exposes the package-relative base URL each mounted row uses. */
export declare const inject: string[];
export interface BridgeOperation {
    readonly id?: string | undefined;
    readonly phase?: string | undefined;
    readonly reason?: string | undefined;
    readonly target?: string | null | undefined;
}
/** Only the start of a new install for this package is a self-update. */
export declare function shouldArmBridge(operation: unknown): operation is BridgeOperation & {
    id: string;
};
interface LoaderRowLike {
    readonly options?: {
        readonly name?: unknown;
    } | undefined;
    readonly parent?: {
        readonly tree?: {
            readonly ctx?: {
                readonly baseUrl?: unknown;
            };
        };
    } | undefined;
}
/** Turn a Loader base URL into the literal package directory it imports from. */
export declare function packageRootFromBase(baseUrl: unknown): string | undefined;
/** Collect the physical package roots this Loader generation imports from. */
export declare function collectBridgeRoots(rows: Iterable<LoaderRowLike>): string[];
/** Derive `<profile>` from a literal `node_modules/.pnpm` path. */
export declare function profileDirFromRoots(roots: readonly string[]): string | undefined;
/** The bounded subset a Host-side arming attempt reports. */
export interface BridgeArmResult {
    readonly status: 'armed' | 'no-profile' | 'no-child' | 'no-roots' | 'failed';
    readonly roots?: number | undefined;
    readonly errorCode?: string | undefined;
}
interface BridgeChildProcess {
    on(event: 'error', listener: () => void): unknown;
    unref(): void;
}
/** Injectable process operations keep the arming path unit-testable. */
export interface BridgeArmDeps {
    readonly spawn?: ((command: string, args: readonly string[], options: Record<string, unknown>) => BridgeChildProcess) | undefined;
    readonly copyFile?: typeof copyFileSync | undefined;
    readonly childPath?: string | undefined;
}
/**
 * Copy the child out before pnpm removes this package and start it detached.
 * Everything through `spawn` is synchronous, so the public event callback does
 * not depend on the old plugin remaining mounted.
 */
export declare function armHotUpdateBridge(ctx: Context, operation: BridgeOperation & {
    id: string;
}, dependencies?: BridgeArmDeps): BridgeArmResult;
/** Mount the bridge row; the copied child, not this listener, owns the repair. */
export declare function apply(ctx: Context): void;
