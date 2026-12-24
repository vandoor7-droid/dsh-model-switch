# Model Switch agent policy

This repository inherits `../AGENTS.md`; read it before changing this checkout.

- Keep every implementation, compatibility adapter, test, and build rule in this plugin. Treat DSH Core and every official DSH checkout/tag as read-only.
- Validate only against a clean official DSH tag and, in runtime milestones, the lab plane (`DSH_HOME=D:\dsh-lab`, port 3082). Milestone 1 is pure-module/package validation and does not deploy.
- Use only released public DSH/Cordis interfaces. When a required public seam is absent, keep that runtime capability disabled and fail with an explicit error; record the seam for a later upstream proposal.
- The frozen scope is authoritative in `PRODUCT.md`; use `IMPLEMENTATION_PLAN.md` for milestone sequencing. `SPEC.md` is historical and superseded.
- Preserve the product/package/bundle/page identity: **Model Switch** / `dsh-model-switch`.

## DSH 版本兼容

- 官方 DSH Host 包（`@deepseek-ai/dsh` 及 `@deepseek-ai/dsh-*`）在 `package.json` 的 `dependencies`、`optionalDependencies`、`devDependencies`、`peerDependencies` 中使用无上界的下限范围 `>=最低已验证兼容版本`；不得用精确版本或带上界的范围限制后续版本。锁文件、构建输入和安装/发布工件选择器可固定实际验证的版本。
- 对有明确公开 API 或协议兼容承诺的 DSH 插件 peer，也使用无上界的下限范围 `>=最低已验证兼容版本`。未定义兼容承诺的插件协议应先定义并验证；不要仅凭包名放宽版本。插件 peer 新版本通过互操作测试和构建后，再声明兼容。
- 声明兼容新 DSH release 前，审查其公开 API 变化与插件实际调用，运行相关测试和 `pnpm run build`，并在 3082（`DSH_HOME=D:\dsh-lab`）验证；全部通过后再宣称兼容。
- `alpha` 线纳入常规巡检（2026-12-15 固化）：npm `alpha` 上有新版时，按与 `latest` 同等的证据链验证——接缝 diff + `scripts/watch-model-seat.mjs` + lab 运行时，结果写进 `docs/compat-watch-state.json` 的 `alphaLine`。理由见 `docs/dsh-compat-watch.md`：破坏性变更总是先落在 `alpha`。注意 dist-tag 是按包而非按家族的（`dsh-timeline` 的 `latest` 曾停在 `0.2.3-alpha.1`），做 alpha 检查必须逐包钉死版本，不能按 tag 装。
- 模型座位插槽协议巡检（2026-11-24 固化）：声明兼容前必跑 `node scripts/watch-model-seat.mjs`（先 `--self-test`）；exit 1 表示官方 `conversation.input.model` 座位的 children 声明或 options owner 契约漂移，按 `docs/dsh-compat-watch.md`「Model-seat slot-protocol watch」节的场景 A/B 模板处置后重跑至绿，并把该轮结果记入巡检流水账。

## DSH 源码与开发者文档

