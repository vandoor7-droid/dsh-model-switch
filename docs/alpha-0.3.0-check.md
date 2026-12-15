# `0.3.0-alpha.1` 家族检查（2026-12-15）

## 结论分级

| 项目 | 状态 |
|---|---|
| alpha 的 npm 元数据与家族 tag 陷阱 | **已验证**（2026-12-15） |
| lab 运行时（独立 home 装 alpha 家族 + 本插件 0.18.1） | **已验证，附三条差异**（2026-12-15） |
| 接缝 diff（alpha vs 桌面 rc.1 / lab rc.2 的 sha256） | **未验证** |
| `watch-model-seat.mjs` 对 alpha 根 | **未验证** |

也就是说：`0.3.0-alpha.1` 上的**运行时**已经验过（宿主起得来、插件行挂上、RPC 应答、一次真实回合走到虚拟上游、时间线预算写入官方行），但**接缝级别的静态 diff 与模型座位巡检还没做**，所以「兼容」这句话目前只覆盖跑通的部分，不覆盖逐接缝比对。

## 已取得的证据

`npm dist-tags`（2026-12-15 直读 registry，非镜像缓存）：

| 包 | `alpha` | `latest` |
|---|---|---|
| `@deepseek-ai/dsh` | `0.3.0-alpha.1` | `0.3.0-rc.2` |
| `@deepseek-ai/dsh-timeline` | `0.3.0-alpha.1` | **`0.2.3-alpha.1`** |

两条事实值得单独记：

1. **alpha 落后于 rc**（`0.3.0-alpha.1` 早于 `0.3.0-rc.2`）。所以「alpha 更新就检查」这条规则在当下不会触发任何动作；它的价值在于 alpha 一旦前进就立刻跟进，而不是指望它现在就是最新的。
2. **`dsh-timeline` 的 `latest` 停在 `0.2.3-alpha.1`** —— 比它自己的 `alpha`/rc 都旧的预发布版挂在 `latest` 上。任何「按 tag 装整个家族」的做法都会混版。做 alpha 检查时必须逐包显式钉版本。

## 运行时那一轮做了什么（2026-12-15）

**不改动 rc.2 lab 平面**：alpha 家族装在独立 home `D:/dsh-artifacts/alpha-lab`（`cli` 目录只钉 `@deepseek-ai/dsh@0.3.0-alpha.1`，666 个包），profile 只依赖本插件 0.18.1 的 tarball，与 rc3-lab 完全隔离——那个平面还要用来跑发布验收。

结果（`probe-alpha-runtime-0181.mjs`，virtual / 零真实额度）：

| 断言 | 结果 |
|---|---|
| 宿主启动并打印 token | ✅ |
| 插件行激活（宿主日志无 `incompatible` / `did not activate`） | ✅ |
| `plugin-rpc/model-switch` 应答（`tools` + `status`） | ✅ |
| `session/create` → `session/prompt` 被接受 | ✅ |
| 回合真的到达虚拟上游 | ✅ `probeRequests: 1` |
| 时间线报告预算写入官方行 | ✅ `timelineReport.installed / maxTokens 8192` |
| 客户端 bundle 在 alpha 上加载并注册槽位 | ✅ 侧栏「模型切换」入口打开的是整页（压缩阈值、上下文窗口联动、全局配置组、供应商配置组齐在，摘要显示 `报告上限 8192 tokens`，无 `{window}` 残留） |
| 设置弹层里的同一 section | ⚠️ 未取到：alpha 新 home 未登录，设置入口落在「开始使用 / 添加 API Key」的登录门后 |

### 三条必须记住的差异

1. **远程信封变了**：网关调用现在要 `payload: { args: { request: {...} } }`。rc.2 的 `{ request: {...} }` 被拒，报 `Remote payload must contain exactly one plain-object args field`；只给 `{ args: {} }` 则报 `args fields do not match the descriptor: missing "request"`。任何照 rc.2 写的探针/客户端在 alpha 上都会以「参数不合法」的假象失败——本轮就是这么被绊了一次。
2. **工具目录在 alpha 上是空的**：同一份插件（0.18.1）在 rc.2 上 `tools` 返回 **234** 条，在 alpha 上返回 **0** 条。插件是降级（空列表、不报错），影响面是「审查豁免」卡的候选列表在 alpha 上没有内容。**未修复、已记录**——先确认这是宿主侧不再在宿主作用域暴露目录，还是服务名变了。
3. **引擎要求**：alpha 宿主声明 `node: ^24.22.3 || >=26.13.1`，本机 node 24.15.0，npm 报 `EBADENGINE`，宿主仍能跑。真实部署前需要对齐 node 版本。

证据：`D:/dsh-artifacts/alpha-lab/evidence/probe-alpha-runtime-0181.json`、`probe-alpha-envelope.json`（信封形状四连测）、`probe-alpha-diag.json`（首次失败的原始响应）、`probe-alpha-ui.json` + `probe-alpha-ui-panel.png`（界面）。

> 界面那一轮 `pass=false` 只因为 `settingsHasThreshold` 取不到——登录门先拦住了设置弹层，其余断言（面板整页、卡片齐全、预算 8192、无占位符）全为真。这条差异属环境（新 home 未登录），不是插件问题，但下次要验设置弹层就得先给 alpha home 一个可用的登录态或 API Key。

## 下一次执行的固定步骤

**已完成（2026-12-15）**：第 4 步（运行时）与第 5 步（回填 `verifiedAlpha`，状态改 `runtime-verified-with-caveats`）。**仍然待做**：

1. 抓 `@deepseek-ai/dsh@0.3.0-alpha.1` 与本插件实际调用的 19 个包的同版本 tarball 到 `D:/tmp/`（git-ignored，不入库）。
2. 与已装 rc.1/rc.2 树做 **sha256 接缝 diff**，只报实际调用的接缝（`llm.stream/prepareCall/purpose`、`configEditor`、`loader` 行/patch、`session/event`、模型座位、compaction、timeline、auto-review、session-title、subagent）。
3. `node scripts/watch-model-seat.mjs --self-test`，再对 alpha 根跑一次（`--host <alpha root>`），记录绿或 NOT APPLICABLE。
4. 查清 alpha 上**工具目录为 0 条**的成因（宿主不再在宿主作用域暴露目录，还是服务名变了），决定是适配还是记录为已知差异。
5. 有一条固定的复现入口：`D:/dsh-artifacts/alpha-lab/probe-alpha-runtime-0181.mjs`（宿主 alpha + 插件 tarball + 虚拟上游）。改动前先跑一遍确认基线。

## 定时任务

`schedule-6c158c6c-3359-40f5-ac64-d4f7aaadffc3`（每日 DSH 插件兼容性巡检）此前处于 `paused`，最后投递 2026-12-13。本轮恢复，并把提示词改为「alpha 线同门槛验证」。
