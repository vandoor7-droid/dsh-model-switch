# `0.3.0-alpha.1` 家族检查（2026-12-15）

## 结论分级

| 项目 | 状态 |
|---|---|
| alpha 的 npm 元数据与家族 tag 陷阱 | **已验证** |
| 接缝 diff（alpha vs 桌面 rc.1 / lab rc.2） | **未验证** |
| `watch-model-seat.mjs` 对 alpha 根 | **未验证** |
| lab 运行时（装 alpha 家族跑全量 harness） | **未验证** |

也就是说：本轮只完成了「把 alpha 变成受检线」这件事的政策与元数据部分，**没有**对 `0.3.0-alpha.1` 声称任何运行时兼容性。

## 已取得的证据

`npm dist-tags`（2026-12-15 直读 registry，非镜像缓存）：

| 包 | `alpha` | `latest` |
|---|---|---|
| `@deepseek-ai/dsh` | `0.3.0-alpha.1` | `0.3.0-rc.2` |
| `@deepseek-ai/dsh-timeline` | `0.3.0-alpha.1` | **`0.2.3-alpha.1`** |

两条事实值得单独记：

1. **alpha 落后于 rc**（`0.3.0-alpha.1` 早于 `0.3.0-rc.2`）。所以「alpha 更新就检查」这条规则在当下不会触发任何动作；它的价值在于 alpha 一旦前进就立刻跟进，而不是指望它现在就是最新的。
2. **`dsh-timeline` 的 `latest` 停在 `0.2.3-alpha.1`** —— 比它自己的 `alpha`/rc 都旧的预发布版挂在 `latest` 上。任何「按 tag 装整个家族」的做法都会混版。做 alpha 检查时必须逐包显式钉版本。

## 为什么运行时那半没做

alpha 家族要装进 lab 平面（`DSH_HOME=D:/dsh-artifacts/rc3-lab`）才能验证接缝，而这需要：先抓 19 个实际调用包的 alpha tarball、逐包钉版本、重装 profile 依赖树、再跑全量 harness。这与「每日巡检 + 一次完整 alpha 检查」是两次独立的较重工作，本轮上下文预算不够同时做对；强行做一半会得到「装上了但没验」的假结论，比不做更糟。

## 下一次执行的固定步骤

1. 抓 `@deepseek-ai/dsh@0.3.0-alpha.1` 与本插件实际调用的 19 个包的同版本 tarball 到 `D:/tmp/`（git-ignored，不入库）。
2. 与已装 rc.1/rc.2 树做 **sha256 接缝 diff**，只报实际调用的接缝（`llm.stream/prepareCall/purpose`、`configEditor`、`loader` 行/patch、`session/event`、模型座位、compaction、timeline、auto-review、session-title、subagent）。
3. `node scripts/watch-model-seat.mjs --self-test`，再对 alpha 根跑一次（`--host <alpha root>`），记录绿或 NOT APPLICABLE。
4. lab 装 alpha 家族 + 本插件待发版工件，跑全量 harness（virtual / 零真实额度）：断言行全部挂载、四类路由、timeline 报告（含 `model-switch-timeline-report-config` 行）、设置页渲染。
5. 结果回填 `docs/compat-watch-state.json` 的 `alphaLine.verifiedAlpha`，并把状态从 `static-only` 改成 `verified` 或 `rejected`（附原因）。

## 定时任务

`schedule-6c158c6c-3359-40f5-ac64-d4f7aaadffc3`（每日 DSH 插件兼容性巡检）此前处于 `paused`，最后投递 2026-12-13。本轮恢复，并把提示词改为「alpha 线同门槛验证」。