- DSH Core 的源码与开发者文档可从公开仓库 `github.com/deepseek-ai/deepseek-harness` 按与已验证版本对应的 tag/commit 拉取参考；官方 npm 包（`@deepseek-ai/dsh` 及 `@deepseek-ai/dsh-*`）随附的实现同样可读。
- 参考检出放在 git-ignored 的 `reference/` 目录或 `D:\tmp\` 下（C 盘不产生临时文件），不进入本仓库、不参与构建；DSH Core 与任何官方 tag/检出一律只读，修改只发生在本插件仓库。
- 拉取或检索失败时按全局搜索回退规则处理（原生 `web_search` ↔ `web_search_pro`）；仍不可用时直接核对已安装的官方包实现（node_modules 或运行时安装目录）。

## Lab 验证：全程虚拟请求/虚拟答复，零真实额度（2026-10-28 用户要求固化）

- 任何 lab / 运行时验证（能力路由、automode 分类器、记忆蒸馏、计划卡、兼容性检查）**只允许**打本地虚拟端点：`tools/route-probe.mjs`（OpenAI 兼容、记录 `model`/`stream`、返回固定回复）或等价假端点。禁止把 lab profile 的任何 provider 指向真实 API（apigoto / deepseek 官方账号 / 其他真实供应商）。
- 禁止把桌面 profile 的真实凭据（`llm.*.apiKey`、`baseURL`、token）导入 lab profile；lab 里只出现假凭据（如 `sk-probe`）与 `http://127.0.0.1:<port>` 假端点。
- lab 的模型选择器、自动化任务、子代理、压缩、命名、审查、记忆蒸馏等一切会发起 LLM 调用的路径，都必须落在虚拟端点上；需要特定回复形态时用 `route-probe --preset`（`ok` / `classifier-allow` / `classifier-deny` / `title` / `memory` / `plan`）或 `--tool` 回放工具调用。
- 验证结论必须写明「virtual / 零真实额度消耗」以及记录器日志路径；**不得**把虚拟实测写成真实调用验收。
- 确需真实调用时（例如核实供应商侧行为），先向用户说明目的与预期消耗，取得明确同意后单独成轮执行，不与常规 lab 验证混在一起。
- **真实调用授权（用户 2026-12-24，长期有效）**：测试可直接使用桌面 `magpie` 供应商下的 `group/free-1m`（“free”模型），额度不限，不再逐次申请。凭据只经桌面 profile 的 `apiKeyEnv`（`MAGPIE_GATEWAY_KEY`）同名环境变量注入进程环境，不复制到 lab 配置、不落盘、不写入证据或仓库；此类结果标注「real / free 模型」并与「virtual / 零额度」证据分开记录。

## 已冻结：Web 搜索与图像生成路由（2026-12-06）

- 本插件不再注册官方 `web` 搜索 provider，也不再提供 `generate_image` 工具：两套能力与其设置卡在 2026-12-06 按用户要求删除，`searchProvider`/`searchModel`/`imageProvider`/`imageModel` 四个配置键一并移除。
- 冻结是双向的：不得重新 `ctx.web.registerSearchProvider(...)`，不得重新注册 `generate_image`，不得恢复「Web 搜索」「图像生成」两张设置卡或它们的 locale 键。需要恢复时先出计划、经用户批准再解冻。
- 官方「网页搜索与获取」下拉列的是已注册 provider（`listProviders()` 不按 `available()` 过滤），所以删掉注册即从下拉消失；不要再加「不可用时不显示」之类的旁路。
- `docs/search-provider-audit.md` 保留为历史记录，不参与构建。

## 运行时 UI 验证：区分可见 agent 浏览器与真正的无头浏览器

- `bcdp_*`（`dsh-browser-cdp` / ego 的可见 agent 浏览器）是可见浏览器，**不是无头浏览器**。它可以用于需要真实浏览器窗口的补充交互验收，但不得被写成“无头证据”，也不能替代发布硬闸门里的无头 lab 验收。
- 需要人观察或交互时可用 `bcdp_*`：在独立 task space 操作；标准流程是导航到隔离 lab URL → 取语义快照 → 按 `loc=` 交互 → 重新读取状态/截图核实。表单提交点击页面上的「发送消息」按钮，不能只发 Enter。
- `bcdp_help` 返回 `backend=none`、插件不可用或浏览器起不来时，直接说明原因，改用真正无头的方式（无界面 Edge/CDP 或程序化渲染）做发布闸门；不为了补 UI 证据另起可见窗口。
- 验证结束必须清理：关闭 task space、停掉 host、杀掉仍存活的进程、还原改动过的隔离 profile patch；不碰桌面 profile。

## 发布：npm 自动发包（每次版本更新必走）

- 每次对外发布（版本更新）必须走 `.github/workflows/release.yml` 的自动发包流程：推 `vX.Y.Z` 标签触发，工作流跑完发布闸门后用 npm trusted publishing（OIDC）发布到 npm 并创建 GitHub Release。禁止手动 `npm publish`，不使用 npm token / 2FA 发布路径，也不在任何机器或 GitHub secrets 存放 npm 凭据。
- 发布序列（每一版照此执行，顺序不可换）：
  1. 写好 `CHANGELOG.md` 的版本条目，把 `package.json` 版本号升到 `X.Y.Z`；
  2. `pnpm run check` 全绿（tsc + tsdown + 全部测试 + pack 闸门）；
  3. **无头浏览器 lab 验收全绿**（见下条「发布前无头浏览器 lab 验收」）；
  4. 提交，并打与版本号一致的标签 `vX.Y.Z`（工作流强制校验 `v` + package.json version 一致，不一致直接失败）；
  5. `git push && git push origin vX.Y.Z`——标签即发布，无需其他操作。
