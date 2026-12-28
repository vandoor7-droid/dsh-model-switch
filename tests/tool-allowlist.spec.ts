import { describe, expect, it } from 'vitest'
import {
  DEFAULT_READ_ONLY_TOOLS,
  SOURCE_CATALOG,
  isAllowedByList,
  hasConditionalRelease,
  isConditionallyReleased,
  isReleasedForCall,
  matchesAllowPattern,
  resolveToolSource,
  validateAllowEntry,
} from '../src/tool-allowlist.ts'
import { decodeReviewStatus, decodeToolCatalog } from '../src/client-contract.ts'

/**
 * Tools that must never be covered by the shipped defaults.
 *
 * The prime-memory write tools and todo/update_goal were released by explicit
 * user decision (2026-11-20) and are asserted as covered below instead.
 * schedule_edit was reviewed the same day and deliberately kept out: it can
 * modify or delete tasks other sessions created. bilibili_login (writes the
 * stored sign-in), bilibili_transcribe (its first run installs a venv, a
 * whisper model and the audio) and meme_add (writes the meme library) were
 * reviewed on 2026-11-22 and stay out for the same reason.
 */
const MUTATING = [
  'write', 'edit', 'pwsh', 'run_code', 'ops_bash', 'create_skill',
  'job_kill', 'terminal_send', 'terminal_close',
  'team_task_update', 'schedule_edit',
  'memory_delete_all', 'memory_prune',
  'mcp__wincu__windows_computer_use_click', 'mcp__wincu__windows_computer_use_type_text',
  'mcp__wincu__windows_computer_use_keypress', 'mcp__wincu__windows_computer_use_drag',
  'bcdp_navigate', 'bcdp_script', 'browser_window_open', 'generate_image',
  'bcdp_click', 'bcdp_js', 'bcdp_tab', 'browser_embedded_click', 'browser_embedded_navigate',
  'ops_batch', 'ops_edit_file', 'working_directory',
  // 2026-12-14: official 0.3.0 tools that stay reviewed by design.
  'session_send_message', 'document_convert', 'document_recalculate',
  'univer_new', 'univer_unit', 'univer_execute', 'univer_import', 'univer_export',
  'univer_print_pdf', 'univer_screenshot', 'univer_compile_svg', 'univer_worktree', 'univer_resources',
  'vision_screenshot',
  'bilibili_login', 'bilibili_transcribe', 'meme_add',
  // 2026-12-05: reads by name, but they tick a checkbox, open real probes and
  // write the state back, or rewrite AGENTS.md/CLAUDE.md and the skill directory.
  'bcdp_check', 'redteam_session_check', 'rules', 'skills',
  'qq_send__YiXuan', 'session_send__YiXuan',
]

/**
 * Delegation tools that must never be covered.
 *
 * A child session seeds its permission preset from
 * `permissionPresets.current(parent.session)` and only inherits `auto` /
 * `danger-full-access`. This plugin's bypass answers `'custom'` for an allowlisted
 * call in flight, so releasing a spawn tool would strip the child of the auto
 * preset entirely — an unreviewed subagent, which is exactly what the allowlist
 * must not create.
 */
const DELEGATION_SPAWNS = ['subagent', 'subagent_fork', 'spawn_teammate']

