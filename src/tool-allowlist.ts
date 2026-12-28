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
export type ToolSourceKind = 'core' | 'plugin' | 'mcp' | 'extension' | 'unknown'

/** One resolved tool origin, ready to render next to a tool name. */
export interface ToolSource {
  readonly kind: ToolSourceKind
  /** Short human label, e.g. `插件 · dsh-ops` or `MCP · wincu`. */
  readonly label: string
  /** Repository for the providing package, when known. */
  readonly repo?: string
  /** Package / server / owner name, when known. */
  readonly owner?: string
}

/** One catalogued origin: the single source of truth for labels and repos. */
export interface SourceCatalogEntry {
  readonly id: string
  readonly kind: Exclude<ToolSourceKind, 'unknown'>
  readonly label: string
  readonly repo: string
}

/**
 * Every origin this allowlist ships defaults for.
 *
 * The release notes render this same table, so a new default entry cannot be
 * added without naming the package and its repository.
 */
export const SOURCE_CATALOG: readonly SourceCatalogEntry[] = [
  {
    id: 'core',
    kind: 'core',
    label: 'DSH 核心',
    repo: 'https://github.com/deepseek-ai/deepseek-harness',
  },
  {
    id: 'dsh-ops',
    kind: 'plugin',
    label: '插件 · dsh-ops',
    repo: 'https://github.com/T-Auto/dsh-ops',
  },
  {
    id: 'dsh-browser-cdp',
    kind: 'plugin',
    label: '插件 · dsh-browser-cdp',
    repo: 'https://github.com/drscrewdriver/dsh-browser-cdp',
  },
  {
    id: 'dsh-ai4scholar',
    kind: 'plugin',
    label: '插件 · dsh-ai4scholar',
    repo: 'https://github.com/literaf/dsh-ai4scholar',
  },
  {
    id: 'dsh-free-search',
    kind: 'plugin',
    label: '插件 · dsh-free-search',
    repo: 'https://github.com/DDDMUC/dsh-free-search',
  },
  {
    id: 'dsh-archive-manager',
    kind: 'plugin',
    label: '插件 · @michengai/dsh-archive-manager',
    repo: 'https://github.com/MichengAI/dsh-archive-manager',
  },
  {
    id: 'dsh-agent-bridge',
    kind: 'plugin',
    label: '插件 · @agents-anywhere/dsh-agent-bridge',
    repo: 'https://github.com/anywhere-labs/dsh-agent-bridge',
  },
  {
    id: 'dsh-mcp-connector',
    kind: 'plugin',
    label: '插件 · dsh-mcp-connector',
    repo: 'https://github.com/duhu2000/dsh-mcp-connector',
  },
  {
    id: 'dsh-purge-community',
    kind: 'plugin',
    label: '插件 · dsh-purge-community',
    repo: 'https://github.com/kingcharleslzy-ai/dsh-purge',
  },
  {
    id: 'dsh-auto-memory',
    kind: 'plugin',
    label: '插件 · dsh-auto-memory',
    repo: 'https://github.com/AskTheWay/dsh-auto-memory',
  },
  {
    id: 'dsh-model-switch',
    kind: 'plugin',
    label: '插件 · dsh-model-switch',
    repo: 'https://github.com/vandoor7-droid/dsh-model-switch',
  },
  {
    id: 'dsh-prime-memory',
    kind: 'plugin',
    label: '插件 · dsh-prime-memory',
    repo: 'https://github.com/drscrewdriver/dsh-prime-memory',
  },
  {
    id: 'dsh-vision-router',
    kind: 'plugin',
    label: '插件 · dsh-vision-router',
    repo: 'https://github.com/ysr666/dsh-vision-router',
  },
  {
    id: 'dsh-univer-office',
    kind: 'plugin',
    label: '插件 · dsh-univer-office',
    repo: 'https://github.com/dream-num/dsh-univer-office',
  },
  {
    id: 'dsh-embedded-browser',
    kind: 'plugin',
    label: '插件 · dsh-embedded-browser',
    repo: 'https://github.com/imroc/dsh-embedded-browser',
  },
  {
    id: 'dsh-bilibili-summary',
    kind: 'plugin',
    label: '插件 · dsh-bilibili-summary',
    repo: 'https://github.com/Adamaik/dsh-zcode-plugins',
  },
  {
    id: 'dsh-media-lens',
    kind: 'plugin',
    label: '插件 · dsh-media-lens',
    repo: 'https://github.com/drscrewdriver/dsh-media-lens',
  },
  {
    id: 'dsh-m',
    kind: 'plugin',
    label: '插件 · dsh-m',
    repo: 'https://github.com/iasiv5/dsh-m',
  },
  {
    id: 'dsh-mobile-plugin',
    kind: 'plugin',
    label: '插件 · dsh-mobile-plugin',
    repo: 'https://github.com/WNLUO/dsh-mobile-plugin',
  },
  {
    id: 'dsh-video-storyboard',
    kind: 'plugin',
    label: '插件 · dsh-video-storyboard',
    repo: 'https://github.com/SAOS-3624/dsh-video-storyboard',
  },
  {
    id: 'dsh-video-studio',
    kind: 'plugin',
    label: '插件 · dsh-video-studio',
    repo: 'https://github.com/vandoor7-droid/dsh-video-studio',
  },
  {
    id: 'dsh-meme-radar',
    kind: 'plugin',
    label: '插件 · dsh-meme-radar',
    repo: 'https://github.com/vandoor7-droid/dsh-meme-radar',
  },
  {
    id: 'dsh-windows-mcp',
    kind: 'plugin',
    label: '插件 · dsh-windows-mcp',
    repo: 'https://github.com/helloHub1212/dsh-windows-mcp',
  },
  {
    id: 'mcp:wincu',
    kind: 'mcp',
    label: 'MCP · wincu（dsh-computer-use-win）',
    repo: 'https://github.com/Yu-tao-Li/dsh-computer-use-win',
  },
  {
    id: 'mcp:tencent-docs',
    kind: 'mcp',
    label: 'MCP · tencent-docs（官方连接器 @deepseek-ai/dsh-tencent-docs）',
    repo: 'https://github.com/deepseek-ai/deepseek-harness',
  },
  {
    id: 'mcp:mineru-mcp',
    kind: 'mcp',
    label: 'MCP · mineru-mcp（@vandoor2/mineru-mcp）',
    repo: 'https://gitee.com/vandoor2/mineru-mcp',
  },
  {
    id: 'qqbot-extension',
    kind: 'extension',
    label: 'QQ 机器人扩展（框架 @zaofan/dsh-qqbot）',
    repo: 'https://github.com/zaofan-make/dsh-qqbot',
  },
]

