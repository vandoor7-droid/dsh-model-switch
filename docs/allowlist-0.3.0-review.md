# 0.3.0 免审查白名单复核

> 状态：**已执行**（v0.15.2，2026-12-15：`list_host` / `cordis_inspect` / `document_render` 进默认名单，231 → 234）。
> 复核日期：2026-12-14。复核人：AI（lead）。

## 一、结论先行

### 1. 官方 auto-review 没有新增任何工具豁免，白名单仍需本插件维护

证据来自官方包源码 `@deepseek-ai/dsh-experimental-auto-review@0.3.0-rc.2` 的 `src/index.ts`：

- 整个包只有一个 `tools/pre-execute` 拦截器（第 745 行注册，`{ prepend: true }`）。
- 拦截器对**每一次**工具调用无条件执行 `classifyRisk()`（第 766 行），没有任何工具名判断。
- 全文件搜索 `skip` / `exempt` / `readOnly` / `READ_ONLY` / `allowlist` 命中数 = **0**。
- 全文件没有任何工具名字面量（`'read'` / `'grep'` / `'glob'` 等均不存在）。

三个跳过条件都不构成只读豁免：

| 条件 | 行号 | 说明 |
| --- | --- | --- |
| `agent === undefined` | 747 | 非会话调用，没有可审对象 |
| 顶层 `run_code` | 747 | PTC 外层容器；其内部发起的调用仍逐个送审 |
| 预设不是 `auto` | 750 | 换预设即整体不启用审查 |

### 2. 桌面与 lab 的官方实现同构

| 平面 | `@deepseek-ai/dsh` | auto-review 包 | 有豁免表 |
| --- | --- | --- | --- |
| 桌面 profile | 0.3.0-rc.1 | 0.3.0-rc.1 | 否 |
| rc3-lab | 0.3.0-rc.1 | 0.3.0-rc.2 | 否 |
| rc2-diff（旧平面） | 0.2.2-rc.5 | 0.2.2-rc.5 | 否 |

三者的 `pre-execute` 结构与跳过条件一致，0.2.2-rc.5 也没有豁免表。

### 3. 白名单现状

- 仓库 `src/tool-allowlist.ts` 的 `DEFAULT_READ_ONLY_TOOLS`：**231** 条，唯一、无重复。
- 桌面 `~/.dsh/profiles/desktop/cordis.patch.yml` 保存的 `autoReviewAllowlist`：**231** 条。
- 两者**零漂移**（无「桌面有仓库无」，也无「仓库有桌面无」）。
- 桌面 `autoReviewSkipReadOnly: true`（已启用）。
- 本次拟增至 **234** 条（见第三节）。

## 二、官方工具清单变化（0.2.2-rc.5 → 0.3.0-rc.1）

0.3.0 官方共注册 **54** 个工具（`dsh-tool-*` 包 + `todo_write` 常量名）。

### 新增 4 个

| 工具 | 提供包 | 性质 | 建议 |
| --- | --- | --- | --- |
| `list_host` | `dsh-tool-exec-host` | 只读发现主机名，`isConcurrencySafe: () => true` | **放行** |
| `cordis_inspect` | `dsh-tool-cordis` | 官方描述明写 "Read-only: cannot invoke business Service methods or modify the runtime" | **放行** |
| `document_render` | `dsh-tool-document` | `presentCall` 标 `kind: 'read'`、并发安全；会拉渲染子进程并落临时图片 | **放行**（2026-12-14 决定，见第六节） |
| `session_send_message` | `dsh-tool-session-control` | 向另一会话发消息，有跨会话副作用 | 不放行 |

### 删除 1 个

`working_directory` —— rc.5 的 `dsh-tool-working-directory` 整包在 0.3.0 已不存在。

### 改名 3 个

`office_render` / `office_convert` / `office_recalculate` → `document_render` / `document_convert` / `document_recalculate`。

### 不变 1 个

`todo_write` 仍由官方 `dsh-tool-todo` 提供。0.3.0 源码改用 `TODO_WRITE_TOOL_NAME` 常量而非字面量，名字未变。

