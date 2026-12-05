/**
 * The pure-read tool allowlist for the Auto reviewer.
 *
 * DSH's official Auto gate reviews **every** tool call with the model unless the
 * session is off the `auto` preset, so a `read` or `grep` costs a reviewer round
 * trip. This module owns the data behind skipping that review: which tool names
 * are safe to run unreviewed, how a name maps back to the plugin/MCP that
 * provides it, and the pattern syntax that keeps a re-named MCP/extension tool
 * covered without editing the list.
 *
 * Everything here is pure: no `ctx`, no filesystem, no settings. The caller
 * decides when the list applies (see `./auto-review.ts`), which keeps the rules
 * testable without a Host.
 *
 * @module dsh-model-switch/tool-allowlist
 */
/**
 * Where one tool comes from.
 *
 * - `core`: a released `@deepseek-ai/dsh-*` package (ships with the Host).
 * - `plugin`: a profile plugin that registers model tools.
 * - `mcp`: a tool bridged from an MCP server (`mcp__<server>__<tool>`).
 * - `extension`: a `<tool>__<name>` tool contributed through an extension
 *   directory — the suffix is the *owner's* name (a QQ bot persona), not a
 *   fixed string, which is why the defaults use a pattern.
 * - `unknown`: not in this module's calibrated catalog.
 */
export type ToolSourceKind = 'core' | 'plugin' | 'mcp' | 'extension' | 'unknown';
/** One resolved tool origin, ready to render next to a tool name. */
export interface ToolSource {
    readonly kind: ToolSourceKind;
    /** Short human label, e.g. `插件 · dsh-ops` or `MCP · wincu`. */
    readonly label: string;
    /** Repository for the providing package, when known. */
    readonly repo?: string;
    /** Package / server / owner name, when known. */
    readonly owner?: string;
}
/** One catalogued origin: the single source of truth for labels and repos. */
export interface SourceCatalogEntry {
    readonly id: string;
    readonly kind: Exclude<ToolSourceKind, 'unknown'>;
    readonly label: string;
    readonly repo: string;
}
/**
 * Every origin this allowlist ships defaults for.
 *
 * The release notes render this same table, so a new default entry cannot be
 * added without naming the package and its repository.
 */
export declare const SOURCE_CATALOG: readonly SourceCatalogEntry[];
/** Catalog lookup by id. */
export declare const SOURCE_BY_ID: ReadonlyMap<string, SourceCatalogEntry>;
/**
 * Default allowlist: every pure-read tool this deployment exposes plus the
 * no-side-effect and autonomy entries the user explicitly released, calibrated
 * on a live desktop profile (105 tools) at dsh 0.2.1-rc.2.
 *
 * Grouped by origin so a reader can trace each entry through {@link SOURCE_CATALOG}.
 * Entries ending in `*` are patterns: the QQ bot extension suffixes its tools with
 * the bot's own name, so `sessions_list__*` keeps working when the persona is
 * renamed.
 *
 * Everything here follows one rule: releasing it must not let a side effect escape
 * the reviewer. Calls that merely dispatch, ask, present, wait or navigate qualify
 * because the work they trigger still runs under the same auto preset. Delegation
 * tools (`subagent`, `subagent_fork`, `spawn_teammate`) deliberately stay out: a
 * child session seeds its preset from `permissionPresets.current(parent.session)`,
 * and this bypass answers `'custom'` for an allowlisted call in flight — releasing
 * them would hand the child no `auto` preset at all, i.e. no review.
 * Beyond that rule sit the entries the user explicitly released (2026-10-24:
 * goal/schedule/terminal creation; 2026-11-20: the vision model calls, the
 * mineru document_parse task, todo/goal updates, and the prime-memory write
 * tools; 2026-11-22: the media-lens file reads and the video storyboard
 * search/decode tools). These do have side effects — vision calls spend the configured
 * backend's quota and send image content to it, document_parse spawns a parse
 * task, the memory tools mutate the memory store — but everything they enable
 * stays inside the same session and auto preset. Releasing them only skips the
 * reviewer; it grants no permission the preset did not already grant. The
 * delegation spawns stay excluded regardless: a child session seeds its preset
 * from the parent's in-flight bypass answer, so releasing them would strip the
 * child of the auto preset entirely (see DELEGATION_SPAWNS in the tests).
 * schedule_edit was reviewed on 2026-11-20 and deliberately kept OUT: it can
 * modify or delete tasks other sessions created. bilibili_login (writes the
 * stored sign-in session), bilibili_transcribe (its first run builds a private
 * virtualenv, downloads a whisper model and the audio) and meme_add (writes
 * the meme library) were reviewed on 2026-11-22 and stay OUT for the same
 * reason.
 * 2026-12-05 (explicit user decision): released the read-only inventory of the
 * three plugins installed since the last calibration — dsh-mcp-connector's
 * inspection tools plus its catalog refresh, dsh-browser-cdp's JEV status probe,
 * and the whole dsh-purge-community read surface (asset/vuln/PoC/evidence/session
 * listings, score and report views, the credential list and the PoC body fetch).
 * The credential list and the PoC body are reads that surface sensitive content,
 * so they were released deliberately rather than by the pure-read rule. Still OUT:
 * bcdp_check (it ticks a checkbox), redteam_session_check (it opens real HTTP/TCP
 * probes and writes the online state back), and rules/skills (both rewrite files:
 * AGENTS.md/CLAUDE.md and the skill directory).
 */
