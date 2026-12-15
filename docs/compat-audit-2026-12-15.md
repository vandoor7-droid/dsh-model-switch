# 插件兼容性巡检（2026-12-15）

## 结论摘要

| 等级 | 事项 | 处置 |
|---|---|---|
| **高** | Magpie 每分钟重写桌面 `cordis.patch.yml`（累计 11511 次），累计 1534 次 `499 agent canceled` | 不改桌面；插件侧加韧性（见下节），用户侧二选一 |
| 中 | `dsh-prime-memory@0.32.2` 接缝 diff 仍为 pending | 下轮补 |
| 中 | `dsh-vision-router@3.6.1` 只有静态证据（未在 3.6.1 上重跑） | 下轮补；本轮只确认了使用面（60 会话 136 次调用） |
| 低 | `dsh-od-quota@0.1.5` 的 1s 配置轮询与设置页重渲染叠加 | 观察项，未复测 |
| 低 | `purge-community` / `better-sidebar` / `plan-strict` / `rewind` / `dsh-m` 与设置页、插件页、会话面板的 DOM 竞争 | 观察项，未复测 |

**必须说清的边界**：本轮**没有**重跑 31 个插件的完整接缝矩阵。下面「已实测」一栏只列本轮真正取证的项，其余沿用既有台账并标注为未复测。把未复测写成通过，正是这份报告要避免的错误。

## 一、已实测

### 1.1 Magpie 网关对桌面 profile 的持续改写（高风险）

证据来自 `<用户目录>\AppData\Local\magpie\logs\app.log`：

| 指标 | 值 |
|---|---|
| `wrote dsh's route again in …\profiles\desktop\cordis.patch.yml` | **11511** 次（自 12-02 起，最近一次 12:56 仍在写） |
| `499 … the agent canceled the request` | **1534** 次，其中上游 `qwenwork` 1431、`sensenova-token-plan` 65、`trae-cn` 48 |
| 499 的耗时分布 | 几乎全部 `after 3m59.9xx` = 固定 4 分钟上游超时 |
| 其它 | 429 × 10、502 × 9（含 `proxyconnect 127.0.0.1:7897 ECONNREFUSED`）、402 × 2 |

**为什么是高危**：每分钟一次的 profile 写入会触发宿主热重载。热重载会重挂行、取消在途请求，并可能把本插件写入的 `providerGroups`、`autoReviewAllowlist`、`timelineReport*` 覆盖回 Magpie 认识的值。本插件与桌面 profile 的关系是「只读」，因此这不是本插件能单方面修的。

**插件侧韧性（计划内、尚未实现）**：
- `runReconcile` 与 shadow/twin 注册对 `model-switch/settings-update` 与 `loader` 重挂做去抖：同一签名在冷却窗口内不重挂，并计数记日志（现在只有签名闸门，没有时间维度）。
- `vision-router-compat` / `prime-memory-compat` / `timeline-report-config` 的 `configEditor.edit` 增加「外部改写后自愈重放」：检测到自己写入的值被外部改回时重放一次（带冷却），避免每次热重载都要等下一次 settings-update。

**用户侧（需你决定）**：关闭 Magpie 的 profile 写入，或把 `cordis.patch.yml` 固定成快照、不接受自动路由改写。两条都属于你的桌面环境，我不动。

### 1.2 与 `dsh-vision-router@3.6.1` 的关系

本轮只取了两项事实：
1. **使用面**：抽样 60 个会话共 136 次 `vision_*` 调用（详见 `docs/vision-router-decision.md`）——活跃依赖。
2. **注入面**：桌面 `profiles/desktop/node_modules` 中**没有任何插件**注册 `conversation.input.model.options`（该菜单槽位的拥有者为空）。这条同时否掉了「模型选择器里那一行来自第三方插件」的猜想。

`configEditor.edit` 写 `providers` 链首在 3.6.1 上是否仍成立，本轮**未复测**。

### 1.3 本插件自身的行为回归

本轮三次发版（0.16.0 / 0.16.1 / 0.17.0 / 0.17.1）每次都跑全量 `pnpm run check`，最终 95 文件 / 1173 测试 + pack 闸门全绿；0.17.1 的 picker 家族合并修复带有 2 项新回归。

## 二、未复测（沿用既有台账）

桌面实装 31 个插件 + 官方 bundles 的完整接缝矩阵**本轮未重跑**。既有台账见 `docs/compat-watch-state.json`；已知待办：

| 插件 | 待办 |
|---|---|
| `dsh-prime-memory@0.32.2` | `projectDistillChain` / `settings-get` / `effectiveCfg` 接缝 diff（状态 pending 未变） |
| `dsh-vision-router@3.6.1` | `providers` schema 与 `configEditor` 写入在 3.6.1 上的运行时验证 |
| `dsh-od-quota@0.1.5` | 1s 配置轮询 + 每次写设置，是否仍与设置页重渲染叠加 |
| `dsh-purge-community@1.7.33`、`dsh-better-sidebar@0.34.0`、`dsh-plan-strict@0.1.9`、`dsh-rewind-plugin@0.28.0`、`dsh-m@0.12.30` | 与设置页 / 插件页 / 会话面板的 DOM 与事件竞争 |

## 三、方法（下一轮照此执行）

1. 每个插件：npm dist-tags 对照实装版本，只看差异。
2. 差异插件的 tarball 解到 `D:/tmp/`，按**本插件实际调用的接缝** grep（`llm.stream`/`prepareCall`/`purpose`、`configEditor`、`loader` 行与 patch、`session/event`、模型座位、compaction、timeline、auto-review、session-title、subagent）。
3. 与本插件 7 个行 + `preset-sync` + `tool-allowlist` 的重叠逐条比对。
4. 需要运行时结论的，装进 lab 平面（全程 virtual、零真实额度）。
5. 结果回填本文件与 `docs/compat-watch-state.json`。

## 四、本轮不做的事

不卸载/升级/降级任何桌面插件；不改桌面 `package.json`、`node_modules`、`cordis.patch.yml`；不因 Magpie 干扰改用户工具配置。