## 三、拟定改动（未执行）

### A. `src/tool-allowlist.ts`：默认名单 231 → 234

在「DSH core」分组内新增三条工具：

```ts
// DSH core — runtime and host inspection (neither invokes a business method).
'list_host',
'cordis_inspect',
// DSH core — document page rendering. The source file is only read; the page
// images land in the session workspace, the same class as `vision_materialize`.
'document_render',
```

`document_render` 与既有 `vision_materialize` 同属「只读源文件、产物落在会话工作区」一类，故按同一口径放行。它渲染时的 Office 子进程与临时图片都在会话工作区内，不触碰用户的原文档。

### B. `CONDITIONAL_RELEASES` 已成死代码（保留）

`CONDITIONAL_RELEASES` 表当前只有一条：`working_directory` 的「无 `cd` 时按纯读放行」。
该工具在 0.3.0 已删除，此表在 0.3.0 宿主上永不命中。

**保留而非删除**：本插件 `dshRuntime` 下限是 `>=0.2.0-rc.2`，仍需服务 rc.5 宿主。
补一行注释说明该条目仅对 ≤0.2.2 宿主生效。

### C. 测试与文档

- `tests/tool-allowlist.spec.ts`：数量断言 231 → 234（`toHaveLength(231)` 与 `size).toBe(231)` 两处）。
- 新增断言：`list_host` / `cordis_inspect` 必须放行；`session_send_message` / `document_convert` / `document_recalculate` 必须不放行。
- `CHANGELOG.md`：记录本次复核结论（官方零豁免 + 新增两条 + `working_directory` 消失）。

## 四、明确不做的事

1. **不动桌面 profile。** 桌面已保存的 231 条与仓库默认一致；改默认值不会自动覆盖已保存值（保存值优先）。按 AGENTS 规则，桌面 profile 的配置由用户本人操作。交付时给出两条路径：在设置卡点「恢复推荐」，或手动把 2 条加入已保存名单。
2. **不清理第三方失效条目。** 名单里约 100 条（`ops_*`、`univer_*`、`redteam_*`、`mcp_connector_*`、`vision_*`、`media_read_*`、`bilibili_*` 等）对应的插件当前未安装。这些条目按名匹配，未注册即无效，不影响正确性；删掉反而会在用户重装那些插件时失去豁免。
3. **不改 `dshReleases`，不动版本号。** 本次是白名单维护，不构成新的兼容性声明。

## 五、验收标准（执行时）

1. `tsc --noEmit` exit 0
2. `vitest run` 全绿（含新增断言）
3. `pnpm run check` exit 0
4. 报告附三项证据：官方零豁免的代码位置、54 个官方工具与白名单的差集表、桌面名单一致性核对结果

## 六、决定记录

### `document_render` 放行（2026-12-14，用户决定）

原拟不放行，理由是会拉起 Office 渲染子进程并落临时图片。用户决定**放行**，采纳理由：

- 官方实现把该工具标为读类：`presentCall` 返回 `kind: 'read'`，且 `isConcurrencySafe: () => true`。
- 渲染只读源文档，产物是会话工作区里的页面图片，不改动用户原文件。
- 与名单中已有的 `vision_materialize` 同属一类（同样落产物到会话工作区、同样已放行），口径一致优于按工具逐个破例。

最终默认名单 **234** 条。

### 未放行的官方工具（口径不变）

| 工具 | 理由 |
| --- | --- |
| `session_send_message` | 向另一会话发消息，跨会话副作用 |
| `document_convert` | 写临时文件，且 `isConcurrencySafe: () => false` |
| `document_recalculate` | 同上 |
| `write` / `edit` / `apply_patch` / `bash` / `pwsh` / `str_replace_editor` | 变更类 |
| `todo_write` / `team_task_create` / `team_task_update` / `schedule_create` / `schedule_edit` / `create_goal` / `update_goal` / `ralph` / `job_kill` / `send_message` / `interrupt_agent` / `terminal_send` / `terminal_signal` / `terminal_close` | 改状态或开执行面 |
