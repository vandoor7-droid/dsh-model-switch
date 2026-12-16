# 白名单复核（2026-12-16）

用户逐项批准：
- 15 个只读/下载/发现工具：`get_semantic_citations`、`get_semantic_references`、`search_biorxiv`、`download_biorxiv`、`read_biorxiv_paper`、`search_medrxiv`、`download_medrxiv`、`read_medrxiv_paper`、`dshm_search`、`dshm_list`、`timeline_pull`、`timeline_read`、`video_index`、`video_danmaku`、`mcp__tencent-docs__load_tools`。
- 3 个显式放行：`auto_cite`、`sci_draw`、`dsh_feedback`。

结果：默认名单 **234 → 252 → 254**（用户随后追加放行 `timeline_tree`、`timeline_tasks`，见 v0.21.1），无重复。保持审查：`timeline_reply`、`schedule_edit`、`team_task_update`、`dshm_install`、`dshm_toggle`、`dshm_uninstall`、`dshm_upgrade`、`dshm_restart`、`write`、`edit`、`apply_patch`、`pwsh`、`cua` 等。

旧 todo-list：DSH 官方只有 `todo_write`，已在白名单；没有 `todo_read`/`todo_list` 等未放行的旧 todo 工具。时间线工具 `timeline_tree/tasks/pull/read/reply` 中 `tree`、`tasks`、`pull`、`read` 放行；`timeline_reply` 仍审查。`timeline_tree`/`timeline_tasks` 只写当前会话的时间线任务树，属用户显式放行的会话内自治写工具。

官方连接器：`dsh-feishu`、`dsh-tencent-meeting` 为 CLI+skill 连接器不注册独立模型工具；`dsh-tencent-docs` 仅按需加载的 `mcp__tencent-docs__load_tools` 进入名单，业务文档工具待实际加载后按同一只读标准筛选。