/** Catalog lookup by id. */
export const SOURCE_BY_ID: ReadonlyMap<string, SourceCatalogEntry> = new Map(
  SOURCE_CATALOG.map(entry => [entry.id, entry]),
)

/**
 * Tool names the released Host owns, calibrated against dsh 0.2.1-rc.2.
 *
 * A name outside the catalog would otherwise be reported as core, which is the
 * one guess a reader could act on wrongly; it resolves to `unknown` instead.
 */
const CORE_TOOLS: ReadonlySet<string> = new Set([
  'ask_user_question', 'conversation_search', 'cordis_inspect', 'create_goal', 'create_skill', 'create_worktree', 'document_render', 'edit',
  'exit_plan_mode', 'get_goal', 'glob', 'grep', 'interrupt_agent', 'job_kill',
  'job_list', 'job_output', 'list_agents', 'list_host', 'list_mcp_resource_templates', 'list_subagent_models',
  'list_mcp_resources', 'load_workspace_dependencies', 'present', 'pwsh', 'ralph',
  'read', 'read_image', 'read_mcp_resource', 'run_code', 'schedule_create', 'schedule_delete', 'schedule_edit',
  'schedule_list', 'schedule_update', 'schedule_view', 'send_message', 'session_event_read',
  'session_event_search', 'session_event_trace', 'session_search', 'session_trace',
  'sidebar_open', 'skill', 'spawn_teammate', 'subagent', 'subagent_fork',
  'team_task_create', 'team_task_get', 'team_task_list', 'team_task_update',
  'terminal_close', 'terminal_list', 'terminal_open', 'terminal_read',
  'terminal_send', 'terminal_signal', 'timeline_pull', 'timeline_read', 'timeline_reply',
  'timeline_tasks', 'timeline_tree', 'todo_write', 'update_goal',
  'user_terminal_list', 'user_terminal_read', 'wait_agent',
  'web_fetch', 'web_search', 'web_search_pro', 'workflow', 'working_directory',
  'write',
])

/** MCP server name → catalog id, for the servers this allowlist knows. */
const MCP_SERVERS: ReadonlyMap<string, string> = new Map([['wincu', 'mcp:wincu'], ['mineru-mcp', 'mcp:mineru-mcp'], ['tencent-docs', 'mcp:tencent-docs']])

