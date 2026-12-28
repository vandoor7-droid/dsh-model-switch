/**
 * The Host's live tool catalog, annotated with where each tool comes from.
 *
 * The settings editor shows what this deployment currently exposes alongside
 * the shipped defaults. Modern hosts removed `tools.schemas()` and expose
 * `tools.getAll(scope?)` (model-facing entries of the selected root — a PTC
 * root lists only `run_code`) plus `tools.getRegistration(name, scope?)` (the
 * registration behind a name, including tools bound inside a PTC root). This
 * module uses only those public methods, distinguishes full / program-only /
 * unavailable reads, and NEVER mutates the user's saved allowlist.
 *
 * @module dsh-model-switch/tool-catalog
 */
import type { Context } from '@deepseek-ai/cordis';
import { type ToolSource } from './tool-allowlist.js';
/** One tool the running Host currently exposes. */
export interface ToolCatalogEntry {
    readonly name: string;
    /** First line of the tool description, for the settings list. */
    readonly description: string;
    readonly source: ToolSource;
}
/** How much of the tool registry the public query methods could observe. */
export type ToolCatalogViewKind = 'full' | 'program-only' | 'unavailable';
/** The wire shape of the `tools` RPC endpoint. */
export interface ToolCatalogSnapshot {
    readonly tools: readonly ToolCatalogEntry[];
    /** Names that matched the shipped defaults, for the "已放行" mark. */
    readonly recommended: readonly string[];
    readonly catalogView?: ToolCatalogViewKind;
}
/** Result of one catalog read plus its visibility classification. */
export interface ToolCatalogResult {
    readonly tools: ToolCatalogEntry[];
    readonly view: ToolCatalogViewKind;
}
/**
 * Read the Host's current tool set through public registry methods.
 *
 * Every call is defensive: a scope whose root is missing/unloaded throws, which
 * skips only that scope. When no query path succeeds at all the result is
 * classified `'unavailable'` (empty catalog for display) so the UI never treats
 * a failed query as an empty deployment. A PTC-only scope lists only `run_code`
 * through `getAll`; in that case `'program-only'` is reported and inner tools
 * are resolved via `getRegistration` for the known allowlist/recommended names.
 */
export declare function readToolCatalogResult(ctx: Context, extraNames?: readonly string[]): ToolCatalogResult;
/** Backwards-compatible list form of {@link readToolCatalogResult}. */
export declare function readToolCatalog(ctx: Context): ToolCatalogEntry[];
