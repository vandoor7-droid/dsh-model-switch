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
- 捕获 `summary is not smaller than the shadowed content (F estimated framed tokens >= S)`，且 `S >= 512`、信号未中止时，用 `cap = max(256, floor(S * 0.5))` 重试一次；cap 通过 `AsyncLocalStorage` 传到 `compactionLlm` 代理，由代理把摘要请求的 `options.maxTokens` 压到 cap。
- 其它错误、已中止的信号、第二次失败都原样抛出，官方处理不变。
- 每次重试写一条 `ctx.logger.warn`（sessionId、framed、shadowed、cap）。

## 边界与上游接缝缺口

- 只重试一次，且只在「否则整轮压缩失败」的分支生效；正常路径零改动。
- 摘要变短可能丢细节，但这是「压缩失败、回合中止或切换被拒」的替代结果。
- 切换路径的 `compactPressure` 是官方私有方法，插件只能在公共覆写点 `compactRegion` 介入；`switchedHeader` 的定价逻辑插件无法触及。
- 手动 `/compact`（`compactNow`）不经过 `compactRegion`，本版不覆盖。
- 若官方未来改写 `compactRegion` 的签名或把它改成私有字段，包裹会因原型上取不到方法而自动失效（保持官方行为）。

## 验证

- 单测 `tests/compaction-shrink-retry.spec.ts`（15 项）：重试一次且 cap 生效、路由改写与 cap 同时生效、首次成功不改动、其它错误不重试、中止不重试、区间过小不重试、二次失败抛出、无会话 id、冻结请求走拷贝、无 `compactRegion` 的宿主保持官方类。
- `compactRegion` 不存在时 `wrapCompactRegion` 直接返回，0.2.x 行为不变。