/** Plugin identity by tool-name prefix (checked before the core catalog). */
const PLUGIN_PREFIXES: readonly (readonly [string, string])[] = [
  ['bcdp_', 'dsh-browser-cdp'],
  ['mcp_connector_', 'dsh-mcp-connector'],
  ['ai4s_', 'dsh-ai4scholar'],
  ['redteam_', 'dsh-purge-community'],
  ['purge_', 'dsh-purge-community'],
  ['browser_window_', 'dsh-browser-cdp'],
  ['browser_embedded_', 'dsh-embedded-browser'],
  ['ops_', 'dsh-ops'],
  ['vision_', 'dsh-vision-router'],
  ['univer_', 'dsh-univer-office'],
  ['bilibili_', 'dsh-bilibili-summary'],
  ['media_read_', 'dsh-media-lens'],
  ['video_', 'dsh-video-storyboard'],
  ['studio_', 'dsh-video-studio'],
  ['meme_', 'dsh-meme-radar'],
  ['dshm_', 'dsh-m'],
]

/**
 * Single plugin tools that carry no usable prefix.
 *
 * `memory_` is shared by two installed plugins with disjoint names, so it cannot
 * be a prefix rule: the calibration below names each tool explicitly.
 */
const PLUGIN_TOOLS: ReadonlyMap<string, string> = new Map([

  // 2026-12-29 read-only calibration: local text search, archive queries,
  // connector inventory and scholar full-text/citation reads (verified in
  // each package's tool registration source, repo from its package.json).
  ['file_search', 'dsh-free-search'],
  ['scholar_citations', 'dsh-free-search'],
  ['scholar_fulltext', 'dsh-free-search'],
  ['archive_list', 'dsh-archive-manager'],
  ['archive_history', 'dsh-archive-manager'],
  ['list_connector_agents', 'dsh-agent-bridge'],
  ['list_connector_sessions', 'dsh-agent-bridge'],
  // dsh-prime-memory (0.26.16): L1/L2/L3 memory, graph and room tools.
  ['memory_add', 'dsh-prime-memory'],
  ['memory_conflicts', 'dsh-prime-memory'],
  ['memory_conflicts_rejected', 'dsh-prime-memory'],
  ['memory_delete', 'dsh-prime-memory'],
  ['memory_expand_graph_node', 'dsh-prime-memory'],
  ['memory_import', 'dsh-prime-memory'],
  ['memory_migrate_relation', 'dsh-prime-memory'],
  ['memory_read_scene', 'dsh-prime-memory'],
  ['memory_receipts', 'dsh-prime-memory'],
  ['memory_reproject', 'dsh-prime-memory'],
  ['memory_resolve_conflict', 'dsh-prime-memory'],
  ['memory_room_admin', 'dsh-prime-memory'],
  ['memory_room_review', 'dsh-prime-memory'],
  ['memory_ruminate', 'dsh-prime-memory'],
  ['memory_ruminate_cancel', 'dsh-prime-memory'],
  ['memory_ruminate_status', 'dsh-prime-memory'],
  ['memory_search', 'dsh-prime-memory'],
  ['memory_search_graph', 'dsh-prime-memory'],
  ['memory_skill_archive', 'dsh-prime-memory'],
  ['memory_skill_list', 'dsh-prime-memory'],
  ['memory_skill_pin', 'dsh-prime-memory'],
  ['memory_skill_read', 'dsh-prime-memory'],
  ['memory_slot_close', 'dsh-prime-memory'],
  ['memory_slot_list', 'dsh-prime-memory'],
  ['memory_slot_write', 'dsh-prime-memory'],
  ['memory_update', 'dsh-prime-memory'],
  // dsh-auto-memory (1.0.0): the older flat memory list/read/write tools.
  ['memory_context', 'dsh-auto-memory'],
  ['memory_delete_all', 'dsh-auto-memory'],
  ['memory_list', 'dsh-auto-memory'],
  ['memory_prune', 'dsh-auto-memory'],
  ['memory_read', 'dsh-auto-memory'],
  ['memory_write', 'dsh-auto-memory'],
  // dsh-ai4scholar (0.8.0): retrieval and local-library reads. Paid search/get calls
  // were released 2026-12-07; auto_cite and sci_draw were released by explicit user
  // decision on 2026-12-16 (they consume credits / generate output). Names are too
  // generic for a prefix rule.
  ['search_arxiv', 'dsh-ai4scholar'],
  ['search_semantic', 'dsh-ai4scholar'],
  ['search_semantic_bulk', 'dsh-ai4scholar'],
  ['search_semantic_snippets', 'dsh-ai4scholar'],
  ['search_semantic_paper_match', 'dsh-ai4scholar'],
  ['search_semantic_authors', 'dsh-ai4scholar'],
  ['search_pubmed', 'dsh-ai4scholar'],
  ['search_chinese', 'dsh-ai4scholar'],
  ['search_google_scholar_profiles', 'dsh-ai4scholar'],
  ['search_google_scholar', 'dsh-ai4scholar'],
  ['search_papers', 'dsh-ai4scholar'],
  ['get_pubmed_paper_batch', 'dsh-ai4scholar'],
  ['get_pubmed_citations', 'dsh-ai4scholar'],
  ['get_pubmed_related', 'dsh-ai4scholar'],
  ['get_semantic_author_batch', 'dsh-ai4scholar'],
  ['get_semantic_paper_batch', 'dsh-ai4scholar'],
  ['search_google_patents', 'dsh-ai4scholar'],
  ['get_ai4scholar_credits', 'dsh-ai4scholar'],
  ['get_google_scholar_author', 'dsh-ai4scholar'],
  ['get_google_scholar_citation', 'dsh-ai4scholar'],
  ['get_pubmed_paper_detail', 'dsh-ai4scholar'],
  ['get_semantic_paper_detail', 'dsh-ai4scholar'],
  ['get_semantic_paper_authors', 'dsh-ai4scholar'],
  ['get_semantic_author_detail', 'dsh-ai4scholar'],
  ['get_semantic_author_papers', 'dsh-ai4scholar'],
  ['get_semantic_recommendations', 'dsh-ai4scholar'],
  ['get_semantic_recommendations_for_paper', 'dsh-ai4scholar'],
  ['download_arxiv', 'dsh-ai4scholar'],
  ['download_by_doi', 'dsh-ai4scholar'],
  ['download_semantic', 'dsh-ai4scholar'],
  ['read_arxiv_paper', 'dsh-ai4scholar'],
  ['read_by_doi', 'dsh-ai4scholar'],
  ['read_semantic_paper', 'dsh-ai4scholar'],
  ['auto_cite', 'dsh-ai4scholar'],
  ['sci_draw', 'dsh-ai4scholar'],
  ['get_semantic_citations', 'dsh-ai4scholar'],
  ['get_semantic_references', 'dsh-ai4scholar'],
  ['search_biorxiv', 'dsh-ai4scholar'],
  ['search_medrxiv', 'dsh-ai4scholar'],
  ['download_biorxiv', 'dsh-ai4scholar'],
  ['download_medrxiv', 'dsh-ai4scholar'],
  ['read_biorxiv_paper', 'dsh-ai4scholar'],
  ['read_medrxiv_paper', 'dsh-ai4scholar'],
  // dsh-free-search (0.9.99): retrieval, cache lookup and weather; all free reads.
  ['advanced_search', 'dsh-free-search'],
  ['multi_search', 'dsh-free-search'],
  ['platform_search', 'dsh-free-search'],
  ['domain_search', 'dsh-free-search'],
  ['video_search', 'dsh-free-search'],
  ['cache_search', 'dsh-free-search'],
  ['free_search_test', 'dsh-free-search'],
  ['research', 'dsh-free-search'],
  ['weather', 'dsh-free-search'],
  // dsh-meme-radar: the hotlist scan is the one tool without the meme_ prefix.
  ['hotlist_scan', 'dsh-meme-radar'],
  // dsh-windows-mcp: the doctor probe is the plugin's only model tool.
  ['windows_mcp_doctor', 'dsh-windows-mcp'],
  // dsh-mobile-plugin: feedback submission was released by explicit user decision 2026-12-16.
  ['dsh_feedback', 'dsh-mobile-plugin'],
])

