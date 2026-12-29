# v0.24.10 会话标题策略修复：无头 lab 验收证据

- 日期：2026-12-29（Asia/Shanghai）
- 性质：**virtual / 零真实额度消耗**。全部运行时只打本地虚拟端点（`127.0.0.1:<port>`）并使用假凭据 `sk-probe`；`DSH_HOME=D:\dsh-lab`，固定 Web 端口 `3082`，每轮唯一临时 profile 并在结束后确认清理（profiles 保持 `lab` / `lab2` / `labh` / `web`）。
- 结论：修复后 `0.4.0-rc.1`、`0.4.0-alpha.1`、`0.3.0-rc.5` 三个宿主的标题矩阵全部 `pass=true`；官方实验标题包开启时按官方组合走 all-prompts，关闭时走 first-prompt，手工固定与交错旧响应不写回的行为与官方基线一致。

## 根因与修复

- 根因：v0.24.9 的 `cordis.patch.yml` 两处静态覆盖压过官方实验包——`- id: session-title-llm` 的 `disabled: !!js "!ctx.get('auxiliaryModel')"` 在有 `auxiliaryModel` 服务的宿主上把 first-prompt 行重新启用；`- id: optional-session-title-all-prompts` 的 `disabled: true` 把实验包插入的 all-prompts 行禁用。
- 修复：移除两处静态补丁，标题节奏由官方组合决定；`hasOfficialAuxiliaryRow(ctx)` 识别已声明且启用的 `@deepseek-ai/dsh-auxiliary-model` 行（服务尚未 live 也算官方所有）；`src/session-title.ts` 在官方行已声明或服务存在时撤回/释放并迁移旧 pin，服务晚到时恢复被接管行并让出槽位；旧宿主（无 `auxiliaryModel`）继续由 `model-switch-session-title` 运行时接管。
- 竞态与取消：`installTakeover` 持有 `live` 标志；`reclaim` 在每个 `await`（定时器与 `Entry.update`）后复查 `live`、`rowStillActive` 与 `officialNamingActive`；取消或官方接管时若本次调用禁用了行则恢复该行，释放槽位且不再 `claim`。官方 `Entry.update` 会先同步合并 `options` 再 `await fiber.dispose()` / `_patchContext`（`cordis-plugin-loader/src/config/entry.ts:138-153`），reject 可能留下内存 `disabled=true`；恢复依据是“调用前该行启用 + 调用后同一行实际 disabled”，用户原本禁用的行直接跳过。

## 标题策略矩阵（virtual / 零真实额度消耗）

证据目录 `title-matrix/`：`summary.json` + 每组 `*.report.json` 与 `*.probe.jsonl`（探针记录器日志）。`请求` 为探针端实际收到的标题 LLM 请求数；`写回` 为 `session/title` 中 `source.kind=provider` 的接受事件数；`拒绝旧响应` 为挂起的旧标题响应未覆盖新标题（`staleReleased=true`）；`手工固定` 为用户改名后再发消息的新增标题请求数。

| 宿主 | 场景 | 提供者 | 标题模型 | 请求 | 写回 | 拒绝旧响应 / 手工固定 | 结果 |
|---|---|---|---|---:|---:|---|---|
| 0.4.0-rc.1 | 无插件基线，bundle on，shared | session-title-all-prompts-llm | probe-aux | 5 | 4 | true / 新增 0 | pass |
| 0.4.0-rc.1 | v0.24.9 旧插件，bundle on，shared | session-title-first-prompt-llm | probe-aux | 1 | 1 | n/a / 新增 0 | pass（复现） |
| 0.4.0-rc.1 | 修复版，bundle on，shared | session-title-all-prompts-llm | probe-aux | 5 | 4 | true / 新增 0 | pass |
| 0.4.0-rc.1 | 修复版，bundle on，explicit `titleProvider=probe,titleModel=probe-title` | session-title-all-prompts-llm | probe-title | 5 | 4 | true / 新增 0 | pass |
| 0.4.0-rc.1 | 修复版，bundle on，plugin-first 顺序 | session-title-all-prompts-llm | probe-aux | 5 | 4 | true / 新增 0 | pass |
| 0.4.0-rc.1 | 修复版，bundle off，shared | session-title-first-prompt-llm | probe-aux | 1 | 1 | n/a / 新增 0 | pass |
| 0.4.0-alpha.1 | 无插件基线，bundle on，shared | session-title-all-prompts-llm | probe-aux | 5 | 4 | true / 新增 0 | pass |
| 0.4.0-alpha.1 | 修复版，bundle on，shared | session-title-all-prompts-llm | probe-aux | 5 | 4 | true / 新增 0 | pass |
| 0.4.0-alpha.1 | 修复版，bundle on，explicit | session-title-all-prompts-llm | probe-title | 5 | 4 | true / 新增 0 | pass |
| 0.4.0-alpha.1 | 修复版，bundle off，shared | session-title-first-prompt-llm | probe-aux | 1 | 1 | n/a / 新增 0 | pass |
| 0.3.0-rc.5 | 无插件基线，bundle on，shared | session-title-all-prompts-llm | probe-main | 5 | 4 | true / 新增 0 | pass |
| 0.3.0-rc.5 | 修复版，bundle on，shared（插件接管） | session-title-all-prompts-llm | probe-title | 5 | 4 | true / 新增 0 | pass |
| 0.3.0-rc.5 | 修复版，bundle off，shared（插件接管） | session-title-first-prompt-llm | probe-title | 1 | 1 | n/a / 新增 0 | pass |

