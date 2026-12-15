# 压缩摘要「不比被替换区间更小」失败取证（2026-12-13）

本文记录真实会话里出现的 `summary is not smaller than the shadowed content` 压缩失败：成因、与 DSH 版本的关系、插件在这条链路上的位置，以及 0.10.0 起在插件接缝上做的兜底。

## 结论

- 判定与报错在官方引擎里，两版一字未改：`@deepseek-ai/dsh-compaction-basic/src/region.ts` 的 `framedSummaryTokenCount >= shadowedRouteTokenCount`。
- 不是 0.3.0 才有的错误：同一会话在 0.2.x 上就失败过（2026-12-12 20:01，早于 22:12 的 0.3.0 安装）；更早的会话（2026-10-15）也有。
- 0.3.0 改了流程，放大了触发概率（见下）。
- 插件不是判定方，但它是这条链路的挂载方和摘要路由改写方，因此有兜底责任。

## 证据

真机会话 `session-b679da3c-a654-46ee-a03d-e2d242f839ce`（`~/.dsh/sessions/--D-~9879~76EE-dsh-model-switch--/`，51,602 条事件，24 次 `compaction/start`）：

| seq | 本地时间 | 结果 |
|---|---|---|
| 43403 | 12-12 20:01:48 | `summary is not smaller than the shadowed content (3486 estimated framed tokens >= 3256)` |
| 51370 | 12-13 15:53:27 | `(1999 estimated framed tokens >= 1966)` |
| 51484 | 12-13 16:09:50 | `(2024 estimated framed tokens >= 1966)` |
| 51495 | 12-13 16:11:43 | `Request was aborted`（用户中止） |

版本切换时点：`@deepseek-ai/dsh` 0.3.0-rc.1 的安装时间是 2026-12-12 22:12:27。seq 44302（20:55）的摘要还是旧版八段结构（`## Primary Request and Intent`），seq 45253（22:58）起变成新版的 `# Handoff Summary` / `<compacted-summary>`。seq 43403 的失败发生在切换之前。

其它会话（2026-10-15，0.2.x）：`a60429aa…`（`5480>=5480`、`6503>=5025`）、`a81dd643…`（`4940>=4940`、`5772>=5772`、`5800>=5772`）、`f951208c…`（`2034>=2033`、`3634>=3609`）。

## 今天的直接机理

1. `compactPressure`（`index.ts:346-401`）按会话路由定价；总量 ≥ 阈值 → 先跑无模型 tool-result 剪枝 → 再选区间。
2. 第一次压缩成功（seq 51356-51364），但压缩后总量仍 ≥ 阈值 → 进入第二次尝试（`compactionRetries` 默认 1）。
3. 第二次选到的可压缩区间只有 1966 token：尾部有一个不可切分的超大节点把保留尾部撑满，区间之外只剩 checkpoint 附近的一小段。
4. 摘要请求按官方默认 `maxTokens = headroomTokens = 65536` 发出，模型写出约 2000 token 的交接摘要 → 框架化后 ≥ 1966 → 官方判定抛错。
5. 压力路径下官方记日志继续回合（UI 显示红字）；模型切换路径下 0.3.0 把它变成硬错误 `MODEL_SWITCH_COMPACTION_FAILED`。

## 0.3.0 相对 0.2.2-rc.5 的流程变化

- 摘要前先跑无模型 tool-result 剪枝再选区间（`index.ts:374-379`），剪枝以 `compaction/prune` 事件落盘。
- 模型切换在 pre-step 用新路由的 header 定价；压缩失败从「记日志继续」改为 `LlmError(MODEL_SWITCH_COMPACTION_FAILED)`。
- 摘要提示词从「固定八段 + terse bullets + 简洁英文工程散文」换成松散的 `Be concise, structured…`（`summarizer.ts`）。
- 摘要路由解析改为「最近回答过的路由优先」，其次才是最新 header 与 agent options。
- 引擎新增 `sessionProjections` 注入，并在 `[Service.init]` 里注册投影。

## 插件在这条链路上的位置

- 插件补丁禁用官方 `compaction-basic` 行并插入 `model-switch-compaction`（`cordis.patch.yml`），引擎实例由插件挂载；`src/preset-sync.ts` 另在启动时桥接预设内嵌的那份。
- 桌面 profile 的 `providerGroups` 里 `magpie` 组配了 `compactModel: group/free-1m`，`boundCompactionRoute` 因此把该会话的摘要请求改写到 `magpie/group/free-1m`（会话主路由是 `group/minimax-m4`）。摘要长度由插件选定的模型决定。
- 窗口收窄未生效：主路由窗口 500,000 < 压缩模型窗口 960,000 → `kept`（与 `request/context` 记录的 500,000 一致）。
- `maxTokens`、阈值、保留尾部与 shrink 判定全部是官方逻辑，插件没有改。

## 0.10.0 的兜底

`src/compaction.ts`：

- `sessionBoundEngine` 在子类原型上包住 `compactRegion`：压力、模型切换、上下文溢出三条自动触发都经过它；手动 `/compact` 的 `compactNow` 直接调用区间助手，保持官方行为。
- 捕获 `summary is not smaller than the shadowed content (F estimated framed tokens >= S)`，且 `S >= 512`、信号未中止时，用 `cap = max(256, floor(S * 0.5))` 重试一次；cap 通过 `AsyncLocalStorage` 传到 `compactionLlm` 代理，由代理把摘要请求的 `options.maxTokens` 压到 cap。（0.16.0 已修正该公式与失败语义，见文末。）
- 其它错误、已中止的信号、第二次失败都原样抛出，官方处理不变。
- 每次重试写一条 `ctx.logger.warn`（sessionId、framed、shadowed、cap）。

## 边界与上游接缝缺口