/** `<base>__<owner>` — the extension-tool naming the QQ bot framework uses. */
const EXTENSION_TOOL = /^([A-Za-z0-9_-]+)__(.+)$/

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
export const DEFAULT_READ_ONLY_TOOLS: readonly string[] = [
  // DSH core — filesystem and session reads.
  'read', 'grep', 'glob', 'read_image',
  // DSH core — skill loading (reads the skill's instructions, writes nothing).
  'skill',
  // DSH core — network reads.
  'web_search', 'web_search_pro', 'web_fetch',
  // DSH core — bundled dependency paths and versions (pure read).
  'load_workspace_dependencies',
  // DSH core — asking the human and presenting a deliverable card (no file effect).
  'ask_user_question', 'present',
  // DSH core — sidebar navigation (opens a file, folder or URL for the human).
  'sidebar_open',
  // DSH core — the plan gate: the human approves it, so a second reviewer adds nothing.
  'exit_plan_mode',
  // DSH core — background job / terminal output.
  'job_list', 'job_output', 'terminal_list', 'terminal_read',
  // Local text search and archive inspection (2026-12-29 read-only calibration).
  'file_search', 'archive_list', 'archive_history',
  // Local connector inventory (read-only; session create/send excluded).
  'list_connector_agents', 'list_connector_sessions',
  // Scholar citation and open-access full-text reads (no external write).
  'scholar_citations', 'scholar_fulltext',
  // DSH core — team and goal inspection.
  'list_agents', 'team_task_list', 'team_task_get', 'get_goal', 'schedule_list',
  // DSH core — coordination that only dispatches or waits; the callee keeps its own
  // preset, so its tool calls stay reviewed.
  'wait_agent', 'send_message', 'team_task_create',
  // DSH core — MCP resource inspection.
  'list_mcp_resources', 'list_mcp_resource_templates', 'read_mcp_resource',
  // DSH core — session-log forensics.
  'session_search', 'session_event_search', 'session_event_read',
  'session_event_trace', 'session_trace',
  // DSH core — released by explicit user decision (2026-10-24). These change
  // session state or open an execution surface, but everything they enable is
  // still reviewed: goal rounds and scheduled prompts keep the same auto preset,
  // and a terminal's commands go through the still-reviewed `terminal_send`.
  'create_goal', 'schedule_create', 'terminal_open',
  // dsh-ops.
  'ops_read_files', 'ops_discover_tools',
  // dsh-browser-cdp (inspection only; navigate/script/space/open/close stay reviewed).
  'bcdp_status', 'bcdp_help', 'bcdp_doctor', 'bcdp_snapshot', 'browser_window_status',
  // dsh-auto-memory (the write/delete/prune tools stay reviewed).
  'memory_list', 'memory_read',
  // dsh-prime-memory — reads and inspections only (add/update/delete/import,
  // graph mutations, room writes and ruminate stay reviewed).
  'memory_search', 'memory_search_graph', 'memory_expand_graph_node',
  'memory_read_scene', 'memory_skill_list', 'memory_skill_read',
  'memory_slot_list', 'memory_receipts', 'memory_conflicts',
  'memory_conflicts_rejected', 'memory_ruminate_status',
  // dsh-ops — file reads and diffs (bash/edit/move/remove/replace/batch stay reviewed).
  'ops_glob', 'ops_grep', 'ops_inspect_local_file', 'ops_read_docx',
  'ops_diff', 'ops_result',
  // dsh-browser-cdp — page inspection that does not touch the page.
  'bcdp_captcha', 'bcdp_page_info', 'bcdp_read_element', 'bcdp_screenshot',
  // dsh-embedded-browser — inspection only; open/click/type/press/scroll/close
  // stay reviewed.
  'browser_embedded_status', 'browser_embedded_snapshot',
  'browser_embedded_screenshot', 'browser_embedded_ask_human',
  // DSH core — conversation-history search, same class as `session_search`.
  'conversation_search',
  // DSH core — host and runtime inspection; neither invokes a business method.
  'list_host', 'cordis_inspect',
  // DSH core — document page rendering. The source file is only read and the
  // page images land in the session workspace, the same class as
  // `vision_materialize` (released by user decision 2026-12-14).
  'document_render',
  // MCP wincu = dsh-computer-use-win (inspection only; input/window tools stay reviewed).
  'mcp__wincu__windows_computer_use_accessibility_tree',
  'mcp__wincu__windows_computer_use_element_info',
  'mcp__wincu__windows_computer_use_find',
  'mcp__wincu__windows_computer_use_health',
  'mcp__wincu__windows_computer_use_list_windows',
  'mcp__wincu__windows_computer_use_ocr',
  'mcp__wincu__windows_computer_use_screenshot',
  'mcp__wincu__windows_computer_use_snapshot',
  'mcp__wincu__windows_computer_use_tools',
  'mcp__wincu__windows_computer_use_wait',
  'mcp__wincu__windows_computer_use_wait_for',
  // DSH core — read one scheduled task by id.
  'schedule_view',
  // dsh-vision-router — local pixel and presentation tools (no vision-model
  // call; artifacts land in the session workspace, same class as bcdp_screenshot).
  'vision_colors', 'vision_crop', 'vision_trace', 'vision_extract_foreground',
  'vision_materialize', 'vision_pixel_diff', 'vision_html_screenshot',
  'vision_present',
  // dsh-univer-office — read-only inspection of Univer documents.
  'univer_status', 'univer_inspect', 'univer_lint', 'univer_api',
  // MCP mineru-mcp — parse-task progress, logs, and bounded waiting.
  'mcp__mineru-mcp__get_task_progress', 'mcp__mineru-mcp__get_recent_logs',
  'mcp__mineru-mcp__wait_for_task',
  // DSH core — reading the terminals the human controls in the side panel;
  // listing them and reading their screens runs nothing.
  'user_terminal_list', 'user_terminal_read',
  // dsh-windows-mcp — the doctor probe inspects the bridge install and takes
  // a live UIA snapshot; it changes nothing.
  'windows_mcp_doctor',
  // dsh-meme-radar — library queries and hotlist fetches (meme_add stays
  // reviewed: it writes the meme library).
  'meme_query', 'hotlist_scan',
  // dsh-bilibili-summary — video metadata, series listings and subtitle
  // tracks (bilibili_login writes the stored sign-in and bilibili_transcribe
  // builds a venv, downloads a whisper model and the audio, so both stay
  // reviewed).
  'bilibili_video_info', 'bilibili_series', 'bilibili_subtitles',
  // dsh-video-storyboard — the free manual, container metadata and the
  // settings-page URL; none of them decodes a frame or spends image tokens.
  'video_help', 'video_probe', 'video_storyboard_settings',
  // dsh-video-studio — order status and the dashboard URL (present class).
  'studio_status', 'studio_open',
  // Released by explicit user decision (2026-11-20): these spend quota or
  // mutate plugin state, but everything they enable stays inside the same
  // session and auto preset (see the module doc above).
  'vision_describe', 'vision_bootstrap', 'vision_ground', 'vision_detect',
  'vision_ocr', 'vision_long_screenshot_ocr',
  'mcp__mineru-mcp__document_parse',
  'todo_write', 'update_goal', 'list_subagent_models',
  'memory_write', 'memory_resolve_conflict', 'memory_room_admin',
  'memory_room_review', 'memory_ruminate', 'memory_skill_archive',
  'memory_skill_pin', 'memory_slot_close', 'memory_slot_write',
  // Legacy prime-memory tool names that predate the consolidated memory_write;
  // matched by name, inert on deployments that no longer expose them.
  'memory_add', 'memory_update', 'memory_delete', 'memory_import',
  'memory_migrate_relation', 'memory_reproject', 'memory_ruminate_cancel',
  // Released by explicit user decision (2026-11-22): the media-lens reads
  // send a local file to the configured omni/vision model, and the storyboard
  // search/decode tools spend image tokens and ASR on the configured backends
  // — the same class as the vision calls released on 2026-11-20. Releasing
  // them only skips the reviewer; it grants no permission the preset did not
  // already grant.
  'media_read_image', 'media_read_audio', 'media_read_pdf', 'media_read_video',
  'video_locate', 'video_storyboard', 'video_subtitles', 'video_zoom',
  // dsh-mcp-connector (2026-12-05, explicit user decision) — inspection plus the
  // catalog refresh; every connect/configure/import/install/rename/scope/publish/
  // snapshot write stays reviewed.
  'mcp_connector_catalog', 'mcp_connector_status', 'mcp_connector_tools_list',
  'mcp_connector_tool_search', 'mcp_connector_tool_detail', 'mcp_connector_health_check',
  'mcp_connector_export_config', 'mcp_connector_get_editable_config',
  'mcp_connector_migration_preview', 'mcp_connector_discover', 'mcp_connector_refresh_catalog',
  // dsh-browser-cdp (2026-12-05) — the JEV status probe; bcdp_check stays reviewed
  // because it ticks the checkbox.
  'bcdp_jev_status',
  // dsh-purge-community (2026-12-05) — the read surface. The credential list and the
  // PoC body are sensitive reads released by explicit decision; redteam_session_check
  // stays reviewed (real probes plus a database writeback), as do rules/skills.
  'purge_status',
  'redteam_access_list', 'redteam_asset_get', 'redteam_asset_graph', 'redteam_asset_query',
  'redteam_asset_stats', 'redteam_asset_timeline', 'redteam_attack_file_list',
  'redteam_credential_list', 'redteam_domain_index', 'redteam_evidence_list',
  'redteam_poc_get', 'redteam_poc_list', 'redteam_poc_search', 'redteam_report_targets',
  'redteam_roles', 'redteam_score_list', 'redteam_session_info', 'redteam_sessions',
  'redteam_shot_list', 'redteam_tunnel_list', 'redteam_unknown_list',
  'redteam_unverified_count', 'redteam_vuln_query', 'redteam_web_list', 'redteam_webshell_list',
  // dsh-ai4scholar (0.8.0, explicit user decision 2026-12-07) — retrieval, metadata
  // lookups, downloads and the local Zotero reads. The paid search/get calls spend
  // AI4Scholar credits and were released deliberately (same class as the vision
  // calls released on 2026-11-20). auto_cite and sci_draw were added by explicit user
  // decision 2026-12-16 together with the plugin/MCP reads below.
  'ai4s_zotero_browse', 'ai4s_zotero_search', 'ai4s_zotero_get_items', 'ai4s_zotero_read',
  'search_arxiv', 'search_semantic', 'search_semantic_bulk', 'search_semantic_snippets',
  'search_semantic_paper_match', 'search_semantic_authors', 'search_pubmed', 'search_chinese',
  'search_google_scholar', 'search_google_scholar_profiles', 'search_google_patents', 'search_papers',
  'get_ai4scholar_credits', 'get_google_scholar_author', 'get_google_scholar_citation',
  'get_pubmed_paper_detail', 'get_pubmed_paper_batch', 'get_pubmed_citations', 'get_pubmed_related',
  'get_semantic_paper_detail', 'get_semantic_paper_batch', 'get_semantic_paper_authors',
  'get_semantic_author_detail', 'get_semantic_author_batch', 'get_semantic_author_papers',
  'get_semantic_recommendations', 'get_semantic_recommendations_for_paper',
  'download_arxiv', 'download_by_doi', 'download_semantic',
  'read_arxiv_paper', 'read_by_doi', 'read_semantic_paper',
  'get_semantic_citations', 'get_semantic_references', 'search_biorxiv', 'search_medrxiv',
  'read_biorxiv_paper', 'read_medrxiv_paper', 'download_biorxiv', 'download_medrxiv',
  'auto_cite', 'sci_draw',
  // Explicit user decision 2026-12-16: connector/plugin discovery reads and the
  // on-demand video index/danmaku reads, plus the external feedback submission
  // (dsh_feedback) that the user chose to release explicitly.
  'dshm_search', 'dshm_list', 'dsh_feedback',
  // Explicit user decision 2026-12-16 (follow-up): the timeline task-tree writes.
  // They only update this session's timeline plan/tasks; shell and file writes
  // stay reviewed, and timeline_reply stays reviewed as well.
  'timeline_tree', 'timeline_tasks',
  'timeline_pull', 'timeline_read',
  'video_index', 'video_danmaku',
  'mcp__tencent-docs__load_tools',
  // dsh-free-search (0.9.99, explicit user decision 2026-12-07) — retrieval, cache
  // lookup and weather; every one is a free read.
  'advanced_search', 'multi_search', 'platform_search', 'domain_search', 'video_search',
  'cache_search', 'free_search_test', 'research', 'weather',
  // QQ bot extension — the suffix is the bot's own name, hence the pattern.
  'sessions_list__*', 'bing_search__*',
]