修复版与官方基线在 rc.1 / alpha.1 的 bundle-on 场景中请求序列一致：

- `turn1` initial（消息 seq `[8]`）→ `Initial Parser Title`；
- `turn2` update（`[8,24]`，同主题）→ 保持 `Initial Parser Title`；
- `turn3` update（`[8,24,34]`，改主题）→ `New Topic Title`；
- `hold-old` update（`[8,24,34,44]`，旧响应被挂起）→ `Stale Old Title` 未写回；
- `supersede` update（`[8,24,34,44,53]`）→ `Tokyo Trip Title` 写回；
- 用户手工改名 `Manual Locked Title` 后再发消息：`newRequestCount=0`、`newEventCount=0`。

因此探针请求为 5 次、接受写回为 4 次；旧插件 v0.24.9 只发出首条请求（1 次请求 / 1 次写回），后续消息不再触发标题更新。

## 启动 warning 对照（alpha.1 / rc.5）

证据目录 `startup-warnings/`（原始日志仅保留启动 warning 摘要）：

| 宿主 | 无插件基线 | 修复版 | 是否涉及标题行 |
|---|---|---|---|
| 0.4.0-alpha.1 | 1 entry：`hmr pending (waiting for service: timer)` | 同左，完全一致 | 否 |
| 0.3.0-rc.5 | 4 entries：`workspace StorageError: unit workspace stored version 3 is not accepted by version 2` + `session-controller` / `workspace-controller` / `deepseek-chat-import` pending（workspaceRegistry） | 同左，完全一致 | 否 |

## 无头 UI 与行为门禁（virtual / 零真实额度消耗）

- `ui-gate.json`：43 项断言全部通过，6 张截图（`ui-groups-card.png`、`ui-plan-card.png`、`ui-plan-card-narrow-720.png`、`ui-plan-card-narrow-420.png`、`ui-plan-card-manual-group.png`、`ui-plan-card-manual-main-model.png`），请求日志 `ui-probe.jsonl`；`webPort=3082`、监听状态 401；覆盖设置卡渲染、计划审阅卡、组选择一致性与手动指定主模型。
- 行为门禁：`behavior-0.4.0-rc.1-native-default.json` + `probe-0.4.0-rc.1-native-default.jsonl`（`skippedReadOnly` 增量 3，隔离只读审查请求 0，策略拒绝行 blocked、无 secret 泄漏，目录 full/36）；`behavior-0.4.0-rc.1-ptc-default.json` + `probe-0.4.0-rc.1-ptc-default.jsonl`（`skippedReadOnly` 增量 5，程序化目录 program-only/26，嵌套只读审查请求 0）；两者 `webPort=3082`、`listeningStatus=401`、`filterStatus=official`、`officialHeld=false`、`groupsPassed=true` 且 502 fail-closed 对照通过。
- 无头 UI 与环境使用独立临时 Edge profile（`--headless=new` / CDP，`windowsHide`），不触碰桌面 profile；每次结束后清理本轮 profile / 进程 / 临时浏览器目录。

## 产物索引

- `title-matrix/summary.json`：13 个场景的紧凑指标（提供者、自动路径、标题模型、请求/写回、交错/手工固定、loader 标题行）。
- `title-matrix/*.report.json` + `*.probe.jsonl`：各场景脱敏报告（`dsh-model-switch/title-matrix-evidence/v1`，仅保留标题相关字段与快照）与本地虚拟端点日志；`ui-gate.json` / `behavior-*.json` 中的临时目录与本机路径以 `<tmp>` / `<dsh-lab>` 占位。
- `startup-warnings/*.txt`：alpha.1 / rc.5 无插件与修复版启动 warning 对照。
- `ui-gate.json`、`ui-probe.jsonl`、`ui-*.png`：无头 UI 门禁报告、请求日志与截图。
- `behavior-0.4.0-rc.1-{native,ptc}-default.json`、`probe-0.4.0-rc.1-{native,ptc}-default.jsonl`：无头行为门禁报告与探针日志。
