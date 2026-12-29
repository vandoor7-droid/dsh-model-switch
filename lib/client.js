window.__ModuleLoader__.load({
	id: "dsh-model-switch",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react = require("react");
		let react_jsx_runtime = require("react/jsx-runtime");
		let _deepseek_ai_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");
		let react_dom = require("react-dom");
		/** Catalog lookup by id. */
		const SOURCE_BY_ID = new Map([
			{
				id: "core",
				kind: "core",
				label: "DSH 核心",
				repo: "https://github.com/deepseek-ai/deepseek-harness"
			},
			{
				id: "dsh-ops",
				kind: "plugin",
				label: "插件 · dsh-ops",
				repo: "https://github.com/T-Auto/dsh-ops"
			},
			{
				id: "dsh-browser-cdp",
				kind: "plugin",
				label: "插件 · dsh-browser-cdp",
				repo: "https://github.com/drscrewdriver/dsh-browser-cdp"
			},
			{
				id: "dsh-ai4scholar",
				kind: "plugin",
				label: "插件 · dsh-ai4scholar",
				repo: "https://github.com/literaf/dsh-ai4scholar"
			},
			{
				id: "dsh-free-search",
				kind: "plugin",
				label: "插件 · dsh-free-search",
				repo: "https://github.com/DDDMUC/dsh-free-search"
			},
			{
				id: "dsh-archive-manager",
				kind: "plugin",
				label: "插件 · @michengai/dsh-archive-manager",
				repo: "https://github.com/MichengAI/dsh-archive-manager"
			},
			{
				id: "dsh-agent-bridge",
				kind: "plugin",
				label: "插件 · @agents-anywhere/dsh-agent-bridge",
				repo: "https://github.com/anywhere-labs/dsh-agent-bridge"
			},
			{
				id: "dsh-mcp-connector",
				kind: "plugin",
				label: "插件 · dsh-mcp-connector",
				repo: "https://github.com/duhu2000/dsh-mcp-connector"
			},
			{
				id: "dsh-purge-community",
				kind: "plugin",
				label: "插件 · dsh-purge-community",
				repo: "https://github.com/kingcharleslzy-ai/dsh-purge"
			},
			{
				id: "dsh-auto-memory",
				kind: "plugin",
				label: "插件 · dsh-auto-memory",
				repo: "https://github.com/AskTheWay/dsh-auto-memory"
			},
			{
				id: "dsh-model-switch",
				kind: "plugin",
				label: "插件 · dsh-model-switch",
				repo: "https://github.com/vandoor7-droid/dsh-model-switch"
			},
			{
				id: "dsh-prime-memory",
				kind: "plugin",
				label: "插件 · dsh-prime-memory",
				repo: "https://github.com/drscrewdriver/dsh-prime-memory"
			},
			{
				id: "dsh-vision-router",
				kind: "plugin",
				label: "插件 · dsh-vision-router",
				repo: "https://github.com/ysr666/dsh-vision-router"
			},
			{
				id: "dsh-univer-office",
				kind: "plugin",
				label: "插件 · dsh-univer-office",
				repo: "https://github.com/dream-num/dsh-univer-office"
			},
			{
				id: "dsh-embedded-browser",
				kind: "plugin",
				label: "插件 · dsh-embedded-browser",
				repo: "https://github.com/imroc/dsh-embedded-browser"
			},
			{
				id: "dsh-bilibili-summary",
				kind: "plugin",
				label: "插件 · dsh-bilibili-summary",
				repo: "https://github.com/Adamaik/dsh-zcode-plugins"
			},
			{
				id: "dsh-media-lens",
				kind: "plugin",
				label: "插件 · dsh-media-lens",
				repo: "https://github.com/drscrewdriver/dsh-media-lens"
			},
			{
				id: "dsh-m",
				kind: "plugin",
				label: "插件 · dsh-m",
				repo: "https://github.com/iasiv5/dsh-m"
			},
			{
				id: "dsh-mobile-plugin",
				kind: "plugin",
				label: "插件 · dsh-mobile-plugin",
				repo: "https://github.com/WNLUO/dsh-mobile-plugin"
			},
			{
				id: "dsh-video-storyboard",
				kind: "plugin",
				label: "插件 · dsh-video-storyboard",
				repo: "https://github.com/SAOS-3624/dsh-video-storyboard"
			},
			{
				id: "dsh-video-studio",
				kind: "plugin",
				label: "插件 · dsh-video-studio",
				repo: "https://github.com/vandoor7-droid/dsh-video-studio"
			},
			{
				id: "dsh-meme-radar",
				kind: "plugin",
				label: "插件 · dsh-meme-radar",
				repo: "https://github.com/vandoor7-droid/dsh-meme-radar"
			},
			{
				id: "dsh-windows-mcp",
				kind: "plugin",
				label: "插件 · dsh-windows-mcp",
				repo: "https://github.com/helloHub1212/dsh-windows-mcp"
			},
			{
				id: "mcp:wincu",
				kind: "mcp",
				label: "MCP · wincu（dsh-computer-use-win）",
				repo: "https://github.com/Yu-tao-Li/dsh-computer-use-win"
			},
			{
				id: "mcp:tencent-docs",
				kind: "mcp",
				label: "MCP · tencent-docs（官方连接器 @deepseek-ai/dsh-tencent-docs）",
				repo: "https://github.com/deepseek-ai/deepseek-harness"
			},
			{
				id: "mcp:mineru-mcp",
				kind: "mcp",
				label: "MCP · mineru-mcp（@vandoor2/mineru-mcp）",
				repo: "https://gitee.com/vandoor2/mineru-mcp"
			},
			{
				id: "qqbot-extension",
				kind: "extension",
				label: "QQ 机器人扩展（框架 @zaofan/dsh-qqbot）",
				repo: "https://github.com/zaofan-make/dsh-qqbot"
			}
		].map((entry) => [entry.id, entry]));
		/**
		* Tool names the released Host owns, calibrated against dsh 0.2.1-rc.2.
		*
		* A name outside the catalog would otherwise be reported as core, which is the
		* one guess a reader could act on wrongly; it resolves to `unknown` instead.
		*/
		const CORE_TOOLS = /* @__PURE__ */ new Set([
			"ask_user_question",
			"conversation_search",
			"cordis_inspect",
			"create_goal",
			"create_skill",
			"create_worktree",
			"document_render",
			"edit",
			"exit_plan_mode",
			"get_goal",
			"glob",
			"grep",
			"interrupt_agent",
			"job_kill",
			"job_list",
			"job_output",
			"list_agents",
			"list_host",
			"list_mcp_resource_templates",
			"list_subagent_models",
			"list_mcp_resources",
			"load_workspace_dependencies",
			"present",
			"pwsh",
			"ralph",
			"read",
			"read_image",
			"read_mcp_resource",
			"run_code",
			"schedule_create",
			"schedule_delete",
			"schedule_edit",
			"schedule_list",
			"schedule_update",
			"schedule_view",
			"send_message",
			"session_event_read",
			"session_event_search",
			"session_event_trace",
			"session_search",
			"session_trace",
			"sidebar_open",
			"skill",
			"spawn_teammate",
			"subagent",
			"subagent_fork",
			"team_task_create",
			"team_task_get",
			"team_task_list",
			"team_task_update",
			"terminal_close",
			"terminal_list",
			"terminal_open",
			"terminal_read",
			"terminal_send",
			"terminal_signal",
			"timeline_pull",
			"timeline_read",
			"timeline_reply",
			"timeline_tasks",
			"timeline_tree",
			"todo_write",
			"update_goal",
			"user_terminal_list",
			"user_terminal_read",
			"wait_agent",
			"web_fetch",
			"web_search",
			"web_search_pro",
			"workflow",
			"working_directory",
			"write"
		]);
		/** MCP server name → catalog id, for the servers this allowlist knows. */
		const MCP_SERVERS = /* @__PURE__ */ new Map([
			["wincu", "mcp:wincu"],
			["mineru-mcp", "mcp:mineru-mcp"],
			["tencent-docs", "mcp:tencent-docs"]
		]);
		/** Plugin identity by tool-name prefix (checked before the core catalog). */
		const PLUGIN_PREFIXES = [
			["bcdp_", "dsh-browser-cdp"],
			["mcp_connector_", "dsh-mcp-connector"],
			["ai4s_", "dsh-ai4scholar"],
			["redteam_", "dsh-purge-community"],
			["purge_", "dsh-purge-community"],
			["browser_window_", "dsh-browser-cdp"],
			["browser_embedded_", "dsh-embedded-browser"],
			["ops_", "dsh-ops"],
			["vision_", "dsh-vision-router"],
			["univer_", "dsh-univer-office"],
			["bilibili_", "dsh-bilibili-summary"],
			["media_read_", "dsh-media-lens"],
			["video_", "dsh-video-storyboard"],
			["studio_", "dsh-video-studio"],
			["meme_", "dsh-meme-radar"],
			["dshm_", "dsh-m"]
		];
		/**
		* Single plugin tools that carry no usable prefix.
		*
		* `memory_` is shared by two installed plugins with disjoint names, so it cannot
		* be a prefix rule: the calibration below names each tool explicitly.
		*/
		const PLUGIN_TOOLS = /* @__PURE__ */ new Map([
			["file_search", "dsh-free-search"],
			["scholar_citations", "dsh-free-search"],
			["scholar_fulltext", "dsh-free-search"],
			["archive_list", "dsh-archive-manager"],
			["archive_history", "dsh-archive-manager"],
			["list_connector_agents", "dsh-agent-bridge"],
			["list_connector_sessions", "dsh-agent-bridge"],
			["memory_add", "dsh-prime-memory"],
			["memory_conflicts", "dsh-prime-memory"],
			["memory_conflicts_rejected", "dsh-prime-memory"],
			["memory_delete", "dsh-prime-memory"],
			["memory_expand_graph_node", "dsh-prime-memory"],
			["memory_import", "dsh-prime-memory"],
			["memory_migrate_relation", "dsh-prime-memory"],
			["memory_read_scene", "dsh-prime-memory"],
			["memory_receipts", "dsh-prime-memory"],
			["memory_reproject", "dsh-prime-memory"],
			["memory_resolve_conflict", "dsh-prime-memory"],
			["memory_room_admin", "dsh-prime-memory"],
			["memory_room_review", "dsh-prime-memory"],
			["memory_ruminate", "dsh-prime-memory"],
			["memory_ruminate_cancel", "dsh-prime-memory"],
			["memory_ruminate_status", "dsh-prime-memory"],
			["memory_search", "dsh-prime-memory"],
			["memory_search_graph", "dsh-prime-memory"],
			["memory_skill_archive", "dsh-prime-memory"],
			["memory_skill_list", "dsh-prime-memory"],
			["memory_skill_pin", "dsh-prime-memory"],
			["memory_skill_read", "dsh-prime-memory"],
			["memory_slot_close", "dsh-prime-memory"],
			["memory_slot_list", "dsh-prime-memory"],
			["memory_slot_write", "dsh-prime-memory"],
			["memory_update", "dsh-prime-memory"],
			["memory_context", "dsh-auto-memory"],
			["memory_delete_all", "dsh-auto-memory"],
			["memory_list", "dsh-auto-memory"],
			["memory_prune", "dsh-auto-memory"],
			["memory_read", "dsh-auto-memory"],
			["memory_write", "dsh-auto-memory"],
			["search_arxiv", "dsh-ai4scholar"],
			["search_semantic", "dsh-ai4scholar"],
			["search_semantic_bulk", "dsh-ai4scholar"],
			["search_semantic_snippets", "dsh-ai4scholar"],
			["search_semantic_paper_match", "dsh-ai4scholar"],
			["search_semantic_authors", "dsh-ai4scholar"],
			["search_pubmed", "dsh-ai4scholar"],
			["search_chinese", "dsh-ai4scholar"],
			["search_google_scholar_profiles", "dsh-ai4scholar"],
			["search_google_scholar", "dsh-ai4scholar"],
			["search_papers", "dsh-ai4scholar"],
			["get_pubmed_paper_batch", "dsh-ai4scholar"],
			["get_pubmed_citations", "dsh-ai4scholar"],
			["get_pubmed_related", "dsh-ai4scholar"],
			["get_semantic_author_batch", "dsh-ai4scholar"],
			["get_semantic_paper_batch", "dsh-ai4scholar"],
			["search_google_patents", "dsh-ai4scholar"],
			["get_ai4scholar_credits", "dsh-ai4scholar"],
			["get_google_scholar_author", "dsh-ai4scholar"],
			["get_google_scholar_citation", "dsh-ai4scholar"],
			["get_pubmed_paper_detail", "dsh-ai4scholar"],
			["get_semantic_paper_detail", "dsh-ai4scholar"],
			["get_semantic_paper_authors", "dsh-ai4scholar"],
			["get_semantic_author_detail", "dsh-ai4scholar"],
			["get_semantic_author_papers", "dsh-ai4scholar"],
			["get_semantic_recommendations", "dsh-ai4scholar"],
			["get_semantic_recommendations_for_paper", "dsh-ai4scholar"],
			["download_arxiv", "dsh-ai4scholar"],
			["download_by_doi", "dsh-ai4scholar"],
			["download_semantic", "dsh-ai4scholar"],
			["read_arxiv_paper", "dsh-ai4scholar"],
			["read_by_doi", "dsh-ai4scholar"],
			["read_semantic_paper", "dsh-ai4scholar"],
			["auto_cite", "dsh-ai4scholar"],
			["sci_draw", "dsh-ai4scholar"],
			["get_semantic_citations", "dsh-ai4scholar"],
			["get_semantic_references", "dsh-ai4scholar"],
			["search_biorxiv", "dsh-ai4scholar"],
			["search_medrxiv", "dsh-ai4scholar"],
			["download_biorxiv", "dsh-ai4scholar"],
			["download_medrxiv", "dsh-ai4scholar"],
			["read_biorxiv_paper", "dsh-ai4scholar"],
			["read_medrxiv_paper", "dsh-ai4scholar"],
			["advanced_search", "dsh-free-search"],
			["multi_search", "dsh-free-search"],
			["platform_search", "dsh-free-search"],
			["domain_search", "dsh-free-search"],
			["video_search", "dsh-free-search"],
			["cache_search", "dsh-free-search"],
			["free_search_test", "dsh-free-search"],
			["research", "dsh-free-search"],
			["weather", "dsh-free-search"],
			["hotlist_scan", "dsh-meme-radar"],
			["windows_mcp_doctor", "dsh-windows-mcp"],
			["dsh_feedback", "dsh-mobile-plugin"]
		]);
		/** `<base>__<owner>` — the extension-tool naming the QQ bot framework uses. */
		const EXTENSION_TOOL = /^([A-Za-z0-9_-]+)__(.+)$/;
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
		const DEFAULT_READ_ONLY_TOOLS = [
			"read",
			"grep",
			"glob",
			"read_image",
			"skill",
			"web_search",
			"web_search_pro",
			"web_fetch",
			"load_workspace_dependencies",
			"ask_user_question",
			"present",
			"sidebar_open",
			"exit_plan_mode",
			"job_list",
			"job_output",
			"terminal_list",
			"terminal_read",
			"file_search",
			"archive_list",
			"archive_history",
			"list_connector_agents",
			"list_connector_sessions",
			"scholar_citations",
			"scholar_fulltext",
			"list_agents",
			"team_task_list",
			"team_task_get",
			"get_goal",
			"schedule_list",
			"wait_agent",
			"send_message",
			"team_task_create",
			"list_mcp_resources",
			"list_mcp_resource_templates",
			"read_mcp_resource",
			"session_search",
			"session_event_search",
			"session_event_read",
			"session_event_trace",
			"session_trace",
			"create_goal",
			"schedule_create",
			"terminal_open",
			"ops_read_files",
			"ops_discover_tools",
			"bcdp_status",
			"bcdp_help",
			"bcdp_doctor",
			"bcdp_snapshot",
			"browser_window_status",
			"memory_list",
			"memory_read",
			"memory_search",
			"memory_search_graph",
			"memory_expand_graph_node",
			"memory_read_scene",
			"memory_skill_list",
			"memory_skill_read",
			"memory_slot_list",
			"memory_receipts",
			"memory_conflicts",
			"memory_conflicts_rejected",
			"memory_ruminate_status",
			"ops_glob",
			"ops_grep",
			"ops_inspect_local_file",
			"ops_read_docx",
			"ops_diff",
			"ops_result",
			"bcdp_captcha",
			"bcdp_page_info",
			"bcdp_read_element",
			"bcdp_screenshot",
			"browser_embedded_status",
			"browser_embedded_snapshot",
			"browser_embedded_screenshot",
			"browser_embedded_ask_human",
			"conversation_search",
			"list_host",
			"cordis_inspect",
			"document_render",
			"mcp__wincu__windows_computer_use_accessibility_tree",
			"mcp__wincu__windows_computer_use_element_info",
			"mcp__wincu__windows_computer_use_find",
			"mcp__wincu__windows_computer_use_health",
			"mcp__wincu__windows_computer_use_list_windows",
			"mcp__wincu__windows_computer_use_ocr",
			"mcp__wincu__windows_computer_use_screenshot",
			"mcp__wincu__windows_computer_use_snapshot",
			"mcp__wincu__windows_computer_use_tools",
			"mcp__wincu__windows_computer_use_wait",
			"mcp__wincu__windows_computer_use_wait_for",
			"schedule_view",
			"vision_colors",
			"vision_crop",
			"vision_trace",
			"vision_extract_foreground",
			"vision_materialize",
			"vision_pixel_diff",
			"vision_html_screenshot",
			"vision_present",
			"univer_status",
			"univer_inspect",
			"univer_lint",
			"univer_api",
			"mcp__mineru-mcp__get_task_progress",
			"mcp__mineru-mcp__get_recent_logs",
			"mcp__mineru-mcp__wait_for_task",
			"user_terminal_list",
			"user_terminal_read",
			"windows_mcp_doctor",
			"meme_query",
			"hotlist_scan",
			"bilibili_video_info",
			"bilibili_series",
			"bilibili_subtitles",
			"video_help",
			"video_probe",
			"video_storyboard_settings",
			"studio_status",
			"studio_open",
			"vision_describe",
			"vision_bootstrap",
			"vision_ground",
			"vision_detect",
			"vision_ocr",
			"vision_long_screenshot_ocr",
			"mcp__mineru-mcp__document_parse",
			"todo_write",
			"update_goal",
			"list_subagent_models",
			"memory_write",
			"memory_resolve_conflict",
			"memory_room_admin",
			"memory_room_review",
			"memory_ruminate",
			"memory_skill_archive",
			"memory_skill_pin",
			"memory_slot_close",
			"memory_slot_write",
			"memory_add",
			"memory_update",
			"memory_delete",
			"memory_import",
			"memory_migrate_relation",
			"memory_reproject",
			"memory_ruminate_cancel",
			"media_read_image",
			"media_read_audio",
			"media_read_pdf",
			"media_read_video",
			"video_locate",
			"video_storyboard",
			"video_subtitles",
			"video_zoom",
			"mcp_connector_catalog",
			"mcp_connector_status",
			"mcp_connector_tools_list",
			"mcp_connector_tool_search",
			"mcp_connector_tool_detail",
			"mcp_connector_health_check",
			"mcp_connector_export_config",
			"mcp_connector_get_editable_config",
			"mcp_connector_migration_preview",
			"mcp_connector_discover",
			"mcp_connector_refresh_catalog",
			"bcdp_jev_status",
			"purge_status",
			"redteam_access_list",
			"redteam_asset_get",
			"redteam_asset_graph",
			"redteam_asset_query",
			"redteam_asset_stats",
			"redteam_asset_timeline",
			"redteam_attack_file_list",
			"redteam_credential_list",
			"redteam_domain_index",
			"redteam_evidence_list",
			"redteam_poc_get",
			"redteam_poc_list",
			"redteam_poc_search",
			"redteam_report_targets",
			"redteam_roles",
			"redteam_score_list",
			"redteam_session_info",
			"redteam_sessions",
			"redteam_shot_list",
			"redteam_tunnel_list",
			"redteam_unknown_list",
			"redteam_unverified_count",
			"redteam_vuln_query",
			"redteam_web_list",
			"redteam_webshell_list",
			"ai4s_zotero_browse",
			"ai4s_zotero_search",
			"ai4s_zotero_get_items",
			"ai4s_zotero_read",
			"search_arxiv",
			"search_semantic",
			"search_semantic_bulk",
			"search_semantic_snippets",
			"search_semantic_paper_match",
			"search_semantic_authors",
			"search_pubmed",
			"search_chinese",
			"search_google_scholar",
			"search_google_scholar_profiles",
			"search_google_patents",
			"search_papers",
			"get_ai4scholar_credits",
			"get_google_scholar_author",
			"get_google_scholar_citation",
			"get_pubmed_paper_detail",
			"get_pubmed_paper_batch",
			"get_pubmed_citations",
			"get_pubmed_related",
			"get_semantic_paper_detail",
			"get_semantic_paper_batch",
			"get_semantic_paper_authors",
			"get_semantic_author_detail",
			"get_semantic_author_batch",
			"get_semantic_author_papers",
			"get_semantic_recommendations",
			"get_semantic_recommendations_for_paper",
			"download_arxiv",
			"download_by_doi",
			"download_semantic",
			"read_arxiv_paper",
			"read_by_doi",
			"read_semantic_paper",
			"get_semantic_citations",
			"get_semantic_references",
			"search_biorxiv",
			"search_medrxiv",
			"read_biorxiv_paper",
			"read_medrxiv_paper",
			"download_biorxiv",
			"download_medrxiv",
			"auto_cite",
			"sci_draw",
			"dshm_search",
			"dshm_list",
			"dsh_feedback",
			"timeline_tree",
			"timeline_tasks",
			"timeline_pull",
			"timeline_read",
			"video_index",
			"video_danmaku",
			"mcp__tencent-docs__load_tools",
			"advanced_search",
			"multi_search",
			"platform_search",
			"domain_search",
			"video_search",
			"cache_search",
			"free_search_test",
			"research",
			"weather",
			"sessions_list__*",
			"bing_search__*"
		];
		/**
		* Validate one allowlist entry.
		*
		* `*` is a suffix wildcard: the entry must keep at least one literal leading
		* character, so a stray `*` can never turn the list into "allow everything".
		*
		* @param entry - the raw entry as typed in settings.
		* @returns `ok`, or the specific problem.
		*/
		function validateAllowEntry(entry) {
			const trimmed = entry.trim();
			if (trimmed === "") return "empty";
			if (/^\*+$/.test(trimmed)) return "bare-wildcard";
			if (trimmed.startsWith("*")) return "leading-wildcard";
			return "ok";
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
		function matchesAllowPattern(name, entry) {
			if (name === "" || validateAllowEntry(entry) !== "ok") return false;
			const trimmed = entry.trim();
			const star = trimmed.indexOf("*");
			if (star === -1) return name === trimmed;
			const prefix = trimmed.slice(0, star);
			const suffix = trimmed.slice(star + 1);
			if (!name.startsWith(prefix) || !name.endsWith(suffix)) return false;
			return name.length >= prefix.length + suffix.length;
		}
		/**
		* Whether a tool name is covered by an allowlist.
		* @param name - the tool name under review.
		* @param allowlist - configured entries, patterns included.
		* @returns true when at least one entry matches.
		*/
		function isAllowedByList(name, allowlist) {
			return allowlist.some((entry) => matchesAllowPattern(name, entry));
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
		const CONDITIONAL_RELEASES = /* @__PURE__ */ new Map([["working_directory", (args) => args["cd"] === void 0 || args["cd"] === ""]]);
		/**
		* Whether a tool name carries an argument-dependent release at all.
		*
		* The settings card annotates such a tool even though no single call is
		* guaranteed to pass: the release is decided per call by its arguments.
		* @param name - the tool name.
		* @returns true when the table has an entry for it.
		*/
		function hasConditionalRelease(name) {
			return CONDITIONAL_RELEASES.has(name);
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
		function resolveToolSource(name) {
			const trimmed = name.trim().replace(/\*+$/, "");
			const mcp = /^mcp__([A-Za-z0-9_-]+)__/.exec(trimmed);
			if (mcp !== null) {
				const server = mcp[1];
				const entry = SOURCE_BY_ID.get(MCP_SERVERS.get(server) ?? "");
				if (entry !== void 0) return {
					kind: "mcp",
					label: entry.label,
					repo: entry.repo,
					owner: server
				};
				return {
					kind: "mcp",
					label: `MCP · ${server}`,
					owner: server
				};
			}
			const extension = EXTENSION_TOOL.exec(trimmed);
			if (extension !== null && !trimmed.startsWith("mcp__")) {
				const entry = SOURCE_BY_ID.get("qqbot-extension");
				const base = extension[1];
				const owner = extension[2];
				return {
					kind: "extension",
					label: `扩展 · ${base}__${owner}`,
					...entry === void 0 ? {} : { repo: entry.repo },
					owner
				};
			}
			if (trimmed.endsWith("__")) {
				const entry = SOURCE_BY_ID.get("qqbot-extension");
				return {
					kind: "extension",
					label: `扩展 · ${trimmed.slice(0, -2)}__*`,
					...entry === void 0 ? {} : { repo: entry.repo },
					owner: "*"
				};
			}
			for (const [prefix, id] of PLUGIN_PREFIXES) {
				if (!trimmed.startsWith(prefix)) continue;
				const entry = SOURCE_BY_ID.get(id);
				if (entry !== void 0) return {
					kind: "plugin",
					label: entry.label,
					repo: entry.repo,
					owner: id
				};
			}
			const plugin = PLUGIN_TOOLS.get(trimmed);
			if (plugin !== void 0) {
				const entry = SOURCE_BY_ID.get(plugin);
				if (entry !== void 0) return {
					kind: "plugin",
					label: entry.label,
					repo: entry.repo,
					owner: plugin
				};
			}
			if (CORE_TOOLS.has(trimmed)) {
				const entry = SOURCE_BY_ID.get("core");
				return {
					kind: "core",
					label: entry?.label ?? "DSH 核心",
					...entry === void 0 ? {} : { repo: entry.repo },
					owner: "core"
				};
			}
			return {
				kind: "unknown",
				label: "未知来源"
			};
		}
		//#endregion
		//#region src/client-contract.ts
		const MODEL_SWITCH_CONFIG_ID = "model-switch";
		const PROVIDERS_CONFIG_ID = "llm-providers-ui";
		const SUBAGENT_SETTINGS_FIELDS = Object.freeze({
			mode: "subagentMode",
			provider: "subagentProvider",
			model: "subagentModel",
			reasoningEffort: "subagentReasoningEffort"
		});
		/** Instant Subagent header toggle. Off keeps the stored `follow-main` unset token. */
		function subagentModeForEnabled(enabled) {
			return enabled ? "fixed" : "follow-main";
		}
		/** Auto-preset reviewer route; both unset means the reviewer follows the session model. */
		const AUTO_REVIEW_SETTINGS_FIELDS = Object.freeze({
			provider: "autoReviewProvider",
			model: "autoReviewModel"
		});
		Object.freeze({
			enabled: "autoReviewSkipReadOnly",
			tools: "autoReviewAllowlist"
		});
		/**
		* Derive the allowlist editor's value.
		*
		* An absent list means "never configured" and shows the shipped defaults; an
		* explicitly emptied list stays empty, so clearing it is not undone by a reload.
		*/
		function deriveAutoReviewAllowlist(settings) {
			return {
				enabled: settings.autoReviewSkipReadOnly === true,
				tools: Array.isArray(settings.autoReviewAllowlist) ? [...settings.autoReviewAllowlist] : [...DEFAULT_READ_ONLY_TOOLS]
			};
		}
		/** Compaction summarization route for `/compact` and automatic compaction; both unset means the official default (the conversation target). */
		const COMPACTION_SETTINGS_FIELDS = Object.freeze({
			provider: "compactProvider",
			model: "compactModel"
		});
		/** Automatic session-title naming route; both unset means the official default (the session's own logged route). */
		const TITLE_SETTINGS_FIELDS = Object.freeze({
			provider: "titleProvider",
			model: "titleModel"
		});
		/** Distillation route handed to the memory plugin when it follows its own default. */
		const MEMORY_SETTINGS_FIELDS = Object.freeze({
			provider: "memoryProvider",
			model: "memoryModel",
			reasoningEffort: "memoryReasoningEffort"
		});
		/** Vision backend route handed to dsh-vision-router when it follows its own chain. */
		const VISION_SETTINGS_FIELDS = Object.freeze({
			provider: "visionProvider",
			model: "visionModel"
		});
		/**
		* Report route handed to the official Timeline plugin when it follows its own default.
		*
		* No reasoning effort: a report's controls belong to the official row, so this row
		* edits only the answering pair and the budget written onto that row.
		*/
		const TIMELINE_REPORT_SETTINGS_FIELDS = Object.freeze({
			provider: "timelineReportProvider",
			model: "timelineReportModel",
			maxTokens: "timelineReportMaxTokens"
		});
		/** Compaction thresholds; both unset leaves the official 65,536 headroom in charge. */
		const COMPACTION_THRESHOLD_SETTINGS_FIELDS = Object.freeze({
			headroomTokens: "compactionHeadroomTokens",
			auto: "compactionAutoHeadroom",
			maxTokens: "compactionMaxTokens"
		});
		function deriveSubagentSettings(settings) {
			return {
				mode: settings.subagentMode,
				...settings.subagentProvider === void 0 ? {} : { provider: settings.subagentProvider },
				...settings.subagentModel === void 0 ? {} : { model: settings.subagentModel },
				...settings.subagentReasoningEffort === void 0 ? {} : { reasoningEffort: settings.subagentReasoningEffort }
			};
		}
		function deriveAutoReviewSettings(settings) {
			return {
				...settings.autoReviewProvider === void 0 ? {} : { provider: settings.autoReviewProvider },
				...settings.autoReviewModel === void 0 ? {} : { model: settings.autoReviewModel }
			};
		}
		function deriveCompactionSettings(settings) {
			return {
				...settings.compactProvider === void 0 ? {} : { provider: settings.compactProvider },
				...settings.compactModel === void 0 ? {} : { model: settings.compactModel }
			};
		}
		function deriveTitleSettings(settings) {
			return {
				...settings.titleProvider === void 0 ? {} : { provider: settings.titleProvider },
				...settings.titleModel === void 0 ? {} : { model: settings.titleModel }
			};
		}
		function deriveMemorySettings(settings) {
			return {
				...settings.memoryProvider === void 0 ? {} : { provider: settings.memoryProvider },
				...settings.memoryModel === void 0 ? {} : { model: settings.memoryModel },
				...settings.memoryReasoningEffort === void 0 ? {} : { reasoningEffort: settings.memoryReasoningEffort }
			};
		}
		function deriveVisionSettings(settings) {
			return {
				...settings.visionProvider === void 0 ? {} : { provider: settings.visionProvider },
				...settings.visionModel === void 0 ? {} : { model: settings.visionModel }
			};
		}
		function deriveCompactionThresholdSettings(settings) {
			return {
				...settings.compactionHeadroomTokens === void 0 ? {} : { headroomTokens: settings.compactionHeadroomTokens },
				...settings.compactionAutoHeadroom === true ? { auto: true } : {},
				...settings.compactionMaxTokens === void 0 ? {} : { maxTokens: settings.compactionMaxTokens }
			};
		}
		function deriveTimelineReportSettings(settings) {
			return {
				...settings.timelineReportProvider === void 0 ? {} : { provider: settings.timelineReportProvider },
				...settings.timelineReportModel === void 0 ? {} : { model: settings.timelineReportModel },
				...settings.timelineReportMaxTokens === void 0 ? {} : { maxTokens: settings.timelineReportMaxTokens }
			};
		}
		/** Whether both fields of a model route form a complete pair; an incomplete pair stays off. */
		function routePairConfigured(route) {
			return route !== void 0 && (route.provider ?? "").trim() !== "" && (route.model ?? "").trim() !== "";
		}
		/**
		* Decode the reviewer counters from a `tools` RPC payload.
		* @param value - the RPC result value.
		* @returns The counters, or undefined when the Host does not report them.
		*/
		function decodeReviewStatus(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const raw = value.status;
			if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return void 0;
			const status = raw;
			const statusWithCompaction = status;
			const count = (input) => typeof input === "number" && Number.isFinite(input) && input >= 0 ? input : 0;
			const route = (input) => typeof input === "string" && input.trim() !== "" ? input.trim() : void 0;
			const automode = status.automode !== null && typeof status.automode === "object" && !Array.isArray(status.automode) ? (() => {
				const row = status.automode;
				if (row.installed !== true) return void 0;
				return {
					route: route(row.route),
					routeSkipped: route(row.routeSkipped),
					added: count(row.added),
					skipped: count(row.skipped)
				};
			})() : void 0;
			const adapterRow = (input) => {
				if (input === null || typeof input !== "object" || Array.isArray(input)) return void 0;
				const row = input;
				return {
					installed: row.installed === true,
					route: route(row.route),
					routeSkipped: route(row.routeSkipped),
					replays: count(row.replays)
				};
			};
			return {
				held: status.held === true,
				allowedCalls: count(status.allowedCalls),
				skippedReadOnly: count(status.skippedReadOnly),
				...status.skippedPtc !== void 0 ? { skippedPtc: count(status.skippedPtc) } : {},
				...status.ptcBlockedInner !== void 0 ? { ptcBlockedInner: count(status.ptcBlockedInner) } : {},
				...status.ptcTrustResets !== void 0 ? { ptcTrustResets: count(status.ptcTrustResets) } : {},
				...typeof status.ptcState === "string" && status.ptcState !== "" ? { ptcState: status.ptcState } : {},
				...typeof status.ptcReason === "string" && status.ptcReason !== "" ? { ptcReason: status.ptcReason } : {},
				...status.readOnlyFilter === "official" || status.readOnlyFilter === "plugin" || status.readOnlyFilter === "unavailable" ? { readOnlyFilter: status.readOnlyFilter } : {},
				automode,
				primeMemory: adapterRow(status.primeMemory),
				visionRouter: adapterRow(status.visionRouter),
				timelineReport: (() => {
					const input = status.timelineReport;
					if (input === null || typeof input !== "object" || Array.isArray(input)) return void 0;
					const row = input;
					const num = (value) => typeof value === "number" && Number.isFinite(value) && value > 0 ? value : void 0;
					return {
						installed: row.installed === true,
						maxTokens: num(row.maxTokens),
						wanted: num(row.wanted),
						routeSkipped: route(row.routeSkipped),
						replays: count(row.replays)
					};
				})(),
				compaction: (() => {
					const input = statusWithCompaction.compaction;
					if (input === null || typeof input !== "object" || Array.isArray(input)) return void 0;
					const row = input;
					return {
						mounts: count(row.mounts),
						...typeof row.lastMountAt === "number" && Number.isFinite(row.lastMountAt) && row.lastMountAt > 0 ? { lastMountAt: row.lastMountAt } : {}
					};
				})()
			};
		}
		/**
		* Decode the `tools` RPC payload.
		*
		* Malformed entries are skipped rather than failing the page: the catalog is a
		* convenience view over the Host's tools, and a partial list is still useful.
		*
		* @param value - the RPC result value.
		* @returns The rows, or undefined when the payload is not a catalog at all.
		*/
		function decodeToolCatalog(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const listed = value.tools;
			if (!Array.isArray(listed)) return void 0;
			const rows = [];
			for (const entry of listed) {
				if (entry === null || typeof entry !== "object" || Array.isArray(entry)) continue;
				const raw = entry;
				if (typeof raw.name !== "string" || raw.name === "") continue;
				const source = raw.source !== null && typeof raw.source === "object" && !Array.isArray(raw.source) ? raw.source : {};
				rows.push({
					name: raw.name,
					description: typeof raw.description === "string" ? raw.description : "",
					sourceLabel: typeof source.label === "string" ? source.label : "未知来源",
					...typeof source.repo === "string" ? { repo: source.repo } : {},
					recommended: isAllowedByList(raw.name, DEFAULT_READ_ONLY_TOOLS),
					conditional: hasConditionalRelease(raw.name)
				});
			}
			return rows;
		}
		/**
		* Decode the `groups` RPC payload into a switch view, or undefined when it does
		* not have the shape this build expects.
		*
		* A Host that predates the endpoint answers `unsupported`, and a future one may
		* add fields: the switcher then simply renders nothing rather than showing a
		* menu whose ids it cannot trust.
		* @param value - the untrusted RPC value.
		* @returns the view, or undefined for anything malformed.
		*/
		function decodeGroupSwitchView(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const record = value;
			const provider = typeof record["provider"] === "string" ? record["provider"] : "";
			const activeId = typeof record["activeId"] === "string" ? record["activeId"] : "";
			const raw = record["groups"];
			if (!Array.isArray(raw) || raw.length === 0) return void 0;
			const groups = [];
			for (const item of raw) {
				if (item === null || typeof item !== "object" || Array.isArray(item)) return void 0;
				const row = item;
				if (typeof row["id"] !== "string" || typeof row["label"] !== "string" || typeof row["active"] !== "boolean") return void 0;
				const windowTokens = row["windowTokens"];
				const blocked = row["blocked"];
				const detail = row["detail"];
				const mainProvider = row["mainProvider"];
				const mainModel = row["mainModel"];
				groups.push({
					id: row["id"],
					label: row["label"],
					active: row["active"],
					...typeof windowTokens === "number" && Number.isFinite(windowTokens) ? { windowTokens } : {},
					...blocked === "already-active" || blocked === "over-threshold" || blocked === "unavailable" || blocked === "no-window" ? { blocked } : {},
					...typeof detail === "string" && detail !== "" ? { detail } : {},
					...typeof mainProvider === "string" && mainProvider !== "" ? { mainProvider } : {},
					...typeof mainModel === "string" && mainModel !== "" ? { mainModel } : {}
				});
			}
			const rawEffective = record["effective"];
			let effective;
			if (rawEffective !== null && typeof rawEffective === "object" && !Array.isArray(rawEffective)) {
				const e = rawEffective;
				const num = (key) => typeof e[key] === "number" && Number.isFinite(e[key]) ? e[key] : void 0;
				const source = e["headroomSource"];
				const nativeWindowTokens = num("nativeWindowTokens");
				const effectiveWindowTokens = num("effectiveWindowTokens");
				const reservedCompletionTokens = num("reservedCompletionTokens");
				const thresholdRatio = num("thresholdRatio");
				const headroomTokens = num("headroomTokens");
				const thresholdTokens = num("thresholdTokens");
				const thresholdPercent = num("thresholdPercent");
				if (nativeWindowTokens !== void 0 && effectiveWindowTokens !== void 0 && reservedCompletionTokens !== void 0 && thresholdRatio !== void 0 && headroomTokens !== void 0 && thresholdTokens !== void 0 && thresholdPercent !== void 0 && typeof e["narrowed"] === "boolean" && typeof e["autoApplied"] === "boolean" && typeof e["reachesRatio"] === "boolean" && (source === "official" || source === "manual" || source === "auto")) effective = {
					nativeWindowTokens,
					effectiveWindowTokens,
					narrowed: e["narrowed"],
					reservedCompletionTokens,
					thresholdRatio,
					headroomTokens,
					headroomSource: source,
					autoApplied: e["autoApplied"],
					thresholdTokens,
					thresholdPercent,
					reachesRatio: e["reachesRatio"]
				};
			}
			return {
				provider,
				activeId,
				groups,
				...typeof record["autoGroupLabel"] === "string" && record["autoGroupLabel"] !== "" ? { autoGroupLabel: record["autoGroupLabel"] } : {},
				...effective === void 0 ? {} : { effective }
			};
		}
		//#endregion
		//#region src/provider-group.ts
		const ROUTE_FIELDS$1 = Object.freeze([
			"compactProvider",
			"compactModel",
			"autoReviewProvider",
			"autoReviewModel",
			"subagentProvider",
			"subagentModel",
			"subagentReasoningEffort",
			"titleProvider",
			"titleModel",
			"memoryProvider",
			"memoryModel",
			"memoryReasoningEffort",
			"visionProvider",
			"visionModel",
			"timelineReportProvider",
			"timelineReportModel",
			"timelineReportReasoningEffort"
		]);
		/** Own data property, so a literal '__proto__' provider id can never touch a prototype. */
		function setKey(target, key, value) {
			Object.defineProperty(target, key, {
				value,
				enumerable: true,
				writable: true,
				configurable: true
			});
		}
		/** A non-blank string. Blank values behave exactly like an absent field. */
		function present$2(value) {
			return typeof value === "string" && value.trim() !== "";
		}
		/** Normalize one raw entry to its owning provider, group identity and route view; undefined for non-object junk. */
		function normalizeEntry$1(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const source = value;
			const group = {};
			for (const field of ROUTE_FIELDS$1) {
				const item = source[field];
				if (present$2(item)) group[field] = item;
			}
			return {
				provider: present$2(source.provider) ? source.provider : "",
				groupId: present$2(source.groupId) ? source.groupId : "",
				label: present$2(source.label) ? source.label : "",
				group
			};
		}
		/**
		* Strip a raw stored value to well-formed groups; never throws. Both storage
		* shapes are accepted: the stored entry array (keys live in each entry's
		* `provider` field) and a hand-written provider → routes map (keys are the
		* providers). All-empty entries stay: they pin a provider to every default.
		* `-vision` twin groups fold into their base provider (see {@link foldTwinGroups}).
		*/
		function normalizeProviderGroups(raw) {
			const groups = {};
			const absorb = (provider, group, groupId) => {
				if (provider === "" || groupId !== "") return;
				setKey(groups, provider, group);
			};
			if (Array.isArray(raw)) for (const entry of raw) {
				const view = normalizeEntry$1(entry);
				if (view === void 0) continue;
				absorb(view.provider, view.group, view.groupId);
			}
			else if (raw !== null && typeof raw === "object") for (const [key, value] of Object.entries(raw)) {
				if (key.trim() === "") continue;
				const view = normalizeEntry$1(value);
				if (view === void 0) continue;
				absorb(key, view.group, "");
			}
			return foldTwinGroups(groups);
		}
		/**
		* The base provider id a dsh-vision-router twin route resolves to.
		*
		* dsh-vision-router materializes a `${provider}-vision` twin route for every
		* enabled text provider (its own sync skips ids ending in `-vision`), and a
		* session with vision on runs on that twin. Groups are keyed by the base
		* provider: one group per provider whether vision is on or off.
		* @param provider - the provider id a session or the deployment default names.
		* @returns the base id (one trailing `-vision` stripped when the rest is non-empty), else the input unchanged.
		*/
		function canonicalGroupProvider(provider) {
			if (!provider.endsWith("-vision")) return provider;
			const base = provider.slice(0, -7);
			return base === "" ? provider : base;
		}
		/**
		* Fold `-vision` twin groups into their base provider (read-side merge).
		*
		* A session with vision on keys its provider as `${base}-vision`, so a group
		* saved under that twin id belongs to the same provider. The base entry wins
		* on conflicts, the twin fills only fields the base leaves empty, and a twin
		* without a base entry is rekeyed to its base. Storage converges on the next
		* save, which re-emits entries from this normalized view.
		*/
		function foldTwinGroups(groups) {
			const source = new Map(Object.entries(groups).map(([key, value]) => [key, value]));
			for (const [key, twin] of source) {
				const base = canonicalGroupProvider(key);
				if (base === key) continue;
				const existing = source.get(base);
				if (existing === void 0) source.set(base, twin);
				else for (const field of ROUTE_FIELDS$1) if (existing[field] === void 0 && twin[field] !== void 0) existing[field] = twin[field];
				source.delete(key);
			}
			const folded = {};
			for (const [key, value] of source) setKey(folded, key, value);
			return folded;
		}
		/**
		* The saved group for a provider.
		* @returns the normalized group, or undefined when the provider has no group —
		* which is what leaves the live routes untouched during a switch.
		*/
		function groupOf(groups, provider) {
			if (groups === void 0 || provider.trim() === "") return void 0;
			if (!Object.prototype.hasOwnProperty.call(groups, provider)) return void 0;
			return groups[provider];
		}
		/** Accepted group id shape: letters, digits, hyphen and underscore only. */
		const GROUP_ID_PATTERN = /^[A-Za-z0-9_-]+$/;
		/**
		* Trim a proposed group id; anything but a string becomes ''.
		* @param raw - the untrusted input value.
		* @returns the trimmed id, or '' when nothing usable was typed.
		*/
		function normalizeGroupId(raw) {
			return typeof raw === "string" ? raw.trim() : "";
		}
		/**
		* Validate a proposed group id against the provider's existing groups.
		*
		* The id becomes part of the stored settings key and of the composer switcher's
		* option list, so it is checked before any draft exists: a blank, over-long,
		* non-ASCII-punctuation or duplicate id is reported as a reason the UI can
		* localize, never written back to be normalized later.
		* @param raw - the proposed id, as typed.
		* @param existing - group ids the provider already exposes; '' is ignored because the default group never competes.
		* @returns the canonical id to write, or why it was refused.
		*/
		function validateGroupId(raw, existing = []) {
			const id = normalizeGroupId(raw);
			if (id === "") return {
				ok: false,
				reason: "blank"
			};
			if (id.length > 32) return {
				ok: false,
				reason: "too-long"
			};
			if (!GROUP_ID_PATTERN.test(id)) return {
				ok: false,
				reason: "charset"
			};
			if (existing.some((item) => item === id)) return {
				ok: false,
				reason: "duplicate"
			};
			return {
				ok: true,
				id
			};
		}
		/** Storage entry for one provider's group; absent or blank route fields become ''. */
		function entryOf(provider, group, groupId = "", label = "") {
			return {
				provider,
				...groupId === "" ? {} : { groupId },
				...groupId === "" || label === "" ? {} : { label },
				compactProvider: group.compactProvider ?? "",
				compactModel: group.compactModel ?? "",
				autoReviewProvider: group.autoReviewProvider ?? "",
				autoReviewModel: group.autoReviewModel ?? "",
				subagentProvider: group.subagentProvider ?? "",
				subagentModel: group.subagentModel ?? "",
				subagentReasoningEffort: group.subagentReasoningEffort ?? "",
				titleProvider: group.titleProvider ?? "",
				titleModel: group.titleModel ?? "",
				memoryProvider: group.memoryProvider ?? "",
				memoryModel: group.memoryModel ?? "",
				memoryReasoningEffort: group.memoryReasoningEffort ?? "",
				visionProvider: group.visionProvider ?? "",
				visionModel: group.visionModel ?? "",
				timelineReportProvider: group.timelineReportProvider ?? "",
				timelineReportModel: group.timelineReportModel ?? "",
				timelineReportReasoningEffort: group.timelineReportReasoningEffort ?? ""
			};
		}
		/**
		* The stored entry list with one provider's group replaced (an entry) or
		* removed (undefined). Every entry is re-normalized and de-duplicated so a
		* save can never write junk back; the input is never mutated. A blank
		* provider only normalizes.
		*/
		function withProviderGroup(storage, provider, group) {
			const groups = { ...normalizeProviderGroups(storage) };
			if (provider.trim() !== "") {
				if (group === void 0) delete groups[provider];
				else setKey(groups, provider, group);
			}
			return [...Object.entries(groups).map(([key, value]) => entryOf(key, value)), ...extraEntriesOf(storage)];
		}
		/**
		* The stored extra-group entries, re-emitted unchanged.
		*
		* Default-group writes rebuild the flat map from scratch, so the extras have to
		* survive that pass; this returns them in storage order.
		* @param storage - the volatile `providerGroups` setting in either shape.
		* @returns the entries carrying a non-blank group id.
		*/
		function extraEntriesOf(storage) {
			if (!Array.isArray(storage)) return [];
			const rows = [];
			for (const entry of storage) {
				const view = normalizeEntry$1(entry);
				if (view === void 0 || view.provider === "" || view.groupId === "") continue;
				rows.push(entryOf(view.provider, view.group, view.groupId, view.label));
			}
			return rows;
		}
		/**
		* Write or remove one extra group, leaving the default group untouched.
		*
		* @param storage - the volatile `providerGroups` setting in either shape.
		* @param provider - the provider that owns the group.
		* @param groupId - the group id; a blank id is rejected (that is the default group).
		* @param group - the routes, or undefined to remove the group.
		* @param label - display name to store with it.
		* @returns the complete entry list, default entries first.
		*/
		function withProviderGroupExtra(storage, provider, groupId, group, label = "") {
			const defaults = normalizeProviderGroups(storage);
			const rows = Object.entries(defaults).map(([key, value]) => entryOf(key, value));
			if (provider.trim() !== "" && groupId.trim() !== "") {
				const kept = extraEntriesOf(storage).filter((row) => !(row.provider === provider && row.groupId === groupId));
				if (group !== void 0) kept.push(entryOf(provider, group, groupId, label));
				rows.push(...kept);
			} else rows.push(...extraEntriesOf(storage));
			return rows;
		}
		/** Flat settings fields one group's capability routes carry; the frozen list plus the report route. */
		const ROUTE_FIELDS = Object.freeze([
			"compactProvider",
			"compactModel",
			"autoReviewProvider",
			"autoReviewModel",
			"subagentProvider",
			"subagentModel",
			"subagentReasoningEffort",
			"titleProvider",
			"titleModel",
			"memoryProvider",
			"memoryModel",
			"memoryReasoningEffort",
			"visionProvider",
			"visionModel",
			...[
				"timelineReportProvider",
				"timelineReportModel",
				"timelineReportReasoningEffort"
			]
		]);
		/**
		* Group ids ending in this suffix are refused: a group provider route is
		* `ms-<groupId>`, and dsh-vision-router appends `-vision` to every text
		* provider it wraps, so `ms-foo-vision` would otherwise be ambiguous between
		* "group foo, vision twin" and "group foo-vision".
		*/
		const RESERVED_ID_SUFFIX = "-vision";
		/** A non-blank string. Blank values behave exactly like an absent field. */
		function present$1(value) {
			return typeof value === "string" && value.trim() !== "";
		}
		/** A positive safe integer, the only shape an override may take. */
		function positiveInteger(value) {
			return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
		}
		/** Whether one id is usable as a global group id. */
		function usableGroupId(id) {
			if (id === "" || id.length > 32) return false;
			if (!/^[A-Za-z0-9_-]+$/.test(id)) return false;
			return !id.toLowerCase().endsWith(RESERVED_ID_SUFFIX);
		}
		/** Normalize one raw entry; undefined for anything that is not a usable group. */
		function normalizeEntry(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const source = value;
			const groupId = normalizeGroupId(source["groupId"]);
			if (!usableGroupId(groupId)) return void 0;
			const routes = {};
			for (const field of ROUTE_FIELDS) {
				const item = source[field];
				if (present$1(item)) routes[field] = item;
			}
			const mainProvider = present$1(source["mainProvider"]) ? source["mainProvider"] : "";
			const mainModel = present$1(source["mainModel"]) ? source["mainModel"] : "";
			const mainEffort = present$1(source["mainReasoningEffort"]) ? source["mainReasoningEffort"] : "";
			const main = mainProvider === "" || mainModel === "" ? void 0 : mainEffort === "" ? {
				provider: mainProvider,
				model: mainModel
			} : {
				provider: mainProvider,
				model: mainModel,
				reasoningEffort: mainEffort
			};
			const label = present$1(source["label"]) ? source["label"] : "";
			const contextWindow = source["contextWindow"];
			const maxOutputTokens = source["maxOutputTokens"];
			return {
				groupId,
				label,
				main,
				routes,
				...positiveInteger(contextWindow) ? { contextWindow } : {},
				...positiveInteger(maxOutputTokens) ? { maxOutputTokens } : {}
			};
		}
		/**
		* Strip a raw stored value to well-formed groups, in stored order.
		*
		* Entries without a usable id are dropped rather than repaired: a group id
		* names a provider route, so a malformed one must never reach the registry.
		* The first entry wins when an id repeats.
		*/
		function normalizeConfigGroups(raw) {
			if (!Array.isArray(raw)) return [];
			const groups = [];
			const seen = /* @__PURE__ */ new Set();
			for (const entry of raw) {
				const group = normalizeEntry(entry);
				if (group === void 0 || seen.has(group.groupId)) continue;
				seen.add(group.groupId);
				groups.push(group);
			}
			return groups;
		}
		/** One group by id; undefined when no such group is configured. */
		function configGroupOf(groups, groupId) {
			if (groups === void 0) return void 0;
			const id = normalizeGroupId(groupId);
			return id === "" ? void 0 : groups.find((group) => group.groupId === id);
		}
		/** Storage entry for one group; absent fields become '' and 0. */
		function configGroupEntryOf(group) {
			return {
				groupId: group.groupId,
				label: group.label,
				mainProvider: group.main?.provider ?? "",
				mainModel: group.main?.model ?? "",
				mainReasoningEffort: group.main?.reasoningEffort ?? "",
				compactProvider: group.routes.compactProvider ?? "",
				compactModel: group.routes.compactModel ?? "",
				autoReviewProvider: group.routes.autoReviewProvider ?? "",
				autoReviewModel: group.routes.autoReviewModel ?? "",
				subagentProvider: group.routes.subagentProvider ?? "",
				subagentModel: group.routes.subagentModel ?? "",
				subagentReasoningEffort: group.routes.subagentReasoningEffort ?? "",
				titleProvider: group.routes.titleProvider ?? "",
				titleModel: group.routes.titleModel ?? "",
				memoryProvider: group.routes.memoryProvider ?? "",
				memoryModel: group.routes.memoryModel ?? "",
				memoryReasoningEffort: group.routes.memoryReasoningEffort ?? "",
				visionProvider: group.routes.visionProvider ?? "",
				visionModel: group.routes.visionModel ?? "",
				timelineReportProvider: group.routes.timelineReportProvider ?? "",
				timelineReportModel: group.routes.timelineReportModel ?? "",
				timelineReportReasoningEffort: group.routes.timelineReportReasoningEffort ?? "",
				contextWindow: group.contextWindow ?? 0,
				maxOutputTokens: group.maxOutputTokens ?? 0
			};
		}
		/**
		* The stored entry list with one group replaced in place, appended when it is
		* new, or removed when `group` is undefined. Every other entry is re-emitted
		* normalized and de-duplicated, in its original order; the input is never
		* mutated. A group whose own id is unusable is dropped rather than stored.
		*/
		function withConfigGroup(storage, groupId, group) {
			const id = normalizeGroupId(groupId);
			const normalized = normalizeConfigGroups(storage);
			const at = normalized.findIndex((item) => item.groupId === id);
			const preserved = /* @__PURE__ */ new Map();
			if (Array.isArray(storage)) for (const raw of storage) {
				const key = normalizeGroupId(raw?.groupId);
				if (usableGroupId(key) && !preserved.has(key)) preserved.set(key, raw);
			}
			const stored = (item) => {
				const row = configGroupEntryOf(item);
				const old = preserved.get(item.groupId);
				for (const key of [
					"mainProvider",
					"mainModel",
					"mainReasoningEffort"
				]) {
					const value = old?.[key];
					row[key] = typeof value === "string" ? value : "";
				}
				return row;
			};
			const rows = normalized.filter((item) => item.groupId !== id).map(stored);
			if (group === void 0 || !usableGroupId(group.groupId)) return rows;
			const row = stored(group);
			if (at < 0) rows.push(row);
			else rows.splice(at, 0, row);
			return rows;
		}
		/**
		* Validate a proposed group id: the frozen provider-group rules plus the
		* reserved `-vision` suffix. `existing` is every id already configured.
		*/
		function validateConfigGroupId(raw, existing = []) {
			const base = validateGroupId(raw, existing);
			if (!base.ok) return base;
			if (base.id.toLowerCase().endsWith(RESERVED_ID_SUFFIX)) return {
				ok: false,
				reason: "reserved"
			};
			return base;
		}
		/** Normalize one raw state entry; undefined for anything unusable. */
		function normalizeStateEntry(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const source = value;
			const session = present$1(source["session"]) ? source["session"].trim() : "";
			if (session === "") return void 0;
			const groupId = present$1(source["groupId"]) ? source["groupId"].trim() : "";
			const homeProvider = present$1(source["homeProvider"]) ? source["homeProvider"] : "";
			const homeModel = present$1(source["homeModel"]) ? source["homeModel"] : "";
			const homeEffort = present$1(source["homeReasoningEffort"]) ? source["homeReasoningEffort"] : "";
			const home = homeProvider === "" || homeModel === "" ? void 0 : homeEffort === "" ? {
				provider: homeProvider,
				model: homeModel
			} : {
				provider: homeProvider,
				model: homeModel,
				reasoningEffort: homeEffort
			};
			if (groupId === "" && home === void 0) return void 0;
			return {
				session,
				state: home === void 0 ? { groupId } : {
					groupId,
					home
				}
			};
		}
		/**
		* Strip raw session states to well-formed entries, keyed by session id; the
		* last entry wins when a session repeats. Never throws.
		*/
		function normalizeSessionGroupState(raw) {
			const states = {};
			if (!Array.isArray(raw)) return states;
			for (const entry of raw) {
				const view = normalizeStateEntry(entry);
				if (view === void 0) continue;
				Object.defineProperty(states, view.session, {
					value: view.state,
					enumerable: true,
					writable: true,
					configurable: true
				});
			}
			return states;
		}
		/** One well-formed stored entry. */
		function storedEntryOf(view) {
			return {
				session: view.session,
				groupId: view.state.groupId,
				homeProvider: view.state.home?.provider ?? "",
				homeModel: view.state.home?.model ?? "",
				homeReasoningEffort: view.state.home?.reasoningEffort ?? ""
			};
		}
		/**
		* One session's state list with that session replaced, or removed when it
		* would say nothing. Unrelated sessions keep their order; the input is never
		* mutated, and the oldest entries are dropped past the limit.
		*
		* An omitted `home` keeps the one already stored: a session that leaves its
		* group restores the model it had before it entered, and a session that moves
		* to another group keeps that same model. A given home replaces it.
		*/
		function withSessionGroupState(raw, session, groupId, home) {
			const id = typeof session === "string" ? session.trim() : "";
			const kept = [];
			let stored;
			if (Array.isArray(raw)) for (const entry of raw) {
				const view = normalizeStateEntry(entry);
				if (view === void 0) continue;
				if (view.session === id) {
					stored = view.state.home;
					continue;
				}
				kept.push(storedEntryOf(view));
			}
			const next = normalizeStateEntry(home === void 0 ? {
				session: id,
				groupId,
				homeProvider: stored?.provider ?? "",
				homeModel: stored?.model ?? "",
				homeReasoningEffort: stored?.reasoningEffort ?? ""
			} : {
				session: id,
				groupId,
				homeProvider: home.provider,
				homeModel: home.model,
				homeReasoningEffort: home.reasoningEffort ?? ""
			});
			if (next !== void 0) kept.push(storedEntryOf(next));
			return kept.length > 256 ? kept.slice(-256) : kept;
		}
		/**
		* One session's state list without that session, home included: what releasing
		* a session's stored group does. Every other session keeps its order, and the
		* input is never mutated.
		*/
		function dropSessionGroupState(raw, session) {
			const id = typeof session === "string" ? session.trim() : "";
			const kept = [];
			if (Array.isArray(raw)) for (const entry of raw) {
				const view = normalizeStateEntry(entry);
				if (view === void 0 || view.session === id) continue;
				kept.push(storedEntryOf(view));
			}
			return kept.length > 256 ? kept.slice(-256) : kept;
		}
		//#endregion
		//#region src/context-window-sync.ts
		/** compaction-basic's own retention fraction (config.ts:23). */
		const ENGINE_RETAIN_RATIO = .16;
		/** compaction-basic's own defaults (config.ts:20,23,75). */
		const DEFAULT_ENGINE_POLICY = Object.freeze({
			headroomTokens: 65536,
			thresholdRatio: .8,
			retainRatio: ENGINE_RETAIN_RATIO
		});
		/**
		* Merge one route's engine policy exactly as `resolveTargetPolicy` does.
		*
		* Reads the (unvalidated) config the official row was stored with, so every
		* non-finite or negative value falls back to the documented default instead of
		* poisoning the narrowing arithmetic. A malformed `modelPolicies` array only
		* loses the override, never the defaults.
		* @param config - the official compaction row's forwarded config.
		* @param provider - the route being priced.
		* @param model - the route being priced.
		* @returns the merged policy, defaulting every absent field.
		*/
		function resolveEnginePolicy(config, provider, model, wholeWindowPressure = false) {
			let override;
			try {
				override = (config?.modelPolicies)?.find((entry) => entry !== null && typeof entry === "object" && entry.provider === provider && entry.model === model);
			} catch {
				override = void 0;
			}
			const headroomTokens = nonNegative(pickNumber(override?.headroomTokens, config?.headroomTokens), wholeWindowPressure ? 32768 : DEFAULT_ENGINE_POLICY.headroomTokens);
			const thresholdRatio = ratio(pickNumber(override?.thresholdRatio, config?.thresholdRatio), wholeWindowPressure ? .9 : DEFAULT_ENGINE_POLICY.thresholdRatio);
			const retainTokens = optionalNonNegative(pickNumber(override?.retainTokens, config?.retainTokens));
			const retainTail = pickBoolean(override?.retainTail, config?.retainTail) ?? (wholeWindowPressure ? false : void 0);
			const tail = {
				...retainTail === void 0 ? {} : { retainTail },
				...wholeWindowPressure ? { wholeWindowPressure: true } : {}
			};
			if (retainTokens !== void 0) return {
				headroomTokens,
				thresholdRatio,
				retainTokens,
				...tail
			};
			return {
				headroomTokens,
				thresholdRatio,
				retainRatio: ratio(pickNumber(override?.retainRatio, config?.retainRatio), ENGINE_RETAIN_RATIO),
				...tail
			};
		}
		/**
		* Pick the first usable number of an exact-target value and a row-level value.
		*
		* A nullish chain passed a MALFORMED exact-target value straight through:
		* `retainRatio: '0.3'` (a string out of a hand-edited file) travelled to the
		* validator, fell back to the package default, and masked the valid row-level
		* value it should have inherited from. Only an actual number counts here; the
		* zero values the engine accepts stay zero because a number is a number.
		* @param override - the exact-target value.
		* @param base - the row-level value.
		* @returns the number to validate, or undefined when neither is a number.
		*/
		function pickNumber(override, base) {
			if (typeof override === "number" && Number.isFinite(override)) return override;
			return typeof base === "number" && Number.isFinite(base) ? base : void 0;
		}
		/**
		* Pick the first boolean of an exact-target value and a row-level value.
		* @param override - the exact-target value.
		* @param base - the row-level value.
		* @returns the boolean, or undefined when the line has no such switch.
		*/
		function pickBoolean(override, base) {
			if (typeof override === "boolean") return override;
			return typeof base === "boolean" ? base : void 0;
		}
		/** A finite non-negative number, or the fallback. */
		function nonNegative(value, fallback) {
			return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback;
		}
		/** A finite non-negative number, or undefined when absent or malformed. */
		function optionalNonNegative(value) {
			return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : void 0;
		}
		/** A finite number in (0, 1] (the engine's own `assertRatio`), or the fallback. */
		function ratio(value, fallback) {
			return typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 1 ? value : fallback;
		}
		/** Suffix dsh-vision-router appends to a text provider it wraps. */
		const VISION_TWIN_SUFFIX = "-vision";
		/** The provider route one group materializes as. */
		function twinRouteOf(groupId) {
			return "ms-" + groupId.trim();
		}
		/**
		* The group id a provider route belongs to, or undefined for a real provider.
		*
		* One trailing `-vision` is folded first, so a vision twin of a group route
		* resolves to the same group. Group ids ending in `-vision` are refused by
		* `validateConfigGroupId`, which keeps this mapping unambiguous.
		*/
		function groupIdOfTwinRoute(provider) {
			const raw = typeof provider === "string" ? provider.trim() : "";
			if (raw === "") return void 0;
			const folded = raw.endsWith(VISION_TWIN_SUFFIX) ? raw.slice(0, -7) : raw;
			if (!folded.startsWith("ms-")) return void 0;
			const id = folded.slice(3);
			return id === "" ? void 0 : id;
		}
		/** Whether one provider route is a group route. */
		function isTwinRoute(provider) {
			return groupIdOfTwinRoute(provider) !== void 0;
		}
		Object.freeze([
			Object.freeze({
				minWindow: 5e5,
				maxOutput: 131072
			}),
			Object.freeze({
				minWindow: 256e3,
				maxOutput: 65536
			}),
			Object.freeze({
				minWindow: 16e4,
				maxOutput: 32768
			}),
			Object.freeze({
				minWindow: 1e5,
				maxOutput: 16384
			})
		]);
		//#endregion
		//#region src/group-pick-policy.ts
		/** Group selection policy: manual per-session group first, then the live default global group. */
		/**
		* Whether a routes-only group still belongs to the supplier this session runs.
		*
		* The stored home provider is the ordinary provider the session ran before it
		* entered the group. A blank home (a cold session that never ran) keeps the
		* group; otherwise only that same supplier keeps it selected. Switching the
		* main model to another supplier leaves the group immediately, before the
		* release write has landed.
		* @param state - the session's stored group state, when it has one.
		* @param provider - the provider the session is running or about to run.
		* @returns whether the routes-only group still applies.
		*/
		function routesOnlyGroupApplies(state, provider) {
			const home = (state?.home?.provider ?? "").trim();
			const current = (provider ?? "").trim();
			return home === "" || current === "" || home === current;
		}
		function shouldReleaseGroupOnPick(state, _group, nextProvider) {
			return !!state?.groupId && !routesOnlyGroupApplies(state, nextProvider);
		}
		/** Automatic selection is resolved on every read and is never persisted per session. */
		function defaultConfigGroup(settings) {
			if (settings?.configGroupsEnabled === false) return void 0;
			return configGroupOf(settings?.configGroups, settings?.defaultConfigGroupId ?? "");
		}
		function manualConfigGroup(settings, provider, sessionId) {
			if (settings?.configGroupsEnabled === false || !sessionId) return void 0;
			const state = settings?.sessionGroupState?.[sessionId];
			if (!state?.groupId || !routesOnlyGroupApplies(state, provider)) return void 0;
			return configGroupOf(settings?.configGroups, state.groupId.trim());
		}
		//#endregion
		//#region src/session-route.ts
		/** Flat deployment-default fields per capability, in group-storage field names. */
		const CAPABILITY_FIELDS = Object.freeze({
			compaction: {
				provider: "compactProvider",
				model: "compactModel"
			},
			autoReview: {
				provider: "autoReviewProvider",
				model: "autoReviewModel"
			},
			title: {
				provider: "titleProvider",
				model: "titleModel"
			},
			subagent: {
				provider: "subagentProvider",
				model: "subagentModel"
			},
			memory: {
				provider: "memoryProvider",
				model: "memoryModel"
			},
			timelineReport: {
				provider: "timelineReportProvider",
				model: "timelineReportModel"
			},
			vision: {
				provider: "visionProvider",
				model: "visionModel"
			}
		});
		/** A non-blank string; blank values behave exactly like an absent field. */
		function present(value) {
			return typeof value === "string" && value.trim() !== "";
		}
		/** Read one capability's pair from a flat route record; undefined unless both halves are present. */
		function pairOf(source, fields) {
			if (source === void 0) return void 0;
			const record = source;
			const provider = record[fields.provider];
			const model = record[fields.model];
			if (!present(provider) || !present(model)) return void 0;
			return {
				provider: provider.trim(),
				model: model.trim()
			};
		}
		/**
		* Every provider group that overrides one capability, provider-sorted.
		*
		* Reads the stored table only and never attributes a session, so a caller can
		* describe the layering ("this is the default; these groups override it")
		* without claiming which layer a given session receives.
		* @param groups - the normalized provider → group map.
		* @param capability - capability whose group pins are collected.
		* @returns The complete pins, ordered by provider id; empty when no group pins it.
		*/
		function capabilityGroupPins(groups, capability) {
			const pins = [];
			if (groups === void 0) return pins;
			for (const provider of Object.keys(groups).sort()) {
				const group = groups[provider];
				const route = pairOf(group, CAPABILITY_FIELDS[capability]);
				if (route === void 0) continue;
				const effort = capability === "subagent" ? group?.subagentReasoningEffort : void 0;
				pins.push(present(effort) ? {
					provider,
					route,
					reasoningEffort: effort
				} : {
					provider,
					route
				});
			}
			return pins;
		}
		//#endregion
		//#region src/config-group-view.ts
		/**
		* The group a session is in: its provider's group route when it runs on one,
		* else the group its stored state names when that group pins no main model
		* (entering such a group only swaps capability routes), else the default.
		*/
		function activeGroupId(settings, provider, sessionId) {
			const twin = groupIdOfTwinRoute(provider);
			if (twin !== void 0) return configGroupOf(settings?.configGroups, twin) === void 0 ? "" : twin;
			return manualConfigGroup(settings, provider, sessionId)?.groupId ?? "";
		}
		/** Build one session's menu. */
		function configGroupSwitchView(settings, input) {
			const activeId = activeGroupId(settings, input.provider, input.sessionId);
			const defGroup = defaultConfigGroup(settings);
			const autoGroupLabel = defGroup === void 0 ? "" : defGroup.label === "" ? defGroup.groupId : defGroup.label;
			const groups = [{
				id: "",
				label: "",
				active: activeId === "",
				...activeId === "" ? { blocked: "already-active" } : {}
			}];
			for (const group of settings?.configGroups ?? []) {
				const label = group.label === "" ? group.groupId : group.label;
				if (group.groupId === activeId) {
					const window = input.windowOf?.(group.groupId);
					groups.push({
						id: group.groupId,
						label,
						active: true,
						blocked: "already-active",
						...window === void 0 ? {} : { windowTokens: window.contextWindow }
					});
					continue;
				}
				const unavailable = input.unavailableOf?.(group.groupId);
				if (unavailable !== void 0) {
					groups.push({
						id: group.groupId,
						label,
						active: false,
						blocked: "unavailable",
						detail: unavailable
					});
					continue;
				}
				const window = input.windowOf?.(group.groupId);
				const over = window !== void 0 && input.usedTokens !== void 0 && input.usedTokens >= window.thresholdTokens;
				groups.push({
					id: group.groupId,
					label,
					active: false,
					...window === void 0 ? {} : { windowTokens: window.contextWindow },
					...over ? { blocked: "over-threshold" } : {}
				});
			}
			return {
				provider: input.provider,
				activeId,
				groups,
				autoGroupLabel
			};
		}
		/**
		* Merge the Host menu with the menu the client can build by itself.
		*
		* The Host prices a switch, so its rows win: they carry the window, the block
		* and the route availability. Its snapshot can still predate a settings write —
		* a group saved a moment ago is absent there — so a row only the local view
		* knows is kept rather than dropped. Without this, a group saved a moment ago
		* could stay missing from the composer menu until a remount.
		* @param host - the Host answer, when one arrived.
		* @param local - the answer built from the client settings, always at least the default row.
		* @returns the union, or whichever side exists.
		*/
		function mergeSwitchViews(host, local) {
			if (host === void 0) return local;
			if (local === void 0) return host;
			const merged = /* @__PURE__ */ new Map();
			for (const option of host.groups) merged.set(option.id, option);
			for (const option of local.groups) if (!merged.has(option.id)) merged.set(option.id, option);
			return {
				provider: host.provider === "" ? local.provider : host.provider,
				activeId: host.activeId === "" && host.groups.every((option) => !option.active) ? local.activeId : host.activeId,
				groups: [...merged.values()],
				...(host.effective ?? local.effective) === void 0 ? {} : { effective: host.effective ?? local.effective },
				...host.autoGroupLabel !== void 0 || local.autoGroupLabel !== void 0 ? { autoGroupLabel: host.autoGroupLabel ?? local.autoGroupLabel } : {}
			};
		}
		//#endregion
		//#region src/client/derived-config-form.ts
		function deriveConfigForm(source, project, fields) {
			let sourceSnapshot;
			let viewSnapshot;
			const getSnapshot = () => {
				const current = source.getSnapshot();
				if (current === sourceSnapshot && viewSnapshot !== void 0) return viewSnapshot;
				sourceSnapshot = current;
				const next = {
					...current,
					value: current.value === void 0 ? void 0 : project(current.value)
				};
				viewSnapshot = next;
				return next;
			};
			const write = async (operation, field, value) => {
				const sourceField = fields[field];
				if (!(operation === "set" ? await source.set(sourceField, value) : await source.unset(sourceField))) throw new Error("settings-rejected");
			};
			/**
			* Batch write: map every view field through the same `fields` table `set`/`unset`
			* use, so one atomic source mutate can carry a whole row's worth of edits under
			* a single revision fence instead of N independent fenced writes.
			*/
			const mutate = async (ops, expectedRevision) => {
				const mapped = ops.map((op) => op.value === void 0 ? {
					op: "unset",
					path: [fields[op.field]]
				} : {
					op: "set",
					path: [fields[op.field]],
					value: op.value
				});
				if (!await source.mutate(mapped, expectedRevision)) throw new Error("settings-rejected");
			};
			return {
				getSnapshot,
				subscribe: (listener) => source.subscribe(listener),
				set: (field, value) => write("set", field, value),
				unset: (field) => write("unset", field),
				mutate
			};
		}
		//#endregion
		//#region src/runtime-capabilities.ts
		const RUNTIME_CAPABILITIES = Object.freeze({
			mainDefaults: Object.freeze({ available: true }),
			settings: Object.freeze({ available: true }),
			centralSubagentRouting: Object.freeze({ available: true }),
			packagedPresetRoots: Object.freeze({
				available: false,
				reason: "packaged-preset-roots"
			}),
			toolOwnerSuppression: Object.freeze({
				available: false,
				reason: "tool-owner-suppression"
			}),
			visionProviderAdapters: Object.freeze({
				available: false,
				reason: "vision-provider-adapters"
			}),
			autoReview: Object.freeze({ available: true }),
			auxiliaryDelegation: Object.freeze({
				state: "plugin",
				tasks: Object.freeze([])
			})
		});
		//#endregion
		//#region src/client/main-row-controller.ts
		/** Build a settings route for a newly selected model using only that model's default effort. */
		function selectRouteModel(groups, provider, model) {
			const defaultEffort = groups.find((group) => group.id === provider)?.models.find((item) => item.id === model)?.reasoning?.defaultEffort;
			return {
				provider,
				model,
				...defaultEffort === void 0 ? {} : { reasoningEffort: defaultEffort }
			};
		}
		function deriveRouteChoices(groups, route, allowedProviders) {
			const allowed = allowedProviders === void 0 ? void 0 : new Set(allowedProviders);
			const listed = groups.filter((group) => allowed === void 0 || allowed.has(group.id)).map((group) => ({
				id: group.id,
				name: group.name
			}));
			if (route?.provider !== void 0 && !listed.some((option) => option.id === route.provider)) listed.push({
				id: route.provider,
				name: route.provider,
				unavailable: true
			});
			const ids = new Set(listed.map((choice) => choice.id));
			const providers = listed.filter((choice) => {
				if (choice.id === route?.provider) return true;
				const base = canonicalGroupProvider(choice.id);
				return base === choice.id || !ids.has(base);
			});
			const models = (groups.find((item) => item.id === route?.provider)?.models ?? []).map((model) => ({
				id: model.id,
				name: model.name
			}));
			if (route?.model !== void 0 && !models.some((option) => option.id === route.model)) models.push({
				id: route.model,
				name: route.model,
				unavailable: true
			});
			return {
				providers,
				models
			};
		}
		/**
		* Provider choices for the provider-group editor.
		*
		* The live catalog cannot represent a group whose provider was deleted, so a
		* catalog-only list makes that group unreachable: the row stays stored, no
		* selection can open it, and nothing can delete it. Union in every configured
		* group's provider and mark the missing ones unavailable so the editor can still
		* open and remove them. Feed this the merged list from `withCatalogFailures` so
		* a provider that merely failed to load stays selectable instead of looking
		* deleted.
		* @param groups - the live model catalog merged with the host's load failures.
		* @param configured - provider ids that still have a stored group.
		* @param current - the group being edited, kept listed even when it is unknown.
		* @returns catalog choices first (original order), then the missing providers.
		*/
		function groupProviderChoices(groups, configured, current) {
			const choices = deriveRouteChoices(groups, current === void 0 || current.trim() === "" ? void 0 : { provider: current }).providers;
			const seen = new Set(choices.map((choice) => choice.id));
			for (const provider of configured) {
				if (provider.trim() === "" || seen.has(provider)) continue;
				const base = canonicalGroupProvider(provider);
				if (base !== provider && configured.includes(base)) continue;
				seen.add(provider);
				choices.push({
					id: provider,
					name: provider,
					unavailable: true
				});
			}
			return choices;
		}
		/** What one read rejects with when the Host never mounts a catalog namespace. */
		const CATALOG_UNMOUNTED = "catalog-unavailable";
		/** One Remote namespace object (`remote.models`, `remote.session`), when it is mounted. */
		function namespaceOf(remote, key) {
			if (typeof remote !== "object" || remote === null) return void 0;
			const namespace = remote[key];
			return typeof namespace === "object" && namespace !== null ? namespace : void 0;
		}
		/**
		* The catalog read this Host mounts.
		*
		* DSH 0.2.3-alpha.3 moved the catalog from the session controller to the settings
		* controller's `models` namespace, so one build serves both: the newer namespace
		* wins when both are present, and each read is called on its own namespace.
		* @param remote - the Client `remote` service.
		* @returns The bound read, or undefined while neither namespace is mounted.
		*/
		function catalogReaderOf(remote) {
			const models = namespaceOf(remote, "models");
			const catalog = models?.["catalog"];
			if (typeof catalog === "function") return () => catalog.call(models);
			const session = namespaceOf(remote, "session");
			const modelCatalog = session?.["modelCatalog"];
			return typeof modelCatalog === "function" ? () => modelCatalog.call(session) : void 0;
		}
		/**
		* Read the model catalog from whichever namespace this Host mounts.
		*
		* The plugin's own dependencies do not wait for `models`, so a first load can
		* run before that namespace exists; such a read waits for it instead of failing
		* the settings page on an empty catalog. A Host refusal is returned unchanged
		* for the caller to localize, and a read that throws propagates to the outer
		* retry.
		* @param remote - the Client `remote` service.
		* @param options - retry budget, delay and clock for tests.
		* @returns The Host's result envelope, refusals included.
		* @throws Error `catalog-unavailable` when no namespace mounts within the budget.
		*/
		async function readCatalog(remote, options = {}) {
			const retries = options.retries ?? 15;
			const delayMs = options.delayMs ?? 200;
			const sleep = options.sleep ?? ((ms) => new Promise((resolve) => {
				setTimeout(resolve, ms);
			}));
			for (let attempt = 0; attempt <= retries; attempt += 1) {
				if (attempt > 0) await sleep(delayMs);
				const read = catalogReaderOf(remote);
				if (read !== void 0) return read();
			}
			throw new Error(CATALOG_UNMOUNTED);
		}
		/** Backoff between catalog retries: a busy Host clears within seconds, not minutes. */
		const CATALOG_RETRY_DELAYS_MS = [400, 1200];
		/**
		* Load the model catalog with bounded backoff.
		*
		* The catalog RPC is one read against a live Host; a transient failure (a busy
		* Host, a reconnecting remote, a background task saturating the provider
		* lookups) must recover on its own instead of leaving the settings page stuck
		* on an empty catalog. Each attempt re-runs `load`; a cancelled load rethrows
		* the last error without further attempts.
		*/
		async function loadCatalogWithRetry(load, options = {}) {
			const attempts = options.attempts ?? 3;
			const delaysMs = options.delaysMs ?? CATALOG_RETRY_DELAYS_MS;
			const sleep = options.sleep ?? ((ms) => new Promise((resolve) => {
				setTimeout(resolve, ms);
			}));
			let lastError;
			for (let attempt = 0; attempt < attempts; attempt += 1) {
				if (attempt > 0) await sleep(delaysMs[Math.min(attempt - 1, delaysMs.length - 1)] ?? 0);
				if (options.cancelled?.() === true) break;
				try {
					return await load();
				} catch (error) {
					lastError = error;
				}
			}
			throw lastError instanceof Error ? lastError : /* @__PURE__ */ new Error("catalog load failed");
		}
		/**
		* Merge the host's load failures into the catalog as model-less groups.
		*
		* A failed provider is KNOWN (the Host listed it) but temporarily unavailable.
		* Rendering it as absent would mark every stored route for it "unavailable ⚠"
		* and lock the provider-group editor while a background task hiccups. A
		* model-less group keeps the provider selectable without inventing model rows;
		* seeding logic skips it because `models[0]` is undefined.
		*/
		function withCatalogFailures(groups, failures) {
			const known = new Set(groups.map((group) => group.id));
			const extra = failures.filter((failure) => failure.id.trim() !== "" && !known.has(failure.id)).map((failure) => ({
				id: failure.id,
				name: failure.name.trim() === "" ? failure.id : failure.name,
				models: []
			}));
			return [...groups, ...extra];
		}
		/**
		* Load the model catalog backing every route editor, with bounded retries.
		*
		* A failed load keeps the last successful groups (the editor stays usable and
		* honest via the error hint) instead of collapsing to an empty catalog; a
		* provider-order change or `reload()` starts a fresh attempt, and only the
		* newest attempt may land.
		*/
		function useSettingsCatalog(input) {
			const [state, setState] = (0, react.useState)({
				status: "loading",
				groups: [],
				failures: [],
				error: void 0
			});
			const latest = (0, react.useRef)(input);
			latest.current = input;
			const runRef = (0, react.useRef)(0);
			const run = (0, react.useCallback)(() => {
				const runId = runRef.current + 1;
				runRef.current = runId;
				setState((previous) => ({
					...previous,
					status: "loading"
				}));
				loadCatalogWithRetry(() => latest.current.loadCatalog(), { cancelled: () => runId !== runRef.current }).then((payload) => {
					if (runId !== runRef.current) return;
					setState({
						status: "ready",
						groups: withCatalogFailures(payload.groups, payload.failures),
						failures: payload.failures,
						error: void 0
					});
				}).catch(() => {
					if (runId !== runRef.current) return;
					setState((previous) => ({
						...previous,
						status: "failed",
						error: latest.current.t("catalogFailed")
					}));
				});
			}, []);
			const subscribeRef = (0, react.useRef)(input.subscribeProviderOrder);
			subscribeRef.current = input.subscribeProviderOrder;
			(0, react.useEffect)(() => {
				run();
				const stop = subscribeRef.current?.(() => {
					run();
				});
				return () => {
					runRef.current += 1;
					stop?.();
				};
			}, [run]);
			return {
				...state,
				reload: run
			};
		}
		//#endregion
		//#region \0dsh-css:src/client/ModelSwitchSettings.module.css.mjs
		const css$3 = ".djvrPG_section{max-width:720px;color:var(--dsw-alias-label-primary);flex-direction:column;gap:12px;display:flex;container-type:inline-size}.djvrPG_title{margin:0;font-size:16px;font-weight:500;line-height:24px}.djvrPG_intro{color:var(--dsw-alias-label-tertiary);margin:0;font-size:14px;line-height:22px}.djvrPG_saved{color:var(--dsw-alias-state-success-primary);align-items:center;gap:6px;margin:0;font-size:12px;line-height:18px;display:flex}.djvrPG_savedDot{background:currentColor;border-radius:50%;width:7px;height:7px}.djvrPG_group{flex-direction:column;gap:8px;margin-top:8px;display:flex}.djvrPG_groupLabel{color:var(--dsw-alias-label-tertiary);margin:0 2px;font-size:12px;font-weight:500;line-height:18px}.djvrPG_routeCard{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-module-platform);border-radius:10px;list-style:none;overflow:hidden}.djvrPG_routeCardUnavailable{opacity:.72}.djvrPG_routeHeader{width:100%;min-height:68px;color:inherit;font:inherit;text-align:left;cursor:pointer;background:0 0;border:0;justify-content:space-between;align-items:center;gap:16px;padding:12px 14px;display:flex}.djvrPG_routeHeader:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}.djvrPG_routeHeader:disabled{cursor:default}.djvrPG_routeIcon{width:18px;height:18px;color:var(--dsw-alias-label-primary);flex:none;display:block}.djvrPG_routeCopy{flex-direction:column;flex:1;gap:4px;min-width:0;display:flex}.djvrPG_routeName{color:var(--dsw-alias-label-primary);align-items:center;gap:8px;font-size:14px;font-weight:600;line-height:20px;display:flex}.djvrPG_routeSummary{color:var(--dsw-alias-label-tertiary);text-overflow:ellipsis;white-space:nowrap;font-size:13px;line-height:18px;overflow:hidden}.djvrPG_badge{background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-secondary);border-radius:999px;flex:none;padding:1px 8px;font-size:11px;font-weight:500;line-height:17px}.djvrPG_badgeWarn{color:var(--dsw-alias-state-warn-label)}.djvrPG_chevron{width:18px;height:18px;color:var(--dsw-alias-label-primary);flex:none;transition:transform .16s}.djvrPG_routeCardOpen .djvrPG_chevron{transform:rotate(180deg)}.djvrPG_cardBody{border-top:1px solid var(--dsw-alias-border-l2);padding:16px 14px 18px}.djvrPG_formGrid{grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;display:grid}.djvrPG_statusLine{color:var(--dsw-alias-label-secondary);margin:2px 0 0;font-size:12px;line-height:18px}.djvrPG_field{flex-direction:column;gap:6px;min-width:0;display:flex}.djvrPG_fieldFull{grid-column:1/-1}.djvrPG_fieldLabel{color:var(--dsw-alias-label-secondary);font-size:12px;font-weight:500;line-height:18px}.djvrPG_input{box-sizing:border-box;border:1px solid var(--dsw-alias-border-l2);appearance:none;background-color:var(--dsw-alias-bg-layer-1);width:100%;height:32px;color:var(--dsw-alias-label-primary);font:inherit;background-image:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12' fill='none'%3E%3Cpath d='M3 4.5L6 7.5L9 4.5' stroke='%2381858C' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\");background-position:right 10px center;background-repeat:no-repeat;border-radius:8px;padding:0 32px 0 10px;font-size:14px;line-height:22px}.djvrPG_textInput{background-image:none;padding-right:10px}.djvrPG_input:focus{border-color:var(--dsw-alias-brand-primary);outline:none}.djvrPG_input:disabled{opacity:.6;cursor:default}.djvrPG_hint{color:var(--dsw-alias-label-tertiary);margin:0;font-size:12px;line-height:18px}.djvrPG_warning{color:var(--dsw-alias-state-warn-label)}.djvrPG_message{flex:1;min-width:0}.djvrPG_cardFooter{border-top:1px solid var(--dsw-alias-border-l2);justify-content:flex-end;align-items:center;gap:8px;margin-top:14px;padding:12px 0 0;display:flex}.djvrPG_button{box-sizing:border-box;height:36px;font:inherit;cursor:pointer;border-radius:18px;justify-content:center;align-items:center;padding:0 14px;font-size:14px;line-height:22px;display:inline-flex}.djvrPG_secondaryButton{border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary);background:0 0}.djvrPG_secondaryButton:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover-solid)}.djvrPG_primaryButton{background:var(--dsw-alias-button-primary-fill);color:var(--dsw-alias-label-primary-foreground);border:0}.djvrPG_primaryButton:hover:not(:disabled){background:var(--dsw-alias-button-primary-hover)}.djvrPG_button:disabled{opacity:.4;cursor:default}.djvrPG_button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}@container (width<=420px){.djvrPG_formGrid{grid-template-columns:1fr}.djvrPG_cardFooter .djvrPG_button{flex:1}.djvrPG_groupRow{flex-wrap:wrap}.djvrPG_groupRowMeta{flex-basis:100%}}.djvrPG_panel{box-sizing:border-box;height:100%;padding:16px 20px 28px;overflow-y:auto}.djvrPG_panel .djvrPG_section{max-width:min(880px,100%);margin:0 auto}.djvrPG_groupList{flex-direction:column;gap:6px;margin:2px 0 4px;display:flex}.djvrPG_groupChoice{grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px;display:grid}.djvrPG_groupRow{border:1px solid var(--dsw-alias-border-l2);width:100%;color:inherit;font:inherit;text-align:left;cursor:pointer;background:0 0;border-radius:8px;align-items:center;gap:10px;padding:9px 12px;display:flex}.djvrPG_groupRow:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover-solid)}.djvrPG_groupRow:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-1px}.djvrPG_groupRow:disabled{opacity:.5;cursor:default}.djvrPG_groupRowActive{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-1)}.djvrPG_groupRowName{max-width:40%;color:var(--dsw-alias-label-primary);text-overflow:ellipsis;white-space:nowrap;flex:none;font-size:14px;font-weight:600;line-height:20px;overflow:hidden}.djvrPG_groupRowMeta{min-width:0;color:var(--dsw-alias-label-tertiary);text-overflow:ellipsis;white-space:nowrap;flex:1;font-size:13px;line-height:18px;overflow:hidden}.djvrPG_groupRowGo{width:14px;height:14px;color:var(--dsw-alias-label-tertiary);flex:none}.djvrPG_groupRow:hover:not(:disabled) .djvrPG_groupRowGo{color:var(--dsw-alias-label-primary)}.djvrPG_groupAddRow{border:1px dashed var(--dsw-alias-border-l2);width:100%;color:var(--dsw-alias-label-secondary);font:inherit;text-align:left;cursor:pointer;background:0 0;border-radius:8px;align-items:center;gap:8px;padding:9px 12px;font-size:13px;line-height:18px;display:flex}.djvrPG_groupAddRow:hover:not(:disabled){border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-interactive-bg-hover-solid);color:var(--dsw-alias-label-primary)}.djvrPG_groupAddRow:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-1px}.djvrPG_groupAddRow:disabled{opacity:.5;cursor:default}.djvrPG_groupAddIcon{width:14px;height:14px;color:var(--dsw-alias-label-tertiary);flex:none}.djvrPG_groupAddRow:hover:not(:disabled) .djvrPG_groupAddIcon{color:var(--dsw-alias-label-primary)}.djvrPG_createPanel{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-module-platform);border-radius:10px;flex-direction:column;gap:10px;padding:12px 14px;display:flex}.djvrPG_createActions{justify-content:flex-end;gap:8px;display:flex}.djvrPG_capabilityGrid{grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;padding:0 0 2px;display:grid}.djvrPG_routeHeaderRow{align-items:center;gap:8px;padding-right:14px;display:flex}.djvrPG_routeHeaderRow .djvrPG_routeHeader{flex:1;min-width:0}.djvrPG_rowCard{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-module-platform);border-radius:10px;align-items:flex-start;gap:16px;padding:14px 16px;display:flex}.djvrPG_rowCard:has(+.djvrPG_formGrid){border-bottom-color:#0000;border-bottom-right-radius:0;border-bottom-left-radius:0}.djvrPG_rowCard:has(+.djvrPG_formGrid) .djvrPG_hint{display:none}.djvrPG_rowCard+.djvrPG_formGrid{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-module-platform);border-top:0;border-bottom-right-radius:10px;border-bottom-left-radius:10px;margin-top:-1px;padding:0 16px 14px}.djvrPG_formGrid+.djvrPG_rowCard{margin-top:14px}.djvrPG_rowCopy{flex:1;gap:4px;min-width:0;display:grid}.djvrPG_rowTitle{color:var(--dsw-alias-label-primary);font-size:14px;font-weight:600;line-height:20px}.djvrPG_switch{background:var(--dsw-alias-bg-layer-1);width:40px;height:24px;box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l2);cursor:pointer;border:0;border-radius:999px;flex:none;padding:0;position:relative}.djvrPG_switchOn{background:var(--dsw-alias-button-primary-fill);box-shadow:none}.djvrPG_switch i{background:var(--dsw-alias-label-primary-foreground);pointer-events:none;border-radius:50%;width:18px;height:18px;transition:left .16s;position:absolute;top:3px;left:3px}.djvrPG_switchOn i{left:19px}.djvrPG_switch:disabled{opacity:.4;cursor:default}.djvrPG_switch:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}@media (prefers-reduced-motion:reduce){.djvrPG_chevron,.djvrPG_switch i{transition:none}}.djvrPG_allowToolbar{flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:10px;display:flex}.djvrPG_allowToolbar .djvrPG_input{flex:220px;width:auto;padding-right:10px}.djvrPG_allowList{flex-direction:column;gap:6px;margin:0 0 12px;padding:0;list-style:none;display:flex}.djvrPG_allowRow{border:1px solid var(--dsw-alias-border-l2);background-color:var(--dsw-alias-bg-layer-1);border-radius:8px;align-items:center;gap:10px;padding:6px 10px;display:flex}.djvrPG_allowLabel{cursor:default;flex:auto;align-items:center;gap:8px;min-width:0;display:flex}.djvrPG_allowLabel input{width:14px;height:14px;accent-color:var(--dsw-alias-brand-primary);flex:none}.djvrPG_allowName{color:var(--dsw-alias-label-primary);text-overflow:ellipsis;white-space:nowrap;font-size:12px;line-height:18px;overflow:hidden}.djvrPG_allowSource{color:var(--dsw-alias-label-secondary);flex:none;align-items:center;gap:4px;font-size:12px;line-height:18px;display:flex}.djvrPG_allowDot{opacity:.6}.djvrPG_allowRepo{color:var(--dsw-alias-brand-primary);text-decoration:none}.djvrPG_allowRepo:hover{text-decoration:underline}";
		const tagId$3 = "dsh-model-switch/ModelSwitchSettings.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId$3) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-model-switch";
			tag.dataset.pluginCss = tagId$3;
			tag.textContent = css$3;
			document.head.appendChild(tag);
		}
		var ModelSwitchSettings_module_css_default = {
			"allowDot": "djvrPG_allowDot",
			"allowLabel": "djvrPG_allowLabel",
			"allowList": "djvrPG_allowList",
			"allowName": "djvrPG_allowName",
			"allowRepo": "djvrPG_allowRepo",
			"allowRow": "djvrPG_allowRow",
			"allowSource": "djvrPG_allowSource",
			"allowToolbar": "djvrPG_allowToolbar",
			"badge": "djvrPG_badge",
			"badgeWarn": "djvrPG_badgeWarn",
			"button": "djvrPG_button",
			"capabilityGrid": "djvrPG_capabilityGrid",
			"cardBody": "djvrPG_cardBody",
			"cardFooter": "djvrPG_cardFooter",
			"chevron": "djvrPG_chevron",
			"createActions": "djvrPG_createActions",
			"createPanel": "djvrPG_createPanel",
			"field": "djvrPG_field",
			"fieldFull": "djvrPG_fieldFull",
			"fieldLabel": "djvrPG_fieldLabel",
			"formGrid": "djvrPG_formGrid",
			"group": "djvrPG_group",
			"groupAddIcon": "djvrPG_groupAddIcon",
			"groupAddRow": "djvrPG_groupAddRow",
			"groupChoice": "djvrPG_groupChoice",
			"groupLabel": "djvrPG_groupLabel",
			"groupList": "djvrPG_groupList",
			"groupRow": "djvrPG_groupRow",
			"groupRowActive": "djvrPG_groupRowActive",
			"groupRowGo": "djvrPG_groupRowGo",
			"groupRowMeta": "djvrPG_groupRowMeta",
			"groupRowName": "djvrPG_groupRowName",
			"hint": "djvrPG_hint",
			"input": "djvrPG_input",
			"intro": "djvrPG_intro",
			"message": "djvrPG_message",
			"panel": "djvrPG_panel",
			"primaryButton": "djvrPG_primaryButton",
			"routeCard": "djvrPG_routeCard",
			"routeCardOpen": "djvrPG_routeCardOpen",
			"routeCardUnavailable": "djvrPG_routeCardUnavailable",
			"routeCopy": "djvrPG_routeCopy",
			"routeHeader": "djvrPG_routeHeader",
			"routeHeaderRow": "djvrPG_routeHeaderRow",
			"routeIcon": "djvrPG_routeIcon",
			"routeName": "djvrPG_routeName",
			"routeSummary": "djvrPG_routeSummary",
			"rowCard": "djvrPG_rowCard",
			"rowCopy": "djvrPG_rowCopy",
			"rowTitle": "djvrPG_rowTitle",
			"saved": "djvrPG_saved",
			"savedDot": "djvrPG_savedDot",
			"secondaryButton": "djvrPG_secondaryButton",
			"section": "djvrPG_section",
			"statusLine": "djvrPG_statusLine",
			"switch": "djvrPG_switch",
			"switchOn": "djvrPG_switchOn",
			"textInput": "djvrPG_textInput",
			"title": "djvrPG_title",
			"warning": "djvrPG_warning"
		};
		//#endregion
		//#region src/client/ConfigGroupsCard.tsx
		/**
		* Settings card for global configuration groups.
		*
		* A group sets capability routes and optional limits. The session keeps
		* its model, so only explicit limits can be displayed outside a session.
		*/
		/** One editable capability route pair. */
		const ROUTES = [
			{
				provider: "compactProvider",
				model: "compactModel",
				label: "compaction"
			},
			{
				provider: "autoReviewProvider",
				model: "autoReviewModel",
				label: "autoReview"
			},
			{
				provider: "titleProvider",
				model: "titleModel",
				label: "sessionTitle"
			},
			{
				provider: "memoryProvider",
				model: "memoryModel",
				label: "memory",
				effort: "memoryReasoningEffort"
			},
			{
				provider: "visionProvider",
				model: "visionModel",
				label: "vision"
			},
			{
				provider: "subagentProvider",
				model: "subagentModel",
				label: "subagent",
				effort: "subagentReasoningEffort"
			},
			{
				provider: "timelineReportProvider",
				model: "timelineReportModel",
				label: "timelineReport"
			}
		];
		/** Route labels the official auxiliary-model plane owns. */
		const DELEGATED_ROUTE_LABELS = [
			"autoReview",
			"sessionTitle",
			"timelineReport"
		];
		/**
		* The capability rows one group editor shows.
		*
		* A delegated host owns naming, auto review and timeline reports outright, so a
		* group route for them would look like a setting that took effect and would not.
		* @param delegated - whether the official auxiliary-model plane owns those three.
		* @returns the rows to render.
		*/
		function configGroupRoutes(delegated) {
			return delegated ? ROUTES.filter((route) => !DELEGATED_ROUTE_LABELS.includes(route.label)) : ROUTES;
		}
		function cx$1(...values) {
			return values.filter(Boolean).join(" ");
		}
		/** The reasoning efforts one model publishes, plus the stored one when it is not listed. */
		function effortsOf(catalog, provider, model, stored) {
			const efforts = (catalog.find((group) => group.id === provider)?.models.find((item) => item.id === model)?.reasoning?.efforts ?? []).map((effort) => ({
				id: effort.id,
				name: effort.name
			}));
			if (stored !== "" && !efforts.some((option) => option.id === stored)) efforts.push({
				id: stored,
				name: stored
			});
			return efforts;
		}
		/** The same switch the capability cards use, so a route row reads as one control. */
		function InstantSwitch$1({ checked, disabled, label, onChange }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
				type: "button",
				className: cx$1(ModelSwitchSettings_module_css_default.switch, checked && ModelSwitchSettings_module_css_default.switchOn),
				role: "switch",
				"aria-checked": checked,
				"aria-label": label,
				disabled,
				onClick: () => {
					if (!disabled) onChange(!checked);
				},
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("i", {})
			});
		}
		function Select({ label, value, disabled, choices, empty, onChange }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
				className: ModelSwitchSettings_module_css_default.field,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: ModelSwitchSettings_module_css_default.fieldLabel,
					children: label
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
					className: ModelSwitchSettings_module_css_default.input,
					disabled,
					value,
					onChange: (event) => {
						onChange(event.target.value);
					},
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
						value: "",
						children: empty
					}), choices.map((option) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("option", {
						value: option.id,
						children: [option.name, option.unavailable === true ? " ⚠" : ""]
					}, option.id))]
				})]
			});
		}
		/** Compact token label, matching the composer switcher: 128k, 1.5M, or the raw count. */
		function formatWindow$2(tokens) {
			if (!Number.isFinite(tokens) || tokens <= 0) return "";
			if (tokens >= 1e6) {
				const millions = tokens / 1e6;
				return Number.isInteger(millions) ? String(millions) + "M" : millions.toFixed(1) + "M";
			}
			if (tokens >= 1e3) return String(Math.round(tokens / 1e3)) + "k";
			return String(tokens);
		}
		/** The group the editor starts from when a new one is created. */
		function emptyGroup(groupId, label) {
			return {
				groupId,
				label,
				main: void 0,
				routes: {}
			};
		}
		/** A positive safe integer typed into an override field, or undefined. */
		function parsePositive(text) {
			const trimmed = text.trim();
			if (trimmed === "") return void 0;
			const value = Number(trimmed);
			return Number.isSafeInteger(value) && value > 0 ? value : void 0;
		}
		/** Locale key for one refused group id. */
		function rejectionKey(reason) {
			if (reason === "blank") return "providerGroupIdBlank";
			if (reason === "duplicate") return "providerGroupIdDuplicate";
			if (reason === "too-long") return "providerGroupIdTooLong";
			if (reason === "reserved") return "configGroupsIdReserved";
			return "providerGroupIdCharset";
		}
		/** Render the global-groups card. */
		function ConfigGroupsCard({ t, catalog, groups, enabled, disabled, busy, message, onSave, onToggleEnabled, onDraftDropped, defaultGroupId, onDefault, delegated = false }) {
			const [selectedId, setSelectedId] = (0, react.useState)(void 0);
			const [draft, setDraft] = (0, react.useState)(void 0);
			const [creating, setCreating] = (0, react.useState)(false);
			const [newId, setNewId] = (0, react.useState)("");
			const [newLabel, setNewLabel] = (0, react.useState)("");
			const [idError, setIdError] = (0, react.useState)(void 0);
			const [windowText, setWindowText] = (0, react.useState)("");
			const [outputText, setOutputText] = (0, react.useState)("");
			/** True while the editor holds a staged group that is not stored yet. */
			const stagedRef = (0, react.useRef)(false);
			/**
			* The stored text this editor last adopted, keyed by group id.
			*
			* The stored list is rebuilt on every settings broadcast (a background writer
			* such as a quota poller makes that constant), so identity cannot decide
			* whether the stored version really moved. The serialized group can: only a
			* value change means another writer touched this group.
			*/
			const adoptedRef = (0, react.useRef)(void 0);
			(0, react.useEffect)(() => {
				if (selectedId === void 0) return;
				const stored = groups.find((group) => group.groupId === selectedId);
				if (stored === void 0) {
					if (stagedRef.current && adoptedRef.current === void 0) return;
					setSelectedId(void 0);
					setDraft(void 0);
					adoptedRef.current = void 0;
					onDraftDropped?.(selectedId);
					return;
				}
				const signature = JSON.stringify(stored);
				if (adoptedRef.current === signature) return;
				adoptedRef.current = signature;
				stagedRef.current = false;
				setDraft(stored);
				setWindowText(stored.contextWindow === void 0 ? "" : String(stored.contextWindow));
				setOutputText(stored.maxOutputTokens === void 0 ? "" : String(stored.maxOutputTokens));
			}, [groups]);
			const open = (group, staged = false) => {
				stagedRef.current = staged;
				adoptedRef.current = staged ? void 0 : JSON.stringify(group);
				setCreating(false);
				setSelectedId(group.groupId);
				setDraft(group);
				setWindowText(group.contextWindow === void 0 ? "" : String(group.contextWindow));
				setOutputText(group.maxOutputTokens === void 0 ? "" : String(group.maxOutputTokens));
			};
			const startCreate = () => {
				const check = validateConfigGroupId(newId, groups.map((group) => group.groupId));
				if (!check.ok) {
					setIdError(check.reason);
					return;
				}
				setIdError(void 0);
				const group = emptyGroup(check.id, newLabel.trim());
				setNewId("");
				setNewLabel("");
				open(group, true);
			};
			/** Close the create panel and clear what was typed; any open group draft stays. */
			const cancelCreate = () => {
				setCreating(false);
				setIdError(void 0);
				setNewId("");
				setNewLabel("");
			};
			const commit = () => {
				if (draft === void 0) return;
				const contextWindow = parsePositive(windowText);
				const maxOutputTokens = parsePositive(outputText);
				const routes = {};
				for (const route of ROUTES) {
					const provider = draft.routes[route.provider] ?? "";
					const model = draft.routes[route.model] ?? "";
					if (provider.trim() !== "" && model.trim() !== "") {
						routes[route.provider] = provider;
						routes[route.model] = model;
					}
					if (route.effort !== void 0) {
						const effort = draft.routes[route.effort] ?? "";
						if (effort.trim() !== "" && provider.trim() !== "" && model.trim() !== "") routes[route.effort] = effort;
					}
				}
				const group = {
					groupId: draft.groupId,
					label: draft.label.trim(),
					main: draft.main,
					routes,
					...contextWindow === void 0 ? {} : { contextWindow },
					...maxOutputTokens === void 0 ? {} : { maxOutputTokens }
				};
				adoptedRef.current = JSON.stringify(group);
				stagedRef.current = false;
				onSave(group.groupId, group);
			};
			/**
			* Mark the draft as edited.
			*
			* Every edit does, not only a staged group: a stored group being changed is
			* exactly the case a background settings broadcast used to overwrite.
			*/
			const markEdited = () => {
				stagedRef.current = true;
			};
			const setRoute = (field, value) => {
				markEdited();
				setDraft((current) => current === void 0 ? current : {
					...current,
					routes: {
						...current.routes,
						[field]: value === "" ? void 0 : value
					}
				});
			};
			const seedGroup = catalog.find((group) => group.models.length > 0);
			const head = seedGroup?.models[0];
			const controlsDisabled = disabled || busy;
			const catalogReady = seedGroup !== void 0;
			const routeDisabled = controlsDisabled || !catalogReady;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: ModelSwitchSettings_module_css_default.group,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
					className: ModelSwitchSettings_module_css_default.groupLabel,
					children: t("configGroups")
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("article", {
					className: ModelSwitchSettings_module_css_default.routeCard,
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: ModelSwitchSettings_module_css_default.routeHeaderRow,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: ModelSwitchSettings_module_css_default.routeHeader,
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: ModelSwitchSettings_module_css_default.routeCopy,
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: ModelSwitchSettings_module_css_default.routeName,
										children: t("configGroupsCard")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: ModelSwitchSettings_module_css_default.routeSummary,
										children: t("configGroupsSummary")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: ModelSwitchSettings_module_css_default.hint,
										children: t("configGroupsHelp")
									})
								]
							})
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: cx$1(ModelSwitchSettings_module_css_default.button, ModelSwitchSettings_module_css_default.secondaryButton),
							disabled: controlsDisabled,
							"aria-pressed": enabled,
							onClick: () => {
								onToggleEnabled(!enabled);
							},
							children: [enabled ? "✓ " : "", t("configGroupsEnabled")]
						})]
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: ModelSwitchSettings_module_css_default.cardBody,
						children: [
							groups.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: ModelSwitchSettings_module_css_default.hint,
								children: t("configGroupsEmpty")
							}) : null,
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: ModelSwitchSettings_module_css_default.groupList,
								children: [groups.map((group) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: ModelSwitchSettings_module_css_default.groupChoice,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
										type: "button",
										className: cx$1(ModelSwitchSettings_module_css_default.groupRow, selectedId === group.groupId && ModelSwitchSettings_module_css_default.groupRowActive),
										disabled: controlsDisabled,
										"aria-pressed": selectedId === group.groupId,
										onClick: () => {
											open(group);
										},
										children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: ModelSwitchSettings_module_css_default.groupRowName,
												children: group.label === "" ? group.groupId : group.label
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: ModelSwitchSettings_module_css_default.groupRowMeta,
												children: group.label === "" ? "" : group.groupId
											}),
											group.groupId === defaultGroupId ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("i", {
												className: ModelSwitchSettings_module_css_default.badge,
												children: t("configGroupDefault")
											}) : null,
											group.contextWindow === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("i", {
												className: ModelSwitchSettings_module_css_default.badge,
												children: formatWindow$2(group.contextWindow)
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
												className: ModelSwitchSettings_module_css_default.groupRowGo,
												width: "14",
												height: "14",
												viewBox: "0 0 14 14",
												fill: "none",
												"aria-hidden": "true",
												children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
													d: "m5 3 4 4-4 4",
													stroke: "currentColor",
													strokeLinecap: "round",
													strokeLinejoin: "round"
												})
											})
										]
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										className: cx$1(ModelSwitchSettings_module_css_default.button, ModelSwitchSettings_module_css_default.secondaryButton),
										disabled: controlsDisabled,
										"aria-pressed": group.groupId === defaultGroupId,
										"data-action": "default-group",
										onClick: () => {
											onDefault(group.groupId === defaultGroupId ? "" : group.groupId);
										},
										children: t(group.groupId === defaultGroupId ? "configGroupUnsetDefault" : "configGroupSetDefault")
									})]
								}, group.groupId)), creating ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: ModelSwitchSettings_module_css_default.createPanel,
									children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: ModelSwitchSettings_module_css_default.formGrid,
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
												className: ModelSwitchSettings_module_css_default.field,
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
													className: ModelSwitchSettings_module_css_default.fieldLabel,
													children: t("configGroupsId")
												}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
													className: cx$1(ModelSwitchSettings_module_css_default.input, ModelSwitchSettings_module_css_default.textInput),
													value: newId,
													maxLength: 32,
													placeholder: "deep",
													onChange: (event) => {
														setNewId(event.target.value);
														setIdError(void 0);
													}
												})]
											}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
												className: ModelSwitchSettings_module_css_default.field,
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
													className: ModelSwitchSettings_module_css_default.fieldLabel,
													children: t("providerGroupLabel")
												}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
													className: cx$1(ModelSwitchSettings_module_css_default.input, ModelSwitchSettings_module_css_default.textInput),
													value: newLabel,
													placeholder: newId,
													onChange: (event) => {
														setNewLabel(event.target.value);
													}
												})]
											})]
										}),
										idError === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
											className: cx$1(ModelSwitchSettings_module_css_default.hint, ModelSwitchSettings_module_css_default.message),
											children: t(rejectionKey(idError))
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
											className: ModelSwitchSettings_module_css_default.hint,
											children: t("providerGroupIdHint")
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: ModelSwitchSettings_module_css_default.createActions,
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
												type: "button",
												className: cx$1(ModelSwitchSettings_module_css_default.button, ModelSwitchSettings_module_css_default.secondaryButton),
												disabled: controlsDisabled,
												onClick: cancelCreate,
												children: t("cancel")
											}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
												type: "button",
												className: cx$1(ModelSwitchSettings_module_css_default.button, ModelSwitchSettings_module_css_default.primaryButton),
												disabled: controlsDisabled,
												onClick: startCreate,
												children: t("configGroupsCreate")
											})]
										})
									]
								}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
									type: "button",
									className: ModelSwitchSettings_module_css_default.groupAddRow,
									"data-action": "new-group",
									disabled: controlsDisabled,
									onClick: () => {
										setCreating(true);
										setIdError(void 0);
									},
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
										className: ModelSwitchSettings_module_css_default.groupAddIcon,
										width: "14",
										height: "14",
										viewBox: "0 0 14 14",
										fill: "none",
										"aria-hidden": "true",
										children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
											d: "M7 2.5v9M2.5 7h9",
											stroke: "currentColor",
											strokeWidth: "1.4",
											strokeLinecap: "round"
										})
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("configGroupsNew") })]
								})]
							}),
							draft === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: ModelSwitchSettings_module_css_default.formGrid,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
										className: ModelSwitchSettings_module_css_default.field,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: ModelSwitchSettings_module_css_default.fieldLabel,
											children: t("configGroupsId")
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
											className: cx$1(ModelSwitchSettings_module_css_default.input, ModelSwitchSettings_module_css_default.textInput),
											value: draft.groupId,
											readOnly: true
										})]
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
										className: ModelSwitchSettings_module_css_default.field,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: ModelSwitchSettings_module_css_default.fieldLabel,
											children: t("providerGroupLabel")
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
											className: cx$1(ModelSwitchSettings_module_css_default.input, ModelSwitchSettings_module_css_default.textInput),
											value: draft.label,
											disabled: controlsDisabled,
											placeholder: draft.groupId,
											onChange: (event) => {
												markEdited();
												const label = event.target.value;
												setDraft((current) => current === void 0 ? current : {
													...current,
													label
												});
											}
										})]
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: ModelSwitchSettings_module_css_default.hint,
									children: t("configGroupsRoutes")
								}),
								catalogReady ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: cx$1(ModelSwitchSettings_module_css_default.hint, ModelSwitchSettings_module_css_default.message),
									children: t("catalogUnavailableHint")
								}),
								configGroupRoutes(delegated).map((route) => {
									const provider = draft.routes[route.provider] ?? "";
									const model = draft.routes[route.model] ?? "";
									const effort = route.effort === void 0 ? "" : draft.routes[route.effort] ?? "";
									const choices = deriveRouteChoices(catalog, provider === "" && model === "" ? void 0 : {
										provider,
										model
									});
									const on = provider !== "" && model !== "";
									return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.capability,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: ModelSwitchSettings_module_css_default.rowCard,
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
												className: ModelSwitchSettings_module_css_default.rowCopy,
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
													className: ModelSwitchSettings_module_css_default.rowTitle,
													children: t(route.label)
												}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
													className: ModelSwitchSettings_module_css_default.hint,
													children: on ? provider + " · " + model + (effort === "" ? "" : " · " + effort) : t("configGroupsRouteOff")
												})]
											}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(InstantSwitch$1, {
												checked: on,
												disabled: routeDisabled,
												label: t(route.label),
												onChange: (value) => {
													if (!value) {
														setRoute(route.provider, "");
														setRoute(route.model, "");
														return;
													}
													setRoute(route.provider, seedGroup?.id ?? "");
													setRoute(route.model, head?.id ?? "");
												}
											})]
										}), on ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: ModelSwitchSettings_module_css_default.capabilityGrid,
											children: [
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Select, {
													label: t("provider"),
													value: provider,
													disabled: routeDisabled,
													empty: "—",
													choices: choices.providers,
													onChange: (next) => {
														const first = catalog.find((group) => group.id === next)?.models[0];
														setRoute(route.provider, next);
														setRoute(route.model, first?.id ?? "");
													}
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Select, {
													label: t("model"),
													value: model,
													disabled: routeDisabled,
													empty: "—",
													choices: choices.models,
													onChange: (next) => {
														setRoute(route.model, next);
													}
												}),
												route.effort === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Select, {
													label: t("effort"),
													value: effort,
													disabled: routeDisabled,
													empty: t("providerDefault"),
													choices: effortsOf(catalog, provider, model, effort),
													onChange: (next) => {
														setRoute(route.effort, next);
													}
												})
											]
										}) : null]
									}, route.provider);
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: ModelSwitchSettings_module_css_default.formGrid,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
										className: ModelSwitchSettings_module_css_default.field,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: ModelSwitchSettings_module_css_default.fieldLabel,
											children: t("configGroupsWindow")
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
											className: cx$1(ModelSwitchSettings_module_css_default.input, ModelSwitchSettings_module_css_default.textInput),
											inputMode: "numeric",
											value: windowText,
											disabled: controlsDisabled,
											placeholder: "min(主模型, 压缩模型)",
											onChange: (event) => {
												markEdited();
												setWindowText(event.target.value);
											}
										})]
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
										className: ModelSwitchSettings_module_css_default.field,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: ModelSwitchSettings_module_css_default.fieldLabel,
											children: t("configGroupsOutput")
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
											className: cx$1(ModelSwitchSettings_module_css_default.input, ModelSwitchSettings_module_css_default.textInput),
											inputMode: "numeric",
											value: outputText,
											disabled: controlsDisabled,
											placeholder: "32K / 64K / 128K",
											onChange: (event) => {
												markEdited();
												setOutputText(event.target.value);
											}
										})]
									})]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: ModelSwitchSettings_module_css_default.hint,
									children: t("configGroupsPreviewUnknown")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: ModelSwitchSettings_module_css_default.cardFooter,
									children: [
										message === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
											className: cx$1(ModelSwitchSettings_module_css_default.hint, ModelSwitchSettings_module_css_default.message),
											children: message
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: cx$1(ModelSwitchSettings_module_css_default.button, ModelSwitchSettings_module_css_default.secondaryButton),
											disabled: controlsDisabled,
											onClick: () => {
												onSave(draft.groupId, void 0);
											},
											children: t("configGroupsDelete")
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: cx$1(ModelSwitchSettings_module_css_default.button, ModelSwitchSettings_module_css_default.secondaryButton),
											disabled: busy,
											onClick: () => {
												setSelectedId(void 0);
												setDraft(void 0);
											},
											children: t("cancel")
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: cx$1(ModelSwitchSettings_module_css_default.button, ModelSwitchSettings_module_css_default.primaryButton),
											disabled: controlsDisabled,
											onClick: commit,
											children: busy ? t("saving") : t("save")
										})
									]
								})
							] })
						]
					})]
				})]
			});
		}
		//#endregion
		//#region src/client/auxiliary-delegation.ts
		/** Endpoint the Host serves the plugin's own RPC on. */
		const AUXILIARY_DELEGATION_PATH = "/api/plugin-rpc/model-switch";
		/**
		* Read the plane owner out of one `tools` answer.
		* @param value - the RPC value, untrusted.
		* @returns the decoded status, or undefined when the answer carries none.
		*/
		function decodeAuxiliaryDelegation(value) {
			const plane = planeOf(value);
			if (plane === void 0) return void 0;
			const state = plane.state;
			const migrationFailed = plane.migrationFailed;
			const wholeWindow = value?.capabilities?.compactionWholeWindow;
			const decoded = {
				...typeof wholeWindow === "boolean" ? { compactionWholeWindow: wholeWindow } : {},
				...state === "official" || state === "plugin" ? { state } : {},
				...migrationFailed === true ? { migrationFailed: true } : {}
			};
			return decoded.state === void 0 && decoded.migrationFailed === void 0 && decoded.compactionWholeWindow === void 0 ? void 0 : decoded;
		}
		/**
		* Locate the plane report inside one RPC value.
		*
		* The authoritative place is `capabilities.auxiliaryDelegation`: that is what the
		* 0.24.6 Host serves under that endpoint. A Host that only reports it below
		* `status.auxiliaryModel` stays readable, so an older answer is not mistaken for
		* "no plane at all".
		* @param value - the RPC value, untrusted.
		* @returns the plane object, or undefined when the answer carries none.
		*/
		function planeOf(value) {
			if (value === null || typeof value !== "object") return void 0;
			const capabilities = value.capabilities;
			if (capabilities !== null && typeof capabilities === "object") {
				const plane = capabilities.auxiliaryDelegation;
				if (plane !== null && typeof plane === "object") return plane;
			}
			const status = value.status;
			if (status !== null && typeof status === "object") {
				const plane = status.auxiliaryModel;
				if (plane !== null && typeof plane === "object") return plane;
			}
		}
		async function readAuxiliaryDelegationOnce(request = {}) {
			const fetchImpl = request.fetch ?? (typeof fetch === "function" ? fetch : void 0);
			if (fetchImpl === void 0) return { reachable: false };
			try {
				const response = await fetchImpl(AUXILIARY_DELEGATION_PATH, {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({
						endpoint: "capabilities",
						payload: {}
					}),
					...request.signal === void 0 ? {} : { signal: request.signal }
				});
				if (!response.ok) return { reachable: true };
				const body = await response.json();
				if (body?.ok !== true) return { reachable: true };
				const status = decodeAuxiliaryDelegation(body.value);
				return status === void 0 ? { reachable: true } : {
					reachable: true,
					status
				};
			} catch {
				return { reachable: false };
			}
		}
		/**
		* Read the plane owner, retrying a Host that is still coming up.
		*
		* The settings page can mount before the Host finished composing this plugin, and
		* a single read then answers nothing at all — which would leave the three
		* delegated cards visible on a Host where they offer a setting nothing reads.
		* @param options - attempts, delay, and the read's own dependencies.
		* @returns the first decoded status, or undefined when every attempt failed.
		*/
		async function probeAuxiliaryDelegation(options = {}) {
			const attempts = options.attempts ?? 4;
			const delayMs = options.delayMs ?? 1500;
			const wait = options.wait ?? defaultWait;
			for (let attempt = 0; attempt < attempts; attempt += 1) {
				if (options.signal?.aborted === true) return void 0;
				const read = await readAuxiliaryDelegationOnce({
					...options.signal === void 0 ? {} : { signal: options.signal },
					...options.fetch === void 0 ? {} : { fetch: options.fetch }
				});
				if (read.status !== void 0) return read.status;
				if (!read.reachable) return void 0;
				if (attempt + 1 >= attempts) break;
				await wait(delayMs, options.signal);
			}
		}
		/**
		* Sleep, but stop the moment the caller aborts.
		* @param ms - how long to wait.
		* @param signal - the caller's abort signal.
		* @returns a promise that settles either way.
		*/
		function defaultWait(ms, signal) {
			return new Promise((resolve) => {
				if (signal?.aborted === true) {
					resolve();
					return;
				}
				const timer = setTimeout(() => {
					signal?.removeEventListener("abort", onAbort);
					resolve();
				}, ms);
				const onAbort = () => {
					clearTimeout(timer);
					resolve();
				};
				signal?.addEventListener("abort", onAbort, { once: true });
			});
		}
		//#endregion
		//#region src/client/plugin-rpc.ts
		function callPluginRpc(rpc, method, endpoint, payload, signal) {
			return rpc.call("/api", method, {
				endpoint,
				payload
			}, signal);
		}
		//#endregion
		//#region src/client/picker/external-catalog.ts
		/** Overlay groups from External Agent catalog onto the LLM session.models snapshot. */
		function mergePickerGroups(base, extra) {
			if (extra.length === 0) return base;
			const ids = new Set(extra.map((group) => group.id));
			return [...base.filter((group) => !ids.has(group.id)), ...extra];
		}
		//#endregion
		//#region src/client/antigravity-catalog.ts
		/** Agent role owned by ProviderDirectory (dsh-llm-providers-ui), never hardcoded by Model Switch. */
		const AGENT_ROLE = "agent";
		/**
		* Antigravity's authenticated plugin route; this plugin has no build dependency on its owner.
		*/
		const ANTIGRAVITY_CATALOG_METHOD = "plugin-rpc/antigravity";
		const ANTIGRAVITY_CATALOG_ENDPOINT = "catalog";
		function record(value) {
			return typeof value === "object" && value !== null && !Array.isArray(value) ? value : void 0;
		}
		/** Retain supported effort choices from the remote catalog. */
		function decodeReasoning(value) {
			const item = record(value);
			if (item === void 0 || !Array.isArray(item.efforts)) return void 0;
			const efforts = [];
			for (const entry of item.efforts) {
				const effort = record(entry);
				if (effort === void 0 || typeof effort.id !== "string" || typeof effort.name !== "string") continue;
				efforts.push({
					id: effort.id,
					name: effort.name
				});
			}
			if (efforts.length === 0) return void 0;
			return {
				efforts,
				defaultEffort: typeof item.defaultEffort === "string" && efforts.some((effort) => effort.id === item.defaultEffort) ? item.defaultEffort : efforts[0].id
			};
		}
		const NATIVE_EFFORTS = [
			"high",
			"medium",
			"low"
		];
		function collapseNativeEfforts(models) {
			if (models.some((model) => model.reasoning !== void 0)) return models;
			const groups = /* @__PURE__ */ new Map();
			const order = [];
			for (const model of models) {
				let logical = model.id;
				let effort;
				for (const item of NATIVE_EFFORTS) {
					const suffix = "-" + item;
					if (model.id.endsWith(suffix) && model.id.length > suffix.length) {
						logical = model.id.slice(0, -suffix.length);
						effort = item;
						break;
					}
				}
				let group = groups.get(logical);
				if (group === void 0) {
					let name = model.name;
					for (const label of [
						" (High)",
						" (Medium)",
						" (Low)"
					]) if (name.endsWith(label)) name = name.slice(0, -label.length);
					group = {
						name,
						efforts: []
					};
					groups.set(logical, group);
					order.push(logical);
				}
				if (effort !== void 0 && !group.efforts.includes(effort)) group.efforts.push(effort);
				if (effort === void 0) group.name = model.name;
			}
			return order.map((id) => {
				const group = groups.get(id);
				const efforts = NATIVE_EFFORTS.filter((item) => group.efforts.includes(item)).map((item) => ({
					id: item,
					name: item[0].toUpperCase() + item.slice(1)
				}));
				return {
					id,
					name: group.name,
					...efforts.length === 0 ? {} : { reasoning: {
						efforts,
						defaultEffort: group.efforts.includes("high") ? "high" : efforts[0].id
					} }
				};
			});
		}
		/** Strictly decode one Enabled-catalog group; malformed groups are dropped, never thrown. */
		function decodeGroup(value) {
			const group = record(value);
			if (group === void 0 || typeof group.id !== "string" || typeof group.name !== "string" || !Array.isArray(group.models)) return void 0;
			const models = [];
			for (const item of group.models) {
				const model = record(item);
				if (model === void 0 || typeof model.id !== "string" || typeof model.name !== "string") continue;
				const reasoning = decodeReasoning(model.reasoning);
				models.push({
					id: model.id,
					name: model.name,
					...reasoning === void 0 ? {} : { reasoning }
				});
			}
			if (models.length === 0) return void 0;
			return {
				id: group.id,
				name: group.name,
				models: collapseNativeEfforts(models)
			};
		}
		/** Decode the Enabled-catalog payload; anything malformed decodes to no groups. */
		function decodeAntigravityCatalogGroups(value) {
			const payload = record(value);
			if (payload === void 0 || !Array.isArray(payload.groups)) return [];
			const groups = [];
			for (const item of payload.groups) {
				const group = decodeGroup(item);
				if (group !== void 0) groups.push(group);
			}
			return groups;
		}
		/**
		* Read the Enabled catalog; resolves to no groups when Antigravity is absent,
		* unreachable, or malformed. Never throws: the Host catalog stays authoritative.
		*/
		async function fetchAntigravityCatalogGroups(rpc) {
			if (rpc === void 0) return [];
			try {
				const result = await callPluginRpc(rpc, ANTIGRAVITY_CATALOG_METHOD, ANTIGRAVITY_CATALOG_ENDPOINT, {});
				return result.ok ? decodeAntigravityCatalogGroups(result.value) : [];
			} catch {
				return [];
			}
		}
		/** Overlay Enabled-catalog groups onto the Host catalog without duplicating ids. */
		function withAntigravityCatalog(base, extra) {
			return mergePickerGroups(base, extra);
		}
		/** Read one Provider role from the owner directory; undefined when the seam is absent. */
		function readProviderRole(directory, key) {
			if (directory === null || typeof directory !== "object" && typeof directory !== "function") return void 0;
			const roleOf = directory.roleOf;
			if (typeof roleOf !== "function") return void 0;
			const catalogRoutes = directory.catalogRoutes;
			const routes = typeof catalogRoutes === "function" ? catalogRoutes.call(directory) : void 0;
			const role = roleOf.call(directory, routes?.[key] ?? key);
			return typeof role === "string" ? role : void 0;
		}
		/** Whether a ProviderDirectory-owned role marks an Agent provider. */
		function isAgentRole(role) {
			return role === AGENT_ROLE;
		}
		/** Resolve a stored native `…-high|medium|low` id to the collapsed catalog row. */
		function matchCatalogModel(models, modelId) {
			if (modelId === void 0) return void 0;
			const exact = models.find((model) => model.id === modelId);
			if (exact !== void 0) return { model: exact };
			for (const effort of NATIVE_EFFORTS) {
				const suffix = "-" + effort;
				if (!modelId.endsWith(suffix) || modelId.length <= suffix.length) continue;
				const logical = models.find((model) => model.id === modelId.slice(0, -suffix.length));
				if (logical?.reasoning?.efforts.some((option) => option.id === effort)) return {
					model: logical,
					effort
				};
			}
		}
		//#endregion
		//#region src/client/ModelSwitchSettings.tsx
		/** The report budget written onto the official row when the deployment set none. */
		const REPORT_BUDGET_TARGET = 8192;
		/** 16384 is the largest value the official response byte cap can still hold. */
		const REPORT_BUDGET_CHOICES = [
			4096,
			8192,
			12288,
			16384
		].map((value) => ({
			id: String(value),
			name: String(value)
		}));
		/**
		* The report budget the card SHOWS for one draft.
		*
		* A stored 0 means "use the plugin target" everywhere else in this plugin
		* (`reportMaxTokensOf` reads it that way, and the host drops 0 from its snapshot),
		* so the card must never render it as a literal 0.
		*/
		function reportBudgetOf(draft) {
			const stored = draft?.maxTokens;
			return stored !== void 0 && stored > 0 ? stored : REPORT_BUDGET_TARGET;
		}
		/**
		* Headroom choices: the official 65,536, then the values that actually move a
		* short window. Every one of them is a number the engine's own schema accepts.
		*/
		const HEADROOM_CHOICES = [
			65536,
			32768,
			16384,
			8192
		].map((value) => ({
			id: String(value),
			name: String(value)
		}));
		/** Summarization budgets; the official rule derives one from the headroom when empty. */
		const SUMMARY_BUDGET_CHOICES = [
			16384,
			32768,
			65536
		].map((value) => ({
			id: String(value),
			name: String(value)
		}));
		/** A token count worth writing, or undefined to unset the field. */
		function writableTokens(value, minimum) {
			return value !== void 0 && Number.isSafeInteger(value) && value >= minimum ? value : void 0;
		}
		function cx(...values) {
			return values.filter(Boolean).join(" ");
		}
		function compact(...values) {
			return values.filter((value) => value !== void 0 && value !== "").join(" · ");
		}
		/**
		* The layering line under a capability card.
		*
		* The card's own summary is the deployment-wide default ("默认（无组时）"); a
		* provider group overrides it for that provider's sessions, so name the pins
		* instead of letting the default look like the effective route.
		* @param t - settings locale lookup.
		* @param pins - the capability's provider-group pins.
		* @returns The line, or undefined when no group pins this capability.
		*/
		function groupNote(t, pins) {
			if (pins.length === 0) return void 0;
			const listed = pins.slice(0, 3).map((pin) => `${pin.provider} → ${pin.route.provider} · ${pin.route.model}${pin.reasoningEffort === void 0 ? "" : ` · ${pin.reasoningEffort}`}`).join("；");
			return pins.length > 3 ? t("groupOverridesMore").replace("{listed}", listed).replace("{count}", String(pins.length)) : t("groupOverridesLabel").replace("{pins}", listed);
		}
		/** A complete pinned pair; either half blank leaves the capability at its default. */
		function draftPair(provider, model) {
			return provider !== void 0 && provider.trim() !== "" && model !== void 0 && model.trim() !== "" ? {
				provider,
				model
			} : void 0;
		}
		function RouteIcon({ kind }) {
			if (kind === "providerGroups") return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width: "18",
				height: "18",
				viewBox: "0 0 18 18",
				fill: "none",
				"aria-hidden": "true",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M3 5.5h12M3 12.5h12",
						stroke: "currentColor",
						strokeLinecap: "round"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
						cx: "6.5",
						cy: "5.5",
						r: "2",
						stroke: "currentColor"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
						cx: "11.5",
						cy: "12.5",
						r: "2",
						stroke: "currentColor"
					})
				]
			});
			if (kind === "compaction") return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				width: "18",
				height: "18",
				viewBox: "0 0 18 18",
				fill: "none",
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M5 3.5 9 7.5l4-4M5 14.5 9 10.5l4 4",
					stroke: "currentColor",
					strokeLinecap: "round",
					strokeLinejoin: "round"
				})
			});
			if (kind === "subagent") return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width: "18",
				height: "18",
				viewBox: "0 0 18 18",
				fill: "none",
				"aria-hidden": "true",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
						cx: "6",
						cy: "6",
						r: "2.5",
						stroke: "currentColor"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
						cx: "12.5",
						cy: "11.5",
						r: "2",
						stroke: "currentColor"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M3 14c.4-2.5 1.6-4 3-4s2.6 1.5 3 4M10 7.5c.5-.8 1.3-1.2 2.2-1.2 1.5 0 2.6 1 2.8 2.7",
						stroke: "currentColor",
						strokeLinecap: "round"
					})
				]
			});
			if (kind === "autoReview") return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width: "18",
				height: "18",
				viewBox: "0 0 18 18",
				fill: "none",
				"aria-hidden": "true",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M9 2.5 14.5 4.8v4.1c0 3.1-2.3 5.7-5.5 6.6-3.2-.9-5.5-3.5-5.5-6.6V4.8L9 2.5Z",
					stroke: "currentColor",
					strokeLinejoin: "round"
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "m6.6 8.9 1.7 1.7 3.2-3.4",
					stroke: "currentColor",
					strokeLinecap: "round",
					strokeLinejoin: "round"
				})]
			});
			if (kind === "sessionTitle") return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width: "18",
				height: "18",
				viewBox: "0 0 18 18",
				fill: "none",
				"aria-hidden": "true",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M3 4.5h7.5l4.2 4.2-5.7 5.7L3 9.8V4.5Z",
					stroke: "currentColor",
					strokeLinejoin: "round"
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
					cx: "6.2",
					cy: "7.2",
					r: "1.1",
					stroke: "currentColor"
				})]
			});
			if (kind === "memory") return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width: "18",
				height: "18",
				viewBox: "0 0 18 18",
				fill: "none",
				"aria-hidden": "true",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M4.5 3.5h9v11h-9z",
					stroke: "currentColor",
					strokeLinejoin: "round"
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M7 6.5h4M7 9h4M7 11.5h2.5",
					stroke: "currentColor",
					strokeLinecap: "round"
				})]
			});
			if (kind === "vision") return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width: "18",
				height: "18",
				viewBox: "0 0 18 18",
				fill: "none",
				"aria-hidden": "true",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M9 4.5C5.9 4.5 3.6 6.7 2.5 9c1.1 2.3 3.4 4.5 6.5 4.5S14.4 11.3 15.5 9C14.4 6.7 12.1 4.5 9 4.5Z",
					stroke: "currentColor",
					strokeLinejoin: "round"
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
					cx: "9",
					cy: "9",
					r: "2",
					stroke: "currentColor"
				})]
			});
			return null;
		}
		function RouteCard({ title, summary, hint, note, icon, open, onToggle, disabled = false, badge, badgeWarn = false, trailing, expandable = true, withheld = false, children }) {
			if (withheld) return null;
			const header = /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
				type: "button",
				className: ModelSwitchSettings_module_css_default.routeHeader,
				disabled,
				"aria-expanded": disabled || !expandable ? void 0 : open,
				onClick: onToggle,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: ModelSwitchSettings_module_css_default.routeIcon,
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(RouteIcon, { kind: icon })
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						className: ModelSwitchSettings_module_css_default.routeCopy,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								className: ModelSwitchSettings_module_css_default.routeName,
								children: [title, badge === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("i", {
									className: cx(ModelSwitchSettings_module_css_default.badge, badgeWarn && ModelSwitchSettings_module_css_default.badgeWarn),
									children: badge
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: ModelSwitchSettings_module_css_default.routeSummary,
								children: summary
							}),
							note === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: ModelSwitchSettings_module_css_default.hint,
								children: note
							}),
							hint === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: ModelSwitchSettings_module_css_default.hint,
								children: hint
							})
						]
					}),
					disabled || !expandable ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
						className: ModelSwitchSettings_module_css_default.chevron,
						width: "14",
						height: "14",
						viewBox: "0 0 14 14",
						fill: "none",
						"aria-hidden": "true",
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
							d: "m4 5 3 3 3-3",
							stroke: "currentColor",
							strokeLinecap: "round",
							strokeLinejoin: "round"
						})
					})
				]
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("article", {
				className: cx(ModelSwitchSettings_module_css_default.routeCard, open && ModelSwitchSettings_module_css_default.routeCardOpen, disabled && ModelSwitchSettings_module_css_default.routeCardUnavailable),
				children: [trailing === void 0 ? header : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: ModelSwitchSettings_module_css_default.routeHeaderRow,
					children: [header, trailing]
				}), open && !disabled ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: ModelSwitchSettings_module_css_default.cardBody,
					children
				}) : null]
			});
		}
		function InstantSwitch({ checked, disabled, label, onChange }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
				type: "button",
				className: cx(ModelSwitchSettings_module_css_default.switch, checked && ModelSwitchSettings_module_css_default.switchOn),
				role: "switch",
				"aria-checked": checked,
				"aria-label": label,
				disabled,
				onClick: () => {
					if (!disabled) onChange(!checked);
				},
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("i", {})
			});
		}
		function Field({ label, value, disabled, choices, onChange, full = false, emptyLabel = "—" }) {
			const current = value ?? "";
			const options = current !== "" && !choices.some((option) => option.id === current) ? [{
				id: current,
				name: current
			}, ...choices] : choices;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
				className: cx(ModelSwitchSettings_module_css_default.field, full && ModelSwitchSettings_module_css_default.fieldFull),
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: ModelSwitchSettings_module_css_default.fieldLabel,
					children: label
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("select", {
					className: ModelSwitchSettings_module_css_default.input,
					disabled,
					value: current,
					onChange: (event) => {
						onChange(event.target.value);
					},
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
						value: "",
						children: emptyLabel
					}), options.map((option) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("option", {
						value: option.id,
						children: [option.name, option.unavailable === true ? " ⚠" : ""]
					}, option.id))]
				})]
			});
		}
		function Actions({ t, busy, disabled, message, extra, onCancel, onSave }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: ModelSwitchSettings_module_css_default.cardFooter,
				children: [
					message === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: cx(ModelSwitchSettings_module_css_default.hint, ModelSwitchSettings_module_css_default.message),
						children: message
					}),
					extra,
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: cx(ModelSwitchSettings_module_css_default.button, ModelSwitchSettings_module_css_default.secondaryButton),
						disabled: busy,
						onClick: onCancel,
						children: t("cancel")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						className: cx(ModelSwitchSettings_module_css_default.button, ModelSwitchSettings_module_css_default.primaryButton),
						disabled,
						onClick: onSave,
						children: busy ? t("saving") : t("save")
					})
				]
			});
		}
		/**
		* One editable row draft.
		*
		* Only a PRISTINE draft follows the accepted snapshot. A draft the user has
		* edited is never overwritten by an incoming snapshot — another tab's write, or
		* the recovery read that follows a refused write, would otherwise discard the
		* typed values and make the page look like it rolled back on its own. The user
		* either saves the draft or cancels it back to the accepted value.
		* @param snapshot - the accepted form snapshot for this row.
		* @returns the draft, its setter, and a reset that re-adopts the accepted value.
		*/
		function useDraft(snapshot) {
			const [draft, setDraft] = (0, react.useState)(snapshot.value);
			const pristine = (0, react.useRef)(true);
			(0, react.useEffect)(() => {
				if (!pristine.current) return;
				setDraft(snapshot.value);
			}, [snapshot.revision, snapshot.value]);
			return [
				draft,
				(0, react.useCallback)((value) => {
					pristine.current = false;
					setDraft(value);
				}, []),
				(0, react.useCallback)(() => {
					pristine.current = true;
					setDraft(snapshot.value);
				}, [snapshot.value])
			];
		}
		/**
		* Whether the Host keeps this namespace only in memory.
		*
		* 0.2.x published the policy on every snapshot (`mode: 'memory'`); 0.3.0
		* dropped the field and reports the same state as a namespace that can never
		* be written. Reading both shapes keeps one page correct on either Host.
		* @param form - any settings form snapshot.
		* @returns true when the document is process-local, so no write can persist.
		*/
		function memoryOnly(form) {
			const legacy = form.mode;
			if (typeof legacy === "string") return legacy === "memory";
			return form.status === "unavailable" && !form.writable;
		}
		function routeName(groups, route) {
			if (route === void 0) return "";
			const provider = groups.find((group) => group.id === route.provider);
			const model = matchCatalogModel(provider?.models ?? [], route.model)?.model;
			return compact(provider?.name ?? route.provider, model?.name ?? route.model);
		}
		function routeDefaultEffort(groups, route) {
			if (route === void 0) return void 0;
			const matched = matchCatalogModel(groups.find((group) => group.id === route.provider)?.models ?? [], route.model);
			return matched?.effort ?? matched?.model.reasoning?.defaultEffort;
		}
		/**
		* The effort caption for the subagent summary: a stored effort is the pinned
		* one ("已固定 · High"); an unset effort follows the provider default and says
		* so ("Provider 默认 · High"), using the same effort-name lookup the picker does.
		*/
		function subagentEffortSegment(t, matched, pinned, defaultEffort) {
			const effortName = (id) => matched?.model.reasoning?.efforts.find((level) => level.id === id)?.name ?? id;
			if (pinned !== "") return compact(t("effortPinned"), effortName(pinned));
			return defaultEffort === void 0 ? t("providerDefaultShort") : compact(t("providerDefaultShort"), effortName(defaultEffort));
		}
		/** The catalog head route; capability switches pin here when turned On. */
		function firstCatalogRoute(groups) {
			const provider = groups[0];
			const model = provider?.models[0];
			return provider === void 0 || model === void 0 ? void 0 : selectRouteModel(groups, provider.id, model.id);
		}
		function ModelSwitchSettings(props) {
			const { groups, status: catalogStatus, error: catalogError, reload: reloadCatalog } = useSettingsCatalog(props);
			const subagent = props.useSubagentSettings((value) => value);
			const autoReview = props.useAutoReviewSettings((value) => value);
			const compaction = props.useCompactionSettings((value) => value);
			const sessionTitle = props.useTitleSettings((value) => value);
			const memory = props.useMemorySettings((value) => value);
			const vision = props.useVisionSettings((value) => value);
			const timelineReport = props.useTimelineReportSettings((value) => value);
			const compactionThreshold = props.useCompactionThresholdSettings((value) => value);
			const switchSettings = props.useSwitchSettings((value) => value);
			const [open, setOpen] = (0, react.useState)();
			const [subagentDraft, setSubagentDraft, resetSubagent] = useDraft(subagent);
			const [autoReviewDraft, setAutoReviewDraft, resetAutoReview] = useDraft(autoReview);
			const [compactionDraft, setCompactionDraft, resetCompaction] = useDraft(compaction);
			const [titleDraft, setTitleDraft, resetTitle] = useDraft(sessionTitle);
			const [memoryDraft, setMemoryDraft, resetMemory] = useDraft(memory);
			const [visionDraft, setVisionDraft, resetVision] = useDraft(vision);
			const [timelineReportDraft, setTimelineReportDraft, resetTimelineReport] = useDraft(timelineReport);
			const [compactionThresholdDraft, setCompactionThresholdDraft, resetCompactionThreshold] = useDraft(compactionThreshold);
			const [busy, setBusy] = (0, react.useState)();
			const [message, setMessage] = (0, react.useState)();
			/** The provider whose single (default) group the card below edits. */
			const [groupProvider, setGroupProvider] = (0, react.useState)("");
			const [groupDraft, setGroupDraft] = (0, react.useState)(void 0);
			const [configGroupBusy, setConfigGroupBusy] = (0, react.useState)(false);
			const [configGroupMessage, setConfigGroupMessage] = (0, react.useState)(void 0);
			const [allowlistQuery, setAllowlistQuery] = (0, react.useState)("");
			const [catalogRows, setCatalogRows] = (0, react.useState)(void 0);
			const [catalogState, setCatalogState] = (0, react.useState)("idle");
			const [catalogView, setCatalogView] = (0, react.useState)(void 0);
			const [reviewStatus, setReviewStatus] = (0, react.useState)(void 0);
			const readReviewStatusRef = (0, react.useRef)(props.readReviewStatus);
			readReviewStatusRef.current = props.readReviewStatus;
			(0, react.useEffect)(() => {
				let alive = true;
				readReviewStatusRef.current?.().then((status) => {
					if (alive && status !== void 0) setReviewStatus(status);
				}, () => void 0);
				return () => {
					alive = false;
				};
			}, []);
			const storedProviderGroups = switchSettings.value?.providerGroups;
			const storedConfigGroups = switchSettings.value?.configGroups;
			const providerGroups = (0, react.useMemo)(() => normalizeProviderGroups(storedProviderGroups), [storedProviderGroups]);
			const configGroups = (0, react.useMemo)(() => normalizeConfigGroups(storedConfigGroups), [storedConfigGroups]);
			const groupPins = {
				autoReview: capabilityGroupPins(providerGroups, "autoReview"),
				compaction: capabilityGroupPins(providerGroups, "compaction"),
				title: capabilityGroupPins(providerGroups, "title"),
				memory: capabilityGroupPins(providerGroups, "memory"),
				vision: capabilityGroupPins(providerGroups, "vision"),
				subagent: capabilityGroupPins(providerGroups, "subagent"),
				timelineReport: capabilityGroupPins(providerGroups, "timelineReport")
			};
			/**
			* Seed an unsaved group from the live routes.
			*
			* All four per-session capabilities (compaction, autoReview, sessionTitle,
			* subagent) are seeded from their active deployment-wide cards so a newly
			* edited provider group starts from the currently active configuration.
			*/
			const seedGroupFromActive = () => {
				const compactionPin = compaction.value !== void 0 && routePairConfigured(compaction.value) ? {
					provider: compaction.value.provider ?? "",
					model: compaction.value.model ?? ""
				} : void 0;
				const reviewPin = autoReview.value !== void 0 && routePairConfigured(autoReview.value) ? {
					provider: autoReview.value.provider ?? "",
					model: autoReview.value.model ?? ""
				} : void 0;
				const title = sessionTitle.value !== void 0 && routePairConfigured(sessionTitle.value) ? {
					provider: sessionTitle.value.provider ?? "",
					model: sessionTitle.value.model ?? ""
				} : void 0;
				const fixedSubagent = subagent.value !== void 0 && subagent.value.mode === "fixed" && routePairConfigured(subagent.value) ? {
					provider: subagent.value.provider ?? "",
					model: subagent.value.model ?? "",
					reasoningEffort: subagent.value.reasoningEffort
				} : void 0;
				const memoryPin = memory.value !== void 0 && routePairConfigured(memory.value) ? {
					provider: memory.value.provider ?? "",
					model: memory.value.model ?? "",
					reasoningEffort: memory.value.reasoningEffort
				} : void 0;
				const visionPin = vision.value !== void 0 && routePairConfigured(vision.value) ? {
					provider: vision.value.provider ?? "",
					model: vision.value.model ?? ""
				} : void 0;
				return {
					...compactionPin === void 0 ? {} : {
						compactProvider: compactionPin.provider,
						compactModel: compactionPin.model
					},
					...reviewPin === void 0 ? {} : {
						autoReviewProvider: reviewPin.provider,
						autoReviewModel: reviewPin.model
					},
					...title === void 0 ? {} : {
						titleProvider: title.provider,
						titleModel: title.model
					},
					...fixedSubagent === void 0 ? {} : {
						subagentProvider: fixedSubagent.provider,
						subagentModel: fixedSubagent.model,
						...fixedSubagent.reasoningEffort === void 0 ? {} : { subagentReasoningEffort: fixedSubagent.reasoningEffort }
					},
					...memoryPin === void 0 ? {} : {
						memoryProvider: memoryPin.provider,
						memoryModel: memoryPin.model,
						...memoryPin.reasoningEffort === void 0 || memoryPin.reasoningEffort === "" ? {} : { memoryReasoningEffort: memoryPin.reasoningEffort }
					},
					...visionPin === void 0 ? {} : {
						visionProvider: visionPin.provider,
						visionModel: visionPin.model
					}
				};
			};
			/** The stored group this editor last adopted, so an unrelated broadcast cannot reset it. */
			const adoptedGroupSignature = (0, react.useRef)(void 0);
			/**
			* Reload the editor draft: the saved group when one exists, else a seed from the live routes.
			*
			* This page re-renders on every settings broadcast, and each broadcast rebuilds both
			* the stored list and the capability drafts, so deriving the reload from those
			* identities would discard an edit in progress on every unrelated write. The stored
			* group's own serialization is the only signal that matters: when it did not move,
			* the draft the human is typing stays.
			*/
			const resyncGroupDraft = () => {
				if (groupProvider === "") {
					setGroupDraft(void 0);
					return;
				}
				const stored = groupOf(providerGroups, groupProvider);
				const signature = JSON.stringify(stored ?? null);
				if (adoptedGroupSignature.current === signature) return;
				adoptedGroupSignature.current = signature;
				setGroupDraft(stored ?? seedGroupFromActive());
			};
			/** Open the editor on the provider in use: the first configured group, else the catalog head. */
			(0, react.useEffect)(() => {
				if (groupProvider !== "") return;
				const initial = Object.keys(providerGroups)[0] ?? groups[0]?.id;
				if (initial !== void 0 && initial.trim() !== "") setGroupProvider(initial);
			}, [
				groupProvider,
				providerGroups,
				groups
			]);
			/** Reload the draft whenever the selected provider or the stored settings change. */
			(0, react.useEffect)(() => {
				resyncGroupDraft();
			}, [
				groupProvider,
				switchSettings.value,
				subagent.value,
				autoReview.value,
				compaction.value,
				sessionTitle.value,
				memory.value,
				vision.value
			]);
			if ([
				subagent,
				switchSettings,
				sessionTitle
			].some((form) => memoryOnly(form))) return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("main", {
				className: ModelSwitchSettings_module_css_default.section,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h1", {
					className: ModelSwitchSettings_module_css_default.title,
					children: props.t("title")
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					role: "status",
					className: ModelSwitchSettings_module_css_default.hint,
					children: props.t("remoteSettingsUnavailable")
				})]
			});
			const unavailable = (key) => {
				const reason = props.capabilities[key].reason;
				return reason === void 0 ? props.t("unavailable") : props.t("reason." + reason);
			};
			const switchValue = switchSettings.value;
			const [delegated, setDelegated] = (0, react.useState)(props.capabilities.auxiliaryDelegation?.state === "official" || switchValue?.auxiliaryDelegated === true);
			const [migrationFailed, setMigrationFailed] = (0, react.useState)(false);
			const [wholeWindowPressure, setWholeWindowPressure] = (0, react.useState)(props.capabilities.compactionWholeWindow === true || switchValue?.compactionWholeWindow === true);
			(0, react.useEffect)(() => {
				const controller = new AbortController();
				(async () => {
					const wired = await props.readAuxiliaryDelegation?.().catch(() => void 0);
					const viaFace = typeof wired === "string" ? wired : wired?.state;
					const pressureViaFace = typeof wired === "object" ? wired?.compactionWholeWindow : void 0;
					if (controller.signal.aborted) return;
					if (viaFace !== void 0) setDelegated(viaFace === "official");
					if (pressureViaFace !== void 0) setWholeWindowPressure(pressureViaFace);
					const probed = await probeAuxiliaryDelegation({ signal: controller.signal });
					if (controller.signal.aborted) return;
					if (viaFace === void 0 && probed?.state !== void 0) setDelegated(probed.state === "official");
					if (probed?.migrationFailed === true) setMigrationFailed(true);
					if (pressureViaFace === void 0 && probed?.compactionWholeWindow !== void 0) setWholeWindowPressure(probed.compactionWholeWindow);
				})();
				return () => {
					controller.abort();
				};
			}, []);
			const projectedPressure = switchValue?.compactionWholeWindow;
			(0, react.useEffect)(() => {
				if (projectedPressure === true) setWholeWindowPressure(true);
			}, [projectedPressure]);
			const projectedDelegation = switchValue?.auxiliaryDelegated;
			const adoptedProjection = (0, react.useRef)(void 0);
			(0, react.useEffect)(() => {
				if (adoptedProjection.current === projectedDelegation) return;
				adoptedProjection.current = projectedDelegation;
				if (projectedDelegation !== void 0) setDelegated(projectedDelegation);
			}, [projectedDelegation]);
			const toggle = (route) => {
				setOpen((current) => current === route ? void 0 : route);
				setMessage(void 0);
			};
			const subagentRoute = subagentDraft === void 0 ? void 0 : {
				...subagentDraft.provider === void 0 ? {} : { provider: subagentDraft.provider },
				...subagentDraft.model === void 0 ? {} : { model: subagentDraft.model }
			};
			const subagentCatalogModel = matchCatalogModel(groups.find((group) => group.id === subagentDraft?.provider)?.models ?? [], subagentDraft?.model);
			const subagentChoices = deriveRouteChoices(groups, subagentCatalogModel === void 0 ? subagentRoute : {
				...subagentRoute,
				model: subagentCatalogModel.model.id
			});
			const subagentEfforts = (() => {
				const efforts = (subagentCatalogModel?.model.reasoning?.efforts ?? []).map((effort) => ({
					id: effort.id,
					name: effort.name
				}));
				if (subagentDraft?.reasoningEffort !== void 0 && !efforts.some((option) => option.id === subagentDraft.reasoningEffort)) efforts.push({
					id: subagentDraft.reasoningEffort,
					name: subagentDraft.reasoningEffort
				});
				return efforts;
			})();
			const defaultEffort = routeDefaultEffort(groups, subagentRoute);
			const autoReviewChoices = deriveRouteChoices(groups, autoReviewDraft);
			const autoReviewOn = routePairConfigured(autoReview.value);
			const compactionChoices = deriveRouteChoices(groups, compactionDraft);
			const compactionOn = routePairConfigured(compaction.value);
			/**
			* The policy the engine will be built with, as far as this page can price it.
			*
			* The derivation also merges the official row's own `modelPolicies`, which this page
			* cannot read, so a group's preview stays an estimate that now tracks the headroom
			* this plugin actually writes.
			*/
			const defaultPressure = resolveEnginePolicy(void 0, "", "", wholeWindowPressure);
			const thresholdSummary = (() => {
				const headroom = compactionThresholdDraft?.headroomTokens;
				const budget = compactionThresholdDraft?.maxTokens;
				const effectiveBudget = budget ?? 65536;
				if (compactionThresholdDraft?.auto === true) return props.t("compactionThresholdSummaryAuto").replace("{budget}", String(effectiveBudget));
				if (headroom === void 0 && budget === void 0) return props.t("compactionThresholdOff");
				const effectiveHeadroom = headroom ?? defaultPressure.headroomTokens;
				return props.t("compactionThresholdSummary").replace("{headroom}", String(effectiveHeadroom)).replace("{budget}", String(budget ?? 65536));
			})();
			/** The narrowing switch reads the stored document, so both projections agree. */
			const windowSyncOn = switchSettings.value?.contextWindowSync !== false;
			const titleChoices = deriveRouteChoices(groups, titleDraft);
			const memoryChoices = deriveRouteChoices(groups, memoryDraft);
			const visionChoices = deriveRouteChoices(groups, visionDraft);
			const timelineReportChoices = deriveRouteChoices(groups, timelineReportDraft);
			const memoryCatalogModel = matchCatalogModel(groups.find((group) => group.id === memoryDraft?.provider)?.models ?? [], memoryDraft?.model);
			const memoryEfforts = (() => {
				const efforts = (memoryCatalogModel?.model.reasoning?.efforts ?? []).map((effort) => ({
					id: effort.id,
					name: effort.name
				}));
				const current = memoryDraft?.reasoningEffort;
				if (current !== void 0 && current !== "" && !efforts.some((option) => option.id === current)) efforts.push({
					id: current,
					name: current
				});
				return efforts;
			})();
			const titleOn = routePairConfigured(sessionTitle.value);
			const synced = [
				subagent,
				autoReview,
				compaction,
				sessionTitle
			].every((snapshot) => snapshot.status === "ready");
			const catalogSeed = firstCatalogRoute(groups);
			/**
			* Run one row save with a visible outcome that ALWAYS settles.
			*
			* A stalled write used to latch the page on "保存中…" forever, because `busy`
			* was only cleared by the settling promise. The 30s deadline reports the stall
			* instead; a late result is ignored by the race, so it can never overwrite a
			* newer draft either.
			* @param route - the row whose save is running, for busy and message routing.
			* @param operation - the single fenced write to perform.
			* @returns whether the write was accepted.
			*/
			const run = async (route, operation) => {
				if (busy !== void 0) return false;
				const timeoutMs = 3e4;
				setBusy(route);
				setMessage(void 0);
				let timer;
				try {
					await Promise.race([operation(), new Promise((_resolve, reject) => {
						timer = setTimeout(() => reject(new Error(props.t("saveTimeout"))), timeoutMs);
					})]);
					setMessage({
						route,
						text: props.t("saved")
					});
					return true;
				} catch (error) {
					const raw = error instanceof Error ? error.message : String(error);
					setMessage({
						route,
						text: raw === "settings-rejected" ? props.t("saveRejected") : raw
					});
					return false;
				} finally {
					if (timer !== void 0) clearTimeout(timer);
					setBusy(void 0);
				}
			};
			/**
			* The Auto reviewer's read-only allowlist.
			*
			* An absent stored list means "never configured" and renders the shipped
			* defaults; an explicitly emptied list stays empty. Every write carries both
			* the switch and the entries, so the two can never drift apart on disk.
			*/
			const allowlistView = switchSettings.value === void 0 ? void 0 : deriveAutoReviewAllowlist(switchSettings.value);
			const allowlistTools = allowlistView?.tools ?? DEFAULT_READ_ONLY_TOOLS;
			const allowlistEnabled = allowlistView?.enabled === true;
			const allowlistWritable = switchSettings.status === "ready" && switchSettings.writable;
			const persistAllowlist = (next) => {
				if (busy !== void 0 || !allowlistWritable) return;
				const tools = next.tools.filter((entry) => validateAllowEntry(entry) === "ok");
				run("allowlist", () => props.saveReviewAllowlist({
					enabled: next.enabled,
					tools
				}));
			};
			const setAllowTool = (name, allowed) => {
				if (allowed) {
					if (isAllowedByList(name, allowlistTools)) return;
					persistAllowlist({
						enabled: true,
						tools: [...allowlistTools, name]
					});
					return;
				}
				persistAllowlist({
					enabled: allowlistEnabled,
					tools: allowlistTools.filter((entry) => entry !== name)
				});
			};
			const scanAllowlistTools = () => {
				const scan = props.scanTools;
				if (scan === void 0 || busy !== void 0) return;
				setCatalogState("loading");
				setCatalogView(void 0);
				run("allowlist", async () => {
					const scanned = await scan();
					setCatalogRows(scanned.rows);
					setReviewStatus(scanned.status);
					setCatalogView(scanned.catalogView);
				}).then((accepted) => {
					setCatalogState(accepted ? "ready" : "failed");
				});
			};
			const allowlistQueryText = allowlistQuery.trim().toLowerCase();
			const allowlistIncluded = allowlistTools.map((entry) => ({
				entry,
				source: resolveToolSource(entry)
			})).filter((row) => allowlistQueryText === "" || row.entry.toLowerCase().includes(allowlistQueryText));
			const allowlistAvailable = (catalogRows ?? []).filter((row) => !isAllowedByList(row.name, allowlistTools)).filter((row) => allowlistQueryText === "" || row.name.toLowerCase().includes(allowlistQueryText) || row.sourceLabel.toLowerCase().includes(allowlistQueryText));
			const allowlistConditional = (catalogRows ?? []).filter((row) => row.conditional === true).filter((row) => allowlistQueryText === "" || row.name.toLowerCase().includes(allowlistQueryText) || row.sourceLabel.toLowerCase().includes(allowlistQueryText));
			const allowlistSummaryText = allowlistView === void 0 ? props.t("loading") : allowlistEnabled ? props.t("reviewAllowlistOnSummary").replace("{count}", String(allowlistTools.length)) : props.t("reviewAllowlistOffSummary");
			const saveSubagent = () => {
				if (subagentDraft === void 0 || subagentDraft.mode !== "fixed") return;
				const matched = subagentCatalogModel;
				const provider = (subagentDraft.provider ?? "").trim();
				const model = (matched?.model.id ?? subagentDraft.model ?? "").trim();
				if (provider === "" || model === "") return;
				const nextEffort = subagentDraft.reasoningEffort === "" ? void 0 : subagentDraft.reasoningEffort || matched?.effort;
				run("subagent", () => props.saveSubagent([
					{
						field: "provider",
						value: provider
					},
					{
						field: "model",
						value: model
					},
					{
						field: "reasoningEffort",
						value: nextEffort
					}
				]));
			};
			const persistSubagentEnabled = (enabled) => {
				if (subagentDraft === void 0 || busy !== void 0 || !subagent.writable) return;
				const mode = subagentModeForEnabled(enabled);
				run("subagent", () => props.saveSubagent([{
					field: "mode",
					value: mode
				}])).then((accepted) => {
					if (!accepted) {
						resetSubagent();
						return;
					}
					setSubagentDraft({
						...subagentDraft,
						mode
					});
					setOpen((current) => enabled ? "subagent" : current === "subagent" ? void 0 : current);
				});
			};
			/** Both halves of one pinned capability route, written together in one mutation. */
			const pairOps = (next) => [{
				field: "provider",
				value: next.provider
			}, {
				field: "model",
				value: next.model
			}];
			const saveAutoReview = () => {
				if (autoReviewDraft === void 0 || (autoReviewDraft.provider ?? "").trim() === "" || (autoReviewDraft.model ?? "").trim() === "") return;
				run("autoReview", () => props.saveCapability("autoReview", pairOps(autoReviewDraft)));
			};
			const saveCompaction = () => {
				if (compactionDraft === void 0 || (compactionDraft.provider ?? "").trim() === "" || (compactionDraft.model ?? "").trim() === "") return;
				run("compaction", () => props.saveCapability("compaction", pairOps(compactionDraft)));
			};
			const saveTitle = () => {
				if (titleDraft === void 0 || (titleDraft.provider ?? "").trim() === "" || (titleDraft.model ?? "").trim() === "") return;
				run("sessionTitle", () => props.saveCapability("title", pairOps(titleDraft)));
			};
			/**
			* The reviewer switch: Off unsets both stored fields (follow the session
			* model); On pins the route to the catalog head so the pin takes effect
			* immediately and stays editable below. A failed write reports, never
			* flips silently.
			*/
			const persistAutoReviewEnabled = (enabled) => {
				if (busy !== void 0 || !autoReview.writable || autoReview.value === void 0) return;
				if (!enabled) {
					setOpen((current) => current === "autoReview" ? void 0 : current);
					run("autoReview", () => props.saveCapability("autoReview", [{
						field: "provider",
						value: void 0
					}, {
						field: "model",
						value: void 0
					}]));
					return;
				}
				if (catalogSeed === void 0) return;
				run("autoReview", () => props.saveCapability("autoReview", pairOps(catalogSeed))).then((accepted) => {
					if (!accepted) return;
					setAutoReviewDraft({
						provider: catalogSeed.provider,
						model: catalogSeed.model
					});
					setOpen("autoReview");
				});
			};
			/**
			* The compaction switch: Off unsets both stored fields (official default =
			* the conversation target); On pins the route to the catalog head so the
			* pin takes effect immediately and stays editable below. A failed write
			* reports, never flips silently.
			*/
			const persistCompactionEnabled = (enabled) => {
				if (busy !== void 0 || !compaction.writable || compaction.value === void 0) return;
				if (!enabled) {
					setOpen((current) => current === "compaction" ? void 0 : current);
					run("compaction", () => props.saveCapability("compaction", [{
						field: "provider",
						value: void 0
					}, {
						field: "model",
						value: void 0
					}]));
					return;
				}
				if (catalogSeed === void 0) return;
				run("compaction", () => props.saveCapability("compaction", pairOps(catalogSeed))).then((accepted) => {
					if (!accepted) return;
					setCompactionDraft({
						provider: catalogSeed.provider,
						model: catalogSeed.model
					});
					setOpen("compaction");
				});
			};
			/**
			* The session-title switch: Off unsets both stored fields (naming follows
			* the session's own logged route); On pins the route to the catalog head so
			* the pin takes effect immediately and stays editable below. A failed write
			* reports, never flips silently.
			*/
			const persistTitleEnabled = (enabled) => {
				if (busy !== void 0 || !sessionTitle.writable || sessionTitle.value === void 0) return;
				if (!enabled) {
					setOpen((current) => current === "sessionTitle" ? void 0 : current);
					run("sessionTitle", () => props.saveCapability("title", [{
						field: "provider",
						value: void 0
					}, {
						field: "model",
						value: void 0
					}]));
					return;
				}
				if (catalogSeed === void 0) return;
				run("sessionTitle", () => props.saveCapability("title", pairOps(catalogSeed))).then((accepted) => {
					if (!accepted) return;
					setTitleDraft({
						provider: catalogSeed.provider,
						model: catalogSeed.model
					});
					setOpen("sessionTitle");
				});
			};
			const subagentRole = subagentDraft?.mode === "fixed" && subagentDraft.provider !== void 0 && subagentDraft.provider !== "" ? props.providerRoleOf?.(subagentDraft.provider) : void 0;
			const subagentOn = subagentDraft?.mode === "fixed";
			const subagentSummary = subagentDraft === void 0 ? props.t("loading") : subagentOn ? compact(routeName(groups, subagentRoute), isAgentRole(subagentRole) ? props.t("agentBadge") : void 0, subagentEffortSegment(props.t, subagentCatalogModel, (subagentDraft.reasoningEffort ?? "").trim(), defaultEffort)) : props.t("subagentOff");
			const subagentSwitchDisabled = busy !== void 0 || !subagent.writable || subagentDraft === void 0;
			const autoReviewSwitchDisabled = busy !== void 0 || !autoReview.writable || autoReview.value === void 0 || !autoReviewOn && catalogSeed === void 0;
			const compactionSwitchDisabled = busy !== void 0 || !compaction.writable || compaction.value === void 0 || !compactionOn && catalogSeed === void 0;
			const titleSwitchDisabled = busy !== void 0 || !sessionTitle.writable || sessionTitle.value === void 0 || !titleOn && catalogSeed === void 0;
			const subagentDisabled = subagent.status !== "ready" || !subagent.writable || subagentDraft === void 0 || busy !== void 0 || !subagentOn || (subagentDraft.provider ?? "").trim() === "" || (subagentDraft.model ?? "").trim() === "";
			const autoReviewDisabled = autoReview.status !== "ready" || !autoReview.writable || autoReviewDraft === void 0 || busy !== void 0 || !autoReviewOn || (autoReviewDraft.provider ?? "").trim() === "" || (autoReviewDraft.model ?? "").trim() === "";
			const compactionDisabled = compaction.status !== "ready" || !compaction.writable || compactionDraft === void 0 || busy !== void 0 || !compactionOn || (compactionDraft.provider ?? "").trim() === "" || (compactionDraft.model ?? "").trim() === "";
			const titleDisabled = sessionTitle.status !== "ready" || !sessionTitle.writable || titleDraft === void 0 || busy !== void 0 || !titleOn || (titleDraft.provider ?? "").trim() === "" || (titleDraft.model ?? "").trim() === "";
			const configuredGroupCount = Object.keys(providerGroups).length;
			const groupControlsDisabled = busy !== void 0 || switchSettings.status !== "ready" || !switchSettings.writable;
			const groupProviderChoices$1 = groupProviderChoices(groups, Object.keys(providerGroups), groupProvider === "" ? void 0 : groupProvider).map((choice) => groupOf(providerGroups, choice.id) === void 0 ? choice : {
				...choice,
				name: choice.name + " ✓"
			});
			const groupCompaction = groupDraft === void 0 ? void 0 : draftPair(groupDraft.compactProvider, groupDraft.compactModel);
			const groupAutoReview = groupDraft === void 0 ? void 0 : draftPair(groupDraft.autoReviewProvider, groupDraft.autoReviewModel);
			const groupTitle = groupDraft === void 0 ? void 0 : draftPair(groupDraft.titleProvider, groupDraft.titleModel);
			const groupMemory = groupDraft === void 0 ? void 0 : draftPair(groupDraft.memoryProvider, groupDraft.memoryModel);
			const groupVision = groupDraft === void 0 ? void 0 : draftPair(groupDraft.visionProvider, groupDraft.visionModel);
			const groupSubagent = groupDraft === void 0 ? void 0 : draftPair(groupDraft.subagentProvider, groupDraft.subagentModel);
			const groupTimelineReport = groupDraft === void 0 ? void 0 : draftPair(groupDraft.timelineReportProvider, groupDraft.timelineReportModel);
			const groupCompactionChoices = deriveRouteChoices(groups, groupCompaction);
			const groupAutoReviewChoices = deriveRouteChoices(groups, groupAutoReview);
			const groupTitleChoices = deriveRouteChoices(groups, groupTitle);
			const groupMemoryChoices = deriveRouteChoices(groups, groupMemory);
			const groupVisionChoices = deriveRouteChoices(groups, groupVision);
			const groupSubagentChoices = deriveRouteChoices(groups, groupSubagent);
			const groupTimelineReportChoices = deriveRouteChoices(groups, groupTimelineReport);
			const groupMemoryCatalogModel = matchCatalogModel(groups.find((group) => group.id === groupDraft?.memoryProvider)?.models ?? [], groupDraft?.memoryModel ?? "");
			const groupMemoryEfforts = (() => {
				const efforts = (groupMemoryCatalogModel?.model.reasoning?.efforts ?? []).map((effort) => ({
					id: effort.id,
					name: effort.name
				}));
				const current = groupDraft?.memoryReasoningEffort;
				if (current !== void 0 && current !== "" && !efforts.some((option) => option.id === current)) efforts.push({
					id: current,
					name: current
				});
				return efforts;
			})();
			const groupSubMatched = matchCatalogModel(groups.find((group) => group.id === (groupDraft?.subagentProvider ?? ""))?.models ?? [], groupDraft?.subagentModel ?? "");
			const groupSubEfforts = (() => {
				const efforts = (groupSubMatched?.model.reasoning?.efforts ?? []).map((effort) => ({
					id: effort.id,
					name: effort.name
				}));
				const current = groupDraft?.subagentReasoningEffort;
				if (current !== void 0 && current !== "" && !efforts.some((option) => option.id === current)) efforts.push({
					id: current,
					name: current
				});
				return efforts;
			})();
			/**
			* Enable a capability row inside a provider group by pinning it: to that
			* capability's live route when one is configured, else to the catalog head.
			*/
			const enableGroupCapability = (kind) => {
				const active = seedGroupFromActive();
				setGroupDraft((draft) => {
					if (draft === void 0) return draft;
					if (kind === "compaction") {
						const provider = active.compactProvider ?? catalogSeed?.provider;
						const model = active.compactModel ?? catalogSeed?.model;
						if (provider === void 0 || model === void 0) return draft;
						return {
							...draft,
							compactProvider: provider,
							compactModel: model
						};
					}
					if (kind === "autoReview") {
						const provider = active.autoReviewProvider ?? catalogSeed?.provider;
						const model = active.autoReviewModel ?? catalogSeed?.model;
						if (provider === void 0 || model === void 0) return draft;
						return {
							...draft,
							autoReviewProvider: provider,
							autoReviewModel: model
						};
					}
					if (kind === "sessionTitle") {
						const provider = active.titleProvider ?? catalogSeed?.provider;
						const model = active.titleModel ?? catalogSeed?.model;
						if (provider === void 0 || model === void 0) return draft;
						return {
							...draft,
							titleProvider: provider,
							titleModel: model
						};
					}
					if (kind === "memory") {
						const provider = active.memoryProvider ?? catalogSeed?.provider;
						const model = active.memoryModel ?? catalogSeed?.model;
						if (provider === void 0 || model === void 0) return draft;
						const effort = active.memoryReasoningEffort;
						return {
							...draft,
							memoryProvider: provider,
							memoryModel: model,
							...effort === void 0 || effort === "" ? {} : { memoryReasoningEffort: effort }
						};
					}
					if (kind === "vision") {
						const provider = active.visionProvider ?? catalogSeed?.provider;
						const model = active.visionModel ?? catalogSeed?.model;
						if (provider === void 0 || model === void 0) return draft;
						return {
							...draft,
							visionProvider: provider,
							visionModel: model
						};
					}
					if (kind === "timelineReport") {
						const provider = timelineReportDraft?.provider ?? catalogSeed?.provider;
						const model = timelineReportDraft?.model ?? catalogSeed?.model;
						if (provider === void 0 || model === void 0) return draft;
						return {
							...draft,
							timelineReportProvider: provider,
							timelineReportModel: model
						};
					}
					const provider = active.subagentProvider ?? catalogSeed?.provider;
					const model = active.subagentModel ?? catalogSeed?.model;
					if (provider === void 0 || model === void 0) return draft;
					const effort = active.subagentProvider !== void 0 ? active.subagentReasoningEffort : catalogSeed?.reasoningEffort;
					return {
						...draft,
						subagentProvider: provider,
						subagentModel: model,
						...effort === void 0 || effort === "" ? {} : { subagentReasoningEffort: effort }
					};
				});
			};
			const disableGroupCapability = (kind) => {
				setGroupDraft((draft) => {
					if (draft === void 0) return draft;
					if (kind === "compaction") return {
						...draft,
						compactProvider: "",
						compactModel: ""
					};
					if (kind === "autoReview") return {
						...draft,
						autoReviewProvider: "",
						autoReviewModel: ""
					};
					if (kind === "sessionTitle") return {
						...draft,
						titleProvider: "",
						titleModel: ""
					};
					if (kind === "memory") return {
						...draft,
						memoryProvider: "",
						memoryModel: "",
						memoryReasoningEffort: ""
					};
					if (kind === "vision") return {
						...draft,
						visionProvider: "",
						visionModel: ""
					};
					if (kind === "timelineReport") return {
						...draft,
						timelineReportProvider: "",
						timelineReportModel: "",
						timelineReportReasoningEffort: ""
					};
					return {
						...draft,
						subagentProvider: "",
						subagentModel: "",
						subagentReasoningEffort: ""
					};
				});
			};
			const saveProviderGroupCard = () => {
				if (groupProvider === "" || groupDraft === void 0) return;
				const provider = groupProvider;
				run("providerGroups", () => props.saveProviderGroup(provider, groupDraft));
			};
			const deleteProviderGroupCard = () => {
				if (groupProvider === "") return;
				run("providerGroups", () => props.saveProviderGroup(groupProvider, void 0));
			};
			/**
			* The memory adapter status line, from the same scan as the vision one: the
			* slow-boot case (live seam unreachable) is now visible without log diving.
			*/
			const memoryStatusRow = reviewStatus?.primeMemory;
			const memoryAdapterStatus = () => {
				if (memoryStatusRow === void 0) return "";
				if (memoryStatusRow.installed && memoryStatusRow.route !== void 0) return props.t("memoryLinked").replace("{route}", memoryStatusRow.route);
				if (memoryStatusRow.routeSkipped === "live-unauthorized") return props.t("memoryLinkedUnauthorized");
				if (memoryStatusRow.routeSkipped === "live-absent") return props.t("memoryLinkedAbsent");
				if (memoryStatusRow.routeSkipped === "live-unavailable") return props.t("memoryLinkedUnavailable");
				if (memoryStatusRow.routeSkipped === "live-rejected" || memoryStatusRow.routeSkipped === "no-seam" || memoryStatusRow.routeSkipped === "no-service") return props.t("memoryLinkedRejected");
				if (memoryStatusRow.routeSkipped === "user-set") return props.t("memoryLinkedUserSet");
				if (memoryStatusRow.routeSkipped === "no-row") return props.t("memoryLinkedMissing");
				return props.t("memoryLinkedUnset");
			};
			/**
			* The vision adapter status line: what the host-side compat row last did.
			* Rendered only when a tool scan has delivered the live adapter state.
			*/
			const visionStatusRow = reviewStatus?.visionRouter;
			const visionAdapterStatus = () => {
				if (visionStatusRow === void 0) return "";
				if (visionStatusRow.installed && visionStatusRow.route !== void 0) return props.t("visionLinked").replace("{route}", visionStatusRow.route);
				if (visionStatusRow.routeSkipped === "no-row") return props.t("visionLinkedMissing");
				if (visionStatusRow.routeSkipped === "rejected") return props.t("visionLinkedRejected");
				return props.t("visionLinkedUnset");
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("main", {
				className: ModelSwitchSettings_module_css_default.section,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h1", {
						className: ModelSwitchSettings_module_css_default.title,
						children: props.t("title")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: ModelSwitchSettings_module_css_default.intro,
						children: props.t("subtitle")
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
						className: ModelSwitchSettings_module_css_default.saved,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("i", { className: ModelSwitchSettings_module_css_default.savedDot }), synced ? props.t("settingsSynced") : props.t("loading")]
					}),
					catalogError === void 0 ? catalogStatus === "loading" && groups.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: ModelSwitchSettings_module_css_default.hint,
						children: props.t("catalogLoading")
					}) : null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
						className: cx(ModelSwitchSettings_module_css_default.hint, ModelSwitchSettings_module_css_default.message),
						children: [
							groups.length === 0 ? catalogError : props.t("catalogUnavailableHint"),
							" ",
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: cx(ModelSwitchSettings_module_css_default.button, ModelSwitchSettings_module_css_default.secondaryButton),
								onClick: reloadCatalog,
								children: props.t("catalogRetry")
							})
						]
					}),
					delegated ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: ModelSwitchSettings_module_css_default.hint,
						children: props.t("auxiliaryDelegatedNote")
					}) : null,
					migrationFailed ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						className: cx(ModelSwitchSettings_module_css_default.hint, ModelSwitchSettings_module_css_default.message),
						children: props.t("auxiliaryMigrationFailed")
					}) : null,
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
						className: ModelSwitchSettings_module_css_default.group,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
							className: ModelSwitchSettings_module_css_default.groupLabel,
							children: props.t("conversationRoutes")
						}), props.capabilities.centralSubagentRouting.available ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(RouteCard, {
							title: props.t("subagent"),
							summary: subagentSummary,
							hint: props.t("subagentHelp"),
							note: groupNote(props.t, groupPins.subagent),
							icon: "subagent",
							open: open === "subagent" && subagentOn,
							onToggle: () => {
								if (subagentOn) toggle("subagent");
							},
							expandable: subagentOn,
							trailing: subagentDraft === void 0 ? void 0 : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(InstantSwitch, {
								checked: subagentOn,
								disabled: subagentSwitchDisabled,
								label: props.t("subagent"),
								onChange: persistSubagentEnabled
							}),
							children: subagentDraft === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								className: ModelSwitchSettings_module_css_default.hint,
								children: props.t("loading")
							}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: ModelSwitchSettings_module_css_default.formGrid,
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
										label: props.t("provider"),
										value: subagentDraft.provider ?? "",
										disabled: busy !== void 0 || !subagent.writable,
										choices: subagentChoices.providers,
										onChange: (provider) => {
											const first = groups.find((group) => group.id === provider)?.models[0];
											setSubagentDraft({
												mode: "fixed",
												...selectRouteModel(groups, provider, first?.id ?? subagentDraft.model ?? "")
											});
										}
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
										label: props.t("model"),
										value: subagentCatalogModel?.model.id ?? subagentDraft.model ?? "",
										disabled: busy !== void 0 || !subagent.writable,
										choices: subagentChoices.models,
										onChange: (model) => {
											setSubagentDraft({
												mode: "fixed",
												...selectRouteModel(groups, subagentDraft.provider ?? "", model)
											});
										}
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
										label: props.t("effort"),
										value: subagentDraft.reasoningEffort || subagentCatalogModel?.effort || "",
										disabled: busy !== void 0 || !subagent.writable,
										choices: subagentEfforts,
										onChange: (effort) => {
											const matched = subagentCatalogModel;
											setSubagentDraft({
												...subagentDraft,
												...matched?.model.id === void 0 ? {} : { model: matched.model.id },
												reasoningEffort: effort
											});
										}
									})
								]
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Actions, {
								t: props.t,
								busy: busy === "subagent",
								disabled: subagentDisabled,
								...message?.route === "subagent" ? { message: message.text } : {},
								onCancel: () => {
									resetSubagent();
									setMessage(void 0);
								},
								onSave: saveSubagent
							})] })
						}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(RouteCard, {
							title: props.t("subagent"),
							summary: unavailable("centralSubagentRouting"),
							icon: "subagent",
							open: false,
							onToggle: () => {},
							disabled: true,
							badge: props.t("unavailable"),
							badgeWarn: true
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
						className: ModelSwitchSettings_module_css_default.group,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
								className: ModelSwitchSettings_module_css_default.groupLabel,
								children: props.t("capabilityRoutes")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(RouteCard, {
								withheld: delegated,
								title: props.t("autoReview"),
								summary: autoReviewDraft === void 0 ? props.t("loading") : autoReviewOn ? routeName(groups, autoReviewDraft) : props.t("autoReviewFollow"),
								hint: props.t("autoReviewHelp"),
								note: groupNote(props.t, groupPins.autoReview),
								icon: "autoReview",
								open: open === "autoReview" && autoReviewOn,
								onToggle: () => {
									if (autoReviewOn) toggle("autoReview");
								},
								expandable: autoReviewOn,
								trailing: autoReviewDraft === void 0 ? void 0 : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(InstantSwitch, {
									checked: autoReviewOn,
									disabled: autoReviewSwitchDisabled,
									label: props.t("autoReview"),
									onChange: persistAutoReviewEnabled
								}),
								children: autoReviewDraft === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: ModelSwitchSettings_module_css_default.hint,
									children: props.t("loading")
								}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: ModelSwitchSettings_module_css_default.hint,
										children: props.t(props.capabilities.autoReview?.available ?? true ? "autoReviewTakeoverNote" : "autoReviewTakeoverWarning")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: ModelSwitchSettings_module_css_default.hint,
										children: props.t("autoReviewRouteHelp")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.formGrid,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
											label: props.t("provider"),
											value: autoReviewDraft.provider ?? "",
											disabled: busy !== void 0 || !autoReview.writable,
											choices: autoReviewChoices.providers,
											onChange: (provider) => {
												const first = groups.find((group) => group.id === provider)?.models[0];
												setAutoReviewDraft({
													provider,
													...first === void 0 ? {} : { model: first.id }
												});
											}
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
											label: props.t("model"),
											value: autoReviewDraft.model ?? "",
											disabled: busy !== void 0 || !autoReview.writable,
											choices: autoReviewChoices.models,
											onChange: (model) => {
												setAutoReviewDraft({
													...autoReviewDraft,
													model
												});
											}
										})]
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Actions, {
										t: props.t,
										busy: busy === "autoReview",
										disabled: autoReviewDisabled,
										...message?.route === "autoReview" ? { message: message.text } : {},
										onCancel: () => {
											resetAutoReview();
											setMessage(void 0);
										},
										onSave: saveAutoReview
									})
								] })
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(RouteCard, {
								title: props.t("compaction"),
								summary: compactionDraft === void 0 ? props.t("loading") : compactionOn ? routeName(groups, compactionDraft) : props.t("compactionFollow"),
								hint: props.t("compactionHelp"),
								note: groupNote(props.t, groupPins.compaction),
								icon: "compaction",
								open: open === "compaction" && compactionOn,
								onToggle: () => {
									if (compactionOn) toggle("compaction");
								},
								expandable: compactionOn,
								trailing: compactionDraft === void 0 ? void 0 : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(InstantSwitch, {
									checked: compactionOn,
									disabled: compactionSwitchDisabled,
									label: props.t("compaction"),
									onChange: persistCompactionEnabled
								}),
								children: compactionDraft === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: ModelSwitchSettings_module_css_default.hint,
									children: props.t("loading")
								}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: ModelSwitchSettings_module_css_default.hint,
										children: props.t("compactionRouteHelp")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.formGrid,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
											label: props.t("provider"),
											value: compactionDraft.provider ?? "",
											disabled: busy !== void 0 || !compaction.writable,
											choices: compactionChoices.providers,
											onChange: (provider) => {
												const first = groups.find((group) => group.id === provider)?.models[0];
												setCompactionDraft({
													provider,
													...first === void 0 ? {} : { model: first.id }
												});
											}
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
											label: props.t("model"),
											value: compactionDraft.model ?? "",
											disabled: busy !== void 0 || !compaction.writable,
											choices: compactionChoices.models,
											onChange: (model) => {
												setCompactionDraft({
													...compactionDraft,
													model
												});
											}
										})]
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Actions, {
										t: props.t,
										busy: busy === "compaction",
										disabled: compactionDisabled,
										...message?.route === "compaction" ? { message: message.text } : {},
										onCancel: () => {
											resetCompaction();
											setMessage(void 0);
										},
										onSave: saveCompaction
									})
								] })
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(RouteCard, {
								title: props.t("compactionThreshold"),
								summary: thresholdSummary,
								hint: props.t(wholeWindowPressure ? "compactionThresholdHelpRC1" : "compactionThresholdHelp"),
								icon: "compaction",
								open: open === "compactionThreshold",
								onToggle: () => {
									toggle("compactionThreshold");
								},
								children: compactionThresholdDraft === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: ModelSwitchSettings_module_css_default.hint,
									children: props.t("loading")
								}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.rowCard,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: ModelSwitchSettings_module_css_default.rowCopy,
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: ModelSwitchSettings_module_css_default.rowTitle,
												children: props.t("compactionThresholdAuto")
											}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
												className: ModelSwitchSettings_module_css_default.hint,
												children: props.t("compactionThresholdAutoHelp")
											})]
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(InstantSwitch, {
											checked: compactionThresholdDraft.auto === true,
											disabled: busy !== void 0 || !compactionThreshold.writable,
											label: props.t("compactionThresholdAuto"),
											onChange: (value) => {
												setCompactionThresholdDraft({
													...compactionThresholdDraft,
													auto: value ? true : void 0
												});
											}
										})]
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.formGrid,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
											label: props.t("compactionThresholdHeadroom"),
											value: String(compactionThresholdDraft.headroomTokens ?? defaultPressure.headroomTokens),
											disabled: busy !== void 0 || !compactionThreshold.writable || compactionThresholdDraft.auto === true,
											choices: HEADROOM_CHOICES,
											onChange: (value) => {
												const next = Number(value);
												setCompactionThresholdDraft({
													...compactionThresholdDraft,
													headroomTokens: Number.isFinite(next) && next > 0 ? next : void 0
												});
											}
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
											label: props.t("compactionThresholdBudget"),
											value: compactionThresholdDraft.maxTokens === void 0 ? "" : String(compactionThresholdDraft.maxTokens),
											disabled: busy !== void 0 || !compactionThreshold.writable,
											choices: SUMMARY_BUDGET_CHOICES,
											emptyLabel: props.t("compactionThresholdFollow"),
											onChange: (value) => {
												const next = Number(value);
												setCompactionThresholdDraft({
													...compactionThresholdDraft,
													maxTokens: value === "" || !Number.isFinite(next) || next <= 0 ? void 0 : next
												});
											}
										})]
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: ModelSwitchSettings_module_css_default.hint,
										children: props.t("compactionThresholdEffective")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Actions, {
										t: props.t,
										busy: busy === "compactionThreshold",
										disabled: busy !== void 0 || !compactionThreshold.writable,
										...message?.route === "compactionThreshold" ? { message: message.text } : {},
										onCancel: () => {
											resetCompactionThreshold();
											setMessage(void 0);
										},
										onSave: () => {
											run("compactionThreshold", () => props.saveCompactionThreshold([
												{
													field: "headroomTokens",
													value: writableTokens(compactionThresholdDraft.headroomTokens, 1024)
												},
												{
													field: "auto",
													value: compactionThresholdDraft.auto === true
												},
												{
													field: "maxTokens",
													value: writableTokens(compactionThresholdDraft.maxTokens, 256)
												}
											]));
										}
									})
								] })
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(RouteCard, {
								title: props.t("windowSync"),
								summary: windowSyncOn ? props.t("windowSyncOn") : props.t("windowSyncOff"),
								hint: props.t("windowSyncHelp"),
								icon: "compaction",
								open: open === "windowSync",
								onToggle: () => {
									toggle("windowSync");
								},
								trailing: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(InstantSwitch, {
									checked: windowSyncOn,
									disabled: busy !== void 0 || !switchSettings.writable,
									label: props.t("windowSync"),
									onChange: (value) => {
										run("windowSync", () => props.setContextWindowSync(value));
									}
								}),
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: ModelSwitchSettings_module_css_default.hint,
									children: props.t("windowSyncHelp")
								})
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(RouteCard, {
								withheld: delegated,
								title: props.t("sessionTitle"),
								summary: titleDraft === void 0 ? props.t("loading") : titleOn ? routeName(groups, titleDraft) : props.t("titleFollow"),
								hint: props.t("titleHelp"),
								note: groupNote(props.t, groupPins.title),
								icon: "sessionTitle",
								open: open === "sessionTitle" && titleOn,
								onToggle: () => {
									if (titleOn) toggle("sessionTitle");
								},
								expandable: titleOn,
								trailing: titleDraft === void 0 ? void 0 : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(InstantSwitch, {
									checked: titleOn,
									disabled: titleSwitchDisabled,
									label: props.t("sessionTitle"),
									onChange: persistTitleEnabled
								}),
								children: titleDraft === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: ModelSwitchSettings_module_css_default.hint,
									children: props.t("loading")
								}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: ModelSwitchSettings_module_css_default.hint,
										children: props.t("titleRouteHelp")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.formGrid,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
											label: props.t("provider"),
											value: titleDraft.provider ?? "",
											disabled: busy !== void 0 || !sessionTitle.writable,
											choices: titleChoices.providers,
											onChange: (provider) => {
												const first = groups.find((group) => group.id === provider)?.models[0];
												setTitleDraft({
													provider,
													...first === void 0 ? {} : { model: first.id }
												});
											}
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
											label: props.t("model"),
											value: titleDraft.model ?? "",
											disabled: busy !== void 0 || !sessionTitle.writable,
											choices: titleChoices.models,
											onChange: (model) => {
												setTitleDraft({
													...titleDraft,
													model
												});
											}
										})]
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Actions, {
										t: props.t,
										busy: busy === "sessionTitle",
										disabled: titleDisabled,
										...message?.route === "sessionTitle" ? { message: message.text } : {},
										onCancel: () => {
											resetTitle();
											setMessage(void 0);
										},
										onSave: saveTitle
									})
								] })
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(RouteCard, {
								title: props.t("memory"),
								summary: memoryDraft === void 0 ? props.t("loading") : routePairConfigured(memoryDraft) ? routeName(groups, memoryDraft) : props.t("memoryFollow"),
								hint: props.t("memoryHelp"),
								note: groupNote(props.t, groupPins.memory),
								icon: "memory",
								open: open === "memory",
								onToggle: () => {
									toggle("memory");
								},
								children: memoryDraft === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: ModelSwitchSettings_module_css_default.hint,
									children: props.t("loading")
								}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: ModelSwitchSettings_module_css_default.hint,
										children: props.t("memoryRouteHelp")
									}),
									reviewStatus?.primeMemory === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: ModelSwitchSettings_module_css_default.hint,
										children: memoryAdapterStatus()
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.formGrid,
										children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
												label: props.t("provider"),
												value: memoryDraft.provider ?? "",
												disabled: busy !== void 0 || !memory.writable,
												choices: memoryChoices.providers,
												onChange: (provider) => {
													const first = groups.find((group) => group.id === provider)?.models[0];
													setMemoryDraft({
														provider,
														...first === void 0 ? {} : { model: first.id }
													});
												}
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
												label: props.t("model"),
												value: memoryDraft.model ?? "",
												disabled: busy !== void 0 || !memory.writable,
												choices: memoryChoices.models,
												onChange: (model) => {
													setMemoryDraft({
														...memoryDraft,
														model
													});
												}
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
												label: props.t("memoryEffort"),
												value: memoryDraft.reasoningEffort ?? "",
												disabled: busy !== void 0 || !memory.writable,
												choices: memoryEfforts,
												emptyLabel: props.t("effortAuto"),
												onChange: (effort) => {
													setMemoryDraft({
														...memoryDraft,
														reasoningEffort: effort
													});
												}
											})
										]
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Actions, {
										t: props.t,
										busy: busy === "memory",
										disabled: busy !== void 0 || !memory.writable,
										...message?.route === "memory" ? { message: message.text } : {},
										onCancel: () => {
											resetMemory();
											setMessage(void 0);
										},
										onSave: () => {
											const effort = (memoryDraft.reasoningEffort ?? "").trim();
											run("memory", () => props.saveMemory([...pairOps(memoryDraft), {
												field: "reasoningEffort",
												value: effort === "" ? void 0 : effort
											}]));
										}
									})
								] })
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(RouteCard, {
								title: props.t("vision"),
								summary: visionDraft === void 0 ? props.t("loading") : routePairConfigured(visionDraft) ? routeName(groups, visionDraft) : props.t("visionFollow"),
								hint: props.t("visionHelp"),
								note: groupNote(props.t, groupPins.vision),
								icon: "vision",
								open: open === "vision",
								onToggle: () => {
									toggle("vision");
								},
								children: visionDraft === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: ModelSwitchSettings_module_css_default.hint,
									children: props.t("loading")
								}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: ModelSwitchSettings_module_css_default.hint,
										children: props.t("visionRouteHelp")
									}),
									reviewStatus?.visionRouter === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: ModelSwitchSettings_module_css_default.hint,
										children: visionAdapterStatus()
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.formGrid,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
											label: props.t("provider"),
											value: visionDraft.provider ?? "",
											disabled: busy !== void 0 || !vision.writable,
											choices: visionChoices.providers,
											onChange: (provider) => {
												const first = groups.find((group) => group.id === provider)?.models[0];
												setVisionDraft({
													provider,
													...first === void 0 ? {} : { model: first.id }
												});
											}
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
											label: props.t("model"),
											value: visionDraft.model ?? "",
											disabled: busy !== void 0 || !vision.writable,
											choices: visionChoices.models,
											onChange: (model) => {
												setVisionDraft({
													...visionDraft,
													model
												});
											}
										})]
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Actions, {
										t: props.t,
										busy: busy === "vision",
										disabled: busy !== void 0 || !vision.writable,
										...message?.route === "vision" ? { message: message.text } : {},
										onCancel: () => {
											resetVision();
											setMessage(void 0);
										},
										onSave: () => {
											run("vision", () => props.saveCapability("vision", pairOps(visionDraft)));
										}
									})
								] })
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)(RouteCard, {
								withheld: delegated,
								title: props.t("timelineReport"),
								summary: timelineReportDraft === void 0 ? props.t("loading") : compact(routePairConfigured(timelineReportDraft) ? routeName(groups, timelineReportDraft) : props.t("timelineReportFollow"), props.t("timelineReportBudgetSummary").replace("{tokens}", String(reportBudgetOf(timelineReportDraft)))),
								hint: props.t("timelineReportHelp"),
								note: groupNote(props.t, groupPins.timelineReport),
								icon: "timelineReport",
								open: open === "timelineReport",
								onToggle: () => {
									toggle("timelineReport");
								},
								children: timelineReportDraft === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: ModelSwitchSettings_module_css_default.hint,
									children: props.t("loading")
								}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: ModelSwitchSettings_module_css_default.hint,
										children: props.t("timelineReportRouteHelp")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: ModelSwitchSettings_module_css_default.hint,
										children: props.t("timelineReportRouteOnly")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: ModelSwitchSettings_module_css_default.hint,
										children: props.t("timelineReportBudgetHelp")
									}),
									reviewStatus?.timelineReport === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: ModelSwitchSettings_module_css_default.statusLine,
										children: props.t("timelineReportBudgetUnreported").replace("{tokens}", String(reportBudgetOf(timelineReportDraft)))
									}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: ModelSwitchSettings_module_css_default.statusLine,
										children: (() => {
											const status = reviewStatus.timelineReport;
											return status.installed && status.maxTokens !== void 0 ? props.t("timelineReportBudgetArmed").replace("{tokens}", String(status.maxTokens)) : props.t("timelineReportBudgetIdle").replace("{reason}", status.routeSkipped ?? "no-row");
										})()
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.formGrid,
										children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
												label: props.t("provider"),
												value: timelineReportDraft.provider ?? "",
												disabled: busy !== void 0 || !timelineReport.writable,
												choices: timelineReportChoices.providers,
												onChange: (provider) => {
													const first = groups.find((group) => group.id === provider)?.models[0];
													setTimelineReportDraft({
														provider,
														...first === void 0 ? {} : { model: first.id }
													});
												}
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
												label: props.t("model"),
												value: timelineReportDraft.model ?? "",
												disabled: busy !== void 0 || !timelineReport.writable,
												choices: timelineReportChoices.models,
												onChange: (model) => {
													setTimelineReportDraft({
														...timelineReportDraft,
														model
													});
												}
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
												label: props.t("timelineReportBudget"),
												value: String(reportBudgetOf(timelineReportDraft)),
												disabled: busy !== void 0 || !timelineReport.writable,
												choices: REPORT_BUDGET_CHOICES,
												onChange: (value) => {
													const next = Number(value);
													setTimelineReportDraft({
														...timelineReportDraft,
														maxTokens: Number.isFinite(next) && next > 0 ? next : REPORT_BUDGET_TARGET
													});
												}
											})
										]
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Actions, {
										t: props.t,
										busy: busy === "timelineReport",
										disabled: busy !== void 0 || !timelineReport.writable,
										...message?.route === "timelineReport" ? { message: message.text } : {},
										onCancel: () => {
											resetTimelineReport();
											setMessage(void 0);
										},
										onSave: () => {
											const budget = timelineReportDraft.maxTokens;
											run("timelineReport", () => props.saveTimelineReport([...pairOps(timelineReportDraft), {
												field: "maxTokens",
												value: budget === void 0 || budget === 0 ? void 0 : budget
											}]));
										}
									})
								] })
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
						className: ModelSwitchSettings_module_css_default.group,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
							className: ModelSwitchSettings_module_css_default.groupLabel,
							children: props.t("reviewAllowlistGroup")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(RouteCard, {
							title: props.t("reviewAllowlist"),
							summary: allowlistSummaryText,
							hint: props.t("reviewAllowlistHelp"),
							icon: "autoReview",
							open: open === "allowlist",
							onToggle: () => {
								toggle("allowlist");
							},
							...allowlistEnabled ? { badge: props.t("reviewAllowlistBadge") } : {},
							trailing: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(InstantSwitch, {
								checked: allowlistEnabled,
								disabled: busy !== void 0 || !allowlistWritable,
								label: props.t("reviewAllowlist"),
								onChange: (value) => {
									persistAllowlist({
										enabled: value,
										tools: allowlistTools
									});
								}
							}),
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: ModelSwitchSettings_module_css_default.hint,
									children: props.t("reviewAllowlistNote")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: ModelSwitchSettings_module_css_default.allowToolbar,
									children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
											className: ModelSwitchSettings_module_css_default.input,
											type: "search",
											value: allowlistQuery,
											placeholder: props.t("reviewAllowlistSearch"),
											onChange: (event) => {
												setAllowlistQuery(event.target.value);
											}
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: cx(ModelSwitchSettings_module_css_default.button, ModelSwitchSettings_module_css_default.secondaryButton),
											disabled: busy !== void 0 || props.scanTools === void 0 || catalogState === "loading",
											onClick: scanAllowlistTools,
											children: catalogState === "loading" ? props.t("reviewAllowlistScanning") : props.t("reviewAllowlistScan")
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: cx(ModelSwitchSettings_module_css_default.button, ModelSwitchSettings_module_css_default.secondaryButton),
											disabled: busy !== void 0 || !allowlistWritable,
											onClick: () => {
												persistAllowlist({
													enabled: allowlistEnabled,
													tools: [...DEFAULT_READ_ONLY_TOOLS]
												});
											},
											children: props.t("reviewAllowlistReset")
										})
									]
								}),
								message?.route === "allowlist" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: cx(ModelSwitchSettings_module_css_default.hint, ModelSwitchSettings_module_css_default.message),
									children: message.text
								}) : null,
								reviewStatus === void 0 || reviewStatus.skippedReadOnly === 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: ModelSwitchSettings_module_css_default.hint,
									children: props.t("reviewAllowlistSkipped").replace("{count}", String(reviewStatus.skippedReadOnly))
								}),
								reviewStatus === void 0 || !allowlistEnabled ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: ModelSwitchSettings_module_css_default.hint,
									"data-field": "reviewAllowlistEffect",
									children: reviewStatus.held ? props.t("reviewAllowlistEffectivePlugin") : reviewStatus.readOnlyFilter === "official" ? props.t("reviewAllowlistEffectiveOfficial") : props.t("reviewAllowlistEffectiveUnavailable")
								}),
								reviewStatus === void 0 || reviewStatus.ptcState === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: ModelSwitchSettings_module_css_default.hint,
									"data-field": "ptcExemptionStatus",
									children: reviewStatus.ptcState === "active" ? (allowlistEnabled ? props.t("reviewPtcStatusActive") : props.t("reviewPtcStatusOff")).replace("{reason}", reviewStatus.ptcReason ?? "disabled-by-switch").replace("{skipped}", String(reviewStatus.skippedPtc ?? 0)).replace("{blocked}", String(reviewStatus.ptcBlockedInner ?? 0)).replace("{resets}", String(reviewStatus.ptcTrustResets ?? 0)) : props.t("reviewPtcStatusUnsupported").replace("{reason}", reviewStatus.ptcReason ?? "unsupported").replace("{skipped}", String(reviewStatus.skippedPtc ?? 0))
								}),
								reviewStatus?.automode === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: ModelSwitchSettings_module_css_default.hint,
									children: props.t("reviewAutomodeLinked").replace("{route}", reviewStatus.automode.route ?? (reviewStatus.automode.routeSkipped === "user-set" ? props.t("reviewAutomodeRouteOwn") : props.t("reviewAutomodeRouteUnset"))).replace("{added}", String(reviewStatus.automode.added)).replace("{skipped}", String(reviewStatus.automode.skipped))
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
									className: ModelSwitchSettings_module_css_default.allowList,
									children: allowlistIncluded.map((row) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
										className: ModelSwitchSettings_module_css_default.allowRow,
										children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
												className: ModelSwitchSettings_module_css_default.allowLabel,
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
													type: "checkbox",
													checked: true,
													readOnly: true
												}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
													className: ModelSwitchSettings_module_css_default.allowName,
													children: row.entry
												})]
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
												className: ModelSwitchSettings_module_css_default.allowSource,
												children: [row.source.label, row.source.repo === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
													className: ModelSwitchSettings_module_css_default.allowDot,
													children: "·"
												}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("a", {
													className: ModelSwitchSettings_module_css_default.allowRepo,
													href: row.source.repo,
													target: "_blank",
													rel: "noreferrer",
													children: props.t("reviewAllowlistRepo")
												})] })]
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
												type: "button",
												className: cx(ModelSwitchSettings_module_css_default.button, ModelSwitchSettings_module_css_default.secondaryButton),
												disabled: busy !== void 0 || !allowlistWritable,
												onClick: () => {
													setAllowTool(row.entry, false);
												},
												children: props.t("reviewAllowlistRemove")
											})
										]
									}, row.entry))
								}),
								allowlistConditional.length === 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
									className: ModelSwitchSettings_module_css_default.allowList,
									children: allowlistConditional.map((row) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
										className: ModelSwitchSettings_module_css_default.allowRow,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
											className: ModelSwitchSettings_module_css_default.allowLabel,
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
												type: "checkbox",
												checked: true,
												readOnly: true
											}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("code", {
												className: ModelSwitchSettings_module_css_default.allowName,
												children: [row.name, props.t("reviewAllowlistConditional")]
											})]
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: ModelSwitchSettings_module_css_default.allowSource,
											children: row.sourceLabel
										})]
									}, row.name))
								}),
								allowlistIncluded.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: ModelSwitchSettings_module_css_default.hint,
									children: props.t("reviewAllowlistNone")
								}) : null,
								allowlistAvailable.length === 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: ModelSwitchSettings_module_css_default.hint,
									children: props.t("reviewAllowlistAvailable")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("ul", {
									className: ModelSwitchSettings_module_css_default.allowList,
									children: allowlistAvailable.map((row) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("li", {
										className: ModelSwitchSettings_module_css_default.allowRow,
										children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("label", {
												className: ModelSwitchSettings_module_css_default.allowLabel,
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
													type: "checkbox",
													checked: false,
													readOnly: true
												}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
													className: ModelSwitchSettings_module_css_default.allowName,
													children: row.name
												})]
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
												className: ModelSwitchSettings_module_css_default.allowSource,
												children: [row.sourceLabel, row.repo === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
													className: ModelSwitchSettings_module_css_default.allowDot,
													children: "·"
												}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("a", {
													className: ModelSwitchSettings_module_css_default.allowRepo,
													href: row.repo,
													target: "_blank",
													rel: "noreferrer",
													children: props.t("reviewAllowlistRepo")
												})] })]
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
												type: "button",
												className: cx(ModelSwitchSettings_module_css_default.button, ModelSwitchSettings_module_css_default.secondaryButton),
												disabled: busy !== void 0 || !allowlistWritable,
												onClick: () => {
													setAllowTool(row.name, true);
												},
												children: props.t("reviewAllowlistAdd")
											})
										]
									}, row.name))
								})] }),
								catalogState === "failed" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: cx(ModelSwitchSettings_module_css_default.hint, ModelSwitchSettings_module_css_default.message),
									children: props.t("reviewAllowlistScanFailed")
								}) : null,
								catalogState === "ready" && catalogView === "program-only" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: cx(ModelSwitchSettings_module_css_default.hint, ModelSwitchSettings_module_css_default.message),
									children: props.t("reviewAllowlistProgramOnly")
								}) : null,
								catalogState === "ready" && catalogView === "unavailable" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: cx(ModelSwitchSettings_module_css_default.hint, ModelSwitchSettings_module_css_default.message),
									children: props.t("reviewAllowlistCatalogUnavailable")
								}) : null
							]
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ConfigGroupsCard, {
						t: props.t,
						catalog: groups,
						groups: configGroups,
						defaultGroupId: switchSettings.value?.defaultConfigGroupId?.trim() ?? "",
						onDefault: async (groupId) => {
							setConfigGroupBusy(true);
							setConfigGroupMessage(void 0);
							try {
								await props.setDefaultConfigGroup(groupId);
								setConfigGroupMessage(props.t("saved"));
							} catch {
								setConfigGroupMessage(props.t("saveRejected"));
							} finally {
								setConfigGroupBusy(false);
							}
						},
						enabled: switchSettings.value?.configGroupsEnabled !== false,
						disabled: busy !== void 0 || switchSettings.status !== "ready" || !switchSettings.writable,
						busy: configGroupBusy,
						delegated,
						...configGroupMessage === void 0 ? {} : { message: configGroupMessage },
						onSave: async (groupId, group) => {
							setConfigGroupBusy(true);
							setConfigGroupMessage(void 0);
							try {
								await props.saveConfigGroup(groupId, group);
								setConfigGroupMessage(props.t("saved"));
							} catch {
								setConfigGroupMessage(props.t("saveRejected"));
							} finally {
								setConfigGroupBusy(false);
							}
						},
						onDraftDropped: () => {
							setConfigGroupMessage(props.t("configGroupsDraftDropped"));
						},
						onToggleEnabled: async (enabled) => {
							setConfigGroupBusy(true);
							setConfigGroupMessage(void 0);
							try {
								await props.setConfigGroupsEnabled(enabled);
								setConfigGroupMessage(props.t("saved"));
							} catch {
								setConfigGroupMessage(props.t("saveRejected"));
							} finally {
								setConfigGroupBusy(false);
							}
						}
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
						className: ModelSwitchSettings_module_css_default.group,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
							className: ModelSwitchSettings_module_css_default.groupLabel,
							children: props.t("providerGroups")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(RouteCard, {
							title: props.t("providerGroupsCard"),
							summary: props.t("providerGroupsSummary"),
							hint: props.t("providerGroupsHelp"),
							icon: "providerGroups",
							open: open === "providerGroups",
							onToggle: () => {
								toggle("providerGroups");
							},
							...configuredGroupCount > 0 ? { badge: String(configuredGroupCount) } : {},
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: ModelSwitchSettings_module_css_default.hint,
									children: props.t("providerGroupsBodyHelp")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: ModelSwitchSettings_module_css_default.formGrid,
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
										label: props.t("provider"),
										value: groupProvider,
										disabled: groupControlsDisabled,
										choices: groupProviderChoices$1,
										onChange: (next) => {
											setGroupProvider(next);
										}
									})
								}),
								groupProvider === "" || groupDraft === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: ModelSwitchSettings_module_css_default.hint,
									children: props.t("providerGroupPick")
								}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
									!delegated ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.rowCard,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: ModelSwitchSettings_module_css_default.rowCopy,
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: ModelSwitchSettings_module_css_default.rowTitle,
												children: props.t("autoReview")
											}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
												className: ModelSwitchSettings_module_css_default.hint,
												children: groupAutoReview === void 0 ? props.t("autoReviewFollow") : routeName(groups, groupAutoReview)
											})]
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(InstantSwitch, {
											checked: groupAutoReview !== void 0,
											disabled: groupControlsDisabled || groupAutoReview === void 0 && catalogSeed === void 0 && !autoReviewOn,
											label: props.t("autoReview"),
											onChange: (value) => {
												if (value) enableGroupCapability("autoReview");
												else disableGroupCapability("autoReview");
											}
										})]
									}), groupAutoReview === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.formGrid,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
											label: props.t("provider"),
											value: groupAutoReview.provider,
											disabled: groupControlsDisabled,
											choices: groupAutoReviewChoices.providers,
											onChange: (provider) => {
												const first = groups.find((item) => item.id === provider)?.models[0];
												setGroupDraft((draft) => draft === void 0 ? draft : {
													...draft,
													autoReviewProvider: provider,
													autoReviewModel: first?.id ?? ""
												});
											}
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
											label: props.t("model"),
											value: groupAutoReview.model,
											disabled: groupControlsDisabled,
											choices: groupAutoReviewChoices.models,
											onChange: (model) => {
												setGroupDraft((draft) => draft === void 0 ? draft : {
													...draft,
													autoReviewModel: model
												});
											}
										})]
									})] }) : null,
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.rowCard,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: ModelSwitchSettings_module_css_default.rowCopy,
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: ModelSwitchSettings_module_css_default.rowTitle,
												children: props.t("compaction")
											}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
												className: ModelSwitchSettings_module_css_default.hint,
												children: groupCompaction === void 0 ? props.t("compactionFollow") : routeName(groups, groupCompaction)
											})]
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(InstantSwitch, {
											checked: groupCompaction !== void 0,
											disabled: groupControlsDisabled || groupCompaction === void 0 && catalogSeed === void 0 && !compactionOn,
											label: props.t("compaction"),
											onChange: (value) => {
												if (value) enableGroupCapability("compaction");
												else disableGroupCapability("compaction");
											}
										})]
									}),
									groupCompaction === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.formGrid,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
											label: props.t("provider"),
											value: groupCompaction.provider,
											disabled: groupControlsDisabled,
											choices: groupCompactionChoices.providers,
											onChange: (provider) => {
												const first = groups.find((item) => item.id === provider)?.models[0];
												setGroupDraft((draft) => draft === void 0 ? draft : {
													...draft,
													compactProvider: provider,
													compactModel: first?.id ?? ""
												});
											}
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
											label: props.t("model"),
											value: groupCompaction.model,
											disabled: groupControlsDisabled,
											choices: groupCompactionChoices.models,
											onChange: (model) => {
												setGroupDraft((draft) => draft === void 0 ? draft : {
													...draft,
													compactModel: model
												});
											}
										})]
									}),
									!delegated ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.rowCard,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: ModelSwitchSettings_module_css_default.rowCopy,
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: ModelSwitchSettings_module_css_default.rowTitle,
												children: props.t("sessionTitle")
											}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
												className: ModelSwitchSettings_module_css_default.hint,
												children: groupTitle === void 0 ? props.t("titleFollow") : routeName(groups, groupTitle)
											})]
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(InstantSwitch, {
											checked: groupTitle !== void 0,
											disabled: groupControlsDisabled || groupTitle === void 0 && catalogSeed === void 0 && !titleOn,
											label: props.t("sessionTitle"),
											onChange: (value) => {
												if (value) enableGroupCapability("sessionTitle");
												else disableGroupCapability("sessionTitle");
											}
										})]
									}), groupTitle === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.formGrid,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
											label: props.t("provider"),
											value: groupTitle.provider,
											disabled: groupControlsDisabled,
											choices: groupTitleChoices.providers,
											onChange: (provider) => {
												const first = groups.find((item) => item.id === provider)?.models[0];
												setGroupDraft((draft) => draft === void 0 ? draft : {
													...draft,
													titleProvider: provider,
													titleModel: first?.id ?? ""
												});
											}
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
											label: props.t("model"),
											value: groupTitle.model,
											disabled: groupControlsDisabled,
											choices: groupTitleChoices.models,
											onChange: (model) => {
												setGroupDraft((draft) => draft === void 0 ? draft : {
													...draft,
													titleModel: model
												});
											}
										})]
									})] }) : null,
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.rowCard,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: ModelSwitchSettings_module_css_default.rowCopy,
											children: [
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
													className: ModelSwitchSettings_module_css_default.rowTitle,
													children: props.t("vision")
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
													className: ModelSwitchSettings_module_css_default.hint,
													children: groupVision === void 0 ? props.t("visionFollow") : routeName(groups, groupVision)
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
													className: ModelSwitchSettings_module_css_default.hint,
													children: props.t("visionGroupScope")
												})
											]
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(InstantSwitch, {
											checked: groupVision !== void 0,
											disabled: groupControlsDisabled || groupVision === void 0 && catalogSeed === void 0,
											label: props.t("vision"),
											onChange: (value) => {
												if (value) enableGroupCapability("vision");
												else disableGroupCapability("vision");
											}
										})]
									}), groupVision === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.formGrid,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
											label: props.t("provider"),
											value: groupVision.provider,
											disabled: groupControlsDisabled,
											choices: groupVisionChoices.providers,
											onChange: (provider) => {
												const first = groups.find((item) => item.id === provider)?.models[0];
												setGroupDraft((draft) => draft === void 0 ? draft : {
													...draft,
													visionProvider: provider,
													visionModel: first?.id ?? ""
												});
											}
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
											label: props.t("model"),
											value: groupVision.model,
											disabled: groupControlsDisabled,
											choices: groupVisionChoices.models,
											onChange: (model) => {
												setGroupDraft((draft) => draft === void 0 ? draft : {
													...draft,
													visionModel: model
												});
											}
										})]
									})] }),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.rowCard,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: ModelSwitchSettings_module_css_default.rowCopy,
											children: [
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
													className: ModelSwitchSettings_module_css_default.rowTitle,
													children: props.t("memory")
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
													className: ModelSwitchSettings_module_css_default.hint,
													children: groupMemory === void 0 ? props.t("memoryFollow") : routeName(groups, groupMemory)
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
													className: ModelSwitchSettings_module_css_default.hint,
													children: props.t("memoryGroupScope")
												})
											]
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(InstantSwitch, {
											checked: groupMemory !== void 0,
											disabled: groupControlsDisabled || groupMemory === void 0 && catalogSeed === void 0,
											label: props.t("memory"),
											onChange: (value) => {
												if (value) enableGroupCapability("memory");
												else disableGroupCapability("memory");
											}
										})]
									}), groupMemory === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.formGrid,
										children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
												label: props.t("provider"),
												value: groupMemory.provider,
												disabled: groupControlsDisabled,
												choices: groupMemoryChoices.providers,
												onChange: (provider) => {
													const first = groups.find((item) => item.id === provider)?.models[0];
													setGroupDraft((draft) => draft === void 0 ? draft : {
														...draft,
														memoryProvider: provider,
														memoryModel: first?.id ?? ""
													});
												}
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
												label: props.t("model"),
												value: groupMemory.model,
												disabled: groupControlsDisabled,
												choices: groupMemoryChoices.models,
												onChange: (model) => {
													setGroupDraft((draft) => draft === void 0 ? draft : {
														...draft,
														memoryModel: model
													});
												}
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
												label: props.t("memoryEffort"),
												value: groupDraft.memoryReasoningEffort ?? "",
												disabled: groupControlsDisabled,
												choices: groupMemoryEfforts,
												emptyLabel: props.t("effortAuto"),
												onChange: (effort) => {
													setGroupDraft((draft) => draft === void 0 ? draft : {
														...draft,
														memoryReasoningEffort: effort
													});
												}
											})
										]
									})] }),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.rowCard,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: ModelSwitchSettings_module_css_default.rowCopy,
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: ModelSwitchSettings_module_css_default.rowTitle,
												children: props.t("subagent")
											}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
												className: ModelSwitchSettings_module_css_default.hint,
												children: groupSubagent === void 0 ? props.t("subagentOff") : routeName(groups, groupSubagent)
											})]
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(InstantSwitch, {
											checked: groupSubagent !== void 0,
											disabled: groupControlsDisabled || groupSubagent === void 0 && catalogSeed === void 0 && !(subagent.value?.mode === "fixed" && routePairConfigured(subagent.value)),
											label: props.t("subagent"),
											onChange: (value) => {
												if (value) enableGroupCapability("subagent");
												else disableGroupCapability("subagent");
											}
										})]
									}),
									groupSubagent === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.formGrid,
										children: [
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
												label: props.t("provider"),
												value: groupSubagent.provider,
												disabled: groupControlsDisabled,
												choices: groupSubagentChoices.providers,
												onChange: (provider) => {
													const first = groups.find((item) => item.id === provider)?.models[0];
													const routed = selectRouteModel(groups, provider, first?.id ?? groupSubagent.model);
													setGroupDraft((draft) => draft === void 0 ? draft : {
														...draft,
														subagentProvider: routed.provider,
														subagentModel: routed.model,
														subagentReasoningEffort: routed.reasoningEffort ?? ""
													});
												}
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
												label: props.t("model"),
												value: groupSubagent.model,
												disabled: groupControlsDisabled,
												choices: groupSubagentChoices.models,
												onChange: (model) => {
													const routed = selectRouteModel(groups, groupSubagent.provider, model);
													setGroupDraft((draft) => draft === void 0 ? draft : {
														...draft,
														subagentProvider: routed.provider,
														subagentModel: routed.model,
														subagentReasoningEffort: routed.reasoningEffort ?? ""
													});
												}
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
												label: props.t("effort"),
												value: groupDraft.subagentReasoningEffort ?? "",
												disabled: groupControlsDisabled,
												choices: groupSubEfforts,
												onChange: (effort) => {
													setGroupDraft((draft) => draft === void 0 ? draft : {
														...draft,
														subagentReasoningEffort: effort
													});
												}
											})
										]
									}),
									!delegated ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.rowCard,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: ModelSwitchSettings_module_css_default.rowCopy,
											children: [
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
													className: ModelSwitchSettings_module_css_default.rowTitle,
													children: props.t("timelineReport")
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
													className: ModelSwitchSettings_module_css_default.hint,
													children: groupTimelineReport === void 0 ? props.t("timelineReportFollow") : routeName(groups, groupTimelineReport)
												}),
												/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
													className: ModelSwitchSettings_module_css_default.hint,
													children: props.t("timelineReportBudgetDeployment")
												})
											]
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(InstantSwitch, {
											checked: groupTimelineReport !== void 0,
											disabled: groupControlsDisabled || groupTimelineReport === void 0 && catalogSeed === void 0 && timelineReportDraft === void 0,
											label: props.t("timelineReport"),
											onChange: (value) => {
												if (value) enableGroupCapability("timelineReport");
												else disableGroupCapability("timelineReport");
											}
										})]
									}), groupTimelineReport === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: ModelSwitchSettings_module_css_default.formGrid,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
											label: props.t("provider"),
											value: groupTimelineReport.provider,
											disabled: groupControlsDisabled,
											choices: groupTimelineReportChoices.providers,
											onChange: (provider) => {
												const first = groups.find((item) => item.id === provider)?.models[0];
												setGroupDraft((draft) => draft === void 0 ? draft : {
													...draft,
													timelineReportProvider: provider,
													timelineReportModel: first?.id ?? ""
												});
											}
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(Field, {
											label: props.t("model"),
											value: groupTimelineReport.model,
											disabled: groupControlsDisabled,
											choices: groupTimelineReportChoices.models,
											onChange: (model) => {
												setGroupDraft((draft) => draft === void 0 ? draft : {
													...draft,
													timelineReportModel: model
												});
											}
										})]
									})] }) : null,
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(Actions, {
										t: props.t,
										busy: busy === "providerGroups",
										disabled: groupControlsDisabled || groupProvider === "",
										...message?.route === "providerGroups" ? { message: message.text } : {},
										extra: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: cx(ModelSwitchSettings_module_css_default.button, ModelSwitchSettings_module_css_default.secondaryButton),
											disabled: groupControlsDisabled || groupOf(providerGroups, groupProvider) === void 0,
											onClick: deleteProviderGroupCard,
											children: props.t("providerGroupDelete")
										}),
										onCancel: () => {
											setMessage(void 0);
										},
										onSave: saveProviderGroupCard
									})
								] })
							]
						})]
					})
				]
			});
		}
		//#endregion
		//#region src/client/locales.ts
		const zh$2 = {
			nav: "模型切换",
			title: "模型切换",
			subtitle: "为子代理与能力路由设置固定模型；当前会话模型用输入框旁的选择器直接切换。",
			conversationRoutes: "对话路由",
			capabilityRoutes: "能力路由",
			settingsSynced: "设置已同步",
			remoteSettingsUnavailable: "官方 DSH 在非本机浏览器禁用配置读取与写入；请在 Host 的 127.0.0.1 页面打开设置。",
			cancel: "取消",
			provider: "提供商",
			model: "模型",
			providerDefault: "使用提供商默认值",
			providerDefaultShort: "Provider 默认",
			effort: "推理强度",
			effortPinned: "已固定",
			save: "保存",
			saving: "保存中…",
			saved: "已保存",
			subagent: "子代理默认路由",
			subagentHelp: "DSH 已有官方子代理模型白名单：模型自己点名 provider/model 时以它为准。这里只在未点名时使用。",
			subagentOff: "未指定时使用官方继承",
			agentBadge: "Agent",
			unavailable: "未接入",
			loading: "正在加载设置…",
			requestFailed: "保存失败",
			catalogFailed: "无法加载模型目录。",
			catalogLoading: "正在加载模型目录…",
			catalogRetry: "重试",
			catalogUnavailableHint: "模型目录暂时不可用（后台任务繁忙或 Host 忙碌时会偶发）；已显示的供应商与已保存的组仍可编辑，也可点击重试。",
			autoReview: "自动审查模型",
			autoReviewFollow: "跟随会话模型",
			autoReviewHelp: "为官方 auto-review（Auto 权限预设的逐调用审查）指定审查模型；需启用官方 auto-review 能力包。关闭时审查跟随当前会话模型。本插件启用时，官方「自动审查」组件由本插件接管。",
			autoReviewRouteHelp: "审查请求固定使用这里的 Provider/模型，与会话模型无关；保存后对下一次审查立即生效。",
			autoReviewTakeoverWarning: "审查路由当前未接管（官方「自动审查」行仍占着唯一注册位）：工具调用会照常执行，但这些调用未经审查。重启 DSH 即可收敛；若重启后仍显示此提示，请把日志里的 fiber 链反馈给上游。",
			autoReviewTakeoverNote: "官方「自动审查」组件已由本插件接管（提供可配置审查路由）；在插件管理里把它重新打开会被再次关闭，并在日志里留下一条记录。",
			auxiliaryDelegatedNote: "本机已启用官方辅助模型平面：命名、自动审查与时间线报告由官方接管，因此这三张卡片与组内的对应行已隐藏。",
			auxiliaryMigrationFailed: "辅助模型迁移未完成：部分任务仍由本插件接管，官方平面完全接管后这些卡片会消失。",
			compaction: "压缩模型",
			compactionFollow: "跟随会话模型",
			compactionHelp: "为官方压缩（/compact 与官方自动压缩）指定摘要模型；关闭（两个字段都留空）时使用官方默认，即当前会话的目标模型。",
			compactionRouteHelp: "摘要请求固定使用这里的 Provider/模型，与会话目标模型无关；保存后对下一次压缩立即生效。保存时若恰有压缩进行中，可能被打断并在下次重试。",
			sessionTitle: "会话命名模型",
			titleFollow: "跟随会话模型",
			titleHelp: "为官方自动命名（新会话首条消息后生成标题）指定模型；关闭（两个字段都留空）时命名跟随当前会话模型。",
			titleRouteHelp: "命名请求固定使用这里的 Provider/模型（不带推理强度）；关闭时跟随会话模型。保存后立即对下一次命名生效，不会中断正在进行的命名，会话日志记录的也是实际使用的模型。",
			memory: "记忆蒸馏模型",
			memoryFollow: "跟随记忆插件默认",
			memoryHelp: "为 dsh-prime-memory 的记忆蒸馏指定路由；两个字段都留空时跟随该插件自己的默认模型。保存后立即生效：先写该插件自己的 live 接口，被宿主回环鉴权拒绝或不可用时改走宿主公开的 live 设置表单（宿主对 volatile 字段热更新，同样无需重启）；两层都写不进去时才回落到静态路由（下次启动生效）。",
			memoryRouteHelp: "按部署默认供应商的配置组解析；该供应商没有组时使用这里填写的平面默认。优先走插件运行时接口，不可用时写宿主 live 设置表单（立即生效），两者都不可用才写静态路由（llm.provider/llm.model，启动时生效）。注意：它按**部署默认供应商**的组解析，不是会话的 provider——切组只改会话级能力，记忆蒸馏不随会话 pin 变化。",
			memoryEffort: "思考强度",
			effortAuto: "自动（跟随模型）",
			memoryLinked: "已接管蒸馏路由：{route}。",
			memoryLinkedUnavailable: "记忆插件 live 接口尚未就绪（慢启动；重试预算已加长，改动任意设置可立即触发推送）。",
			memoryLinkedUnauthorized: "记忆插件回环接口拒绝访问（401/403），且宿主 live 设置表单也不可用；蒸馏路由尚未写入，详见宿主日志。",
			memoryLinkedAbsent: "未找到记忆插件的设置接口（可能尚未加载完成或版本不匹配）；蒸馏路由尚未写入。",
			memoryLinkedRejected: "蒸馏路由写入被拒绝，详见宿主日志。",
			memoryLinkedUserSet: "检测到记忆插件内自行配置的蒸馏路由，本插件让位。",
			memoryLinkedMissing: "未检测到 dsh-prime-memory 插件。",
			memoryLinkedUnset: "蒸馏路由未配置，记忆插件使用自身默认。",
			timelineReport: "时间线报告模型",
			timelineReportFollow: "跟随会话当前模型",
			timelineReportHelp: "官方时间线的间隔报告由后台另发一次模型调用生成，默认用会话当前模型。这里是全局默认档，单个配置组可以各自另钉。报告仍会消耗额度，只是换成更便宜的模型。",
			timelineReportRouteHelp: "生效顺序：会话所在的全局配置组 > 该供应商的默认组 > 这里的全局档 > 会话当前模型。没进组的会话也会先查它所属供应商的默认组，所以只要「按供应商默认组」里钉了报告模型，未进组会话同样会被改派。",
			timelineReportBudget: "报告输出上限",
			timelineReportBudgetHelp: "官方时间线报告每次最多能写多少 token（官方默认 4096）。思考型模型的思考也计入这份预算，太小会写成半截并被判「没有正常结束」。插件会把这个值写进官方时间线行；官方仍会按实际模型的输出上限再钳一次，所以填大不会让小模型超限。",
			timelineReportBudgetArmed: "官方时间线行当前为 {tokens} tokens。",
			timelineReportBudgetIdle: "尚未写入官方时间线行（{reason}）；报告仍用官方默认预算。",
			timelineReportBudgetSummary: "报告上限 {tokens} tokens",
			timelineReportBudgetDeployment: "报告的思考强度与输出上限都由官方时间线行决定，这里只决定由哪个模型回答。",
			timelineReportBudgetUnreported: "宿主尚未上报官方行的实际预算；本插件目标为 {tokens} tokens。",
			timelineReportRouteOnly: "只改路由：插件不向报告请求添加任何控制项。",
			compactionThreshold: "压缩阈值",
			compactionThresholdHelpRC1: "DSH 0.4.0 RC1 默认在 min(窗口×90%, 窗口−压缩预留) 处触发，不再减去普通输出预留。官方默认压缩预留 32768，摘要默认输出上限 65536；摘要模型实际容量可能要求更低上限。建议为较小摘要模型单独指定摘要输出预算（如 16384），并启用自动预留。",
			compactionThresholdHelp: "官方压缩在 min(窗口×80%, 窗口−输出预留−压缩预留) 处触发。压缩预留是固定值 65536：窗口低于约 33 万时它才是真正的触发线，200k 的组因此只有一半满就压缩。改小预留可让阈值回到 80% 附近；摘要输出上限是摘要调用自己的上限——留空时官方直接拿这里的压缩预留当上限，所以只改预留会把摘要一起压小，建议把摘要上限单独填上（如 16384）。两个值都留空即官方行为。",
			compactionThresholdHeadroom: "压缩预留（headroom）",
			compactionThresholdBudget: "摘要输出上限",
			compactionThresholdFollow: "官方默认 65536",
			compactionThresholdAuto: "自动预留",
			compactionThresholdAutoHelp: "按有效窗口与输出预留自动取 1024–65536 之间最大的压缩预留，让触发线尽量落在 80%；摘要输出上限不随它缩小。",
			compactionThresholdSummaryAuto: "自动预留 · 摘要 {budget}",
			compactionThresholdSummary: "预留 {headroom} · 摘要 {budget}",
			compactionThresholdOff: "官方默认（预留 65536）",
			compactionThresholdEffective: "按当前目录窗口估算：这些组的压缩阈值会随之变化（见全局配置组的派生预览）。",
			windowSync: "上下文窗口联动",
			windowSyncHelp: "开启时，进组会话的有效窗口取「主模型窗口」与该组压缩模型窗口的较小值，并以该窗口定价输出预留与压缩阈值；关闭后按主模型自身容量运行。这条开关只影响进组的会话，也决定切换器里「需先压缩才能切换」的判定。",
			windowSyncOn: "已开启（取主模型与该组压缩模型的较小窗口）",
			windowSyncOff: "已关闭（按主模型自身容量）",
			vision: "识图模型",
			visionFollow: "跟随 Vision Router 默认",
			visionHelp: "为 dsh-vision-router 的识图后端链指定首选路由；两个字段都留空时该插件使用自己的后端链。配置后作为链首行写入（其余行保留为降级后备），经官方 ConfigEditor 热生效、无需重启。应选择支持图片输入的模型。",
			visionRouteHelp: "按部署默认供应商的配置组解析；该供应商没有组时使用这里填写的平面默认。清空两个字段后，识图链路交还 Vision Router 自己管理。注意：同上，识图按**部署默认供应商**的组解析，不随会话切组变化。",
			visionLinked: "已接管识图路由：{route}。",
			visionLinkedMissing: "未检测到 dsh-vision-router 插件；安装后自动接管。",
			visionLinkedUnset: "识图路由未配置，Vision Router 使用自身后端链。",
			visionLinkedRejected: "识图后端链写入被拒绝，详见宿主日志。",
			providerGroups: "供应商配置组",
			providerGroupGroup: "配置组",
			providerGroupDefault: "默认组",
			providerGroupsCard: "按供应商默认组",
			providerGroupsSummary: "每个供应商一组；使用该供应商的会话自动采用",
			providerGroupsHelp: "为压缩、自动审查、会话命名、记忆蒸馏、识图、子代理与时间线报告按供应商分别保存路由。",
			providerGroupsBodyHelp: "每个供应商保存一组压缩、自动审查、会话命名、记忆蒸馏、识图、子代理与时间线报告路由。会话自身的供应商与该组一致时，这些能力按组实时解析，未固定项回落到上方卡片里的全局设置。同一供应商开/关视觉（-vision 孪生路由）共用同一个组。切换某个会话的模型不会写入任何全局设置，因此不同供应商的多个会话并行时互不影响，会话中切换供应商后下一次调用也会立即跟随新供应商的配置组。时间线报告不需要会话进组：未进组会话也会先查它所属供应商的默认组。",
			providerGroupPick: "选择供应商以编辑其配置组。",
			providerGroupDelete: "删除该组",
			providerGroupLabel: "显示名",
			providerGroupNew: "新建组",
			providerGroupNewId: "组 ID",
			providerGroupCreate: "创建",
			providerGroupIdHint: "组 ID 用字母、数字、- 或 _，最多 32 个字符；显示名留空时用组 ID。",
			providerGroupIdBlank: "组 ID 不能为空。",
			providerGroupIdDuplicate: "该组 ID 已存在。",
			providerGroupIdTooLong: "组 ID 最多 32 个字符。",
			providerGroupIdCharset: "组 ID 只能包含字母、数字、- 和 _。",
			memoryGroupScope: "未切组时按部署默认供应商解析；在对话框切组后跟随该会话的组（记忆插件只有一条全局路由，多会话并行时以最后切换者为准）",
			visionGroupScope: "按部署默认供应商解析，不随会话切组生效",
			groupOverridesLabel: "组覆盖：{pins}；无组时用上方默认值",
			groupOverridesMore: "组覆盖：{listed} 等 {count} 个组；无组时用上方默认值",
			saveTimeout: "保存超时，请重试",
			saveRejected: "保存被拒绝，请重试",
			configGroupsDraftDropped: "该组已在别处被删除，编辑器已关闭",
			configGroups: "全局配置组",
			configGroupsCard: "跨供应商的会话配置组",
			configGroupsSummary: "自动选择先用默认全局组，再逐项回退到供应商默认组",
			configGroupsHelp: "手动选组只替换第一层。主模型和推理强度保持不变。识图共用默认配置，记忆蒸馏跟随最近成功切换的会话。",
			configGroupsEnabled: "启用全局配置组",
			configGroupsEmpty: "还没有全局配置组。",
			configGroupsNew: "新建组",
			configGroupsCreate: "创建",
			configGroupsId: "组 ID",
			configGroupsIdReserved: "组 ID 不能以 -vision 结尾（该后缀留给识图孪生路由）。",
			configGroupsRouteOff: "跟随供应商默认组或基础设置",
			configGroupDefault: "默认",
			configGroupSetDefault: "设为默认",
			configGroupUnsetDefault: "取消默认",
			configGroupsWindow: "窗口覆盖（留空按 min(主模型, 压缩模型) 派生）",
			configGroupsOutput: "输出上限覆盖（留空按窗口档位）",
			configGroupsPreviewUnknown: "窗口、输出上限和压缩阈值按会话主模型及实际压缩模型计算。",
			configGroupsDelete: "删除该组",
			configGroupsRoutes: "能力路由（未指定的能力跟随供应商默认组或基础设置）",
			reviewAllowlistGroup: "审查豁免",
			reviewAllowlist: "纯读工具免审查",
			reviewAllowlistBadge: "已开启",
			reviewAllowlistOnSummary: "名单内 {count} 条免审查",
			reviewAllowlistOffSummary: "未开启：每次调用都经审查",
			reviewAllowlistHelp: "开启后，名单内的纯读工具直接执行，不再调用审查模型；名单外的写操作、命令执行与删除仍照常审查。",
			reviewAllowlistNote: "来源按工具名解析（MCP 前缀 / 插件前缀 / 扩展后缀）；同名工具可以冒充来源，徽章只是提示，不是安全边界。",
			reviewAllowlistSearch: "搜索工具名或来源",
			reviewAllowlistScan: "扫描本机工具",
			reviewAllowlistScanning: "扫描中…",
			reviewAllowlistScanFailed: "扫描失败：Host 没有提供工具目录接口。",
			reviewAllowlistProgramOnly: "当前工具根只暴露 run_code（PTC 模式）；这里只补全了已知工具名，你保存的名单未被改动，请手动核对。",
			reviewAllowlistCatalogUnavailable: "当前宿主的工具目录查询失败，无法列出可添加工具；你保存的名单未被改动。",
			reviewAllowlistReset: "恢复默认名单",
			reviewAllowlistRemove: "移除",
			reviewAllowlistAdd: "加入",
			reviewAllowlistNone: "名单为空：没有任何工具免审查。",
			reviewAllowlistAvailable: "本机存在但未放行的工具：",
			reviewAllowlistRepo: "仓库",
			reviewAllowlistSkipped: "本 Host 进程已为纯读调用跳过 {count} 次审查。",
			reviewAllowlistConditional: "（按调用参数放行）",
			reviewAllowlistEffectivePlugin: "名单已配置，当前在插件接管审查下生效。",
			reviewAllowlistEffectiveOfficial: "名单已配置，当前在官方 Auto 审查下对已命中工具生效（其余权限检查不变）。",
			reviewAllowlistEffectiveUnavailable: "名单已保存，但当前审查平面未接管：名单暂不生效，所有工具继续按原规则送审。",
			reviewPtcStatusActive: "PTC 代码免审：逐回复审查下对已豁免的只读/纯计算代码段生效。已豁免 {skipped} 段，内层拦截 {blocked} 次，跨轮信任重置 {resets} 次。",
			reviewPtcStatusOff: "PTC 代码免审：当前未启用（沿用上方总开关与名单；原因 {reason}）。已豁免 {skipped} 段。",
			reviewPtcStatusUnsupported: "PTC 代码免审：当前宿主不是逐回复审查代际或解析组件不可用（{reason}），PTC 根 run_code 仍按官方规则送审。",
			reviewAutomodeLinked: "Auto mode 已接入：审查路由 {route}，直通 +{added} 个纯读工具（{skipped} 条通配未同步）。",
			reviewAutomodeRouteOwn: "沿用其自身配置",
			reviewAutomodeRouteUnset: "未配置（沿用会话模型）",
			"reason.central-subagent-routing": "Alpha.4 没有全局子代理启动路由接口。",
			"reason.packaged-preset-roots": "Alpha.4 不支持插件提供额外 preset root。",
			"reason.tool-owner-suppression": "Alpha.4 没有工具所有者或来源抑制接口。",
			"reason.vision-provider-adapters": "尚无 Provider 注册可独立路由的 Vision Adapter。"
		};
		const en$2 = {
			nav: "Model Switch",
			title: "Model Switch",
			subtitle: "Pin routes for Subagents and capability tools; switch the active session model through the composer picker.",
			conversationRoutes: "Conversation routes",
			capabilityRoutes: "Capability routes",
			settingsSynced: "Settings synced",
			remoteSettingsUnavailable: "Official DSH disables settings reads and writes in non-loopback browsers. Open Settings on the Host loopback URL to edit model routes.",
			cancel: "Cancel",
			provider: "Provider",
			model: "Model",
			providerDefault: "Provider default",
			providerDefaultShort: "Provider default",
			effort: "Reasoning effort",
			effortPinned: "Pinned",
			save: "Save",
			saving: "Saving…",
			saved: "Saved",
			subagent: "Default Subagent route",
			subagentHelp: "DSH already has an official Allowlist for child models the agent names. This default applies only when the spawn names none.",
			subagentOff: "Official inherit when unnamed",
			agentBadge: "Agent",
			unavailable: "Unavailable",
			loading: "Loading settings…",
			requestFailed: "Save failed",
			catalogFailed: "Could not load the model catalog.",
			catalogLoading: "Loading the model catalog…",
			catalogRetry: "Retry",
			catalogUnavailableHint: "The model catalog is temporarily unavailable (it can hiccup while a background task or the Host is busy); the providers shown and saved groups stay editable, or retry now.",
			autoReview: "Auto review model",
			autoReviewFollow: "Follows the session model",
			autoReviewHelp: "Pin the reviewer model for the official auto-review gate (per-call review under the Auto permission preset). Requires the official auto-review bundle. When off, reviews follow the session model. With this plugin enabled the official auto-review component is taken over.",
			autoReviewRouteHelp: "Review requests use exactly this provider/model regardless of the session model; saved changes apply to the very next review.",
			autoReviewTakeoverWarning: "The reviewer route is not held right now (the official Auto-review row still owns the single registration): tool calls keep running, but they are not reviewed. Restart DSH to converge; if this stays after a restart, report the fiber chain from the log upstream.",
			autoReviewTakeoverNote: "The official auto-review component is taken over by this plugin (configurable reviewer route); toggling it back on in the plugin manager is re-disabled, with one log line.",
			auxiliaryDelegatedNote: "This Host ships the official auxiliary-model plane: naming, auto review and timeline reports belong to it, so those three cards and their rows inside a group are hidden.",
			auxiliaryMigrationFailed: "The auxiliary-model migration has not settled: this plugin still owns some tasks. These cards disappear once the official plane owns them all.",
			compaction: "Compaction model",
			compactionFollow: "Follows the conversation model",
			compactionHelp: "Pick the summarization model for official compaction (/compact and official automatic compaction). When off (both fields empty), the official default applies: the conversation target model.",
			compactionRouteHelp: "Summarization requests use exactly this provider/model regardless of the conversation target; saved changes apply to the very next compaction. Saving while a compaction is running may interrupt it; it retries next time.",
			sessionTitle: "Session title model",
			titleFollow: "Follows the session model",
			titleHelp: "Pick the model used to name new sessions automatically (right after the first prompt). When off (both fields empty), naming follows the session model.",
			titleRouteHelp: "Naming requests use exactly this provider/model (no reasoning effort); when off they follow the session model. A saved change applies to the very next title, never interrupts a running one, and the session log records the route actually used.",
			memory: "Memory distillation model",
			memoryFollow: "Follows the memory plugin default",
			memoryHelp: "Pin the distillation route for dsh-prime-memory. Both fields empty keeps that plugin on its own default model. Saved changes apply immediately: first through that plugin’s own live RPC; if the host refuses loopback access (401/403) or the RPC is unavailable, through the host’s public live settings form (volatile fields hot-update without a restart); only when both live seams fail does the static route fall back to the next start.",
			memoryRouteHelp: "Resolved from the deployment default provider group; without a group the flat pair here applies. The plugin runtime RPC is preferred; if unavailable, the host live settings form applies immediately; only when both live seams are unavailable does the static route (llm.provider/llm.model) apply at start. Note: it resolves from the DEPLOYMENT DEFAULT provider group, not the session provider — switching a group only moves session-level capabilities, so distillation never follows a session pin.",
			memoryEffort: "Reasoning effort",
			effortAuto: "Auto (follow the model)",
			memoryLinked: "Memory distillation route held: {route}.",
			memoryLinkedUnavailable: "The memory plugin’s live seam is not up yet (slow boot; the retry budget is now longer, and changing any setting triggers the push immediately).",
			memoryLinkedUnauthorized: "The memory plugin’s loopback endpoint refused access (401/403) and the host live settings form is unavailable too; the distillation route was not written. See the host log.",
			memoryLinkedAbsent: "No settings interface for the memory plugin was found (it may still be loading or version-mismatched); the distillation route was not written.",
			memoryLinkedRejected: "The distillation-route write was rejected; see the host log.",
			memoryLinkedUserSet: "A distillation route set inside the memory plugin itself wins; this plugin stands down.",
			memoryLinkedMissing: "dsh-prime-memory is not installed.",
			memoryLinkedUnset: "No distillation route configured; the memory plugin keeps its own default.",
			timelineReport: "Timeline report model",
			timelineReportFollow: "Follows the conversation model",
			timelineReportHelp: "The official Timeline plugin generates each interval report with its own background model call, on the conversation model by default. This is the deployment-wide pair; a single configuration group can pin its own. Reports still consume quota; they just run on a cheaper model.",
			timelineReportRouteHelp: "Order: the global group the session runs > that provider’s own default group > this deployment-wide pair > the conversation model. A session outside every group still checks its provider’s default group, so pinning a report model under Provider groups redirects those sessions too.",
			timelineReportBudget: "Report output budget",
			timelineReportBudgetHelp: "How many tokens one Timeline report may write (official default 4096). A reasoning model spends that budget on thinking too, so a small value ends the report half-written and it is rejected as \"did not finish normally\". This plugin writes the value onto the official Timeline row; the official caller still clamps it to the answering model’s own limit, so a larger value can never overrun a small model.",
			timelineReportBudgetArmed: "The official Timeline row currently carries {tokens} tokens.",
			timelineReportBudgetIdle: "Not written onto the official Timeline row yet ({reason}); reports still use the official default budget.",
			timelineReportBudgetSummary: "report budget {tokens} tokens",
			timelineReportBudgetDeployment: "The report’s reasoning effort and output budget belong to the official Timeline row; this row only decides which model answers.",
			timelineReportBudgetUnreported: "The Host has not reported the official row’s budget yet; this plugin targets {tokens} tokens.",
			timelineReportRouteOnly: "Route only: this plugin adds no controls to a report request.",
			compactionThreshold: "Compaction threshold",
			compactionThresholdHelpRC1: "DSH 0.4.0 RC1 defaults to min(window × 90%, window − headroom), without subtracting the normal output reserve. The default headroom is 32768 and default summary output cap is 65536; the summary model capacity may require a lower cap. Set a separate summary budget for smaller summary models (such as 16384), and enable adaptive headroom.",
			compactionThresholdHelp: "The official engine triggers at min(window × 80%, window − output reserve − headroom). That headroom is a FIXED 65536, so below a ~330k window it is the real trigger and a 200k group compacts half full. Lowering it moves the trigger back towards 80%; The summary output budget is the summarization call’s own cap: when left blank the official engine uses the compaction headroom as that cap, so lowering the headroom alone also lowers the summary — set the summary budget explicitly (16384 is a good choice). Leave both blank for official behaviour.",
			compactionThresholdHeadroom: "Compaction headroom",
			compactionThresholdBudget: "Summary output budget",
			compactionThresholdFollow: "official default 65536",
			compactionThresholdAuto: "Automatic headroom",
			compactionThresholdAutoHelp: "Derives the largest headroom between 1024 and 65536 from the effective window and output reservation so the trigger lands near 80%; the summary budget does not shrink with it.",
			compactionThresholdSummaryAuto: "auto headroom · summary {budget}",
			compactionThresholdSummary: "headroom {headroom} · summary {budget}",
			compactionThresholdOff: "official default (headroom 65536)",
			compactionThresholdEffective: "Estimated from the catalog windows: these groups’ thresholds move with it (see each global group’s derived preview).",
			windowSync: "Context window sync",
			windowSyncHelp: "While on, a session in a group uses the smaller of the main model’s window and that group’s compaction model window, and that window prices the output reserve and the compaction threshold. While off, the main model’s own capacity applies. The switch only affects sessions inside a group, and it decides the switcher’s “compact before switching” gate.",
			windowSyncOn: "on (smaller of main and group compaction window)",
			windowSyncOff: "off (main model capacity)",
			vision: "Vision model",
			visionFollow: "Follows the Vision Router default",
			visionHelp: "Pin the preferred backend for dsh-vision-router’s vision chain; both fields empty keeps that plugin on its own chain. A configured route becomes the chain’s first row (the remaining rows stay as fallbacks), written through the official ConfigEditor and hot-applied without a restart. Pick a model that accepts image input.",
			visionRouteHelp: "Resolved from the deployment default provider group; without a group the flat pair here applies. Clearing both fields hands the chain back to Vision Router.Note: likewise, vision resolves from the DEPLOYMENT DEFAULT provider group and does not follow a session group switch.",
			visionLinked: "Vision route held: {route}.",
			visionLinkedMissing: "dsh-vision-router is not installed; the takeover engages once it is.",
			visionLinkedUnset: "No vision route configured; Vision Router keeps its own chain.",
			visionLinkedRejected: "The vision backend-chain write was rejected; see the host log.",
			providerGroups: "Provider groups",
			providerGroupGroup: "Group",
			providerGroupDefault: "Default group",
			providerGroupsCard: "Per-provider default group",
			providerGroupsSummary: "One group per provider; sessions using that provider adopt it",
			providerGroupsHelp: "Save compaction, auto-review, session-naming, memory-distillation, vision, subagent, and Timeline report routes per provider.",
			providerGroupsBodyHelp: "Each provider stores one route group for compaction, auto review, session naming, memory distillation, vision, subagents, and Timeline reports. A session running on that provider resolves these capabilities from the group and falls back to the cards above when a row is off. Vision on/off (-vision twin routes) share the same group per provider. Switching a session’s model writes no global setting, so parallel sessions on different providers never affect each other, and mid-session provider switches take effect on the very next call. Timeline reports need no group entry: a session outside every group still checks its provider’s default group.",
			providerGroupPick: "Pick a provider to edit its group.",
			providerGroupDelete: "Delete group",
			providerGroupLabel: "Display name",
			providerGroupNew: "New group",
			providerGroupNewId: "Group ID",
			providerGroupCreate: "Create",
			providerGroupIdHint: "Letters, digits, - and _ only, up to 32 characters; a blank display name falls back to the group ID.",
			providerGroupIdBlank: "A group ID is required.",
			providerGroupIdDuplicate: "That group ID already exists.",
			providerGroupIdTooLong: "A group ID holds at most 32 characters.",
			providerGroupIdCharset: "A group ID may contain letters, digits, - and _ only.",
			memoryGroupScope: "Follows the deployment default provider until a group is switched; a dialog switch then follows that session group (the memory plugin holds one global route, so the latest switch wins across parallel sessions)",
			visionGroupScope: "Resolves for the deployment default provider; a session switch does not move it",
			groupOverridesLabel: "Group overrides: {pins}; without a group the default above applies",
			groupOverridesMore: "Group overrides: {listed} and {count} groups; without a group the default above applies",
			saveTimeout: "The save timed out; try again",
			saveRejected: "The save was rejected; try again",
			configGroupsDraftDropped: "That group was deleted elsewhere, so the editor closed",
			configGroups: "Global groups",
			configGroupsCard: "Cross-provider session groups",
			configGroupsSummary: "Automatic selection uses the default global group, then the provider default for each missing route",
			configGroupsHelp: "A manual group replaces the first layer. The main model and effort stay unchanged. Vision uses shared defaults. Memory follows the last successful selection.",
			configGroupsEnabled: "Enable global groups",
			configGroupsEmpty: "No global group yet.",
			configGroupsNew: "New group",
			configGroupsCreate: "Create",
			configGroupsId: "Group ID",
			configGroupsIdReserved: "A group ID cannot end with -vision (that suffix belongs to vision twin routes).",
			configGroupsRouteOff: "Follow provider or deployment defaults",
			configGroupDefault: "Default",
			configGroupSetDefault: "Set as default",
			configGroupUnsetDefault: "Clear default",
			configGroupsWindow: "Window override (blank derives min(main model, compaction model))",
			configGroupsOutput: "Output cap override (blank derives the window tier)",
			configGroupsPreviewUnknown: "The session model and effective compaction model determine the window, output cap and compaction threshold.",
			configGroupsDelete: "Delete group",
			configGroupsRoutes: "Routes without a selection follow the provider or deployment defaults",
			reviewAllowlistGroup: "Review bypass",
			reviewAllowlist: "Skip review for pure reads",
			reviewAllowlistBadge: "On",
			reviewAllowlistOnSummary: "{count} entries skip review",
			reviewAllowlistOffSummary: "Off: every call is reviewed",
			reviewAllowlistHelp: "When on, allowlisted pure-read tools run immediately instead of calling the reviewer. Writes, command execution and deletions stay reviewed.",
			reviewAllowlistNote: "Sources are resolved from the tool name (MCP prefix, plugin prefix, extension suffix); a lookalike tool can claim any origin, so the badge is a hint, not a security boundary.",
			reviewAllowlistSearch: "Search tool name or source",
			reviewAllowlistScan: "Scan local tools",
			reviewAllowlistScanning: "Scanning…",
			reviewAllowlistScanFailed: "Scan failed: the Host exposes no tool catalog endpoint.",
			reviewAllowlistProgramOnly: "The tool root exposes only run_code (PTC mode); only known tool names were resolved. Your saved allowlist was not changed — review it manually.",
			reviewAllowlistCatalogUnavailable: "The Host tool catalog query failed and no addable tools are listed. Your saved allowlist was not changed.",
			reviewAllowlistReset: "Restore defaults",
			reviewAllowlistRemove: "Remove",
			reviewAllowlistAdd: "Add",
			reviewAllowlistNone: "Empty list: no tool skips review.",
			reviewAllowlistAvailable: "Present on this machine but not allowed:",
			reviewAllowlistRepo: "repo",
			reviewAllowlistSkipped: "This Host process has skipped the reviewer {count} times.",
			reviewAllowlistConditional: " (released per call)",
			reviewAllowlistEffectivePlugin: "Allowlist configured and active under plugin-owned review.",
			reviewAllowlistEffectiveOfficial: "Allowlist configured and active under official Auto review for matching calls (other permission checks unchanged).",
			reviewAllowlistEffectiveUnavailable: "Allowlist saved, but the review plane is not mounted: it is inactive and all tools keep normal review.",
			reviewPtcStatusActive: "PTC code exemption: active for exempted read-only/pure-compute code segments under per-response review. {skipped} segments exempted, {blocked} inner calls blocked, {resets} trust resets.",
			reviewPtcStatusOff: "PTC code exemption: off (follows the allowlist switch above; reason {reason}). {skipped} segments exempted.",
			reviewPtcStatusUnsupported: "PTC code exemption: inactive because this Host does not use per-response review or parsing is unavailable ({reason}); root run_code calls stay reviewed.",
			reviewAutomodeLinked: "Auto mode linked: reviewer route {route}, passes +{added} read-only tools ({skipped} pattern entries not synced).",
			reviewAutomodeRouteOwn: "its own settings",
			reviewAutomodeRouteUnset: "unset (follows the session model)",
			"reason.central-subagent-routing": "Alpha.4 exposes no global Subagent start-routing seam.",
			"reason.packaged-preset-roots": "Alpha.4 exposes no plugin-owned preset root.",
			"reason.tool-owner-suppression": "Alpha.4 exposes no tool owner or provenance suppression seam.",
			"reason.vision-provider-adapters": "No Provider has registered an independently routable Vision Adapter."
		};
		//#endregion
		//#region src/picker/plan-review.ts
		function planReviewOf(questions) {
			if (questions.length !== 1) return void 0;
			const question = questions[0];
			if (question === void 0) return void 0;
			const intent = question.intent;
			if (intent?.kind !== "plan-review" || question.detail === void 0 || question.multiSelect === true) return void 0;
			const options = question.options ?? [];
			if (options.length > 2) return void 0;
			const approve = options.find((option) => option.label === intent.approve);
			if (approve === void 0) return void 0;
			const decline = options.find((option) => option.label !== intent.approve);
			return {
				id: question.id,
				question: question.question,
				plan: question.detail,
				...intent.callId === void 0 ? {} : { callId: intent.callId },
				approve,
				...decline === void 0 ? {} : { decline }
			};
		}
		function selectPlanReview(owner) {
			const interaction = owner.pendingInteraction;
			if (interaction === void 0 || interaction.kind !== "question" && interaction.kind !== "plan-review") return null;
			return planReviewOf(interaction.questions) === void 0 ? null : interaction;
		}
		var PlanApprovalResponseError = class extends Error {
			constructor(message, options) {
				super(message, options);
				this.name = "PlanApprovalResponseError";
			}
		};
		function codeOf(value) {
			if (value === null || typeof value !== "object") return void 0;
			const code = value.code;
			return typeof code === "string" && code !== "" ? code : void 0;
		}
		/**
		* Diagnostic text for one failed action, keeping the wire code visible.
		* Official Remote failures carry a code that names the owning domain
		* (`session/writer-held`, `session/model-unavailable`, …); dropping it leaves
		* the human with copy they cannot act on.
		* @param cause - the thrown value.
		* @returns The message, prefixed with the nearest available code.
		*/
		function planErrorText(cause) {
			const message = cause instanceof Error ? cause.message : String(cause);
			const code = codeOf(cause) ?? (cause instanceof Error ? codeOf(cause.cause) : void 0);
			return code === void 0 ? message : `${code}: ${message}`;
		}
		/**
		* Commit the execution model a Plan card holds, then run its exit.
		*
		* Shared by every exit (approve, keep, discuss, run-as-goal): the card's picker
		* is a draft, so an exit that skipped this call left the session on the model
		* the review opened with. An unchanged selection short-circuits without a
		* second commit, and a refused commit returns `false` **without** running the
		* exit, so the caller can keep the card open and show the error.
		*
		* @param args.select - commits one selection onto the session.
		* @param args.selection - the execution model the card currently holds.
		* @param args.current - the session's committed selection, for the short-circuit.
		* @param args.answer - the exit to run once the commit landed.
		* @returns whether the exit ran.
		*/
		async function approvePlanReview(args) {
			const current = args.current;
			if (!(current !== void 0 && current !== null && current.provider === args.selection.provider && current.model === args.selection.model && current.reasoningEffort === args.selection.reasoningEffort ? { committed: true } : await args.select(args.selection)).committed) return false;
			await args.answer();
			return true;
		}
		function planActionView(state, available, hasExecution) {
			return {
				approveDisabled: state.busy || state.blocked || !available || !hasExecution,
				error: state.error
			};
		}
		async function settlePlanAction(send, update) {
			update({
				busy: true,
				blocked: false,
				error: null
			});
			try {
				await send();
				return true;
			} catch (cause) {
				update({
					busy: false,
					blocked: cause instanceof PlanApprovalResponseError,
					error: planErrorText(cause)
				});
				return false;
			}
		}
		//#endregion
		//#region src/client/picker/plan-preview.ts
		/** Registration id ui-plan uses for its `conversation.plan-review.actions` entry. */
		const PLAN_REVIEW_OPEN_ID = "@deepseek-ai/dsh-client-ui-plan";
		/** Identities whose preview was already opened this process (official parity: ui-plan's store keeps them too). */
		const opened = /* @__PURE__ */ new Set();
		/**
		* Remember one opened preview identity, oldest-first bounded.
		* @param identity - value from {@link planPreviewIdentity}.
		*/
		function rememberOpened(identity) {
			opened.add(identity);
			while (opened.size > 256) {
				const oldest = opened.values().next();
				if (oldest.done === true) return;
				opened.delete(oldest.value);
			}
		}
		/**
		* Stable identity of one review's sidebar preview.
		* @param sessionId - session that owns the review.
		* @param review - narrowed plan review.
		* @param requestKey - pending-question request key.
		* @returns `session:call:<callId>` for a logged plan, else `session:review:<requestKey>`.
		*/
		function planPreviewIdentity(sessionId, review, requestKey) {
			const identity = review.callId === void 0 ? `review:${requestKey}` : `call:${review.callId}`;
			return `${String(sessionId)}:${identity}`;
		}
		function faceOf(slots, sessionId) {
			const entry = slots.entries("conversation.plan-review.actions").find((candidate) => candidate.options.id === PLAN_REVIEW_OPEN_ID && typeof candidate.inject === "function");
			if (entry === void 0 || entry.inject === void 0) return void 0;
			try {
				const face = entry.inject(sessionId);
				if (face === void 0 || typeof face.openReview !== "function") return void 0;
				if (face.hooks === void 0 || typeof face.hooks.sidebarMounted?.getSnapshot !== "function") return void 0;
				return face;
			} catch {
				return;
			}
		}
		/**
		* Bind the preview navigation to one slot registry.
		* @param slots - the live registry ledger.
		* @returns an idempotent binding usable from the card's render and effects.
		*/
		function createPlanPreviewBinding(slots) {
			const open = (sessionId, review, requestKey) => {
				const face = faceOf(slots, sessionId);
				if (face === void 0) return false;
				rememberOpened(planPreviewIdentity(sessionId, review, requestKey));
				face.openReview(review, requestKey);
				return true;
			};
			return {
				available: () => slots.entries("conversation.plan-review.actions").some((candidate) => candidate.options.id === PLAN_REVIEW_OPEN_ID),
				open,
				autoOpen: (sessionId, review, requestKey) => {
					const identity = planPreviewIdentity(sessionId, review, requestKey);
					if (opened.has(identity)) return () => void 0;
					const face = faceOf(slots, sessionId);
					if (face === void 0) return () => void 0;
					const mounted = face.hooks.sidebarMounted;
					if (mounted.getSnapshot() !== void 0) {
						rememberOpened(identity);
						face.openReview(review, requestKey);
						return () => void 0;
					}
					let disposed = false;
					let openedHere = false;
					const unsubscribe = mounted.subscribe(() => {
						if (disposed || openedHere || opened.has(identity)) return;
						if (mounted.getSnapshot() === void 0) return;
						openedHere = true;
						rememberOpened(identity);
						unsubscribe();
						face.openReview(review, requestKey);
					});
					return () => {
						disposed = true;
						unsubscribe();
					};
				}
			};
		}
		//#endregion
		//#region src/client/plan-event.ts
		/** Namespace every Model Switch RPC endpoint answers on. */
		const METHOD = "plugin-rpc/model-switch";
		/** Endpoint that resolves the logged plan call. */
		const ENDPOINT = "plan-event";
		/** The pointer used when nothing can be looked up. */
		const UNREADABLE_PLAN = Object.freeze({ readable: false });
		/**
		* The project-relative document path an answer names, when it is safe to use.
		*
		* The value ends up inside an instruction the model executes, so it is validated
		* rather than trusted: a quote, a newline or a traversal segment would rewrite
		* that instruction. The Host already refuses those; this is the browser half of
		* the same rule.
		* @param value - the untrusted field.
		* @returns the path, or undefined.
		*/
		function decodePlanPath(value) {
			if (typeof value !== "string") return void 0;
			const trimmed = value.trim();
			if (trimmed === "" || trimmed.length > 120) return void 0;
			if (!trimmed.startsWith(".dsh/plan/")) return void 0;
			if (trimmed.includes("..") || /["'\n\r]/.test(trimmed)) return void 0;
			return trimmed;
		}
		/**
		* Decode one untrusted endpoint answer.
		* @param value - the value the RPC resolved to.
		* @returns the pointer, with a seq only when the Host proved the read works.
		*/
		function decodePlanEventPointer(value) {
			const record = value !== null && typeof value === "object" && !Array.isArray(value) ? value : void 0;
			if (record?.["readable"] !== true) return UNREADABLE_PLAN;
			const seq = record["seq"];
			const path = decodePlanPath(record["path"]);
			const base = typeof seq === "number" && Number.isSafeInteger(seq) && seq >= 0 ? {
				readable: true,
				seq
			} : { readable: true };
			return path === void 0 ? base : {
				...base,
				path
			};
		}
		/**
		* Resolve this session's plan pointer through the Host.
		* @param rpc - the connection plugin RPC face; absent on a Host that exposes none.
		* @param sessionId - the session that owns the review.
		* @param signal - optional cancellation.
		* @param persist - ask the Host to write the plan document (goal arming only).
		* @returns the pointer, or {@link UNREADABLE_PLAN} when the Host cannot answer.
		*/
		async function fetchPlanEvent(rpc, sessionId, signal, persist = false) {
			if (rpc === void 0 || sessionId.trim() === "") return UNREADABLE_PLAN;
			try {
				const response = await callPluginRpc(rpc, METHOD, ENDPOINT, persist ? {
					sessionId,
					persist: true
				} : { sessionId }, signal);
				return response.ok ? decodePlanEventPointer(response.value) : UNREADABLE_PLAN;
			} catch {
				return UNREADABLE_PLAN;
			}
		}
		/** Endpoint that writes the plan document from the text the card holds. */
		const WRITE_ENDPOINT = "plan-write";
		/**
		* Decode one write answer.
		* @param value - the value the RPC resolved to.
		* @returns the path when the write landed, otherwise the reason.
		*/
		function decodePlanWrite(value) {
			const record = value !== null && typeof value === "object" && !Array.isArray(value) ? value : void 0;
			const path = decodePlanPath(record?.["path"]);
			if (path !== void 0) return { path };
			const reason = record?.["reason"];
			return typeof reason === "string" && reason !== "" ? { reason } : {};
		}
		/**
		* Write the plan document through the Host.
		*
		* The text travels from the card, so this needs neither the session log nor a seq:
		* arming a goal keeps working on a session whose plan call sits outside any log
		* window this process would read.
		* @param rpc - the connection plugin RPC face; absent on a Host that exposes none.
		* @param sessionId - the session that owns the review.
		* @param plan - the approved plan markdown.
		* @param callId - the logged call id, for provenance only.
		* @param signal - optional cancellation.
		* @returns the written path, or a reason.
		*/
		async function writePlanDocumentViaHost(rpc, sessionId, plan, callId, signal) {
			if (rpc === void 0 || sessionId.trim() === "" || plan.trim() === "") return { reason: "no-input" };
			try {
				const response = await callPluginRpc(rpc, METHOD, WRITE_ENDPOINT, callId === void 0 ? {
					sessionId,
					plan
				} : {
					sessionId,
					plan,
					callId
				}, signal);
				return response.ok ? decodePlanWrite(response.value) : { reason: "endpoint-unavailable" };
			} catch {
				return { reason: "transport" };
			}
		}
		//#endregion
		//#region src/picker/pending-dismissal.ts
		/** Raised when the running Host exposes neither withdrawal verb. */
		var PlanDismissalUnsupportedError = class extends Error {
			constructor(message) {
				super(message);
				this.name = "PlanDismissalUnsupportedError";
			}
		};
		/**
		* Withdraw a pending card so the human can talk instead, on either generation.
		* @param wait - the matched pending question carrier.
		* @returns Which verb withdrew the card.
		* @throws {PlanDismissalUnsupportedError} when the carrier exposes neither verb.
		*/
		async function dismissPendingQuestion(wait) {
			if (typeof wait.dismiss === "function") {
				await wait.dismiss();
				return "dismiss";
			}
			if (typeof wait.cancel === "function") {
				await wait.cancel();
				return "cancel";
			}
			throw new PlanDismissalUnsupportedError("this DSH Host exposes neither PendingQuestion.dismiss() (0.2.x) nor PendingQuestion.cancel() (0.1.x)");
		}
		//#endregion
		//#region src/picker/discuss-plan.ts
		/**
		* Withdraw the review by interrupting the turn, then make sure it is gone.
		*
		* Order matters: cancellation is what keeps the work details expanded, so it is
		* tried first. The released withdrawal then runs regardless, because a resolved
		* cancellation says nothing about the pending question; only a probe that observes
		* the question is already settled lets it be skipped. A failed withdrawal is
		* surfaced unless that same probe shows the card went away meanwhile.
		*
		* @param cancelTurn - the session cancel seam; absent on a Host without one.
		* @param sessionId - the session whose turn is being withdrawn.
		* @param dismiss - the withdrawn `PendingQuestion` withdrawal.
		* @param isStillPending - observes whether the Host still waits on the review.
		* @returns Which route withdrew the review.
		*/
		async function discussPlan(cancelTurn, sessionId, dismiss, isStillPending) {
			const pending = () => isStillPending === void 0 ? true : isStillPending();
			let interrupted = false;
			if (cancelTurn !== void 0 && sessionId !== "") try {
				await cancelTurn(sessionId);
				interrupted = true;
			} catch {}
			const outcome = interrupted ? "interrupted" : "dismissed";
			if (interrupted && !pending()) return outcome;
			try {
				await dismiss();
			} catch (error) {
				if (!pending()) return outcome;
				throw error;
			}
			return outcome;
		}
		//#endregion
		//#region src/picker/plan-goal.ts
		/**
		* Strip the gateway's transport prefix from a Host message.
		*
		* The goal service throws `GoalError`, and the RPC gateway relays a thrown
		* error as `code: "gateway/internal"` with the original text still in
		* `message`. Showing `gateway/internal: goal "…" already exists…` to a human
		* buries the only sentence that matters, so the prefix is removed here.
		*/
		function normalizeHostMessage(message) {
			return message.replace(/^\s*gateway\/[a-z0-9-]+\s*:\s*/i, "").trim();
		}
		/**
		* Whether a refused goal call means "this session already has a goal".
		*
		* Two shapes reach here. A Host that returns the domain code says
		* `GOAL_ALREADY_EXISTS`; the gateway instead relays the thrown `GoalError` as
		* `gateway/internal` and keeps only the text, so the message itself has to be
		* recognised. The domain code is checked first and the text only decides the
		* message shape the Host is known to produce — a refusal for any other reason
		* must never clear the user's current goal.
		*/
		function isAlreadyExistsError(error) {
			if (error.code === "GOAL_ALREADY_EXISTS") return true;
			return /already exists with phase/i.test(error.message);
		}
		/** Codes that describe the transport, not the goal domain. */
		function isTransportCode(code) {
			return code === "GOAL_TRANSPORT" || code.startsWith("gateway/");
		}
		function failure(result, fallback) {
			if (result.ok) return { message: fallback };
			const { code, message } = result.error;
			const text = normalizeHostMessage(message);
			const wording = text === "" ? fallback : text;
			return isTransportCode(code) ? { message: wording } : {
				code,
				message: wording
			};
		}
		/**
		* Run one remote call, turning a rejected promise into a refused envelope.
		*
		* Generated remotes normally resolve `{ ok: false }`, but a transport failure
		* (or an older Host that rejects instead of answering) must not escape as an
		* unhandled rejection: the card would lose its error state and the plan would
		* stay pending with no explanation.
		*/
		async function guarded(call, fallback) {
			try {
				return await call();
			} catch (error) {
				const text = normalizeHostMessage(error instanceof Error ? error.message : String(error));
				return {
					ok: false,
					error: {
						code: "GOAL_TRANSPORT",
						message: text === "" ? fallback : text
					}
				};
			}
		}
		/**
		* Longest plan body an objective carries when the log pointer is unavailable.
		*
		* The round driver re-injects the objective every round, so this is a ceiling on
		* per-round cost, not a reading limit: the truncation note names the argument that
		* still holds the whole plan, so the model can ask for the rest instead of
		* summarising a fragment.
		*/
		const PLAN_BODY_FALLBACK_LIMIT = 4e3;
		/**
		* The project-relative document path, when it is safe to name in an objective.
		*
		* The path is validated rather than trusted: it travels into an instruction the
		* model executes, so a quote, a newline or a traversal segment would rewrite that
		* instruction. Anything unexpected drops the path and leaves the log pointer.
		* @param pointer - what the Host resolved.
		* @returns the path to name, or undefined.
		*/
		function planPathOf(pointer) {
			const path = pointer.path;
			if (typeof path !== "string") return void 0;
			const trimmed = path.trim();
			if (trimmed === "" || trimmed.length > 120) return void 0;
			if (!trimmed.startsWith(".dsh/plan/")) return void 0;
			if (trimmed.includes("..") || /["'\n\r]/.test(trimmed)) return void 0;
			return trimmed;
		}
		/**
		* The plan body an unreadable-pointer objective carries.
		*
		* @param plan - the reviewed plan markdown.
		* @returns the whole plan within {@link PLAN_BODY_FALLBACK_LIMIT}, or its head plus
		* a note naming where the rest still lives.
		*/
		function planBodyFor(plan) {
			const body = plan.trim();
			if (body.length <= 4e3) return body;
			return [
				body.slice(0, PLAN_BODY_FALLBACK_LIMIT),
				"",
				`…（正文超过 ${PLAN_BODY_FALLBACK_LIMIT} 字符，其余部分在最后一次 exit_plan_mode 的 plan 参数里）`
			].join("\n");
		}
		/**
		* The plan's title: its first non-blank line with markdown decoration removed.
		*
		* The objective needs a handle a human recognises without carrying the body,
		* which is the part the round driver would otherwise re-bill every round.
		* @param plan - the reviewed plan markdown.
		* @returns the title clipped to {@link PLAN_TITLE_LIMIT}; '' when no line has text.
		*/
		function planTitleOf(plan) {
			return (plan.split("\n").find((candidate) => candidate.trim() !== "") ?? "").trim().replace(/^[#>*\-+]+\s*/, "").replace(/[`*_]/g, "").trim().slice(0, 120);
		}
		/**
		* Build the goal objective for a reviewed plan.
		*
		* The objective names the plan and tells the model how to read it. Three shapes,
		* in order of preference: the project document written at arming time, the logged
		* plan call as a `session_event_read` fallback, and only when neither can be
		* proved the plan body itself (bounded). Two earlier shapes are deliberately not
		* used: a `dsh-resource://plan/...` address is resolved by the browser (ui-plan
		* pages the session log client-side), so the model could not read it at all; and
		* an unbounded body is re-injected into every goal round and re-billed per round.
		* @param sessionId - the session that owns the review.
		* @param ref - logged call identity plus the pending request key.
		* @param plan - the reviewed plan markdown (validated non-empty by the caller).
		* @param pointer - whether the logged plan can be read back, and at which seq.
		* @returns A bounded objective naming the plan and how to read it.
		*/
		function goalObjectiveFor(sessionId, _ref, plan, pointer) {
			const title = planTitleOf(plan);
			const document = planPathOf(pointer);
			const read = document !== void 0 ? [`读取完整计划：read(file_path="${document}")`, ...pointer.readable && pointer.seq !== void 0 ? [`（若该文件不存在，改读 session_event_read(session_id="${sessionId}", seq=${pointer.seq})）`] : []] : pointer.readable && pointer.seq !== void 0 ? [`读取完整计划：session_event_read(session_id="${sessionId}", seq=${pointer.seq})`] : [
				"下面是本次已批准计划的正文（会话日志里定位不到工具调用，故直接内嵌）：",
				"",
				planBodyFor(plan)
			];
			return [
				"持续推进本次会话里已批准的计划直到完成。",
				"",
				...title === "" ? [] : [`计划标题：${title}`],
				...read
			].join("\n");
		}
		/**
		* Make this plan the session's armed goal, replacing any unfinished goal.
		*
		* The objective names the plan and points at the logged call (see
		* {@link goalObjectiveFor}), because both earlier shapes failed: a
		* `dsh-resource://plan/...` address is browser-resolved and unreadable by the
		* model, while the plan's whole body is re-injected into every goal round.
		*
		* Ordering mirrors the card's own commit-then-answer rule: a refusal here keeps
		* the Plan pending instead of approving work that no goal tracks. The replace
		* path clears rather than edits so a new plan receives a fresh round budget —
		* `edit` would inherit the rounds the previous goal already spent.
		*
		* @param remote - the released goal remote, absent when no goal package is mounted.
		* @param sessionId - the session that owns both the review and the goal.
		* @param plan - the plan markdown under review (validated non-empty).
		* @param ref - the plan document identity used for its address.
		* @param pointer - whether the logged plan can be read back, and at which seq.
		* @returns Whether the goal now tracks this plan, or why it does not.
		*/
		async function setPlanAsGoal(remote, sessionId, plan, ref, pointer) {
			if (remote === void 0) return { kind: "unsupported" };
			if (plan.trim() === "") return {
				kind: "failed",
				code: "GOAL_INVALID_OBJECTIVE",
				message: "goal objective must be a non-empty string"
			};
			const objective = goalObjectiveFor(sessionId, ref, plan, pointer);
			const created = await guarded(() => remote.create(sessionId, { objective }), "the goal could not be created");
			if (created.ok) return {
				kind: "created",
				...created.value?.ref === void 0 ? {} : { ref: created.value.ref }
			};
			if (!isAlreadyExistsError(created.error)) return {
				kind: "failed",
				...failure(created, "the goal could not be created")
			};
			const current = await guarded(() => remote.get(sessionId), "the current goal could not be read for replacement");
			if (!current.ok) return {
				kind: "failed",
				...failure(current, "the current goal could not be read for replacement")
			};
			const live = current.value;
			if (live === void 0 || live === null) {
				const again = await guarded(() => remote.create(sessionId, { objective }), "the goal could not be created");
				if (again.ok) return {
					kind: "created",
					...again.value?.ref === void 0 ? {} : { ref: again.value.ref }
				};
				return {
					kind: "failed",
					...failure(again, "the goal could not be created")
				};
			}
			const cleared = await guarded(() => remote.clear(sessionId, {
				id: live.id,
				revision: live.revision
			}), "the current goal could not be cleared");
			if (!cleared.ok) return {
				kind: "failed",
				...failure(cleared, "the current goal could not be cleared")
			};
			const retry = await guarded(() => remote.create(sessionId, { objective }), "the goal could not be created");
			if (retry.ok) return {
				kind: "replaced",
				...retry.value?.ref === void 0 ? {} : { ref: retry.value.ref }
			};
			return {
				kind: "failed",
				...failure(retry, "the goal could not be created")
			};
		}
		/**
		* Drop a goal this card armed, when the answer it was armed for never landed.
		*
		* The order (arm, then answer) is what keeps a refused approval from leaving
		* unapproved work tracked. The reverse case exists too: the goal was armed and
		* the answer was refused terminally (another client already settled the review),
		* and the armed goal would keep driving a plan nobody approved. Best effort —
		* the refusal itself is what the human needs to see.
		* @param remote - the released goal remote, absent when no goal package is mounted.
		* @param sessionId - the session that owns the goal.
		* @param ref - the goal identity returned by {@link setPlanAsGoal}.
		* @returns whether the goal was dropped.
		*/
		async function clearArmedGoal(remote, sessionId, ref) {
			if (remote === void 0 || ref === void 0) return false;
			return (await guarded(() => remote.clear(sessionId, {
				id: ref.id,
				revision: ref.revision
			}), "the goal could not be cleared")).ok;
		}
		const CONTEXT_SUFFIX = /-(\d+)(k|m)$/iu;
		/** Peel Fast and `-<n>k` / `-<n>m` in either order. Product names like `-max` stay. */
		function parsePickerId(id) {
			let rest = id;
			let fast = false;
			let contextTier = null;
			let contextTokens;
			for (;;) {
				if (rest.endsWith("-fast") && rest.length > 5) {
					rest = rest.slice(0, -5);
					fast = true;
					continue;
				}
				const match = CONTEXT_SUFFIX.exec(rest);
				if (match !== null && match.index > 0) {
					const n = Number(match[1]);
					const unit = match[2].toLowerCase();
					rest = rest.slice(0, match.index);
					contextTier = `${n}${unit}`;
					contextTokens = unit === "m" ? n * 1e6 : n * 1e3;
					continue;
				}
				break;
			}
			return {
				base: rest,
				fast,
				contextTier,
				...contextTokens === void 0 ? {} : { contextTokens }
			};
		}
		/** Catalog id for a standard-row window that the Host did not publish. UI localizes this. */
		const STANDARD_CONTEXT_LABEL = "standard";
		/** Human label for a context tier: 1M, 272K, or STANDARD_CONTEXT_LABEL when its window is unknown. */
		function contextTierLabel(tier, tokens) {
			if (tier === null) return tokens === void 0 ? STANDARD_CONTEXT_LABEL : formatWindow$1(tokens);
			const match = /^(\d+)(k|m)$/iu.exec(tier);
			if (match !== null) return `${match[1]}${match[2].toUpperCase()}`;
			return tokens === void 0 ? tier : formatWindow$1(tokens);
		}
		/** Compact token window for trigger / context-cell copy. */
		function formatWindow$1(tokens) {
			if (tokens >= 1e6 && tokens % 1e6 === 0) return `${tokens / 1e6}M`;
			if (tokens >= 1e3 && tokens % 1e3 === 0) return `${tokens / 1e3}K`;
			if (tokens >= 1e3) return `${Math.round(tokens / 1e3)}K`;
			return String(tokens);
		}
		/** Standard-row window when the Host directory omits contextWindow. */
		function impliedStandardTokens(base) {
			if (/^gpt-5\.6(?:-|$)/u.test(base)) return 272e3;
		}
		/** Label a selected variant from catalog identity, never from stale session pressure. */
		function contextLabelForMember(family, member) {
			const tokens = member.contextTokens ?? (member.contextTier === null ? impliedStandardTokens(family.base) : void 0);
			return contextTierLabel(member.contextTier, tokens);
		}
		function memberOf(model) {
			const parsed = parsePickerId(model.id);
			return {
				model,
				fast: parsed.fast,
				contextTier: parsed.contextTier,
				...parsed.contextTokens === void 0 ? {} : { contextTokens: parsed.contextTokens },
				thinking: model.reasoning !== void 0
			};
		}
		/** Group directory rows by provider + peeled base. */
		function groupFamilies(groups) {
			const families = [];
			const index = /* @__PURE__ */ new Map();
			for (const group of groups) for (const model of group.models) {
				const parsed = parsePickerId(model.id);
				const key = `${group.id}\0${parsed.base}`;
				let family = index.get(key);
				if (family === void 0) {
					family = {
						provider: group.id,
						providerName: group.name,
						base: parsed.base,
						name: displayNameOf(model.name, parsed),
						members: []
					};
					index.set(key, family);
					families.push(family);
				}
				family.members.push(memberOf(model));
				if (!parsed.fast && parsed.contextTier === null) family.name = displayNameOf(model.name, parsed);
			}
			return families.flatMap(splitWithoutStandardRow);
		}
		/**
		* Split a family that has no standard row back into one row per model.
		*
		* A vendor always ships the untiered id next to its tiered variants, so a family
		* whose members are ALL tiered is a naming collision, not one model with two
		* windows: Magpie's `group/free-1m` and `group/free-200k` are two routing groups
		* that happened to end in a window-shaped suffix. Splitting keeps both visible
		* instead of hiding one behind a context selector that changes the upstream.
		* @param family - one suffix family.
		* @returns the family, or one family per member when no standard row exists.
		*/
		function splitWithoutStandardRow(family) {
			if (family.members.length < 2) return [family];
			if (family.members.some((member) => member.contextTier === null)) return [family];
			return family.members.map((member) => ({
				provider: family.provider,
				providerName: family.providerName,
				base: member.model.id,
				name: displayNameOf(member.model.name, {
					base: member.model.id,
					fast: member.fast,
					contextTier: null
				}),
				members: [{
					model: member.model,
					fast: member.fast,
					thinking: member.thinking,
					contextTier: null
				}]
			}));
		}
		/** Locate the family that owns a provider/model pair. */
		function findFamily(families, provider, modelId) {
			return families.find((family) => family.provider === provider && family.members.some((member) => member.model.id === modelId));
		}
		/** Locate one family member by catalog id. */
		function findMember(family, modelId) {
			return family.members.find((member) => member.model.id === modelId);
		}
		/** Pick a sibling after toggling Fast / context / thinking, keeping the other axes. */
		function pickVariant(family, current, patch) {
			const fast = patch.fast ?? current.fast;
			const contextTier = patch.contextTier !== void 0 ? patch.contextTier : current.contextTier;
			const thinking = patch.thinking ?? current.thinking;
			const exact = family.members.find((member) => member.fast === fast && member.contextTier === contextTier && member.thinking === thinking);
			if (exact !== void 0) return exact;
			const sameTier = family.members.find((member) => member.fast === fast && member.contextTier === contextTier);
			if (sameTier !== void 0) return sameTier;
			return family.members.find((member) => member.fast === fast) ?? family.members[0] ?? current;
		}
		/** Fast row appears only when both a Fast and a non-Fast sibling exist. */
		function familyHasFast(family) {
			return family.members.some((member) => member.fast) && family.members.some((member) => !member.fast);
		}
		function displayNameOf(name, parsed) {
			let next = name;
			if (parsed.fast) next = next.replace(/\s+Fast$/iu, "");
			if (parsed.contextTier !== null) next = next.replace(/\s+(?:Max|1M)$/iu, "");
			return next.replace(/\s+/gu, " ").trim() || name;
		}
		/** Provider sections in catalog order, for the model pane. */
		function sectionFamilies(families) {
			const sections = [];
			const index = /* @__PURE__ */ new Map();
			for (const family of families) {
				let section = index.get(family.provider);
				if (section === void 0) {
					section = {
						provider: family.provider,
						providerName: family.providerName,
						families: []
					};
					index.set(family.provider, section);
					sections.push(section);
				}
				section.families.push(family);
			}
			return sections;
		}
		/** Unique context tiers in catalog order. */
		function contextTiers(family, standardTokens) {
			const seen = /* @__PURE__ */ new Set();
			const rows = [];
			for (const member of family.members) {
				const tokens = member.contextTier === null ? member.contextTokens ?? standardTokens ?? impliedStandardTokens(family.base) : member.contextTokens;
				const label = contextTierLabel(member.contextTier, tokens);
				if (seen.has(label)) continue;
				seen.add(label);
				rows.push({
					tier: member.contextTier,
					label,
					...tokens === void 0 ? {} : { tokens }
				});
			}
			return rows;
		}
		/** Context row appears only when the family has more than one tier. */
		function familyHasContextChoices(family) {
			return contextTiers(family).length > 1;
		}
		/** Thinking on/off siblings at the current Fast + context axes, or null. */
		function thinkingSiblings(family, current) {
			const on = family.members.find((member) => member.fast === current.fast && member.contextTier === current.contextTier && member.thinking);
			const off = family.members.find((member) => member.fast === current.fast && member.contextTier === current.contextTier && !member.thinking);
			if (on === void 0 || off === void 0) return null;
			return {
				on,
				off
			};
		}
		/** Case-insensitive local search over family name, base, and provider. */
		function filterFamilies(families, query) {
			const needle = query.trim().toLowerCase();
			if (needle.length === 0) return [...families];
			return families.filter((family) => family.name.toLowerCase().includes(needle) || family.base.toLowerCase().includes(needle) || family.providerName.toLowerCase().includes(needle) || family.members.some((member) => member.model.id.toLowerCase().includes(needle)));
		}
		/** Build a Host selection from a member, preserving or defaulting effort. */
		function selectionOf(family, member, reasoningEffort) {
			const reasoning = member.model.reasoning;
			const effort = reasoningEffort !== void 0 && reasoning?.efforts.some((level) => level.id === reasoningEffort) ? reasoningEffort : reasoning?.defaultEffort;
			return {
				provider: family.provider,
				model: member.model.id,
				...effort === void 0 ? {} : { reasoningEffort: effort }
			};
		}
		//#endregion
		//#region src/picker/selection-feedback.ts
		/**
		* Immediate picker feedback around an asynchronous Host model selection.
		*
		* A refused `select` used to escape as an unhandled rejection: the picker had
		* already left its surface (`showFeedback` ran), so nothing re-enabled it and
		* nothing told the human why. The optional `failed` callback is that half of
		* the settle.
		* @param select - the Host round trip that commits the choice.
		* @param showFeedback - runs synchronously, before the wait.
		* @param settle - runs with the accepted outcome.
		* @param failed - runs when the round trip was refused.
		*/
		async function beginSelection(select, showFeedback, settle, failed) {
			showFeedback();
			try {
				settle(await select());
			} catch {
				failed?.();
			}
		}
		//#endregion
		//#region src/client/picker/popup-dismissal.ts
		/** Install capture-phase outside-pointer dismissal and optional mobile Back registration. */
		function installPickerDismissal({ documentTarget, surfaceId, interaction, trigger, popup, dismiss }) {
			let unregister = () => {};
			try {
				unregister = interaction?.registerSurface({
					id: surfaceId,
					kind: "popup",
					dismiss: () => {
						dismiss();
					}
				}) ?? unregister;
			} catch (error) {
				console.warn("dsh-model-switch: optional interaction surface registration failed", error);
			}
			const onPointerDown = (event) => {
				const target = event.target;
				if (!(target instanceof Node)) return;
				if (trigger()?.contains(target) || popup()?.contains(target)) return;
				dismiss();
			};
			documentTarget.addEventListener("pointerdown", onPointerDown, true);
			return () => {
				documentTarget.removeEventListener("pointerdown", onPointerDown, true);
				unregister();
			};
		}
		//#endregion
		//#region src/client/picker/popup-placement.ts
		function samePlacement(left, right) {
			return left !== void 0 && left["--dsh-menu-top"] === right["--dsh-menu-top"] && left["--dsh-menu-right"] === right["--dsh-menu-right"] && left["--dsh-menu-max-height"] === right["--dsh-menu-max-height"] && left.visibility === right.visibility;
		}
		/**
		* Narrow-screen reservation: the right clamp keeps this much viewport width
		* clear to the menu's left even when right-aligning to the trigger would
		* push the left edge off-screen (the pre-portal behavior base).
		*/
		const PREFERRED_WIDTH = 320;
		const FALLBACK_WIDTH = 280;
		const FALLBACK_HEIGHT = 220;
		/**
		* Position the portaled picker menu in viewport coordinates, right-aligned to
		* its trigger and preferring the space above it, clamped to the viewport.
		*/
		/**
		* Position the portaled picker menu in viewport coordinates, right-aligned to
		* its trigger and preferring the space above it, clamped to the viewport.
		*
		* The height clamp is the viewport budget only (never a content measurement):
		* the stylesheet caps the box at that budget, so taller menu panes grow into
		* it naturally and a later ResizeObserver pass only re-reads the rendered box
		* to re-anchor the trigger edge. Capping from the measured box would instead
		* lock the menu at whatever height it first rendered with.
		*/
		function placeComposerPopup({ trigger, menu, viewport, gutter = 8 }) {
			const maxWidth = Math.max(0, viewport.width - gutter * 2);
			const width = Math.min(menu.width || FALLBACK_WIDTH, maxWidth);
			const reserve = Math.max(Math.min(PREFERRED_WIDTH, maxWidth), width);
			const right = Math.min(Math.max(gutter, viewport.width - trigger.right), Math.max(gutter, viewport.width - gutter - reserve));
			const spaceAbove = Math.max(0, trigger.top - gutter * 2);
			const spaceBelow = Math.max(0, viewport.height - trigger.bottom - gutter * 2);
			const placeAbove = spaceAbove >= Math.min(menu.height, 180) || spaceAbove >= spaceBelow;
			const availableHeight = Math.max(0, (placeAbove ? spaceAbove : spaceBelow) - gutter);
			return {
				"--dsh-menu-top": `${placeAbove ? Math.max(gutter, trigger.top - gutter - Math.min(menu.height || FALLBACK_HEIGHT, availableHeight)) : Math.min(Math.max(gutter, trigger.bottom + gutter), Math.max(gutter, viewport.height - gutter - Math.min(menu.height || FALLBACK_HEIGHT, availableHeight)))}px`,
				"--dsh-menu-right": `${right}px`,
				"--dsh-menu-max-height": `${availableHeight}px`,
				visibility: "visible"
			};
		}
		//#endregion
		//#region src/client/picker/useComposerPickerSurface.ts
		/** camelCase React style keys to hyphenated CSS custom-value writes. */
		function applyPopupStyle(target, style) {
			if (target === void 0) return;
			for (const [property, value] of Object.entries(style)) {
				if (value === void 0) continue;
				const rendered = typeof value === "number" && property !== "zIndex" ? `${value}px` : String(value);
				target.setProperty(property.replace(/[A-Z]/gu, (char) => `-${char.toLowerCase()}`), rendered);
			}
		}
		/** Own popup activation, viewport placement, and dismissal behind one internal seam. */
		function useComposerPickerSurface(options) {
			const [open, setOpen] = (0, react.useState)(false);
			const triggerRef = (0, react.useRef)(null);
			const menuRef = (0, react.useRef)(null);
			const placementRef = (0, react.useRef)(void 0);
			const pointerOpenIntent = (0, react.useRef)(null);
			const callbacks = (0, react.useRef)({
				onOpen: options.onOpen,
				onClose: options.onClose
			});
			callbacks.current = {
				onOpen: options.onOpen,
				onClose: options.onClose
			};
			const lockedRef = (0, react.useRef)(options.locked);
			lockedRef.current = options.locked;
			const id = (0, react.useId)();
			const close = (0, react.useCallback)((restoreFocus = false) => {
				setOpen(false);
				placementRef.current = void 0;
				callbacks.current.onClose();
				if (restoreFocus) queueMicrotask(() => {
					triggerRef.current?.focus();
				});
			}, []);
			const show = () => {
				if (lockedRef.current) return;
				callbacks.current.onOpen();
				setOpen(true);
				if (options.tone !== "capsule") options.reload();
			};
			(0, react.useEffect)(() => {
				if (options.locked) close();
			}, [close, options.locked]);
			/**
			* Keep the portaled menu glued to its trigger in viewport coordinates:
			* measure once per commit, then follow resizes, scrolls, and menu size
			* changes through listeners instead of re-rendering.
			*/
			(0, react.useLayoutEffect)(() => {
				if (!open || typeof window === "undefined") return;
				const place = () => {
					const trigger = triggerRef.current;
					const menu = menuRef.current;
					if (trigger === null || menu === null) return;
					const rect = trigger.getBoundingClientRect();
					const measured = menu.getBoundingClientRect();
					const bounds = {
						width: measured.width || Math.min(280, window.innerWidth - 16),
						height: measured.height || menu.scrollHeight || 220
					};
					const next = placeComposerPopup({
						trigger: rect,
						menu: {
							width: bounds.width,
							height: bounds.height
						},
						viewport: {
							width: window.innerWidth,
							height: window.innerHeight
						}
					});
					if (samePlacement(placementRef.current, next)) return;
					placementRef.current = next;
					applyPopupStyle(menu.style, next);
				};
				place();
				const trigger = triggerRef.current;
				const menu = menuRef.current;
				const observer = typeof ResizeObserver === "undefined" ? void 0 : new ResizeObserver(place);
				if (trigger !== null) observer?.observe(trigger);
				if (menu !== null) observer?.observe(menu);
				window.addEventListener("resize", place);
				window.addEventListener("scroll", place, true);
				return () => {
					observer?.disconnect();
					window.removeEventListener("resize", place);
					window.removeEventListener("scroll", place, true);
				};
			}, [open, options.pane]);
			(0, react.useEffect)(() => {
				if (!open || typeof document === "undefined") return;
				const interaction = options.resolveInteractionOperations?.();
				return installPickerDismissal({
					documentTarget: document,
					surfaceId: "composer-model-picker-" + id,
					...interaction === void 0 ? {} : { interaction },
					trigger: () => triggerRef.current,
					popup: () => menuRef.current,
					dismiss: close
				});
			}, [
				close,
				id,
				open,
				options.resolveInteractionOperations
			]);
			return {
				id,
				open,
				triggerRef,
				menuRef,
				show,
				close,
				onTriggerPointerDown: (event) => {
					event.stopPropagation();
					pointerOpenIntent.current = {
						open: !open,
						until: Date.now() + 750
					};
				},
				onTriggerClick: (event) => {
					event?.stopPropagation();
					const intent = pointerOpenIntent.current;
					const desiredOpen = intent !== null && Date.now() <= intent.until ? intent.open : !open;
					if (intent !== null && Date.now() > intent.until) pointerOpenIntent.current = null;
					if (desiredOpen) show();
					else close();
				}
			};
		}
		[
			"[data-provider-card]{box-sizing:border-box;width:100%;min-width:0;list-style:none;margin:0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;overflow:visible}",
			"[data-provider-card-header]{box-sizing:border-box;width:100%;min-height:76px!important;display:flex;align-items:center;justify-content:space-between;gap:16px;border:0;padding:12px 14px!important;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer}",
			"[data-provider-body][hidden]{display:none!important}",
			"[data-provider-role-badge] svg{width:12px;height:12px}",
			"[data-provider-card-header]:hover{background:color-mix(in srgb, var(--dsw-alias-label-primary) 4%, transparent)}",
			"[data-provider-body]{display:flex;flex-direction:column;gap:18px;border-top:1px solid var(--dsw-alias-border-l2);padding:16px 14px 18px}",
			"[data-provider-model]{display:flex;align-items:center;gap:9px;min-height:40px}",
			"[data-provider-quota-mini]{display:block}",
			"[data-providers-list]{display:flex;flex-direction:column}",
			"[data-providers-list] [data-sortable-row]+[data-sortable-row]{border-top:1px solid var(--dsw-alias-border-l2)}",
			"[data-providers-section]{container-type:inline-size}",
			"@media (max-width:680px){[data-provider-card-header]{min-height:106px!important;padding:17px 4px!important}[data-provider-header-main]{display:grid!important;grid-template-columns:minmax(0,1fr) auto;gap:7px 9px!important;align-items:center}[data-provider-header-identity]{grid-column:1;grid-row:1;gap:9px!important}[data-provider-header-mark]{width:25px!important;height:25px!important}[data-provider-role-badge]{margin-left:4px;font-size:9px!important}[data-provider-role-badge] svg{width:11px!important;height:11px!important}[data-provider-header-side]{grid-column:2;grid-row:1;justify-self:end}[data-provider-header-side] [data-provider-header-chevron]{width:18px}[data-provider-quota-mini]{grid-column:1;grid-row:2;width:auto!important;max-width:none!important;text-align:left;padding-left:34px!important}[data-provider-header-status]{grid-column:2;grid-row:2;width:auto!important;max-width:100px}[data-provider-model]{min-height:48px}[data-provider-model] input[type=checkbox]{width:17px;height:17px}[data-providers-section] button,[data-provider-card] button{min-height:44px}}",
			"@container (max-width:540px){[data-provider-card-header]{min-height:106px!important;padding:17px 4px!important}[data-provider-header-main]{display:grid!important;grid-template-columns:minmax(0,1fr) auto;gap:7px 9px!important;align-items:center}[data-provider-header-identity]{grid-column:1;grid-row:1;gap:9px!important}[data-provider-header-mark]{width:25px!important;height:25px!important}[data-provider-role-badge]{margin-left:4px;font-size:9px!important}[data-provider-role-badge] svg{width:11px!important;height:11px!important}[data-provider-header-side]{grid-column:2;grid-row:1;justify-self:end}[data-provider-header-side] [data-provider-header-chevron]{width:18px}[data-provider-quota-mini]{grid-column:1;grid-row:2;width:auto!important;max-width:none!important;text-align:left;padding-left:34px!important}[data-provider-header-status]{grid-column:2;grid-row:2;width:auto!important;max-width:100px}[data-provider-model]{min-height:48px}[data-provider-model] input[type=checkbox]{width:17px;height:17px}[data-providers-section] button,[data-provider-card] button{min-height:44px}}",
			"@media (pointer:coarse){[data-sortable-handle],[data-sortable-move]{min-width:44px;min-height:44px}}"
		].join("\n");
		function Svg(props) {
			return (0, react_jsx_runtime.jsxs)("svg", {
				className: "pu-logo",
				viewBox: props.viewBox,
				preserveAspectRatio: "xMidYMid meet",
				"aria-hidden": true,
				children: [
					" ",
					props.children,
					" "
				]
			});
		}
		const DEEPSEEK_FISH_PATH = "M22.9168 1.43018C22.6713 1.31018 22.5658 1.53918 22.4223 1.65519C22.3733 1.69269 22.3318 1.74169 22.2903 1.78669C21.9317 2.1697 21.5127 2.42121 20.9657 2.39121C20.1657 2.34621 19.4827 2.59771 18.8787 3.20973C18.7502 2.45521 18.3236 2.0047 17.6746 1.71569C17.3351 1.56568 16.9916 1.41518 16.7536 1.08867C16.5876 0.856163 16.5421 0.597155 16.4591 0.341647C16.4061 0.187643 16.3536 0.0301382 16.1761 0.00363739C15.9836 -0.0263635 15.9081 0.135141 15.8326 0.270145C15.5306 0.822162 15.4136 1.43018 15.4251 2.0462C15.4516 3.43174 16.0366 4.53527 17.1991 5.3203C17.3311 5.4103 17.3651 5.5003 17.3236 5.63181C17.2441 5.90231 17.1501 6.16482 17.0671 6.43533C17.0141 6.60784 16.9351 6.64584 16.7501 6.57033C16.1121 6.30383 15.5611 5.90931 15.074 5.4328C14.2475 4.63328 13.5 3.75075 12.568 3.05973C12.349 2.89822 12.13 2.74822 11.9034 2.60522C10.9524 1.68169 12.028 0.923165 12.277 0.833162C12.5375 0.739159 12.3675 0.41615 11.5259 0.42015C10.6844 0.42365 9.91439 0.705658 8.93286 1.08117C8.78935 1.13767 8.63835 1.17867 8.48384 1.21267C7.59332 1.04367 6.66829 1.00617 5.70226 1.11517C3.88321 1.31768 2.43016 2.1777 1.36213 3.64575C0.0790928 5.4103 -0.222916 7.41536 0.146595 9.50642C0.535106 11.7105 1.66014 13.535 3.38869 14.9616C5.18125 16.4406 7.24581 17.1657 9.60138 17.0266C11.0319 16.9441 12.6245 16.7526 14.421 15.2321C14.874 15.4576 15.3496 15.5476 16.1381 15.6151C16.7456 15.6716 17.3306 15.5851 17.7836 15.4911C18.4931 15.3411 18.4441 14.6841 18.1876 14.5636C16.1081 13.595 16.5646 13.9891 16.1496 13.67C17.2061 12.42 18.8202 10.1979 19.3182 7.17235C19.3672 6.83834 19.4297 6.36783 19.4222 6.09732C19.4182 5.93231 19.4562 5.86831 19.6447 5.84931C20.1657 5.78931 20.6712 5.64681 21.1357 5.3913C22.4833 4.65528 23.0268 3.44624 23.1548 1.9972C23.1738 1.77569 23.1508 1.54668 22.9168 1.43018ZM11.1749 14.4736C9.15936 12.889 8.18184 12.3675 7.77832 12.39C7.40081 12.4125 7.46881 12.8445 7.55182 13.126C7.63882 13.404 7.75182 13.5955 7.91033 13.8396C8.01983 14.0011 8.09533 14.2411 7.80083 14.4216C7.15181 14.8231 6.02327 14.2866 5.97027 14.2601C4.65673 13.4865 3.5587 12.4655 2.78467 11.069C2.03715 9.72493 1.60314 8.28289 1.53164 6.74384C1.51264 6.37233 1.62214 6.24082 1.99215 6.17332C2.47916 6.08332 2.98118 6.06432 3.46769 6.13582C5.52476 6.43633 7.27581 7.35586 8.74385 8.8129C9.58188 9.64243 10.2159 10.634 10.8689 11.6025C11.5634 12.631 12.3105 13.611 13.262 14.4146C13.598 14.6961 13.866 14.9101 14.1225 15.0681C13.349 15.1546 12.058 15.1731 11.1749 14.4746L11.1749 14.4736ZM12.141 8.25988C12.141 8.09488 12.273 7.96338 12.439 7.96338C12.4765 7.96338 12.5105 7.97088 12.541 7.98188C12.5825 7.99688 12.6205 8.01938 12.6505 8.05338C12.7035 8.10588 12.7335 8.18088 12.7335 8.25988C12.7335 8.42489 12.6015 8.55639 12.4355 8.55639C12.2695 8.55639 12.141 8.42489 12.141 8.25988ZM15.1415 9.79893C14.949 9.87793 14.7565 9.94544 14.5715 9.95294C14.2845 9.96794 13.9715 9.85143 13.8015 9.70893C13.5375 9.48742 13.3485 9.36342 13.2695 8.97691C13.2355 8.8119 13.2545 8.55639 13.2845 8.40989C13.3525 8.09438 13.277 7.89187 13.0545 7.70787C12.8735 7.55786 12.643 7.51636 12.39 7.51636C12.2955 7.51636 12.209 7.47486 12.1445 7.44136C12.039 7.38886 11.9519 7.25735 12.035 7.09585C12.0615 7.04335 12.19 6.91584 12.22 6.89334C12.5635 6.69784 12.9595 6.76184 13.326 6.90834C13.6655 7.04735 13.9225 7.30236 14.292 7.66287C14.6695 8.09838 14.7375 8.21838 14.9525 8.54539C15.1225 8.8009 15.277 9.06341 15.3831 9.36392C15.4471 9.55142 15.3641 9.70493 15.1415 9.79893Z";
		const GENERIC_GLOBE_PATH = "M7.00018 0.353516C10.6708 0.353535 13.6468 3.32958 13.6469 7.00018C13.6468 10.6708 10.6708 13.6468 7.00018 13.6469C3.32957 13.6468 0.353535 10.6708 0.353516 7.00018C0.353535 3.32957 3.32957 0.353531 7.00018 0.353516ZM5.44643 7.59661C5.49463 8.97506 5.70762 10.191 6.02136 11.0793C6.20141 11.5891 6.40328 11.9585 6.59898 12.1889C6.79501 12.4196 6.93213 12.454 7.00018 12.454C7.06822 12.454 7.20533 12.4197 7.40138 12.1889C7.59708 11.9585 7.79895 11.589 7.979 11.0793C8.29274 10.191 8.50574 8.97506 8.55394 7.59661H5.44643ZM1.57861 7.59661C1.80785 9.70467 3.2386 11.4509 5.1715 12.1388C5.07135 11.9317 4.97972 11.7098 4.89746 11.477C4.53084 10.4391 4.30224 9.0828 4.25357 7.59661H1.57861ZM9.74679 7.59661C9.69813 9.0828 9.46952 10.4391 9.1029 11.477C9.0206 11.7099 8.92818 11.9316 8.82797 12.1388C10.7613 11.4511 12.1925 9.70496 12.4218 7.59661H9.74679ZM5.1706 1.8616C3.23814 2.54963 1.80876 4.29604 1.5795 6.40376H4.25357C4.30224 4.91756 4.53083 3.56129 4.89746 2.5234C4.97968 2.29066 5.07051 2.0686 5.1706 1.8616ZM7.00018 1.54637C6.93213 1.54638 6.79503 1.5807 6.59898 1.81145C6.40332 2.04177 6.20139 2.41058 6.02136 2.92012C5.70754 3.80851 5.49461 5.02499 5.44643 6.40376H8.55394C8.50575 5.025 8.29282 3.80851 7.979 2.92012C7.79898 2.41059 7.59705 2.04177 7.40138 1.81145C7.20531 1.58067 7.06823 1.54637 7.00018 1.54637ZM8.82887 1.8616C8.92902 2.0687 9.02064 2.29053 9.1029 2.5234C9.46953 3.56129 9.69812 4.91756 9.74679 6.40376H12.4209C12.1916 4.29575 10.7618 2.54943 8.82887 1.8616Z";
		function ProviderMark(props) {
			const raw = props.providerKey;
			switch (raw === "cursor-agent" || raw === "cursor" || raw === "acp-cursor" ? "llm-cursor" : raw === "claude-agent" || raw === "claude" || raw === "claude-code" || raw === "acp-claude" ? "llm-claude" : raw.startsWith("llm-") ? raw : raw === "opencode" ? "llm-opencode-go" : "llm-" + raw) {
				case "llm-claude": return (0, react_jsx_runtime.jsx)(Svg, {
					viewBox: "0 0 24 24",
					children: (0, react_jsx_runtime.jsx)("path", {
						fill: "currentColor",
						d: "m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z"
					})
				});
				case "llm-cursor": return (0, react_jsx_runtime.jsx)(Svg, {
					viewBox: "0.24 -1.44 23.6 26.88",
					children: (0, react_jsx_runtime.jsx)("path", {
						fill: "currentColor",
						d: "M11.503.131 1.891 5.678a.84.84 0 0 0-.42.726v11.188c0 .3.162.575.42.724l9.609 5.55a1 1 0 0 0 .998 0l9.61-5.55a.84.84 0 0 0 .42-.724V6.404a.84.84 0 0 0-.42-.726L12.497.131a1.01 1.01 0 0 0-.996 0M2.657 6.338h18.55c.263 0 .43.287.297.515L12.23 22.918c-.062.107-.229.064-.229-.06V12.335a.59.59 0 0 0-.295-.51l-9.11-5.257c-.109-.063-.064-.23.061-.23"
					})
				});
				case "llm-antigravity": return (0, react_jsx_runtime.jsx)(Svg, {
					viewBox: "13.4 8.4 142.1 129.9",
					children: (0, react_jsx_runtime.jsx)("path", {
						fill: "currentColor",
						d: "M84.5 16C64 16 57 39 49 67C42 93 36 111 24 122C18 128 22 132 28 132C42 132 50 116 59 99C66 85 72 78 84.5 78C97 78 103 85 110 99C119 116 127 132 141 132C147 132 151 128 145 122C133 111 127 93 120 67C112 39 105 16 84.5 16Z"
					})
				});
				case "llm-codex": return (0, react_jsx_runtime.jsx)(Svg, {
					viewBox: "-1.2 -1.44 26.6 26.88",
					children: (0, react_jsx_runtime.jsx)("path", {
						fill: "currentColor",
						d: "M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z"
					})
				});
				case "llm-ollama": return (0, react_jsx_runtime.jsx)(Svg, {
					viewBox: "1.8 -1.44 20.4 26.88",
					children: (0, react_jsx_runtime.jsx)("path", {
						fill: "currentColor",
						d: "M16.361 10.26a.894.894 0 0 0-.558.47l-.072.148.001.207c0 .193.004.217.059.353.076.193.152.312.291.448.24.238.51.3.872.205a.86.86 0 0 0 .517-.436.752.752 0 0 0 .08-.498c-.064-.453-.33-.782-.724-.897a1.06 1.06 0 0 0-.466 0zm-9.203.005c-.305.096-.533.32-.65.639a1.187 1.187 0 0 0-.06.52c.057.309.31.59.598.667.362.095.632.033.872-.205.14-.136.215-.255.291-.448.055-.136.059-.16.059-.353l.001-.207-.072-.148a.894.894 0 0 0-.565-.472 1.02 1.02 0 0 0-.474.007Zm4.184 2c-.131.071-.223.25-.195.383.031.143.157.288.353.407.105.063.112.072.117.136.004.038-.01.146-.029.243-.02.094-.036.194-.036.222.002.074.07.195.143.253.064.052.076.054.255.059.164.005.198.001.264-.03.169-.082.212-.234.15-.525-.052-.243-.042-.28.087-.355.137-.08.281-.219.324-.314a.365.365 0 0 0-.175-.48.394.394 0 0 0-.181-.033c-.126 0-.207.03-.355.124l-.085.053-.053-.032c-.219-.13-.259-.145-.391-.143a.396.396 0 0 0-.193.032zm.39-2.195c-.373.036-.475.05-.654.086-.291.06-.68.195-.951.328-.94.46-1.589 1.226-1.787 2.114-.04.176-.045.234-.045.53 0 .294.005.357.043.524.264 1.16 1.332 2.017 2.714 2.173.3.033 1.596.033 1.896 0 1.11-.125 2.064-.727 2.493-1.571.114-.226.169-.372.22-.602.039-.167.044-.23.044-.523 0-.297-.005-.355-.045-.531-.288-1.29-1.539-2.304-3.072-2.497a6.873 6.873 0 0 0-.855-.031zm.645.937a3.283 3.283 0 0 1 1.44.514c.223.148.537.458.671.662.166.251.26.508.303.82.02.143.01.251-.043.482-.08.345-.332.705-.672.957a3.115 3.115 0 0 1-.689.348c-.382.122-.632.144-1.525.138-.582-.006-.686-.01-.853-.042-.57-.107-1.022-.334-1.35-.68-.264-.28-.385-.535-.45-.946-.03-.192.025-.509.137-.776.136-.326.488-.73.836-.963.403-.269.934-.46 1.422-.512.187-.02.586-.02.773-.002zm-5.503-11a1.653 1.653 0 0 0-.683.298C5.617.74 5.173 1.666 4.985 2.819c-.07.436-.119 1.04-.119 1.503 0 .544.064 1.24.155 1.721.02.107.031.202.023.208a8.12 8.12 0 0 1-.187.152 5.324 5.324 0 0 0-.949 1.02 5.49 5.49 0 0 0-.94 2.339 6.625 6.625 0 0 0-.023 1.357c.091.78.325 1.438.727 2.04l.13.195-.037.064c-.269.452-.498 1.105-.605 1.732-.084.496-.095.629-.095 1.294 0 .67.009.803.088 1.266.095.555.288 1.143.503 1.534.071.128.243.393.264.407.007.003-.014.067-.046.141a7.405 7.405 0 0 0-.548 1.873c-.062.417-.071.552-.071.991 0 .56.031.832.148 1.279L3.42 24h1.478l-.05-.091c-.297-.552-.325-1.575-.068-2.597.117-.472.25-.819.498-1.296l.148-.29v-.177c0-.165-.003-.184-.057-.293a.915.915 0 0 0-.194-.25 1.74 1.74 0 0 1-.385-.543c-.424-.92-.506-2.286-.208-3.451.124-.486.329-.918.544-1.154a.787.787 0 0 0 .223-.531c0-.195-.07-.355-.224-.522a3.136 3.136 0 0 1-.817-1.729c-.14-.96.114-2.005.69-2.834.563-.814 1.353-1.336 2.237-1.475.199-.033.57-.028.776.01.226.04.367.028.512-.041.179-.085.268-.19.374-.431.093-.215.165-.333.36-.576.234-.29.46-.489.822-.729.413-.27.884-.467 1.352-.561.17-.035.25-.04.569-.04.319 0 .398.005.569.04a4.07 4.07 0 0 1 1.914.997c.117.109.398.457.488.602.034.057.095.177.132.267.105.241.195.346.374.43.14.068.286.082.503.045.343-.058.607-.053.943.016 1.144.23 2.14 1.173 2.581 2.437.385 1.108.276 2.267-.296 3.153-.097.15-.193.27-.333.419-.301.322-.301.722-.001 1.053.493.539.801 1.866.708 3.036-.062.772-.26 1.463-.533 1.854a2.096 2.096 0 0 1-.224.258.916.916 0 0 0-.194.25c-.054.109-.057.128-.057.293v.178l.148.29c.248.476.38.823.498 1.295.253 1.008.231 2.01-.059 2.581a.845.845 0 0 0-.044.098c0 .006.329.009.732.009h.73l.02-.074.036-.134c.019-.076.057-.3.088-.516.029-.217.029-1.016 0-1.258-.11-.875-.295-1.57-.597-2.226-.032-.074-.053-.138-.046-.141.008-.005.057-.074.108-.152.376-.569.607-1.284.724-2.228.031-.26.031-1.378 0-1.628-.083-.645-.182-1.082-.348-1.525a6.083 6.083 0 0 0-.329-.7l-.038-.064.131-.194c.402-.604.636-1.262.727-2.04a6.625 6.625 0 0 0-.024-1.358 5.512 5.512 0 0 0-.939-2.339 5.325 5.325 0 0 0-.95-1.02 8.097 8.097 0 0 1-.186-.152.692.692 0 0 1 .023-.208c.208-1.087.201-2.443-.017-3.503-.19-.924-.535-1.658-.98-2.082-.354-.338-.716-.482-1.15-.455-.996.059-1.8 1.205-2.116 3.01a6.805 6.805 0 0 0-.097.726c0 .036-.007.066-.015.066a.96.96 0 0 1-.149-.078A4.857 4.857 0 0 0 12 3.03c-.832 0-1.687.243-2.456.698a.958.958 0 0 1-.148.078c-.008 0-.015-.03-.015-.066a6.71 6.71 0 0 0-.097-.725C8.997 1.392 8.337.319 7.46.048a2.096 2.096 0 0 0-.585-.041Zm.293 1.402c.248.197.523.759.682 1.388.03.113.06.244.069.292.007.047.026.152.041.233.067.365.098.76.102 1.24l.002.475-.12.175-.118.178h-.278c-.324 0-.646.041-.954.124l-.238.06c-.033.007-.038-.003-.057-.144a8.438 8.438 0 0 1 .016-2.323c.124-.788.413-1.501.696-1.711.067-.05.079-.049.157.013zm9.825-.012c.17.126.358.46.498.888.28.854.36 2.028.212 3.145-.019.14-.024.151-.057.144l-.238-.06a3.693 3.693 0 0 0-.954-.124h-.278l-.119-.178-.119-.175.002-.474c.004-.669.066-1.19.214-1.772.157-.623.434-1.185.68-1.382.078-.062.09-.063.159-.012z"
					})
				});
				case "llm-grok": return (0, react_jsx_runtime.jsxs)(Svg, {
					viewBox: "-33.7 -30.4 629.4 604.9",
					children: [(0, react_jsx_runtime.jsx)("path", {
						fill: "currentColor",
						d: "M411 105C376 80 334 66 289 66C173 66 79 160 79 276C79 306 85 329 95 353C117 407 87 451 0 542L178 383C150 355 134 318 134 277C134 192 203 123 289 123C310 123 330 127 348 134Z"
					}), (0, react_jsx_runtime.jsx)("path", {
						fill: "currentColor",
						d: "M167 448L230 418C248 426 268 430 289 430C374 430 443 361 443 277C443 256 439 234 431 214C427 206 416 204 407 210L217 349L562 2C480 103 475 144 494 229C518 333 468 422 391 459C319 494 235 498 167 448Z"
					})]
				});
				case "llm-commandcode": return (0, react_jsx_runtime.jsxs)(Svg, {
					viewBox: "-8.2 -8.2 152.5 152.5",
					children: [
						(0, react_jsx_runtime.jsx)("path", {
							fill: "currentColor",
							d: "m0 66.7959c0-31.4879 0-47.2318 9.78204-57.01386 9.78206-9.78204 25.52596-9.78204 57.01396-9.78204h2.5357c31.4883 0 47.2323 0 57.0143 9.78204 9.782 9.78206 9.782 25.52596 9.782 57.01396v2.5357c0 31.4883 0 47.2323-9.782 57.0143s-25.526 9.782-57.0144 9.782h-2.5357c-31.4879 0-47.2318 0-57.01386-9.782-9.78204-9.782-9.78204-25.526-9.78204-57.0144z"
						}),
						(0, react_jsx_runtime.jsx)("path", {
							clipRule: "evenodd",
							fill: "currentColor",
							fillRule: "evenodd",
							d: "m69.3317 5.56633h-2.5357c-15.9014 0-27.2674.01182-35.905 1.17312-8.4775 1.13977-13.4886 3.29415-17.173 6.97855s-5.83878 8.6955-6.97855 17.173c-1.1613 8.6376-1.17312 20.0036-1.17312 35.9049v2.5357c0 15.9014.01182 27.2674 1.17312 35.9054 1.13977 8.477 3.29415 13.488 6.97855 17.173 3.6844 3.684 8.6955 5.838 17.173 6.978 8.6376 1.161 20.0036 1.173 35.9049 1.173h2.5357c15.9014 0 27.2674-.012 35.9054-1.173 8.477-1.14 13.488-3.294 17.173-6.978 3.684-3.685 5.838-8.696 6.978-17.173 1.161-8.638 1.173-20.004 1.173-35.9053v-2.5357c0-15.9014-.012-27.2674-1.173-35.905-1.14-8.4775-3.294-13.4886-6.978-17.173-3.685-3.6844-8.696-5.83878-17.173-6.97855-8.638-1.1613-20.004-1.17312-35.9053-1.17312zm-59.54966 4.21571c-9.78204 9.78206-9.78204 25.52596-9.78204 57.01386v2.5357c0 31.4884 0 47.2324 9.78204 57.0144 9.78206 9.782 25.52596 9.782 57.01386 9.782h2.5357c31.4884 0 47.2324 0 57.0144-9.782s9.782-25.526 9.782-57.0143v-2.5357c0-31.488 0-47.2319-9.782-57.01396-9.782-9.78204-25.526-9.78204-57.0143-9.78204h-2.5357c-31.488 0-47.2319 0-57.01396 9.78204z"
						}),
						(0, react_jsx_runtime.jsx)("path", {
							fill: "var(--dsw-alias-bg-layer-1)",
							d: "m93.6604 26.1784c-8.982 0-16.2887 7.3067-16.2887 16.2888v6.9809h-18.6158v-6.9809c0-8.9821-7.3067-16.2888-16.2887-16.2888-8.9821 0-16.2888 7.3067-16.2888 16.2888s7.3067 16.2887 16.2888 16.2887h6.9809v18.6158h-6.9809c-8.9821 0-16.2888 7.3067-16.2888 16.2888 0 8.9825 7.3067 16.2885 16.2888 16.2885 8.982 0 16.2887-7.306 16.2887-16.2885v-6.981h18.6158v6.981c0 8.9825 7.3067 16.2885 16.2887 16.2885 8.9826 0 16.2886-7.306 16.2886-16.2885 0-8.9821-7.306-16.2888-16.2886-16.2888h-6.9809v-18.6158h6.9809c8.9826 0 16.2886-7.3066 16.2886-16.2887s-7.306-16.2888-16.2886-16.2888zm-6.9809 23.2697v-6.9809c0-3.8628 3.1182-6.9809 6.9809-6.9809 3.8628 0 6.9806 3.1181 6.9806 6.9809 0 3.8627-3.1178 6.9809-6.9806 6.9809zm-44.2123 0c-3.8628 0-6.9809-3.1182-6.9809-6.9809 0-3.8628 3.1181-6.9809 6.9809-6.9809 3.8627 0 6.9809 3.1181 6.9809 6.9809v6.9809zm16.2887 27.9236v-18.6158h18.6158v18.6158zm34.9045 23.2693c-3.8627 0-6.9809-3.1178-6.9809-6.9805v-6.981h6.9809c3.8628 0 6.9806 3.1182 6.9806 6.981 0 3.8627-3.1178 6.9805-6.9806 6.9805zm-51.1932 0c-3.8628 0-6.9809-3.1178-6.9809-6.9805 0-3.8628 3.1181-6.981 6.9809-6.981h6.9809v6.981c0 3.8627-3.1182 6.9805-6.9809 6.9805z"
						})
					]
				});
				case "llm-deepseek":
				case "llm-deepseek-official": return (0, react_jsx_runtime.jsx)(Svg, {
					viewBox: "0 0 23.16 17.04",
					children: (0, react_jsx_runtime.jsx)("path", {
						fill: "currentColor",
						d: DEEPSEEK_FISH_PATH
					})
				});
				case "llm-opencode-go": return (0, react_jsx_runtime.jsxs)(Svg, {
					viewBox: "120.6 86.4 286.1 359.4",
					children: [(0, react_jsx_runtime.jsx)("path", {
						fill: "currentColor",
						opacity: ".35",
						d: "M320 224V352H192V224H320Z"
					}), (0, react_jsx_runtime.jsx)("path", {
						fill: "currentColor",
						fillRule: "evenodd",
						d: "M384 416H128V96H384V416ZM320 160H192V352H320V160Z"
					})]
				});
				default: return (0, react_jsx_runtime.jsx)(Svg, {
					viewBox: "0 0 14 14",
					children: (0, react_jsx_runtime.jsx)("path", {
						fill: "currentColor",
						fillRule: "evenodd",
						clipRule: "evenodd",
						d: GENERIC_GLOBE_PATH
					})
				});
			}
		}
		//#endregion
		//#region src/client/runtime-lock.ts
		/** Decode a wire reply only for the provider that owns the query. */
		function decodeBindingProvider(value, provider) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const reply = value;
			return reply.provider === null || reply.provider === provider ? reply.provider : void 0;
		}
		/** Query installed declarations; one failed query must never become a successful unbound read. */
		async function fetchSessionBinding(rpc, sessionId, sources) {
			if (sources.length === 0) return {
				provider: null,
				failed: false
			};
			if (rpc === void 0) return {
				provider: null,
				failed: true
			};
			const replies = await Promise.all(sources.map(async (source) => {
				try {
					const result = await callPluginRpc(rpc, source.channel, source.endpoint, { sessionId });
					return result.ok ? decodeBindingProvider(result.value, source.provider) : void 0;
				} catch {
					return;
				}
			}));
			const bindings = new Set(replies.filter((value) => typeof value === "string"));
			return {
				provider: bindings.size === 1 ? [...bindings][0] : null,
				failed: replies.includes(void 0) || bindings.size > 1
			};
		}
		/** Whether one provider remains selectable under a known lock read. */
		function providerSelectable(lock, provider) {
			return lock === null || provider === lock;
		}
		/**
		* Existing DSH history cannot convert to an External Agent. Blank sessions
		* and already-bound native sessions keep their current Agent choice.
		*/
		function agentProviderLocked(blank, bound, active = false) {
			return (blank === false || active) && bound === null;
		}
		/** Picker allow-check over the already-effective lock and the agentLocked bit. */
		function runtimeChoiceAllowed(lock, agentLocked, provider, currentProvider, agent) {
			if (!providerSelectable(lock, provider)) return false;
			if (agentLocked && agent) return provider === currentProvider;
			return true;
		}
		/**
		* Whether one provider remains selectable under a lock read that may have failed.
		* Failed reads keep only the known binding or current selection selectable;
		* active Agent selections reserve their runtime before the first binding arrives.
		* Unbound sessions with DSH history cannot select a new Agent provider.
		* Log reading is never gated by this.
		* @param state - Latest lock read for the session.
		* @param provider - Candidate provider for the pending selection.
		* @param currentProvider - Session current provider, if any.
		* @param context - Session history, request activity, and candidate Agent role.
		*/
		function isProviderAllowed(state, provider, currentProvider, context = {}) {
			if (state.failed && provider !== (state.provider ?? currentProvider)) return false;
			const lock = effectiveProviderLock(state, currentProvider, context.active, context.currentAgent);
			if (!providerSelectable(lock, provider)) return false;
			if (context.agent === true && (context.blank === false || context.active === true) && lock === null) return provider === currentProvider;
			return true;
		}
		/**
		* Effective single-provider lock for pickers that only understand
		* RuntimeProviderLock. Errors fail closed exactly as isProviderAllowed does.
		*/
		function effectiveProviderLock(state, currentProvider, active = false, currentAgent = false) {
			if (state.provider !== null) return state.provider;
			if (state.failed || active && currentAgent) return currentProvider ?? null;
			return null;
		}
		/**
		* Create one session lock store over an injecting query.
		* The query sees the previous snapshot for sticky failure mapping and never
		* throws (failures resolve to failed reads); refresh never rejects.
		*/
		function createProviderLockStore(query) {
			let current = {
				provider: null,
				failed: false
			};
			const listeners = /* @__PURE__ */ new Set();
			let generation = 0;
			const emit = () => {
				for (const listener of [...listeners]) listener();
			};
			return {
				subscribe: (listener) => {
					listeners.add(listener);
					return () => {
						listeners.delete(listener);
					};
				},
				getSnapshot: () => current,
				refresh: async () => {
					const seen = ++generation;
					const previous = current;
					let next;
					try {
						next = await query(previous);
					} catch {
						next = {
							provider: previous.provider,
							failed: true
						};
					}
					if (seen !== generation) return current;
					if (next.provider !== current.provider || next.failed !== current.failed) {
						current = next;
						emit();
					}
					return current;
				}
			};
		}
		//#endregion
		//#region \0dsh-css:src/client/picker/ComposerPicker.module.css.mjs
		const css$2 = ".GdQohq_root{min-width:0;position:relative}.GdQohq_trigger{width:fit-content;min-width:0;max-width:256px;min-height:28px;color:var(--dsw-alias-label-secondary);font:var(--dsw-font-xs-strong-13);cursor:pointer;background:0 0;border:none;border-radius:24px;outline:none;align-items:center;gap:4px;padding:4px 4px 4px 8px;display:flex}.GdQohq_trigger:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}.GdQohq_trigger:focus-visible{box-shadow:0 0 0 2px var(--dsw-alias-border-l3)}.GdQohq_trigger:disabled{color:var(--dsw-alias-label-dimmed);cursor:default}.GdQohq_triggerLabel{overflow-wrap:normal;text-overflow:ellipsis;white-space:nowrap;align-items:center;gap:4px;min-width:0;display:inline-flex;overflow:hidden}.GdQohq_triggerEffort{color:var(--dsw-alias-label-caption);flex:none}.GdQohq_chevron{color:var(--dsw-alias-label-caption);transition:transform .12s var(--ds-ease-in-out);flex:none}.GdQohq_chevronOpen{transform:rotate(180deg)}.GdQohq_embedded{width:100%}.GdQohq_embedded .GdQohq_trigger{background:var(--dsw-alias-interactive-bg-hover);width:100%;max-width:none;min-height:36px;color:var(--dsw-alias-label-primary);border-radius:10px;justify-content:space-between;padding:4px 10px}.GdQohq_embedded .GdQohq_trigger:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}.GdQohq_capsule{width:100%}.GdQohq_capsule .GdQohq_trigger{border:1px solid var(--dsw-alias-border-inverted);background:var(--dsw-specific-input-major);width:100%;max-width:none;min-height:32px;color:var(--dsw-alias-label-primary);border-radius:24px;justify-content:space-between;padding:4px 8px 4px 10px}.GdQohq_capsule .GdQohq_trigger:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}.GdQohq_menu{box-sizing:border-box;width:min(280px, max(0px, calc(100vw - 32px - env(safe-area-inset-left) - env(safe-area-inset-right))));top:max(var(--dsh-menu-top,8px), calc(env(safe-area-inset-top) + 8px));right:max(var(--dsh-menu-right,8px), calc(env(safe-area-inset-right) + 8px));max-height:min(var(--dsh-menu-max-height,360px), calc(56dvh - env(safe-area-inset-bottom) - env(safe-area-inset-top)));visibility:hidden;border:1px solid var(--dsw-alias-border-inverted);background:var(--dsw-specific-menu);backdrop-filter:var(--dsw-menu-backdrop-filter);box-shadow:var(--dsw-shadow-lv3);color:var(--dsw-alias-label-primary);--dsh-scrollbar-thumb:var(--dsw-alias-scrollbar-bg-l2);--dsh-scrollbar-thumb-hover:var(--dsw-alias-scrollbar-hover-l2);border-radius:12px;flex-direction:column;padding:4px;display:flex;overflow:hidden}.GdQohq_paneHeader{flex:none;grid-template-columns:32px minmax(0,1fr) 32px;align-items:center;gap:8px;min-height:40px;padding:2px 4px;display:grid}.GdQohq_paneHeader .GdQohq_headerButton{width:32px;min-width:32px;height:32px;color:var(--dsw-alias-label-secondary);padding:0}.GdQohq_paneHeader .GdQohq_headerButton:last-child{justify-self:end}.GdQohq_paneTitle{min-width:0;color:var(--dsw-alias-label-primary);font:var(--dsw-font-s-strong-14);overflow-wrap:anywhere;text-align:center;padding:4px 8px}.GdQohq_searchSlot{min-width:0;overflow:hidden}.GdQohq_headerSearch{box-sizing:border-box;width:100%;min-width:0;max-width:100%;display:flex}.GdQohq_headerSearch input::-webkit-search-cancel-button{display:none}.GdQohq_list{min-height:0;overflow:hidden auto}.GdQohq_status,.GdQohq_empty{color:var(--dsw-alias-label-tertiary);font:var(--dsw-font-xs-13);overflow-wrap:anywhere;padding:10px}.GdQohq_error,.GdQohq_warning{background:var(--dsw-alias-interactive-bg-hover-danger);color:var(--dsw-alias-state-error-primary);font:var(--dsw-font-xxs-12);overflow-wrap:anywhere;border-radius:8px;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:4px;padding:7px 8px;display:flex}.GdQohq_warning{background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-state-warn-label)}.GdQohq_retry{color:inherit;font:var(--dsw-font-xxs-strong-12);cursor:pointer;background:0 0;border:none;flex:none;padding:0}.GdQohq_groups{min-height:0}.GdQohq_group+.GdQohq_group{margin-top:4px}.GdQohq_groupTitle{z-index:1;background:var(--dsw-specific-menu);color:var(--dsw-alias-label-tertiary);font:var(--dsw-font-xxs-strong-12);overflow-wrap:anywhere;align-items:center;gap:6px;padding:5px 8px 3px;display:flex;position:sticky;top:0}.GdQohq_runtimeMark{min-width:14px;color:var(--dsw-alias-label-primary);font:var(--dsw-font-xxs-strong-12);justify-content:center;align-items:center;display:inline-flex}.GdQohq_runtimeMark svg{width:14px;height:14px;display:block}.GdQohq_option{box-sizing:border-box;width:auto;min-width:100%;min-height:38px;color:inherit;text-align:left;cursor:pointer;background:0 0;border:none;border-radius:10px;outline:none;align-items:center;gap:8px;padding:6px 8px;display:flex}.GdQohq_option:hover:not(:disabled),.GdQohq_option:focus-visible{background:var(--dsw-alias-interactive-bg-hover)}.GdQohq_selected{background:0 0}.GdQohq_option:disabled{color:var(--dsw-alias-label-dimmed);cursor:default}.GdQohq_optionCopy{flex-direction:column;flex:1;min-width:0;display:flex}.GdQohq_modelName{color:inherit;font:var(--dsw-font-s-strong-14);overflow-wrap:anywhere}.GdQohq_description{color:var(--dsw-alias-label-tertiary);font:var(--dsw-font-xxs-12);overflow-wrap:anywhere}.GdQohq_check{color:var(--dsw-alias-label-primary);flex:0 0 18px;place-items:center;display:grid}.GdQohq_seatOptions{border-top:1px solid var(--dsw-alias-border-l2);margin-top:6px;padding-top:6px}.GdQohq_cell{box-sizing:border-box;width:auto;min-width:100%;height:40px;min-height:40px;color:var(--dsw-alias-label-primary);font:var(--dsw-font-s-14);cursor:pointer;text-align:left;background:0 0;border:none;border-radius:10px;align-items:center;gap:8px;padding:0 10px;display:flex}.GdQohq_cell:hover{background:var(--dsw-alias-interactive-bg-hover)}.GdQohq_cellLabel{white-space:nowrap;flex:none}.GdQohq_cellValue{min-width:0;color:var(--dsw-alias-label-tertiary);text-align:right;text-overflow:ellipsis;white-space:nowrap;flex:auto;overflow:hidden}.GdQohq_cellChevron{color:var(--dsw-alias-label-tertiary);flex:none}";
		const tagId$2 = "dsh-model-switch/ComposerPicker.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId$2) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-model-switch";
			tag.dataset.pluginCss = tagId$2;
			tag.textContent = css$2;
			document.head.appendChild(tag);
		}
		var ComposerPicker_module_css_default = {
			"capsule": "GdQohq_capsule",
			"cell": "GdQohq_cell",
			"cellChevron": "GdQohq_cellChevron",
			"cellLabel": "GdQohq_cellLabel",
			"cellValue": "GdQohq_cellValue",
			"check": "GdQohq_check",
			"chevron": "GdQohq_chevron",
			"chevronOpen": "GdQohq_chevronOpen",
			"description": "GdQohq_description",
			"embedded": "GdQohq_embedded",
			"empty": "GdQohq_empty",
			"error": "GdQohq_error",
			"group": "GdQohq_group",
			"groups": "GdQohq_groups",
			"groupTitle": "GdQohq_groupTitle",
			"headerButton": "GdQohq_headerButton",
			"headerSearch": "GdQohq_headerSearch",
			"list": "GdQohq_list",
			"menu": "GdQohq_menu",
			"modelName": "GdQohq_modelName",
			"option": "GdQohq_option",
			"optionCopy": "GdQohq_optionCopy",
			"paneHeader": "GdQohq_paneHeader",
			"paneTitle": "GdQohq_paneTitle",
			"retry": "GdQohq_retry",
			"root": "GdQohq_root",
			"runtimeMark": "GdQohq_runtimeMark",
			"searchSlot": "GdQohq_searchSlot",
			"seatOptions": "GdQohq_seatOptions",
			"selected": "GdQohq_selected",
			"status": "GdQohq_status",
			"trigger": "GdQohq_trigger",
			"triggerEffort": "GdQohq_triggerEffort",
			"triggerLabel": "GdQohq_triggerLabel",
			"warning": "GdQohq_warning"
		};
		//#endregion
		//#region src/client/picker/ComposerPicker.tsx
		/**
		* Composer model seat: suffix-grouped Model / Effort / Context / Fast / Thinking.
		*/
		function sameSelection(left, right) {
			return left?.provider === right?.provider && left?.model === right?.model && left?.reasoningEffort === right?.reasoningEffort;
		}
		function classNames$1(...parts) {
			return parts.filter((part) => typeof part === "string" && part.length > 0).join(" ");
		}
		function ModelPaneHeader({ title, backLabel, searchLabel, closeSearchLabel, searchable, searching, query, onBack, onStartSearch, onCloseSearch, onQueryChange }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: ComposerPicker_module_css_default.paneHeader,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
						variant: "ghost",
						size: "sm",
						className: ComposerPicker_module_css_default.headerButton,
						icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronLeftOutlineRegular, { size: 14 }),
						"aria-label": backLabel,
						onClick: onBack
					}),
					searching ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: ComposerPicker_module_css_default.searchSlot,
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Input, {
							className: ComposerPicker_module_css_default.headerSearch ?? "",
							type: "search",
							autoFocus: true,
							value: query,
							placeholder: searchLabel,
							"aria-label": searchLabel,
							onChange: (event) => {
								onQueryChange(event.currentTarget.value);
							}
						})
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: ComposerPicker_module_css_default.paneTitle,
						children: title
					}),
					searchable ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
						variant: "ghost",
						size: "sm",
						className: ComposerPicker_module_css_default.headerButton,
						icon: searching ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconCloseOutlineRegular, { size: 16 }) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconSearchOutlineRegular, { size: 16 }),
						"aria-label": searching ? closeSearchLabel : searchLabel,
						onClick: searching ? onCloseSearch : onStartSearch
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { "aria-hidden": true })
				]
			});
		}
		function RuntimeIcon({ provider, roleOf }) {
			const mark = isAgentRole(roleOf?.(provider)) ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ProviderMark, { providerKey: provider }) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ProviderMark, { providerKey: "deepseek-official" });
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
				className: ComposerPicker_module_css_default.runtimeMark,
				children: mark
			});
		}
		function ComposerPicker({ locked, providerLock = null, agentLocked = false, available, directory, t, draft, onDraftChange, embedded, tone, resolveInteractionOperations, roleOf }) {
			const { snapshot: state, getDirectorySnapshot, load, select } = directory;
			const [pane, setPane] = (0, react.useState)("root");
			const [searching, setSearching] = (0, react.useState)(false);
			const [query, setQuery] = (0, react.useState)("");
			const [toast, setToast] = (0, react.useState)(null);
			const [acceptedSelection, setAcceptedSelection] = (0, react.useState)();
			const toastSeq = (0, react.useRef)(0);
			const selectionGeneration = (0, react.useRef)(0);
			const lastActionRef = (0, react.useRef)("load");
			const lockedRef = (0, react.useRef)(locked);
			lockedRef.current = locked;
			const families = (0, react.useMemo)(() => groupFamilies(state.groups), [state.groups]);
			const currentSelection = draft ?? acceptedSelection?.selection ?? state.current;
			const currentCanBeUsed = draft !== void 0 || acceptedSelection !== void 0 || state.routable !== false;
			const family = currentSelection === null ? void 0 : findFamily(families, currentSelection.provider, currentSelection.model);
			const member = family === void 0 || currentSelection === null ? void 0 : findMember(family, currentSelection.model);
			const reasoning = member?.model.reasoning;
			const effectiveEffort = currentSelection?.reasoningEffort ?? reasoning?.defaultEffort;
			const effortLabel = reasoning === void 0 ? void 0 : effectiveEffort === void 0 ? t("effort.providerDefault") : reasoning.efforts.find((level) => level.id === effectiveEffort)?.name ?? effectiveEffort;
			const contextLabel = family === void 0 || member === void 0 ? void 0 : contextLabelForMember(family, member);
			const thinkingPair = family !== void 0 && member !== void 0 ? thinkingSiblings(family, member) : null;
			const visibleFamilies = (0, react.useMemo)(() => filterFamilies(families, query), [families, query]);
			const sections = (0, react.useMemo)(() => sectionFamilies(visibleFamilies), [visibleFamilies]);
			const busy = state.status === "selecting";
			const choiceAllowed = (provider) => runtimeChoiceAllowed(providerLock, agentLocked, provider, currentSelection?.provider, isAgentRole(roleOf?.(provider)));
			const reload = () => {
				if (lockedRef.current) return;
				lastActionRef.current = "load";
				load();
			};
			const { id, open, triggerRef, menuRef, close, onTriggerPointerDown, onTriggerClick } = useComposerPickerSurface({
				locked,
				embedded: embedded ?? false,
				pane,
				reload,
				onOpen: () => {
					setPane(embedded && tone !== "capsule" ? "model" : "root");
					setSearching(false);
					setQuery("");
				},
				onClose: () => {
					setPane("root");
					setSearching(false);
					setQuery("");
				},
				...tone === void 0 ? {} : { tone },
				...resolveInteractionOperations === void 0 ? {} : { resolveInteractionOperations }
			});
			(0, react.useEffect)(() => {
				if (available) {
					lastActionRef.current = "load";
					load();
					return;
				}
				selectionGeneration.current += 1;
				setAcceptedSelection(void 0);
			}, [available, load]);
			(0, react.useEffect)(() => {
				if (acceptedSelection === void 0) return;
				if (!sameSelection(state.current, acceptedSelection.projectedBeforeRequest)) setAcceptedSelection(void 0);
			}, [acceptedSelection, state.current]);
			(0, react.useEffect)(() => {
				if (!locked) return;
				selectionGeneration.current += 1;
				setAcceptedSelection(void 0);
			}, [locked]);
			(0, react.useLayoutEffect)(() => {
				if (!open) return;
				const menu = menuRef.current;
				if (menu !== null && !menu.contains(document.activeElement)) menu.focus();
			}, [
				open,
				pane,
				searching
			]);
			if (!available) return null;
			const returnToRoot = () => {
				setPane("root");
				setSearching(false);
				setQuery("");
			};
			const settleSelection = (outcome) => {
				if (outcome.committed) return;
				const message = getDirectorySnapshot().error;
				if (message !== null) {
					toastSeq.current += 1;
					setToast({
						seq: toastSeq.current,
						text: t("error.action", { message })
					});
				}
			};
			const applySelection = (next) => {
				if (lockedRef.current || !choiceAllowed(next.provider)) return;
				if (onDraftChange !== void 0) {
					onDraftChange(next);
					returnToRoot();
					return;
				}
				if (currentCanBeUsed && sameSelection(currentSelection, next)) {
					returnToRoot();
					return;
				}
				lastActionRef.current = "select";
				if (select !== void 0) {
					const generation = ++selectionGeneration.current;
					const projectedBeforeRequest = state.current;
					beginSelection(() => select(next), returnToRoot, (outcome) => {
						if (generation !== selectionGeneration.current || lockedRef.current) return;
						if (outcome.committed) setAcceptedSelection({
							selection: next,
							projectedBeforeRequest
						});
						settleSelection(outcome);
					}, () => {
						if (generation !== selectionGeneration.current || lockedRef.current) return;
						settleSelection({ committed: false });
					});
				}
			};
			const chooseMember = (nextFamily, next, effort) => {
				applySelection(selectionOf(nextFamily, next, effort));
			};
			const chooseEffort = (effort) => {
				if (family === void 0 || member === void 0) return;
				applySelection(selectionOf(family, member, effort));
			};
			const modelLabel = family?.name ?? member?.model.name ?? currentSelection?.model ?? t("trigger.fallback");
			const contextBit = contextLabel === void 0 || contextLabel === "standard" ? void 0 : member?.contextTier === null ? void 0 : contextLabel;
			const triggerBits = [
				modelLabel,
				...effortLabel === void 0 ? [] : [effortLabel],
				...member?.fast === true ? [t("menu.fast")] : [],
				...contextBit === void 0 ? [] : [contextBit],
				...thinkingPair !== null && member?.thinking === true ? [t("menu.thinking")] : []
			];
			const contextDisplay = (label) => label === "standard" ? t("context.standard") : label;
			const triggerLabel = triggerBits.join(" · ");
			const triggerAria = currentSelection === null ? t("trigger.selectAria") : t("trigger.aria", { model: triggerLabel });
			const onPickerKeyDown = (event) => {
				if (lockedRef.current || event.key !== "Escape" || !open) return;
				event.preventDefault();
				event.stopPropagation();
				if (pane === "model" && searching) {
					setSearching(false);
					setQuery("");
				} else if (pane !== "root") returnToRoot();
				else close(true);
			};
			const paneHeader = pane === "root" ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ModelPaneHeader, {
				title: t({
					model: "menu.model",
					effort: "menu.effort",
					context: "menu.context",
					fast: "menu.fast",
					thinking: "menu.thinking"
				}[pane]),
				backLabel: t("menu.back"),
				searchLabel: t("menu.search"),
				closeSearchLabel: t("menu.closeSearch"),
				searchable: pane === "model",
				searching: pane === "model" && searching,
				query,
				onBack: returnToRoot,
				onStartSearch: () => {
					setSearching(true);
				},
				onCloseSearch: () => {
					setSearching(false);
					setQuery("");
				},
				onQueryChange: setQuery
			});
			const menu = open ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				ref: menuRef,
				id: `${id}-menu`,
				className: ComposerPicker_module_css_default.menu,
				style: {
					position: "fixed",
					zIndex: 4e3
				},
				"data-dsh-plan-review-menu": "true",
				role: "menu",
				tabIndex: -1,
				"aria-label": t("menu.aria"),
				"aria-busy": state.status === "loading" || busy,
				onPointerDown: (event) => {
					event.stopPropagation();
				},
				onKeyDown: onPickerKeyDown,
				children: [paneHeader, /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: ComposerPicker_module_css_default.list,
					children: [
						pane === "root" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								role: "menuitem",
								className: ComposerPicker_module_css_default.cell,
								onClick: () => {
									setPane("model");
									setSearching(false);
									setQuery("");
								},
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: ComposerPicker_module_css_default.cellLabel,
										children: t("menu.model")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: ComposerPicker_module_css_default.cellValue,
										children: family?.name ?? modelLabel
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronRightOutlineRegular, {
										size: 14,
										className: ComposerPicker_module_css_default.cellChevron
									})
								]
							}),
							reasoning !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								role: "menuitem",
								className: ComposerPicker_module_css_default.cell,
								onClick: () => {
									setPane("effort");
								},
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: ComposerPicker_module_css_default.cellLabel,
										children: t("menu.effort")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: ComposerPicker_module_css_default.cellValue,
										children: effortLabel
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronRightOutlineRegular, {
										size: 14,
										className: ComposerPicker_module_css_default.cellChevron
									})
								]
							}),
							family !== void 0 && familyHasContextChoices(family) && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								role: "menuitem",
								className: ComposerPicker_module_css_default.cell,
								onClick: () => {
									setPane("context");
								},
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: ComposerPicker_module_css_default.cellLabel,
										children: t("menu.context")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: ComposerPicker_module_css_default.cellValue,
										children: contextDisplay(contextLabel ?? "")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronRightOutlineRegular, {
										size: 14,
										className: ComposerPicker_module_css_default.cellChevron
									})
								]
							}),
							family !== void 0 && familyHasFast(family) && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								role: "menuitem",
								className: ComposerPicker_module_css_default.cell,
								onClick: () => {
									setPane("fast");
								},
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: ComposerPicker_module_css_default.cellLabel,
										children: t("menu.fast")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: ComposerPicker_module_css_default.cellValue,
										children: member?.fast === true ? t("fast.on") : t("fast.off")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronRightOutlineRegular, {
										size: 14,
										className: ComposerPicker_module_css_default.cellChevron
									})
								]
							}),
							thinkingPair !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								role: "menuitem",
								className: ComposerPicker_module_css_default.cell,
								onClick: () => {
									setPane("thinking");
								},
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: ComposerPicker_module_css_default.cellLabel,
										children: t("menu.thinking")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: ComposerPicker_module_css_default.cellValue,
										children: member?.thinking === true ? t("thinking.on") : t("thinking.off")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronRightOutlineRegular, {
										size: 14,
										className: ComposerPicker_module_css_default.cellChevron
									})
								]
							})
						] }),
						pane === "model" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
							state.status === "loading" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: ComposerPicker_module_css_default.status,
								children: t("status.loading")
							}),
							state.error !== null && lastActionRef.current === "load" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: ComposerPicker_module_css_default.error,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("error.action", { message: state.error }) }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: ComposerPicker_module_css_default.retry,
									disabled: locked,
									onClick: reload,
									children: t("retry")
								})]
							}),
							state.failures.map((failure) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: ComposerPicker_module_css_default.warning,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("warning.groupLoad", {
									name: failure.name,
									message: failure.message
								}) }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: ComposerPicker_module_css_default.retry,
									disabled: locked,
									onClick: reload,
									children: t("retry")
								})]
							}, failure.id)),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: classNames$1(ComposerPicker_module_css_default.groups, "scrollable"),
								children: sections.map((section) => {
									const headingId = `${id}-${section.provider}`;
									return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
										role: "group",
										"aria-labelledby": headingId,
										className: ComposerPicker_module_css_default.group,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: ComposerPicker_module_css_default.groupTitle,
											id: headingId,
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(RuntimeIcon, {
												provider: section.provider,
												...roleOf === void 0 ? {} : { roleOf }
											}), section.providerName]
										}), section.families.map((item) => {
											const selected = currentSelection?.provider === item.provider && item.members.some((entry) => entry.model.id === currentSelection.model);
											const representative = member !== void 0 && family?.provider === item.provider && family.base === item.base ? member : item.members.find((entry) => !entry.fast && entry.contextTier === null) ?? item.members[0];
											return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
												type: "button",
												role: "menuitemradio",
												"aria-checked": selected,
												className: classNames$1(ComposerPicker_module_css_default.option, selected && ComposerPicker_module_css_default.selected),
												disabled: locked || busy || !choiceAllowed(item.provider),
												onClick: () => {
													if (representative === void 0) return;
													chooseMember(item, representative);
												},
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
													className: ComposerPicker_module_css_default.optionCopy,
													children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
														className: ComposerPicker_module_css_default.modelName,
														children: item.name
													})
												}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
													className: ComposerPicker_module_css_default.check,
													children: selected ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconCheckOutlineRegular, { size: 16 }) : null
												})]
											}, `${item.provider}:${item.base}`);
										})]
									}, section.provider);
								})
							}),
							state.status === "ready" && visibleFamilies.length === 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: ComposerPicker_module_css_default.empty,
								children: t("empty.models")
							})
						] }),
						pane === "effort" && (reasoning === void 0 || reasoning.efforts.length === 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: ComposerPicker_module_css_default.empty,
							children: t("empty.efforts")
						}) : reasoning.efforts.map((level) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							role: "menuitemradio",
							"aria-checked": effectiveEffort === level.id,
							className: classNames$1(ComposerPicker_module_css_default.option, effectiveEffort === level.id && ComposerPicker_module_css_default.selected),
							disabled: locked || busy || family !== void 0 && !choiceAllowed(family.provider),
							onClick: () => {
								chooseEffort(level.id);
							},
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: ComposerPicker_module_css_default.optionCopy,
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: ComposerPicker_module_css_default.modelName,
									children: level.name
								})
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: ComposerPicker_module_css_default.check,
								children: effectiveEffort === level.id ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconCheckOutlineRegular, { size: 16 }) : null
							})]
						}, level.id))),
						pane === "context" && family !== void 0 && member !== void 0 && contextTiers(family).map((row) => {
							const next = pickVariant(family, member, { contextTier: row.tier });
							const selected = member.contextTier === row.tier;
							const honored = next.contextTier === row.tier && next.fast === member.fast && next.thinking === member.thinking;
							const unreachable = !selected && (!honored || next.model.id === member.model.id);
							return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								role: "menuitemradio",
								"aria-checked": selected,
								className: classNames$1(ComposerPicker_module_css_default.option, selected && ComposerPicker_module_css_default.selected),
								disabled: locked || busy || !choiceAllowed(family.provider) || unreachable,
								title: unreachable ? t("choice.unavailable") : void 0,
								onClick: () => {
									if (!unreachable) chooseMember(family, next, effectiveEffort);
								},
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: ComposerPicker_module_css_default.optionCopy,
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: ComposerPicker_module_css_default.modelName,
										children: contextDisplay(row.label)
									})
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: ComposerPicker_module_css_default.check,
									children: selected ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconCheckOutlineRegular, { size: 16 }) : null
								})]
							}, row.tier ?? "standard");
						}),
						pane === "fast" && family !== void 0 && member !== void 0 && [false, true].map((fast) => {
							const next = pickVariant(family, member, { fast });
							const selected = member.fast === fast;
							const honored = next.fast === fast && next.contextTier === member.contextTier && next.thinking === member.thinking;
							const unreachable = !selected && (!honored || next.model.id === member.model.id);
							return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								role: "menuitemradio",
								"aria-checked": selected,
								className: classNames$1(ComposerPicker_module_css_default.option, selected && ComposerPicker_module_css_default.selected),
								disabled: locked || busy || !choiceAllowed(family.provider) || unreachable,
								title: unreachable ? t("choice.unavailable") : void 0,
								onClick: () => {
									if (!unreachable) chooseMember(family, next, effectiveEffort);
								},
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: ComposerPicker_module_css_default.optionCopy,
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: ComposerPicker_module_css_default.modelName,
										children: fast ? t("fast.on") : t("fast.off")
									})
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: ComposerPicker_module_css_default.check,
									children: selected ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconCheckOutlineRegular, { size: 16 }) : null
								})]
							}, fast ? "on" : "off");
						}),
						pane === "thinking" && family !== void 0 && member !== void 0 && thinkingPair !== null && [{
							on: true,
							row: thinkingPair.on
						}, {
							on: false,
							row: thinkingPair.off
						}].map((choice) => {
							const selected = member.thinking === choice.on;
							return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								role: "menuitemradio",
								"aria-checked": selected,
								className: classNames$1(ComposerPicker_module_css_default.option, selected && ComposerPicker_module_css_default.selected),
								disabled: locked || busy || !choiceAllowed(family.provider),
								onClick: () => {
									chooseMember(family, choice.row, effectiveEffort);
								},
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: ComposerPicker_module_css_default.optionCopy,
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: ComposerPicker_module_css_default.modelName,
										children: choice.on ? t("thinking.on") : t("thinking.off")
									})
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: ComposerPicker_module_css_default.check,
									children: selected ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconCheckOutlineRegular, { size: 16 }) : null
								})]
							}, choice.on ? "on" : "off");
						})
					]
				})]
			}) : null;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: classNames$1(ComposerPicker_module_css_default.root, tone === "capsule" ? ComposerPicker_module_css_default.capsule : embedded && ComposerPicker_module_css_default.embedded),
				onKeyDown: onPickerKeyDown,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
						ref: triggerRef,
						type: "button",
						className: ComposerPicker_module_css_default.trigger,
						"aria-label": triggerAria,
						"aria-haspopup": "menu",
						"aria-expanded": open,
						"aria-controls": open ? `${id}-menu` : void 0,
						title: triggerLabel,
						disabled: locked,
						onPointerDown: onTriggerPointerDown,
						onClick: onTriggerClick,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: ComposerPicker_module_css_default.triggerLabel,
							children: [currentSelection !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(RuntimeIcon, {
								provider: currentSelection.provider,
								...roleOf === void 0 ? {} : { roleOf }
							}) : null, triggerLabel]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronDownOutlineRegular, {
							size: 14,
							className: classNames$1(ComposerPicker_module_css_default.chevron, open && ComposerPicker_module_css_default.chevronOpen)
						})]
					}),
					menu !== null && typeof document !== "undefined" ? (0, react_dom.createPortal)(menu, document.body) : null,
					toast !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Toast, {
						text: toast.text,
						icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconWarningOutlineRegular, { size: 16 }),
						anchor: triggerRef.current?.closest("[data-composer-card]") ?? null,
						onDone: () => {
							setToast(null);
						}
					}, toast.seq)
				]
			});
		}
		//#endregion
		//#region node_modules/.pnpm/dsh-llm-providers-ui@https+_2fd50fd05cc7b1cfc68d15d39ce5818c/node_modules/dsh-llm-providers-ui/lib/order.js
		/** Display order for installed provider cards when the user has not saved one. */
		const PROVIDER_ITEM_ORDER = [
			"llm-cursor",
			"llm-grok",
			"llm-codex",
			"llm-ollama",
			"llm-commandcode",
			"llm-opencode-go"
		];
		const KNOWN_KEYS = new Set(PROVIDER_ITEM_ORDER);
		new Map(Object.entries({
			"llm-cursor": "cursor",
			"llm-grok": "grok",
			"llm-codex": "codex",
			"llm-ollama": "ollama-cloud",
			"llm-commandcode": "commandcode",
			"llm-opencode-go": "opencode-go"
		}).map(([key, route]) => [route, key]));
		/**
		* Merge a saved key list with the keys that are actually installed.
		* Saved keys that are not installed are dropped; installed keys missing from
		* the save append in PROVIDER_ITEM_ORDER, then leftover unknown keys.
		* Nothing registered yields an empty list (the settings empty state).
		*/
		function applySavedOrder(registered, saved = []) {
			const have = [...new Set(registered.filter((key) => key.length > 0))];
			if (have.length === 0) return [];
			const installed = new Set(have);
			const preferredSaved = [...new Set(saved)].filter((key) => installed.has(key));
			const preferred = new Set(preferredSaved);
			const rest = have.filter((key) => !preferred.has(key));
			const known = PROVIDER_ITEM_ORDER.filter((key) => rest.includes(key));
			const extra = rest.filter((key) => !KNOWN_KEYS.has(key));
			return [
				...preferredSaved,
				...known,
				...extra
			];
		}
		function ownCatalogKey$1(catalogKeys, id) {
			return Object.hasOwn(catalogKeys, id) ? catalogKeys[id] : void 0;
		}
		/**
		* Sort picker/catalog groups from declared directory routes.
		* With a saved card order, mapped providers follow that list; with none, groups keep catalog order.
		* Groups the live map does not know keep catalog order and append after ranked routes.
		* @param catalogKeys - live catalog-group-id → card-key map from ProviderDirectory.catalogRoutes().
		*/
		function sortCatalogGroups(groups, saved = [], catalogKeys = {}) {
			if (saved.length === 0) return [...groups];
			const idByKey = /* @__PURE__ */ new Map();
			for (const [id, key] of Object.entries(catalogKeys)) idByKey.set(key, id);
			const ranked = applySavedOrder(groups.map((group) => ownCatalogKey$1(catalogKeys, group.id)).filter((key) => key !== void 0), saved);
			const rank = new Map(ranked.flatMap((key, index) => {
				const route = idByKey.get(key);
				return route === void 0 ? [] : [[route, index]];
			}));
			const known = [];
			const unknown = [];
			for (const group of groups) if (rank.has(group.id)) known.push(group);
			else unknown.push(group);
			known.sort((left, right) => (rank.get(left.id) ?? 0) - (rank.get(right.id) ?? 0));
			return [...known, ...unknown];
		}
		//#endregion
		//#region src/client/provider-directory.ts
		/** Optional ProviderDirectory operations consumed by Model Switch. */
		/** Read the optional catalog route map without assuming a particular Providers UI release. */
		function readCatalogRoutes(directory) {
			const catalogRoutes = directory?.catalogRoutes;
			return typeof catalogRoutes === "function" ? catalogRoutes.call(directory) : {};
		}
		/** Read the optional native-binding declarations without assuming a particular Providers UI release. */
		function readNativeBindings(directory) {
			const nativeBindings = directory?.nativeBindings;
			return typeof nativeBindings === "function" ? nativeBindings.call(directory) : [];
		}
		function ownCatalogKey(catalogKeys, id) {
			return Object.hasOwn(catalogKeys, id) ? catalogKeys[id] : void 0;
		}
		/**
		* Rank picker/catalog groups from live ProviderDirectory routes.
		* Published 0.2.8 `sortCatalogGroups` only understands hardcoded LLM routes and
		* ignores a third argument, so Agent catalog ids would keep source order.
		* When the Owner publishes `catalogRoutes`, this ranks those keys locally.
		* With no live map, fall back to the compile-pinned 0.2.8 LLM-only sort.
		*/
		function sortCatalogGroupsWithRoutes(groups, saved = [], catalogKeys = {}) {
			const live = Object.entries(catalogKeys).filter(([id, key]) => Object.hasOwn(catalogKeys, id) && key.length > 0);
			if (live.length === 0) return sortCatalogGroups(groups, saved);
			if (saved.length === 0) return [...groups];
			const idByKey = /* @__PURE__ */ new Map();
			for (const [id, key] of live) idByKey.set(key, id);
			const ranked = applySavedOrder(groups.map((group) => ownCatalogKey(catalogKeys, group.id)).filter((key) => key !== void 0), saved);
			const rank = new Map(ranked.flatMap((key, index) => {
				const route = idByKey.get(key);
				return route === void 0 ? [] : [[route, index]];
			}));
			const known = [];
			const unknown = [];
			for (const group of groups) if (rank.has(group.id)) known.push(group);
			else unknown.push(group);
			known.sort((left, right) => (rank.get(left.id) ?? 0) - (rank.get(right.id) ?? 0));
			return [...known, ...unknown];
		}
		//#endregion
		//#region src/client/picker/PickerDirectory.ts
		function pickerDirectoryView(snapshot, operations) {
			return {
				snapshot,
				getDirectorySnapshot: operations.getDirectorySnapshot,
				load: operations.load,
				select: operations.select
			};
		}
		/** Directory view whose groups follow the shared LLM Providers card order. */
		function pickerDirectoryViewOrdered(snapshot, operations, order, catalogKeys = {}) {
			return pickerDirectoryView({
				...snapshot,
				groups: sortCatalogGroupsWithRoutes(snapshot.groups, order, catalogKeys)
			}, operations);
		}
		//#endregion
		//#region src/client/picker/RetryBoundary.tsx
		/** Own retryable React error-boundary state while callers own presentation and copy. */
		var RetryBoundary = class extends react.Component {
			state = { message: null };
			static getDerivedStateFromError(error) {
				return { message: error instanceof Error ? error.message : String(error) };
			}
			componentDidCatch(error, info) {
				console.error(this.props.logLabel, error, info);
			}
			render() {
				if (this.state.message === null) return this.props.children;
				return this.props.renderFallback(this.state.message, () => {
					this.setState({ message: null });
				});
			}
		};
		//#endregion
		//#region \0dsh-css:src/client/picker/PlanReviewCard.module.css.mjs
		const css$1 = ".BylfoW_frame{padding:6px calc(var(--dsh-composer-side-clearance) + 16px) 10px;justify-content:center;display:flex}.BylfoW_card{width:100%;max-width:var(--dsh-chat-content-width);border:1px solid var(--dsw-alias-state-warn-secondary);background:var(--dsw-specific-input-major);max-height:min(60vh,520px);box-shadow:var(--dsw-shadow-lv2);color:var(--dsw-alias-label-primary);--dsh-scrollbar-thumb:var(--dsw-alias-scrollbar-bg-l2);--dsh-scrollbar-thumb-hover:var(--dsw-alias-scrollbar-hover-l2);border-radius:20px;flex-direction:column;display:flex;overflow:visible}.BylfoW_card,.BylfoW_card *{box-sizing:border-box}.BylfoW_strip{background:var(--dsw-alias-state-warn-tertiary);color:var(--dsw-alias-state-warn-primary);border-radius:20px 20px 0 0;flex-shrink:0;align-items:center;gap:8px;padding:10px 16px;font-size:13px;line-height:18px;display:flex}.BylfoW_dot{background:var(--dsw-alias-state-warn-primary);border-radius:50%;width:8px;height:8px}.BylfoW_stripTitle{flex:none;font-weight:600}.BylfoW_previewLink{color:inherit;font:inherit;cursor:pointer;opacity:.85;background:0 0;border:0;flex:none;align-items:center;gap:4px;padding:0;display:inline-flex}.BylfoW_previewLink:hover{opacity:1;text-decoration:underline}.BylfoW_previewLink:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:3px}.BylfoW_headerPicker{flex-wrap:wrap;flex:0 auto;justify-content:flex-end;align-items:center;gap:6px;min-width:0;max-width:100%;margin-left:auto;display:flex}.BylfoW_headerPicker>*{min-width:0;max-width:100%}.BylfoW_modelPicker{flex:0 auto;min-width:min(100%,8rem);max-width:100%}.BylfoW_body{overscroll-behavior:contain;flex:auto;min-height:0;padding:12px 16px 4px;font-size:14px;line-height:22px;overflow-y:auto}.BylfoW_summary{min-width:0}.BylfoW_summaryTitle{text-overflow:ellipsis;white-space:nowrap;margin:0;font-size:15px;font-weight:500;line-height:22px;overflow:hidden}.BylfoW_summaryText{-webkit-line-clamp:2;color:var(--dsw-alias-label-secondary);-webkit-box-orient:vertical;margin:8px 0 0;font-size:14px;line-height:24px;display:-webkit-box;overflow:hidden}.BylfoW_footer{z-index:2;flex-direction:column;flex-shrink:0;gap:6px;padding:8px 16px 12px;display:flex;position:relative;overflow:visible}.BylfoW_feedback{min-height:0;color:var(--dsw-alias-state-error-primary);font-size:11px;line-height:16px}.BylfoW_notice{color:var(--dsw-alias-label-secondary)}.BylfoW_feedback:empty{display:none}.BylfoW_feedbackRow{align-items:center;gap:8px;min-width:0;display:flex}.BylfoW_feedbackInput{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-specific-input-minor);min-width:0;height:32px;color:var(--dsw-alias-label-primary);font:var(--dsw-font-xs-13);border-radius:8px;flex:auto;padding:0 10px}.BylfoW_feedbackInput::placeholder{color:var(--dsw-alias-label-tertiary)}.BylfoW_feedbackInput:disabled{opacity:.6}.BylfoW_bar{flex-wrap:nowrap;justify-content:space-between;align-items:center;gap:12px;min-width:0;min-height:32px;display:flex}.BylfoW_picker{flex:16rem;min-width:0;max-width:16rem}.BylfoW_pickerError{color:var(--dsw-alias-state-error-primary);overflow-wrap:anywhere;flex-wrap:wrap;align-items:center;gap:6px;font-size:12px;display:flex}.BylfoW_actions{flex-wrap:wrap;flex:0 auto;justify-content:flex-end;align-items:center;gap:8px;min-width:0;margin-left:auto;display:flex}.BylfoW_discuss,.BylfoW_keep,.BylfoW_goalRun,.BylfoW_approve,.BylfoW_recover{white-space:nowrap;flex:0 auto;min-width:0;height:32px;min-height:32px;padding:0 10px}.BylfoW_discuss,.BylfoW_recover{color:var(--dsw-alias-label-secondary)}.BylfoW_discuss:hover:not(:disabled),.BylfoW_recover:hover:not(:disabled){color:var(--dsw-alias-label-primary)}.BylfoW_approve{flex-shrink:0;padding:0 12px}@media (width<=720px){.BylfoW_frame{padding-right:max(10px, env(safe-area-inset-right));padding-bottom:max(10px, env(safe-area-inset-bottom));padding-left:max(10px, env(safe-area-inset-left))}.BylfoW_card{border-radius:16px}.BylfoW_strip,.BylfoW_body,.BylfoW_footer{padding-left:12px;padding-right:12px}.BylfoW_strip{flex-wrap:wrap;gap:6px}.BylfoW_headerPicker{flex:100%;justify-content:flex-start;max-width:100%;margin-left:0}.BylfoW_bar{justify-content:flex-end;gap:6px}.BylfoW_actions{flex:100%;justify-content:flex-end;gap:6px;min-width:0}.BylfoW_discuss,.BylfoW_keep,.BylfoW_goalRun,.BylfoW_approve,.BylfoW_recover{overflow-wrap:anywhere;white-space:normal;flex:1 1 0;min-width:0;height:auto;padding:4px;line-height:14px}.BylfoW_feedbackInput{height:auto;min-height:32px}}.BylfoW_groupSelect{min-width:0;max-width:min(100%,16rem);color:inherit;font:inherit;text-overflow:ellipsis;white-space:nowrap;background:0 0;border:1px solid;border-radius:10px;flex:none;margin-right:0;padding:3px 6px;font-size:12px;overflow:hidden}";
		const tagId$1 = "dsh-model-switch/PlanReviewCard.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId$1) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-model-switch";
			tag.dataset.pluginCss = tagId$1;
			tag.textContent = css$1;
			document.head.appendChild(tag);
		}
		var PlanReviewCard_module_css_default = {
			"actions": "BylfoW_actions",
			"approve": "BylfoW_approve",
			"bar": "BylfoW_bar",
			"body": "BylfoW_body",
			"card": "BylfoW_card",
			"discuss": "BylfoW_discuss",
			"dot": "BylfoW_dot",
			"feedback": "BylfoW_feedback",
			"feedbackInput": "BylfoW_feedbackInput",
			"feedbackRow": "BylfoW_feedbackRow",
			"footer": "BylfoW_footer",
			"frame": "BylfoW_frame",
			"goalRun": "BylfoW_goalRun",
			"groupSelect": "BylfoW_groupSelect",
			"headerPicker": "BylfoW_headerPicker",
			"keep": "BylfoW_keep",
			"modelPicker": "BylfoW_modelPicker",
			"notice": "BylfoW_notice",
			"picker": "BylfoW_picker",
			"pickerError": "BylfoW_pickerError",
			"previewLink": "BylfoW_previewLink",
			"recover": "BylfoW_recover",
			"strip": "BylfoW_strip",
			"stripTitle": "BylfoW_stripTitle",
			"summary": "BylfoW_summary",
			"summaryText": "BylfoW_summaryText",
			"summaryTitle": "BylfoW_summaryTitle"
		};
		//#endregion
		//#region src/client/picker/PlanReviewCard.tsx
		function PickerGuard({ children, errorLabel, retryLabel }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(RetryBoundary, {
				logLabel: "dsh-model-switch: Plan Review picker crashed",
				renderFallback: (message, retry) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					"data-dsh-ms-plan-picker-error": true,
					role: "alert",
					className: PlanReviewCard_module_css_default.pickerError,
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: errorLabel(message) }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
						type: "button",
						variant: "outline",
						onClick: retry,
						children: retryLabel
					})]
				}),
				children
			});
		}
		/**
		* Ask the Host where this plan was logged.
		*
		* A Host that answers nothing, throws, or exposes no endpoint only downgrades the
		* pointer: the goal is still armed, and its objective then falls back to the plan
		* body instead of to a search instruction that cannot finish.
		* @param planEvent - the Host lookup, absent when the endpoint is unavailable.
		* @param sessionId - the session that owns the review.
		* @param persist - ask the Host to write the plan document (arming only).
		* @returns the pointer, unreadable when nothing can be resolved.
		*/
		async function resolvePlanPointer(planEvent, sessionId, persist = false) {
			if (planEvent === void 0) return { readable: false };
			try {
				return await planEvent(sessionId, persist);
			} catch {
				return { readable: false };
			}
		}
		/**
		* Answer one review question.
		*
		* A typed feedback answer follows the official single-select convention: the
		* custom text replaces the option list, because plan mode reads `custom` as
		* "keep planning, and here is why" and falls back to the bare option when it
		* is absent.
		*/
		async function respondAnswer(wait, id, label, rejectedMessage, terminalRejection = false, feedback) {
			const custom = feedback === void 0 || feedback === "" ? void 0 : feedback;
			const answer = custom === void 0 ? { answers: [{
				id,
				selected: [label]
			}] } : { answers: [{
				id,
				selected: [],
				custom
			}] };
			try {
				await wait.answer(answer);
			} catch (cause) {
				throw terminalRejection ? new PlanApprovalResponseError(rejectedMessage, { cause }) : new Error(rejectedMessage, { cause });
			}
		}
		/**
		* Withdraw the takeover so the human can speak instead, on either Host
		* generation; a Host exposing no withdrawal verb is named instead of guessed.
		*/
		async function respondDismiss(wait, rejectedMessage, unsupportedMessage) {
			try {
				await dismissPendingQuestion(wait);
			} catch (cause) {
				throw cause instanceof PlanDismissalUnsupportedError ? new Error(unsupportedMessage, { cause }) : new Error(rejectedMessage, { cause });
			}
		}
		/**
		* Withdraw the takeover, settling the Host call when closing the panel alone
		* would leave it waiting.
		*
		* A card keyed by a tool call (`dismissal === 'hide'`) is only removed from the
		* panel: the Host waterfall behind it keeps waiting, so the review stays pending
		* in the transcript and the next turn inherits it. Such a card is answered with
		* the non-approval label instead, exactly like Keep, and the withdrawal below
		* then clears the panel.
		*
		* A review that offers no decline option is only withdrawn, never answered:
		* the only label left to answer it with is the approve label, and Discuss must
		* never approve the plan it was asked to set aside.
		* @param wait - the matched pending question carrier.
		* @param rejectedMessage - message for a refused answer/withdrawal.
		* @param unsupportedMessage - message when the Host exposes no withdrawal verb.
		* @param settleByAnswer - answers the question with its non-approval option; absent when it has none.
		* @returns nothing; rejects with the same errors as {@link respondDismiss}.
		*/
		async function withdrawReview(wait, rejectedMessage, unsupportedMessage, settleByAnswer) {
			if (wait.dismissal === "hide" && settleByAnswer !== void 0) try {
				await settleByAnswer();
			} catch {}
			await respondDismiss(wait, rejectedMessage, unsupportedMessage);
		}
		function sourceProviderOf(provider, view) {
			if (!isTwinRoute(provider)) return provider;
			const groupId = groupIdOfTwinRoute(provider);
			return view?.groups.find((group) => group.id === groupId)?.mainProvider ?? provider;
		}
		/**
		* The execution selection the card shows and commits.
		*
		* Until the human changes an item it follows the session's latest committed
		* selection, so a card opened before a switch keeps naming what the next
		* request will actually run. Once an item is changed it keeps the draft, so a
		* concurrent session switch cannot silently overwrite the human's pick.
		* @param draft - the picker's latest emission; undefined until the picker emits.
		* @param latest - the session's committed selection, when the directory holds one.
		* @param touched - which items stopped following the session.
		* @returns the selection to display and commit.
		*/
		function followSessionSelection(draft, latest, touched) {
			if (draft === void 0) return latest ?? void 0;
			if (latest === null) return draft;
			if (!touched.model && !touched.effort) return latest;
			if (touched.model && touched.effort) return draft;
			if (touched.model) {
				const base = {
					provider: draft.provider,
					model: draft.model
				};
				return latest.reasoningEffort === void 0 ? base : {
					...base,
					reasoningEffort: latest.reasoningEffort
				};
			}
			const base = {
				provider: latest.provider,
				model: latest.model
			};
			return draft.reasoningEffort === void 0 ? base : {
				...base,
				reasoningEffort: draft.reasoningEffort
			};
		}
		/**
		* Record which items one picker emission changed.
		*
		* The provider and the model move together: a different provider is a
		* different model even with the same model id, so both stop following together.
		* @param previous - the selection the card showed before this emission.
		* @param next - the picker's new selection.
		* @param touched - the flags before this emission.
		* @returns the flags after it.
		*/
		function markDraftTouched(previous, next, touched) {
			if (previous === void 0) return {
				model: true,
				effort: true
			};
			return {
				model: touched.model || previous.provider !== next.provider || previous.model !== next.model,
				effort: touched.effort || previous.reasoningEffort !== next.reasoningEffort
			};
		}
		/** Inline failed lock-read status; history and log reading stay unaffected. */
		function ProviderLockHint(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				role: "alert",
				className: PlanReviewCard_module_css_default.strip,
				"data-provider-lock-failed": true,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: PlanReviewCard_module_css_default.dot }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					className: PlanReviewCard_module_css_default.stripTitle,
					children: props.t("lock.readFailed")
				})]
			});
		}
		function PlanReviewCard(props) {
			const snapshot = props.useDirectory((value) => value);
			const order = props.useProviderOrder((value) => value);
			const lock = (0, react.useSyncExternalStore)(props.providerLockStore.subscribe, props.providerLockStore.getSnapshot);
			const phase = props.useInput((input) => input.phase);
			const blank = props.useSession((session) => session.blank);
			const active = props.useSession((session) => session.running || session.awaitingFirstTurn) || phase === "submitting";
			(0, react.useEffect)(() => {
				props.refreshProviderLock();
			}, [
				props.refreshProviderLock,
				phase,
				active,
				snapshot,
				order
			]);
			const providerLock = effectiveProviderLock(lock, snapshot.current?.provider, active, isAgentRole(props.roleOf?.(snapshot.current?.provider ?? "")));
			const agentLocked = agentProviderLocked(blank, providerLock, active);
			const review = planReviewOf(props.matched.questions);
			if (review === void 0) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: PlanReviewCard_module_css_default.frame,
				"data-plan-review-key": props.matched.key,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
					className: PlanReviewCard_module_css_default.card,
					"aria-label": props.t("plan.header"),
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: PlanReviewCard_module_css_default.strip,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: PlanReviewCard_module_css_default.dot }), props.t("plan.header")]
					}), lock.failed && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ProviderLockHint, { t: props.t })]
				})
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(PlanReviewState, {
				matched: props.matched,
				review,
				available: props.available && (!lock.failed || snapshot.current !== null),
				providerLock,
				agentLocked,
				lockFailed: lock.failed,
				directory: pickerDirectoryViewOrdered(snapshot, props, order, props.catalogRoutes?.() ?? {}),
				t: props.t,
				goalRemote: props.goalRemote,
				...props.planEvent === void 0 ? {} : { planEvent: props.planEvent },
				...props.planWrite === void 0 ? {} : { planWrite: props.planWrite },
				planPreview: props.planPreview,
				...props.resolveInteractionOperations === void 0 ? {} : { resolveInteractionOperations: props.resolveInteractionOperations },
				...props.roleOf === void 0 ? {} : { roleOf: props.roleOf },
				...props.cancelTurn === void 0 ? {} : { cancelTurn: props.cancelTurn },
				...props.loadGroups === void 0 ? {} : { loadGroups: props.loadGroups },
				...props.loadLocalGroups === void 0 ? {} : { loadLocalGroups: props.loadLocalGroups },
				...props.switchGroup === void 0 ? {} : { switchGroup: props.switchGroup },
				...props.subscribeGroups === void 0 ? {} : { subscribeGroups: props.subscribeGroups }
			}, props.matched.key);
		}
		function PlanReviewState({ matched, review, available, providerLock, agentLocked, lockFailed, directory, t, goalRemote, planEvent, planWrite, planPreview, resolveInteractionOperations, roleOf, cancelTurn, loadGroups, loadLocalGroups, switchGroup, subscribeGroups }) {
			const { snapshot, getDirectorySnapshot, load, select } = directory;
			/** The execution draft the picker holds; undefined until the human changes it. */
			const [draft, setDraft] = (0, react.useState)(void 0);
			/** Which draft items stopped following the session's committed selection. */
			const touchedRef = (0, react.useRef)({
				model: false,
				effort: false
			});
			const execution = followSessionSelection(draft, snapshot.current, touchedRef.current);
			const onDraftChange = (selection) => {
				touchedRef.current = markDraftTouched(execution, selection, touchedRef.current);
				setDraft(selection);
			};
			const [hostAnswer, setHostAnswer] = (0, react.useState)(void 0);
			const [localView, setLocalView] = (0, react.useState)(void 0);
			const [groupChoice, setGroupChoice] = (0, react.useState)(void 0);
			const [groupsRevision, setGroupsRevision] = (0, react.useState)(0);
			const groupRouteKey = `${matched.sessionId}\u0000${(execution?.provider ?? "").trim()}\u0000${execution?.model ?? ""}\u0000${groupsRevision}`;
			const groupView = mergeSwitchViews(hostAnswer !== void 0 && hostAnswer.key === groupRouteKey ? hostAnswer.view : void 0, localView);
			const supplierRef = (0, react.useRef)(void 0);
			const [feedback, setFeedback] = (0, react.useState)("");
			const [busy, setBusy] = (0, react.useState)(false);
			const [blocked, setBlocked] = (0, react.useState)(false);
			const [error, setError] = (0, react.useState)(null);
			const [notice, setNotice] = (0, react.useState)(null);
			/** Where the Host says this plan was logged; undefined until the lookup answers. */
			const [planPointer, setPlanPointer] = (0, react.useState)(void 0);
			/** Why the last write attempt failed, so the hint stops promising a file. */
			const [planWriteReason, setPlanWriteReason] = (0, react.useState)(void 0);
			const operationLocked = (0, react.useRef)(false);
			/** False once this card unmounted, so a settled action cannot set state on a gone card. */
			const aliveRef = (0, react.useRef)(true);
			(0, react.useEffect)(() => () => {
				aliveRef.current = false;
			}, []);
			const alive = () => aliveRef.current;
			/**
			* Whether the Host still waits on this review.
			*
			* `channel` is the released answer surface: `none` means the question already
			* settled (a concurrent answer, or the turn teardown withdrew it). A card whose
			* request is still live must be withdrawn even when the turn cancel resolved.
			*/
			const stillPending = () => {
				try {
					return matched.getSnapshot().channel !== "none";
				} catch {
					return true;
				}
			};
			(0, react.useEffect)(() => {
				load();
			}, [load]);
			(0, react.useEffect)(() => {
				if (subscribeGroups === void 0) return;
				return subscribeGroups(() => {
					setGroupsRevision((revision) => revision + 1);
				});
			}, [subscribeGroups]);
			(0, react.useEffect)(() => {
				const provider = (execution?.provider ?? "").trim();
				if (provider === "" || loadGroups === void 0) {
					setLocalView(void 0);
					return;
				}
				const controller = new AbortController();
				let alive = true;
				setLocalView(loadLocalGroups?.(matched.sessionId, provider));
				loadGroups(matched.sessionId, provider, controller.signal, execution?.model).then((view) => {
					if (alive && view !== void 0) setHostAnswer({
						key: groupRouteKey,
						view
					});
				}, () => void 0);
				return () => {
					alive = false;
					controller.abort();
				};
			}, [
				groupRouteKey,
				loadGroups,
				loadLocalGroups,
				matched.sessionId
			]);
			(0, react.useEffect)(() => {
				if (execution === void 0) return;
				const supplier = sourceProviderOf(execution.provider, groupView);
				const previous = supplierRef.current;
				supplierRef.current = supplier;
				if (previous === void 0 || previous === supplier || isTwinRoute(previous)) return;
				setGroupChoice("");
			}, [execution?.provider, groupView]);
			(0, react.useEffect)(() => {
				let alive = true;
				resolvePlanPointer(planEvent, matched.sessionId).then((pointer) => {
					if (alive) setPlanPointer(pointer);
				}, () => {
					if (alive) setPlanPointer({ readable: false });
				});
				return () => {
					alive = false;
				};
			}, [planEvent, matched.sessionId]);
			/**
			* The takeover hides the official panel, so this card drives ui-plan's
			* registered opener: the full plan opens in the right sidebar as soon as a
			* Session is on screen (identity-deduped inside the binding).
			*/
			(0, react.useEffect)(() => planPreview.autoOpen(matched.sessionId, review, matched.key), [
				planPreview,
				matched.sessionId,
				matched.key,
				review
			]);
			/** Official two-part summary: first line as title, first paragraph as body. */
			const summary = (0, react.useMemo)(() => {
				const title = (0, _deepseek_ai_dsh_client_ui_primitives.extractMarkdownPlainText)(review.plan, { mode: "first-line" });
				const description = (0, _deepseek_ai_dsh_client_ui_primitives.extractMarkdownPlainText)(review.plan, { mode: "first-paragraph" });
				return {
					title,
					description: description === title ? "" : description
				};
			}, [review.plan]);
			/**
			* Run one takeover action. `force` reaches past a terminal answer state: the
			* withdrawal action must stay reachable, or a rejected answer would leave the
			* card with no way back to the composer.
			*/
			const settle = (send, force = false, stillWaiting) => {
				if (busy) return;
				if (!force && (operationLocked.current || blocked)) return;
				operationLocked.current = true;
				let terminal = false;
				settlePlanAction(send, (state) => {
					terminal = state.blocked;
					setBusy(state.busy);
					setBlocked(state.blocked);
					setError(state.error);
				}).then((completed) => {
					if (!completed && !terminal) {
						operationLocked.current = false;
						return;
					}
					if (completed && !terminal && alive() && stillWaiting !== void 0 && stillWaiting()) {
						operationLocked.current = false;
						setBusy(false);
					}
				});
			};
			/** Re-read the Host and re-enable every action after a failed settlement. */
			const recover = () => {
				operationLocked.current = false;
				setBusy(false);
				setBlocked(false);
				setError(null);
				setNotice(null);
				load();
			};
			const executionAllowed = execution !== void 0 && runtimeChoiceAllowed(providerLock, agentLocked, execution.provider, snapshot.current?.provider, isAgentRole(roleOf?.(execution.provider)));
			const action = planActionView({
				busy,
				blocked,
				error
			}, available, executionAllowed);
			/**
			* Commit one execution model, then run the card exit.
			*
			* The picker on this card only holds a **draft** (`onDraftChange`), so a
			* model chosen here reaches the session only when something commits it. That
			* used to be Approve alone: keeping the plan or withdrawing to the composer
			* silently discarded the change and the conversation continued on the
			* previous model. Every exit now runs through this helper instead.
			*
			* @param model - the execution model to commit; `undefined` means the card
			*   has not resolved a picker yet, so the exit runs uncommitted.
			* @param act - the exit to perform once the commit landed.
			* @returns nothing; a refused commit throws so the card stays open with the
			*   error, exactly like a refused approval, instead of dropping the choice.
			*/
			const groupDraft = groupChoice !== void 0 && groupChoice !== "" && groupView !== void 0 && !groupView.groups.some((group) => group.id === groupChoice) ? groupView.activeId : groupChoice ?? groupView?.activeId ?? "";
			const groupOptions = groupView === void 0 ? [] : [...groupView.groups].sort((left, right) => Number(right.id === "") - Number(left.id === "")).map((group) => {
				const name = group.id === "" ? (groupView.autoGroupLabel ?? "") !== "" ? t("plan.groupAuto", { group: groupView.autoGroupLabel ?? "" }) : t("plan.groupDefault") : group.label === "" ? group.id : group.label;
				const suffix = group.blocked === "over-threshold" ? t("plan.groupOver") : group.blocked === "unavailable" ? t("plan.groupUnavailable") : "";
				return {
					value: group.id,
					label: name + suffix,
					disabled: group.blocked !== void 0 && group.blocked !== "already-active"
				};
			});
			const selectedGroupLabel = groupOptions.find((option) => option.value === groupDraft)?.label ?? "";
			const commitGroupDraft = async () => {
				if (switchGroup === void 0 || groupView === void 0 || groupDraft === groupView.activeId) return;
				const provider = (execution?.provider ?? groupView.provider).trim();
				if (provider === "") return;
				const home = execution === void 0 ? void 0 : {
					provider: execution.provider,
					model: execution.model,
					...execution.reasoningEffort === void 0 ? {} : { reasoningEffort: execution.reasoningEffort }
				};
				try {
					await switchGroup(matched.sessionId, provider, groupDraft, home);
				} catch (cause) {
					setGroupChoice((previous) => previous === groupDraft ? void 0 : previous);
					const detail = cause instanceof Error ? cause.message : String(cause);
					throw new Error(`${t("plan.groupFailed")} ${detail}`);
				}
			};
			const commitThen = async (model, act) => {
				const finish = async () => {
					await commitGroupDraft();
					await act();
				};
				if (model === void 0) {
					await finish();
					return;
				}
				if (!await approvePlanReview({
					select,
					selection: model,
					current: snapshot.current,
					answer: finish
				})) {
					const message = getDirectorySnapshot().error;
					throw new Error(message === null ? t("plan.modelFailed") : t("error.action", { message }));
				}
			};
			/** Commit whatever the picker currently holds, then run the exit. */
			const commitDraftThen = (act) => commitThen(execution, act);
			/** Approve this review after committing its execution model; a refused commit keeps the Plan pending. */
			const approveWith = (model) => commitThen(model, () => respondAnswer(matched, review.id, review.approve.label, t("plan.responseRejected"), true));
			const onApprove = () => {
				if (execution === void 0 || !executionAllowed || !available || busy || blocked) return;
				settle(async () => {
					await approveWith(execution);
				});
			};
			const goal = goalRemote();
			const goalReason = goal === void 0 ? t("plan.goalUnsupported") : void 0;
			/**
			* Arm this plan as the session's goal first, then approve. The goal must be
			* set before the answer because a refusal must leave the Plan pending, and
			* because only an armed goal lets the round driver carry the plan after plan
			* mode exits.
			*/
			const onRunAsGoal = () => {
				if (execution === void 0 || !executionAllowed || !available || busy || blocked || goal === void 0) return;
				settle(async () => {
					const written = planWrite === void 0 ? {} : await planWrite(matched.sessionId, review.plan, review.callId).catch(() => ({ reason: "transport" }));
					setPlanWriteReason(written.reason);
					const pointer = await resolvePlanPointer(planEvent, matched.sessionId, false);
					const objectivePointer = written.path === void 0 ? pointer : {
						...pointer,
						path: written.path
					};
					const handoff = await setPlanAsGoal(goal, matched.sessionId, review.plan, {
						...review.callId === void 0 ? {} : { callId: review.callId },
						requestKey: matched.key
					}, objectivePointer);
					if (handoff.kind === "unsupported") throw new Error(t("plan.goalUnsupported"));
					if (handoff.kind === "failed") {
						const message = handoff.code === void 0 ? handoff.message : `${handoff.code}: ${handoff.message}`;
						throw new Error(t("plan.goalFailed", { message }));
					}
					if (handoff.kind === "replaced") setNotice(t("plan.goalReplaced"));
					else if (written.reason !== void 0) setNotice(t("plan.goalWriteFailed").replace("{reason}", written.reason));
					try {
						await approveWith(execution);
					} catch (cause) {
						if (cause instanceof PlanApprovalResponseError) await clearArmedGoal(goal, matched.sessionId, handoff.ref);
						throw cause;
					}
				});
			};
			const decline = review.decline;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: PlanReviewCard_module_css_default.frame,
				"data-plan-review-key": matched.key,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
					className: PlanReviewCard_module_css_default.card,
					"aria-label": review.question,
					children: [
						lockFailed && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ProviderLockHint, { t }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: PlanReviewCard_module_css_default.strip,
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: PlanReviewCard_module_css_default.dot }),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: PlanReviewCard_module_css_default.stripTitle,
									children: t("plan.header")
								}),
								planPreview.available() && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: PlanReviewCard_module_css_default.previewLink,
									"data-plan-preview-open": true,
									onClick: () => {
										planPreview.open(matched.sessionId, review, matched.key);
									},
									children: t("plan.openFull")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: PlanReviewCard_module_css_default.headerPicker,
									"aria-label": t("plan.execution"),
									onPointerDown: (event) => {
										event.stopPropagation();
									},
									children: [loadGroups !== void 0 && groupView !== void 0 && groupView.groups.length >= 2 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("select", {
										className: PlanReviewCard_module_css_default.groupSelect,
										"data-plan-review-group-select": true,
										"aria-label": t("plan.groupAria"),
										title: selectedGroupLabel === "" ? t("plan.group") : selectedGroupLabel,
										value: groupDraft,
										disabled: busy || blocked,
										onChange: (event) => {
											setGroupChoice(event.target.value);
										},
										children: groupOptions.map((option) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("option", {
											value: option.value,
											disabled: option.disabled,
											children: option.label
										}, option.value === "" ? "__default" : option.value))
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
										className: PlanReviewCard_module_css_default.modelPicker,
										children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(PickerGuard, {
											errorLabel: (message) => t("plan.pickerCrash", { message }),
											retryLabel: t("retry"),
											children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ComposerPicker, {
												locked: busy || blocked,
												providerLock,
												agentLocked,
												...roleOf === void 0 ? {} : { roleOf },
												available,
												directory,
												t,
												...resolveInteractionOperations === void 0 ? {} : { resolveInteractionOperations },
												...execution === void 0 ? {} : { draft: execution },
												onDraftChange,
												embedded: true,
												tone: "capsule"
											})
										})
									})]
								})
							]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: PlanReviewCard_module_css_default.body,
							"data-plan-review-scroll": true,
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: PlanReviewCard_module_css_default.summary,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
									className: PlanReviewCard_module_css_default.summaryTitle,
									"data-plan-review-summary": true,
									children: summary.title
								}), summary.description !== "" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: PlanReviewCard_module_css_default.summaryText,
									children: summary.description
								})]
							})
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: PlanReviewCard_module_css_default.footer,
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: action.error === null && notice !== null ? `${PlanReviewCard_module_css_default.feedback} ${PlanReviewCard_module_css_default.notice}` : PlanReviewCard_module_css_default.feedback,
									role: "status",
									children: action.error ?? notice
								}),
								decline !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: PlanReviewCard_module_css_default.feedbackRow,
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										className: PlanReviewCard_module_css_default.feedbackInput,
										type: "text",
										value: feedback,
										disabled: busy || blocked,
										placeholder: t("plan.feedbackPlaceholder"),
										"aria-label": t("plan.feedback"),
										onChange: (event) => {
											setFeedback(event.target.value);
										},
										onPointerDown: (event) => {
											event.stopPropagation();
										}
									})
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: PlanReviewCard_module_css_default.bar,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: PlanReviewCard_module_css_default.actions,
										children: [
											error !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
												variant: "ghost",
												className: PlanReviewCard_module_css_default.recover,
												onClick: recover,
												children: t("action.reload")
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
												variant: "ghost",
												className: PlanReviewCard_module_css_default.discuss,
												icon: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconEditOutlineRegular, { size: 14 }),
												disabled: busy,
												onClick: () => {
													settle(async () => {
														await commitDraftThen(async () => {
															await discussPlan(cancelTurn, matched.sessionId, () => withdrawReview(matched, t("plan.cancelRejected"), t("plan.dismissUnsupported"), decline === void 0 ? void 0 : () => respondAnswer(matched, review.id, decline.label, t("plan.responseRejected"), false)), stillPending);
														});
													}, true, stillPending);
												},
												children: t("plan.discuss")
											}),
											decline !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
												variant: "outline",
												className: PlanReviewCard_module_css_default.keep,
												disabled: busy || blocked,
												title: decline.description ?? t("plan.keep"),
												onClick: () => {
													settle(() => commitDraftThen(() => respondAnswer(matched, review.id, decline.label, t("plan.responseRejected"), false, feedback.trim())));
												},
												children: t("plan.keep")
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
												variant: "outline",
												className: PlanReviewCard_module_css_default.goalRun,
												disabled: action.approveDisabled || goalReason !== void 0,
												...goalReason === void 0 ? {} : { title: goalReason },
												onClick: onRunAsGoal,
												children: t("plan.goalRun")
											}),
											/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Button, {
												variant: "primary",
												className: PlanReviewCard_module_css_default.approve,
												disabled: action.approveDisabled,
												onClick: onApprove,
												children: t("plan.approve")
											})
										]
									}), goal === void 0 || planPointer === void 0 && planWrite === void 0 ? null : planWrite !== void 0 && planWriteReason === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										className: `${PlanReviewCard_module_css_default.feedback} ${PlanReviewCard_module_css_default.notice}`,
										"data-plan-goal-body-fallback": true,
										children: t("plan.goalBodyFallback")
									})]
								})
							]
						})
					]
				})
			});
		}
		//#endregion
		//#region src/client/picker/locales.ts
		/** `composer-picker` namespace dictionaries. */
		const zh$1 = {
			"trigger.fallback": "选择模型",
			"trigger.selectAria": "选择模型",
			"trigger.aria": "选择模型，当前 {model}",
			"trigger.ariaEffort": "选择模型，当前 {model}，推理等级 {effort}",
			"menu.aria": "模型档位",
			"menu.back": "返回模型设置",
			"menu.closeSearch": "关闭搜索",
			"menu.model": "模型",
			"menu.effort": "推理等级",
			"menu.context": "上下文",
			"menu.fast": "Fast",
			"menu.thinking": "思考",
			"menu.search": "搜索模型",
			"context.standard": "标准",
			"fast.on": "开",
			"fast.off": "关",
			"thinking.on": "开",
			"thinking.off": "关",
			"effort.providerDefault": "Default",
			"status.loading": "正在刷新模型列表…",
			"error.action": "模型操作失败：{message}",
			"error.picker": "模型选择器出错：{message}（点击重试）",
			"action.reload": "重新加载",
			"retry": "重试",
			"warning.groupLoad": "{name} 加载失败：{message}",
			"empty.models": "没有可用的模型。",
			"empty.efforts": "当前模型未提供推理等级。",
			"lock.readFailed": "提供方锁定状态读取失败，模型选项可能不是最新。",
			"choice.unavailable": "目录没有这个组合",
			"plan.kicker": "Plan",
			"plan.header": "计划待审",
			"plan.openFull": "查看完整计划",
			"plan.execution": "执行模型",
			"plan.group": "配置组",
			"plan.groupAria": "执行配置组",
			"plan.groupDefault": "自动（供应商默认组）",
			"plan.groupAuto": "自动（{group}）",
			"plan.groupOver": "（需先压缩）",
			"plan.groupUnavailable": "（不可用）",
			"plan.groupFailed": "切换配置组失败；计划尚未批准，可以重试。",
			"plan.approve": "确认执行",
			"plan.keep": "拒绝",
			"plan.discuss": "去聊天里说",
			"plan.modelFailed": "切换执行模型失败；计划尚未批准，可以重试。",
			"plan.pickerCrash": "执行模型选择器出错：{message}",
			"plan.feedback": "拒绝时的反馈",
			"plan.feedbackPlaceholder": "说明要改什么（可留空）",
			"plan.dismissUnsupported": "当前 DSH 版本既未提供 PendingQuestion.dismiss() 也未提供 cancel()，无法回到聊天；请直接在输入框里发送你的意见。",
			"plan.goalRun": "设置为目标并执行",
			"plan.goalFailed": "设置目标失败：{message}",
			"plan.goalReplaced": "已替换本会话原有的目标",
			"plan.goalWriteFailed": "计划文件未能写入（{reason}），目标改为内嵌计划正文",
			"plan.goalBodyFallback": "会话日志里定位不到本次计划，已把计划正文写进目标（超长部分截断）",
			"plan.goalUnsupported": "当前部署未挂载 goal 服务，无法把计划设为目标",
			"plan.responseRejected": "计划答复已被另一客户端处理；已提交的模型切换无法由插件回滚。",
			"plan.cancelRejected": "计划审查已被另一客户端处理，无法返回讨论。",
			"markdown.copy": "复制代码",
			"markdown.copied": "已复制",
			"markdown.footnotes": "脚注"
		};
		const en$1 = {
			"trigger.fallback": "Select model",
			"trigger.selectAria": "Select model",
			"trigger.aria": "Select model, current {model}",
			"trigger.ariaEffort": "Select model, current {model}, reasoning effort {effort}",
			"menu.aria": "Model options",
			"menu.back": "Back to model settings",
			"menu.closeSearch": "Close search",
			"menu.model": "Model",
			"menu.effort": "Effort",
			"menu.context": "Context",
			"menu.fast": "Fast",
			"menu.thinking": "Thinking",
			"menu.search": "Search models",
			"context.standard": "Standard",
			"fast.on": "On",
			"fast.off": "Off",
			"thinking.on": "On",
			"thinking.off": "Off",
			"effort.providerDefault": "Default",
			"status.loading": "Refreshing model list…",
			"error.action": "Model operation failed: {message}",
			"error.picker": "Model picker error: {message} (click to retry)",
			"action.reload": "Reload",
			"retry": "Retry",
			"warning.groupLoad": "{name} failed to load: {message}",
			"empty.models": "No models available.",
			"empty.efforts": "This model provides no reasoning effort levels.",
			"lock.readFailed": "Provider lock read failed; model choices may be stale.",
			"choice.unavailable": "This combination is not in the catalog",
			"plan.kicker": "Plan",
			"plan.header": "Plan review",
			"plan.openFull": "View full plan",
			"plan.execution": "Execution model",
			"plan.group": "Group",
			"plan.groupAria": "Execution group",
			"plan.groupDefault": "Auto (provider group)",
			"plan.groupAuto": "Auto ({group})",
			"plan.groupOver": " (compact first)",
			"plan.groupUnavailable": " (unavailable)",
			"plan.groupFailed": "Switching the configuration group failed; the plan is still pending, retry.",
			"plan.approve": "Approve",
			"plan.keep": "Keep planning",
			"plan.discuss": "Discuss",
			"plan.modelFailed": "Could not switch the execution model; the Plan is still pending and can be retried.",
			"plan.pickerCrash": "Execution model picker error: {message}",
			"plan.feedback": "Feedback when declining",
			"plan.feedbackPlaceholder": "Say what to change (optional)",
			"plan.dismissUnsupported": "This DSH Host exposes neither PendingQuestion.dismiss() nor cancel(), so the review cannot return to chat; send your feedback as a message instead.",
			"plan.goalRun": "Set as goal and run",
			"plan.goalFailed": "Could not set the goal: {message}",
			"plan.goalReplaced": "Replaced this session's previous goal",
			"plan.goalWriteFailed": "The plan document could not be written ({reason}), so the goal carries the plan body",
			"plan.goalBodyFallback": "The plan call was not found in the session log, so the goal carries the plan body (long plans truncated)",
			"plan.goalUnsupported": "This deployment mounts no goal service, so the Plan cannot be set as a goal",
			"plan.responseRejected": "Another client already handled this Plan response. A committed model change cannot be rolled back by this plugin.",
			"plan.cancelRejected": "Another client already handled this Plan review, so it cannot return to discussion.",
			"markdown.copy": "Copy code",
			"markdown.copied": "Copied",
			"markdown.footnotes": "Footnotes"
		};
		//#endregion
		//#region src/client/session-group-state.ts
		/** One fenced write; a thrown transport error counts as a refusal so the caller retries. */
		async function mutateFenced$1(form, ops, revision) {
			try {
				return await form.mutate(ops, revision);
			} catch {
				return false;
			}
		}
		/**
		* Record the group one session should run, or clear it with a blank group id.
		*
		* The write is session-local by construction: only this session's entry
		* changes, so two sessions keep independent groups and no deployment-wide
		* default is touched. Every attempt re-reads the snapshot, because another
		* window or the runtime's own capture can move the revision fence between the
		* read and the write; a refused write costs one retry instead of a lost switch.
		* @param form - the settings form the states live in.
		* @param session - the session id being switched.
		* @param groupId - the group to enter; blank leaves the group.
		* @param home - the main model to restore when leaving; omit to keep the stored one.
		* @param write - `drop` removes the session's entry instead of replacing it.
		* @returns nothing; rejects with `settings-rejected` after every attempt is refused.
		*/
		async function saveSessionGroupStateFenced(form, session, groupId, home, write) {
			for (let attempt = 0; attempt < 3; attempt += 1) {
				const snapshot = form.getSnapshot();
				if (snapshot.value === void 0 || snapshot.revision === void 0) {
					if (await recoverSessionGroupState(form)) continue;
					throw new Error("settings-rejected");
				}
				const current = snapshot.value?.sessionGroupState;
				const next = write?.drop === true ? dropSessionGroupState(current, session) : withSessionGroupState(current, session, groupId, home);
				if (next.length === 0) {
					if (current === void 0) return;
					if (await mutateFenced$1(form, [{
						op: "unset",
						path: ["sessionGroupState"]
					}], snapshot.revision)) return;
					continue;
				}
				if (await mutateFenced$1(form, [{
					op: "set",
					path: ["sessionGroupState"],
					value: next
				}], snapshot.revision)) return;
			}
			throw new Error("settings-rejected");
		}
		/**
		* Record one session's group only while its stored state still matches the guard.
		*
		* Every attempt re-reads the snapshot and re-applies the guard, so a retry
		* after a fence refusal (another write moved the revision) never overwrites a
		* newer write to this session: a changed value makes the guard refuse and the
		* call returns false without writing. A missing answered document still
		* recovers first, exactly like the unconditional write.
		* @param form - the settings form the states live in.
		* @param session - the session id being switched.
		* @param groupId - the group to enter; blank leaves the group.
		* @param home - the main model to restore when leaving; omit to keep the stored one.
		* @param guard - admits the session's current state after each re-read.
		* @param write - `drop` removes the session's entry instead of replacing it.
		* @returns whether the stored state is now the requested one (written, or already there).
		*/
		async function saveSessionGroupStateGuarded(form, session, groupId, home, guard, write) {
			for (let attempt = 0; attempt < 3; attempt += 1) {
				const snapshot = form.getSnapshot();
				if (snapshot.value === void 0 || snapshot.revision === void 0) {
					if (await recoverSessionGroupState(form)) continue;
					throw new Error("settings-rejected");
				}
				const current = snapshot.value?.sessionGroupState;
				if (!guard(normalizeSessionGroupState(current)[session])) return false;
				const next = write?.drop === true ? dropSessionGroupState(current, session) : withSessionGroupState(current, session, groupId, home);
				if (next.length === 0) {
					if (current === void 0) return true;
					if (await mutateFenced$1(form, [{
						op: "unset",
						path: ["sessionGroupState"]
					}], snapshot.revision)) return true;
					continue;
				}
				if (await mutateFenced$1(form, [{
					op: "set",
					path: ["sessionGroupState"],
					value: next
				}], snapshot.revision)) return true;
			}
			throw new Error("settings-rejected");
		}
		/**
		* Ask the form to re-read the document, then let the caller retry.
		* @param form - the settings form the session states live in.
		* @returns whether a later attempt can read a stored table.
		*/
		async function recoverSessionGroupState(form) {
			try {
				await mutateFenced$1(form, [], void 0);
			} catch {
				return false;
			}
			const snapshot = form.getSnapshot();
			return snapshot.value !== void 0 && snapshot.revision !== void 0;
		}
		//#endregion
		//#region src/client/picker/install.tsx
		const NS = "composer-picker";
		const PLAN_REVIEW_PRIORITY = -5;
		function interactionOperationsFrom(ctx) {
			let value;
			try {
				value = ctx.get("interactionOperations", false);
			} catch {
				return;
			}
			if (value === null || typeof value !== "object") return void 0;
			const candidate = value;
			return typeof candidate.registerSurface === "function" ? candidate : void 0;
		}
		const EMPTY_ORDER = [];
		/** Whether two home selections name the same model choice. */
		function sameHome(left, right) {
			if (left === void 0 || right === void 0) return left === right;
			return left.provider === right.provider && left.model === right.model && (left.reasoningEffort ?? "") === (right.reasoningEffort ?? "");
		}
		/** Whether two stored session group states are the same choice. */
		function sameGroupState(left, right) {
			if (left === void 0 || right === void 0) return left === right;
			return left.groupId === right.groupId && sameHome(left.home, right.home);
		}
		/**
		* Resolve the released goal remote without hard-depending on it.
		*
		* `remote.goals` exists only when the deployment mounts `@deepseek-ai/dsh-goal`,
		* so the capability must be looked up per render rather than injected: an
		* `inject` on a dotted service name would otherwise block this whole client
		* plugin on a deployment that does not mount the goal package. The dotted name
		* is read first, with the namespace object as the fallback shape.
		* @param ctx - client root context holding the remote namespace.
		* @returns The goal remote, or undefined when no goal service is mounted.
		*/
		function goalRemoteFrom(ctx) {
			const read = (name) => {
				try {
					return ctx.get(name, false);
				} catch {
					return;
				}
			};
			const nested = read("remote.goals");
			if (nested !== void 0 && nested !== null) return nested;
			return read("remote")?.goals;
		}
		/**
		* Bind the optional Providers entry order as a React external store.
		* @returns A subscribable order snapshot with an invalidation hook for directory changes.
		*/
		function providerOrderStore(form) {
			const listeners = /* @__PURE__ */ new Set();
			let last = EMPTY_ORDER;
			return {
				subscribe: (listener) => {
					listeners.add(listener);
					const stop = form.subscribe(listener);
					return () => {
						listeners.delete(listener);
						stop();
					};
				},
				getSnapshot: () => {
					const next = form.getSnapshot().value?.order ?? EMPTY_ORDER;
					if (next.length !== last.length || next.some((key, index) => key !== last[index])) last = [...next];
					return last;
				},
				invalidate: () => {
					last = [...last];
					for (const listener of listeners) listener();
				}
			};
		}
		function readSessionState(sessions, sessionId) {
			if (sessions === null || typeof sessions !== "object") return void 0;
			const get = sessions.get;
			if (typeof get !== "function") return void 0;
			try {
				const snapshot = get.call(sessions, sessionId)?.getSnapshot?.();
				if (snapshot === void 0) return void 0;
				return {
					...typeof snapshot.blank === "boolean" ? { blank: snapshot.blank } : {},
					active: snapshot.running === true || snapshot.awaitingFirstTurn === true || (snapshot.pendingSubmissions?.length ?? 0) > 0
				};
			} catch {
				return {
					blank: false,
					active: true
				};
			}
		}
		/** Register composer model picker and Plan Review execution picker. */
		function installComposerPicker(ctx) {
			ctx.effect(() => ctx.locale.register(NS, {
				zh: zh$1,
				en: en$1
			}), "dsh-model-switch: composer picker dictionaries");
			ctx.inject([
				"slots",
				"modelDirectories",
				"configForms"
			], (scope) => {
				const models = scope.modelDirectories;
				const sessions = scope.sessions;
				let directoryService;
				const orderStore = providerOrderStore(scope.configForms.get(PROVIDERS_CONFIG_ID));
				scope.inject(["providerDirectory"], (directoryScope) => {
					const directory = directoryScope.get("providerDirectory", false);
					if (directory === void 0 || typeof directory.subscribe !== "function") return;
					directoryService = directory;
					orderStore.invalidate();
					directoryScope.effect(() => directory.subscribe(orderStore.invalidate));
					directoryScope.effect(() => () => {
						if (directoryService === directory) directoryService = void 0;
						orderStore.invalidate();
					});
				});
				const resolveInteractionOperations = () => interactionOperationsFrom(scope);
				const groupSettings = scope.configForms.get(MODEL_SWITCH_CONFIG_ID);
				const pluginRpc = () => {
					try {
						return scope.get("connection", false)?.rpc;
					} catch {
						return;
					}
				};
				const loadGroups = async (sessionId, provider, signal, model) => {
					const rpc = pluginRpc();
					if (rpc === void 0) return void 0;
					const response = await callPluginRpc(rpc, "plugin-rpc/model-switch", "groups", {
						sessionId,
						provider,
						...model === void 0 || model === "" ? {} : { model }
					}, signal);
					return response.ok ? decodeGroupSwitchView(response.value) : void 0;
				};
				const loadLocalGroups = (sessionId, provider) => {
					const value = groupSettings.getSnapshot().value;
					if ((value?.configGroups ?? []).length === 0) return void 0;
					return configGroupSwitchView({
						configGroups: normalizeConfigGroups(value?.configGroups),
						sessionGroupState: normalizeSessionGroupState(value?.sessionGroupState),
						defaultConfigGroupId: value?.defaultConfigGroupId,
						configGroupsEnabled: value?.configGroupsEnabled
					}, {
						provider,
						sessionId
					});
				};
				const switchGroup = async (sessionId, _provider, groupId, home) => {
					const previous = normalizeSessionGroupState(groupSettings.getSnapshot().value?.sessionGroupState)[sessionId];
					const previousHome = previous?.home;
					const written = home !== void 0 ? {
						groupId,
						home
					} : previousHome !== void 0 ? {
						groupId,
						home: previousHome
					} : { groupId };
					let saved = false;
					try {
						saved = await saveSessionGroupStateGuarded(groupSettings, sessionId, groupId, home, (current) => sameGroupState(current, previous));
						if (!saved) throw new Error("switch-conflict");
						const rpc = pluginRpc();
						if (rpc === void 0) return;
						const response = await callPluginRpc(rpc, "plugin-rpc/model-switch", "switch-group", {
							sessionId,
							groupId
						});
						if (!response.ok) throw new Error("switch-rejected");
						const result = response.value;
						if (result?.status === "blocked") throw new Error("switch-blocked");
						if (result?.status === "unavailable" || result?.status === "unknown-group") throw new Error("switch-unavailable");
					} catch (cause) {
						if (saved) await saveSessionGroupStateGuarded(groupSettings, sessionId, previous?.groupId ?? "", previous?.home, (current) => sameGroupState(current, written), previous === void 0 ? { drop: true } : void 0).catch(() => void 0);
						throw cause;
					}
				};
				const planPreview = createPlanPreviewBinding(scope.slots);
				const rpcOf = () => {
					return scope.get("connection", false)?.rpc;
				};
				/**
				* Cancel the session's running turn through the official Stop seam.
				*
				* The discuss action interrupts instead of merely withdrawing the pending
				* question: an aborted turn is kept expanded by the transcript, so the work
				* details the human was reading never fold. The conversation service is
				* addressed through the session scope exactly like the official composer's
				* Stop button does.
				*/
				const cancelTurn = async (sessionId) => {
					const conversation = (sessions?.scope?.(sessionId))?.get?.("conversation");
					if (typeof conversation?.cancel !== "function") throw new Error("model-switch: the conversation service exposes no cancel() through the session scope");
					await conversation.cancel();
				};
				const directoryFace = (sessionId) => {
					const directory = models.directoryFor(sessionId);
					const available = sessions?.subagentAddress?.(sessionId) === void 0;
					const readLock = async (previous) => {
						const result = await fetchSessionBinding(rpcOf(), sessionId, readNativeBindings(directoryService));
						return result.failed ? {
							provider: result.provider ?? previous.provider,
							failed: true
						} : result;
					};
					const roleOf = (key) => readProviderRole(directoryService, key);
					const providerLockStore = createProviderLockStore(readLock);
					return {
						available,
						loadGroups,
						loadLocalGroups,
						switchGroup,
						subscribeGroups: (listener) => groupSettings.subscribe(listener),
						roleOf,
						catalogRoutes: () => readCatalogRoutes(directoryService),
						providerLockStore,
						refreshProviderLock: () => {
							providerLockStore.refresh();
						},
						goalRemote: () => goalRemoteFrom(scope),
						planEvent: (sessionId, persist) => fetchPlanEvent(rpcOf(), sessionId, void 0, persist === true),
						planWrite: (sessionId, plan, callId) => writePlanDocumentViaHost(rpcOf(), sessionId, plan, callId),
						planPreview,
						cancelTurn,
						hooks: {
							directory: directory.store,
							providerOrder: orderStore
						},
						getDirectorySnapshot: directory.store.getSnapshot,
						resolveInteractionOperations,
						load: () => {
							if (available) directory.load().catch(() => {});
						},
						select: async (selection) => {
							if (!available) return { committed: false };
							const state = await providerLockStore.refresh();
							const currentProvider = directory.store.getSnapshot().current?.provider;
							if (!isProviderAllowed(state, selection.provider, currentProvider, {
								...readSessionState(sessions, sessionId),
								agent: isAgentRole(roleOf(selection.provider)),
								currentAgent: currentProvider !== void 0 && isAgentRole(roleOf(currentProvider))
							})) return { committed: false };
							let result;
							try {
								result = await directory.select(selection);
							} catch {
								return { committed: false };
							}
							if (!result.ok) return { committed: false };
							return { committed: true };
						}
					};
				};
				scope.slots.inject("conversation.composer", () => scope.slots.register({
					name: "conversation.composer",
					locale: NS,
					priority: PLAN_REVIEW_PRIORITY,
					select: (owner) => selectPlanReview(owner),
					inject: directoryFace
				}, PlanReviewCard));
			});
		}
		/**
		* Save one provider group through the revision fence, retrying a refusal.
		*
		* Every attempt re-reads the form snapshot: another card, another window, or
		* the runtime's own capture write can move the fence between the read and the
		* write, and a refused write must cost one retry instead of a lost save. The
		* whole update therefore lands as one atomic `set`/`unset` op under the
		* revision that was actually read.
		* @param form - the settings form the provider groups live in.
		* @param provider - provider key whose group is being edited.
		* @param group - replacement group, or undefined to drop the provider's group.
		* @returns nothing; rejects with `settings-rejected` after every attempt is refused.
		*/
		async function saveProviderGroupFenced(form, provider, group, groupId = "", label = "") {
			for (let attempt = 0; attempt < 3; attempt += 1) {
				const snapshot = form.getSnapshot();
				if (snapshot.value === void 0 || snapshot.revision === void 0) {
					if (await recover$1(form)) continue;
					throw new Error("settings-rejected");
				}
				const current = snapshot.value?.providerGroups;
				const next = groupId.trim() === "" ? withProviderGroup(current, provider, group) : withProviderGroupExtra(current, provider, groupId, group, label);
				if (next.length === 0) {
					if (current === void 0) return;
					if (await form.mutate([{
						op: "unset",
						path: ["providerGroups"]
					}], snapshot.revision)) return;
					continue;
				}
				if (await form.mutate([{
					op: "set",
					path: ["providerGroups"],
					value: next
				}], snapshot.revision)) return;
			}
			throw new Error("settings-rejected");
		}
		/**
		* Ask the form to re-read the document, then let the caller retry.
		*
		* The official form recovers on a refused write, which is exactly the read that is
		* missing when the snapshot is still empty; an empty no-op mutation triggers it
		* without touching a field.
		* @param form - the settings form the provider groups live in.
		* @returns whether a later attempt can read a stored list.
		*/
		async function recover$1(form) {
			try {
				await form.mutate([], void 0);
			} catch {
				return false;
			}
			const snapshot = form.getSnapshot();
			return snapshot.value !== void 0 && snapshot.revision !== void 0;
		}
		//#endregion
		//#region src/client/config-group-save.ts
		/** One fenced write; a thrown transport error counts as a refusal so the caller retries. */
		async function mutateFenced(form, ops, revision) {
			try {
				return await form.mutate(ops, revision);
			} catch {
				return false;
			}
		}
		/**
		* Save one global group through the revision fence, retrying a refusal.
		*
		* Every attempt re-reads the snapshot: another card, another window, or the
		* runtime's own capture write can move the fence between the read and the
		* write, and a refused write must cost one retry instead of a lost save. The
		* whole list lands as one atomic `set`/`unset` op under the revision that was
		* actually read.
		* @param form - the settings form the groups live in.
		* @param groupId - the group being replaced or removed.
		* @param group - the replacement, or undefined to delete it.
		* @returns nothing; rejects with `settings-rejected` after every attempt is refused.
		*/
		async function saveConfigGroupFenced(form, groupId, group) {
			for (let attempt = 0; attempt < 3; attempt += 1) {
				const snapshot = form.getSnapshot();
				const current = snapshot.value?.configGroups;
				if (snapshot.value === void 0 || snapshot.revision === void 0) {
					if (await recover(form)) continue;
					throw new Error("settings-rejected");
				}
				const next = withConfigGroup(current, groupId, group);
				const ops = [next.length === 0 ? {
					op: "unset",
					path: ["configGroups"]
				} : {
					op: "set",
					path: ["configGroups"],
					value: next
				}];
				if (group === void 0) {
					if (snapshot.value.defaultConfigGroupId?.trim() === groupId) ops.push({
						op: "unset",
						path: ["defaultConfigGroupId"]
					});
					const states = snapshot.value.sessionGroupState;
					const kept = states?.filter((entry) => entry.groupId.trim() !== groupId);
					if (kept !== void 0 && kept.length !== states?.length) ops.push(kept.length === 0 ? {
						op: "unset",
						path: ["sessionGroupState"]
					} : {
						op: "set",
						path: ["sessionGroupState"],
						value: kept
					});
				}
				if (await mutateFenced(form, ops, snapshot.revision)) return;
			}
			throw new Error("settings-rejected");
		}
		/**
		* Ask the form to re-read the document, then let the caller retry.
		*
		* The official form recovers on a refused write, which is exactly the read that is
		* missing when the snapshot is still empty; an empty no-op mutation triggers it
		* without touching a field. A refusal here means the read itself failed.
		* @param form - the settings form the groups live in.
		* @returns whether a later attempt can read a stored list.
		*/
		async function recover(form) {
			await mutateFenced(form, [], void 0);
			const snapshot = form.getSnapshot();
			return snapshot.value !== void 0 && snapshot.revision !== void 0;
		}
		/**
		* Flip the global-groups switch through the revision fence.
		* @param form - the settings form the switch lives in.
		* @param enabled - the value to store.
		* @returns nothing; rejects with `settings-rejected` when the write is refused.
		*/
		async function saveConfigGroupsEnabledFenced(form, enabled) {
			const snapshot = form.getSnapshot();
			if (await form.mutate([{
				op: "set",
				path: ["configGroupsEnabled"],
				value: enabled
			}], snapshot.revision)) return;
			throw new Error("settings-rejected");
		}
		/** Set or clear only the live default. Revalidate against each fresh revision. */
		async function saveDefaultConfigGroupFenced(form, groupId) {
			let expected;
			for (let attempt = 0; attempt < 3; attempt += 1) {
				const { value, revision } = form.getSnapshot();
				if (value === void 0 || revision === void 0) {
					if (await recover(form)) continue;
					break;
				}
				if (groupId !== "" && !normalizeConfigGroups(value.configGroups).some((group) => group.groupId === groupId)) break;
				const current = value.defaultConfigGroupId?.trim() ?? "";
				if (current === groupId) return;
				if (expected !== void 0 && current !== expected) break;
				expected = current;
				if (await mutateFenced(form, [groupId === "" ? {
					op: "unset",
					path: ["defaultConfigGroupId"]
				} : {
					op: "set",
					path: ["defaultConfigGroupId"],
					value: groupId
				}], revision)) return;
			}
			throw new Error("settings-rejected");
		}
		//#endregion
		//#region \0dsh-css:src/client/GroupSwitcher.module.css.mjs
		const css = ".k90k1q_root{align-items:center;min-width:0;display:inline-flex}.k90k1q_trigger{border-radius:var(--dsw-radius-sm);min-width:0;max-width:320px;height:28px;color:var(--dsw-alias-label-secondary);font:inherit;cursor:pointer;background:0 0;border:none;outline:none;align-items:center;gap:4px;padding:0 4px 0 8px;font-size:13px;font-weight:400;line-height:20px;display:inline-flex}@media (hover:hover){.k90k1q_trigger:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}}.k90k1q_trigger:focus-visible{box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary))}.k90k1q_trigger:disabled{color:var(--dsw-alias-label-dimmed);cursor:default}.k90k1q_triggerLabel{text-overflow:ellipsis;white-space:nowrap;min-width:0;overflow:hidden}.k90k1q_triggerMeta{text-overflow:ellipsis;white-space:nowrap;min-width:0;color:var(--dsw-alias-label-caption);flex-shrink:1000;font-size:12px;overflow:hidden}.k90k1q_chevron{color:var(--dsw-alias-label-caption);flex:none;transition:transform .12s;display:inline-flex}.k90k1q_chevronOpen{transform:rotate(180deg)}.k90k1q_row{justify-content:space-between;align-items:center;gap:10px;width:100%;min-width:0;display:flex}.k90k1q_rowName{text-overflow:ellipsis;white-space:nowrap;min-width:0;overflow:hidden}.k90k1q_rowMeta{color:var(--dsw-alias-label-caption);flex:none;align-items:center;gap:6px;font-size:12px;display:inline-flex}.k90k1q_rowReason{color:var(--dsw-alias-state-warn-primary)}.k90k1q_error{color:var(--dsw-alias-state-error-primary);margin-left:6px;font-size:12px;line-height:18px}";
		const tagId = "dsh-model-switch/GroupSwitcher.module.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-model-switch";
			tag.dataset.pluginCss = tagId;
			tag.textContent = css;
			document.head.appendChild(tag);
		}
		var GroupSwitcher_module_css_default = {
			"chevron": "k90k1q_chevron",
			"chevronOpen": "k90k1q_chevronOpen",
			"error": "k90k1q_error",
			"root": "k90k1q_root",
			"row": "k90k1q_row",
			"rowMeta": "k90k1q_rowMeta",
			"rowName": "k90k1q_rowName",
			"rowReason": "k90k1q_rowReason",
			"trigger": "k90k1q_trigger",
			"triggerLabel": "k90k1q_triggerLabel",
			"triggerMeta": "k90k1q_triggerMeta"
		};
		//#endregion
		//#region src/client/group-locales.ts
		/** `group-switch` namespace dictionaries: the composer group switcher and the sidebar panel. */
		const zh = {
			"trigger.aria": "切换配置组，当前 {group}",
			"trigger.title": "配置组",
			"trigger.titleModel": "配置组 {group} · {model}",
			"menu.title": "配置组",
			"menu.default": "自动（供应商默认组）",
			"menu.autoGroup": "自动（{group}）",
			"menu.empty": "还没有可切换的全局配置组。",
			"menu.active": "当前",
			"menu.effective": "有效窗口 {window}（主模型 {native} 经压缩模型收窄）",
			"menu.threshold": "触发线 {threshold}（{percent}%）",
			"menu.headroomAuto": "压缩预留 自动 {headroom}",
			"menu.headroomManual": "压缩预留 手动 {headroom}",
			"menu.headroomOfficial": "压缩预留 官方 {headroom}",
			"menu.overThreshold": "需先压缩才能切换",
			"menu.unavailable": "该组当前不可用",
			"menu.noWindow": "该组的模型窗口尚未就绪",
			"error.action": "切换失败：{message}",
			"error.rejected": "设置被拒绝，请重试",
			"error.blocked": "该组窗口已超出当前上下文，请先压缩",
			"error.unavailable": "该组当前不可用：{reason}"
		};
		const en = {
			"trigger.aria": "Switch configuration group, current {group}",
			"trigger.title": "Group",
			"trigger.titleModel": "Group {group} · {model}",
			"menu.title": "Configuration group",
			"menu.default": "Auto (provider group)",
			"menu.autoGroup": "Auto ({group})",
			"menu.empty": "No switchable global group yet.",
			"menu.active": "Current",
			"menu.effective": "effective window {window} (narrowed from main {native} by the compaction model)",
			"menu.threshold": "trigger {threshold} ({percent}%)",
			"menu.headroomAuto": "headroom auto {headroom}",
			"menu.headroomManual": "headroom manual {headroom}",
			"menu.headroomOfficial": "headroom official {headroom}",
			"menu.overThreshold": "Compact before switching",
			"menu.unavailable": "This group is unavailable right now",
			"menu.noWindow": "This group cannot price its window yet",
			"error.action": "Switch failed: {message}",
			"error.rejected": "The settings write was refused; try again",
			"error.blocked": "The group window is below the current context; compact first",
			"error.unavailable": "This group is unavailable right now: {reason}"
		};
		//#endregion
		//#region src/client/GroupSwitcher.tsx
		/**
		* Composer group switcher: the current configuration group of this Session, and
		* a one-click switch to any global group.
		*
		* Registered at `conversation.input.right`, the row immediately left of the
		* model seat. The control stays visible even when no global group has been
		* configured: the trigger then names the provider default and the menu offers
		* only that row, so the composer layout does not depend on whether a group
		* exists.
		*
		* A switch is session-local: the write lands on this Session's state only, so
		* another Session keeps its own group and every new Session still starts on the
		* provider default.
		*
		* The list is the shared `Menu` primitive the composer's own seats use, so it
		* opens upward with the same card, closes on an outside press, Escape, or a
		* popup hand-off, and returns the keyboard to the trigger. Hand-rolling the
		* popup is what left the previous version open when the page was clicked.
		*/
		/** Join present class names (this workspace installs no `clsx`). */
		function classNames(...parts) {
			return parts.filter((part) => typeof part === "string" && part.length > 0).join(" ");
		}
		/**
		* Combine a host refresh with the view already on screen.
		*
		* A failed or superseded request returns undefined: the old answer must stay
		* instead of falling back to the unpriced local view. For the same session and
		* route, a defined answer that temporarily lacks `effective` keeps the last
		* priced plan while the bounded retry runs; a different route never inherits it.
		* @param previous - the host view already accepted for this route.
		* @param next - the freshly returned host view, when one arrived.
		* @param sameRoute - whether `previous` belongs to the same session/provider/model.
		* @returns the view to store, or undefined when nothing should change.
		*/
		function mergeHostRefresh(previous, next, sameRoute) {
			if (next === void 0) return previous;
			if (sameRoute && next.effective === void 0 && previous?.effective !== void 0) return {
				...next,
				effective: previous.effective
			};
			return next;
		}
		/**
		* Render the switcher.
		*
		* The view is fetched once on mount and re-fetched whenever the menu opens: the
		* blocking decision depends on the Session's live context size, and a number
		* cached at mount would be stale by the time the user clicks.
		*/
		function GroupSwitcher({ sessionId, useProjection, load, loadLocal, switchTo, releaseStale, formatWindow, subscribe, t }) {
			const [hostView, setHostView] = (0, react.useState)(void 0);
			const [localView, setLocalView] = (0, react.useState)(void 0);
			const [settingsRevision, setSettingsRevision] = (0, react.useState)(0);
			const projected = useProjection("modelSelection");
			const current = projected?.next ?? void 0;
			const pendingProvider = (current?.provider ?? "").trim();
			const nextModel = (current?.model ?? "").trim();
			const lastUsed = projected?.lastUsed ?? void 0;
			const lastProvider = (lastUsed?.provider ?? "").trim();
			const lastModel = (lastUsed?.model ?? "").trim();
			const provider = pendingProvider !== "" ? pendingProvider : lastProvider;
			const effectiveModel = nextModel !== "" ? nextModel : lastModel;
			const freshPick = pendingProvider !== "" && nextModel !== "" && (lastProvider !== pendingProvider || lastModel !== nextModel);
			const [open, setOpen] = (0, react.useState)(false);
			const [busy, setBusy] = (0, react.useState)(false);
			const [error, setError] = (0, react.useState)(null);
			const aliveRef = (0, react.useRef)(true);
			const refreshGenerationRef = (0, react.useRef)(0);
			const refreshTimerRef = (0, react.useRef)(void 0);
			const refreshAbortRef = (0, react.useRef)(void 0);
			const hostRouteKeyRef = (0, react.useRef)("");
			const cancelRefresh = (0, react.useCallback)(() => {
				refreshGenerationRef.current += 1;
				if (refreshTimerRef.current !== void 0) {
					clearTimeout(refreshTimerRef.current);
					refreshTimerRef.current = void 0;
				}
				refreshAbortRef.current?.abort();
				refreshAbortRef.current = void 0;
			}, []);
			const refreshHost = (0, react.useCallback)((requestProvider) => {
				cancelRefresh();
				const generation = refreshGenerationRef.current;
				const controller = new AbortController();
				refreshAbortRef.current = controller;
				const routeKey = `${sessionId}\u0000${requestProvider}\u0000${effectiveModel}`;
				let attempt = 0;
				const fetchOnce = () => {
					load(sessionId, requestProvider, controller.signal, effectiveModel === "" ? void 0 : effectiveModel).then((next) => {
						if (!aliveRef.current || generation !== refreshGenerationRef.current) return;
						if (next !== void 0) {
							const sameRoute = hostRouteKeyRef.current === routeKey;
							hostRouteKeyRef.current = routeKey;
							setHostView((previous) => mergeHostRefresh(previous, next, sameRoute));
						}
						if (next !== void 0 && next.effective === void 0 && attempt < 2) {
							const delay = attempt === 0 ? 400 : 1200;
							attempt += 1;
							refreshTimerRef.current = setTimeout(() => {
								if (aliveRef.current && generation === refreshGenerationRef.current) fetchOnce();
							}, delay);
						}
					}, () => void 0);
				};
				fetchOnce();
			}, [
				cancelRefresh,
				load,
				sessionId,
				effectiveModel
			]);
			(0, react.useEffect)(() => {
				if (subscribe === void 0) return;
				return subscribe(() => {
					setSettingsRevision((revision) => revision + 1);
				});
			}, [subscribe]);
			(0, react.useEffect)(() => {
				aliveRef.current = true;
				return () => {
					aliveRef.current = false;
					cancelRefresh();
				};
			}, [cancelRefresh]);
			(0, react.useEffect)(() => {
				setLocalView(loadLocal(sessionId, provider));
				refreshHost(provider);
				return cancelRefresh;
			}, [
				cancelRefresh,
				refreshHost,
				loadLocal,
				sessionId,
				provider,
				lastProvider,
				lastModel,
				nextModel,
				settingsRevision
			]);
			const view = mergeSwitchViews(hostView, localView);
			(0, react.useEffect)(() => {
				if (hostView === void 0 || localView === void 0) return;
				if (hostView.groups.length === localView.groups.length) return;
				console.warn("[dsh-model-switch] group menu and client settings disagree", {
					host: hostView.groups.length,
					local: localView.groups.length
				});
			}, [hostView, localView]);
			(0, react.useEffect)(() => {
				if (releaseStale === void 0) return;
				if (!freshPick || isTwinRoute(provider)) return;
				if (lastProvider !== "" && lastProvider === provider) return;
				releaseStale(sessionId, provider);
			}, [
				releaseStale,
				sessionId,
				freshPick,
				provider,
				lastProvider
			]);
			(0, react.useEffect)(() => {
				if (!open) return;
				const close = () => {
					setOpen(false);
				};
				const onVisibility = () => {
					if (document.visibilityState === "hidden") close();
				};
				window.addEventListener("blur", close);
				document.addEventListener("visibilitychange", onVisibility);
				return () => {
					window.removeEventListener("blur", close);
					document.removeEventListener("visibilitychange", onVisibility);
				};
			}, [open]);
			const closeMenu = (0, react.useCallback)(() => {
				setOpen(false);
			}, []);
			if (view === void 0 || view.groups.length === 0) return null;
			const active = view.groups.find((group) => group.active);
			const labelOf = (group) => {
				if (group === void 0) return t("menu.default");
				if (group.id === "") return (view.autoGroupLabel ?? "") !== "" ? t("menu.autoGroup", { group: view.autoGroupLabel ?? "" }) : t("menu.default");
				return group.label === "" ? group.id : group.label;
			};
			const activeLabel = labelOf(active);
			const describe = (reason) => {
				const message = reason instanceof Error ? reason.message : String(reason);
				if (message === "switch-blocked") return t("error.blocked");
				if (message === "switch-unavailable") return t("error.unavailable", { reason: t("menu.unavailable") });
				return t("error.rejected");
			};
			const choose = (groupId) => {
				setBusy(true);
				setError(null);
				const ordinary = [pendingProvider !== "" && nextModel !== "" ? {
					provider: pendingProvider,
					model: nextModel,
					effort: (current?.reasoningEffort ?? "").trim()
				} : void 0, lastProvider !== "" && lastModel !== "" ? {
					provider: lastProvider,
					model: lastModel,
					effort: (lastUsed?.reasoningEffort ?? "").trim()
				} : void 0].find((candidate) => candidate !== void 0 && !isTwinRoute(candidate.provider));
				const home = ordinary === void 0 ? void 0 : ordinary.effort === "" ? {
					provider: ordinary.provider,
					model: ordinary.model
				} : {
					provider: ordinary.provider,
					model: ordinary.model,
					reasoningEffort: ordinary.effort
				};
				switchTo(sessionId, view.provider, groupId, home).then(() => {
					if (!aliveRef.current) return;
					setBusy(false);
					refreshHost(provider);
				}, (reason) => {
					if (!aliveRef.current) return;
					setBusy(false);
					setError(describe(reason));
				});
			};
			const toggle = () => {
				if (open) {
					setOpen(false);
					return;
				}
				setOpen(true);
				refreshHost(provider);
			};
			/** Why one row cannot be chosen right now, when it cannot. */
			const blockReason = (group) => group.blocked === "over-threshold" ? t("menu.overThreshold") : group.blocked === "unavailable" ? group.detail ?? t("menu.unavailable") : group.blocked === "no-window" ? group.detail ?? t("menu.noWindow") : void 0;
			/** One menu row: the group name, then the facts that explain or block it. */
			const rowLabel = (group) => {
				const label = labelOf(group);
				const reason = blockReason(group);
				const effective = group.active ? view.effective : void 0;
				const headroomLabel = effective === void 0 ? void 0 : effective.headroomSource === "auto" ? t("menu.headroomAuto", { headroom: formatWindow(effective.headroomTokens) }) : effective.headroomSource === "manual" ? t("menu.headroomManual", { headroom: formatWindow(effective.headroomTokens) }) : t("menu.headroomOfficial", { headroom: formatWindow(effective.headroomTokens) });
				return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
					className: GroupSwitcher_module_css_default.row,
					title: reason,
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						className: GroupSwitcher_module_css_default.rowName,
						children: label
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
						className: GroupSwitcher_module_css_default.rowMeta,
						children: [
							effective !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("menu.effective", {
								window: formatWindow(effective.effectiveWindowTokens),
								native: formatWindow(effective.nativeWindowTokens)
							}) }) : group.windowTokens !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: formatWindow(group.windowTokens) }),
							effective !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("menu.threshold", {
								threshold: formatWindow(effective.thresholdTokens),
								percent: String(effective.thresholdPercent)
							}) }),
							headroomLabel !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: headroomLabel }),
							group.active && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("menu.active") }),
							reason !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: GroupSwitcher_module_css_default.rowReason,
								children: reason
							})
						]
					})]
				});
			};
			const activeWindowTokens = view.effective?.effectiveWindowTokens ?? active?.windowTokens;
			const items = [...view.groups].sort((left, right) => Number(right.id === "") - Number(left.id === "")).map((group) => {
				const reason = blockReason(group);
				return {
					id: group.id,
					label: rowLabel(group),
					disabled: reason !== void 0 || busy
				};
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				className: GroupSwitcher_module_css_default.root,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Menu, {
					open,
					items,
					selectedId: active?.id,
					onSelect: (groupId) => {
						closeMenu();
						if (groupId === active?.id) return;
						choose(groupId);
					},
					onClose: closeMenu,
					side: "top",
					align: "start",
					portal: true,
					anchor: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
						type: "button",
						className: GroupSwitcher_module_css_default.trigger,
						"aria-label": t("trigger.aria", { group: activeLabel }),
						title: t("trigger.title"),
						"aria-haspopup": "menu",
						"aria-expanded": open,
						"aria-busy": busy || void 0,
						disabled: busy,
						onClick: toggle,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: GroupSwitcher_module_css_default.triggerLabel,
								children: activeLabel
							}),
							activeWindowTokens !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: GroupSwitcher_module_css_default.triggerMeta,
								children: formatWindow(activeWindowTokens)
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: classNames(GroupSwitcher_module_css_default.chevron, open && GroupSwitcher_module_css_default.chevronOpen),
								"aria-hidden": true,
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronDownOutlineRegular, { size: 12 })
							})
						]
					})
				}), error !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					role: "status",
					title: error,
					className: GroupSwitcher_module_css_default.error,
					children: t("error.action", { message: error })
				})]
			});
		}
		//#endregion
		//#region src/client/model-directory-projection.ts
		/** Whether one value is a recorded selection. */
		function isSelection(value) {
			if (value === null || typeof value !== "object") return false;
			const candidate = value;
			return typeof candidate.provider === "string" && typeof candidate.model === "string";
		}
		/** The configured group one provider route belongs to, when this client knows it. */
		function groupOfRoute(groups, provider) {
			const id = groupIdOfTwinRoute(provider);
			if (id === void 0) return void 0;
			const group = groups.find((candidate) => candidate.groupId === id);
			return group === void 0 || group.main === void 0 ? void 0 : group;
		}
		/** What the settings form holds; never throws. */
		function readSafely(read) {
			try {
				return read();
			} catch {
				return;
			}
		}
		/** The configured groups this client knows; never throws. */
		function groupsOf(read) {
			try {
				return normalizeConfigGroups(readSafely(read));
			} catch {
				return [];
			}
		}
		/** A stable text for one stored value, so a change in the groups is noticed. */
		function signatureOf(raw) {
			try {
				return JSON.stringify(raw) ?? "";
			} catch {
				return "";
			}
		}
		/**
		* One state projector for one directory.
		*
		* Consumers compare snapshots by identity (React's `useSyncExternalStore` among
		* them), so one state object always yields the same projected object; a change
		* in the configured groups starts a new cache.
		*/
		function projectorOf(read) {
			let signature;
			let groups = [];
			let cache = /* @__PURE__ */ new WeakMap();
			return (state) => {
				const raw = readSafely(read);
				const next = signatureOf(raw);
				if (next !== signature) {
					signature = next;
					groups = groupsOf(() => raw);
					cache = /* @__PURE__ */ new WeakMap();
				}
				if (state === null || typeof state !== "object") return state;
				const cached = cache.get(state);
				if (cached !== void 0) return cached;
				const projected = projectState(state, groups);
				cache.set(state, projected);
				return projected;
			};
		}
		/** The provider one selection is shown under: the group's source, or its own. */
		function shownProvider(selection, groups) {
			return groupOfRoute(groups, selection.provider)?.main?.provider ?? selection.provider;
		}
		/** One directory state with the group routes hidden and the selections shown as their source. */
		function projectState(state, groups) {
			if (state === null || typeof state !== "object") return state;
			const record = state;
			if (!Array.isArray(record.groups)) return state;
			const visible = record.groups.filter((group) => {
				if (group === null || typeof group !== "object") return true;
				const id = group.id;
				return typeof id !== "string" || groupOfRoute(groups, id) === void 0;
			});
			const project = (selection) => isSelection(selection) ? {
				...selection,
				provider: shownProvider(selection, groups)
			} : selection;
			return {
				...record,
				groups: visible,
				current: project(record.current),
				pending: project(record.pending)
			};
		}
		/** The selection the directory's own state currently records, or undefined. */
		function currentOf(store) {
			const state = store.getSnapshot();
			return state !== null && typeof state === "object" ? state.current : void 0;
		}
		/**
		* The selection to hand the official directory.
		*
		* A session that runs on a group route and picks that group's source model
		* stays on the route: the source provider and model are rewritten to the
		* route. Any other pick, and any pick while the session is not on a route, is
		* passed through.
		*/
		function mapSelection(selection, current, groups) {
			if (!isSelection(current)) return selection;
			const group = groupOfRoute(groups, current.provider);
			const main = group?.main;
			if (group === void 0 || main === void 0) return selection;
			if (selection.provider !== main.provider || selection.model !== main.model) return selection;
			return {
				...selection,
				provider: twinRouteOf(group.groupId)
			};
		}
		/** One directory with its state projected and its picks mapped while groups exist. */
		function wrapDirectory(directory, read) {
			const store = directory.store;
			const project = projectorOf(read);
			/** Whether a configured global group gives this projection something to do. */
			const projecting = () => groupsOf(read).length > 0;
			const projectedStore = new Proxy(store, { get(target, property) {
				if (property === "getSnapshot") return () => {
					const state = target.getSnapshot();
					return projecting() ? project(state) : state;
				};
				const value = Reflect.get(target, property, target);
				return typeof value === "function" ? value.bind(target) : value;
			} });
			return new Proxy(directory, { get(target, property) {
				if (property === "store") return projectedStore;
				if (property === "load") return () => projecting() ? target.load().then(project) : target.load();
				if (property === "select") return (selection) => {
					const groups = groupsOf(read);
					if (groups.length === 0) return target.select(selection);
					return target.select(mapSelection(selection, currentOf(store), groups));
				};
				const value = Reflect.get(target, property, target);
				return typeof value === "function" ? value.bind(target) : value;
			} });
		}
		/** Whether one value is a directory this projection can wrap. */
		function isDirectory(value) {
			if (value === null || typeof value !== "object") return false;
			const store = value.store;
			return store !== null && typeof store === "object" && typeof store.getSnapshot === "function";
		}
		/**
		* Project every model directory the official `modelDirectories` service hands out.
		*
		* The service's `directoryFor` is decorated on the instance for the lifetime of
		* the effect and restored when it ends; the same directory always yields the
		* same wrapper, so consumers that memoize by identity keep working. A Host
		* without the service, or one whose directories are not shaped like the
		* official ones, is left alone.
		* @param ctx - the client context.
		* @param read - the stored global groups, as the settings form holds them.
		*/
		function installModelDirectoryProjection(ctx, read) {
			ctx.effect(() => {
				const resolver = ctx.get("modelDirectories", false);
				if (resolver === null || typeof resolver !== "object" || typeof resolver.directoryFor !== "function") return () => void 0;
				const original = resolver.directoryFor;
				const wrapped = /* @__PURE__ */ new WeakMap();
				resolver.directoryFor = function directoryFor(sessionId) {
					const directory = original.call(this, sessionId);
					if (!isDirectory(directory)) return directory;
					const cached = wrapped.get(directory);
					if (cached !== void 0) return cached;
					const next = wrapDirectory(directory, read);
					wrapped.set(directory, next);
					return next;
				};
				return () => {
					resolver.directoryFor = original;
				};
			}, "dsh-model-switch: model directory projection");
		}
		//#endregion
		//#region src/client/ModelSwitchPanel.tsx
		/** Icon shown in the sidebar panel row; the same glyph the Settings nav entry wears. */
		function ModelSwitchPanelIcon({ size }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": true,
				focusable: "false",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M3 5.5h7.2",
						stroke: "currentColor",
						strokeWidth: "1.4",
						strokeLinecap: "round"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M10.2 5.5 8.4 3.7M10.2 5.5 8.4 7.3",
						stroke: "currentColor",
						strokeWidth: "1.4",
						strokeLinecap: "round",
						strokeLinejoin: "round"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M13 10.5H5.8",
						stroke: "currentColor",
						strokeWidth: "1.4",
						strokeLinecap: "round"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M5.8 10.5 7.6 8.7M5.8 10.5 7.6 12.3",
						stroke: "currentColor",
						strokeWidth: "1.4",
						strokeLinecap: "round",
						strokeLinejoin: "round"
					})
				]
			});
		}
		/** The panel body. */
		function ModelSwitchPanel(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: ModelSwitchSettings_module_css_default.panel,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ModelSwitchSettings, { ...props })
			});
		}
		//#endregion
		//#region src/client/nav-icon.ts
		/** Official settings.section has no icon field. Swap the default gear for a model-switch glyph. */
		const LABELS = /* @__PURE__ */ new Set(["Model Switch", "模型切换"]);
		const MARK = "data-dsh-ms-icon";
		const GLYPH = [
			"<g data-dsh-ms-glyph=\"switch\">",
			"<path d=\"M3 5.5h7.2\" stroke=\"currentColor\" stroke-width=\"1.4\" stroke-linecap=\"round\"/>",
			"<path d=\"M10.2 5.5 8.4 3.7M10.2 5.5 8.4 7.3\" stroke=\"currentColor\" stroke-width=\"1.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
			"<path d=\"M13 10.5H5.8\" stroke=\"currentColor\" stroke-width=\"1.4\" stroke-linecap=\"round\"/>",
			"<path d=\"M5.8 10.5 7.6 8.7M5.8 10.5 7.6 12.3\" stroke=\"currentColor\" stroke-width=\"1.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
			"</g>"
		].join("");
		function patch() {
			for (const button of Array.from(document.querySelectorAll("nav button"))) {
				if (Array.from(button.querySelectorAll("span")).find((span) => LABELS.has(span.textContent?.trim() ?? "")) === void 0) continue;
				const svg = button.querySelector("svg");
				if (svg === null) continue;
				if (svg.getAttribute(MARK) === "switch" && svg.innerHTML.includes("data-dsh-ms-glyph=\"switch\"")) continue;
				svg.setAttribute(MARK, "switch");
				svg.setAttribute("viewBox", "0 0 16 16");
				svg.setAttribute("fill", "none");
				svg.innerHTML = GLYPH;
			}
		}
		function touchesSettingsNav(node) {
			if (!(node instanceof Element)) return false;
			if (node.closest("nav") !== null || node.querySelector("nav") !== null) return true;
			const buttons = node.matches("button") ? [node, ...Array.from(node.querySelectorAll("button"))] : Array.from(node.querySelectorAll("button"));
			for (const button of buttons) for (const span of Array.from(button.querySelectorAll("span"))) if (LABELS.has(span.textContent?.trim() ?? "")) return true;
			return false;
		}
		/** Keep the Model Switch nav glyph in place across Settings re-renders. */
		function installModelSwitchNavIcon() {
			if (typeof document === "undefined" || document.body === null) return () => {};
			let frame = 0;
			const observer = new MutationObserver((records) => {
				if (!records.some((record) => touchesSettingsNav(record.target) || Array.from(record.addedNodes).some(touchesSettingsNav))) return;
				if (frame !== 0) return;
				frame = requestAnimationFrame(() => {
					frame = 0;
					patch();
					observer.takeRecords();
				});
			});
			observer.observe(document.body, {
				childList: true,
				subtree: true
			});
			patch();
			observer.takeRecords();
			return () => {
				observer.disconnect();
				if (frame !== 0) cancelAnimationFrame(frame);
			};
		}
		//#endregion
		//#region src/client/index.tsx
		const name = "dsh-model-switch-client";
		const inject = [
			"slots",
			"locale",
			"sessions",
			"modelDirectories",
			"configForms",
			"remote",
			"remote.session",
			"connection"
		];
		/** Compact token label: `128k`, `1.5M`, or the raw count under a thousand. */
		function formatWindow(tokens) {
			if (!Number.isFinite(tokens) || tokens <= 0) return "";
			if (tokens >= 1e6) {
				const millions = tokens / 1e6;
				return `${Number.isInteger(millions) ? millions : millions.toFixed(1)}M`;
			}
			if (tokens >= 1e3) return `${Math.round(tokens / 1e3)}k`;
			return String(tokens);
		}
		function apply(ctx) {
			installComposerPicker(ctx);
			ctx.effect(installModelSwitchNavIcon, "dsh-model-switch: settings nav icon");
			const localeNamespace = "settings.model-switch";
			ctx.effect(() => ctx.locale.register(localeNamespace, {
				zh: zh$2,
				en: en$2
			}), "dsh-model-switch: localized Settings section");
			const t = ctx.locale.bind(localeNamespace);
			const remote = ctx.remote;
			let catalogRemote;
			ctx.inject(["remote.models"], (scope) => {
				catalogRemote = scope.remote;
				scope.effect(() => () => {
					catalogRemote = void 0;
				});
			});
			const owned = ctx.configForms.get(MODEL_SWITCH_CONFIG_ID);
			installModelDirectoryProjection(ctx, () => owned.getSnapshot().value?.configGroups);
			const subagent = deriveConfigForm(owned, deriveSubagentSettings, SUBAGENT_SETTINGS_FIELDS);
			const autoReview = deriveConfigForm(owned, deriveAutoReviewSettings, AUTO_REVIEW_SETTINGS_FIELDS);
			const compaction = deriveConfigForm(owned, deriveCompactionSettings, COMPACTION_SETTINGS_FIELDS);
			const sessionTitle = deriveConfigForm(owned, deriveTitleSettings, TITLE_SETTINGS_FIELDS);
			const memory = deriveConfigForm(owned, deriveMemorySettings, MEMORY_SETTINGS_FIELDS);
			const vision = deriveConfigForm(owned, deriveVisionSettings, VISION_SETTINGS_FIELDS);
			const timelineReport = deriveConfigForm(owned, deriveTimelineReportSettings, TIMELINE_REPORT_SETTINGS_FIELDS);
			const compactionThreshold = deriveConfigForm(owned, deriveCompactionThresholdSettings, COMPACTION_THRESHOLD_SETTINGS_FIELDS);
			const connectionRpc = (() => {
				try {
					const rpc = ctx.get("connection", false)?.rpc;
					return rpc !== void 0 && typeof rpc.call === "function" ? rpc : void 0;
				} catch {
					return;
				}
			})();
			const orderStore = providerOrderStore(ctx.configForms.get(PROVIDERS_CONFIG_ID));
			let directory;
			ctx.inject(["providerDirectory"], (scope) => {
				const current = scope.get("providerDirectory", false);
				if (current === void 0 || typeof current.subscribe !== "function") return;
				directory = current;
				orderStore.invalidate();
				scope.effect(() => current.subscribe(orderStore.invalidate));
				scope.effect(() => () => {
					if (directory === current) directory = void 0;
					orderStore.invalidate();
				});
			});
			const providerRoleOf = (key) => readProviderRole(directory, key) ?? "llm";
			const subscribeProviderOrder = orderStore.subscribe;
			/**
			* The one face both surfaces render from.
			*
			* The Settings section and the sidebar panel register this SAME function, so every
			* control exists once and is reachable from both entry points.
			*/
			const settingsFace = () => ({
				t,
				hooks: {
					subagentSettings: subagent,
					autoReviewSettings: autoReview,
					compactionSettings: compaction,
					titleSettings: sessionTitle,
					memorySettings: memory,
					visionSettings: vision,
					timelineReportSettings: timelineReport,
					compactionThresholdSettings: compactionThreshold,
					switchSettings: owned
				},
				capabilities: RUNTIME_CAPABILITIES,
				saveSubagent: (ops) => subagent.mutate(ops),
				saveCompactionThreshold: (ops) => compactionThreshold.mutate(ops),
				saveCapability: (route, ops) => {
					return (route === "compaction" ? compaction : route === "title" ? sessionTitle : route === "memory" ? memory : route === "vision" ? vision : route === "timelineReport" ? timelineReport : autoReview).mutate(ops);
				},
				saveMemory: (ops) => memory.mutate(ops),
				saveTimelineReport: (ops) => timelineReport.mutate(ops),
				saveReviewAllowlist: async ({ enabled, tools }) => {
					if (!await owned.mutate([{
						op: "set",
						path: ["autoReviewSkipReadOnly"],
						value: enabled
					}, {
						op: "set",
						path: ["autoReviewAllowlist"],
						value: [...tools]
					}])) throw new Error("settings-rejected");
				},
				...connectionRpc === void 0 ? {} : { readAuxiliaryDelegation: async () => {
					const response = await callPluginRpc(connectionRpc, "plugin-rpc/model-switch", "tools", {});
					if (!response.ok || response.value === void 0) return void 0;
					const status = response.value.status;
					const state = status?.auxiliaryModel?.state;
					const flag = status?.compaction?.wholeWindowPressure;
					return {
						...state === "official" || state === "plugin" ? { state } : {},
						...typeof flag === "boolean" ? { compactionWholeWindow: flag } : {}
					};
				} },
				...connectionRpc === void 0 ? {} : { readReviewStatus: async () => {
					const response = await callPluginRpc(connectionRpc, "plugin-rpc/model-switch", "tools", {});
					return response.ok ? decodeReviewStatus(response.value) : void 0;
				} },
				...connectionRpc === void 0 ? {} : { scanTools: async () => {
					const response = await callPluginRpc(connectionRpc, "plugin-rpc/model-switch", "tools", {});
					if (!response.ok || response.value === void 0) throw new Error(t("reviewAllowlistScanFailed"));
					const rows = decodeToolCatalog(response.value);
					if (rows === void 0) throw new Error(t("reviewAllowlistScanFailed"));
					const status = decodeReviewStatus(response.value);
					const rawView = response.value.catalogView;
					const catalogView = rawView === "full" || rawView === "program-only" || rawView === "unavailable" ? rawView : void 0;
					return {
						rows,
						...status === void 0 ? {} : { status },
						...catalogView === void 0 ? {} : { catalogView }
					};
				} },
				saveProviderGroup: async (provider, group) => {
					await saveProviderGroupFenced(owned, provider, group);
				},
				saveConfigGroup: async (groupId, group) => {
					await saveConfigGroupFenced(owned, groupId, group);
				},
				setDefaultConfigGroup: (groupId) => saveDefaultConfigGroupFenced(owned, groupId),
				setConfigGroupsEnabled: async (enabled) => {
					await saveConfigGroupsEnabledFenced(owned, enabled);
				},
				setContextWindowSync: async (enabled) => {
					await owned.mutate([{
						op: "set",
						path: ["contextWindowSync"],
						value: enabled
					}]);
				},
				providerRoleOf,
				loadCatalog: async () => {
					const response = await readCatalog(catalogRemote ?? remote).catch((cause) => {
						if (cause instanceof Error && cause.message === "catalog-unavailable") throw new Error(t("catalogFailed"), { cause });
						throw cause;
					});
					if (!response.ok || response.value === void 0) throw new Error(t("catalogFailed"));
					const enabled = await fetchAntigravityCatalogGroups(connectionRpc);
					const order = orderStore.getSnapshot();
					return {
						groups: sortCatalogGroupsWithRoutes(withAntigravityCatalog(response.value.groups, enabled), order, readCatalogRoutes(directory)),
						failures: response.value.failures
					};
				},
				subscribeProviderOrder
			});
			ctx.slots.inject("settings.section", () => ctx.slots.register({
				name: "settings.section",
				id: "model-switch",
				order: 9,
				label: () => t("nav"),
				locale: localeNamespace,
				inject: settingsFace
			}, ModelSwitchSettings));
			const groupNs = "group-switch";
			ctx.effect(() => ctx.locale.register(groupNs, {
				zh,
				en
			}), "dsh-model-switch: group switcher dictionaries");
			const switching = /* @__PURE__ */ new Set();
			const releasing = /* @__PURE__ */ new Set();
			/**
			* Which switch a session's clearing timer belongs to.
			*
			* A second switch started inside the first window used to be exposed by the
			* first window's timer: `releaseStale` then saw "not switching" and dropped the
			* group the user had just entered. The timer only clears its own generation.
			*/
			const switchGenerations = /* @__PURE__ */ new Map();
			/**
			* Releases requested while this client was switching a session (or already writing
			* one). They used to be dropped, which left the stale group in place until a restart
			* put it back; each is retried once after the switching window closes.
			*/
			const releaseRetries = /* @__PURE__ */ new Map();
			/**
			* Drop a Session's stored group after the user picked a model in the official
			* seat. The Host performs the same check itself; this keeps the client's own
			* settings in step so the next cold start does not put the Session back.
			*/
			const releaseStale = (sessionId, provider) => {
				if (provider === "" || isTwinRoute(provider)) return;
				const snapshot = owned.getSnapshot().value;
				const stored = normalizeSessionGroupState(snapshot?.sessionGroupState)[sessionId];
				if (stored !== void 0 && stored.groupId !== "") {
					if (!shouldReleaseGroupOnPick(stored, configGroupOf(normalizeConfigGroups(snapshot?.configGroups), stored.groupId), provider)) return;
				}
				if (switching.has(sessionId) || releasing.has(sessionId)) {
					releaseRetries.set(sessionId, provider);
					return;
				}
				releasing.add(sessionId);
				const done = () => {
					releasing.delete(sessionId);
					const retried = releaseRetries.get(sessionId);
					if (retried === void 0) return;
					releaseRetries.delete(sessionId);
					setTimeout(() => {
						releaseStale(sessionId, retried);
					}, 3200);
				};
				const local = () => {
					const stored = normalizeSessionGroupState(owned.getSnapshot().value?.sessionGroupState)[sessionId];
					if (stored === void 0 || stored.groupId === "") {
						done();
						return;
					}
					saveSessionGroupStateFenced(owned, sessionId, "", void 0, { drop: true }).catch(() => void 0).finally(done);
				};
				if (connectionRpc === void 0) {
					local();
					return;
				}
				callPluginRpc(connectionRpc, "plugin-rpc/model-switch", "release-group", {
					sessionId,
					provider
				}).then((response) => {
					if (response.ok) done();
					else local();
				}, () => local());
			};
			ctx.slots.inject("conversation.input.right", () => ctx.slots.register({
				name: "conversation.input.right",
				id: "model-switch-group",
				order: 100,
				locale: groupNs,
				inject: () => ({
					formatWindow,
					subscribe: (listener) => owned.subscribe(listener),
					load: async (sessionId, provider, signal, model) => {
						if (connectionRpc === void 0) return void 0;
						const response = await callPluginRpc(connectionRpc, "plugin-rpc/model-switch", "groups", {
							sessionId,
							provider,
							...model === void 0 || model === "" ? {} : { model }
						}, signal);
						return response.ok ? decodeGroupSwitchView(response.value) : void 0;
					},
					loadLocal: (sessionId, provider) => {
						const value = owned.getSnapshot().value;
						return configGroupSwitchView({
							configGroups: normalizeConfigGroups(value?.configGroups),
							sessionGroupState: normalizeSessionGroupState(value?.sessionGroupState),
							defaultConfigGroupId: value?.defaultConfigGroupId,
							configGroupsEnabled: value?.configGroupsEnabled
						}, {
							provider,
							sessionId
						});
					},
					switchTo: async (sessionId, _provider, groupId, home) => {
						const generation = (switchGenerations.get(sessionId) ?? 0) + 1;
						switchGenerations.set(sessionId, generation);
						switching.add(sessionId);
						const previous = normalizeSessionGroupState(owned.getSnapshot().value?.sessionGroupState)[sessionId];
						const restore = async () => {
							if (previous === void 0 || previous.groupId === "") {
								await saveSessionGroupStateFenced(owned, sessionId, "", void 0, { drop: true });
								return;
							}
							await saveSessionGroupStateFenced(owned, sessionId, previous.groupId, previous.home);
						};
						try {
							await saveSessionGroupStateFenced(owned, sessionId, groupId, home);
							if (connectionRpc === void 0) return;
							const response = await callPluginRpc(connectionRpc, "plugin-rpc/model-switch", "switch-group", {
								sessionId,
								groupId
							});
							if (!response.ok) throw new Error("switch-rejected");
							const result = response.value;
							if (result?.status === "blocked") throw new Error("switch-blocked");
							if (result?.status === "unavailable" || result?.status === "unknown-group") throw new Error("switch-unavailable");
						} catch (cause) {
							await restore().catch(() => void 0);
							throw cause;
						} finally {
							setTimeout(() => {
								if (switchGenerations.get(sessionId) === generation) switching.delete(sessionId);
							}, 3e3);
						}
					},
					releaseStale: (sessionId, provider) => {
						releaseStale(sessionId, provider);
					}
				})
			}, GroupSwitcher));
			const PANEL_ID = "model-switch-groups";
			ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({
				name: "sidebar.panellist",
				id: PANEL_ID,
				order: 12,
				label: () => t("nav")
			}, ModelSwitchPanelIcon));
			ctx.slots.inject("main", () => ctx.slots.register({
				name: "main",
				key: PANEL_ID,
				inject: settingsFace
			}, ModelSwitchPanel));
		}
		//#endregion
		exports.apply = apply;
		exports.inject = inject;
		exports.name = name;
		return module.exports;
	}
});