/** Why one allowlist entry was refused. */
export type AllowEntryProblem = 'empty' | 'bare-wildcard' | 'leading-wildcard'

/**
 * Validate one allowlist entry.
 *
 * `*` is a suffix wildcard: the entry must keep at least one literal leading
 * character, so a stray `*` can never turn the list into "allow everything".
 *
 * @param entry - the raw entry as typed in settings.
 * @returns `ok`, or the specific problem.
 */
export function validateAllowEntry(entry: string): 'ok' | AllowEntryProblem {
  const trimmed = entry.trim()
  if (trimmed === '') return 'empty'
  if (/^\*+$/.test(trimmed)) return 'bare-wildcard'
  if (trimmed.startsWith('*')) return 'leading-wildcard'
  return 'ok'
}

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
export function matchesAllowPattern(name: string, entry: string): boolean {
  if (name === '' || validateAllowEntry(entry) !== 'ok') return false
  const trimmed = entry.trim()
  const star = trimmed.indexOf('*')
  if (star === -1) return name === trimmed
  const prefix = trimmed.slice(0, star)
  const suffix = trimmed.slice(star + 1)
  if (!name.startsWith(prefix) || !name.endsWith(suffix)) return false
  return name.length >= prefix.length + suffix.length
}

/**
 * Whether a tool name is covered by an allowlist.
 * @param name - the tool name under review.
 * @param allowlist - configured entries, patterns included.
 * @returns true when at least one entry matches.
 */