export declare const DEFAULT_READ_ONLY_TOOLS: readonly string[];
/** Why one allowlist entry was refused. */
export type AllowEntryProblem = 'empty' | 'bare-wildcard' | 'leading-wildcard';
/**
 * Validate one allowlist entry.
 *
 * `*` is a suffix wildcard: the entry must keep at least one literal leading
 * character, so a stray `*` can never turn the list into "allow everything".
 *
 * @param entry - the raw entry as typed in settings.
 * @returns `ok`, or the specific problem.
 */
export declare function validateAllowEntry(entry: string): 'ok' | AllowEntryProblem;
/**
 * Whether a tool name matches one allowlist entry.
 *
 * Exact names match exactly; an entry may end in `*`, which matches any
 * remaining characters (including none). Invalid entries never match.
 *
 * @param name - the tool name from `exec.name`.
 * @param entry - one allowlist entry.
 * @returns true when the call may skip review.
 */
export declare function matchesAllowPattern(name: string, entry: string): boolean;
/**
 * Whether a tool name is covered by an allowlist.
 * @param name - the tool name under review.
 * @param allowlist - configured entries, patterns included.
 * @returns true when at least one entry matches.
 */
export declare function isAllowedByList(name: string, allowlist: readonly string[]): boolean;
/**
 * Whether a tool name carries an argument-dependent release at all.
 *
 * The settings card annotates such a tool even though no single call is
 * guaranteed to pass: the release is decided per call by its arguments.
 * @param name - the tool name.
 * @returns true when the table has an entry for it.
 */
export declare function hasConditionalRelease(name: string): boolean;
/**
 * Whether one call shape is released by the conditional table.
 * @param name - the tool name from `exec.name`.
 * @param args - the losslessly parsed arguments, when the Host exposes them.
 * @returns true only for a name in the table whose arguments satisfy its predicate.
 */
export declare function isConditionallyReleased(name: string, args?: unknown): boolean;
/**
 * Whether one call may skip the reviewer: the configured list, or a conditional
 * release this exact argument shape satisfies.
 * @param name - the tool name under review.
 * @param args - the parsed call arguments.
 * @param allowlist - configured entries, patterns included.
 * @returns true when the call is released.
 */
export declare function isReleasedForCall(name: string, args: unknown, allowlist: readonly string[]): boolean;
/**
 * Resolve the origin of one tool name for display.
 *
 * Resolution order: MCP bridge → `<tool>__<owner>` extension → plugin prefix →
 * plugin table → core catalog → unknown. Only the first two are structural; the
 * rest are calibrated names, so an unlisted tool is reported as unknown rather
 * than guessed into a package.
 *
 * @param name - the tool name.
 * @returns The origin, with its repository when known.
 */
export declare function resolveToolSource(name: string): ToolSource;
/**
 * The `<tool>__<owner>` base names this deployment's extension directory ships.
 *
 * Used by the settings editor to explain what a pattern covers; it is not a
 * security boundary — the allowlist itself is.
 */
export declare const EXTENSION_TOOL_BASES: readonly string[];
