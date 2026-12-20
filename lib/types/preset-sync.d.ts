import type { Context } from '@deepseek-ai/cordis';
import type { Entry, Loader } from '@deepseek-ai/cordis-plugin-loader';
/**
 * Agent presets that ship their own isolated `compaction` group.
 *
 * The Web surface mounts preset-nested rows below a `cordis:group`, and the
 * Loader's patch index cannot address rows inside a preset's `config.plugins`
 * list, so this plugin bridges those rows at runtime instead of shipping copies
 * of the shipped preset definitions: the official (or deployment-edited) preset
 * stays authoritative, and only the nested compaction engine is swapped.
 */
export declare const PRESET_ROW_IDS: readonly ["preset-standard", "preset-ptc", "preset-cordis"];
interface PresetRow {
    readonly id?: unknown;
    readonly name?: unknown;
    readonly group?: unknown;
    readonly disabled?: unknown;
    readonly config?: unknown;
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
export declare function bridgePresetPlugins(rows: readonly PresetRow[]): {
    rows: PresetRow[];
    changed: boolean;
};
/**
 * Bridge one preset definition's plugin list.
 * @param config - the preset row's stored config (`{ id, order, plugins }`).
 * @returns The bridged config and whether anything changed.
 */
export declare function bridgePresetConfig(config: unknown): {
    config: unknown;
    changed: boolean;
};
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
export declare function presetEntries(loader: Loader | undefined): Entry[];
/**
 * Locate one preset row in the loader tree.
 * @param loader - the host loader.
 * @param id - the preset id (`standard`, `ptc`, `cordis`, `chat`, `minimal`).
 * @returns The declaring entry, or undefined when this profile has no such preset.
 */
export declare function presetEntry(loader: Loader | undefined, id: string): Entry | undefined;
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
export declare function bridgePresetEntry(entry: Entry): boolean;
/** Read-only counters explaining whether the preset bridge reached live declarations. */
export declare const presetBridgeDiagnostics: {
    installed: boolean;
    patchEvents: number;
    initEvents: number;
    entriesScanned: number;
    embeddedChanged: number;
    startupEntries: number;
    bridgedIds: string[];
    failures: string[];
};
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
export declare function installPresetBridge(ctx: Context): void;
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
export declare function bridgeAgentPresets(ctx: Context): Promise<readonly string[]>;
export {};