export function isAllowedByList(name: string, allowlist: readonly string[]): boolean {
  return allowlist.some(entry => matchesAllowPattern(name, entry))
}

/**
 * Tools released per call rather than by name alone.
 *
 * `working_directory` is a read when it carries no `cd` and a session-state write
 * when it does. Naming it in the allowlist would also release the directory
 * change, and the reviewer never sees the cwd a later relative path resolves
 * against — so only the read form is released here. The tool was removed in
 * dsh 0.3.0, so this entry only ever fires on a <=0.2.2 host; it is kept
 * because this plugin still supports them.
 *
 * Fail-closed: a call whose arguments are absent or not a plain object is not
 * released. An unreadable shape must never widen what runs unreviewed.
 */
const CONDITIONAL_RELEASES: ReadonlyMap<string, (args: Record<string, unknown>) => boolean> = new Map([
  ['working_directory', args => args['cd'] === undefined || args['cd'] === ''],
])

/**
 * Whether a tool name carries an argument-dependent release at all.
 *
 * The settings card annotates such a tool even though no single call is
 * guaranteed to pass: the release is decided per call by its arguments.
 * @param name - the tool name.
 * @returns true when the table has an entry for it.
 */
export function hasConditionalRelease(name: string): boolean {
  return CONDITIONAL_RELEASES.has(name)
}