- 只重试一次，且只在「否则整轮压缩失败」的分支生效；正常路径零改动。
- 摘要变短可能丢细节，但这是「压缩失败、回合中止或切换被拒」的替代结果。
- 切换路径的 `compactPressure` 是官方私有方法，插件只能在公共覆写点 `compactRegion` 介入；`switchedHeader` 的定价逻辑插件无法触及。
- 手动 `/compact`（`compactNow`）不经过 `compactRegion`，本版不覆盖。
- 若官方未来改写 `compactRegion` 的签名或把它改成私有字段，包裹会因原型上取不到方法而自动失效（保持官方行为）。

## 验证

- 单测 `tests/compaction-shrink-retry.spec.ts`（0.10.0 为 15 项；0.16.0 后 18 项，另加 `tests/compaction-manual-route.spec.ts` 7 项）：重试一次且 cap 生效、路由改写与 cap 同时生效、首次成功不改动、其它错误不重试、中止不重试、区间过小不重试、二次失败抛出、无会话 id、冻结请求走拷贝、无 `compactRegion` 的宿主保持官方类。
- `compactRegion` 不存在时 `wrapCompactRegion` 直接返回，0.2.x 行为不变。

## 2026-12-15 复现：两次「压缩失败」的责任划分

取证会话 `session-10f08570-bf32-4d17-8325-82be7a7f6615`（同一工作区，桌面宿主 0.3.0-rc.1，事发时插件 0.13.2）。

### 图 1：`summarization truncated at the token cap (incomplete checkpoint)`

| 顺序 | 本地时间 | 事件 |
|---|---|---|
| 1 | 00:55 | `compaction/start` → 成功，60 条 / 62,165 tokens（`dc66af72`） |
| 2 | 00:56 | 再次 start → 成功，但只压 **1 条** / 2,266 tokens（`f4eca82b`；尾部只剩一个不可切分大节点） |
| 3 | 00:56 | 官方拒绝：`summary is not smaller than the shadowed content (2245 estimated framed tokens >= 2231)`（`79faf655`） |
| 4 | 00:56（+8ms） | **0.10.0 的兜底重试**：`cap = max(256, floor(2231 × 0.5)) = 1115` → 思考型模型在该预算内无法收尾 → 官方 `finishError` 抛 `MAX_TOKENS` → 界面显示截断错误（`e0ea3475`） |

- 兜底重试**把原始拒绝换成了更差的错误**：用户看到的「token 上限截断」既不是官方判定，也不指向真正原因（区间太小），同时白烧一次摘要请求。
- 同一时段 4 次 `compaction/start` 是官方 thrash（见 `seam-gap.md`），不是重试造成。

### 图 2：`compact · This operation was aborted`

| 顺序 | 本地时间 | 事件 |
|---|---|---|
| 1 | 11:01:08 | `cmd-20a14028-16` 手动 `/compact` start（seq 24406-24408） |
| 2 | 11:01:56 | `command/done kind=error "This operation was aborted"` + `compaction/end error "Request was aborted"`，48s（seq 24409-24411） |
| 3 | 11:02:30 → 11:03:06 | `cmd-20a14028-17` 重试成功，819 条 / 384,467 tokens（seq 24412-24415） |

- 官方 `compactNow` 的 catch 表明：`agentSignal` 取消、或命令自身信号取消，都会返回 `Compaction cancelled.`。实际文案是 Node 的 `AbortError` 消息 + `Request was aborted` → **两个 DSH 信号都没有中止**，是摘要流在适配器层以 `aborted`/`error` 终止（`finishError` 的 `error`/`aborted` 分支）。
- 旁证：Magpie 网关 11:01:09 记另一条 `group/free-1m` 请求 `499 after 3m59.986s`；该网关累计 1534 次 499（上游 `qwenwork` 1431），几乎全是固定 4 分钟上游取消。但这一次没有为 11:01 的请求落 499，与「客户端侧先断」不矛盾，也无法据此定论。
- 插件不重试已中止的请求（`signal.aborted` 守卫）是正确行为，保持不动。
- **残留未知**：断开发生在 Magpie 还是上游。桌面无落盘运行日志，故 0.16.0 增加只读诊断（见下）。

## 0.16.0 的修正

1. **失败不再恶化**：cap 重试自身失败时**重抛原始 shrink 拒绝**，重试的次生错误只进日志（新增 `ShrinkRetryFailure` 诊断口 + 一条 `ctx.logger.warn`）。图 1 那类红字因此回到官方原话，不再被误读成「插件把上下文压爆了」。
2. **一次调用最多一次重试**：新增 `compactionRetryBudget`（ALS），由 `sessionBoundEngine` 在每次 `compactIfNeeded` 外层绑定；官方压力循环在同一次调用里第二次撞上拒绝时不再追加请求。
3. **cap 扣除框架开销**：`SHRINK_RETRY_FRAMING_TOKENS = 98`（按官方 `frameSummary` 的前缀块 + `<compacted-summary>` / `</compacted-summary>`，用 token-meter 固定密度 4 字符/token、块开销 4、角色开销 4 实测：85 + 9 + 4）。新公式 `cap = floor(S × 0.5) - 98`，且 `cap < 256` 时**不再重试**（旧版向上钳到 256，等于必然被拒或必然截断）。
4. **手动路径可自证**：新增 `tests/compaction-manual-route.spec.ts` 锁定「手动 `/compact` 的摘要请求确实被改写到 pin 路由，但 cap 与窗口收窄都不介入」，使图 2 这类中止下次能区分「路由是谁选的」与「谁断的流」。

责任边界不变：阈值、`compactionRetries`、区间选择、shrink 判定、`maxTokens` 默认值全是官方逻辑，本插件只做挂载、路由改写与上述最小兜底。