describe('DEFAULT_READ_ONLY_TOOLS', () => {
  it('ships the calibrated catalog', () => {
    expect(DEFAULT_READ_ONLY_TOOLS).toHaveLength(261)
    expect(new Set(DEFAULT_READ_ONLY_TOOLS).size).toBe(261)
    for (const added of ['file_search', 'archive_list', 'archive_history', 'list_connector_agents', 'list_connector_sessions', 'scholar_citations', 'scholar_fulltext']) {
      expect(DEFAULT_READ_ONLY_TOOLS).toContain(added)
    }
  })

  it('never covers a mutating tool', () => {
    for (const tool of MUTATING) {
      expect(isAllowedByList(tool, DEFAULT_READ_ONLY_TOOLS), tool).toBe(false)
    }
  })

  it('never covers a delegation spawn', () => {
    for (const tool of DELEGATION_SPAWNS) {
      expect(isAllowedByList(tool, DEFAULT_READ_ONLY_TOOLS), tool).toBe(false)
    }
  })

  it('covers the tools released by explicit user decision', () => {
    for (const tool of [
      'load_workspace_dependencies', 'wait_agent', 'ask_user_question', 'present',
      'sidebar_open', 'exit_plan_mode', 'send_message', 'team_task_create',
      'terminal_open', 'create_goal', 'schedule_create',
      // Released 2026-11-20: quota-spending vision calls, the mineru parse
      // task, session-scoped core writes, and the prime-memory write set.
      'vision_describe', 'vision_bootstrap', 'vision_ground', 'vision_detect',
      'vision_ocr', 'vision_long_screenshot_ocr', 'mcp__mineru-mcp__document_parse',
      'todo_write', 'update_goal', 'list_subagent_models',
      'memory_write', 'memory_resolve_conflict', 'memory_room_admin',
      'memory_room_review', 'memory_ruminate', 'memory_skill_archive',
      'memory_skill_pin', 'memory_slot_close', 'memory_slot_write',
      'memory_add', 'memory_update', 'memory_delete', 'memory_import',
      'memory_migrate_relation', 'memory_reproject', 'memory_ruminate_cancel',
      // Released 2026-11-22: the media-lens model reads and the video
      // storyboard search/decode tools.
      'media_read_image', 'media_read_audio', 'media_read_pdf', 'media_read_video',
      'video_locate', 'video_storyboard', 'video_subtitles', 'video_zoom',
    ]) {
      expect(isAllowedByList(tool, DEFAULT_READ_ONLY_TOOLS), tool).toBe(true)
    }
  })

  it('covers the read tools it claims', () => {
    for (const tool of [
      'read', 'grep', 'glob', 'ops_read_files', 'bcdp_snapshot', 'memory_read', 'web_fetch',
      // Added 2026-11-01 for the plugins installed after the first calibration.
      'bcdp_page_info', 'ops_grep', 'memory_search', 'browser_embedded_snapshot',
      'conversation_search',
      // Added 2026-11-20 for dsh-vision-router, dsh-univer-office, and mineru-mcp.
      'schedule_view', 'vision_colors', 'vision_crop', 'vision_trace',
      'vision_extract_foreground', 'vision_materialize', 'vision_pixel_diff',
      'vision_html_screenshot', 'vision_present', 'univer_status', 'univer_inspect',
      'univer_lint', 'univer_api', 'mcp__mineru-mcp__get_task_progress',
      'mcp__mineru-mcp__get_recent_logs', 'mcp__mineru-mcp__wait_for_task',
      // Added 2026-11-22 for the plugins installed after the 0.4.69
      // recalibration, plus the two new core terminal reads.
      'user_terminal_list', 'user_terminal_read', 'windows_mcp_doctor',
      'meme_query', 'hotlist_scan', 'bilibili_video_info', 'bilibili_series',
      'bilibili_subtitles', 'video_help', 'video_probe',
      'video_storyboard_settings', 'studio_status', 'studio_open',
      // Added 2026-12-14 for the 0.3.0 core additions (0.15.2 recalibration).
      'list_host', 'cordis_inspect', 'document_render',
    ]) {
      expect(isAllowedByList(tool, DEFAULT_READ_ONLY_TOOLS), tool).toBe(true)
    }
  })

  it('resolves every entry to a catalogued source with a repository', () => {
    for (const entry of DEFAULT_READ_ONLY_TOOLS) {
      const source = resolveToolSource(entry)
      expect(source.kind, entry).not.toBe('unknown')
      expect(source.repo, entry).toBeTruthy()
    }
    // The mineru MCP lives on Gitee; every other source is on GitHub.
    for (const source of SOURCE_CATALOG) expect(source.repo).toMatch(/^https:\/\/(github|gitee)\.com\//)
  })
})

describe('allowlist patterns', () => {
  it('keeps the bot-suffixed extension tools covered after a rename', () => {
    expect(isAllowedByList('sessions_list__YiXuan', DEFAULT_READ_ONLY_TOOLS)).toBe(true)
    expect(isAllowedByList('sessions_list__AnyFutureBot', DEFAULT_READ_ONLY_TOOLS)).toBe(true)
    expect(isAllowedByList('bing_search__YiXuan', DEFAULT_READ_ONLY_TOOLS)).toBe(true)
    // The send tools share the suffix convention but not the base name.
    expect(isAllowedByList('session_send__YiXuan', DEFAULT_READ_ONLY_TOOLS)).toBe(false)
  })

  it('matches a wildcard only after its literal prefix', () => {
    expect(matchesAllowPattern('sessions_list__bot', 'sessions_list__*')).toBe(true)
    expect(matchesAllowPattern('sessions_list', 'sessions_list__*')).toBe(false)
    expect(matchesAllowPattern('xsessions_list__bot', 'sessions_list__*')).toBe(false)
    expect(matchesAllowPattern('read', 'read')).toBe(true)
    expect(matchesAllowPattern('read', 'rea')).toBe(false)
  })

  it('refuses entries that could allow everything', () => {
    expect(validateAllowEntry('')).toBe('empty')
    expect(validateAllowEntry('   ')).toBe('empty')
    expect(validateAllowEntry('*')).toBe('bare-wildcard')
    expect(validateAllowEntry('**')).toBe('bare-wildcard')
    expect(validateAllowEntry('*read')).toBe('leading-wildcard')
    expect(validateAllowEntry('read*')).toBe('ok')
    expect(validateAllowEntry('read')).toBe('ok')
    // A refused entry can never match, even if it reached the list directly.
    expect(matchesAllowPattern('write', '*')).toBe(false)
    expect(matchesAllowPattern('read', '*read')).toBe(false)
  })
})

describe('resolveToolSource', () => {
  it('maps an MCP bridge to its server and package repository', () => {
    const source = resolveToolSource('mcp__wincu__windows_computer_use_click')
    expect(source.kind).toBe('mcp')
    expect(source.owner).toBe('wincu')
    expect(source.repo).toBe('https://github.com/Yu-tao-Li/dsh-computer-use-win')
  })

  it('names an unknown MCP server without inventing a repository', () => {
    const source = resolveToolSource('mcp__future__do_thing')
    expect(source.kind).toBe('mcp')
    expect(source.owner).toBe('future')
    expect(source.repo).toBeUndefined()
  })

  it('treats the extension suffix as a configurable owner name', () => {
    const source = resolveToolSource('sessions_list__YiXuan')
    expect(source.kind).toBe('extension')
    expect(source.owner).toBe('YiXuan')
    expect(source.repo).toBe('https://github.com/zaofan-make/dsh-qqbot')
  })

  it('maps the plugin prefixes to their packages', () => {
    expect(resolveToolSource('bcdp_snapshot').repo).toBe('https://github.com/drscrewdriver/dsh-browser-cdp')
    expect(resolveToolSource('browser_window_status').repo).toBe('https://github.com/drscrewdriver/dsh-browser-cdp')
    expect(resolveToolSource('ops_bash').repo).toBe('https://github.com/T-Auto/dsh-ops')
    expect(resolveToolSource('memory_read').repo).toBe('https://github.com/AskTheWay/dsh-auto-memory')
    expect(resolveToolSource('vision_describe').repo).toBe('https://github.com/ysr666/dsh-vision-router')
    expect(resolveToolSource('univer_status').repo).toBe('https://github.com/dream-num/dsh-univer-office')
    expect(resolveToolSource('mcp__mineru-mcp__get_task_progress').repo).toBe('https://gitee.com/vandoor2/mineru-mcp')
    expect(resolveToolSource('mcp__mineru-mcp__get_task_progress').owner).toBe('mineru-mcp')
    // Added 2026-11-22: bilibili-summary lives in a monorepo; the studio and
    // meme plugins are this deployment's own repositories.
    expect(resolveToolSource('bilibili_video_info').repo).toBe('https://github.com/Adamaik/dsh-zcode-plugins')
    expect(resolveToolSource('media_read_image').repo).toBe('https://github.com/drscrewdriver/dsh-media-lens')
    expect(resolveToolSource('video_help').repo).toBe('https://github.com/SAOS-3624/dsh-video-storyboard')
    expect(resolveToolSource('studio_open').repo).toBe('https://github.com/vandoor7-droid/dsh-video-studio')
    expect(resolveToolSource('meme_query').repo).toBe('https://github.com/vandoor7-droid/dsh-meme-radar')
    expect(resolveToolSource('hotlist_scan').repo).toBe('https://github.com/vandoor7-droid/dsh-meme-radar')
    expect(resolveToolSource('windows_mcp_doctor').repo).toBe('https://github.com/helloHub1212/dsh-windows-mcp')
  })

  it('splits the memory_ prefix between the two memory plugins', () => {
    expect(resolveToolSource('memory_search').repo).toBe('https://github.com/drscrewdriver/dsh-prime-memory')
    expect(resolveToolSource('memory_ruminate_status').repo).toBe('https://github.com/drscrewdriver/dsh-prime-memory')
    expect(resolveToolSource('memory_write').repo).toBe('https://github.com/AskTheWay/dsh-auto-memory')
    expect(resolveToolSource('browser_embedded_snapshot').repo).toBe('https://github.com/imroc/dsh-embedded-browser')
    expect(resolveToolSource('conversation_search').kind).toBe('core')
    expect(resolveToolSource('user_terminal_list').kind).toBe('core')
    expect(resolveToolSource('user_terminal_read').kind).toBe('core')
  })

  it('falls back to the Host catalog, then to unknown', () => {
    const core = resolveToolSource('read')
    expect(core.kind).toBe('core')
    expect(core.repo).toBe('https://github.com/deepseek-ai/deepseek-harness')
    expect(resolveToolSource('some_future_tool').kind).toBe('unknown')
  })
})

describe('decodeToolCatalog', () => {
  it('decodes the RPC payload and marks shipped defaults', () => {
    const rows = decodeToolCatalog({
      tools: [
        { name: 'read', description: 'Read a file', source: { kind: 'core', label: 'DSH 核心', repo: 'https://github.com/deepseek-ai/deepseek-harness' } },
        { name: 'write', description: 'Write a file', source: { kind: 'core', label: 'DSH 核心' } },
      ],
      recommended: [...DEFAULT_READ_ONLY_TOOLS],
    })
    expect(rows).toHaveLength(2)
    expect(rows?.[0]).toMatchObject({ name: 'read', recommended: true, sourceLabel: 'DSH 核心' })
    expect(rows?.[1]).toMatchObject({ name: 'write', recommended: false })
    expect(rows?.[1]?.repo).toBeUndefined()
  })

  it('rejects a payload that is not a catalog', () => {
    expect(decodeToolCatalog(undefined)).toBeUndefined()
    expect(decodeToolCatalog({ nope: true })).toBeUndefined()
    expect(decodeToolCatalog([])).toBeUndefined()
  })
})

describe('decodeReviewStatus', () => {
  it('reads the live counters from the tools payload', () => {
    expect(decodeReviewStatus({ status: { held: true, allowedCalls: 2, skippedReadOnly: 7 } })).toEqual({
      held: true, allowedCalls: 2, skippedReadOnly: 7,
    })
  })

  it('reports nothing when the Host does not publish counters', () => {
    expect(decodeReviewStatus({ tools: [] })).toBeUndefined()
    expect(decodeReviewStatus(undefined)).toBeUndefined()
    // A malformed counter degrades to zero instead of a NaN in the UI.
    expect(decodeReviewStatus({ status: { held: false, allowedCalls: -1, skippedReadOnly: 'x' } })).toEqual({
      held: false, allowedCalls: 0, skippedReadOnly: 0,
    })
  })
})
/**
 * The argument-dependent release table.
 *
 * `working_directory` is a read without `cd` and a state change with it, so the
 * release must follow the arguments — and must not widen when they are missing.
 */
/**
 * The 2026-12-05 explicit release: the read-only inventory of the three plugins
 * installed after the last calibration, with the four near-misses kept out.
 */
/**
 * The 2026-12-07 release: the read-only inventory of dsh-ai4scholar and
 * dsh-free-search. Paid retrieval is included by explicit decision; the two
 * tools that mutate or generate output stay out.
 */
describe('2026-12-07 released inventory', () => {
  const RELEASED = [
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
    'auto_cite', 'sci_draw',
    'get_semantic_citations', 'get_semantic_references', 'search_biorxiv', 'search_medrxiv',
    'read_biorxiv_paper', 'read_medrxiv_paper', 'download_biorxiv', 'download_medrxiv',
    'advanced_search', 'multi_search', 'platform_search', 'domain_search', 'video_search',
    'cache_search', 'free_search_test', 'research', 'weather',
  ]
  it('covers every released tool, including auto_cite and sci_draw approved on 2026-12-16', () => {
    expect(RELEASED).toHaveLength(56)
    for (const tool of RELEASED) expect(isAllowedByList(tool, DEFAULT_READ_ONLY_TOOLS), tool).toBe(true)
  })

  it('resolves their sources to the two newer plugins', () => {
    expect(resolveToolSource('search_papers').repo).toBe('https://github.com/literaf/dsh-ai4scholar')
    expect(resolveToolSource('ai4s_zotero_read').repo).toBe('https://github.com/literaf/dsh-ai4scholar')
    expect(resolveToolSource('research').repo).toBe('https://github.com/DDDMUC/dsh-free-search')
  expect(resolveToolSource('weather').repo).toBe('https://github.com/DDDMUC/dsh-free-search')
  expect(resolveToolSource('file_search').repo).toBe('https://github.com/DDDMUC/dsh-free-search')
  expect(resolveToolSource('scholar_citations').repo).toBe('https://github.com/DDDMUC/dsh-free-search')
  expect(resolveToolSource('scholar_fulltext').repo).toBe('https://github.com/DDDMUC/dsh-free-search')
  expect(resolveToolSource('archive_list').repo).toBe('https://github.com/MichengAI/dsh-archive-manager')
  expect(resolveToolSource('archive_history').repo).toBe('https://github.com/MichengAI/dsh-archive-manager')
  expect(resolveToolSource('list_connector_agents').repo).toBe('https://github.com/anywhere-labs/dsh-agent-bridge')
  expect(resolveToolSource('list_connector_sessions').repo).toBe('https://github.com/anywhere-labs/dsh-agent-bridge')
  })
})

describe('2026-12-05 released inventory', () => {
  const RELEASED = [
    'mcp_connector_catalog', 'mcp_connector_status', 'mcp_connector_tools_list',
    'mcp_connector_tool_search', 'mcp_connector_tool_detail', 'mcp_connector_health_check',
    'mcp_connector_export_config', 'mcp_connector_get_editable_config',
    'mcp_connector_migration_preview', 'mcp_connector_discover', 'mcp_connector_refresh_catalog',
    'bcdp_jev_status',
    'purge_status', 'redteam_access_list', 'redteam_asset_get', 'redteam_asset_graph',
    'redteam_asset_query', 'redteam_asset_stats', 'redteam_asset_timeline',
    'redteam_attack_file_list', 'redteam_credential_list', 'redteam_domain_index',
    'redteam_evidence_list', 'redteam_poc_get', 'redteam_poc_list', 'redteam_poc_search',
    'redteam_report_targets', 'redteam_roles', 'redteam_score_list', 'redteam_session_info',
    'redteam_sessions', 'redteam_shot_list', 'redteam_tunnel_list', 'redteam_unknown_list',
    'redteam_unverified_count', 'redteam_vuln_query', 'redteam_web_list', 'redteam_webshell_list',
  ]
  const WITHHELD = ['bcdp_check', 'redteam_session_check', 'rules', 'skills']

  it('covers every released tool', () => {
    expect(RELEASED).toHaveLength(38)
    for (const tool of RELEASED) expect(isAllowedByList(tool, DEFAULT_READ_ONLY_TOOLS), tool).toBe(true)
  })

  it('still withholds the four near-misses', () => {
    for (const tool of WITHHELD) expect(isAllowedByList(tool, DEFAULT_READ_ONLY_TOOLS), tool).toBe(false)
  })
})

describe('CONDITIONAL_RELEASES', () => {
  it('releases working_directory only when it is a pure read', () => {
    expect(isReleasedForCall('working_directory', {}, [])).toBe(true)
    expect(isReleasedForCall('working_directory', { cd: '' }, [])).toBe(true)
    expect(isReleasedForCall('working_directory', undefined, [])).toBe(false)
  })

  it('keeps a working_directory call that changes the directory reviewed', () => {
    expect(isReleasedForCall('working_directory', { cd: 'D:/work' }, [])).toBe(false)
    expect(isReleasedForCall('working_directory', { cd: '  ' }, [])).toBe(false)
  })

  it('fails closed on an unreadable argument shape', () => {
    expect(isReleasedForCall('working_directory', null, [])).toBe(false)
    expect(isReleasedForCall('working_directory', ['D:/work'], [])).toBe(false)
    expect(isReleasedForCall('working_directory', 'D:/work', [])).toBe(false)
  })

  it('leaves every other tool to the configured list', () => {
    expect(isConditionallyReleased('read', {})).toBe(false)
    expect(hasConditionalRelease('working_directory')).toBe(true)
    expect(hasConditionalRelease('read')).toBe(false)
    expect(isReleasedForCall('read', {}, [])).toBe(false)
    expect(isReleasedForCall('read', {}, ['read'])).toBe(true)
    expect(isReleasedForCall('working_directory', { cd: 'D:/work' }, ['working_directory'])).toBe(true)
  })

  it('marks the conditional tool in the catalog payload', () => {
    const rows = decodeToolCatalog({
      tools: [
        { name: 'working_directory', description: 'cwd', source: { kind: 'core', label: 'DSH 核心' } },
        { name: 'read', description: 'read', source: { kind: 'core', label: 'DSH 核心' } },
      ],
      recommended: [...DEFAULT_READ_ONLY_TOOLS],
    })
    expect(rows?.[0]).toMatchObject({ name: 'working_directory', conditional: true, recommended: false })
    expect(rows?.[1]).toMatchObject({ name: 'read', conditional: false, recommended: true })
  })
})


describe('2026-12-16 released inventory', () => {
  const RELEASED = [
    'get_semantic_citations', 'get_semantic_references', 'search_biorxiv', 'download_biorxiv',
    'read_biorxiv_paper', 'search_medrxiv', 'download_medrxiv', 'read_medrxiv_paper',
    'dshm_search', 'dshm_list', 'timeline_pull', 'timeline_read', 'video_index', 'video_danmaku',
    'mcp__tencent-docs__load_tools', 'auto_cite', 'sci_draw', 'dsh_feedback',
    'timeline_tree', 'timeline_tasks',
  ]
  const WITHHELD = [
    'timeline_reply', 'schedule_edit', 'team_task_update',
    'dshm_install', 'dshm_toggle', 'dshm_uninstall', 'dshm_upgrade', 'dshm_restart',
  ]
  it('releases all twenty approved tools', () => {
    expect(RELEASED).toHaveLength(20)
    for (const tool of RELEASED) expect(isAllowedByList(tool, DEFAULT_READ_ONLY_TOOLS), tool).toBe(true)
  })
  it('keeps the mutating timeline/plugin-management tools reviewed', () => {
    for (const tool of WITHHELD) expect(isAllowedByList(tool, DEFAULT_READ_ONLY_TOOLS), tool).toBe(false)
  })
  it('attributes the new defaults to their real providers', () => {
    expect(resolveToolSource('auto_cite').repo).toBe('https://github.com/literaf/dsh-ai4scholar')
    expect(resolveToolSource('dshm_search').repo).toBe('https://github.com/iasiv5/dsh-m')
    expect(resolveToolSource('dsh_feedback').repo).toBe('https://github.com/WNLUO/dsh-mobile-plugin')
    expect(resolveToolSource('timeline_pull').repo).toBe('https://github.com/deepseek-ai/deepseek-harness')
    expect(resolveToolSource('timeline_tree').repo).toBe('https://github.com/deepseek-ai/deepseek-harness')
    expect(resolveToolSource('timeline_tasks').repo).toBe('https://github.com/deepseek-ai/deepseek-harness')
    expect(resolveToolSource('mcp__tencent-docs__load_tools').repo).toBe('https://github.com/deepseek-ai/deepseek-harness')
  })
})