/**
 * Whether one call shape is released by the conditional table.
 * @param name - the tool name from `exec.name`.
 * @param args - the losslessly parsed arguments, when the Host exposes them.
 * @returns true only for a name in the table whose arguments satisfy its predicate.
 */
export function isConditionallyReleased(name: string, args?: unknown): boolean {
  const predicate = CONDITIONAL_RELEASES.get(name)
  if (predicate === undefined) return false
  if (args === null || typeof args !== 'object' || Array.isArray(args)) return false
  return predicate(args as Record<string, unknown>)
}

/**
 * Whether one call may skip the reviewer: the configured list, or a conditional
 * release this exact argument shape satisfies.
 * @param name - the tool name under review.
 * @param args - the parsed call arguments.
 * @param allowlist - configured entries, patterns included.
 * @returns true when the call is released.
 */
export function isReleasedForCall(name: string, args: unknown, allowlist: readonly string[]): boolean {
  return isAllowedByList(name, allowlist) || isConditionallyReleased(name, args)
}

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
export function resolveToolSource(name: string): ToolSource {
  // Accept a pattern entry as-is: the editor shows patterns next to their source,
  // and a trailing `*` is a wildcard, not part of the name.
  const trimmed = name.trim().replace(/\*+$/, '')
  const mcp = /^mcp__([A-Za-z0-9_-]+)__/.exec(trimmed)
  if (mcp !== null) {
    const server = mcp[1] as string
    const entry = SOURCE_BY_ID.get(MCP_SERVERS.get(server) ?? '')
    if (entry !== undefined) return { kind: 'mcp', label: entry.label, repo: entry.repo, owner: server }
    return { kind: 'mcp', label: `MCP · ${server}`, owner: server }
  }
  const extension = EXTENSION_TOOL.exec(trimmed)
  if (extension !== null && !trimmed.startsWith('mcp__')) {
    const entry = SOURCE_BY_ID.get('qqbot-extension')
    const base = extension[1] as string
    const owner = extension[2] as string
    return {
      kind: 'extension',
      label: `扩展 · ${base}__${owner}`,
      ...(entry === undefined ? {} : { repo: entry.repo }),
      owner,
    }
  }
  // A pattern such as `sessions_list__*`: the owner name is the wildcard.
  if (trimmed.endsWith('__')) {
    const entry = SOURCE_BY_ID.get('qqbot-extension')
    const base = trimmed.slice(0, -2)
    return {
      kind: 'extension',
      label: `扩展 · ${base}__*`,
      ...(entry === undefined ? {} : { repo: entry.repo }),
      owner: '*',
    }
  }
  for (const [prefix, id] of PLUGIN_PREFIXES) {
    if (!trimmed.startsWith(prefix)) continue
    const entry = SOURCE_BY_ID.get(id)
    if (entry !== undefined) return { kind: 'plugin', label: entry.label, repo: entry.repo, owner: id }
  }
  const plugin = PLUGIN_TOOLS.get(trimmed)
  if (plugin !== undefined) {
    const entry = SOURCE_BY_ID.get(plugin)
    if (entry !== undefined) return { kind: 'plugin', label: entry.label, repo: entry.repo, owner: plugin }
  }
  if (CORE_TOOLS.has(trimmed)) {
    const entry = SOURCE_BY_ID.get('core')
    return {
      kind: 'core',
      label: entry?.label ?? 'DSH 核心',
      ...(entry === undefined ? {} : { repo: entry.repo }),
      owner: 'core',
    }
  }
  return { kind: 'unknown', label: '未知来源' }
}

/**
 * The `<tool>__<owner>` base names this deployment's extension directory ships.
 *
 * Used by the settings editor to explain what a pattern covers; it is not a
 * security boundary — the allowlist itself is.
 */
export const EXTENSION_TOOL_BASES: readonly string[] = ['bing_search', 'sessions_list']
