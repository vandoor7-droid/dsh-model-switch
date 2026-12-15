# Magpie 与 dsh-vision-router：平替判定（2026-12-15）

## 结论

**不构成平替，保留现有支持，不做下线/冻结。** 依据是能力面与真实使用面两头都不支持「用 Magpie 替掉 vision-router」。

## 一、能力面：Magpie 只能做「视觉模型后端」

| 维度 | Magpie 网关 | dsh-vision-router 3.6.1 |
|---|---|---|
| 形态 | 本机 HTTP 网关（`127.0.0.1:3425`，OpenAI + Anthropic 双协议） | DSH 插件，向 Agent 注册 `vision_*` 工具 |
| 能提供什么 | 声明 `input: [text, image]` 的模型，可接受带图请求 | 14–15 个工具：描述、定位、检测、OCR、像素比对、HTML 截图、素材落盘、颜色提取等 |
| 处理位置 | 上游模型 | 多数在本地（sharp / tesseract / VTracer / 无头 Chrome），不依赖模型 |
| 替换关系 | 可替换**后端模型** | 工具面无人替代 |

本插件对 vision 的支持本来就只是「后端链首 + `visionProvider`/`visionModel` 路由」（`src/vision-router-route.ts`、`src/vision-router-compat.ts`，经 `configEditor.edit` 写链首），**不注册任何视觉工具**（`PRODUCT.md` 已写明）。所以「Magpie 能否平替」这个问题在架构上等价于「Magpie 能否当后端」——能，而且桌面已经在这么用（`providerGroups.magpie.visionProvider=magpie`、`visionModel=group/free-1m`）。

## 二、使用面：vision-router 是活跃依赖，不是死代码

抽样 `~/.dsh/sessions` 最近 **60 个**会话（磁盘共 335 个），扫描 `vision_*` 工具调用名：

| 工具 | 调用次数 |
|---|---|
| `vision_describe` | 100 |
| `vision_present` | 24 |
| `vision_ocr` | 6 |
| `vision_materialize` | 4 |
| `vision_crop` | 2 |
| **合计** | **136** |

（`vision_locate` / `vision_detect` / `vision_pixel_diff` / `vision_colors` / `vision_trace` 在样本里为 0，但工具存在不等于该删——它们是同一插件的一部分，插件本身被高频使用。）

对照：本会话自身 `vision_*` 调用为 0，但那是本会话的工作性质（改代码、查日志），不代表部署面。上一轮曾以「本会话 0 次」作为判断依据，本轮扩到 60 个会话后被推翻——**单会话统计不足以支撑下线决策，这是本轮修正的方法论错误。**

## 三、若仍要下线：完整冻结清单（需单独批准）

代码：`src/vision-router-route.ts`、`src/vision-router-compat.ts`、`tests/vision-router-compat.spec.ts`、`src/session-route.ts` 的 `vision` 能力与 `visionRouteOf`、`src/host-settings.ts` 的 `visionProvider`/`visionModel`、`src/provider-group.ts`/`src/config-group.ts` 的 vision 字段、`src/capabilities-rpc.ts`/`src/client-contract.ts` 的 vision 状态、`src/client/*` 的 Vision 卡与 locale。

配置与文档：`cordis.patch.yml` 行 `model-switch-vision-router-compat`、`package.json` 的 `./vision-router-compat` 导出、`tsdown.config.ts` 入口、`PRODUCT.md`/`AGENTS.md`/`README*`/`docs/dsh-compat-watch.md`/`docs/compat-watch-state.json`。

**保留** `src/tool-allowlist.ts` 的 `vision_*` 条目：它按名匹配、插件缺席即失效，删掉反而会在重装时失去豁免。

冻结后按 2026-12-06 web/图像生成的先例写入 `AGENTS.md` 双向冻结条款，并在 `CHANGELOG` 记录。

## 四、仍是风险项（与 vision 无关）

Magpie 每分钟重写桌面 `~/.dsh/profiles/desktop/cordis.patch.yml`（自 12-02 起累计 11511 次），累计 1534 次 `499 agent canceled`。它不是 vision 的下线理由，但是**独立的高风险干扰项**：热重载风暴会取消在途后台请求、并可能覆盖本插件写入的 `providerGroups` / `autoReviewAllowlist` / `timelineReport*`。处置建议见阶段四巡检报告。