- 发布自主权（2026-10-15 起）：**功能性/行为性更新（大更新）在推送到 `main` 后直接按上面的序列发版、打标签、推标签，无需逐次等用户确认**；**纯文档/措辞更新只推送 `main`，不发包、不打标签**。判定看改动是否触及运行时或用户可见行为（`src/`、构建产物 `lib/`、`cordis.patch.yml`、`package.json` 版本与依赖、`PRODUCT.md` 的冻结范围）——只改 `README*`、`docs/`、`CHANGELOG.md` 措辞、代码注释的属于“只推送”。拿不准时按“只推送”处理，等用户明示后再发。
- 发布前提：npmjs.com 该包的 Trusted Publisher 已配置为 GitHub Actions（`vandoor7-droid` / `dsh-model-switch` / `release.yml`，Environment 留空）。该配置闲置不用会过期，长期未发版后应在推标签前重新确认。
- `workflow_dispatch` 只跑发布闸门、绝不发布；只有标签触发才会 `npm publish`。本地改完版本但尚未打标签时，仓库随时可继续提交，不存在误发风险。
- 发布前无头浏览器 lab 验收（2026-12-05 用户要求固化，**硬闸门**）：任何升版本发布，打标签前必须用**无头**浏览器在 lab 平面跑完验收并留证——① 相关设置卡的渲染断言（截图落盘）；② auto preset 会话的行为断言（探针无 reviewer 请求 + `capabilities.status.skippedReadOnly` 计数变化）；③ 证据路径写进 `CHANGELOG` 条目。真正无头的手段为无界面 Edge/CDP（如 `cdp.mjs` 驱动 headless Edge）或可审计的程序化渲染/截图；不得把可见的 `bcdp_*` agent 浏览器当作无头证据，也不得为闸门另开可见窗口。`bcdp_*` 仅作可见交互的补充，`bcdp_help` 报 `backend=none` 时在报告里如实记录，不把它算作失败回避或替代证据。任一断言不过即停止：不打标签、不发 npm，先出报告。**例外**：纯文档更新（不升版本、不打包）不适用本闸门。
- 发布后核对（官方源）：必须显式使用 `https://registry.npmjs.org/` 核对 npm `latest` dist-tag 指向新版本、GitHub Release 已生成；失败时看 Actions 日志中的 OIDC 校验步骤（它会给出授权缺失等明确错误）。
- 发布后核对（镜像站）：本机桌面插件管理器按 profile 的 pnpm registry（当前为 `https://registry.npmmirror.com/`）取版本；发布后还须核对镜像 `latest` 已指向同一版本且 `dist.integrity` 与官方一致。若镜像滞后，用 npmmirror sync 接口触发同步并轮询到 `success` 后重新读回；仍失败则记为“官方已发布、镜像未同步”，不得据此判定官方发布失败或回滚，但要在发布报告中注明残留。

## 自更新热桥（v0.24.1）

- 桥接器只能由升级前已运行的版本启动；没有桥接器的旧包首次迁移仍需用户手动重装一次，不得宣称旧版本可直接热更新。
- 只监听官方 `plugin-manager/operation` 的 `started` 事件，只接受 `target === 'dsh-model-switch'`；不 monkeypatch 插件管理器、不伪造 resolution。
- 旧包路径必须解析为带本包 `package.json` 的物理目录；真实旧目录永不由桥接器删除。只可替换自己登记过的 junction/symlink，外来链接与路径逃逸一律拒绝。
- 观察到 profile 版本回滚到旧版时，优先清理本次桥接别名，不得阻塞官方 restore；状态文件只写阶段、时间和错误码，不写配置或凭据。
- Event 缺失、profile 不可写或子进程启动失败时只记录状态并放弃修复，不阻塞官方更新。


## 计划审阅保留（v0.23.0）

- 只在 `src/plan-review-retention.ts` 的独立 Host 行维护内存状态；不要用 `tools/pre-execute` 硬拦、改官方包或伪造批准结果。
- 决定投递必须同时处理提前返回后原子派发的正常返回和迟到清理拒绝；不得吞掉已经观察到的用户批准/拒绝。
- `reviewAnswer` 只认官方原始选项标签，不按界面本地化文案判断；诊断不得存计划正文或用户反馈。
