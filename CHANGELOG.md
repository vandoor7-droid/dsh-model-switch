## v0.25.2 — await the official Fiber hot-update lifecycle

- Await the public Cordis fiber update result before waiting for the runtime to settle, preserving synchronous hosts and containing delayed update rejections. Report success only when the same loader row still owns the active fiber. This prevents an asynchronous update from advertising an applied configuration while the old instance remains active, and does not alter Auto-review registration or authorization semantics.
- The helper is used by the deprecated, explicitly mounted automode-compat and review-timeout adapters; neither is mounted by the default bundle. This does not indicate a default Auto/PTC regression.
- Add delayed update, delayed rejection, pending/disposed fiber, and replacement regression coverage. Exact RC.2 and Alpha.2 Cordis lifecycle matrix 6/6; build, 109 test files / 1422 tests, package check green. Actual isolated host Alpha.2 11/11 and RC.2 10 checks including upstream deleteSession N/A; approved/rejected root official policy retained, rejection 0 dispatch/0 execution, direct RC.2 read 0 reviewer +1 skip, session lifecycle and true headless Chromium card PASS. Previous published v0.25.1 controls reproduce the same benign optional RPC responses. Virtual / zero real quota. See `docs/evidence/v0.25.2/summary.md` and adjacent reports/screenshots.


## v0.25.1 — conservative Auto-review recovery

- Keep the official Auto-review bundle enabled from profile composition; never disable it based on an auxiliary service still starting. Headless profiles and custom profiles declaring the official headless runner retain official registration and review throughout startup; optional plugin-specific reviewer routing and read-only filtering are intentionally unavailable on those profiles.

- Root PTC program exemption is retired; root `run_code` is always left to the host's official policy, independent of the ordinary read-only setting. No inferred host-generation probe, retained trust store, or message-derived authorization is used for root decisions. A cold restart after stopping active tasks is required when upgrading from 0.25.0: policy cannot retroactively review actions already started by the old runtime.
- Reviewer infrastructure / preset-query failures are logged and preserved rather than allowing the action. Normal calls with an available reviewer keep the existing routing behavior.
- The settings status reports `official-root-review`; historical diagnostic keys remain available with inactive/zero values. Ordinary read-only settings are not migrated into any root authorization.
- The removed implementation's tests were retired with it. Targeted regressions cover roots under both preference values, official denial preservation, separate registrations, fallback preset behavior, and status decoding.


## v0.25.0

- **Alpha 逐回复审查下的 PTC 只读/纯计算根 `run_code` 免审（能力门自适应，0.4.0 语义不变）。** 0.4.1-alpha.1 官方改为逐回复审查根 `run_code` 并直通内层调用，原先只豁免内层调用的名单在根层失效；本版在官方 Auto 审查框架内补上根层豁免，不 monkeypatch 官方包、不改写审查结论。能力门以运行时行为探测官方 `@deepseek-ai/dsh-experimental-auto-review` 模块命名空间是否导出 `Config`（实测 `0.4.0-alpha.3`/`0.4.0-rc.1`/`0.4.0-rc.2` 均无、`0.4.1-alpha.1` 有）并结合总开关 `autoReviewSkipReadOnly`（不新增配置键）；门不满足或开关关闭时不做根豁免，维持原逐调用白名单行为，`skippedReadOnly` 仍只统计非 `run_code` 豁免调用。名单直接复用同一份 `autoReviewAllowlist` 自动同步。
- **静态判定器（`src/ptc-exemption.ts`）。** 用 Node `stripTypeScriptTypes` 去类型后经构建期内联的 `acorn` 解析 AST（`acorn` 为 devDependency，已验证 `lib` 产物无外部 `acorn` 引用）。词法作用域两遍绑定分析，禁止 `process`/`globalThis`/`Buffer`/`fetch`/`Function`/`Reflect`/`import()`/静态 `import`/`export`/class/generator/正则字面量/`eval`/IIFE/标签语句/`tools` 别名或解构或计算属性访问/动态工具名 `tools[name]`/`constructor`、`prototype`、`__proto__`、`call`、`apply`、`bind` 等黑名单属性；仅放行受限语句与表达式、全局白名单、`SAFE_METHODS` 纯方法、本地新建容器修改及跨轮可信变量的只读引用；工具调用仅放行静态 `tools.<name>(...)`（含 Unicode 转义后等价标识符归一）且参数表达式本身合规。联网只读 `web_search`/`web_fetch` 仅当查询词/URL 为无插值字面量且逐字包含于本会话人类用户消息文本时免审，模型自拟 URL/查询一律送审。所有插件豁免段的内层调用另受 `tools/pre-execute`（prepend）内层守卫约束：非名单只读工具或参数不合规的联网工具返回 `{kind:"deny"}` 并计入 `ptcBlockedInner`（作为纵深防御，豁免根正常不会触发）。
- **逐段独立判定、同回复顺序约束与跨轮信任引擎（`src/ptc-trust.ts`）。** 同一回复多段 `run_code` 逐段判定；因官方混合拒绝以 `stoppedDecision` 连坐阻断后续段、且段抛错后后段仍继续执行，判定当前段时若同回复前序根调用存在尚未成功结算/被拒/失败且本段依赖外层变量或调用外部函数的情况，回退送审。信任状态机只把「本插件豁免且成功结算」段声明的顶层 `const`/纯函数等名字晋级可信；普通非豁免段仅在可证明「对外层零写入且顶层仅新增 fresh `const`」时保留既有可信，否则降级相关绑定；抛错或被拒豁免段的声明名全部标不可信；监听官方 `ptc-runtime/state-lost` 清空对应会话全部信任并计 `ptcTrustResets`、`session/disposed` 回收会话状态。
- **状态卡与契约。** `autoReviewStatus` / `capabilities-rpc` / `client-contract` 增加可选 `skippedPtc`、`ptcBlockedInner`、`ptcTrustResets`、`ptcState`、`ptcReason`；`decodeReviewStatus` 仅在字段存在时附带，保持既有返回形状的 `toEqual` 深比较兼容。设置页「审查豁免 → 纯读工具免审查」卡内新增 `data-field="ptcExemptionStatus"` 状态行（中英双语文案），展示当前代际是否生效/未生效原因与豁免段数、内层拦截数、跨轮信任重置次数。
- **测试与静态门禁。** 新增 `tests/ptc-exemption.spec.ts`（61 例）、`tests/ptc-trust.spec.ts`（6 例）、`tests/auto-review-ptc.spec.ts`（8 例）共 **75 例**；`pnpm run check` 全绿（tsc + tsdown + **111 测试文件 / 1480 测试** + pack 闸门，`dsh-model-switch-0.25.0.tgz`）；`watch-model-seat.mjs --self-test` 10/10、正式巡检 `NOT APPLICABLE`（exit 0）。
- **无头 lab 验收（virtual / 零真实额度消耗）。** `DSH_HOME=D:\dsh-lab`、固定 Web 端口 `3082`、每轮唯一临时 profile（结束后清理）与独立无头 Edge（`--headless=new`、独立临时 `user-data-dir`、显式 CDP 目标页、后台 `windowsHide`），假凭据 `sk-probe` 与本地 loopback OpenAI 兼容假端点/内容端点；证据目录 `docs/evidence/v0.25.0/`：
  - 行为门禁 4/4 全过（报告 `behavior-0.4.1-alpha.1-{stock,off,on}.json`、`behavior-0.4.0-rc.2-on.json` 及同名前缀 `probe-*.jsonl` 记录器日志，汇总 `behavior-summary.json`）：`0.4.1-alpha.1` 无插件基线纯算与只读根段均送审；开插件但关开关全部回退送审；开开关时纯算免审（`review=0, ptc=1`）、三文件并行只读免审且返回全部文件真实内容（`ALL3=3` + 三处标记）、read+write 混合段送审且写入被拦未落盘、同回复「只读段+写入段」仅段1豁免执行而段2被拒（`ptc=1`）、双纯算段两段全豁免（`ptc=2`）、跨轮四步审查请求数 `[0,0,1,1]`（t3 非豁免写段变异共享状态后 t4 恢复送审）、用户原话字面量 `web_fetch` 免审且真实回环取回内容而模型自拟 URL 送审、触发 `state-lost` 后下一轮依赖旧变量送审；活体内层守卫实测只读放行、名单外写调用返回 `deny` 且目标文件未创建；`0.4.0-rc.2` 开启插件时 `ptcCap.active=false`（`unsupported-review-generation`）、`skippedPtc` 恒为 0、`skippedReadOnly` 增量 `+3` 与既有逐调用语义完全一致。
  - 无头 UI 门禁：`docs/evidence/v0.25.0/ui-ptc-gate.json` 与截图 `docs/evidence/v0.25.0/ui-allowlist-ptc-active.png`。先在 lab 实跑 1 段豁免 `run_code`（`skippedPtc=1`、`reviewCalls=0`），再用真实无头 Edge 打开设置页、展开「纯读工具免审查」，断言 `ptcExemptionStatus` 渲染出 PTC 生效文案与「已豁免 1 段」并截图落盘。
  - 证据汇总：`docs/evidence/v0.25.0/summary.md`。
## v0.24.10

- **会话标题节奏交还官方组合。** 移除 `cordis.patch.yml` 对 `session-title-llm` 的 `disabled: !!js "!ctx.get('auxiliaryModel')"` 与对 `optional-session-title-all-prompts` 的 `disabled: true` 两处静态覆盖：启用官方实验标题包 `dsh-experimental-session-titles-bundle` 时由官方 all-prompts 行决定随对话更新，关闭时保持 first-prompt 只首条触发；插件不再把 first-prompt 行重新启用或禁用 all-prompts 行。未启用 `auxiliaryModel` 的旧宿主（0.3.0-rc.5）仍由 `model-switch-session-title` 在运行时接管，并使用插件显式 `titleProvider`/`titleModel`（探针 `probe-title`）。
- **官方辅助模型平面的声明/晚到/卸载交接。** `src/auxiliary-model-compat.ts` 新增 `hasOfficialAuxiliaryRow(ctx)`（识别 loader 中已声明且启用的 `@deepseek-ai/dsh-auxiliary-model` 行，服务尚未 live 也算官方所有）；`src/session-title.ts` 在官方行已声明或 `auxiliaryModel` 服务存在时撤回并迁移旧 pin，服务晚到时 `releaseForOfficial` 恢复被接管行并交出槽位；`installTakeover` 持有 `live` 取消标志，`reclaim` 在每个 `await`（定时器、`Entry.update`）后复查 `live`、`rowStillActive` 与官方平面，取消或官方接管时恢复本次禁用的行、释放槽位且不再 `claim`。覆盖真实 `Entry.update` 语义（`cordis-plugin-loader/src/config/entry.ts:138-153`：先同步合并 `options` 再 `await` 释放/patch-context，reject 仍可能留下内存 `disabled=true`）：恢复依据为“调用前启用 + 调用后同一行实际 disabled”，不触碰用户原本禁用的行。
- **测试与门禁。** 标题相关单测 **95 例**全绿（`search-patch` 2、`auxiliary-model-compat` 8、`session-title-takeover` 17、`session-title-modern` 5、`session-title-scoped` 11、`session-title` 52）；新增 `hasOfficialAuxiliaryRow` 单测、bundle on/off 组合不受插件补丁影响、官方声明早于服务/服务存在/晚到释放并恢复被接管行、延迟 `update({disabled:true})` 期间服务到达不重占槽位、延迟期间行卸载不重占槽位并恢复、手动禁用行不被触碰、reject 后内存仍 disabled 的恢复。`pnpm run check` 全绿（tsc + tsdown 构建 + **108 测试文件 / 1405 测试** + pack 闸门，`dsh-model-switch-0.24.10.tgz`）；`watch-model-seat.mjs --self-test` 10/10 与正式巡检 `NOT APPLICABLE`（exit 0）记入 `docs/compat-watch-state.json`。
- **无头 lab 验收（virtual / 零真实额度消耗）。** `DSH_HOME=D:\dsh-lab`、固定端口 3082、每轮唯一临时 profile（用后清理）、独立无头 Edge（`--headless=new` / CDP，`windowsHide`）与本地虚拟端点/假凭据 `sk-probe`；证据目录 `docs/evidence/v0.24.10/`：
  - 标题矩阵 `docs/evidence/v0.24.10/title-matrix/`（`summary.json`、13 组 `*.report.json` + `*.probe.jsonl`）：0.4.0-rc.1 无插件基线 bundle-on → `session-title-all-prompts-llm` / `probe-aux` / 5 次请求（4 次提供者写回，交错旧响应 `Stale Old Title` 未写回、`staleReleased=true`，手工改名后 `newRequestCount=0`、`newEventCount=0`）；rc.1 + v0.24.9 旧插件 → 复现 `session-title-first-prompt-llm` / 仅 1 次请求、后续消息不触发。修复版 rc.1 与 alpha.1：bundle-on shared → all-prompts / `probe-aux` / 5 请求 / 4 次写回；explicit `titleProvider=probe,titleModel=probe-title` → 5 请求全走 `probe-title`；plugin-first 顺序仍 all-prompts；bundle-off → first-prompt / 仅首条 1 请求；手工锁定与交错保护一致。0.3.0-rc.5 无 `auxiliaryModel`：bundle-on → all-prompts / `probe-title` / 5 请求；bundle-off → first-prompt / `probe-title` / 1 请求。全部场景 `pass=true`。
  - 启动 warning 对照 `docs/evidence/v0.24.10/startup-warnings/`：alpha.1 无插件/修复版均为 1 条 `hmr pending (waiting for service: timer)`；rc.5 无插件/修复版均为 4 条（`workspace StorageError: unit workspace stored version 3 is not accepted by version 2` + `session-controller` / `workspace-controller` / `deepseek-chat-import` pending workspaceRegistry）；两边完全一致且不含任何标题行 warning。
  - 无头 UI 门禁 `docs/evidence/v0.24.10/ui-gate.json`（43 项断言、6 张截图：`ui-groups-card.png`、`ui-plan-card.png`、`ui-plan-card-narrow-720.png`、`ui-plan-card-narrow-420.png`、`ui-plan-card-manual-group.png`、`ui-plan-card-manual-main-model.png`，请求日志 `ui-probe.jsonl`；`webPort=3082`、监听状态 401）与行为门禁 `docs/evidence/v0.24.10/behavior-0.4.0-rc.1-{native,ptc}-default.json` + `probe-0.4.0-rc.1-{native,ptc}-default.jsonl`（`skippedReadOnly` 增量 3/5，隔离只读无 reviewer 请求，502 fail-closed，目录三态，跨供应商释放组）。
  - 证据汇总：`docs/evidence/v0.24.10/summary.md`。

## v0.24.9

- **计划审阅卡的执行配置组与输入框一致。** PlanReviewCard 与输入框组切换器共用同一合并视图（`mergeSwitchViews` 合并 Host 回包与本地设置视图），自动行复用同一文案「自动（{默认组}）」/「自动（供应商默认组）」；Host 回包按「会话 + provider + model + 设置代数」绑定，设置改名/删组、模型或会话变化后旧回包立即出局，不再整份覆盖最新本地视图（含 RPC 失败/迟到的旧回包）。草稿按项跟随会话最新选择（模型/provider 与推理强度分开跟踪：未改项跟随、已改项保留）；同供应商换模型保留手动组，跨供应商回自动；选组只写会话组状态（以当前模型为 home），不再回写主模型；未改选直接批准不重写模型、不固定默认组；切组失败恢复旧组状态并保留卡片。
- **切组改为条件写入与条件回滚。** 新增 `saveSessionGroupStateGuarded`（每次尝试重读快照并重验 guard，guard 不过不写）；`switchGroup` 仅在当前条目仍等于本次读取值时写入，且仅在写入成功、当前条目仍是本次写入时才回滚（保存失败不回写），并发的新选择不被覆盖。
- **计划审阅卡组选择器的可读性。** 组选择器不再被右侧模型选择器挤成约 80px：「自动（Alpha）」在 1500 宽、右侧计划预览打开（卡片约 527px）时完整可读（宽 113px，文字 78.6px / 内容区 99px）；`.groupSelect` 不再收缩、上限 16rem，超长名在控件内省略并以 `title` 显示完整已选项；模型选择器独立 `.modelPicker` 并允许头部换行，420 窄屏下「自动（free-01_1m）」与「probe-main · Off」仍完整可用、无横向溢出。
- **门禁与测试。** `pnpm run check` 全绿（tsc + tsdown 构建 + **108 测试文件 / 1396 测试** + pack 闸门，`dsh-model-switch-0.24.9.tgz`）；`watch-model-seat.mjs --self-test` 10/10 通过，正式巡检 NOT APPLICABLE（exit 0，记入 `docs/compat-watch-state.json`）。
- **无头 lab 验收（virtual / 零真实额度消耗）。** DSH_HOME=D:\dsh-lab、固定端口 3082、每轮唯一临时 profile（用后清理）、独立无头 Edge（`--headless=new --incognito`）与本地虚拟端点/假凭据 `sk-probe`；各门禁脚本启动前确认 3082 空闲、启动后确认 3082 实际监听并在报告记录 `webPort=3082`/`listeningStatus`：
  - 计划审阅卡真实渲染与布局断言（`docs/evidence/v0.24.9/ui-plan-card.png`、`ui-plan-card-narrow-720.png`、`ui-plan-card-narrow-420.png`、`ui-plan-card-manual-group.png`、`ui-plan-card-manual-main-model.png`、`docs/evidence/v0.24.9/ui-layout-auto-1500.png`、`ui-layout-auto-720.png`、`ui-layout-auto-420.png`、`ui-layout-long-name.png`、`ui-layout-long-name-420.png`；报告 `docs/evidence/v0.24.9/ui-gate.json`、`docs/evidence/v0.24.9/ui-layout-gate.json` 与请求日志 `docs/evidence/v0.24.9/ui-probe.jsonl`）：1500/720/420 宽度下「自动（Alpha）」与「自动（free-01_1m）」完整显示、无横向溢出、模型选择器可用且不重叠；420 下模型选择器换行仍可用；超长组名 capped 到 256px、控件内省略且 `title` 等于完整已选项；卡片组下拉为「自动（Alpha）／Alpha／Second」且与输入框切换器一致；未改选批准后主请求仍 `probe-main`、无手动组绑定、默认 Alpha 能力路由生效；手选 Second 后 `sessionGroupState.groupId=second`、`home=probe-main`、主模型不变、路由 `probe-compact-2`；改回自动后 `groupId=""`、路由回 `probe-compact-alt`。
  - 手动指定主模型（与部署默认 `probe-main` 及旧 Alpha 组 main `probe-alt` 均不同的 `probe-user`）：经真实输入框官方模型选择器选取后，输入框 aria 显示 `probe-user`，计划卡显示 `probe-user · Off` 且组仍为「自动（Alpha）」；批准后请求 seq9 `model=probe-user`（无回落 `probe-main`/`probe-alt`）、`sessionGroupState.groupId=""`、能力路由仍 `probe-compact-alt`（`ui-gate.json` 的 `manualMainModel`、`card4`、`afterApprove4`、`capabilityRouteAfterApprove4`）。
  - auto preset 行为断言（3082 重跑）：`docs/evidence/v0.24.9/behavior-0.4.0-rc.1-native-default.json`、`behavior-0.4.0-rc.1-ptc-default.json` 与对应 `probe-*.jsonl`（嵌套只读调用审查请求数为 0、`skippedReadOnly` 增量 3/5、目录三态、跨供应商释放组）。
  - 独立对照（不并入插件改动、不发 npm，3082 重跑）：`docs/evidence/v0.24.9/aux-model-compare/`（A 无任务级偏好 → 审查用主模型 `probe-main`；B `auxiliary-model-auto-review.config.model=auxiliary` → 审查用共用辅助模型 `probe-aux`；两轮 + 502 停止对照）。

## v0.24.8

- **默认全局组与主模型解绑。** 全局组只作为能力路由层，移除主代理模型配置卡；自动生效、手动切组、返回默认与旧会话重开都保持会话当前主模型、供应商与推理强度。旧 `main` 三项字段保留在存储与旧 `ms-` 别名恢复中（新建组不写入主模型 pin，编辑其他组不清空旧字段）；`ms-` 别名仅在来源普通模型对可恢复时还原，否则提示重新选择。新增 `defaultConfigGroupId` 默认全局组：手动组优先、默认全局组次之、供应商默认组再次、基础设置兜底（逐项能力判定，半配置项不遮蔽下层，推理强度只取所选完整层）。同供应商换模型保留手动组，跨供应商自动释放回自动模式；`设为默认`/`取消默认` 按组 ID 保存，删除默认组同步清除引用与相关会话组状态。输入框切换器区分「自动（当前组名）」与手动组、不再展示主模型；识图沿用共享默认组链，记忆蒸馏目标随成功手动切组更新并在组删除/释放后复位。
- **只读名单与工具目录修复。** 默认只读名单校准为 261 项，新增 `file_search`、`archive_list`、`archive_history`、`list_connector_agents`、`list_connector_sessions`、`scholar_citations`、`scholar_fulltext`（均核对真实注册包与仓库来源，写入/删除类不在其中）。工具目录改用公开 `tools.getAll(scope)` 与 `tools.getRegistration(name, scope)`（兼容无 `getRegistration` 的旧宿主与旧 `schemas()`），区分 `full`/`program-only`/`unavailable` 三态；扫描与部分目录从不清空或覆盖用户已保存名单。设置页分开提示「名单已配置」与「当前审查平面是否生效」（挂载即读取审查状态，扫描后同步刷新），部分 PTC 目录与查询失败给出明确提示。
- **Auto 审查下 grep/read 误送审修复。** 官方保留唯一 Auto 注册、审查模型选择与结论；本插件在官方 `@deepseek-ai/dsh-experimental-auto-review` 行的公开 `internal/listener` 接缝仅对开启开关且命中名单的只读调用跳过模型风险分类，其他权限/拒绝规则与生命周期不变，不把 `run_code` 外层设为免审。开关关闭、名单为空或名单外写入仍完整送审并在审查 502 时 fail-closed。无官方审查服务的旧宿主（0.3.0-rc.5）由插件自持审查平面同样生效。
- **门禁与协议巡检。** `pnpm run check` 全绿（tsc + tsdown 构建 + **107 测试文件 / 1366 测试** + pack 闸门，`dsh-model-switch-0.24.8.tgz`）。模型座位巡检 `watch-model-seat.mjs --self-test` 10/10 通过，正式巡检 `NOT APPLICABLE`（exit 0，结果记入 `docs/compat-watch-state.json`）。
- **无头 lab 验收（virtual / 零真实额度消耗）。** 全部使用隔离临时 `DSH_HOME`、随机本地端口与假凭据 `sk-probe`，所有模型/审查流量只打本地虚拟端点；无头 Edge 159（`--headless=new --incognito --disable-sync --disable-extensions`，全新独立临时 `user-data-dir` + 显式目标页 CDP，后台 `windowsHide`）连接 0.4.0-rc.1 隔离宿主。主模型由虚拟主端点回答，审查端点返回 502：
  - 设置卡渲染与真实 UI 读写截图：`docs/evidence/v0.24.8/ui-groups-card.png`、`docs/evidence/v0.24.8/ui-allowlist-effect.png`、`docs/evidence/v0.24.8/ui-composer-switcher.png`；断言报告 `docs/evidence/v0.24.8/ui-gate.json`（主模型卡消失、UI 设/取消/删除默认组并自动清引用、编辑他组后旧 `main` 保留、扫描 261 条名单不被覆盖、名单生效提示显示官方 Auto 生效、菜单显示「自动（Alpha）」且无 legacy 主模型，真实 UI 切组后存活 agent `model.current()` 仍为 `probe/probe-main`）。
  - 502 回放与权限对照（0.4.0-rc.1 / 0.4.0-alpha.1 官方平面与 0.3.0-rc.5 插件平面，native 与 PTC 各 4 次连续嵌套 grep + 嵌套 read 审查请求数为 0 且返回真实匹配、`skippedReadOnly` 增量符合；策略拒绝监听器对豁免的 `read` 继续拒绝；名单外 write 送审并 fail-closed 未落盘；空名单与关开关对照全部 fail-closed；目录三态与跨供应商释放验证）：`docs/evidence/v0.24.8/behavior-*.json` 及对应 `probe-*.jsonl` 记录器日志；已发布 0.24.7 基线对照 `docs/evidence/v0.24.8/baseline-0.24.7-native-default.json`、`docs/evidence/v0.24.8/baseline-0.24.7-ptc-default.json`。

## v0.24.7

- Fix RC.1 Auto-review startup ordering: recognize the declared official auxiliary-model service before it becomes available, so the legacy wrapper never displaces the official review row during cold composition. Preserve the legacy reviewer on hosts without that service. Existing Auto and read-only synthetic PTC sessions resume on RC.1 and rc.5 in both explicit and adaptive configurations.
- Fix in-place plugin upgrades with hoisted dependencies: avoid self-alias creation and misleading bridge timeouts; wait for preset remounts before checking activation to avoid unnecessary rollback.
- Verification: 106 test files, 1358 tests, build and package checks; isolated RC.1 and rc.5 cold-boot permission regressions (zero real model calls). Restart DSH after installing if an existing Auto registration is missing.

## v0.24.6

- **官方 RC.1 兼容登记与验收。** 发布包 `dsh.compatibility.dshReleases` 新增 `0.4.0-rc.1: compatible`，保持既有兼容范围不变。独立云端在官方 RC.1 与 Alpha.1 上分别运行 200K、16K 四组严格虚拟端点验收，各 9/9 通过；200K 的 7 + 6 次实际摘要请求输出上限均为 16384，16K 的 4 + 4 次均为 2048，自动、手动、切换前压缩及后续短模型请求成功。RC.1 Windows 实际界面通过，官方压缩预留显示 32768，委托的三个设置项在供应商分组内仍隐藏。Alpha.1 仅记录上述定向验收，不新增完整兼容声明。底层候选单元测试 106 文件 / 1354 用例通过，包检查通过，真实模型调用为零。

- **Short-context policy:** price live summary metadata on the initial lookup; derive automatic headroom before rejecting short group routes, respecting exact model policies. RC1 uses its native 90 percent / 32768 defaults in the browser preview and host calculations.

- **Compaction adapter budget:** account for the stricter pi-ai 3.5-character token estimate and safety margin; when the full replay cannot reserve the configured summary output, summarize bounded chronological batches carrying the previous checkpoint forward. Preserve all text, keep tool exchanges intact, and fail closed if an indivisible turn cannot fit.

- **DSH 0.4.0-rc.1 compatibility:** use the host-specific pressure budget, price the proposed switch header, and route summaries before native input/output fitting; hide delegated provider-group settings as well as global settings.

- **计划卡拒绝不再被吞。** `plan-review-retention` 的决定解析重写为官方 `user-questions` 语义：`selected` 恰好一项且等于 `intent.approve` 标签、且没有 `custom` 才算批准；空选择批、多项选择、`selected: []` 带 `custom` 一律判**拒绝**并取 `custom` 作为反馈。此前空选择批被当成“用户撤销”，官方原提问与卡片原样留下，模型把同一次拒绝读成没发生过。诊断只记 `name`/`code`，不记用户反馈正文（该状态经 `capabilities` 暴露）。迟到的清理拒绝不再吞掉已观察到的决定：投递路径带 3 秒看门狗，超时后转 detached 投递并记事件。`post-execute` 用 `Object.hasOwn` 判断 `value` 键，避免 pending 确认与下游返回值撞车。
- **同簇加固。** 计划卡 `Discuss` 在拿不到拒绝标签时传 `undefined`，绝不回退到批准标签；`onRunAsGoal` 捕获拒绝后清理刚武装的 goal（`clearArmedGoal`）。`GoalHandoff` 带回 `ref`，读回 null 时重试一次 create 而不再误报“读不到”。选择反馈的失败回调消除未捕获拒绝。`uniquePlanName` 在 `-2..-9` 全被占用后返回带时间戳的唯一名（此前会覆盖写）。计划内存与预览 opened 集合改为有界 LRU（256）。
- **设置页写入不再以“未应答文档”为底。** 供应商组与会话组状态是整表写：表单还没应答（广播读在飞、首次读没落地）时，旧代码把 `value: undefined` 当成空表，写出去就抹掉其他供应商/其他会话的组。现在先要求 `value` 与 `revision` 都在，缺失则先触发一次恢复读再重试，仍无底才报 `settings-rejected`。
- **切组失败回滚。** `switchTo` 先落库再让 Host 应用；Host 拒绝（`blocked`/`unavailable`/`unknown-group`）时旧实现把库里的条目留在被拒的组上，下一次 reconcile 就把它套回会话——正是 `over-threshold` 闸门要拦的动作。现在拒绝即回滚到调用前的条目（原来没有条目就删掉），并保留最初的原因上报。`switching` 改为按会话记代际，短窗口的定时器不再清掉更长的一次。
- **设置卡细节。** `Field` 在存储值不在固定候选表里时把它作为独立选项显示（此前 `<select>` 渲染占位符而草稿保留真值，保存写出一个从未显示的值）。组编辑器的草稿采纳改看“已存组自身的序列化签名”，无关广播不再抹掉正在输入的内容。已存组在别处被删除时编辑器关闭并上报，不再允许下一次保存把该组追加回来。`catalogReady` 改为“存在有模型的组”，避免从加载失败的供应商取空模型做种子后开关立刻弹回。
- **官方宿主拒绝的 `no-window` 不再丢失。** `group-rpc` 产出的 `blocked: 'no-window'` 被客户端契约白名单挡掉，媒体分组那条只剩静默不可点；白名单与中英文案（`menu.noWindow`）补齐。
- **压缩配置按引擎代数转发。** alpha 线删掉了 `compactionRetries` 并新增 `retainTail`/`quote*`/`minSummaryTokens` 一族；release 线没有后者。原先把官方的 `config` 原样转发，跨线挂载就整体报 `unknown key "x"`、压缩静默失效。现在按检测到的代数过滤（检测点是 alpha 线私有的 `compactRange` 步骤），只丢该线不认识的行内键并在首次丢弃时告警一次。
- **alpha 线的自动压缩重试补上。** 压力、切组与溢出在 alpha 线直接调私有 `compactRange`，只包 `compactRegion` 会漏掉全部自动触发；两个入口现在都包，且每次调用最多花一次重试预算。摘要预算收敛到 `minSummaryTokens <= maxTokens`（下限 2048，取代引擎 `min(16384, maxTokens)` 的默认），避免在窄窗口上要求一份和原跨度几乎等大的摘要。
- **窗口收窄不再拒绝合法窗口。** alpha 线 `retainTail` 默认 false：不留逐字尾就没有 retention 可计价，`retainTokens < thresholdTokens` 不是该线的不变量；此前按 release 规则拒绝，等于在 alpha 上把自动压缩关掉。策略合并同时改为“只认实际数值”，畸形覆盖值（如字符串 `'0.3'`）不再顶掉合法的行级值。
- **记忆蒸馏静态 pin 加固。** `provider`/`model` 先按安全字符集校验（含引号/冒号/# 的值会让 loader 解析失败甚至改掉整行），不合格返回 `invalid` 而不是照写；`llm:` 块改为按缩进逐行定位，容忍文件无结尾换行；文档用临时文件 + rename 原子替换；只删除与本适配器写入值完全一致的块——手写在同行的 `llm:` pin 不再被让位流程顺手删掉。两个 loopback RPC 加 4 秒超时，避免一次挂起的请求卡住整个重试泵。
- **三个适配器的 reconcile 不再产生未捕获拒绝。** 记忆蒸馏、vision 路由与 Timeline 报告预算的 `run` 都从泵和 loader 监听里以 `void` 调用，配置读取抛错时旧实现留下一枚宿主级未捕获拒绝；现在统一记录 `reconcile-failed` 并告警。
- **审查安全网收窄。** “审查器自身接缝坏了”的 fail-open 签名去掉泛化的 `TRANSPORT`：它同时会吞掉这条 waterfall 上任何监听器的报错，包括以抛出形式到达的拒绝。审查器到不了自己的路由属于传输失败，按文档必须 fail-closed。审查 gate 处于 `waiting` 时不再算作 held——它还没 apply，路由没绑定，`flushAutoSnapshot` 却已经启动过。
- **会话组状态写前重读。** 释放/丢弃两条写路径都以调用方的快照算出整表；其他会话在这之间切组会被旧表覆盖。改为写前从 `modelSwitch` 服务重读最新设置。
- **命名行卸载后不再登记。** `session-title` 在 `await import` 之后重新确认自己的 fiber 仍存活；两个早退分支把 `titleRoutingStatus.active` 复位。
- **让位卡片真的隐藏了（关闭 v0.24.3 / v0.24.4 的已知缺口）。** 客户端原先只能注入静态能力值，插件 RPC 在该面拿不到连接，投影也不含让位字段。新增 `auxiliary-delegation.ts`：向同源 `/api/plugin-rpc/model-switch` 的 `capabilities` 端点读 `auxiliaryDelegation`（旧 `tools.status.auxiliaryModel` 形状保留兼容），挂载即查、Host 仍在组合时重试、组件卸载即中止。alpha 平面的闸门证明这条通道**只能**读 `capabilities`：0.4.0-alpha.1 的 `tools` 只回工具清单，不带让位状态，照原样读会让三张卡继续渲染。官方平面上三张卡（自动审查、会话命名、时间线报告）不再渲染，改为一行说明；组编辑器里对应的三行同样消失；迁移未完成时给一条黄色提示。设置投影只在新值发生变化时才覆盖实时读回——旧的单向置真会让一条过期的 `false` 把卡片重新露出来。
- **两个小的静默失效。** 兼容性探测按 `package.json` 的 `name` 校验，逐级上溯时不再把工作区或上层无关包当成目标包版本；自更新桥的别名注册表上限（16）与参数上限（32）对齐。
- **门禁。** `pnpm run check` 全绿（tsc + tsdown 构建 + **105 测试文件 / 1339 测试** + pack 闸门）。
- **无头 lab 验收（virtual / 零真实额度消耗）。** 同一份 736028B 构建（sha256 `8b3e9660…`）分别装进两个隔离 lab，用无头 Edge/CDP 各跑一次，判据统一为「叶子元素 textContent 精确匹配卡片标题」：
  - alpha 平面（`@deepseek-ai/dsh@0.4.0-alpha.1`）：让位说明条在、三张卡（自动审查 / 会话命名 / 时间线报告）不在 —— `docs/evidence/v0.24.6-alpha-delegation-gate.json`、`docs/screenshots/v0.24.6-alpha-delegated-hide.png`。
  - rc.5 平面（`@deepseek-ai/dsh@0.3.0-rc.5`）：没有说明条，三张卡照常出现 —— `docs/evidence/v0.24.6-rc5-cards-visible.json`、`docs/screenshots/v0.24.6-rc5-cards-visible.png`。
  - 判据说明：heading 判据在 rc.5 漏判（卡片标题不是 heading 元素），全文子串判据在 alpha 假阳性（说明条文本含三个任务名），两种都不用了。宿主启动必须用 `node bin.js lab --port … --no-open`：`dsh web` 等价于 `--profile web`，用错 profile 读不到本插件（本轮前半段的 404 全是这个原因）。
- **仍未验（故未打 tag、未发 npm）。** alpha 平面：计划卡拒绝端到端、短窗口压缩无 `unknown key`；rc.5 平面：三卡照常渲染 + 批准路径回归。状态见 `docs/evidence/v0.24.6-lab-gate-status.json`。
## v0.24.5

- **审查行的让位不再只看 apply 时刻。** 官方审查行（`@deepseek-ai/dsh-experimental-auto-review`）出现时，本插件先前的判定可能早于 `auxiliaryModel` 服务注册，于是占住 Auto 槽位不放，宿主上就会出现我方与官方两个审查方并存。现在在 claim 之后挂 `ctx.inject(['auxiliaryModel'])`：服务出现且判定为官方平面时，卸载 gate fiber、释放 Auto 注册（`releaseForTakeover` 只释放注册、保留 admit 回调，不动用户的 preset 选择），`held` 置 false。
- **诊断可读。** 状态投影新增 `auxiliaryModel.hookAt`：钩子第一次看到服务的时间戳；为空即表示钩子从未运行。
- **隔离验证（virtual / 零真实额度消耗）。** alpha lab 装官方审查包并启用其行：`hookAt=2026-12-24T10:04:41.489Z`、`held=false`、`tasks=["auto-review"]`、`state=official` —— 审查只由官方行持有。证据 `docs/evidence/delegation-dual-plane.json` 的 `probes.P5`。
- **一条方法论教训（写下来免得再踩）。** 上一轮复验之所以报 `held=true`，是因为部署的 tarball 是**已发布的 0.24.4 构建**而不是当次重新构建的产物；先读回部署物版本/标记，再读运行时结果，否则会把部署失误记成实现缺陷。
- **未变（已知缺口）**：官方平面上三张设置卡仍会渲染，客户端设置面拿不到运行时让位状态（见 v0.24.3 条目）。
- **门禁。** `pnpm run check` 全绿（tsc + build + 全量测试 + pack 闸门）。

## v0.24.4

- **修复 v0.24.3 的迁移只搬第一项。** 迁移用的是一个全局一次性标记，三个让位行共用它 → 第一个任务（命名）写成功后，时间线报告与自动审查被直接跳过。改为按官方设置命名空间逐项记录（`auxiliaryDelegationStatus.migrated`），每项各自迁移一次，重复调用幂等。
- **时间线报告的输出上限也交给官方行。** P4 结论是官方 `@deepseek-ai/dsh-timeline` 自带 `reportMaxTokens`（默认 4096、上限 32768）。让位时把本插件原本应用的上限写进官方 `timeline` 命名空间，避免报告长度悄悄缩回官方默认。
- **新增用例**：按命名空间各自迁移一次、重复调用不重写（`tests/auxiliary-model-compat.spec.ts` 7 项）。
- **未变（已知缺口）**：官方平面上三张设置卡仍会渲染，客户端设置面拿不到运行时让位状态；详见 v0.24.3 条目。
- **门禁。** `pnpm run check` 全绿（tsc + build + 全量测试 + pack 闸门）。

## v0.24.3

- **新版辅助模型平面出现后，本插件对命名 / 自动审查 / 时间线报告整体让位。** DSH `0.4.0-alpha.1` 新增 `ctx.auxiliaryModel`，官方自己拥有这三个任务；本插件检测到该服务后不再注册标题提供者、不再挂审查 gate、不再改写 `llm/stream`，避免同 id 双占（`AUXILIARY_TASK_CONFLICT`）与双审查。旧版宿主没有该服务，行为完全不变。
- **判据是“服务存在”，不是“任务声明齐全”。** 实装槽位行只 `registerPreference(id.slice(16))`、从不声明任务，base+web 平面 `list()` 恒为 0；按计划原定的“三任务齐全”会让让位永不触发，而该平面在 alpha 上复用官方标题调用会报 `Cannot read properties of undefined (reading 'resolve')`。任务列表只作诊断。
- **版本分流写进补丁，无需运行时改用户配置。** `cordis.patch.yml` 的 `auto-review` 与 `session-title-llm` 两条改用 `disabled: !!js "!ctx.get('auxiliaryModel')"`：旧版禁用（我方接管），新版保持启用（官方接管）。压缩仍归本插件。
- **旧值一次性迁移，边界写清。** 每个让位行只搬自己那一项到官方 `auxiliary-model-<task>` 行；失败只记 `migrationFailed`、不阻塞让位。**组内 pin 搬不过去**：那是“按组路由”语义，官方辅助模型平面没有对应概念，升级后需在官方卡里重选一次。
- **双平面实测（virtual / 零真实额度消耗）。** rc.5 平面：命名仍走本插件（探针记录 `probe-title`，零回归）；alpha 平面：`titleRouting.active=false`、时间线改写关闭、零失败，官方行接管命名。证据 `docs/evidence/delegation-dual-plane.json`。
- **rc.5 兼容声明。** 静态巡检：依赖零增删，前端两包按完整路径比对零变化，仅 `dsh-llm`/`dsh-settings` 各一处实现变化；隔离 lab 断言通过（启动、插件 RPC、会话抵达上游、切组路由、记忆蒸馏 live 段读回、设置卡无头渲染）。`dshReleases` 增 `0.3.0-rc.5`。
- **P4：官方时间线行自带 `reportMaxTokens`**（默认 4096，上限 32768），让位不丢输出上限。
- **已知缺口（如实记录）。** 官方平面上三张设置卡仍会渲染：客户端设置面注入的是静态 `RUNTIME_CAPABILITIES`，插件 RPC 在该面拿不到 `connectionRpc`，`settings/describe` 快照也不含投影字段（实测缺席）。组件侧开关已就绪，等一条客户端真能读到的通道；在此之前这些卡“可点但不生效”。
- **门禁。** `pnpm run check` 全绿（tsc + build + 全量测试 + pack 闸门）；回滚 `git revert` 本提交即回到 `v0.24.2`。

## v0.24.2

- **计划卡「到聊天中说」不再把卡片锁死。** 轮次已结束后 `conversation.cancel()` 是空操作且正常 resolve，旧 `discussPlan` 把它当成“已撤销”直接返回，官方 `user-questions` 的待答问题与卡片原样留在会话里；`settlePlanAction` 成功路径又不复位 `busy`/`operationLocked`，卡片于是永久禁用、聊天输入框回不来（切走再回来重挂载才复位，再点仍复现）。现在 `discussPlan` 在 cancel 之后仍执行撤销，只有探测到问题确已消失才跳过；`dismissal===`hide` 的命名卡先按“保持计划”结算，避免只关面板而 Host 端继续等待；卡片在“动作成功但问题仍在等待”时释放操作锁。新增 8 项 `discussPlan` 用例与 1 项计划卡回归（`tests/picker/plan-discuss.spec.ts`、`tests/picker/plan-review-card.spec.tsx`，合计 46 项通过）。
- **切换主代理供应商后组选择回到新供应商默认组。** 客户端只凭 `freshPick`（待用选择 `next` 未等于已消费 `lastUsed`）判断是否释放残留组，请求一被消费、组件重挂载或 3 秒切组窗口命中就静默丢弃；`left` 只是进程内标记，重启或热重载后磁盘上的 `sessionGroupState` 又把旧组套回会话。现在 Host 在官方 `session/event model/selection` 上自行判定离开并**持久化删除该会话条目**（`settings/sessionGroupState` 写回），钉主模型组按 `applied`/`lastUsed` 守卫，routes-only 组先看记录 home、无 home 时以会话上一请求供应商为基准（同供应商换模型仍保留）；客户端释放请求不再在忙碌窗口里丢弃，改为窗口结束后按最新设置重判一次。`sessionProviderOf` 同时接受官方 wire 视图的 `next` 字段，避免回落到旧 `requestHeader` 供应商。
- **对话框切组后记忆蒸馏路由跟着切。** 旧解析只按部署默认供应商取组，且 `memoryRouteOf` 不接收会话；`switch-group` 也不触发适配层重放，所以无论怎么切组 `dsh-prime-memory` 都停在原供应商默认组。现在切组 RPC 记录「最近一次显式切组」的会话、供应商与组名，并用它解析：显式组 > 该组记忆 pin > 供应商默认组 > 扁平记忆对；同时发出 `model-switch/memory-route-target` 事件让适配层立即重放，用户显式切组可覆盖此前非本适配器写入的链（仅该一次重放，后台重放仍保留“用户自设不动”的保护）。`dsh-prime-memory` 只有一条全局 live 路由，多会话并行时以最后切换者为准——分组说明文案已如实改写（中英）。
- **隔离 lab 验收（virtual / 零真实额度消耗）。** 独立 lab：DSH `0.2.2-rc.5` + `dsh-prime-memory@0.29.9` + 本版 `0.24.2`，全部供应商指向本地 `route-probe`（`127.0.0.1:4719`，假凭据）。记忆路由实测通过（`rpc-2026-12-23T06-59-20-080Z.json` `pass:true`）：切到 `deep` 组后内存插件自身 live 段读回 `distillProvider=apigoto`、`distillModel=memory-deep`、`replays=1`；切回默认组读回 `memory-default`。真正无头 Edge/CDP 打开 `模型切换` 面板，渲染出全局组 `Deep/Free/Gate`、`新建组` 与「按供应商默认组」卡并截图落盘（`ui-settings-2026-12-23T07-06-59-966Z.png`，报告 `ui-2026-12-23T07-06-59-966Z.json`）。
- **本轮未自动化的两项，如实记录。** rc.5 的 `session/prompt` 对本轮尝试的几种载荷均报边界校验失败，故“真一轮会话后切供应商触发持久化释放”只由 Host 状态机测试覆盖（3 项新用例），未取得 live 轮次证据；计划卡 UI 点击同理——lab 外壳没有可达的计划模式开关，`exit_plan_mode` 未注册即无法挂卡，该路径由 46 项组件/单元测试覆盖。两项都未冒充为端到端验收；仓库内摘要见 [docs/evidence/v0.24.2-lab.json](docs/evidence/v0.24.2-lab.json)。
- **门禁。** `pnpm run check` 全绿：**101 测试文件 / 1291 测试** + pack 闸门（`dsh-model-switch-0.24.2.tgz`）。回滚 `git revert` 本提交即回到 `0.24.1`；未改 DSH Core、未改桌面 profile，插件升降级仍由用户通过插件管理器完成。

## v0.24.1

- **0.2.2-rc.5 插件管理器自更新不再把旧物理路径留给 HMR。** rc.5 的 `updateBundle` 先发 `plugin-manager/operation reason=remove`，此时旧插件仍加载；随后的 `install` 事件发出时旧桥接代码已被卸载。pnpm 完成换版后删除旧 virtual-store 目录，HMR 再按该绝对路径导入 10 个入口，于是全部 `ENOENT` 并把一次成功安装判成失败。新增独立 Host 行 `model-switch-hot-update-bridge`（`dsh-model-switch/hot-update-bridge`）：在 `remove` 开始、模块仍存活时武装独立子进程，跨越插件卸载继续监视 profile 的包链接；目标版本稳定后，若旧物理路径已被 pnpm 删除，就建立指向新包目录的 junction，旧 Loader 路径由此继续解析到新代码。子进程不跟随任意 symlink，不删除任何真实旧目录，超时窗口有限；正常停止或更新超时则拒绝操作并在状态文件写明确原因。
- **两处 rc.5 真机教训已固化为测试。** 初版只监听 `install`，但在 rc.5 永远收不到该事件；Loader 行的 `baseUrl` 也常是 profile 根而不是包根，曾被误判为“真实旧目录仍存在”而拒绝修复。现在目标从桥接模块自身的 `import.meta.url` 和带 `dsh-model-switch` `package.json` 的候选目录解析物理根；低于旧版本的已安装版本按官方回滚处理并清理本次别名，不再误记成一次降级更新。新增 8 项桥接状态机、链接替换、真实目录拒绝与回滚测试。
- **隔离 rc.5 无头验收（virtual / 零真实额度消耗）。** 独立 profile 从 `0.4.84` 的同一 HMR 失效背景起步，再用本版 `0.24.0 → 0.24.1` 验证：真正无头 Edge/CDP 点击「更新到 0.24.1」并确认后，界面显示「已更新到 0.24.1」「新版本已开始运行」，插件管理器返回 `application: applied`、`warnings: []`，10 个组件全部 `running`；桥接状态为 `alias-created`，旧 virtual-store 路径已成为指向 `0.24.1` 的 junction。故意在目标包注入导入错误的回滚测试返回 restore `application: applied`，旧真实目录未被触碰。仓库内摘要见 [docs/evidence/v0.24.1-rc5-hot-update.json](docs/evidence/v0.24.1-rc5-hot-update.json)；原始截图与结果留档在隔离 lab：`evidence/ui-update-before.png`、`evidence/ui-update-after.png`、`evidence/update-result-0.24.1.json`、`evidence/update-result-0.24.2.json` 与 `evidence/bootstrap2-result.json`。
- **工程：pnpm 12 设置迁移。** `package.json` 顶层的 `pnpm.overrides` 已不再被 pnpm 读取；90 条开发覆盖迁到 `pnpm-workspace.yaml` 的 `overrides`，消除 pack/typecheck 警告并保持原有版本钉死。
- **限制。** 本修复只处理插件自身更新期间的旧路径失效；profile 内其它插件的既有激活失败仍可能让 rc.5 管理器把整次更新判为失败并回滚（隔离验收中复制 profile 的官方 preset 行即属此类，已单独禁用后验证）。桥接不是通用插件更新器，也不修改 DSH Core。0.3.0-rc.4 隔离回归中本包安装为 `applied`、10 行 active、无桥接状态文件，普通会话创建与 Model Switch 能力 RPC 均正常。

## v0.23.0

- **PTC 计划审阅跨 `run_code` 超时保留。** 新增独立 Host 行 `model-switch-plan-review`（`dsh-model-switch/plan-review-retention`），只用公开 `tools/execute`、`tools/post-execute`、`user-questions/request`、`agent/pre-step`、`planMode.set` 与 Agent steer/followup。嵌套 `exit_plan_mode` 先向程序返回明确的非批准/非拒绝 pending 确认并让 PTC 子派发收敛；官方原提问继续存活。下一次模型步骤注入一次“计划已交给用户审阅、不要重复提交”的 `plugin:model-switch` 上下文；重复调用返回 `PLAN_REVIEW_PENDING` 工具错误，不创建第二张卡、不替换或取消第一张卡。批准走公开 `planMode.set(false)` 并唤醒模型执行；拒绝保留计划模式并把真实反馈交回修订。迟到清理失败不会吞掉已观察到的决定。状态仅保存在内存，不跨 Host 重启持久化。
- **诊断与兼容。** capabilities `diagnostics.planReviewRetention` 只保留计数器及最近 16 条无计划正文/反馈正文的 `{at,sessionId,parentCallId,outcome,detail?}`。同装 `dsh-plan-strict@0.1.11` 不修改另一插件、不注册 pre-execute 硬拦截；本功能在保留审阅期间自行投递一次批准或拒绝 notice，不触发 strict 的第二条批准通知。新增 10 项状态机/公开事件管线测试。
- **rc.4 隔离运行时验收（virtual / 零真实额度消耗）。** 独立 lab 使用本地 route-probe 假端点、独立 profile、真正无头 Edge/CDP；证据见 [docs/evidence/v0.23.0-plan-review-summary.json](docs/evidence/v0.23.0-plan-review-summary.json)。真实 PTC `run_code` 5000ms 超时后诊断仍 `pending=1`，无头页面保留官方计划卡和反馈输入框；真实鼠标点“确认执行”后 `approved=1, pending=0` 且下一次主模型请求含批准续行上下文；点“拒绝”后 `rejected=1, pending=0` 且主模型收到保持计划模式的通知（该次为空反馈，带反馈文本由单测覆盖）；待审时程序内第二次提交被拒、`blocked=1`、第一张卡仍未结束。同装 strict 的批准与拒绝各重跑通过，宿主无加载错误，无 strict 重复批准消息。截图与原始记录留档在隔离 lab 的 `plan-review-lab/evidence`（`timeout.json`、`approve.json`、`approve-card.png`、`reject.json`、`duplicate.json`）。

## v0.22.5

- **时间线脉络报告不再按主代理模型整理，跟随所属会话的组路由。** 真机 `0.22.3` 的目标会话 `f4439` 共 27 次 `plugin:timeline/request` 的 provider/model 都与同轮主请求一致（`open-design/deepseek-v4.1-flash-1214` 20 次、`magpie/group/deepseek-flash` 7 次），连供应商默认报告目标也从未实际生效。两处缺陷叠加：旧 `timeline-report-shadow.ts` 在 `llm.prepareCall` 的过早上游改 pair，并把 `sessionId` 写死为 `undefined`，看不到稍后才出现在请求上的 `purpose:'timeline-report'` 与所属会话；它又依赖私有 Loader entry 上下文，真机派发根本没有被改写。现在只在官方公开 `llm/stream` waterfall 处理完整报告请求：读取实时设置、按「全局组 > 供应商默认组 > 部署级」解析，经官方 `prepareCall` 校验目标控制后派发；普通对话直接透传，目标准备失败按设计保留原 dispatch 以免丢报告。旧影子层与私有上下文测试整体删除。
- **routes-only 报告归属与 `diagnostics.timelineReportRouting`。** stored routes-only 组现在与其它能力共用 `routesOnlyGroupApplies` 供应商门槛，换供应商后的陈旧 home 不再授权旧报告组。诊断记录 active、观测/改道/跳过计数与最近最多 16 条 `{at,sessionId,from,to?,outcome,detail?}`；`prepare-failed` 只留截断到 240 字的目标准备原因，不存 prompt、消息或响应。成功改道写一行 Host 日志，目标拒绝控制参数时警告标明原路由与目标。注意官方 rc.4 的 `plugin:timeline/request` 是准备阶段日志，修复后仍可能记主路由；实际派发以供应商请求记录、`diagnostics.timelineReportRouting` 与最终报告为准。
- **rc.4 虚拟运行时验收（virtual / 零真实额度消耗）。** 隔离 rc.4 lab 使用 `0.22.5` 工件与本地 `route-probe` 假端点：主模型 `apigoto/gpt-6.1-sol`，供应商默认报告 `ark/deepseek-v4-1-flash-260910`，routes-only `free-01_1m` 的报告 `ark/ark-code-latest`，三层互异。官方 60 秒模型报告要求工具活动计数与运行中的 Agent，探针在虚拟主模型上回放一次 `timeline_read` 后保持 80 秒延迟。最终 `rc4-lab-timeline/evidence/probe-0225-timeline.json` `pass:true`：会话 A 实际请求只落 `ark-code-latest`（8192，虚拟 `timeline-report` JSON），最终报告 `source:model`；会话 B 无组状态，实际落 `ark/deepseek-v4-1-flash-260910`，最终 `source:model`；诊断分别 `routed`。HTTP 记录同目录 `probe-0225-timeline-route-probe.jsonl`。探针演进中也实证了官方 `no-activity` 不调用模型，以及目标未声明 `off` effort 时 `prepare-failed` 回退主路由，故虚拟目标声明了对应能力；不支持控制的真实目标仍会按设计回退。
- **标题命名不再从显式全局组路由静默回落到主代理模型。** 另一台设备的 npm 最新正式插件 `0.22.4` 与本仓库 `HEAD` 标题代码一致；隔离官方 `0.2.2-rc.5` lab（本地假端点、virtual / 零真实额度）确认官方标题 provider API、`request.route`、`llm/stream` 与自定义接管均可用：修复前新鲜配置的完整组首轮/第二轮落组目标 `deepseek-flash`，routes-only 跨供应商目标落 `ark-code-latest`，因此没有把用户设备上的具体一次失败冒充为已完整复现。**确认的缺陷是失败语义**：旧候选链把组、部署、官方策略、会话主路由全部串行尝试，高优先级组目标一旦不可用就会继续到较低层，最终可能使用主模型；旧宿主只报底层 provider 时也没有用已存完整组的 canonical main provider 认回组。
- **标题路由修复与 `diagnostics.titleRouting`。** `resolveTitleRoute` 现在选中第一个显式标题层即唯一目标：组 pin > 部署级 > 官方行策略 > 未配置时跟随会话；组目标失败或输出预算加宽后仍失败，不再尝试其它层或主模型，抛出后由官方保留确定性标题。`titleGroupRouteOf` 同时接受 `ms-<groupId>` 与「存储的完整组 main.provider 等于观察到的真实底层 provider」，陈旧跨供应商状态仍无效。诊断 active、观测/成功/失败计数，最近最多 16 条 `{at,sessionId,main,source,groupId?,to?,outcome,detail?}`；不含系统提示、消息、标题正文。rc.5 修复后证据在 `rc5-title-lab/evidence/`：`post-fix-full-second.json` 完整组两轮标题均落 `deepseek-flash`，`post-fix-routes-ark.json` routes-only 落 `ark-code-latest`，`post-fix-fail-closed.json` 故意缺失目标诊断 `failed`/`no such adapter`、HTTP 无任何 64-token 标题请求且最终 `source.kind=fallback`。请求记录对应 `title-after-route-probe.jsonl`。升级后若仍见异常标题，先读 `diagnostics.titleRouting.last` 的 `source/outcome/detail`；失败的显式目标会保留回退标题，不再改花主模型额度。
- **区分可见 agent 浏览器与真正无头验收。** 用户纠正：`bcdp_*` / `dsh-browser-cdp` 是可见 agent 浏览器，不是无头浏览器；`AGENTS.md` 已改，禁止把它记作无头证据或替代发布闸门。本次 `bcdp_help` 报 `backend=none`，改用 `--headless=new --disable-gpu` 的无界面 Edge/CDP。`rc4-lab-timeline/evidence/acceptance-0225-headless.json` `pass:true`：设置页渲染全局配置组、会话命名与时间线报告，展开时间线卡后实际显示「报告输出上限」、帮助说明与 8192/16384 选择，无原始 `??`；诊断含两个路由域的 active 状态。截图 `ui-0225-model-switch-top.png`、`ui-0225-report-budget.png`（均已目检）。
- **测试与回滚。** `tests/timeline-report-stream.spec.ts` 用真实 Cordis waterfall 复现旧真机形状、普通/默认组/无路由/失败回退/诊断有界等；`tests/session-title.spec.ts` 更新为单层独占并覆盖 rc.5 风格底层 provider 认组与失败不回落。最终门禁结果：``pnpm run check` 全绿，**98 测试文件 / 1255 测试** + pack 闸门；`pack:check` 通过 `dsh-model-switch-0.22.5.tgz``。回滚 `git revert` 本次提交即可回到 `0.22.4`；未改官方包、未改桌面 profile，插件升降级仍由用户通过插件管理器完成。
## v0.22.4

- **手动 `/compact` 与自动压缩使用同一个组摘要路由**：rc.4 隔离 lab 复现了用户报告的分叉——同一 routes-only 组的会话自动压缩落盘 `ark/ark-code-latest`，手动 `/compact` 却落盘挂载期扁平对 `apigoto/probe-memory`。只读诊断确认 `compactNow` 包装已执行且算出了组路由，但 preset realm 中官方引擎的 `this.ctx.llm` 不是本插件行构建的代理，ALS 与按会话显式绑定都到不了它的 stream。修复落在官方文档指定的唯一子类钩子 `summarize`：手动调用期间以 `Object.create(真实实例)` 建立一次性作用域，只覆写该次调用的 `summarizationProvider/summarizationModel`（及手动/重试输出上限），经 `Reflect` 调用官方实现；`this.config`、`answeredRoute` 与其他自动调用看到的实例保持不变。自动路径继续走既有 `compactionLlm` 代理与按会话解析；`compactionDiagnostics` 记录挂载服务是否带包装标记、包装 `compactNow` 调用数及最近路由，`presetBridgeDiagnostics` 记录预设桥接次数，只读经 `diagnostics` 端点读取。
- **切换主模型供应商后组选择器立即回到新供应商默认组**：客户端 `releaseStale` 判断 routes-only 组跨供应商应释放，却只发 `{sessionId}`，Host `releaseStoredGroup` 对 routes-only 无条件 `kept`。现在共享 `routesOnlyGroupApplies`：routes-only 组只对自己的 `homeProvider` 生效，空 home/provider 保持；`sessionGroupOf`、`activeGroupId`、`session/event` 守卫与此一致，供应商一变旧组不再提供任何能力路由，回落到新供应商默认组/部署路由。`release-group` 增加可选 `provider`，Host 仅在非空、非孪生路由且与 home 不同时删除该会话条目；缺 provider 的旧客户端、同供应商换模型、钉主模型组行为保持兼容。设置存储形状未变。
- **刚选完模型/换供应商时不再拿旧请求头的 provider 给新模型定价**：`answerConfigGroupView` 改用 `sessionProviderOf` 同源顺序——投影 `pending` > `lastUsed` > 请求上下文 > 请求头 > 调用方提示，`requestContext` 与 `requestHeader` 各自容错；新供应商的新默认行立即可见、不再继续标旧组活动。
- **重复点击组选择器时有效窗口数字稳定**：`GroupSwitcher` 把待生效选择与已消费选择分开，`provider = pending.provider || lastUsed.provider`、`model = pending.model || lastUsed.model` 作为加载、本地视图、定价与 `routeKey` 的唯一口径；挂载、展开、选组后刷新一律传这个 provider，不再在投影新供应商与 Host 旧 header 回显之间交替。`next` 被消费后仍用 `lastUsed` 的完整 pair，进组 home 也优先取完整且非孪生的投影选择（含 `lastUsed` 回落）。真实换路由仍不继承旧读数。
- 测试：`pnpm run check` 全绿——**99 文件 / 1261 测试** + pack 闸门。新增/更新 routes-only 供应商适用性、sessionGroupOf 回落、activeGroupId 门槛、pending 优先于旧 header、Host 跨供应商释放与兼容保持、客户端 release 载荷、重复点击 stale header 不丢读数、`next` 空时用 lastUsed、消费后记录 home、官方 `summarize` 钩子在“裸 llm、无代理”下仍改写路由且不修改共享 config 等用例。
- 无头 lab 与运行时验收（rc.4 隔离平面、`dsh-model-switch@0.22.4`、本地 `route-probe` 虚拟端点、假 key、**virtual / 零真实额度**）：
  - 路由/压缩：`D:/dsh-artifacts/rc4-lab/evidence/probe-0224-routing.json` `pass:true`，请求记录 `D:/dsh-artifacts/rc4-lab/evidence/probe-0224-routing-route-probe.jsonl`。默认组手动压缩实际请求与 `compaction/summary` 均为 `apigoto/deepseek-flash`（65,536）；切到 routes-only `free-01_1m`（`homeProvider=apigoto`、组压缩 `ark/ark-code-latest`）后手动压缩只有 `ark/ark-code-latest` 请求、落盘 `provider=ark, model=ark-code-latest`；自动压力压缩首轮落盘同为 `ark/ark-code-latest`（`shadowedTokenCount=26661`，对应 `compaction/end.error=null`）。虚拟 `ok` 回复仅 103 token，自动路径随后再次尝试压缩已被缩小的检查点被官方 shrink 守卫拒绝，属于官方防膨胀行为，不是摘要路由失败。运行诊断 `mountsOwned=38, mountsUnwrapped=0, manualCalls=3`，最近手动路由 `ark/deepseek-v4-1-flash-260910`。
  - 换供应商：新会话先落在 `free-01_1m`，官方 `session/selectModel` 改主模型到 `ark/ark-code-latest` 后 `groups` 即返回 `provider=ark, activeId=''`；`release-group {sessionId, provider:'ark'}` 返回 `released`，隔离 profile 补丁中该会话条目被删除，重读仍为新供应商默认行；其后的手动压缩落盘并实际请求 `ark/deepseek-v4-1-flash-260910`（新供应商默认组压缩路由），未再落到旧组 `ark/ark-code-latest`。
  - 读数组件（无头 Edge）：`D:/dsh-artifacts/rc4-lab/evidence/probe-v0224.json` `pass:true`——空白新会话在发消息前显示「默认（供应商默认组） 1M」，14 次真实鼠标快速点击采样缺失 `0`，最终仍为 1M；发送虚拟消息后读数保留。截图 `D:/dsh-artifacts/rc4-lab/evidence/probe-v0224-blank.png`。
  - 设置卡与核心行为（无头 Edge）：`D:/dsh-artifacts/rc4-lab/evidence/probe-0224-core.json` `pass:true`——配置组设置面板渲染阈值说明、无原始 `??`，新建组行等宽且表单提示/取消正常；缺 provider 的旧客户端释放 routes-only 组仍 `kept`，钉主模型组仍 `released`。设置卡截图 `D:/dsh-artifacts/rc4-lab/evidence/probe-rc4-core-panel.png`，新建组截图 `D:/dsh-artifacts/rc4-lab/evidence/probe-rc4-core-create.png`。
- 证据边界：真实桌面 UU 会话日志仅证明手动 `/compact` 曾发往 OpenDesign、自动落一组；具体“preset realm 的引擎 ctx 未经过代理”的根因由本次 rc.4 lab 的裸 `ctx.llm` 复现与诊断计数确认。此次未改桌面 profile，桌面插件升级由用户通过插件管理器完成；回滚 `git revert` 本次提交即可回到 0.22.3 行为，不涉及设置数据迁移。

## v0.22.3

- **未创建任何全局组时也显示配置组选择器**：`GroupSwitcher` 不再因只有默认行而返回 `null`；触发按钮显示「默认（供应商默认组）」，菜单只有默认一项；`loadLocal` 零组时同样返回默认行，因此首次客户端渲染即可出现，不依赖 Host RPC 先回答。`PlanReviewCard` 内组选择器保持不变。
- **零全局组时模型目录投影完全透传**：`installModelDirectoryProjection` 在 `configGroups` 为空时对官方 `ModelDirectory` 的 `getSnapshot()` 返回原状态引用、`load()`/`select()` 原样转发，仅在至少存在一个有效全局组时才隐藏孪生路由、改写 provider 与映射同源选择。这是针对旧宿主 DSH 0.2.2-rc.5 上「模型选择器点其他模型卡住」的防御性加固；隔离 lab 在单插件及多插件旧 profile 均未能复现该现象，因此不宣称已定位真实旧宿主上的唯一根因。
- 测试：新增零组透传、保存首个组后启用投影、零组本地默认行视图、单组仍渲染等用例；`pnpm run check` 全绿——**99 文件 / 1249 测试** + pack 闸门。
- 无头 lab 验收（virtual / 零真实额度）：
  - rc.5 隔离平面（DSH 0.2.2-rc.5、0.22.3 工件）：`D:/dsh-artifacts/oldhost-update-diag/evidence/ms-diag-0223-release-report.json`——零全局组时切换器显示「默认（供应商默认组）」且菜单仅默认一项；官方模型选择器由 `ark-code-latest` 切到 `gpt-6.1-sol`，发送虚拟消息后探针下一轮记录模型 `gpt-6.1-sol`，无 console 异常。新建全局组无需刷新即出现在菜单、进组后座位显示源模型的补充冒烟见 `D:/dsh-artifacts/oldhost-update-diag/evidence/ms-diag-0223-final2-console.log`。
  - rc.3 隔离平面（DSH 0.3.0-rc.3、0.22.3 工件）：`D:/dsh-artifacts/rc3-0-lab/evidence/probe-v0223.json` `pass:true`——零组选择器显示「默认（供应商默认组） 1M」、连续 14 次真实点击数字不消失、首条虚拟消息后读数保留，探针记录模型 `deepseek-flash`/`mimo-v2.6-flash`/`gpt-6.1-sol`。
- 回滚：`git revert` 本次提交即可回到 0.22.2 行为；不涉及设置 schema 变更。

## v0.22.2

- **空白新会话在发送首条消息前也显示配置组的上下文数字**：官方 `modelSelection` 投影对未发消息的新对话初始为 `{lastUsed:null,next:null}`，客户端因此传空 provider/model，Host 的 `effectiveContextForSession` 原本直接返回 `undefined`。现在请求与 live header 都没有完整路由时，Host 读取官方 `agentDefaultModel.currentSelection()` 的部署默认 provider/model 作为定价起点，仍按原有供应商组/能力路由计算有效窗口、触发线与预留；完整显式路由仍最优先，只给半对时不与默认模型混拼，默认服务缺席时保持原样不猜值。
- **空白会话同样享有有界重试**：`GroupSwitcher` 的 400ms/1200ms 暂缺 `effective` 重试不再要求客户端先拿到模型提示；0.22.1 的 generation 序号、取消旧请求、忽略 `undefined`、同路由保留旧读数与跨路由不继承保持不变。
- 测试：`tests/context-budget.spec.ts` 新增部署默认+供应商组收窄定价、显式完整 pair 优先、半对不混拼 3 项；`tests/client/group-switcher.spec.tsx` 新增空白投影显示数字与无 model hint 仍重试 2 项。`pnpm run check` 全绿——**99 文件 / 1245 测试** + pack 闸门。
- 无头 lab 验收（rc.3 隔离平面、`dsh-model-switch@0.22.2`、虚拟端点/假 key/零真实额度）：`D:/dsh-artifacts/rc3-0-lab/evidence/probe-v0222.json` `pass:true`——API 新建空会话（provider 为空、无 header/消息）调用 `groups` 即返回 `effectiveWindowTokens:1,000,000`、`reservedCompletionTokens:16,384`、`headroomSource:'auto'`、阈值 800,000；无头浏览器点击「新建会话」后、发送任何消息前，组选择器显示「默认（供应商默认组） 1M」且 composer 为空；同一空白对话 14 次真实鼠标快速点击读数缺失采样 0，随后从 composer 发送首条虚拟消息，触发点组选择器仍为「默认（供应商默认组） 1M」，记录器出现 `gpt-6.1-sol` 请求；截图 `probe-v0222-blank.png`。

## v0.22.1

- **prime-memory 0.34.0 在要求回环鉴权的宿主上也能写入蒸馏路由**：`readMemoryLive` / `pushMemoryRoute` 现在区分 `unauthorized`（401/403）、`absent`（404/405/无端口）与不可达，不再把鉴权拒绝当成端点不存在。插件自身 live RPC 被拒或不可用时，适配器改走宿主公开的 `settings` 表单写入 `live`（volatile 节，宿主热更新运行中引用并广播 `loader/volatile-update`，无需重启）；两条写入路径共用 `memoryRouteLivePatch` 的同一份字段形状，写后都读回 `memoryLiveMatchesRoute` 验收，只有两层都失败才按重试预算回落静态 pin。
- **保留用户意图与其他 live 开关**：修复 `chainOf` 在 `distillChain: []` 默认占位时忽略旧 `distillProvider/Model` 用户自设路由的问题；fallback 路径也先拆 `{ live }` 外壳并做同一套用户自设保护。`forms.update` 深合并只提交路由字段，实测 `distillMaxInputChars` 等无关 live 键在切换前后保持不变。
- **消除并发重放与 HMR 嵌套事务**：适配器改为单飞串行协调（`running` + 一次 rerun 标记），并把重放/退避标记交给安装时创建的 root-context pump，避免在宿主配置事务的 AsyncLocalStorage 上下文里调用 `forms.update` 触发 `HMR transactions cannot be nested`；偶发嵌套错误按普通退避重试，不再误标 `live-rejected` 或提前写静态 pin。设置卡状态新增 `live-unauthorized` / `live-absent` 文案（中英）。
- **组选择器重复点击不再让上下文数字消失**：`GroupSwitcher` 的挂载、打开菜单、切组后刷新统一走带 generation 与 `AbortController` 的 `refreshHost`，过期回包按序号丢弃；失败/取消时的 `undefined` 不再清空已有 host 视图；同一 `sessionId+provider+model` 的暂缺 `effective` 回包保留上一次有效定价并在 400ms/1200ms 有界重试，路由变化时不沿用旧读数。
- 测试：新增/更新 prime-memory 探测分类、forms 兜底载荷与读回、旧式用户路由、读回不匹配、表单异常、HMR 重试、延迟 replay 单飞；组选择器新增失败刷新、乱序回包、暂缺 `effective` 重试与跨路由不继承等组件测试。`pnpm run check` 全绿——**99 文件 / 1240 测试** + pack 闸门。
- 无头 lab 验收（rc.3 lab、`dsh-model-switch@0.22.1` + `dsh-prime-memory@0.34.0`、全虚拟端点/假 key、零真实额度）：`D:/dsh-artifacts/rc3-0-lab/evidence/probe-v0221.json` `pass:true`——初次启动经 401 回环后由 forms 写入 `apigoto/deepseek-flash`，`status.primeMemory.installed=true` 且 settings-get 读回三层链/空 distillChain/原 `distillMaxInputChars=12345`；热切到 `ark/ark-code-latest` 后 route/readback 更新、`replays=1`、虚拟记录器命中该模型，再切回后 `replays=2`、无静态 `llm:` pin、patch 稳定；14 次真实鼠标快速点击组选择器期间读数缺失采样为 0（初始与最终均为「默认（供应商默认组） 1M」），截图 `probe-v0221-ui.png`。

## v0.22.0

- **Plan Review 卡可选执行配置组**：卡片在原有执行模型 Picker 旁新增配置组下拉，复用 `groups`/`switch-group` 同一套 Host 实况与本地回退；默认行是供应商默认组；`over-threshold`/`unavailable` 行禁用并显示原因；选择主模型已固定的全局组时同步模型草稿。确认执行/设为目标与其它退出路径都先提交模型草稿、再提交组草稿，组切换失败时保留计划待审并显示错误。
- **主模型切换供应商才回退默认组**：新增 `src/group-pick-policy.ts`。routes-only 全局组在同供应商更换普通模型时保留（同供应商不调用 release-group）；切换到不同供应商时释放会话组状态回到新供应商默认组。main-pinned 组仍以其固定主模型为准，另选普通模型属于手动离开该组。Plan Review 卡内按底层供应商比较 draft，同供应商 model/effort 变化保留组选择，供应商改变重置为默认组。
- 测试：新增 `tests/group-pick-policy.spec.ts`（同供应商保留、跨供应商释放、pinned 组释放、无状态 no-op）。`pnpm run check` 全绿——**99 文件 / 1224 测试** + pack 闸门（发布后补 PlanReview 组选择 3 项组件测试：模型→组→答复调用顺序、组切换失败不批准、同供应商换模型保留/跨供应商重置，现为 **1227**）；无头 lab 0.22.0 工件回归 `D:/dsh-artifacts/rc3-lab/evidence/probe-ui-0220.json`（virtual / 零真实额度）。

## v0.21.1

- **默认免审查白名单 252 → 254（2026-12-16 用户追加放行）**：新增 `timeline_tree`（新建/选择当前会话的任务树、启动计划）与 `timeline_tasks`（增改任务、状态和完成度）。两者只写当前会话的时间线任务树，不执行 shell/文件操作；与已放行的 `todo_write`、`create_goal`、`schedule_create` 同属会话内自治类。`timeline_reply`、`schedule_edit`、`team_task_update` 及所有 shell/文件写工具保持审查。
- 来源：`timeline_tree`/`timeline_tasks` 均归 DSH 核心 `timeline` 工具组，来源解析仍指向 `https://github.com/deepseek-ai/deepseek-harness`。
- 测试：`tests/tool-allowlist.spec.ts` 数量断言 252 → 254，2026-12-16 inventory 18 → 20，新增 `timeline_tree`、`timeline_tasks` 放行与来源断言，`timeline_reply` 等仍拒绝；`docs/allowlist-2026-12-16-review.md` 同步。
- 验证：`pnpm run check` 全绿——**98 文件 / 1221 测试** + pack 闸门；无头 lab 0.21.1 工件回归 `D:/dsh-artifacts/rc3-lab/evidence/probe-ui-0211.json`（virtual / 零真实额度）。桌面已保存名单需用户用「恢复推荐」或手动追加生效。

## v0.21.0

- **免审查白名单 234 → 252（2026-12-16 用户逐项批准）**：新增 `get_semantic_citations`、`get_semantic_references`、`search_biorxiv`、`download_biorxiv`、`read_biorxiv_paper`、`search_medrxiv`、`download_medrxiv`、`read_medrxiv_paper`（AI4Scholar/BioRxiv/MedRxiv 只读与下载）；`dshm_search`、`dshm_list`（dsh-m 只读）；`timeline_pull`、`timeline_read`（时间线只读；`timeline_tree`/`timeline_tasks`/`timeline_reply` 仍审查）；`video_index`、`video_danmaku`；官方腾讯文档连接器 `mcp__tencent-docs__load_tools`；以及用户明确放行的 `auto_cite`、`sci_draw`（耗 credits/生成输出）与 `dsh_feedback`（外发反馈）。
- 来源归属补齐：新增 `dsh-m`、`dsh-mobile-plugin`、MCP `tencent-docs`（官方 deepseek-harness 仓库）到 `SOURCE_CATALOG`，`timeline_*` 归 DSH 核心；`todo_write` 是旧 official todo-list 工具，本就已在白名单，当前注册表没有 `todo_read`/`todo_list` 之类的其它旧 todo 工具。
- 测试：`tests/tool-allowlist.spec.ts` 数量断言 234 → 252，新增 18 项放行、时间线/插件管理写入类保持审查、来源归属断言；`pnpm run check` 全绿——**98 文件 / 1221 测试** + pack 闸门。
- 验证：无头 lab 0.21.0 工件回归 `D:/dsh-artifacts/rc3-lab/evidence/probe-ui-0210.json`（virtual / 零真实额度）；桌面已保存的旧名单仍需用户用「恢复推荐」或手动追加生效。

## v0.20.0

- **手动 `/compact` 走配置组压缩路由与摘要上限**：`sessionBoundEngine` 现同时包装官方 `compactNow`（不改官方选段/阈值/retain 规则），用本次 agent 自己的 session 直接解析配置组压缩路由，并通过 ALS 覆盖 `compactionLlm.stream` 的摘要 provider/model；手动摘要也受 `compactionMaxTokens` 钉住上限约束（默认仍 65,536）。修复 0.19.0 桌面日志中手动压缩摘要实际落在主回答模型 `magpie/group/free-200k` 的问题。测试见 `tests/compaction.spec.ts` manual override 用例。
- **诚实的压缩前后反馈**：`compactNow` 调用前后用官方 `ctx.tokenMeter.measure` 取快照，host 日志输出 `route`、`maxTokens`、`before/after`、`added/removed`、`systemFloor`、`newestRetained`；不改官方命令回执。文档说明手动压缩后为何仍有系统提示词地板（本会话 node0 68,616 启发式 tokens，run_code 单块 208,640 字符）以及 dsh-context 页脚 74% 与官方 tokenMeter 41.7% 的口径差异。
- **切换近期未用会话自动加载上下文数字**：`groups` RPC 现在接受投影的 `model`（与 `provider` 一起优先于可能尚未就绪的 live session header），`GroupSwitcher` 把 `nextModel/lastModel` 随首次加载与菜单刷新传给 Host，并在 effective 暂缺时自动做 400ms/1200ms 两次有界重试；无需再点一下组选择器。`context-budget` 的 `effectiveContextForSession` 在无 live session 时也能定价。新增 dormant 投影单测。
- **窗口建议**：当前 PTC 系统提示词下 200K 窗口空会话即约 40%，自动压缩后常在 60%+；建议至少 400–500K（500K 起舒适，960K 很宽裕），详见 README。
- **验证**：`pnpm run check` 全绿——**98 文件 / 1219 测试** + pack 闸门（0.19.0 为 1217）；无头 lab 0.20.0 工件回归记录见 `D:/dsh-artifacts/rc3-lab/evidence/probe-ui-0200.json`（virtual / 零真实额度）。

## v0.19.0

- **自动动态压缩预留（`compactionAutoHeadroom`）**：压缩阈值卡新增「自动预留」。按当前会话有效窗口 W_eff 与主模型输出预留 O 计算 `H_auto = clamp(floor((1−r)W_eff) − O, 1024, 65536)`、`T_auto = floor(min(rW_eff, W_eff−O−H_auto))`，在还能达到 80% 触发线时取最大预留（200k/O32768 → H=7,232、T=160,000；960k → H=65,536、T=768,000）；输出预留挤占 20% 时退到 1,024 并如实显示百分比。摘要输出上限不随自动预留缩小；关闭时保持旧行为。
- **按会话实时生效**：`sessionBoundEngine` 在每次 `compactIfNeeded` 前用压缩引擎同源的 shadow `resolveModelInfo` 读取 W_eff/O，只对本次调用临时提供调整后的 config（AsyncLocalStorage；冻结基底不改、不同会话不串）。twin 路由的容量/切换阻断也使用同一 auto 计算。
- **有效窗口与真实阈值实况**：`groups` RPC 新增 `effective`（`planEffectiveContext`）：原生窗口、有效窗口、是否收窄、输出预留、预留来源（official/manual/auto）、触发线及百分比。输入框旁配置组切换器的当前行显示有效窗口/触发线/预留来源，routes-only 组也能看到 960k。
- **修正阈值卡显示**：摘要上限空白时显示与实际钉住值一致的 65,536（此前显示为 headroom 32,768 而引擎实际 maxTokens=65,536）；「跟随预留」标签改为「官方默认 65536」。
- **dsh-context 边界**：第三方 `dsh-context@0.95.3` 从原始 `request/context` 取窗口并写死 65,536；本插件不改它，其 1,048,000 与旧阈值不代表压缩引擎实际值。原因与上游建议记入 `docs/seam-gap.md` 与 README。
- **验证**：`pnpm run check` 全绿——97 文件 / **1214** 测试 + pack 闸门（0.18.2 为 97/1205）。新增 9 项：auto/effective 纯函数 5、sessionBoundEngine 动态配置 2、client 视图契约 2。 发布后补 Host 侧 `effectiveContextForSession` 单测 3 项（有效窗口 1,048,000→960,000、manual/auto 阈值与 sync 关闭分支），全量现为 **1217** 通过。
## v0.18.2

- **修掉压缩阈值说明里的 `??`。** 说明文字原样搬了 JS 空值合并运算符（「官方规则是 maxTokens ?? headroomTokens」），界面上就是两个问号。改成「摘要输出上限留空时，官方直接拿这里的压缩预留当上限，所以只改预留会把摘要一起压小，建议单独填上（如 16384）」，英文同步；测试新增一条：zh / en 字典的所有字符串值都不得包含 `??`。
- **全局配置组卡片的「新建组」不再是一个孤零零的小胶囊。** 改为列表末尾的一整行添加行（与组行同宽同高、虚线边框、左侧加号），点开后原地换成有边框的创建面板：两个字段放进 `.formGrid`、错误行与组 ID 提示都在面板里、右下角「取消 / 创建」；「取消」会关闭面板并清空键入内容。组 ID 提示不再常驻列表下方。空态也使用同一条添加行。
- **顺带修掉组卡片输入框的样式缺失。** 这些文本框只挂了修饰类 `.textInput`、没挂基础类 `.input`，渲染成浏览器原生细线输入框；新建面板与组编辑器里的 6 个输入框都补上 `.input`，与页面其它输入框一致。
- **修掉「选了组、切出对话再切回就回退默认组」。** 根因：只换能力路由的组（不固定主模型，如 `free-01_1m`）本来就不改会话的模型选择，provider 仍是普通供应商；但切换器每次**重新挂载**都按「pending 的新主模型 ≠ lastUsed」调用 `release-group`，而宿主 `releaseStoredGroup` 无条件删除存储状态。未发消息时 pending 一直是新选的主模型，所以每次切回对话都会触发；发过消息后 lastUsed 追平 next 就不再触发。修复：宿主 `releaseStoredGroup` 对「存在且不钉主模型」的组返回新的 `kept` 状态、不写设置、不标记离开；客户端 `releaseStale` 先看本地快照，对这类组直接跳过（含离线回落）。宿主 `session/event` 守卫原本已有同一规则，这次让释放路径对齐。
  - **保留的行为**：钉了主模型的组，用户在官方模型座位改选普通模型时仍会释放该组；从切换器点「默认（供应商默认组）」仍能退出任何组。
- **验证**：`pnpm run check` 全绿——97 文件 / **1205** 测试 + pack 闸门（0.18.1 为 97/1197）。新增 8 项：列表/创建面板 3 项、文案 1 项、宿主释放 2 项、客户端释放 2 项。
- **发布前无头 lab 验收（硬闸门，virtual / 零真实额度）**：`D:/dsh-artifacts/rc3-lab/probe-ui-0182.mjs`（0.18.2 工件、rc.2 lab）`pass: true`：`release-group` 对只换能力路由的组返回 `kept`、`groups.activeId` 仍为 `free-01_1m`；钉主模型组对照返回 `released` 并落到默认；面板内不再出现 `??`；添加入口与组行同宽（850px = 850px）且位于同一列表内；点「新建组」出现提示与创建面板、点「取消」提示消失且入口回来。截图 `probe-ui-0182-panel.png`、`probe-ui-0182-create.png`；记录 `probe-ui-0182.json`。
- **补测：pending 新主模型未发消息的浏览器端到端（2026-12-16，virtual / 零真实额度）**：`D:/dsh-artifacts/rc3-lab/probe-e2e-pending-remount.mjs` 同一脚本对两版工件对照（只补验收证据，无源码改动）。
  - **0.18.1（复现）**：无头 lab 打开一个全新的「新会话」（`lastUsed: null`）→ 官方 `session/selectModel` 选 `apigoto/gpt-6.1-sol`（`next` 已更新、未发消息）→ 在切换器菜单点选只换能力路由的组 `E2E Free`，此时切换器显示 `E2E Free`、宿主 `groups.activeId = free-01_1m` → 点侧栏「插件」离开（切换器组件卸载）→ 点会话行「新会话」回来：切换器变回 `默认（供应商默认组）`、`activeId` 为空，而投影仍是 `lastUsed: null, next: gpt-6.1-sol`。`reproduced: true`、`pass: false`，证据 `probe-e2e-pending-0181.json`、`probe-e2e-pending-0181-after-return.png`。
  - **0.18.2（修复）**：同流程选 `apigoto/mimo-v2.6-pro`（`next` 已更新、未发消息，`freshPickVerified: true`）→ 同组点选后 `activeId = free-01_1m` → 「插件」离开再点「新会话」回来：切换器仍为 `E2E Free`、宿主 `activeId = free-01_1m`，投影仍是 `lastUsed: null, next: mimo-v2.6-pro`（pending 未被消费）。`pass: true`，证据 `probe-e2e-pending-0182.json`、`probe-e2e-pending-0182-after-return.png`。
- **回滚**：`git revert` 本次提交即可回到 0.18.1 行为；`GroupReleaseStatus` 只新增 `kept` 枚举值，无设置 schema 变更。
## v0.18.1

- **压缩引擎重挂从「猜测」变成「可测」。** 新增模块级挂载遥测 `compactionMountTelemetry`（`src/compaction.ts`）与 `status.compaction`（`mounts` / `lastMountAt`，挂在已有的 `plugin-rpc/model-switch` 响应里），并在每次真实挂载时写一行 `compaction engine mounted (#N, N ms after the previous one)`。计数放在**模块级**不是随手：一次 patch 重放会重载这一行，行内台账会从 1 重新开始，恰好把要找的东西藏起来。
- **取证结论（lab，virtual / 零真实额度）**：按计划 E1 先测再决定，结果与假设相反——
  - **重写 profile patch 不会让我们重挂**：六次改写（间隔 5s）后 `mountsGained: 0`、`churnPerWrite: 0`。「Magpie 写 patch → 行重载 → 挂载 churn」这条链**没有复现**。
  - **真正的 churn 在启动阶段**：同一份未变的配置在 boot 期间挂了 **6 次**（`mountsAtBoot: 6`，发生在任何一次改写之前）。每次挂载都会构造并激活官方引擎、处置上一个，从而取消在途压缩。
- **因此不接入冷却**：未接线的 `MOUNT_COOLDOWN_MS` / `remountDelayOf` 保持未接线。对没复现的触发条件加闸门，只会把真实的设置变更也推迟；启动期 6 次重挂另立线索（下一步要逐次比对组合出的 config 签名，六次意味着启动期出现了六份不同签名）。
- **附带**：`ReviewStatusView.compaction` 与解码器同步（`decodeReviewStatus` 现在会带出 `compaction`），设置页可据此显示挂载次数。
- **验证**：`pnpm run check` 全绿——97 文件 / **1197** 测试 + pack 闸门（0.18.0 为 96/1194）。新增 `tests/compaction-mount-telemetry.spec.ts` 3 项。
- **证据**：`D:/dsh-artifacts/rc3-lab/evidence/probe-churn-0181b.json`、`probe-churn-0181b-host.out` / `.err`。
- **回滚**：`git revert` 本次提交；遥测与状态字段都是纯增量，不填时行为与 0.18.0 完全一致。
## v0.18.0

- **时间线报告只接管路由，不再改写官方请求。** 官方时间线在自己的 `prepareCall` 回调里算报告的控制项（它的行配置 `reportReasoningEffort`，以及 `min(模型输出上限, reportMaxTokens)`），但本插件的两层改派各自又算了一遍：影子层与组路由适配器都把那个回调整个换掉，于是**官方行的输出预算对被改派的报告根本不生效**，还会把请求改写成官方从没要过的样子。现在两条路径都只换 `provider`/`model`：影子层原样透传调用方的配置器，组路由把官方已解析好的控制项原样交给服务。钉住的模型服务不了官方那套控制项时，报告**回落到自己的路由**，而不是被改写成一个「能跑」的请求。
- **「推理强度」整条删除**（部署卡、供应商默认组行、全局组路由行三处控件，以及 `timelineReportRouteOf` 的 `withEffort`、运行时两处 effort 计算）。报告该不该思考、思考多深，是官方行的设置，不是本插件的事。存储键 `timelineReportReasoningEffort` 保留但不再读写，旧配置不会丢。
- **「报告输出上限」不再藏在折叠卡里。** 卡片摘要常显「报告上限 N tokens」，宿主未上报官方行状态时也有一行兜底文案；组编辑行补一句「报告的思考强度与输出上限由官方行决定」。
- **压缩阈值可以在插件里调了：新增「压缩阈值」卡片。** 官方触发线是 `min(窗口 × 80%, 窗口 − 输出预留 − 压缩预留)`，而压缩预留是**固定 65,536**——窗口低于约 33 万时它才是真正的触发线，200k 的组因此到约 51% 就压缩。卡片提供压缩预留（65,536 官方默认 / 32,768 / 16,384 / 8,192）与摘要输出上限（留空 = 跟随预留），两个都留空即官方行为、逐字节不变。
  - **只降预留会连带压小摘要**（官方规则 `maxTokens ?? headroomTokens`），所以任一值被覆盖时摘要上限被显式钉住：优先你填的值，其次官方行自己带的值，最后官方默认 65,536。
  - **两条读路径同源**：构造引擎的那一次（`runReconcile`）与给组路由定价的那一次（`twin-adapter` 的 `officialConfig`，喂窗口徽标与「需先压缩才能切换」判定）读同一份组合。两处不同源就会出现「界面说 80%、引擎按 51% 跑」。
  - 实算：200,000 窗口、输出预留 32,768、预留 8,192 → 阈值 159,040（79.5%）；该组输出上限再压到 16,384 → 160,000（80.0%）。
- **侧栏入口改成整页，并与设置页同名。** 侧栏「模型切换」面板现在渲染**同一个** `ModelSwitchSettings`、喂**同一份**注入面（`settingsFace`），只多一个滚动容器——任何设置都不必复制，也不会出现「设置页有、侧栏没有」。设置页入口保留（官方插件页依赖它投影）。
- **修掉侧栏里那个原样的「窗口 {window}」。** 面板按钮直接渲染了带占位符的文案却没传参，而且它其实是「上下文窗口联动」开关，放在「配置组」面板里本就不合适。现在它是能力路由区的一张正式卡片（开/关两种状态都有完整文案），占位符键整体删除。
- **发布前无头 lab 验收（硬闸门，virtual / 零真实额度）**：`D:/dsh-artifacts/rc3-lab/probe-ui-0180.mjs` 在 lab 平面（0.3.0-rc.2 宿主 + 本版 0.18.0 工件，探针 4719，端口 3115）通过：
  - 侧栏行与页面标题都是「模型切换」，且面板里渲染出**整页**——压缩阈值、上下文窗口联动、全局配置组、供应商配置组四张卡同在（`panelHasThreshold/panelHasWindowSync/panelHasGlobalGroups/panelHasProviderGroups` 全 true）；
  - 设置页（官方 Settings 弹层里的同一 section）同样渲染出压缩阈值与窗口联动（`settingsHasThreshold/settingsHasWindowSync`）；
  - 时间线报告卡**折叠态**就显示预算：`报告上限 8192 tokens`；
  - 页面上不再出现未替换的 `{window}` 占位符（`bodyHasPlaceholder: false`）。
  - 证据：`D:/dsh-artifacts/rc3-lab/evidence/probe-ui-0180-panel.png`、`probe-ui-0180-settings.png`、`probe-ui-0180-host.out`。
  - **lab 抓到的真 bug**：首轮验收显示「报告上限 **0** tokens」——存储里 `maxTokens: 0` 表示「用默认 8192」（`reportMaxTokensOf` 与宿主快照都这么读），卡片却把 0 当成了字面值。已加 `reportBudgetOf` 统一解析并补断言，复跑显示 `8192 tokens`。
- **验证**：`pnpm run check` 全绿——96 文件 / **1194** 测试 + pack 闸门（0.17.1 为 95/1173）。新增 `tests/compaction-threshold.spec.ts` 10 项，`tests/settings-ui.client.spec.tsx` 新增 5 项（阈值卡、窗口联动卡、面板与整页同源），报告改派与路由解析 8 项重写为「只换模型、控制项原样」。
- **回滚**：`git revert` 本次提交即可回到 0.17.1 的「插件自算控制项」；压缩阈值两个键不填时行为与 0.17.1 完全相同，无需回滚。
## v0.17.1

- **修掉「两个 magpie 路由组只显示一个、却多出一个『上下文』选项」。** 计划卡片与输入框旁的模型选择器会把 id 末尾的 `-1m` / `-200k` 当作**上下文档位**剥离后合并成同一「家族」，于是 `group/free-1m` 与 `group/free-200k` 被当成同一个模型的两种窗口：列表里只剩一行，另一行被藏进「上下文」选择器——而它实际切换的是**另一个上游模型**（两个 magpie 路由组的后端模型集不同），选错就等于换了模型却不自知。
- **判据改为「有没有标准行」**：厂商一定同时提供不带后缀的标准 id（`gpt-5.6-sol` 与 `gpt-5.6-sol-1m`），而两个路由组各自都带后缀、没有共同的 `group/free`。因此只有「成员里存在未带后缀的标准行」时才合并成家族；整族成员全部带档位后缀的，按每个成员拆回独立模型。真实厂商的档位合并行为不变（`gpt-5.2` / `-1m`、`claude-4.6-sonnet` / `-1m` 等既有断言全绿）。
- **顺带说明「上下文」那一行的出处**：它是本插件 picker 自己的行（`src/client/picker/locales.ts` 的 `menu.context`），不是官方座位也不是第三方插件——桌面 profile 里没有任何插件注入该菜单槽位。
- **验证**：`pnpm run check` 全绿——95 文件 / **1173** 测试 + pack 闸门；`tests/picker` 21 文件 / 190 项全绿，新增 2 项（全部带后缀 → 拆开并隐藏上下文行；带标准行 → 仍合并）。
- **回滚**：`git revert` 本次提交，或把 `groupFamilies` 末尾的 `flatMap(splitWithoutStandardRow)` 改回 `families`。
## v0.17.0

- **修掉时间线报告红字 `Timeline summary did not finish normally`。** 官方时间线每次报告的输出预算是官方时间线行自己的 `reportMaxTokens`，缺省 **4096**；思考型模型的思考也计入这份预算，于是报告半截结束、官方判「没正常结束」，面板就显示这行红字。新增行 `model-switch-timeline-report-config`：经已发布的 `configEditor.edit` 接缝把该值写到 **8192**（或用户设定值），官方仍按实际模型输出上限再钳一次，所以填大不会让小模型超限；写入上限取 16384，避免把截断换成 `maxResponseBytes` 超限。
- **刻意不写 `reportReasoningEffort`。** 官方在回答模型不支持该档位时**直接抛错**（`does not support reasoning effort`），而本插件无法改派所有会话（见 `docs/seam-gap.md`），写死全局档位会打断仍在自身模型上跑的报告。推理强度保持为「改派时按目标模型能力施加」的 `prepareCall` 级控制。
- **设置卡新增「报告输出上限」**（4096 / 8192 / 12288 / 16384，默认自动取 8192），副标题显示官方行当前实际值；推理强度按该模型是否发布档位门控，无档位时禁用而不是给空列表。
- **lab 决定性复现（virtual / 零真实额度）**：官方报告模型返回 `finish_reason: length` 时逐字复现该红字（A 会话 7 请求 / 4 报告 / 3 失败）；报告请求实测带 `maxTokens=8192` 并落在钉住模型（`gemini-4-argon`）；同一模型改用 `stop` 后 3 份报告零失败。证据 `D:/dsh-artifacts/rc3-lab/evidence/timeline-budget-0170.json`。
- **探针新增 `finish` 覆盖**（`--map` 内 `finish: 'length'`），可离线复现「按输出上限截断」这一类失败；另修一条 TDZ 缺陷（`replyFinish` 曾声明在记录之后）。
- **验证**：`pnpm run check` 全绿——95 文件 / **1170** 测试 + pack 闸门（0.16.1 为 94/1155）。新增 `tests/timeline-report-config.spec.ts` 15 项、报告卡 UI 断言 2 项。
- **回滚**：删除 patch 行 `model-switch-timeline-report-config` 即恢复官方 4096 预算；代码可 `git revert` 本次提交。
## v0.16.1

- **重新发布同一份修复，让 npm 产物与源码严格一致。** 0.16.0 的首次发布是在一次 API 补推上触发的：那次推送用 `git diff -M` 取变更，把 `lib/compaction-Cosjcjwl.js → lib/compaction-IZqV6p84.js` 当成纯新增，远端树上因此**残留了旧的构建产物**（npm 上的 0.16.0 因此多带一个没有任何模块引用的孤儿 chunk；`lib/compaction.js` 只 import 新 chunk，行为不受影响）。修正树后的第二次发布被 npm 以「同版本不可重复发布」拒绝（发布闸门本身全绿：tag 校验、依赖安装、build+test+pack 闸门、OIDC 授权确认都通过，只有 publish 这一步失败）。
- **本版零行为改动**：只把版本号推进，让发布流水线从与本地完全一致的树上重新出一个包。教训已固化：走 Git Data API 补推时必须用 `--no-renames`，并校验远端 tree 哈希 == 本地 `HEAD^{tree}` 再动 ref。
- **验证**：`pnpm run check` 全绿；lab 验收沿用 0.16.0 那一轮（同一份 `src/compaction.ts`，未再改动）。
## v0.16.0

- **压缩兜底不再把「摘要不够小」变成更糟的错误。** 用户报的两次压缩失败已逐条定位（取证见 `docs/compaction-shrink-failure.md` 新增的「2026-12-15 复现」两节）：
  - **图 1（`summarization truncated at the token cap`）插件有责。** 官方引擎先拒（`summary is not smaller than the shadowed content (2245 >= 2231)`），我们的 cap 重试把 `maxTokens` 压到 `1115`，思考型模型在该预算内收不了尾，官方 `finishError` 抛 `MAX_TOKENS`，**原始拒绝被这个次生错误覆盖**。现在重试失败时**重抛原始 shrink 拒绝**，次生错误只进日志（新增 `ShrinkRetryFailure` 诊断口 + 一条 warn）。用户看到的红字回到官方原话，也不再白烧一次摘要请求的误导。
  - **图 2（`compact · This operation was aborted`）中止发起方无责，路由决策方有责。** 手动 `/compact` 走官方 `compactNow`（区间选择、信号、`ManualCompactionError` 映射都是官方），但摘要请求经本插件的 `ctx.llm` 代理被改写到 `magpie/group/free-1m`（桌面扁平 `compactProvider/compactModel` 为空，落盘 `compaction/summary` 就是 free-1m 而会话主路由是 minimax-m4）。官方 catch 表明两个 DSH 信号取消都会显示 `Compaction cancelled.`，实际是摘要流在适配器层以 `aborted` 终止——插件不重试已中止请求的行为保持不变。**残留未知只剩「Magpie 还是上游断开」**，需真机再现时看宿主日志。
- **一次压缩调用最多一次 cap 重试**（新增 `compactionRetryBudget`，由 `sessionBoundEngine` 在每次 `compactIfNeeded` 外层绑定）。此前官方压力循环在同一次调用里第二次撞上拒绝时会再发一次摘要请求；现在第二次拒绝直接按官方语义抛出。
- **cap 扣除官方框架开销**：新增 `SHRINK_RETRY_FRAMING_TOKENS = 98`（`frameSummary` 的前缀块 85 + 闭合标签块 9 + 角色框架 4，按 token-meter 固定密度实测）。新公式 `cap = floor(S × 0.5) − 98`：S=1966 → 885（旧 983），S=2231 → 1017（旧 1115）。**`cap < 256` 时不再重试**——旧版会向上钳到 256，等于必然被拒或必然截断，正是图 1 的成因之一。
- **手动 `/compact` 的接管边界现在有测试锁定**（新增 `tests/compaction-manual-route.spec.ts`，7 项）：摘要路由确实按会话 pin 改写（否则手动压缩会静默走错模型）、cap 与窗口收窄都不介入、冻结信封走拷贝、resolver 抛错时保留引擎路由、`resolveModelInfo` 透传。此前这条路径只有源码链路证明。
- **压缩取证文档补全**：`docs/compaction-shrink-failure.md` 新增 2026-12-15 两次复现的 seq 表、cap 计算、信号判定链与残留未知；`docs/seam-gap.md` 的 Automatic compaction thrash 节补记「插件侧兜底已收敛为一次且失败不恶化错误」。
- **发布前无头 lab 验收（硬闸门，virtual / 零真实额度）**：`D:/dsh-artifacts/rc3-lab/probe-compaction-0160.mjs` 在 lab 平面（0.3.0-rc.2 宿主 + 本版工件）跑真实 `/compact` 命令，`pass: true`：
  - 手动 `/compact` 经官方 `compactNow` 执行成功：`Compacted 4 history items (~2227 tokens).`；
  - 摘要请求落在**钉住的** `apigoto/probe-memory`，会话主模型是 `apigoto/gpt-6.1-sol`（`requestsOnCompactModel: 1`、`requestsOnMainModel: 0`）—— 证明手动路径的摘要路由确实由本插件改派；
  - 该请求携带**官方默认** `maxTokens: 65536`（`maxTokensSeen: [65536]`、`noShrinkCap: true`）—— 证明 0.16.0 的 shrink 兜底没有渗进手动路径，图 1 那种被压到 1115 后截断的情形不会再出现。
  - 证据：`D:/dsh-artifacts/rc3-lab/evidence/probe-compaction-0160.json`、`probe-compaction-0160.jsonl`（原始请求）、`probe-compaction-0160.out/.err`。
  - 三组形态各跑一次以排除混淆：扁平卡钉路由（通过）、组钉主模型（路由按会话 provider，符合 `sessionGroupOf` 既有语义）、组只钉能力不钉主模型（`switch: unchanged`，会话未真正进组）。
- **验证**：`pnpm run check` 全绿——94 文件 / **1155** 测试 + pack 闸门（0.15.2 为 93/1145）。压缩相关 4 个 spec 65 项全绿。
- **回滚**：`git revert` 本次提交即可；回退后回到 0.15.2 的旧 cap 公式与「重试失败抛次生错误」行为，官方策略始终未改。
## v0.15.2

- **闭合了 0.15.1 遗留的 wire 缺口：时间线报告改派首次拿到端到端请求级证据——而且不需要降级 lab 宿主。** 0.15.1 记录「端到端 wire 在本 lab 平面不可得，需降宿主或拷包」，本轮查明该结论错误：官方 timeline 行由「把它列进 profile 的 bundles」产生，lab 宿主 0.3.0-rc.2 的 CLI 自己声明了 dsh-timeline@0.3.0-rc.2，加 bundle 后该行解析到同版本、零 disabling。0.15.0/0.15.1 两次失败的真正原因是旧探针脚本从 DSH_INSTALL_DIR（桌面 app 目录）robocopy 了一份 rc.1 进 profile——那份未声明副本正是被禁用的来源。`routeBundlePlugin`（dsh-app-boot）把 bundle 行绑到 bundle 自己的包，优先于 profile 本地与 installation 作用域，这就是 bundles 路径稳的原因。
- **四级回退逐层核验（rc.2 lab，virtual / 零真实额度）**：A 组（进组会话）端到端改派成功；B/C 组受影子在 rc.2 上挂不上的限制（见后两条），D 组正确保持主模型。逐条结果见下面的 wire 证据小节。
- **首次拿到时间线报告改派的端到端 wire 证据（rc.2 lab，virtual / 零真实额度）。** 判据沿用 0.15.1 定下的口径：只认 prompt 以 `Write a Timeline report` 开头的请求，改派目标必须是其它卡都没钉的独占模型 `gemini-4-argon`。四场景各跑两个 60 秒报告窗口（每窗口 2 条报告）：
  - **A 进组会话**（全局配置组钉报告模型）：**2/2 落在 `gemini-4-argon`** —— 改派成立。
  - **B 供应商默认组** / **C 全局卡**：2/2 仍落在会话主模型。这两层都靠「未进组会话」的影子路径，而影子在 rc.2 宿主上挂不上（见下一条），属于已记录的宿主限制，不是配置失效。
  - **D 全未配置**：2/2 保持主模型 `gpt-6.1-sol` —— 零误伤，证明未配置时不会乱改派。
  - 证据：`D:/dsh-artifacts/rc3-lab/evidence/report-wire-0152h.json`（含四组逐条 `ts/model/maxTokens/prompt 头`）、`probe-report-0152h.jsonl`（原始请求 5000+ 行）、`probe-report-0152h.err`。
- **顺带修掉第二个真缺陷：进组会话的组 pin 解析不出来。** 孪生适配器把报告的 provider 解析传成组的**源 provider**（`apigoto`）而不是组路由名（`ms-<groupId>`），于是存储状态层把「有 main 模型的组」判为过期状态、直接丢掉报告 pin —— 表现就是「组里钉了报告模型却毫无作用」。改为传组路由名后 A 组立即改派成功；`tests/session-route.spec.ts` 补两条回归（twin 名可解析、源 provider 必须被过期判定拒绝）。
- **默认免审查白名单 231 → 234**（按 docs/allowlist-0.3.0-review.md 第三节执行）：新增 `list_host`（只读主机发现）、`cordis_inspect`（官方明写只读）、`document_render`（官方标 `kind: 'read'` 且并发安全，渲染只读源文档、产物落会话工作区，与 `vision_materialize` 同类；2026-12-14 用户决定放行）。`session_send_message` / `document_convert` / `document_recalculate` 保持送审；`working_directory` 条件放行保留并注明仅对 ≤0.2.2 宿主生效。桌面 profile 已保存名单与旧默认一致、不自动更新——要应用新默认请在设置卡点「恢复推荐」或手动补三条。
- **计划卡状态提示不再是红色。** 审批卡的状态行把错误和提示都画成 `state-error` 红色：「已替换本会话原有的目标」这类正常提示也会闪红。现在错误保持红色，提示（goalReplaced / 写盘降级 / 日志定位不到时的正文回退）改用次级文字色。这是对用户报告「审批通过或去聊天中说时闪一段红字」的确定性修复之一；两条操作路径上是否存在瞬时 select 拒绝仍未在 lab 复现，若真机仍见红字，把红字原文发来即可精确定位。
- **发布前无头 lab 验收（硬闸门，`bcdp_*` 在本会话不可用 → 回退无头 Edge + CDP，回退原因记录于此）**：
  - 插件详情页确认实装版本 **v0.15.2**、7 个组件全部「运行中」（截图 `evidence/ui0152-settings-page.png`）；
  - 设置面渲染：Model Switch 说明与「路由」表完整渲染（`len=17871`），含时间线报告卡（`hasReport: true`）与自动审查区（`hasAllowSection: true`）；
  - auto 预设行为：`reviewerCalls = 0`（钉住的审查模型 `deepseek-flash` 在整个探针里一次都没被调用），`behaviorPass: true`；`skippedReadOnly` 保持 0 是预期——本组合用的是仓库默认名单（无保存覆盖），计数器只在真正跳过一次调用时才动；
  - `noDisablingTimeline: true`：timeline 行不再被禁用（0.15.1 的「rc.1 被禁」已彻底消除）；`shadowArmed: false` 与上面记录的宿主限制一致，属**预期**结果而非失败。
  - 证据：`D:/dsh-artifacts/rc3-lab/evidence/report-ui-0152.json`、`ui0152-settings-page.png`、`probe-ui-0152.out/.err`。
- **文档状态同步**：`docs/allowlist-0.3.0-review.md` 标记为已执行；README 中英两版「验证层级」段改为已取得 wire 证据。
- **验证**：`pnpm run check` 全绿——93 文件 / 1140 测试 + pack 闸门（`dsh-model-switch-0.15.2.tgz`）。
- **回滚**：白名单回退 = revert 本提交；报告改派机制 0.15.0 起未变，本轮只补证据与文档。
## v0.15.1

- **更正 0.15.0 / 0.14.0 的验证声明（纯文档 + 一行诊断日志）。** 0.15.0 条目里「实测 1 次报告落在钉住的 `mimo-v2.6-flash`」这句**不成立**：那条请求是**会话命名**调用，不是时间线报告。误判有两个来源，都值得固化成规矩：① lab profile 长期钉着 `titleModel: mimo-v2.6-flash`，而命名请求的 `maxTokens` 恰好也是 4096，所以「按模型名 + maxTokens 计数」无法区分两者；② 命名 prompt 会把整段会话 JSON 嵌进消息里，所以「在 prompt 里搜用例标记文本」同样会命中。正确判据只有一条：**只认 prompt 以 `Write a Timeline report` 开头的请求，且改派目标必须是其它卡都没钉的独占模型。** 0.14.0 的组路由改派同样只由单测与源码链路证明，未经 wire 验收。
- **报告改派的端到端 wire 验证在本 lab 平面不可得，已如实记录而非含糊过去。** 官方 `@deepseek-ai/dsh-timeline` 行加载不起来：应用目录带的是 `0.3.0-rc.1`，lab 宿主是 `0.3.0-rc.2`，该包 peer 精确锁版本，加载器直接禁用该行（`disabling profile plugin row "timeline-experimental": … is incompatible with dsh 0.3.0-rc.2`）；把 rc.2 的包拷进 lab profile 也不改变解析结果。没有 timeline 行就没有报告流量。闭合需要先动 lab（降回 rc.1，或让 lab 解析到同版本 timeline）。
- **新增真实 Cordis 接缝集成测试**（`tests/timeline-report-shadow-cordis.spec.ts`，4 项）：用真 `@deepseek-ai/cordis` 的 `Context.extend` 与 `Object.setPrototypeOf` 验证影子的可见性、跨原型重写存活、卸载回落、不回染父上下文。这是本方案唯一的运行时假设，此前只由替身对象覆盖。
- **宿主启动日志新增一行**：`model-switch: timeline report shadow armed on N entry` / `… shadow idle …`，用于在真机上直接确认这层拦截是否挂上（idle 表示组合里没有 timeline 行，此时只有组路由会话会被改派）。
- **设置页补齐两处计划内细节**：顶部「时间线报告模型」卡加上与其它能力卡一致的「组覆盖」提示；全局组列表的紧凑行加上窗口徽标与进入箭头。
- **文档**：README 中英两版的时间线报告小节各加一段「验证层级」说明，明确哪些结论由单测支撑、哪一项尚未取得 wire 证据。
- **验证**：`pnpm run check` 全绿——93 文件 / **1140** 测试 + pack 闸门（0.15.0 为 92/1135）。
- **回滚**：`git revert` 本次提交即可；无行为性改动（除新增一行日志）。
## v0.15.0

- **时间线报告现在真的会走「供应商默认组」，未进组会话也拦得住。** 0.14.0 把报告改派做在组路由 `ms-<组>` 适配器里，只有进了组的会话生效；没进组的会话用的是供应商自己的适配器，报告继续跟随会话模型——于是「按供应商默认组」里就算钉了报告模型也毫无作用，看起来像保存失败。现在补上第二层拦截：给官方 timeline 条目的上下文挂一层自有 `llm` 影子，`prepareCall` 处解析完整链路后改派，与适配器无关。
- **生效顺序就是你提的四级回退**：会话所在的全局配置组 → 该供应商的默认组（图里那张「按供应商默认组」卡）→ 全局「时间线报告模型」卡 → 会话当前模型。组钉了就用组，组没钉就落到供应商默认组，再没有才用全局卡，最后才跟随会话。每一层只借自己的推理档位，不跨层串用。
- **「按供应商默认组」卡新增「时间线报告模型」行**（provider / model / 推理强度），与压缩、审查、命名、记忆、识图、子代理并列。供应商组的字段表从「冻结」改为纳入报告三键——这是你明确要求的方向：供应商默认组本来就该给每个供应商配一套，包括报告。
- **日志不再近似**：改派发生在 `prepareCall`，`plugin:timeline/request` 记的就是真正跑的那个模型（0.14.0 记的是准备时的组路由）。
- **退出计划卡片的红字预告删掉了。** 「设为目标后会把计划保存到项目的 .dsh/plan/ 目录，目标直接读取该文件」这行常驻红字去掉；写文件本身照旧，只有写盘失败时才显示降级提示。
- **组选择器改成官方模型选择器同款**：点击页面空白处、按 Escape、窗口失焦或标签页隐藏都会自动收起（此前必须再点一次按钮）；外观换用官方 `Menu` / `MenuSurface` 组件与主题变量，不再是内联样式的黑框。
- **设置页三张卡片重做视觉**：全局配置组的组列表改为紧凑行（组名 + 主模型 + 窗口徽标 + 进入箭头 + 当前标记），新建组收成行内紧凑表单，能力路由改为「标题行 + 开关」在上、「provider / model / 推理强度」三列对齐在下，不再出现勾选框掉到第二行中间、推理强度整体错位的情况。顶部「时间线报告模型」卡补上与其他能力卡一致的「组覆盖」提示，说明哪些供应商默认组会覆盖它。
- **验证（已证明的）**：`pnpm run check` 全绿——92 文件 / **1135** 测试 + pack 闸门（0.14.0 为 1108）。其中 `tests/timeline-report-shadow.spec.ts`（21 项）覆盖四级回退矩阵与 `prepareCall` 改派（effort 丢弃、maxTokens 取小、prepare 失败回退、同路由不改派、非报告透传）；该模块对真实 Cordis 上下文的集成测试在 0.15.1 补入。UI 侧 `probe-ui-015.mjs` 无头验收三张截图（`ui015-settings-cards.png`、`ui015-provider-card.png`、`ui015-switcher-open.png`）：组选择器外部点击/Escape/重新打开三条断言全过，设置页「时间线报告模型」行渲染出 provider/model/effort 三列。证据目录 `D:/dsh-artifacts/rc3-lab/evidence/`（`report-ui-015.json`）。
- **验证（尚未证明的，如实记录）**：**报告改派的端到端 wire 捕获在本 lab 平面上拿不到。** 官方 `@deepseek-ai/dsh-timeline` 行从未在这个 profile 里加载过：把包拷进 lab profile 后，加载器仍按应用目录里的那份解析，得到 `0.3.0-rc.1`，而 lab 宿主是 `0.3.0-rc.2`，peer 精确锁版本导致该行被直接禁用（宿主 stderr：`disabling profile plugin row "timeline-experimental": Plugin @deepseek-ai/dsh-timeline@0.3.0-rc.1 is incompatible with dsh 0.3.0-rc.2`）。没有 timeline 行就没有报告流量，`probe-report-real.mjs` 三轮都是 `reportRows = 0`。闭合办法（都需要先动 lab）：把 lab 宿主降回 rc.1，或让 lab 解析到与宿主同版本的 timeline。**在此之前，报告生效的结论只到「单元 + 真实 Cordis 接缝」这一层，不要把上面的截图与计数当作线上 wire 已验收。**
- **回滚**：删除 `installTimelineReportShadow` 的调用即回到「只有组路由能改派」；`providerGroups` 的报告三键留空即不影响任何供应商组；组选择器与卡片视觉改动集中在 `GroupSwitcher.tsx` / `ConfigGroupsCard.tsx` / `ModelSwitchSettings.module.css`。
## v0.14.0

- **时间线报告可以单独钉一个模型了。** 官方 `@deepseek-ai/dsh-timeline` 的间隔报告是**另一次模型调用**，默认走会话当前路由——长会话每份报告都按主模型计费（本机实测：一个会话里 44 次 `plugin:timeline/request`，全部落在会话当时的路由上）。新增「时间线报告模型」卡片与配置组路由行，把报告单独改派到更便宜的模型。两个字段都留空即官方行为：报告跟随会话当前模型。
- **改派点在本插件自己的组路由适配器里，不替换官方行。** 原方案打算禁用官方 timeline 行再挂自己的行，核实后放弃：`dsh-client-modules/src/index.ts:1087` 对 `entry.disabled` 直接 `continue`，禁用行会连带丢掉它的 client bundle，侧栏「时间线」面板会消失。现在改派发生在组路由 `ms-<组>` 适配器的派发处——到那一步请求里已带 `purpose` 与 `sessionId`，据此认出报告并改投。官方行与其 client 完全不动。
- **改派走服务层 `prepareCall`**，所以控制参数由被钉住的模型自己决定：它不公布的推理档位被丢掉而不是让请求失败，输出上限不超过它公布的额度；派发用的配置就是准备时解析出的那份，官方「派发请求必须与准备时一致」的校验照样成立。任何一步失败都退回原路由，报告照常生成。
- **新增能力键** `timelineReportProvider` / `timelineReportModel` / `timelineReportReasoningEffort`：设置页独立卡片（部署级默认）+ 全局配置组的报告路由行。解析顺序：组内钉的对 → 卡片对 → 会话当前模型。供应商组的字段表保持冻结，未改动。
- **已知边界（刻意保留）**：只有跑在配置组路由上的会话能被改派。没进组的会话用的是自己供应商的适配器，本插件不拥有它，拦不到——其报告继续跟随会话模型。卡片文案里写明了这一点。
- **记录近似**：`plugin:timeline/request` 记的是**准备时**的路由（组路由），不是改投后的模型；报告正文准确，只有这条记录的路由字段是近似的。要让记录也如实，需要上游在 `summary.ts:85` 的 `prepareCall` 入参里带上 `purpose`——已记入 `docs/seam-gap.md`。
- **验证**：`pnpm run check` 全绿——91 文件 / **1108** 测试（0.13.2 为 1093）。lab 运行时哨兵 `probe-timeline-pin.mjs`（虚拟端点 4719，零真实额度）实测：会话进组后 10 次调用在组主模型 `gpt-6.1-sol`，另有 1 次请求落在钉住的 `mimo-v2.6-flash`（807 字符 / maxTokens 4096）对会话 50042 字符 / 16384。证据 `D:/dsh-artifacts/rc3-lab/evidence/probe-timeline-pin.json`。
  - ⚠️ **0.15.0 复核更正**：上面那句「1 次报告请求落在钉住的模型」**不成立**，那条请求是**会话命名**调用。lab profile 长期钉着 `titleProvider: apigoto / titleModel: mimo-v2.6-flash`，命名请求恰好也是 `maxTokens 4096`，而命名 prompt 会把整段会话 JSON 嵌进去，所以「按模型名计数」和「在 prompt 里找标记文本」两种判据都会把它误认成报告。加上本 lab 平面从未加载过 timeline 行（见 0.15.0 条目），当时根本不存在报告流量。0.14.0 的组路由改派因此**只由单测与源码链路证明，未经 wire 验收**。判据固化为：只认 prompt 以 `Write a Timeline report` 开头的请求，且改派目标模型必须是**其它卡都没钉的独占模型**。回归 lab `lab-compat-030.mjs --full` 在两个宿主上各跑一轮并全绿：DSH 0.3.0-rc.1（165s）与 DSH 0.3.0-rc.2（191s，41 项断言、无失败行、宿主 stderr 为空）。证据文件 `report-compat-030.json` 现存的是较后的 rc.2 那轮（`plane = {dsh: 0.3.0-rc.2, plugin: 0.14.0}`）。
- **回滚**：删除卡片与组路由行的三个字段即可；适配器里的 `reportOr` 在拿不到路由时直接走原派发。
## v0.13.2

- **goal objective 不再携带 `dsh-resource://` 计划地址行。** 0.13.0 起 objective 已经有可执行的 `read(file_path=".dsh/plan/…")`，而该地址由浏览器端 ui-plan 解析、模型读不到（这正是 0.4.21 那版缺陷的根因），留着只是每轮被 `dsh-goal-round-driver` 重复注入。实测主路径形态从 326 字符降到约 250。objective 现在恰好三段：固定首行、计划标题、读取指令（文件指针 → 有 seq 时附一行 `session_event_read` 备选 → 都没有才内嵌正文）。
- `planDocumentAddress` 标 `@deprecated` 保留一个版本（供自行拼地址的调用方），下个 minor 删除；`setPlanAsGoal` 与 `goalObjectiveFor` 的签名不变。
- **验证**：`pnpm run check` 全绿——90 文件 / **1093** 测试（0.13.1 为 1091）。`tests/picker/plan-goal.spec.ts` 改为断言三种形态都不含 `dsh-resource://`、指针形态 ≤400 字符，并新增一条覆盖仍保留的 `planDocumentAddress`；`tests/picker/plan-review-card.spec.tsx` 的地址断言同改。lab 沿用 0.13.1 的 quick/full 断言集。
- **回滚**：把 `goalObjectiveFor` 的返回改回 `[...head, 地址行]` 即可，单点改动。
## v0.13.1

- **计划定位加固（0.13.0 遗留项）。** `plan-event` 的冷路径补三处：① 按卡片给出的 `callId` 定向匹配，一个会话跑过两次计划模式时不再「谁最新算谁」；② `readEvents` 抛错时回落到同步的 `snapshotEvents` 再放弃；③ 尾部窗口（`TAIL_WINDOW` 4000 → 8000）仍找不到时，整段回读一次日志——计划调用早于窗口的会话因此还能给出指针。写盘本身自 0.13.0 起已不依赖定位，这三处只影响 objective 里那行备选 `session_event_read` 是否出现。
- **README 补计划文档小节**：写清 objective 的三段构成、`.dsh/plan/` 的命名与文件头字段、`plan-write` 与日志定位的分工、写盘失败时的内嵌兜底与原因提示，以及 `.dsh/.gitignore` 只含 `plan/`、只在内容逐字节等于旧版 `*` 时才收窄、删除后会被重建。
- **验证**：`pnpm run check` 全绿——90 文件 / **1091** 测试（0.13.0 为 1087）。新增 `tests/plan-doc.spec.ts` 四项：按 `callId` 优先于最新、异步读抛错时走快照、尾部无命中时整段回读（断言调用序列 `[seq-8000, 0]`）、两段都空则不可读。lab 未改脚本，沿用 0.13.0 的 quick/full 断言。
- **回滚**：`locatePlanCall` 换回「只读尾部一次 + newest 取胜」即可；`TAIL_WINDOW` 改回 4000。
## v0.13.0

- **编辑全局配置组时草稿不再被清空。** 根因是三个缺陷叠在一起：① 设置页每次渲染都重新归一化组列表，`normalizeConfigGroups` 每次返回新数组；② 配置卡按数组**引用**决定是否采纳存储版本，于是任何一次父渲染都会把草稿打回存储值（改「已有组」必中）；③ 保存以「当前快照里的组列表」为基线，快照未就绪时会把其余组整表覆盖。修复：`useMemo` 稳定引用、采纳改为按**值**（序列化指纹）比较且区分「用户已编辑」、保存先做一次恢复读再写，读不到就明确拒绝而不是写单组表。新增提示：该组在别处被删除时告知编辑器已关闭。
  触发者是 `dsh-od-quota`（每秒 watch 配置、轮询写设置后广播 `settings/document-updated`，客户端设置镜像随之全量重读），但它只是把重渲染频率放大，没有改动本插件配置。
- **「设置为目标并执行」不再依赖在会话日志里定位计划调用。** 之前写 `.dsh/plan/` 要先在日志尾部找到 `exit_plan_mode` 的 seq，长会话里一旦落在窗口外就写不出文件，卡片只显示「会话日志里定位不到本次计划」。新增 `plan-write` 端点：卡片把它已经持有的计划正文直接交给 Host 写盘，全程不读日志、不依赖 seq；`plan-event` 降级为纯提示用途。写盘失败时提示改为给出具体原因（`plan.goalWriteFailed`）。
- **`.dsh/.gitignore` 只忽略 `plan/`。** 之前写的是 `*`，把整个 `.dsh/` 都忽略掉（连它自己），你在 `.dsh/` 下放的任何文件都会被 git 无视。现在内容为单行 `plan/`，`.dsh/` 下其他文件照常可见；旧版写下的 `*\n` 会被识别并收窄，**任何其他内容一律不改写**。文件不存在时才创建。
- **兼容性巡检补齐 2026-12-10 ~ 12-13 的空档。** `@deepseek-ai/dsh` `latest` 未动（`0.2.2-rc.5`），桌面已跑 `0.3.0-rc.1`（本插件已声明兼容）；`dsh-vision-router` `3.6.0 → 3.6.1`、`dsh-prime-memory` `0.31.5 → 0.32.2`，桌面均已实装。座位巡检 `--self-test` 十项全过，正式运行 `NOT APPLICABLE`（本插件自 c4b8905 起不再接管模型座位），官方 children `[label, options, pane]` / owner `[locked, dismiss, reportFailure, openPane]` 无漂移，exit 0。
- **验证（分层，勿混读）**：
  - ✅ **单测**：`pnpm run check` 全绿——90 文件 / **1087** 测试 + pack 闸门（0.12.0 为 1076）。新增：`config-groups-card` 三项（等值新数组重渲染后草稿仍在、存储真变才采纳、组被删则关闭并回调）、`config-group-save` 两项（快照未就绪时先恢复读、读不到则拒绝且不写）、`plan-doc` 三项（`writePlanFromClient` 不读日志、无 plan/无会话/无工作区各返回原因、超限拒绝）、`plan-review-card` 两项（写盘成功时目标指向文件、写盘失败时仍内联正文并给出原因）、`plan-file` 三项（只忽略 `plan/`、收窄旧 `*`、用户自定义规则不被改写，含真实 git 仓库断言）。
  - ✅ **lab 端到端（无头、virtual / 零真实额度）**：`rc3-lab/evidence/report-compat-030.json`，quick 约 105 s、full 约 165 s，均 `pass=true`。新增两组断言：`checks.draftSurvives`——在组编辑器里选好压缩路由后，向另一个设置命名空间写入一次（等价于 od-quota 的广播），前后读取编辑器里的 provider/model 选择必须一致（`apigoto/gpt-6.1-sol` 保持不变）；`checks.planDirectWrite`——直接调 `plan-write` 用卡片持有的正文写盘，文件真实存在（不经过任何日志定位）。截图 `compat-030-draft-after-broadcast.png`。
  - ℹ️ **lab 手段**：`bcdp_*` 本会话后端为 none，按 AGENTS 回退条款用 CDP + 无头 Edge（端口 3086/4719/9336），不开可见窗口。
- **已知问题 / 取舍**：
  - `.dsh/.gitignore` 被删除后，下一次写计划会重新创建；想长期提交计划文档请改文件内容（例如删掉 `plan/` 行），而不是删文件。
  - `dsh-prime-memory 0.32.2` 与 `dsh-vision-router 3.6.1` 的接缝静态 diff 未在本轮完成，仅有「桌面实跑正常」这一运行时证据。
- **回滚**：三处互相独立——恢复 `normalizeConfigGroups` 的裸调用、把采纳条件改回引用比较、去掉保存前的恢复读；`plan-write` 端点不注册即回到「先定位再写」；`.gitignore` 内容改回 `*` 即恢复旧行为。
## v0.12.0

- **计划原文落到项目里，目标指向该文件。** 「设置为目标并执行」现在把计划写到会话工作区的 `.dsh/plan/`，文件名 `plan_<YYYYMMDD-HHmmss>_<会话号前8位>.md`（时间戳在前，目录按时间自然排序；完整会话号在文件头）。目标变成一行 `read(file_path=".dsh/plan/…")`，模型读的是可打开、可编辑、可交给同项目其他会话的文件，而不是会话日志里的一个序号。正文来自日志里的 `tool/call.arguments`，与批准时逐字节相同。
- **相对路径，不泄漏本机绝对路径。** 读工具的相对路径按会话工作目录解析，而 `SessionHeader.cwd` 保证是绝对路径，所以目标里只需要项目相对路径；同一项目的其他会话/子代理读到同一份文件，换项目互不可见。
- **只在「设置为目标并执行」时写。** 端点 `plan-event` 新增 `persist` 字段：卡片挂载时只解析指针（用于提示），点击打目标时才落盘，避免「看一眼计划就落一堆文件」。同一 `(会话, seq)` 在进程内只写一次。
- **三层指针，逐级降级。** 文件路径 → 有 seq 时追加一行「若文件缺失，改读 session_event_read(…)」→ 完全没有指针时内嵌正文（4000 字符上限）。写盘失败（只读工作区、权限、`cwd` 缺失）不会阻断「设置为目标」，只丢掉 `path`。
- **默认不污染 git。** 首次写入时创建 `.dsh/.gitignore`（内容一行 `*`），不碰你的 `.gitignore` 或 `info/exclude`；想提交计划就删掉这个文件。
- **保留策略**：同一项目按修改时间只留最近 10 份计划文件；清理失败不影响写入。
- **验证（分层，勿混读）**：
  - ✅ **单测**：`pnpm run check` 全绿——90 文件 / **1076** 测试 + pack 闸门（0.11.0 为 1041）。新增 `tests/plan-file.spec.ts`（15 项：时间戳、文件名与同秒去重、front-matter 与 sha256、`.gitignore` 只在缺失时创建、保留 10 份、拒绝非法工作区/空正文/目录被占）；`plan-doc` 增 6 项（tap 与冷路径落盘、非 persist 不写、无 plan/无 `cwd` 时只给 seq）；`plan-goal` 增 7 项（三种形态、路径校验、最大路径+标题仍 ≤600）；客户端解码与 `persist` 上送；计划卡挂载不写、点击才写。
  - ✅ **lab 端到端（无头、virtual / 零真实额度）**：`rc3-lab/evidence/report-compat-030.json` 的 `checks.planFile`——只解析（不带 `persist`）时 `path` 为空、`persist` 后文件名匹配 `plan_<stamp>_<会话号>.md`、文件真实存在、含 front-matter 与计划正文、`.dsh/.gitignore` 已生成；截图 `compat-030-plan-file.png`。quick 全绿约 190s、full 全绿约 163s。手段：用 `route-probe --tool exit_plan_mode` 回放一次计划工具调用（日志里就有真实的 `tool/call`），再直接调端点断言，不驱动计划卡、不碰桌面 profile。
  - ℹ️ **lab 细节（勿误读）**：lab 会话的工作区是 CLI 的默认工作区（`~/Documents/deepseek-harness/default-workspace`），不是脚本所在目录，所以文件落在那里；报告里 `checks.planRoots` 记录了三个候选根与命中的那个。
- **已知问题 / 取舍**：
  - 文件是「批准时刻的副本」：之后编辑它，goal 读到编辑后的版本（这是特性）；不编辑则与日志一致，文件头有 `sha256` 可核对。
  - 项目里会多出 `.dsh/` 目录：默认被自带 `.gitignore` 隐藏，但仍会进入编辑器索引与备份/杀软扫描范围。
  - 会话被删除后计划文件仍在（孤儿），本版只靠「保留 10 份」控制，不做后台清理。
- **回滚**：`goalObjectiveFor` 先判 `path` 即可回到 seq 形态；`plan-event` 忽略 `persist` 即停止落盘。两处独立。
## v0.11.0

- **模型目录恢复可读（设置卡不再报「无法加载模型目录」）。** `remote` 的 `models` 命名空间是一个独立服务，在插件之后才挂载，而 0.3.0 又删掉了 `session.modelCatalog`，所以 apply 时抓到的引用读不到目录。现在在 `apply` 内软注入 `remote.models`，目录读取优先用注入作用域里的引用，命名空间缺席或卸载时回落原引用（0.2.x 行为不变）；顶层 `inject` 未改。
- **全局组的路由勾选框真的能勾上。** 目录为空时勾选框会「勾上又弹回」：播种用的 `catalog[0]` 不存在，写进去的是空串。现在目录不可用时这些勾选框与供应商/模型下拉直接禁用并给出原因，目录可用时行为不变（lab 断言：勾选框来回切换都保持）。
- **组选择器移到模型选择器左侧。** 从 `conversation.input.left`（左下工具区）改注册到 `conversation.input.right`，即官方输入栏 `standardControls` 内、模型座位紧左边；`order: 100` 控制同槽位次序。lab 实测与模型座位同一行、水平间距 12px、垂直偏差 0。
- **新建全局组即时出现。** 之前的视图只在挂载与路由变化时取一次，写完设置要切界面再回来才看到。现在切换器订阅同一份设置表单（`subscribe`），写入即重取；同时把「宿主视图」与「本地视图」分开保存并合并（`mergeSwitchViews`）：宿主负责窗口/阻断/可用性，本地补齐宿主快照还没看到的新组——一份滞后答案不会再整份覆盖成「只有默认组」。
- **计划原文不再依赖会超时的搜索工具。** 旧路径用 `ctx.sessionQuery.searchEvents` 定位 `exit_plan_mode` 调用，但官方 session-search bundle 把该服务隔离开，插件看不见 → 目标里写的是两步 `session_event_search` 指令，而该工具在大会话上 30s 超时。现在：根上下文 `session/event` tap 记录本进程见过的计划调用 seq（零日志读取），冷会话回退为从会话自身日志读**有界尾部**（`TAIL_WINDOW = 4000`，`readEvents` 而非已废弃的 `snapshotEvents`）。指针不可读时目标直接内嵌计划正文（`PLAN_BODY_FALLBACK_LIMIT = 4000`，超出截断并注明全文在 `exit_plan_mode` 的 `plan` 参数里），不再写搜索指令；计划卡在挂载时先解析指针，不可读就在「设置为目标并执行」下方提示 `plan.goalBodyFallback`。
- **验证（分层，勿混读）**：
  - ✅ **单测**：`pnpm run check` 全绿——89 文件 / **1041** 测试 + pack 闸门（0.10.0 为 1030）。新增/改写：模型目录软注入与回退、配置卡勾选与空目录禁用、切换器槽位与订阅即时出现与视图合并、计划事件 tap 与尾读、目标两种形态与正文上限、计划卡回退提示。
  - ✅ **lab 端到端（无头，virtual / 零真实额度）**：`rc3-lab/evidence/report-compat-030.json`，`tier` 字段区分档位。quick（约 2 分钟）：目录可读（`catalogUnavailable=false`）、勾选框双向锁定、切换器在模型座位左侧（`gap=12`）、新建组后 `switcherAppearMs=552` 无需切界面。full：另加默认/进组/离组路由与标题路由、Host 重启。
  - ⚠️ **手段**：本会话 `bcdp_*` 后端为 none，按 AGENTS 回退条款用 CDP + 无头 Edge，不开可见窗口。lab 脚本新增 `--quick`（默认）/`--full`、工件哈希戳（`--skip-sync` 不重复解包）、每步耗时与总耗时。
- **已知问题（未修）**：
  - 计划原文指针依赖本进程的 `session/event` tap：插件装载前就已完成的计划调用，靠冷回退读尾部；若计划调用早于尾部窗口仍定位不到，走正文内嵌。
  - 目录软注入依赖官方 `remote.models` 服务名；若将来改名，回落仍是 `remote.session.modelCatalog`，两者都不存在时设置卡报目录不可用（不再静默出死控件）。
  - 桌面 profile 的 `cordis.patch.yml` 每分钟被 `dsh-od-quota` 改写（只读取证，未处理）。
- **回滚**：删除 `apply` 里的 `ctx.inject(['remote.models'], …)` 与 `catalogRemote ??`；切换器槽位改回 `conversation.input.left`；`mergeSwitchViews` 直接返回宿主视图；`watchPlanCalls` 不安装并恢复 `session_event_search` 指令。四处互相独立。
## v0.10.0

- **DSH 0.3.0-rc.1 兼容。** 构建输入钉到 0.3.0-rc.1（overrides 89 条、loader/include 1.2.0、React 19.3.1，移除没有 0.3.0 的 `react-test-renderer` 等 devDep）；子代理运行时 sweep 加护栏并给 legacy 结构替身；loader 连接三处回调返回类型放宽到 `void | Promise<void>`；预设桥接改用 `loader/patch-context` + `loader/entry-init` 按包名枚举 5 个预设；压缩引擎挂载加 30s 超时与诊断（0.3.0 的 `[Service.init]` 注册 `sessionProjections`，不满足时 fiber 永不结算）；模型选择投影改用 thenable 探测；7 个客户端测试迁到 `createRoot` + `act`；模型座位巡检脚本在座位接管被官方删除后改报 `NOT APPLICABLE` 并支持命名别名 owner。
- **压缩失败兜底（本版重点）。** 真机会话出现 `summary is not smaller than the shadowed content`：官方引擎在 `region.ts` 判定「框架化摘要 ≥ 被替换区间」即抛错，两版一字未改，0.2.x 上也发生过（取证见 `docs/compaction-shrink-failure.md`）。现在 `sessionBoundEngine` 在子类原型上包住 `compactRegion`：捕获该拒绝、被替换区间 ≥ 512 且信号未中止时，用 `cap = max(256, floor(区间 × 0.5))` 重试一次；cap 经 `AsyncLocalStorage` 传给 `compactionLlm` 代理，由代理把摘要请求的 `maxTokens` 压到 cap。其它错误、已中止的信号与第二次失败原样抛出，并写一条 warn 日志。压力、模型切换、上下文溢出三条自动触发都覆盖；手动 `/compact`（`compactNow`）不经过该入口，保持官方行为。
- **兼容声明。** `dsh.compatibility.dshReleases["0.3.0-rc.1"] = "compatible"`（lab 验收全绿后写入）。
- **验证（分层，勿混读）**：
  - ✅ **单测**：`pnpm run check` 全绿——89 文件 / **1030** 测试 + pack 闸门（0.9.0 为 88 文件 / 1015 测试）。新增 `tests/compaction-shrink-retry.spec.ts`（15 项）：重试一次且 cap 生效、路由改写与 cap 同时生效、首次成功不改动、其它错误不重试、中止不重试、区间过小不重试、二次失败抛出、无会话 id、冻结请求走拷贝、无 `compactRegion` 的宿主保持官方类。
  - ✅ **lab 端到端（无头浏览器，virtual / 零真实额度，3086 宿主 + 探针 4719 + CDP 9336）**：lab 平面 `rc3-lab/evidence/report-compat-030.json`（`stamp 2026-12-13T09:04:30Z`，探针日志 `probe-compat-030.jsonl`，截图 `compat-030-switcher.png` / `compat-030-in-group.png` / `compat-030-settings-card.png`，宿主 stderr 为空），`checks.pass = true`。断言：插件挂载且兼容行全部激活、设置卡渲染、默认路由生效、写一个组后切换器渲染、进组后线上走组路由（`inGroupProvider = ms-deep`、`groupWire = 2`）、标题请求走标题路由、离组恢复原模型、重启后不回到已离的组。
  - ⚠️ **手段与 lab 改动**：本会话没有注册 `bcdp_*` 工具，按 AGENTS 的回退条款用 CDP + 无头 Edge，没有另开可见窗口。lab profile 里的插件副本由 `dsh-model-switch-0.10.0.tgz` 解包覆盖（120 个文件哈希与工件逐一一致），未改动桌面 profile；跑完端口全部释放。
- **已知问题（本版未修）**：
  - 0.3.0 上设置卡顶部显示「无法加载模型目录。」：插件客户端的 `inject` 没有声明 `remote.models`，而 0.3.0 已删除 `session.modelCatalog`。修复（软注入 `ctx.inject(['remote.models'], …)`）留到下一版。
  - 桌面 profile 的 `cordis.patch.yml` 每分钟被 `dsh-od-quota` 改写（`quotaJson` 刷新），会触发 loader 重组；2026-12-13 16:07 出现过一次 `no adapter registered for provider "magpie"`。只做只读取证，未改动桌面 profile。
  - 压缩兜底不覆盖手动 `/compact`；切换路径的 `compactPressure` 是官方私有方法，插件只能在 `compactRegion` 介入。
  - 0.2.2-rc.5 回归按用户指示挂起，本版未在旧宿主上复跑。
- **回滚**：去掉 `sessionBoundEngine` 的 `compactRegion` 包裹与 `compactionLlm` 代理里的 cap 分支（两处可各自单独回退）；或把插件降回 0.9.0。
## v0.9.0

- **组路由输出档位重排。** 组路由主模型的单次输出上限改为固定四档：≥500K→128K、256–500K→64K、160–256K→32K、100–160K→16K（原为 ≥500K→128K、200–500K→64K、100–200K→32K）。100K 以下不设档位，仍只受引擎安全上界约束。
  - 行为变化：100–160K 组的上限从 32,768（或安全上界）降到 16,384；200–256K 组从 65,536 降到 32,768；长回答会更早被截断。源模型上限、组显式 `maxOutputTokens`、引擎安全上界仍参与取最小；会话显式 `maxTokens` 仍然优先；其他路由与压缩摘要不受影响。
- **策略键与引擎对齐。** 派生组容量时解析官方 `modelPolicies` 的键从源路由改为组路由（`ms-<组Id>` + 主模型 id），与引擎按会话当前路由定价的口径一致。没有 `modelPolicies` 时行为不变；此前配在源路由上的覆盖会算出引擎拒绝的组合。
- **小窗口压缩阈值。** 阈值 = `min(⌊0.8W⌋, W − 输出预留 − headroom)`。官方 `compaction-basic` 的 `headroomTokens` 默认是固定 65,536（0.1.7-alpha.2 引入；上游讨论 #8079 / #10685 / #11263 / #11314 / #13059），不随窗口缩放；插件只提供 W 与输出预留，不替官方改 headroom。
  - 把 headroom 调到 8,192、摘要上限调到 16,384 后（桌面推荐：装 `RickT34/dsh-compaction-manager` 在它的面板里设 `headroomTokens: 8192`、`maxTokens: 16384`，实时生效；或给官方 `compaction-basic` 行的 `config` 设同样两个值并重启，只对宿主面引擎有效、预设内嵌那份不受影响，见下方已知问题），新档位下的实算阈值：

    | 组窗口 | 单次输出上限 | 压缩阈值 | 占窗口 | 压缩后保留 |
    |---|---|---|---|---|
    | 100,000 | 16,384 | 75,424 | 75.4% | 13,378 |
    | 128,000 | 16,384 | 102,400 | 80.0% | 17,858 |
    | 160,000 | 32,768 | 119,040 | 74.4% | 20,357 |
    | 200,000 | 32,768 | 159,040 | 79.5% | 26,757 |
    | 256,000 | 65,536 | 182,272 | 71.2% | 30,474 |
    | 400,000 | 65,536 | 320,000 | 80.0% | 53,514 |
    | 500,000 | 131,072 | 360,736 | 72.1% | 59,028 |

  - headroom 不调（65,536）时同一套档位：100K 18.1%、128K 36.0%、160K 38.6%、200K 50.8%、256K 48.8%，其余不变。
  - 设置卡预览行仍按官方默认 headroom 计算阈值（128K 组显示 46,080），与调小 headroom 后的实际值不同。
- **验证（分层，勿混读）**：
  - ✅ **单测**：`pnpm run check` 全绿——88 文件 / **979** 测试 + pack 闸门（0.8.0 为 977）。新增：四档边界（499,999 / 256,000 / 255,999 / 160,000 / 159,999 / 100,000 / 99,999）；128K 组声明 16,384、默认策略下阈值 46,080；策略键（源路由上的覆盖不影响组容量，组路由上的影响）。
  - ✅ **lab 端到端（无头浏览器，virtual / 零真实额度，3084 + 探针 4719）**：`report-groups-090.json`（探针日志 `probe-groups-090.jsonl`），`checks.pass = true`。0.8.0 的断言全部回归通过，本版新增事实：
    - 线上单次输出上限：源路由请求 `max_tokens = 128000`，128K 组路由请求 `max_tokens = 16384`（探针按请求记录，不是声明值）。
    - 压缩阈值（headroom 8,192 + 输出预留 16,384，窗口 128,000 → 阈值 102,400）：会话在 lab 专用预设 `lab-host-plane`（没有内嵌压缩组，解析到宿主面引擎）里把请求体依次撑到 125,704 / 225,769 / 226,197 / 356,262 / 456,327 字符，前四步都没有压缩（225,769 字符约 56K token，已高于官方默认 46,080 的阈值），到 456,327 字符（约 114K token）这一步才压缩；摘要请求走组压缩模型 `probe-memory`、`max_tokens = 16384`；整段没有 `max_tokens = 65536` 的官方摘要请求。
  - ⚠️ **已知问题（本版未修）：内置预设里的官方压缩引擎仍按 46,080 压缩。** DSH 0.2.2-rc.5 的 Web/桌面面把会话压缩跑在每个 agent 预设自带的隔离 `compaction` 组里，profile 补丁只能配到宿主面那一行官方 `compaction-basic`，预设内嵌的那份仍是官方默认 headroom。插件启动时会把内嵌那份换成自己的路由引擎，但之后一次 loader 重组（例如保存设置）就会把预设定义重新注册成官方原样，之后新建的会话又跑在内嵌官方引擎上——此时同一会话被两个引擎定价，官方那份先在 46,080 压缩（128K 窗口）。lab 实测：标准预设下同一会话里既有 `maxTokens 65536` 的官方摘要、也有 `maxTokens 16384` 的路由摘要（会话日志 `tmp/s3-session-run3.jsonl`）。预设面上要拿到 102,400 的阈值，用 `RickT34/dsh-compaction-manager` 的面板覆盖（它在模块加载时改写官方类的原型，预设实例同样生效；本轮只读了它的源码，没有安装实测）；给官方行写 `config` 的方式只对宿主面引擎有效。
  - ⚠️ **手段与 lab 改动**：本会话没有注册 `bcdp_*` 工具，按 AGENTS 的回退条款用 CDP + 无头 Edge，没有另开可见窗口。lab profile 的 `package.json` 依赖指到 `dsh-model-switch-0.9.0.tgz`（备份 `package.json.bak-090-*`）；跑测期间 `cordis.patch.yml` 追加官方 `compaction-basic` 的 `headroomTokens: 8192` / `maxTokens: 16384` 与 lab 专用预设 `preset-lab-host-plane`，跑完即还原。取证用的产物与发布产物只差本文件文本。
- **回滚**：把 `OUTPUT_TIERS` 改回 `[500K→131,072, 200K→65,536, 100K→32,768]`；策略键改动在没有任何 `modelPolicies` 时无行为差异。

## v0.8.0

- **组内模型座位正常显示。** 官方模型座位按模型目录解析当前选择，而组路由此前不在目录里，所以会话进入配置组后座位显示占位文字「请选择模型」。现在照 `dsh-vision-router` 的做法分两层解决：
  - 宿主：孪生路由 `ms-<groupId>` 的 `listModels` 把组的主模型按源模型 id 镜像进目录（同 id、同名、同徽标，并套用组的容量声明）。源目录里没有该模型、条目不合法或源目录报错时仍返回空，不让整份目录失败。
  - 客户端：新投影层装饰官方 `modelDirectories` 服务的 `directoryFor`（随插件卸载还原）：目录里去掉 `ms-*` 组，`current` / `pending` 的 provider 改回组的源供应商；在座位或命令面板里再选同一源模型时映射回孪生路由（留在组里），选别的模型或别的供应商则原样下发（离组）。座位、选择器、命令面板都走这一层；不认识的路由、形状不对的目录快照一律不处理。
- **切换器离组恢复进组前的模型。** 在切换器里点「默认」离组时，客户端在组路由上算不出「离开前的模型」，此前的写入会把已存的 home 一并丢掉，宿主于是无事可做、会话留在组里。现在省略 home 时保留已存的 home（离组回到进组前的模型，从一个组换到另一个组也保留），释放存储组改走独立的删除函数 `dropSessionGroupState`，整条删除。
- **验证（分层，勿混读）**：
  - ✅ **单测**：`pnpm run check` 全绿——88 文件 / **977** 测试 + pack 闸门（0.7.1 为 965）。新增：孪生路由镜像条目与三种拒绝情形；投影层的隐藏路由、`current` / `pending` 投影、`load` 投影、同源选择映射、其他选择透传、fail open、包装身份与卸载还原、同一状态返回同一投影对象；省略 home 时保留已存 home、释放时整条删除。
  - ✅ **lab 端到端（无头浏览器，virtual / 零真实额度，3084 + 探针 4719）**：`report-groups-072.json`（探针日志 `probe-groups-072.jsonl`）。断言见报告 `checks`：组内座位文本是 `gpt-6.1-sol` 且不再出现「请选择模型」；选择器里没有 `ms-deep`；目录里 `ms-deep` / `ms-gate` 各只有 1 个模型；在选择器里点同一源模型后仍在组里；点 `ark-code-latest` 离组、存储条目被清、重启后不回组；通过切换器进组再离组，回到进组前的模型；官方「模型」设置页不列出 `ms-*`；0.7.1 的全部断言回归通过。截图 `shots/groups-072-seat.png`、`shots/groups-072-picker.png`、`shots/groups-072-settings-card.png`、`shots/groups-072-settings-models.png`。
  - ⚠️ **手段与 lab 改动**：本会话没有注册 `bcdp_*` 工具，按 AGENTS 的回退条款用 CDP + 无头 Edge，没有另开可见窗口。lab profile 的 `package.json` 依赖指到 `dsh-model-switch-0.8.0.tgz`（备份 `package.json.bak-080-*`），`cordis.patch.yml` 跑完即还原到基线。
- **后果与边界**：
  - `ms-*` 路由不出现在官方「模型」设置页：该页只列已配置的供应商（lab 截图 `shots/groups-072-settings-models.png`）。从 `modelCatalog()` 直接构建选择器的页面（官方「子代理」设置页、liveshare 观看端）按代码会列出它们，本次 lab 没有核这两处。
  - 组若固定了推理档位，在座位里改档位会在下一步被组重新套用。
  - 投影依赖客户端设置快照里的组列表；快照落后时（组刚在别的窗口建好）座位显示孪生模型名、选择器列出该组，设置刷新后恢复。
  - 投影只在 Web 客户端；TUI 等其他客户端把孪生路由当普通供应商。
  - 投影按原始目录状态缓存结果，同一状态返回同一个对象（官方座位按引用比较快照）；配置组变化时缓存作废。
- **回滚**：把 `listModels` 改回 `[]`、去掉 `installModelDirectoryProjection` 的调用，即回到 0.7.1 的行为。两处是独立开关。

## v0.7.1

- **修复：会话进入配置组后看不出用的是什么模型。** 官方模型座位按模型目录解析当前选择，而组路由按既定决策不进目录，于是显示占位文字「请选择模型」。现在输入框左侧的切换器在组名和窗口后面带上组的源模型 id（例：「Deep 128k · gpt-6.1-sol」），悬停提示给出组名与模型，菜单每一行也列出各自的源模型。座位本身仍是占位文字：让它显示模型需要组路由进目录，那等于取消「隐藏」。
- **修复：通过切换器进组时没有记下「离开前的模型」。** 切换器读的是 `modelSelection` 投影的 `pending` / `lastUsed`，而线上视图里只有 `next`（下一步要用的选择）和 `lastUsed`（最近一次请求用的选择），于是读到的永远是空：进组不记录 home，离组时只能回落到部署默认模型。现在读 `next`，进组时记下离开前的供应商、模型与推理档位，离组时恢复它。
- **修复：在官方座位里手选模型后，会话会被重新套回组里。** 之前 `agent/status` / `agent/pre-step` 只要发现当前选择与存储的组不同就套用，手选会被下一轮覆盖。现在：
  - 服务端监听 `model/selection` 会话事件：不是本插件发起的选择、且该会话确实跑在组路由上（本次进程套用过，或投影里最近一次请求用的就是组路由）时，把会话标记为「已离组」，不再套用存储的组，直到用户再次通过切换器进组。读不到事件里的路由时不标记；还没跑过组路由的冷会话照常在第一步进组。
  - 客户端看到会话的下一步选择（`next`）落在普通供应商上、且与最近一次请求用的选择不同（说明用户刚在座位里选了模型）时，请宿主删除该会话的 `sessionGroupState` 条目（`release-group` 端点：宿主读写的都是实时设置，不依赖客户端自己的设置快照——另一个窗口、脚本或 TUI 写入的状态，客户端快照里可能还没有），其他会话的状态原样保留，冷启动也不会再被套回；宿主没有该端点时才退回客户端自己的带版本围栏写入。
- **验证（分层，勿混读）**：
  - ✅ **单测**：`pnpm run check` 全绿——87 文件 / **965** 测试 + pack 闸门（0.7.0 为 947）。新增：组视图与解码带 `mainProvider` / `mainModel`、切换器显示源模型与离组清理、切换器按 `next` 记录 home、`model/selection` 的四种情形（手选离组、本插件自己的选择、读不到路由、冷会话不误标）、投影读取、再次进组清除标记、`release-group` 端点与宿主侧删除（保留其他会话的状态、标记已离组）。
  - ✅ **lab 端到端（无头浏览器，virtual / 零真实额度，3084 + 探针 4719）**：`report-groups-071.json`（探针日志 `probe-groups-071.jsonl`，截图 `shots/groups-071-switcher.png`）。断言见报告 `checks`：进组后切换器文字与悬停提示含源模型；在官方座位用真实鼠标点击手选 `ark-code-latest` 后，下一轮探针只记录该模型（`gpt-6.1-sol` 零新增）、会话 provider 为 `ark`、对未入组的会话调用 `switch-group ''` 返回 `unchanged`（存储里已无该会话的组）；重启 Host 后该会话仍走手选模型；0.7.0 的进组 / 离组 / 冷会话 / auto 预设断言全部回归通过。截图 `shots/groups-071-switcher.png`、`shots/groups-071-switcher-menu.png`、`shots/groups-071-picker.png`、`shots/groups-071-settings-card.png`。
  - ⚠️ **手段与 lab 改动**：本会话没有注册 `bcdp_*` 工具，按 AGENTS 的回退条款用 CDP + 无头 Edge，没有另开可见窗口。lab profile 的 `package.json` 依赖指到 `dsh-model-switch-0.7.1.tgz`（备份 `package.json.bak-071-*`），`cordis.patch.yml` 跑完即还原到基线。取证用的产物与发布产物只差本文件文本。
- **已知边界**：
  - 座位占位文字仍在（见上）。
  - 其他客户端（如 TUI）手选时，服务端进程内标记有效，持久化条目要等 Web 客户端触发 `release-group` 才清掉；进程重启后才会回到旧状态。
  - 切换被「超阈」拦截时，状态已经写入，下一轮仍可能进组——这是 0.7.0 就有的行为，本版未改。

## v0.7.0

- **新增：全局配置组（跨供应商）+ 隐藏组供应商路由。** 每个供应商只保留**一个**默认组；除此之外可配置任意多个**全局组**，会话默认跑在供应商默认组，可在会话内一键切到任意全局组。
  - 组 = 主模型（provider/model/推理强度）+ 14 个能力路由字段 + 可选窗口/输出覆盖，存 `configGroups`。声明了主模型的组物化为一条**隐藏**供应商路由 `ms-<groupId>`：适配器委托给源供应商自己的适配器，**模型 id 不变**（线上请求仍是源模型），`listModels` 返回空（不出现在模型目录与设置页）；路由唯一不同的是它**声明**的窗口与输出上限——官方引擎的 `resolveModelInfo` 定价、切换检查与请求本身读到的是同一个数字，不涉及会话绑定。
  - 会话进入组的方式是公开的 `agent.model.select`：客户端写 `sessionGroupState`（带原主模型，用于离组恢复）→ `switch-group` 端点立即应用到在线 agent；冷会话记为 `queued`，在 `agent/status` / `agent/pre-step` 首次到达时应用。能力路由按 **provider id** 认组（`ms-x` / `ms-x-vision` → 组 x；真实供应商 → 其默认组），会话状态只补两种 provider 答不了的情况（只带 session id 的调用方；不固定主模型、只换路由的组）。
  - 窗口 = 显式覆盖或 `min(主模型, 组压缩模型)`；输出 = `min(窗口档位, 源模型自身上限, 引擎安全上界)`，安全上界 `W − ⌈(H+1)/(1−r)⌉` 保证 `resolveCompactSpec` 的全部不变量成立。档位：100–200K→32K、200–500K→64K、≥500K→128K；默认策略（H=65536、r=0.16）下 100–110K 段会被安全上界自动压到约 22K。0.6.4 里必须拒绝的组合（主 500k/预留 128k + 128k 压缩模型）现在由路由自己声明 32K 输出上限，引擎能算出真实预算。
  - 界面：输入框左侧的切换器列出「默认 + 全部全局组」（窗口、超阈拦截、路由不可用原因）；设置页新增「全局配置组」卡（新建/删除/编辑主模型与能力路由/覆盖值/派生预览）；侧栏面板改为全局组总览。
- **废弃并冻结：按供应商的多配置组与 `sessionGroupPins`。** 每个供应商只保留默认组；旧字段与 `providerGroupExtras` 保留在 schema 里但不再读写（标 `@deprecated`），不做破坏性迁移。旧的按供应商组下拉与新建/删除 UI 已移除。
- **边界与回滚**：
  - 取源适配器只用到一处私有访问器 `ctx.llm.registration(provider).adapter`；它缺失、源供应商未注册、路由名被占用时**该组路由不注册并给出原因**，不静默降级。
  - 组 id 不得以 `-vision` 结尾（该后缀留给识图孪生路由），保证 `ms-x-vision` 的归属唯一。
  - 显式 `AgentOptions.maxTokens` 会盖过路由声明的 `defaultMaxTokens`；视图与压缩守卫按请求头读，与引擎一致。
  - 回滚：`configGroupsEnabled: false`（或清空 `configGroups`）即注销全部组路由并回到 0.6.4 行为。
- **验证（分层，勿混读）**：
  - ✅ **单测**：`pnpm run check` 全绿——87 文件 / **947** 测试 + pack 闸门（0.6.4 为 81/883）。新增 `config-group`（19）、`twin-route`（20）、`twin-adapter`（12）、`config-group-view`（11）、`session-group-apply`（17）、`session-group-routing`（10）、`session-group-state`（6）、`config-group-save`（6）、`config-groups-card`（6）；改写 `session-route` / `compaction-session-binding` 的组解析用例；删除只测旧 pin 路由的 `session-group-pin-routing`。
  - ✅ **lab 端到端（无头浏览器，virtual / 零真实额度，3084 + 探针 4719）**：`report-groups-070.json`（探针日志 `probe-groups-070.jsonl`；截图 `shots/groups-070-settings-card.png`、`shots/groups-070-switcher.png`、`shots/groups-070-picker.png`）。`checks.pass = true`，逐项事实：
    - 实装版本 `0.7.0`；`groups` 返回 `["", "deep", "gate"]`，两组窗口均 `128000`（主模型 500k/128k + 组压缩模型 128k/16k → 路由声明 128k/32k），无超阈或不可用拦截。
    - 新会话在默认组发一轮 → provider `apigoto`；写状态 + `switch-group` 返回 `applied` → 下一轮会话 provider 变为 `ms-deep`，探针仍只记录 `gpt-6.1-sol`（线上模型 id 不变）；切换器菜单为「默认 / Deep 128k 当前 / Gate 128k」，模型选择器里不出现 `ms-deep`。
    - 尚未开跑的新会话写状态后 `switch-group` 返回 `applied`，首轮主请求走 `mimo-v2.6-pro`、会话命名走组路由 `gemini-4-argon`，会话 provider 为 `ms-gate`；离组返回 `applied`，下一轮回到 `apigoto/gpt-6.1-sol`。
    - auto 预设闸门：会话切到「自动审查」预设后触发一次 `load_workspace_dependencies`，`tools` 的 `skippedReadOnly` 由 0 变 1，探针无 reviewer（`mimo-v2.6-flash`）请求。
  - ⚠️ **手段与 lab 改动**：`bcdp_*` 工具没有注册在本会话的工具面里（`bcdp_help` 不可调用），按 AGENTS 的回退条款改用 CDP + 无头 Edge，没有另开可见窗口。lab profile 的 `package.json` 依赖指到 `dsh-model-switch-0.7.0.tgz`（备份 `package.json.bak-070-*`），`cordis.patch.yml` 跑完即还原到基线；为排查 auto 预设一度装过 `@log.li/dsh-automode`（0.5.0 与 DSH 0.2.2-rc.5 不兼容、0.18.0 可加载），确认闸门不需要它之后已移除。取证用的 0.7.0 产物与发布产物只差本文件文本。
- **兼容性**：peer 范围与 `dsh.compatibility` 不变。

## v0.6.4

- **修复：收窄口径与官方压缩引擎不一致，特定组合下自动压缩被静默关掉（0.6.3 缺陷）。** 旧守卫 `narrowContextWindow` 用**压缩模型**的预留算消息预算、headroom 硬编码 65536、且不检查保留量，而官方 `resolveCompactSpec` 用的是**被测主路由**的预留（`header.config.maxTokens ?? info.defaultMaxTokens`）、行配置的 headroom 与 `retainTokens < thresholdTokens` 不变量。lab 组合（主模型 500k/预留 128k + 组压缩模型 128k/16k）下，旧守卫把窗口收到 128k，引擎侧消息预算 = 128000−128000 = 0，每一步抛 `TargetPressureConfigError`，被 `agent/pre-step` 吞成一条 warn 继续跑——**自动压缩静默死亡**，模型切换路径则整轮失败。
  - 新 `narrowContextWindow(main, compact, policy)` 逐条复刻引擎：预留取主路由（**优先读 ALS 绑定会话的 `requestHeader().config.maxTokens`**，回落适配器 `defaultMaxTokens`）；`headroomTokens` / `thresholdRatio` / 保留量取自官方行配置并按 `modelPolicies` 的精确路由覆盖合并（新增纯函数 `resolveEnginePolicy`，畸形值一律回落官方默认 65536 / 0.8 / 0.16）；任一条不成立即放弃收窄，并新增拒绝原因 `retention-exceeds-threshold`；收窄结果同时带出引擎将实际定价的 `thresholdTokens`。
  - 组切换视图（`groups` 端点与纯视图）改读官方行的同源配置定价，超阈判定用引擎 `thresholdTokens` 而非 `窗口 × 0.8` 猜测；算不出可定价窗口的组**不再广告窗口**，避免承诺一个引擎会拒绝的数字。
- **计划文档指针：不可读时改给明确的两步指令。** 官方 `@deepseek-ai/dsh-experimental-session-search` 用自己的 `cordis.patch.yml` 把 `sessionQuery` 隔离在组内（`isolate: { sessionQuery: true }`），组外 `ctx.get('sessionQuery', false)` 取不到，因此 `plan-event` 在官方部署形态下返回 `{readable:false}` 是诚实答案，seq 指针不是常态路径。goal objective 的不可读分支现写成两步：`session_event_search(session_id=…, query="exit_plan_mode")` 找到调用事件并记下 seq → `session_event_read(session_id=…, seq=<该 seq>)` 读全文；可读分支仍是单步 `session_event_read`。两种文案都不含计划正文、不做运行时截断（`GOAL_OBJECTIVE_LIMIT` 只是断言上限）。
- **验证（分层，勿混读）**：
  - ✅ **单测**：`pnpm run check` 全绿——79 文件 / **844** 测试 + pack 闸门（0.6.3 为 822，增 22）。新增/改写：`context-window-sync.spec`（15，含「主路由预留 128k + 128k 压缩模型必须拒绝收窄」回归）、`group-switch.spec`（12）、`group-rpc.spec`（11，含同一组合经 RPC 不广告窗口）、`compaction.spec`（27，含 `compactionScope` 的策略接线、`modelPolicies` 精确覆盖、绑定会话 header `maxTokens` 优先与路由不匹配回落）、`plan-goal.spec`（28，含两步文案、可读单步、预算上限）。
  - ✅ **lab 运行时（virtual / 零真实额度，3084 + 探针 4719）**：`report-b-2026-12-10T17-56-15-005Z.json`（探针日志 `probe-b-2026-12-10T17-56-15-005Z.jsonl`）。lab 补丁加两个模型（`probe-main` 500k/maxTokens 256、`tiny-window` 500/maxTokens 128）与两个组（`deep` → tiny-window、`wide` → probe-memory 128k），压缩行设 `headroomTokens 16 / thresholdRatio 0.05 / retainRatio 0.01`。事实：`groups` 返回 `deep: 500`、`wide: 128000`（= `min(主 500k, 组压缩模型窗口)` 且按引擎预算可定价）；pin 到 `deep` 后同一轮出现 **2 次 `tiny-window` 请求，捕获到的最后消息正是压缩引擎提示词**（"You are now acting as a compaction engine…"）；改 pin 到 `wide` 后同一会话继续对话，`tiny-window` 增量 **0**。路由与环境双重证明：压缩模型跟随 pin，且窗口随 pin 变化（deep 500 → 触发；wide 128k → 不同模型，不再触发 tiny-window）。
  - ✅ **lab 终检（0.6.4 产物在基线补丁上）**：`report-final-2026-12-10T18-03-19-095Z.json` —— 实装版本 `0.6.4`，`capabilities` / `groups` / `plan-event` 均 `ok`，`newFailures: []`（`session-search-lab` 与 `auto-mode` 为既有缺包，不计入）。lab profile 保持在 0.6.4，补丁已还原到基线。
  - ✅ **C 的 lab 可读分支（官方 bundle 形态，端到端）**：`report-c-2026-12-10T18-10-10-653Z.json`（探针 `probe-c-2026-12-10T18-10-10-653Z.jsonl`）。发现并纠正了上一轮的判断：**不需要安装任何包**——profile 的 `dsh.profile.bundles` 里的 `@deepseek-ai/*` 是从 CLI 安装解析的，把 `@deepseek-ai/dsh-experimental-session-search` 加进 bundles 即可；真正挡住它的是补丁里那行**空壳** `session-search-lab`（该包 `lib/index.js` 只有 `export {}`），删掉后启动只剩既有的 `auto-mode` 缺包告警。实测事实：工具目录里 `session_search` / `session_event_search` / `session_event_read` 三个都在（28 个工具）；模型按两步指令 `session_event_search(query="exit_plan_mode")` 命中 `seq 39 | tool/call`（片段即计划正文），再 `session_event_read(seq=39)` 收到完整事件 JSON 与计划参数原文——**模型确实读到了计划正文**；同一会话 `plan-event` 返回 `{readable:false}`，正是隔离形态的预期（`sessionQuery` 在 bundle 自己的 group 里）。
  - ✅ **lab 侧改动（可回滚）**：`package.json` 的 bundles 增加 session-search（备份 `package.json.bak-c-2026-12-10T18-04-23-197Z`）；补丁删掉空壳 `session-search-lab` 行（备份 `cordis.patch.yml.bak-b-2026-12-10T17-48-09-855Z`）。其余基线未动：无 probe 模型、无 pin、无阈值覆盖。
  - ⚠️ **模型切换路径不绑定会话**：`agent/request` 的切换检查直接调私有 `compactPressure`，不经 `compactIfNeeded`，ALS 绑定不生效，仍按供应商默认组定价。不扩权覆盖私有方法，作为已知边界保留。
- **未单独发布**：0.6.4 的改动已构建并通过闸门，但没有打 `v0.6.4` 标签；它随 0.7.0 一并发布。

## v0.6.3

- **记忆蒸馏 / 识图的范围写进界面与文档**（计划「明确不做」里要求交代的一条）：这两项的能力链路没有会话可归属，永远按**部署默认供应商**的组解析，不随会话切组。设置页两张卡的路由说明、组编辑行、README 的供应商配置组一节都补了这句，避免「配了组却以为会跟随」。
本版把「单供应商多配置组」的原始计划补齐，并把上一轮（0.6.2，未发布）的会话 pin 路由修复一并带上。

- **设置页能新建 / 命名 / 删除配置组**（0.6.2 里只能编辑已存在的组，新组要靠手改设置文件）。新增 `validateGroupId` / `normalizeGroupId` / `GROUP_ID_MAX_LENGTH`：空白、超 32 字符、非 `[A-Za-z0-9_-]`、与已有 id 重复四类拒绝各有本地化文案；「新建组」只暂存（`pendingGroup`），落盘仍走原来那一次 revision-fenced 保存，取消即无痕。
- **顺手修掉一个真 bug**：`resyncGroupDraft` 的 effect 依赖里没有 `groupGroupId`，切换下拉时草稿不重载——保存会把**旧组的路由写到新组上**。现已加入依赖并同时重载显示名。
- **上下文窗口随会话 pin 收缩**（此前只能跟随供应商默认组，实测 `sid=(none)` 4/4）。官方 `resolveModelInfo(provider, model, signal)` 不带会话，但它的唯一调用点在 `compactIfNeeded` 内，而该方法 public 且引擎注释明写「subclass overrides are honored at event time」。`sessionBoundEngine` 子类只覆写这一处，在 `super.*` 外包一层 `AsyncLocalStorage.run(agent.session.id, …)`，`compactCapacity` 改读 `boundCompactionRoute`，于是窄化跟随该会话 pin 的组。方法被改名/删掉 → 原样返回官方类，退化为旧行为。`/compact` 本来就不做窗口定价，不受影响。
- **计划文档：短 objective + 会话日志指针**（替换掉被否过的「正文进 objective」）。正文会每轮被 goal 轮次驱动器注入，已否过一次；只有 `dsh-resource://plan/...` 地址又只有浏览器能解析。新链路：objective 只放标题（首行去 markdown，≤120 字符）+ 读取指令 + 地址作人工交叉参考，整条由构造保证 ≤600（不做运行时截断，截断会切掉模型唯一能执行的那句）。新增 host 端点 `plan-event`：用 `ctx.sessionQuery.searchEvents` 找到最新的 `exit_plan_mode` 调用，再 `readEvent` **先验读得到**才返回 seq；拿不到就降级成 `session_event_search` 的读法，再不可用也不失败。
- **边角**：pin 列表封顶 256（被切换的会话回移末尾，所以丢掉的都是没人动的）；pin 指向已删除组时 `activeId` 归一为 `''`；`providerGroups` schema 显式声明 `groupId`/`label`（官方设置编辑器按 schema 渲染，不补就看不到这两列）；切换件触发按钮显示当前组实际运行的窗口。
- **产物清理**：新增 `scripts/clean-lib-bundles.mjs` 并接进 `build`。tsdown 的 `clean` 不能打开（它的入口就在 `lib/types/**`，那是 tsc 的产物，清掉就没得打包），所以只清顶层旧的打包层。效果：顶层 `lib` 从 **89 个文件 / 1.95 MB** 降到 **24 个 / 638 KB**，原先累积的 `auto-review-*` 16 份、`review-timeout-*` 11 份等重复 hash 块随构建消失。
- **验证（分层，勿混读）**：
  - ✅ **单测**：`pnpm run check` 全绿——79 文件 / 822 测试 + pack 闸门。新增覆盖：组 id 校验（6）、会话绑定与并发隔离（8）、计划指针解析与解码（16）、pin 上限（3）、active 行窗口与已删组归一（2）。
  - ✅ **lab 运行时（virtual / 零真实额度，空闲 3084 / 探针 4719）**：`report-e-2026-12-10T15-50-04-167Z.json`（端点）、`report-elive-2026-12-10T15-59-46-814Z.json`（活动会话）。事实：`capabilities` ok 且 `centralSubagent` 可用；`groups` 返回 `['', 'deep', 'deep2']`；pin 裸 uuid → `activeId 'deep'`；pin `session-`+uuid → `activeId 'deep2'`；`plan-event` ok 且畸形载荷不 500；**活动会话下 `deep`/`deep2` 报 `windowTokens 128000` = `min(主 500k, probe-memory 128k)`**，默认组（压缩模型 500k）不报窗口。
  - ✅ **会话 id 形式定案**：只有 `session-<uuid>` 能解析，裸 uuid 在 `sessions.get()` 里直接 miss。此前几轮「pin 不命中」的根因就是测量脚本从 `session/list` 拿裸 uuid，与 `Session.id` 永不相等——是口径错误，不是产品逻辑。
  - ⚠️ **B 的引擎路径未验证**：两轮尝试都没能在 lab 里让压缩引擎真正跑一次压力压缩。第一轮加 `ctx.logger.info` 诊断，但宿主 info 日志在 lab 平面根本不出现在 stdout/stderr（只落 memory 插件自己的日志），`compaction` 相关行零命中；第二轮把诊断改成经 `capabilities` 的 `tools` 端点回传的`narrowingProbe`（绕开日志），但 headless 页面那两次都没进入可用 composer（`editorReady:false`，`turn:* → no-editor`），探针 `calls` 恒为 0——即根本没有回合，也就没有压缩定价。诊断已全部撤回（产物里 grep 不到 `narrowingProbe`/`TEMP-DIAG`），lab patch 已还原。**结论：RPC 侧的容量算术已实测（见上一条），引擎侧 ALS 绑定只有单测（含并发隔离）支撑，运行时未验证。**
  - ⚠️ **C 的可读路径在 lab 不可测**：`@deepseek-ai/dsh-experimental-session-search` 未安装（`session-search-lab` 自 12-09 起一直 `failed to import`），`ctx.sessionQuery` 不存在，所以 `{readable:false}` 只说明服务不在，不能当作「没有计划」的证据。
  - ✅ **设置页渲染断言 + 截图（发布硬闸门）**：无头 Edge 走 `Ctrl+Alt+,` 打开设置 → 选中「模型切换」→ 展开「按供应商预设路由」，DOM 断言：`新建组` 按钮在、`显示名` 字段在；点击 `新建组` 后出现 `组 ID` 标签、字母数字连字符提示、占位符 `deep` 且 `maxLength=32`（正是 `GROUP_ID_MAX_LENGTH`）、`创建`/`取消` 按钮齐全。证据 `report-gate-*` 与 `shots/gate-0.6.3-*.png`（截图展示的是该卡片区域；新组表单由上面的 DOM 断言覆盖，尝试把表单本身滚进画面时选择器未命中，未再为此反复重跑）。
- **未发布**之前需补：设置页新建组的截图断言（AGENTS.md 的发布硬闸门之一），以及（可选）在装了 session-search 的 lab 里跑通 `plan-event` 的可读分支。

## v0.6.2

- **修复：切换配置组后，各能力路由仍然全部走供应商默认组（会话级 pin 从未生效）。** 根因是解析调用点没有把会话 id 传下去：`resolveCapabilityRoute` 的第四个参数 `sessionId?` 是可选的，但 `compaction.ts` 与 `auto-review.ts` 都没传，于是 `sessionGroupOf` 拿到的 pin 恒为 `undefined`，组 id 退化成 `''` → 永远解析到默认组。`titleRouteCandidates` 也没有接收会话 id。修法是给这三处补上会话 id。
- **`subagentRouteOf` 结构上缺会话维度**：签名只有 `(settings, provider)`，`sessionSubagentRouteOf` 取到 `session` 后没有把 id 传进去。现新增可选 `sessionId` 形参，并让 reasoning effort 也跟随 pin 的组取值，而非固定读默认组。
- **仍未覆盖的两项（结构性缺口，不是遗漏）**：`memoryRouteOf` 与 `visionRouteOf` 的调用方是 compat 适配器，契约是**无参** `routeOf: () => Route`（部署级）。要支持会话级 pin 需改适配器回调签名，属另一处改动，本次不动，报告中单列。
- **运行时验收结果（分层，勿混读）**：
  - ✅ **title 会话命名确实随 pin 切换**。lab 双会话对照（virtual / 零真实额度）：未 pin 会话的首个非主代理请求为默认组 `mimo-v2.6-flash`；pin 到 deep 后同一位置变为 `mimo-v2.6-pro`（deep 组的 title 模型）。探针日志 `probe-r2.jsonl`。
  - ✅ **compaction / subagent 的会话 id 来源成立**：compaction 取 `GenerateOptions.sessionId`（官方压缩引擎自带），subagent 直接持有 `Session`，两者都不依赖异步作用域。运行时未逐一实测，仅有代码路径与单测支撑。
  - ⚠️ **autoReview 在本 lab 无法验证**，且此前「审查模型不跟随 pin」的判断已更正为「审查从未运行」。判定依据是插件自己的计数器：`capabilities.status` 返回 `held: true`、`allowedCalls: 0`、`skippedReadOnly: 0`，整轮无增量。根因是 lab 既未安装 `dsh-experimental-auto-review` 包、也无对应 patch 行，官方审查 gate 缺失，本插件的接管层因此一直处于 held。
  - ✅ 顺带确认了官方审查请求**确实携带会话**：`dsh-experimental-auto-review/src/index.ts:688` 设 `sessionId: agent.session.id`。代码已按 `options.sessionId` 解析，并让 pin 自身提供 provider（`sessionGroupOf` 在 provider 缺失时读 pin 的 provider），这条路径待有官方 gate 的环境才能实测。
  - ⚠️ **memory 部署级已实测**：`capabilities.status.primeMemory.route = "apigoto/deepseek-flash"`，即记忆蒸馏按扁平默认取路由，不随会话 pin。
  - ❌ **memory / vision 结构性不支持**：其调用方是 compat 适配器，契约为无参 `routeOf: () => Route`（部署级），要支持会话 pin 需改适配器回调签名，未在本次改动。
- **证据**：`tests/session-group-pin-routing.spec.ts` 7 项钉住解析层（4 正例 + 默认回落 + 跨供应商忽略）；运行时证据见上。**因 autoReview 未闭环，0.6.2 不发布**。
- **subagent 链路已通到注入点，但会话 id 对接待确认**：加临时诊断后实测 `routedSubagentRequest` 被调用两次，`session` 也确实传入（`session=session-5b1c…`），但解析到的仍是默认组。随后发现会话 id 有两种写法——`session/list` 返回**裸 uuid**，而 pin 的键（`Session.id`）是**带 `session-` 前缀**的形式。harness 已按前缀修正后重测，仍未命中，**故本条未验成**；产品侧没有证据表明路由逻辑有问题。
- **窗口收缩不随会话 pin（实测结论）**：`compactCapacity` 只能拿到 provider。诊断日志显示 `compactCapacity` 确实被调用（一轮 4 次），但 `sid=(none)` —— 普通对话请求不设 `options.sessionId`，`resolveModelInfo(provider, model)` 的签名里也没有会话，所以「借用最近一次请求的会话」这条路行不通。结论：**上下文窗口按供应商默认组收缩，不随手动切组变化**。要改变需官方压缩引擎把会话传入 `resolveModelInfo`，插件侧无法单独实现；已撤回尝试性改动并留注释。

## v0.6.1

- **修复：客户端插件整包加载失败，导致 0.6.0 新增的界面全部不出现。** `src/client/session-group-pin.ts` 从 `host-settings.js` **值导入** `withSessionGroupPin`，而该文件顶层 `import z from '@deepseek-ai/schemastery'`，于是客户端分包也 require 了 schemastery。DSH web 的模块表无法满足它，启动时报 `dsh-model-switch: import failed: require("@deepseek-ai/schemastery") missed the module table`，**整个客户端入口不加载**，`conversation.input.left` 切换件与 `sidebar.panellist` 入口因此从未注册。
- 修法：把 `withSessionGroupPin` / `normalizeSessionGroupPins` / `SessionGroupPin` 移入无宿主依赖的 `src/session-pin.ts`；`host-settings.ts` 只做转出；客户端改为从纯模块导入。
- 新增 `tests/client-boundary.spec.ts`：断言 `src/client/**` 不得**值导入** `host-settings`（`import type` 允许，编译期擦除），防止同类污染再次发生。
- **切换件不再单靠插件 RPC**：`connectionRpc` 依赖 `ctx.get('connection')`，而 `connection` 是宿主侧服务，浏览器取不到，切换件会因此恒为空。现在 provider 从 `modelSelection` 会话投影读取（与 host 同源），先请求 RPC 拿窗口数值与超限拦截，失败则回落到**客户端本地构建的视图**（组列表、当前组、切换均可用，只是不含窗口与拦截）。`connection` 也加入客户端 inject 列表。
- **lab 运行时证据（virtual / 零真实额度，DSH 0.2.2-rc.5）**：`01-session.png`（左侧菜单「配置组」入口 + 输入框左侧切换件）、`03-composer.png`（展开显示「配置组（当前）」与「Deep」）、`02-switcher-menu.png`（菜单放大）。DOM 断言：`切换配置组，当前 配置组`、菜单项 `["配置组当前","Deep"]`、侧栏行 `配置组`。
- **窗口数值与超限拦截同样取得界面证据**：给 lab 的假供应商加一个 `contextWindow: 500` 的模型并把 `deep` 组的压缩模型指向它后，菜单该行显示 `500` 与「需先压缩才能切换」，且该行 `disabled === true`（DOM 断言 `hostFacts: { text: "Deep500需先压缩才能切换", disabled: true }`）。**`500` 这个数字本身即证明请求走的是宿主 RPC**——本地回落视图不携带 `windowTokens`，只有 `answerGroupView` 会给出。
- **设置页卡片截图仍不可得（环境限制，非插件问题）**：客户端本次已确认正常加载（切换件与侧栏入口都出现），但导航到 `/#/settings` 后 `document.body.innerText` 仅 296 字符且不含「按供应商预设路由」，说明该 lab 的 web 组合没有设置页宿主。此项需在桌面端查看。
- **lab 环境缺陷一并修复**：`lab-allow-ui.mjs` / `lab-allow-catalog.mjs` 曾硬编码旧 tgz（0.5.0 / 0.5.1），跑完只恢复清单文本不重装，导致 `node_modules` 停在 0.5.0 而清单写 0.6.0——浏览器实际加载的永远是旧版。现改为自动选取最新 tgz、结束时重装回清单声明版本，并加 `lab-plugin-spec.mjs` 预检：实装版本必须等于被测 tgz 且 `lib/client.js` 含预期标记，不符即失败。

## v0.6.0

- **单供应商多配置组（2026-12-09/10）**：一个供应商可保存多个配置组，对话框内一键切换，且只影响当前会话。
  - 数据层：`ProviderGroupEntry` 增加可选 `groupId`/`label`；默认组仍走原有扁平表（存量存储无需迁移），额外的组以非空 `groupId` 落在同一数组里。新增 `groupOfId`/`groupIdsOf`/`allGroupsOf`/`groupLabelOf`/`normalizeProviderGroupExtras`/`withProviderGroupExtra`。
  - 会话绑定：新增 `sessionGroupPins` 设置，`sessionGroupOf()` 把 `sessionId` 贯穿到 `groupRoute`/`resolveCapabilityRoute`。新会话与旧会话默认用默认组；手动切换只重定向携带该 pin 的那一个会话，不写部署级配置——与既有 derive-not-write 原则一致。
  - 切换件：注册在 `conversation.input.left`（模型按钮左侧）。组少于两个时**完全不渲染**，未配置多组的部署零视觉变化。组列表显示窗口大小，超阈值的组禁止点击并提示需先压缩。
  - 设置页：「按供应商预设路由」卡片新增「配置组」下拉，可编辑默认组或任意额外组；`saveProviderGroupFenced` 增加可选 `groupId`/`label`，写额外组不会丢默认组。
  - 侧栏：新增菜单入口（`sidebar.panellist`）与对应 `main` 面板，展示全部供应商的组总览与窗口联动开关（root 作用域不重复会话级状态）。
- **上下文窗口联动（默认开启）**：`src/context-window-sync.ts` 计算 `min(主路由窗口, 该配置组压缩模型窗口)`，经 `compaction.ts` 的 llm Proxy 拦截 `resolveModelInfo` 注入。官方 `contextWindow` 属适配器自有、无会话级写入口，因此改写在插件自身的 `ctx.llm` 影子层。三条保守边界：任一侧缺容量不改写；改写后 message/pressure 预算 ≤ 0 则放弃；窗口相等或更大不动（未配置组的部署逐字节不变）。`contextWindowSync` 可关。
- **运行时验收（virtual / 零真实额度，DSH `0.2.2-rc.5` lab，3084）**：`dsh-model-switch@0.6.0` 装入 lab 后——
  - 普通轮 `lab-rc2.mjs` 全绿：适配器 push 落到 `apigoto/deepseek-flash`、settings-get 读回、蒸馏路由行匹配、委派命中、标题路由+热切换、无 incompatible 行。
  - 新增 `groups` 端点真实回调：`report-groups-2026-12-09T16-54-48-572Z.json` —— `ok:true`、`provider:"apigoto"`、`groupCount:1`、`shape:true`、`notUnsupported:true`。证明该端点在真实 host 上可用，而非回落到 `unsupported`。
  - 多组路径已端到端验证：lab 增加第二个组（`provider: apigoto` + `groupId: deep`）后，`groups` 端点返回 `groupCount:2`、`shape:true`（`report-groups-2026-12-09T17-08-52-696Z.json`），证明「配置多组 → RPC → 视图」走通；单组场景仍按设计渲染为空。
  - 注册新插槽后 composer 未回退：`lab-allow-ui.mjs --case readonly` 通过（审查豁免计数 +1、reviewer 请求 0，`allowlist-card-2026-12-09T17-09-09-006Z.png`）。
  - **仍未取得**：切换件菜单在浏览器里的像素级截图（需针对 composer 左区单独写 CDP 断言，本版未做）。
- **修复：计划文档地址模型读不到**（`src/picker/plan-goal.ts`）。「批准并设置为 goal」原先把 `dsh-resource://plan/<session>/<callId>` 写进 objective，但该协议由 `dsh-client-ui-plan` 的 `planResourceProvider` 在**浏览器端**解析会话日志，host 侧无任何工具能读它，模型拿到的是一串无法解析的地址。现在 objective 直接携带计划正文（上限 4000 字符，超长截断并注明完整计划在 `exit_plan_mode` 的 plan 参数），地址仅作人工交叉参考。
- **兼容巡检（2026-12-08，仅文档）**：`dsh-prime-memory` **0.31.2 → 0.31.4**（npm `latest`；桌面 0.31.0；0.31.3 从未发布，是跳号）。四接缝总口径**全部逐字节相同**：`cordis.patch.yml`、`dist/pipeline/runner.js`、`dist/settings.js`、`dist/index.js`；settings-get/set 引用计数 8/15、4/4、1/1 不变。改动集中在 issue #64 的房间复查（room-review）记账修复：新增 `patchMetadataQuiet`（只写 `metadata_json`，**刻意不碰 `updated_time`** —— 它既是 `canonicalRecords` 的哈希字段，又参与 aging 权重与列表排序，顺手刷新会让旧记忆「变新鲜」且让既有快照 verify 失败）、`selectPendingOrphans` 的跳过集合从 `skipped` 扩到 `{skipped, pending, no-candidate}`（原先 pending 记录每轮被重复标注，队列不收敛）、`l1.js` 有候选时不再停在终结态 `no-candidate`、`tools/index.js` 的手动重跑支持 `retryNoCandidate`。`dist/client.js` 是 G6 打包路径变化、退场筛选 UI 与 `STAR_VERSION`。这些改动方向与我们的接缝无关且更保守（保护哈希与时效），**无需适配**。dsh `latest`/`next` 仍 0.2.2-rc.5（`alpha` 0.2.3-alpha.4 仅早期信号）；vision-router 3.5.0；media-lens 0.3.12 未装；automode 0.18.0 冻结；桌面 model-switch 已升 **0.5.1**。**运行时验证（virtual / 零真实额度）**：DSH `0.2.2-rc.5` lab（3084/4719，本插件 0.5.1 + `dsh-prime-memory@0.31.4`）双轮全绿——停止端点 accepted、行全 active、无 incompatible、适配器 push `apigoto/deepseek-flash`、settings-get 读回、蒸馏路由行匹配（04:02:51）、委派命中 `mimo-v2.6-pro`、标题路由+热切换、座位自检 PASS、host stderr 无 memory/room 异常。**无需任何代码变更，按纯文档处理：只推 main，不打标签、不发 npm**。
- **兼容巡检（2026-12-09，仅文档）**：两个上游同天更新，均无需适配。
  - `dsh-prime-memory` **0.31.4 → 0.31.5**（桌面 0.31.0）。`cordis.patch.yml` 逐字节相同；`projectDistillChain` **函数体逐字节相同**；settings-get/set 计数 8/15、4/4、1/1 不变。`effectiveCfg` 本轮**有变化**，逐行核对为**纯插入**（原有逻辑零修改）：新增 `distillTemperature` 运行时覆盖（`config.js` 新键，范围 -1~2，`-1` = 跟随静态 `llm.temperature`，用 -1 而非 0 作哨兵是因为 0 是贪心解码的合法值）、早退守卫加 `tempOv === null` 条件（刻意不用 `!tempOv`，否则 0 会被当成「没配」）、返回体 `llm` 加一行 `temperature`。**与本插件 pin 的关系已核实**：`override`（`distillProvider`/`distillModel`）在 `temperature` **之前**展开且键不同，互不覆盖；`pinned` 判定仍优先。另有 issue #65 停机顺序重构（`dist/shutdown.js` 新增，`ShutdownSeq`/`TeardownChain` 显式顺序，资源释放从统一 effect 改为创建点登记）与 `llm.js` 蒸馏输出退化护栏（非空白占比 <30%、串联重复 ≥24 字符）。
  - `dsh-vision-router` **3.5.0 → 3.6.0**（跨 minor，桌面 3.5.0；改 70 删 14 增 58）。`cordis.patch.yml` **逐字节相同**，`engines.dsh` 与 peer 范围不变。`visionProvider`/`visionModel` 引用从 13 处降到 2 处——**已查清是前端重构而非契约变更**：3.5.0 的 `lib/client.js`(249KB→160KB) 那 11 处全是 UI 局部函数名（`visionModelsFor`/`visionProviderVisible` 等），3.6.0 删掉 9 个 client 相关文件后自然消失；配置读取入口 `lib/live-model-discovery.js` 的 `visionProviderPriority`（`nonEmpty(value?.provider)`）两版一致。`settings.get` 从 `index.js` 迁到 `lib/client.activation.js`/`lib/provider-profile-authority.js`，属模块拆分。
  - **运行时验证（virtual / 零真实额度）**：DSH `0.2.2-rc.5` lab（3084/4719，本插件 0.5.1 + `dsh-prime-memory@0.31.5`）双轮全绿——停止端点 accepted、行全 active、无 incompatible、适配器 push `apigoto/deepseek-flash`、settings-get 读回、蒸馏路由行匹配（04:04:21）、委派命中 `mimo-v2.6-pro`、标题路由+热切换、座位自检 PASS、host stderr 无异常。**额外核对**：探针日志中**零条**带 `temperature` 字段的蒸馏请求，证实默认 `-1` 哨兵生效、蒸馏请求体逐字不变。
  - **未验证项（既有盲区，非本轮新增）**：lab 平面从未安装 `dsh-vision-router`，故 3.6.0 的 vision 路由行为只有静态契约核对，无运行时证据。
  - dsh `latest`/`next` 仍 0.2.2-rc.5（`alpha` 0.2.3-alpha.4 仅早期信号）；media-lens 0.3.12 未装；automode 0.18.0 冻结；桌面 model-switch 0.5.1。**无需任何代码变更，按纯文档处理：只推 main，不打标签、不发 npm**。
## v0.5.1

- **免审查名单 185 → 231 条（2026-12-07 用户批准）**：补齐两个新装插件的只读工具。`dsh-free-search` 9 个（检索、缓存、天气，全部免费纯读）；`dsh-ai4scholar` 37 个只读（Zotero 本地读 4、下载/取全文 6、余额 1、检索与元数据查询 26——其中付费调用由用户显式放行，与 2026-11-20 放行 vision 同属一类）。
- **保持审查**：`auto_cite`（改写文本 + 扣费）、`sci_draw`（生成图像 + 扣费）；以及 `dsh-mcp-connector` 15 个写类、`dsh-purge-community` 44 个写类（含 `rules`、`skills`）、`dsh-browser-cdp` 29 个交互类、`dsh-prime-memory` 的 `memory_graph_admin`/`memory_migrate_workspace_identity`、`bilibili_login`/`bilibili_transcribe`。
- **来源目录**新增 `dsh-ai4scholar`（literaf）与 `dsh-free-search`（DDDMUC），并加 `ai4s_` 前缀；其余 42 个走精确名表（`search_*`/`get_*`/`read_*`/`research` 等名字过于通用，不用前缀规则，避免把别的插件同名工具误标）。
- 说明：计划里估的是 38 个（静态抽取遗漏了 `*_batch`/`*_citations`/`*_related`/`search_papers`/`search_google_scholar` 等 8 个同类工具），按实际注册清单补齐为 46，避免出现「同类工具一个免审查、一个要审查」。
- 名单 185 → **231**，长度断言同步；新增用例逐条断言 46 个已放行、2 个仍拦截，并断言两个新插件的来源可解析。
- **兼容巡检（2026-12-06，仅文档）**：`dsh-prime-memory` **0.30.2 → 0.31.0**（npm `latest` 与桌面实装一致，跨 minor）。四接缝总口径：`cordis.patch.yml` 逐字节相同；`dist/pipeline/runner.js` 的 **`effectiveCfg` 函数体逐字节相同**（`pinned` 判定仍在），新增 4 行只是把 `embedRemoteInputType` 计入 `embedOverride`，属 embedding 是否走远程的判定；`dist/settings.js` 的 **`projectDistillChain` 函数体逐字节相同**，该文件唯一变化是新增 `embedRemoteInputType` 字段（`#62` 非对称检索 `input_type`，非法值收敛为 `''`）；settings-get/set 引用计数 8/15、4/4、1/1 完全一致。`stats.js`/`config.js` 只是给该新字段加白名单门与 schema（默认 `''` = 不发送该字段，存量请求逐字不变）；`dist/client.js` 的改动是多语言文案与一句措辞（「数据保留」），无逻辑变化。新增 `dist/store/embedding*.js`、`embedding-source.js` 为向量检索能力，与本插件读写路径无交集。dsh `latest`/`next` 仍 0.2.2-rc.5（`alpha` 到 0.2.3-alpha.4，仅早期信号，桌面未跑）；vision-router 3.5.0 无变化；media-lens 0.3.12 未装；automode 0.18.0 冻结。**运行时验证（virtual / 零真实额度）**：DSH `0.2.2-rc.5` lab（3084/4719，本插件 **0.5.0** + `dsh-prime-memory@0.31.0`）双轮全绿——停止端点 accepted、行全 active、无 incompatible、适配器 push `apigoto/deepseek-flash`、settings-get 读回、蒸馏路由行匹配（04:03:06）、委派命中 `mimo-v2.6-pro`、标题路由+热切换、座位自检 PASS、host stderr 无 memory/embedding 异常。**无需任何代码变更，按纯文档处理：只推 main，不打标签、不发 npm**。
- **兼容巡检（2026-12-07，仅文档）**：`dsh-prime-memory` **0.31.0 → 0.31.2**（npm `latest`；桌面 0.31.0，隔两个 patch）。四接缝总口径**全部逐字节相同**：`cordis.patch.yml`、`dist/pipeline/runner.js`、`dist/settings.js`、`dist/index.js`；settings-get/set 引用计数 8/15、4/4、1/1 完全一致。0.31.1 只改 `dist/client.js`、内置卡片 svg 与 README；0.31.2 的 `dist/client.js` 变化是记忆图谱接入 `@antv/g6` 的星图视图（ZOOM_BAND/LOD 常量 + 多语言文案），`dist/tools/index.js` 把 `ruminate` 的 `startedAt` 由 `undefined` 改为 `null`、并给 `room_admin` 的 `affected`/`applied` 补返回字段——均不涉蒸馏链与设置读写。**运行时验证（virtual / 零真实额度）**：DSH `0.2.2-rc.5` lab（3084/4719，本插件 **0.5.0** + `dsh-prime-memory@0.31.2`）双轮全绿——停止端点 accepted、行全 active、无 incompatible、适配器 push `apigoto/deepseek-flash`、settings-get 读回、蒸馏路由行匹配（04:02:53）、委派命中 `mimo-v2.6-pro`、标题路由+热切换、座位自检 PASS、host stderr 无 memory 异常。另：桌面 model-switch 已升到 **0.5.0**。**无需任何代码变更，按纯文档处理：只推 main，不打标签、不发 npm**。
## v0.5.0

- **移除 Web 搜索与图像生成两项能力（2026-12-06 用户要求）**。删除 `src/search-provider.ts`、`src/deepseek-search-adapter.ts`、`src/client/search-capabilities.ts`、`src/image-tool.ts` 与对应测试；`host-runtime` 不再安装搜索 provider 与 `generate_image`；适配器注册表去掉 search/image 接口；`runtime-capabilities` 去掉 `searchProviderAdapters` / `imageProviderAdapters`；`client-contract` 与 `host-settings` 去掉 `searchProvider`/`searchModel`/`imageProvider`/`imageModel` 四个键；设置卡删除「Web 搜索」「图像生成」两张。
- **效果**：本插件不再向官方 `web` 注册 provider，官方「网页搜索与获取」下拉里的 `model-switch` 项随之消失（官方 `listProviders()` 列的是已注册 provider，不按 `available()` 过滤）。
- **设置卡顺序调整**：供应商配置组改为「自动审查 → 压缩 → 会话命名 → 识图 → 记忆蒸馏 → 子代理」，与外部能力路由卡片一致，两个三栏位行（记忆蒸馏、子代理）相邻垫底。
- **冻结**：`AGENTS.md` 增「已冻结：Web 搜索与图像生成路由」，禁止重新注册或恢复这两个设置卡。
- **测试**：删除 8 个只服务这两项能力的测试文件；`adapter-registry`、`capabilities-rpc`、`host-runtime.integration`、`client`、`plugin`、`settings-ui` 的相关用例按新契约重写。`pnpm run check` 全绿：66 文件 / 717 测试 + pack。
- 破坏性变更：`ModelSwitchAdapterRegistry` 不再接受 `search`/`image` 字段，能力快照不再含 `searchProviderAdapters`/`imageProviderAdapters`，故升 0.5.0。
## v0.4.86

- **免审查名单扩到 185 条（2026-12-05 用户逐条决定）**：放行 38 个只读工具 —— `dsh-mcp-connector` 11 个（catalog/status/tools_list/tool_search/tool_detail/health_check/export_config/get_editable_config/migration_preview，以及 `discover` 与 `refresh_catalog`，后两者带网络探测与缓存刷新，由用户明确放行）、`dsh-browser-cdp` 的 `bcdp_jev_status`、`dsh-purge-community` 26 个读面（资产/漏洞/PoC/证据/会话/隧道/WebShell/得分/报告等 list-get-query，含 `redteam_credential_list` 与 `redteam_poc_get` 两个**内容敏感**读，由用户明确放行）。
- **仍然排除**（名字像读但有副作用）：`bcdp_check`（勾选复选框）、`redteam_session_check`（真实发起 HTTP/TCP 并回写在线状态）、`rules`（写 AGENTS.md/CLAUDE.md）、`skills`（import/create/delete）。四者已加入测试的 `MUTATING` 断言，防止后续误加。
- 来源目录新增 `dsh-mcp-connector`、`dsh-purge-community` 两条（含 repo），并补 `mcp_connector_`、`redteam_`、`purge_` 三个前缀，保证设置卡能显示来源而不是「未知来源」。
- 名单 147 → **185**，去重断言同步；新增用例逐条断言 38 个已放行、4 个仍拦截。
## v0.4.85

- **免审查：`working_directory` 按调用参数条件放行**。无 `cd` 时是纯读，带 `cd` 时会改会话工作目录——整体放行会让 cwd 变更不经审查，而审查员看不到后续相对路径解析到哪，所以只放行读的那一半：`CONDITIONAL_RELEASES` 表 + `isReleasedForCall(name, args, list)`（名单命中 **或** 条件命中），`tools/pre-execute` 的 `exec.arguments` 经 `AutoCallContext.arguments` 传进判定。**fail-closed**：参数缺失或不是普通对象一律不放行。`DEFAULT_READ_ONLY_TOOLS` 仍是 147 条（`MUTATING` 断言继续成立，桌面 patch 无需改动）。
- **设置卡**：`decodeToolCatalog` 增 `conditional` 标记（`hasConditionalRelease`），卡片把这类行渲染在已放行区并标注「按调用参数放行」，避免代码放行而界面不显示。
- **兼容巡检（2026-12-05）**：`dsh-prime-memory` **0.29.11 → 0.30.2**（桌面 0.30.1；中间还有 0.29.12/0.29.13/0.30.0/0.30.1）。四接缝总口径：`cordis.patch.yml` 与 `dist/settings.js` 逐字节相同；`dist/pipeline/runner.js` 有改动但 `effectiveCfg` 函数体**逐字节相同**（改动落在闲置补蒸的持久排除、`runPersona` 增 `sessionId`、`workspaceIdentity` 身份轴）；`client.js` 的 settings-get/set 引用计数 **8/15/4/4/1/1 完全一致**。新增 `workspaceIdentity` 配置字段（issue #52）与 `session-mode-set`、`ext-*` 等端点，与本插件读写路径无交集。dsh `latest`/`next` 仍 0.2.2-rc.5（未移动），vision-router 3.5.0（桌面同），automode 0.18.0 冻结。
- **白名单审计（桌面 28 个插件）**：仓库与桌面名单均 **147 条且逐条一致**；`load_workspace_dependencies` 自 0.4.40 已在名单（长等待不是审查所致），`working_directory` 此前不在。静态扫描另发现 **42 个只读工具未覆盖**（bcdp 2、mcp-connector 11、purge-community 29），按「不经确认不加」留待逐条确认。
- **发布闸门固化**：`AGENTS.md` 把「发布前无头浏览器 lab 验收」写进发布序列第 3 步并立为硬闸门（设置卡渲染断言 + auto preset 行为断言 + 证据路径入 CHANGELOG）。
- **闸门证据（virtual / 零真实额度；无头 Edge + CDP 驱动真实 UI，3084/4719）**：
  - `working_directory{}` → `skippedReadOnly` **+1**、审查请求 **0** → `report-allow-ui-readonly-2026-12-05T09-50-40-555Z.json`
  - `working_directory{cd}` → 计数**不变**、审查请求 **1**（仍受审查）→ `report-allow-ui-with-cd-2026-12-05T09-53-31-173Z.json`
  - `load_workspace_dependencies{}` → `skippedReadOnly` **+1**、审查请求 **0** → `report-allow-ui-lwd-2026-12-05T09-54-18-695Z.json`
  - 卡片数据源：`recommended` **147** 条且含 `load_workspace_dependencies`、不含 `working_directory` → `report-allow-catalog-2026-12-05T10-05-13-084Z.json`；截图 `allowlist-card-*.png`
  - **未取到**：设置页 DOM 截图——本 lab 的 `dsh-web-app` 组合没有设置页宿主（`/#/settings` 仅渲染会话壳，`catalog` 仅 23 个工具），该断言只能在桌面平面完成，已如实记为缺口。
- 均为虚拟端点验证：唯一上游是 `tools/route-probe.mjs`，无任何真实供应商调用。
## Unreleased（仅文档，不发版）

- **兼容巡检（2026-11-25，仅文档）**：`dsh-prime-memory` 从 **0.26.63 前进到 0.27.8**（minor 线跳版，dsh-* dist-tags 全部刷到 0.27.8），`engines.dsh` 范围不变，覆盖本插件声明的全部线；桌面已实际运行 0.27.8 + 本插件 0.4.84（DSH `0.2.2-rc.5`）。适配面 diff（0.26.63 → 0.27.8 tarball）：`cordis.patch.yml`（`dsh-memory` 行结构）与 `dist/pipeline/runner.js`（`effectiveCfg` 静态 pin 优先级语义）**逐字节不变**；`projectDistillChain` 相同、`distill*` 键集无差异；settings-get/set RPC 注册面保持（client.js 新增的 1 处 settings-set 调用是 `bootMode` 挡位开关——同端点不同字段，与 distillChain 写入通道无冲突）；类型契约纯 additive（`bootMode` 三态、DRSC 健康态、schema 版本字段，均不在本插件读写面）。**运行时验证（virtual / 零真实额度）**：DSH `0.2.2-rc.5` lab（`D:/dsh-artifacts/rc2-diff`，3084/4719，本插件 0.4.84 构建 + `dsh-prime-memory@0.27.8`）双轮全绿——`include:dsh-memory` active、无 incompatible/did-not-activate、host 日志无 memory 错误；适配器 push 落地（`installed:true, route apigoto/deepseek-flash, replays 0`）；settings-get 读回一致；memory.log 蒸馏路由行匹配；`subagent` 回放子请求命中配置的分组固定对（委派路由完好）；标题每轮路由 + 免重启热切换照常；模型座位插槽协议自检（`watch-model-seat.mjs --self-test`）通过。视觉插件两包无更新（`dsh-media-lens` 0.3.5、`dsh-vision-router` 3.4.0 均与桌面一致）。**无需任何代码变更，按纯文档处理：仅推送 main，不打标签、不发 npm**（DSH `latest` 已转正为 `0.2.2-rc.5`（0.4.66 已声明），`alpha` 0.2.3-alpha.2 仅早期信号；automode 0.18.0 冻结中）。注：本文件中部另有 0.4.5x 时代遗留的 `## Unreleased` 章节（历史记录，未清理）。
- **兼容巡检（2026-11-26，仅文档）**：`dsh-prime-memory` 从 **0.27.8 前进到 0.29.0**（桌面已装；npm `latest` 已再到 **0.29.1**），`engines.dsh` 范围不变。适配面 diff（0.27.8 → 0.29.0 → 0.29.1）：`cordis.patch.yml`（`dsh-memory` 行结构）与 `dist/pipeline/runner.js`（`effectiveCfg` 静态 pin 优先级语义）**逐字节不变**；`projectDistillChain` 三版相同、`distill*` 键集无差异；声明面（`dsh.plugin.json` engines/components、`package.json` 的 dsh 字段与 pluginDependencies）三版一致；settings-get/set RPC 端点注册面保持——新增的 2 处引用是 prime-memory 自身设置页的采集/蒸馏总开关（`{ capture: v, distill: v }`，同端点不同字段）与一条注释，与 distillChain 写入通道无冲突；0.29.0 新增 `store/boot-mode` 模块、0.29.1 仅 UI 星标文案与 g6 打包路径修正——均不在本插件四条读写接缝上。**运行时验证（virtual / 零真实额度）**：DSH `0.2.2-rc.5` lab（`D:/dsh-artifacts/rc2-diff`，3084/4719，本插件 0.4.84 构建 + `dsh-prime-memory@0.29.0` 桌面同款）双轮全绿——`include:dsh-memory` active、无 incompatible/did-not-activate、host 日志无 memory 错误；适配器 push 落地（`installed:true, route apigoto/deepseek-flash, replays 0`）；settings-get 读回一致；memory.log 蒸馏路由行匹配；`subagent` 回放子请求命中配置的分组固定对；标题每轮路由 + 免重启热切换照常；模型座位插槽自检通过。0.29.1 经静态 diff 确认适配面与 0.29.0 完全一致（结论覆盖）。**无需任何代码变更，按纯文档处理：仅推送 main，不打标签、不发 npm**（DSH `latest` 0.2.2-rc.5 已声明、`alpha` 0.2.3-alpha.2 仅早期信号；视觉插件两包无更新；automode 0.18.0 冻结中）。

- **兼容巡检（2026-11-27，仅文档）**：`dsh-prime-memory` 从 **0.29.0/0.29.1 前进到 0.29.4**（npm `latest` 与桌面安装一致），`engines.dsh` 范围不变。适配面 diff（0.29.1 → 0.29.4 仅 11 变更 + README 截图资源替换；0.29.0 → 0.29.4 四接缝总口径）：`cordis.patch.yml`（`dsh-memory` 行结构）、`dist/pipeline/runner.js`（`effectiveCfg` 静态 pin 优先级）、`dist/settings.js`（`projectDistillChain`）、`dist/index.js` **全部逐字节不变**；声明面（`dsh.plugin.json` engines/components、`package.json` 的 dsh 字段/依赖/pluginDependencies）一致；settings-get/set RPC 端点引用计数完全一致；`dist/client.js` 的变化仅为星标提示文案多语言（UI 层）——均不在本插件四条读写接缝上。**运行时验证（virtual / 零真实额度）**：DSH `0.2.2-rc.5` lab（`D:/dsh-artifacts/rc2-diff`，3084/4719，本插件 0.4.84 构建 + `dsh-prime-memory@0.29.4`）双轮全绿——`include:dsh-memory` active、无 incompatible/did-not-activate、host 日志无 memory 错误；适配器 push 落地（`installed:true, route apigoto/deepseek-flash, replays 0`）；settings-get 读回一致；memory.log 蒸馏路由行匹配；`subagent` 回放子请求命中配置的分组固定对；标题每轮路由 + 免重启热切换照常；模型座位插槽自检通过。**无需任何代码变更，按纯文档处理：仅推送 main，不打标签、不发 npm**（DSH `latest` 0.2.2-rc.5 已声明；适配的视觉插件 `dsh-vision-router` 无更新 3.4.0；`dsh-media-lens` 0.3.5→0.3.9 非适配对象，其与本插件唯一接触点是 allowlist 工具来源标注且 `media_read_*` 工具名未变，无影响；automode 0.18.0 冻结中）。

- **兼容巡检（2026-11-28，仅文档）**：`dsh-prime-memory` 从 **0.29.4 前进到 0.29.5**（npm `latest` 与桌面一致）。适配面 diff（0.29.4 → 0.29.5 仅 7 文件）：`cordis.patch.yml`、`dist/pipeline/runner.js`、`dist/settings.js` **逐字节不变**；`dist/index.js` 的变化仅为 fileLogger 的 effect 清理（beforeExit 监听器泄漏修复，issue #51，host 生命周期层）；声明面（engines / dsh 字段 / pluginDependencies）一致；RPC 端点引用计数完全一致——均不在四条读写接缝上。**运行时验证（virtual / 零真实额度）**：DSH `0.2.2-rc.5` lab（`D:/dsh-artifacts/rc2-diff`，3084/4719，本插件 0.4.84 构建 + `dsh-prime-memory@0.29.5`）双轮全绿（行激活、适配器 push `apigoto/deepseek-flash`、settings-get 读回、蒸馏路由行匹配、委派路由命中、标题路由+热切换）。另：**`dsh-vision-router` 3.4.0 → 3.5.0**（npm 有新版，桌面仍 3.4.0）静态审查接缝五项全不变（行 id/name、`providers` schema 形状 `{provider, model, fallbacks[]}`、镜像常量 32/512、导出面、dsh 支持窗口 range 覆盖 rc.5）——用户更新 3.5.0 无兼容风险；变化集中在其自身 OCR/native 功能。`dsh-media-lens` 桌面已卸载（非适配对象，无影响）。**无需任何代码变更，按纯文档处理：仅推送 main，不打标签、不发 npm**（DSH `latest` 0.2.2-rc.5 已声明；automode 0.18.0 冻结中）。

- **兼容巡检（2026-11-29，仅文档）**：`dsh-prime-memory` **0.29.5 → 0.29.8**（三连跳；npm `latest` 0.29.8，桌面 0.29.6）。四接缝总口径（0.29.5 → 0.29.8）：`cordis.patch.yml`、`dist/pipeline/runner.js`、`dist/settings.js`、`dist/client.js` **全部逐字节不变**；声明面（engines/components/dsh 字段/依赖）一致；settings-get/set RPC 引用计数完全一致。逐段变化：0.29.6 新增 `dist/audit/` 人格泄露审计模块（persona-leak/scrub/retire/terms + 定时器，默认开、只报告不删、零 LLM——`persona-scrub.js` 不触及 distill/settings，与本插件四条接缝无关）；0.29.7 仅 `util/lock.js`；0.29.8 仅 `llm.js` 类型与实现微调。`dist/index.js` 的唯一变化是 `registerPersonaAuditTimer` 的挂载调用。**运行时验证（virtual / 零真实额度）**：DSH `0.2.2-rc.5` lab（3084/4719，本插件 0.4.84 构建 + `dsh-prime-memory@0.29.8`）双轮全绿——行 active、适配器 push `apigoto/deepseek-flash`、settings-get 读回、蒸馏路由行匹配（04:37:40）、委派路由命中 `mimo-v2.6-pro`、标题路由+热切换；persona audit 定时器首轮在启动 5 分钟后（lab 窗口内未触发）故无其日志，其注册不产生错误、host stderr 无 memory/audit 异常；座位自检 PASS。另：`dsh-vision-router` npm 仍 3.5.0（桌面 3.4.0，3.5.0 已于 11-28 完成静态审查接缝全不变），无新增版本；`dsh-media-lens` 桌面未装。**无需任何代码变更，按纯文档处理：仅推送 main，不打标签、不发 npm**（DSH `latest` 0.2.2-rc.5 已声明，`alpha` 0.2.3-alpha.3 仅早期信号；automode 0.18.0 冻结）。

- **兼容巡检（2026-12-02，仅文档）**：`dsh-prime-memory` **0.29.8 → 0.29.9**（npm `latest`，桌面已同步）。适配面 diff 仅 3 文件：`cordis.patch.yml`、`dist/pipeline/runner.js`、`dist/settings.js`、`dist/index.js` **全部逐字节不变**；声明面（engines/components/dsh 字段/依赖）一致；settings-get/set RPC 引用计数完全一致。`dist/client.js`（+69/-39 行）变化经逐行筛查**确认纯 UI 层**：星标提示文案的 `STAR_VERSION` 常量升级与 `STAR_SUPPORT_KEY`/`STAR_DISMISS_KEY_V1_V2` 的 localStorage 标记（反馈卡已支持/稍后再看），无任何 rpc/distill/settings 行为改动。**运行时验证（virtual / 零真实额度）**：DSH `0.2.2-rc.5` lab（3084/4719，本插件 0.4.84 构建 + `dsh-prime-memory@0.29.9` 桌面同款）双轮全绿——`include:dsh-memory` active、适配器 push `apigoto/deepseek-flash`、settings-get 读回、蒸馏路由行匹配（04:05:50）、委派命中 `mimo-v2.6-pro`、标题路由+热切换、座位自检 PASS、host stderr 无 memory 异常。另：`dsh-vision-router` npm 仍 3.5.0（桌面 3.4.0）；`dsh-media-lens` npm 由 0.3.9 到 **0.3.11** 但桌面未安装且非适配面（仅 allowlist 工具来源标注，`media_read_*` 工具名未变）——记录不巡检。**无需任何代码变更，按纯文档处理：仅推送 main，不打标签、不发 npm**（DSH `latest` 0.2.2-rc.5 已声明；automode 0.18.0 冻结）。

- **兼容巡检（2026-12-03，仅文档）**：`dsh-prime-memory` **0.29.9 → 0.29.10**（npm `latest`；桌面仍 0.29.9，为相邻 patch）。适配面 diff 仅 3 文件：`cordis.patch.yml`、`dist/pipeline/runner.js`、`dist/settings.js`、`dist/index.js` **全部逐字节不变**；声明面一致；settings-get/set RPC 引用计数完全一致。`dist/client.js`（+31/-15）逐行筛查确认**纯 UI**：星标反馈卡的 `STAR_VERSION` 常量升级与「描边胶囊」样式重做（star/我已支持/issue 三动作外观统一，仅 CSS 与 copy），新增行零命中 rpc/settings/distill/behavior 关键词。**注**：settings-get 响应已出现 `injectBootMode`/`extractBootMode` 两个新字段（上游 bootMode 三态扩展的一部分），与本插件写入的 `distillChain`/`distillProvider` 等字段无交集——读回一致性照常。**运行时验证（virtual / 零真实额度）**：DSH `0.2.2-rc.5` lab（3084/4719，本插件 0.4.84 构建 + `dsh-prime-memory@0.29.10`）双轮全绿——全部插件行 active（含 `model-switch-vision-router-compat`）、无 incompatible/did-not-activate、host stderr 无 memory 异常；适配器 push `installed:true, route apigoto/deepseek-flash`；settings-get 读回；蒸馏路由行匹配（04:07:46）；委派命中 `mimo-v2.6-pro`；标题路由+热切换；座位自检 PASS。另：`dsh-vision-router` 仍 3.5.0（桌面 3.4.0）；`dsh-media-lens` npm 0.3.11→0.3.12 但未装且非适配面——记录不巡检。**无需任何代码变更，按纯文档处理：仅推送 main，不打标签、不发 npm**（DSH `latest` 0.2.2-rc.5 已声明；automode 0.18.0 冻结）。

- **兼容巡检（2026-12-04，仅文档）**：`dsh-prime-memory` **0.29.10 → 0.29.11**（npm `latest`；桌面 0.29.10，相邻 patch；桌面 `dsh-vision-router` 已升到 **3.5.0**，该版本接缝已于 11-28 静态审查通过，本次无需重审）。适配面 diff 7 文件：`cordis.patch.yml`、`dist/pipeline/runner.js`、`dist/settings.js`、`dist/index.js` **全部逐字节不变**；声明面一致；settings-get/set RPC 引用计数完全一致。变化集中在 `dist/pipeline/ruminate.js`（+29 行，issue #58 根因 B：孤儿候选预标记在 finalize 与轻量刷新两条收尾路径都要挂，原先只内联在 finalize 导致未执行）、`dist/pipeline/relabel.js`、以及 `dist/client.js` 仅 `STAR_VERSION` 一行——三者对 `distillChain/distillProvider/settings-*` 关键词命中均为 **0**。**运行时验证（virtual / 零真实额度）**：DSH `0.2.2-rc.5` lab（3084/4719，本插件 0.4.84 构建 + `dsh-prime-memory@0.29.11`）双轮全绿——停止端点 accepted、行全部 active、无 incompatible、适配器 push `apigoto/deepseek-flash`、settings-get 读回、蒸馏路由行匹配（04:04:44）、委派命中 `mimo-v2.6-pro`、标题路由+热切换、座位自检 PASS、host stderr 无 memory 异常。**无需任何代码变更，按纯文档处理：仅推送 main，不打标签、不发 npm**（DSH `latest` 0.2.2-rc.5 已声明；automode 0.18.0 冻结；`dsh-media-lens` 0.3.12 未装且非适配面）。

## v0.4.84

移除模型席位接管：对话输入框的模型菜单恒为官方 ModelSelect（智能体团队开关确定性可见），计划审核卡保持插件完整形态。

- **背景**：0.4.83 的门控开关经真机评估被认为无存在必要——官方菜单+插件卡即最终形态（用户裁决）；
- **变更**：删除 `conversation.input.model` 席位注册及 ModelSeat/seat-options 转发整链；`conversation.composer`（计划审核卡）成为唯一 slots.inject（无条件注册）；撤销 0.4.83 新增的 `seatTakeover` 配置、设置卡开关与相关 locale；
- **行为**：升级后模型菜单从 ms 形态切换为官方形态（与 0.4.83 默认态一致，无开关可切回）；计划审核卡的执行模型选择/设为目标等全部功能不变；宿主侧路由不变；
- **测试**：席位相关用例移除/改写为 composer 断言，737 用例全绿。
## v0.4.83

新增：`model-switch.seatTakeover` 配置开关（默认关闭），让智能体团队开关在默认部署下确定性可见。

- **背景**：0.4.82 修复审核卡后，团队开关仍受声明竞态支配（官方组合结构性先注册，接管席位无 renderSlot 授权，无人渲染开关行）。
- **方案**：默认不再注册接管席位——官方 ModelSelect 渲染模型菜单（含官方选项行，团队开关恒在），审核卡与宿主侧路由不受影响；设置卡新增「接管模型菜单」开关，开启后恢复 ms ComposerPicker（团队开关退化为 best-effort），改动需重载宿主生效。
- **默认值变更语义**：升级后模型菜单从 ms 形态切换为官方形态（用户可自行开回）。
- **测试**：门控两态（关=无席位注册+卡在；开=席位注册+卡在）+ 既有 20 注册用例全绿。
## v0.4.82

修复：0.4.81 起退出计划模式的审核卡退化为官方两按钮卡（批准/继续计划），且模型菜单随安装顺序随机回退官方——children 声明的排他所有权竞态。

- **根因**：0.4.81 给 `conversation.input.model` 座位注册新增的 children 声明（`conversation.input.model.options`）撞上官方 model-selection 的同一声明。官方 slots 运行时对 child 声明实行排他所有权（`Declaring is claiming`）：先注册者拥有，后声明者注册时直接抛 `already declared`。官方组合与插件组合的注册顺序不稳定：官方先到时 model-switch 的座位工厂抛错，同一回调内的 composer 注册（PlanReviewCard）被连坐跳过——菜单与审核卡双双退化为官方形态（真机实测）；本插件先到时官方反被炸，菜单与卡侥幸全好（lab 复现时恰好如此，0.4.81 验收因此通过）。
- **修复**：① `conversation.composer`（审核卡）注册提前并独立成段，不再依赖座位工厂的成败；② 座位工厂内 children 声明改为冲突降级——命中 `already declared` 时退回 0.4.80 形态的无声明注册（座位永远注册成功），仅在声明被官方持有时放弃 options 行转发（团队开关可见性退化为先到先得）；③ 无关错误照常上抛。
- **已知限制**：接管座位时官方 options 行（团队开关）的转发依赖声明所有权——本插件先注册时可见、官方先注册时不可见。稳定转发需要上游提供非排他声明或 renderSlot 授权转移的公共接缝（已记录于 `docs/dsh-compat-watch.md`，待上游提案）。
- **回归测试**：`tests/picker/registration.spec.ts` 新增冲突降级三例：官方先声明→降级注册（座位+卡双存活）、本插件先声明→保留声明、无关错误→照常上抛。
## v0.4.81

修复：接管 composer 模型座位后，「启用智能体团队协作」开关（及一切挂载在官方 `conversation.input.model.options` 子插槽上的选项行）从根页消失。

- **根因**：`installComposerPicker()` 以 priority -10 抢注 `conversation.input.model` 座位后，ComposerPicker 的根页不渲染官方 `conversation.input.model.options` 子插槽；`dsh-client-ui-agent-team` 的 TeamModeToggle 唯一挂载点正是该插槽，因此自座位接管起该开关在所有部署上永不显示。
- **修复**：座位注册声明官方 options 子插槽（与官方 ui-model-selection 注册同形）；`ModelSeat` 把运行时下发的 child-slot render share 结构化转发给 ComposerPicker；新增 `src/client/picker/seat-options.ts` 组装官方 owner 契约（locked/dismiss/reportFailure），根页在 Model/Effort/Context/Fast/Thinking 行之后渲染贡献行；`renderSlot` 缺失（旧 DSH 无该插槽）时跳过渲染，零破坏。
- **实现面**：`renderOptions` 为可选 prop（exactOptionalPropertyTypes 下显式 undefined）；children 声明以运行时对象展开（pinned devDependency 的类型先于该 key，类型层豁免，运行时声明有效）。
- **验收（lab 无头浏览器，虚拟端点零真实额度）**：接管态根页从「模型 gpt-6.1-sol / 推理等级 Default」变为「模型 / 推理等级 / 启用智能体团队协作 ⓘ」；开关点击后 aria-checked false → true（800ms 内稳定），状态跨宿主重启持久；`pnpm run check` 全绿（tsc + tsdown + 740 测试含新增 seat-options 3 项 + pack 闸门）。
- **零触碰**：directory/select 流程、plan 审查卡、provider lock、antigravity、家族分组逻辑不变。

## v0.4.80

回退版：内容与 0.4.72 完全一致。

- 撤销 v0.4.73~v0.4.79 的全部破甲适配改动。
- 代码回退到 b0de2aa，破甲适配代码保留在 purge-adaptation-frozen 分支。
- 发此版目的是让 npm latest 从 0.4.79 回到干净状态。

## v0.4.72

纯读免审查默认白名单第三次校准（126 → 147 条，按 2026-11-22 桌面 live 工具带 + 用户当日确认放行）。

- **背景**：0.4.69 校准后桌面又激活了六个新工具来源（dsh-bilibili-summary 0.1.3、dsh-media-lens 0.3.5、dsh-video-storyboard 0.7.6、dsh-video-studio、dsh-meme-radar、dsh-windows-mcp 0.2.11），live 会话工具带实测出现 21 个未覆盖新工具；另有两个新核心读工具（`user_terminal_list` / `user_terminal_read`）未入 `CORE_TOOLS` 标注。
- **纯读/呈现新增 13**：core `user_terminal_list`、`user_terminal_read`（列出/读取用户侧栏终端，不运行任何命令）；dsh-windows-mcp `windows_mcp_doctor`（安装勘察 + UIA 只读探针）；dsh-meme-radar `meme_query`、`hotlist_scan`（梗库查询与热榜抓取）；dsh-bilibili-summary `bilibili_video_info`、`bilibili_series`、`bilibili_subtitles`（元数据/合集枚举/字幕轨拉取）；dsh-video-storyboard `video_help`、`video_probe`、`video_storyboard_settings`（手册/容器元数据/设置页 URL，零图像 token）；dsh-video-studio `studio_status`、`studio_open`（工单状态与看板 URL，present 类）。
- **用户放行新增 8（2026-11-22 确认，沿 2026-11-20 vision 先例）**：dsh-media-lens `media_read_image/audio/pdf/video`（本地文件送配置的识图/omni 模型，额度 + 内容出网）；dsh-video-storyboard `video_locate`、`video_storyboard`、`video_subtitles`、`video_zoom`（视频帧/字幕条送视觉模型 + ASR）。放行仅免审、不扩权。
- **明确排除（测试断言锁定）**：`bilibili_login`（写存储登录态）、`bilibili_transcribe`（首次运行建私有 venv、下载 whisper 模型与音频）、`meme_add`（写梗库）；`schedule_edit` 与委派三件套维持排除不变。
- **来源目录**：`SOURCE_CATALOG` 新增 6 源——dsh-bilibili-summary（github.com/Adamaik/dsh-zcode-plugins，monorepo 的 packages/bilibili-summary）、dsh-media-lens（github.com/drscrewdriver/dsh-media-lens）、dsh-video-storyboard（github.com/SAOS-3624/dsh-video-storyboard）、dsh-video-studio（github.com/vandoor7-droid/dsh-video-studio）、dsh-meme-radar（github.com/vandoor7-droid/dsh-meme-radar）、dsh-windows-mcp（github.com/helloHub1212/dsh-windows-mcp）；前缀规则新增 `bilibili_` / `media_read_` / `video_` / `studio_` / `meme_`（与 `memory_` 无前缀冲突），单名表新增 `hotlist_scan` / `windows_mcp_doctor`；`CORE_TOOLS` 补 `user_terminal_list` / `user_terminal_read`。不删除任何既有条目（bcdp_*/univer_*/mineru 等在本部署未激活但其他配置可达，保留无害）。
- **桌面存量提醒**：profile `cordis.patch.yml` 里 2026-11-01 写入的 84 条已保存 `autoReviewAllowlist` 会遮蔽默认值（0.4.69 的 126 条因此未在桌面生效过）；升级本版后需把保存表同步为 147 条才实际生效（skipReadOnly 每次调用现读设置，patch 变更热生效）。
- **测试**：`tests/tool-allowlist.spec.ts` 数量断言 126 → 147；MUTATING 列表 +3（bilibili_login / bilibili_transcribe / meme_add）；新增 2026-11-22 放行 8 条与纯读 13 条的覆盖断言、6 个新来源的 repo 解析断言、user_terminal_* 的 core 解析断言。
- **验证**：`pnpm run check` 全绿；`skippedReadOnly` 计数仅 auto preset 会话增长（验证会话非 auto），沿 2026-11-01 先例以配置级 + 单测为验收口径。

## v0.4.71

修复设置页供应商下拉中 DVR 孪生路由仍与基座成对出现的问题（桌面 0.4.70 实测截图报告）。

- **根因**：0.4.69 的孪生去重只加在分组编辑器**顶层**的供应商下拉（`groupProviderChoices`），而设置页其余全部供应商下拉——识图/记忆/压缩/命名/审查各能力卡的提供商下拉，以及**分组编辑器内每一行**（压缩/审查/命名/记忆/识图/子代理）的提供商下拉——都直接走共享构建器 `deriveRouteChoices`，原样列出目录中的 DVR 孪生（显示名「某某 + 自动识图」，id `<base>-vision`）。
- **修复（`src/client/main-row-controller.ts`）**：去重下沉到 `deriveRouteChoices`——构建列表后隐藏「id 以 `-vision` 结尾、基座 id 也在列表中、且不是当前选中值」的条目，一次覆盖所有下拉。三条保护：孤儿孪生（基座不在列表）仍显示，存量配置可达；当前选中值永不隐藏，已存孪生 id 的路由保持可见可改；models 列表与 unavailable 回退不变。`groupProviderChoices` 的列表级过滤随之移除（已继承），保留「存储孪生键且基座也已配置则跳过」的兜底。
- **测试**：`tests/client-controller.spec.ts` 新增 `deriveRouteChoices` 孪生去重组（基座在列表时隐藏 / 孤儿与当前选中保留 / 存量孪生路由的 models 不丢）；既有 `groupProviderChoices` 三例回归不变。注：`settings-ui` 规格对 `main-row-controller` 有 vi.mock，下拉内容以 client-controller 单测为准。
- **验证**：`pnpm run check` 全绿。本改动为客户端纯函数投影，不触运行面；0.4.70 的 lab 矩阵（适配行行为）不受影响。桌面升级 0.4.71 后，设置页全部供应商下拉不再出现「+ 自动识图」孪生条目。

## v0.4.70

0.4.69 lab 实测两条遗留观察的插件侧改进（维护版）：

- **适配行慢启动韧性**：记忆/识图适配行的重试预算从 8 次/约 18 秒扩到 **16 次/约 2.5–3 分钟**（`attempt >= 16`、间隔上限 10s）。慢启动宿主上目标 RPC/行可能在本行激活数分钟后才就绪——0.4.69 lab 实测 DVR 的网络探测把组合拖到分钟级，旧预算耗尽后适配行静默到下一次设置变更。静态 pin 门槛 `PIN_AFTER_ATTEMPTS` 4 → 8（保持预算一半，pin 不再过早压制 live 形态）。
- **skip 语义细分**：记忆适配行新增 `live-unavailable`（live 接口不可达/重试耗尽），`no-route` 仅表示路由未配置；表单写失败归入 `live-rejected`。
- **记忆卡状态行**：设置页记忆卡显示适配状态（已接管/未配置/让位/未装/live-unavailable/被拒），慢启动场景在页面直接可见，不再需要翻日志（镜像识图卡 0.4.69 的状态行模式）。
- **命名槽位冲突检测与指引**：session-titles bundle 排在 dsh-model-switch 之后时，本插件对 `optional-session-title-all-prompts` 的禁用无法命中后置层插入的行（Include 语义限制），官方命名行与接管行撞单注册位，并连带 prime-memory settings-set 把组合告警当内部错误回滚。0.4.70 起接管行检测到组合树中存在已启用的官方命名行时输出 `NAMING_CONFLICT_GUIDANCE`（两个修法：调整 bundles 顺序 / profile 补丁显式禁用）；README（zh/en）新增同款故障排查小节；`docs/seam-gap.md` 归档两条上游观察（跨层 disable 缺失；settings-set 对无关组合告警的严格回滚）。
- **打包卫生**：`package.json` 增加 `prepack: pnpm run build`——`pnpm pack` 此前不触发任何构建，直接打包现存 lib/（0.4.69 lab 首轮因此装到修复前的旧构建，浪费一整轮排查）。
- **测试**：新增 `live-unavailable` 用例、`NAMING_CONFLICT_GUIDANCE` 内容用例、记忆状态行交互用例。
- **验证（virtual / 零真实额度）**：DSH `0.2.1-rc.5` lab（`dsh-lab`，3082/4731，本地 0.4.70 构建 + `dsh-vision-router@3.4.0` + `dsh-prime-memory@0.26.24`）：
  - **慢启动零触碰收敛（本轮核心主张）**：lab 预置与 0.4.69 相同的实验配置（apigoto 组 memory/vision pin + effort、孪生默认供应商、DVR 种子链），并预先禁用 `optional-session-title-all-prompts` 保持组合干净。启动后**不做任何设置变更**等待慢启动完成：`status.primeMemory = {installed:true, route apigoto/mimo-v2.6-flash, replays:0}`、`status.visionRouter = {installed:true, replays:0}`——0.4.69 同场景记忆适配行需要手动触发一次设置变更（replays 1-2）才收敛，扩展预算（16 次/约 2.5–3 分钟）覆盖了 DVR 网络探测拖慢的组合窗口。记忆 live 读回 effort=high（全局 + l1 逐层）；DVR 行 providers 首行写入 `apigoto/mimo-v2.6-flash`、种子链保留（0.4.70 回归无退化）。
  - **组合冲突与告警**：热重载移除 optional 行禁用后，组合回到冲突态（settings-set 再次以 "1 entry did not activate" 回滚——复证 0.4.69 的观察）。该宿主的插件 warn 不落 stdout/文件日志（仅 DVR 自带文件日志可见），告警的发出改由单元测试直接断言：`tests/session-title.spec.ts` 新增聚焦用例（启用官方行的 bench 装置 → apply 后 warns 含 "official naming row is enabled" 与 "optional-session-title-all-prompts"），既有两例精确断言同步滤除这条一次性启动诊断。50/50 通过。
  - 证据：`dsh-artifacts\lab-0470-final-patch.yml`（终态补丁快照，含 DVR 首行写入与 effort 推送持久化）、`lab-0470-host.log`、`probe-0470.jsonl`（零模型调用，全部为配置面验证）。宿主与探针已停止，3082/4731 已释放，lab 恢复为 npm 0.4.62（DVR 卸载、补丁还原）。

## v0.4.69

四项用户请求的能力一次落地（2026-11-20）：**识图路由适配 dsh-vision-router**、**孪生供应商配置组合并**、**记忆蒸馏思考强度**、**纯读免审查白名单校准**。

- **识图模型（Vision Router compat，PRODUCT.md 范围修订）**：新增第六项能力路由。`visionProvider`/``visionModel` 平铺对 + 供应商分组 pin；解析与记忆蒸馏同构（部署默认供应商——`agent-default-model` 行，经 canonical 化——的分组 → 平铺对）。语义为**托管首行（managed head）**：配置对成为 DVR `providers` 链首行（主路由），用户自有链路原序保留为降级后备；清空两字段 = `no-route` 不动链；DVR 未装 = no-op。**写入走核心公开服务 ConfigEditor**（`ctx.configEditor.edit(entry, change)`——与 DVR 自己的设置门面同一边界；其 HTTP `local-settings` 端点有 BrowserAuth 围栏，进程内不可用，已否决）：文件锁、DVR 自身 Config schema 校验（`providers` 在其 schema 中声明）、原子写、按条目热重载——改路由无需重启。新模块 `src/vision-router-route.ts`（纯规划器：前插/去重/替换会话内 adopted 旧首行/无效行过滤/32 行上限镜像）+ `src/vision-router-compat.ts`（适配行：loader/patch-context + loader/entry-init + internal/service('configEditor') + 1.5s sweep + 指数退避；**先比较后写**防 recompose 环——prime-memory 实测过的 ~6s 环教训；读回验证才置 installed）。cordis.patch.yml 新增 `model-switch-vision-router-compat` insert 行；package.json exports/`tsdown` 同步。RPC `status.visionRouter` 与客户端解码对齐 primeMemory。设置页新增「识图模型」卡（含分组 pin 提示与适配状态行）与分组编辑器第六行「识图」；选型不过滤模型能力（与记忆卡一致，文案提示应选支持图片输入的模型）。
- **孪生分组合并**：DVR 为每个启用的文本供应商注册 ${provider}-vision` 孪生路由（会话开「👁 识图」即切到 twin），此前同一供应商会存出两个配置组（桌面实测 `yijia925` 与 `yijia925-vision` 并存）。现在：`normalizeProviderGroups` 读取时折叠 twin → 基座（基座字段优先、twin 补空、无基座则改键），下次组保存即从存储清除；`groupOfCanonical`（基座优先、回退原键）用于全部能力解析与 subagent effort 读取——twin 会话按基座组路由；部署默认供应商读取（`deploymentDefaultProviderOf`，从 prime-memory-compat 提取共享）同样 canonical 化（桌面 `agent-default-model` 就是 twin）；分组下拉不再单列有基座的 twin（孤儿 twin 保留可见）。已知耦合：`-vision` 后缀是 DVR 保留命名约定（其自身同步按 `endsWith('-vision')` 跳过），DVR 改名则折叠失效（可见不静默），compat-watch 新增条目监控。
- **记忆蒸馏思考强度**：`memoryReasoningEffort` 平铺 + 分组 pin，`memoryRouteOf` 返回 `MemoryRoute`（分组 effort → 扁辅 effort，镜像 subagentRouteOf）。适配行推送扩展：`distillLayerChains` 每层条目与顶层 `reasoningEffort` 同时携带（prime-memory 运行时按 `entry.reasoningEffort || globalEffort` 解析；`''` = 自动）；`memoryLiveMatchesRoute` 幂等比较扩展到 effort。设置页记忆卡与分组「记忆蒸馏」行各加 effort 下拉（选项 = 所选模型 `reasoning.efforts` + 「自动（跟随模型）」，`Field` 组件新增 `emptyLabel`；值域为 prime-memory `EFFORT_CHOICES` 子集，其发送侧自带「模型声明支持才发」钳制）。客户端新增独立 `saveMemory` 保存通道（ops 含 effort 字段）。
- **纯读免审查白名单 84 → 126 条**（按当前桌面全工具清单校准 + 用户 2026-11-20 明示放行）：纯读新增 16（core `schedule_view`；DVR 本地像素/呈现 8：`vision_colors/crop/trace/extract_foreground/materialize/pixel_diff/html_screenshot/present`；univer 只读 4：`univer_status/inspect/lint/api`；mineru 只读 3：`get_task_progress/get_recent_logs/wait_for_task`）；**用户放行 26**（DVR 模型调用 6：`vision_describe/bootstrap/ground/detect/ocr/long_screenshot_ocr`——耗额度/图片出网，用户接受；`mcp__mineru-mcp__document_parse`；core 3：`todo_write/update_goal/list_subagent_models`；prime-memory 写类 16：现行 9 + 旧名兼容 7，按名匹配惰性）。`schedule_edit` 经用户同日复核后**保持送审**（可修改/删除其他会话所建任务）。委派类（`subagent/subagent_fork/spawn_teammate`）维持硬排除——放行会使子会话丢失 auto 预设（无审查子代理），技术不变量。来源目录新增 `dsh-vision-router`（github ysr666）、`dsh-univer-office`（github dream-num）、`mcp:mineru-mcp`（**gitee** vandoor2——repo 断言放宽为 github|gitee）；前缀规则 `vision_`/`univer_`、MCP 映射 `mineru-mcp`；`CORE_TOOLS` 标注补 `run_code/schedule_view/schedule_edit/list_subagent_models`。放行仅免审、不扩权。
- **测试**：新 `tests/vision-router-compat.spec.ts`（规划器全语义/visionRouteOf/install 生命周期 8 例：edit 落地且 current 其余键原样、幂等不写、换路由原位替换、no-route/no-row/no-seam/rejected、deploymentDefaultProviderOf canonical 化）；`provider-group.spec`（entryOf 新字段 + 折叠/canonical 6 例）、`prime-memory-compat.spec`（effort 载荷/幂等/优先级）、`tool-allowlist.spec`（126 条 + 放行/排除断言 + gitee repo）、`client-controller.spec`（twin 去重 3 例）、`settings-ui.client.spec`（识图卡/分组第六行/记忆 effort 下拉；face 拆分 memory/vision 独立快照）、`search-patch.spec`（新 insert 行组合断言）。**730/730 全绿**（71 文件）。
- **验证（virtual / 零真实额度）**：DSH `0.2.1-rc.5` lab（`dsh-lab`，3082/4731，本地 0.4.69 构建 + `dsh-vision-router@3.4.0` + `dsh-prime-memory@0.26.24`，探针供应商 apigoto→4731）：
  - **识图路由**：lab 预置 apigoto 组 vision pin（apigoto/mimo-v2.6-flash）、孪生默认供应商（`agent-default-model=apigoto-vision`）与 DVR 种子链（probe/deepseek-flash）。启动后适配行经 ConfigEditor 把 DVR 行 `providers` 首行写为 `apigoto/mimo-v2.6-flash`、种子链原序保留为降级（lab `cordis.patch.yml` 读回为证）；RPC `status.visionRouter = {installed:true, route apigoto/mimo-v2.6-flash}`；两次 settings-update 重放幂等（replays 1→2，无重复写入）。该路由经孪生规范化命中——`apigoto-vision` 默认供应商 canonical 化为基座 `apigoto` 后取到组 pin，孪生合并在路由层同步得证。
  - **记忆 effort**：以适配行 exact-payload 直推 `/dsh-memory/rpc/settings-set`（`ok:true`），live 读回 `reasoningEffort=high`（全局字段 + l1/l2/l3 逐层条目）；改配置触发热重载后 `status.primeMemory = {installed:true, route apigoto/mimo-v2.6-flash, replays:2}`——分组 effort（high）优先于扁平（low），与单测口径一致。
  - **lab 实测发现并修复**：① 适配行 `editor.edit` 方法提取未绑定 `this`，真实类实现的 ConfigEditor 上调用即抛 TypeError（单测 fake 用箭头函数未暴露）——首轮实测表现为 `rejected`；已改为 `.bind(editor)` 并让测试 fake 校验 receiver 防回归，第二轮实测通过。② lab 组合里 `optional-session-title-all-prompts` 与本插件命名接管行撞单注册位（"1 entry did not activate"），该组合告警使 prime-memory settings-set 的持久化路径以内部错误回滚——在 lab 补丁显式禁用该可选行后写入恢复（既有环境冲突，非本版引入；告警会阻断该 RPC 写入，值得上游关注）。另：慢启动宿主上记忆适配行的有界重试可在 prime-memory RPC 注册前耗尽，首次 settings 变更触发的重放会收敛（本轮实测行为）。
  - 证据：`dsh-artifacts\lab-0469-final-patch.yml`（终态补丁快照，含 DVR 首行写入）、`lab-0469-host3-utf16.log`（宿主日志）、`probe-0469-vision.jsonl`（探针记录，本轮全部为配置面验证、零模型调用）。宿主与探针已停止，3082/4731 已释放，lab 恢复为 npm 0.4.62（DVR 已卸载、补丁还原）。过程教训：`pnpm pack` 不触发构建（无 prepack 脚本），本地装机 tgz 必须先 `pnpm run build` 再打包；发布序列的 `pnpm run check` 含构建，不受影响。

## v0.4.68

`list_subagent_models` 现在同时报出「未点名 spawn 的实际默认路由」（按用户 2026-11-19 要求）。

- **动机**：官方发现工具只列「显式点名」的授权路由（数据来自会话投影 `subagent/model-selection-policy`，无 policy 时回落父路由），按设计不含本插件在 Subagent 运行时注入的未命名路由（供应商组 pin → 固定卡片 → 官方继承）——排查时曾因此误判「无识图子代理路由可用」。
- **实现（`src/subagent-runtime.ts`，挂在 `model-switch-subagent-runtime` 行）**：在 `ctx.tools` 注册表上挂钩 `register` 本身——任何注册路径（宿主行，以及每个会话的 preset 层：Web 面按 agent preset 组装该工具，作用域层会 shadow 全局注册，扫描全局视图够不着）把 definition 存入层之前，发现 `list_subagent_models` 即原地包装其 `execute`：官方文本输出尾部追加一行 `Default route for spawns that name no provider/model (Model Switch, <provider group pin|fixed card>): <provider/model>[, effort <e>]`，无固定时明确写 official inherit。非字符串结果原样放行；包装幂等（符号标记）、行卸载时恢复官方 execute；另保留全局视图的迟到扫描与 `tools/change` 重挂。路由解析复用 `sessionSubagentRouteOf`（与委派注入同源同优先级）。
- **状态面**：capabilities RPC 的 `status` 新增 `subagentDiscoveryHint{installed, toolWrapped}`（与 automode / prime-memory / reviewTimeout 的适配器状态同构）。
- **测试**：`tests/subagent-runtime.spec.ts` 新增 10 条（footer 纯函数四种形态、安装追加、卸载恢复、重挂、非字符串放行、无注册表静默）；`tests/subagent-discovery.integration.spec.ts` 新增 4 条真实 cordis + 真实 `ToolsService` 组合测试（根注册、行加载后注册、兄弟插件上下文注册、卸载恢复）。
- **验证（virtual / 零真实额度）**：DSH `0.2.2-rc.5` lab（`dsh-artifacts\rc2-diff`，端口 3084/4719）+ 0.4.68 构建：`model-switch-subagent-runtime` 行 active；lab 临时启用 `tool-subagent` 行使工具注册（`provider: subagent-spawn-in-process` + `modelDiscovery: true`，运行后还原）。无头 UI 回合中模型（探针回放）调用 `list_subagent_models`，**回传给模型的工具结果**（探针 `--capture-last` 逐字捕获）为：`apigoto — apigoto\nDefault route for spawns that name no provider/model (Model Switch, provider group pin): apigoto/mimo-v2.6-flash, effort high`——授权清单与实际默认路由（组 pin + effort）并列，与 lab patch 的 apigoto 组配置一致。`status.subagentDiscoveryHint = {installed:true, toolWrapped:true}`。证据：`dsh-artifacts\rc2-diff\report-hint-0468-2026-11-19T15-43-28-382Z.json`、`probe-hint-2026-11-19T15-43-28-382Z.jsonl`。
- 探针 `tools/route-probe.mjs` 新增 `--capture-last` 开关（记录每条 chat 请求末条消息的截断文本，默认关闭），本轮为取证引入，保留为 lab 工具能力。
- 文档：README 的「正式版安装」段不再链接本仓库 Release 页不存在的 tarball / sha256 附件（该页从未带附件，旧链接一直是 404）——本插件安装统一指向 npm 注册表，固定版本用 `npm pack dsh-model-switch@<版本>` 取归档后本地安装；Release 链接只指向发布页并注明 npm provenance。
- `pnpm run check` 全绿（tsc + tsdown + 693 测试 + pack 闸门）。

## v0.4.67

冻结审查超时功能（按用户 2026-11-19 要求）+ README 重构（中文升主）。

- **审查超时已移除**。`cordis.patch.yml` 里 `model-switch-review-timeout` 的 insert 行已删除，运行时不再挂载；`src/review-timeout.ts` 标注 `@deprecated`，源码保留一个版本用于回退，下个大版本删除。设置页「审查豁免」区只剩纯读名单卡，Provider 的流式空闲超时回归上游默认（300 秒）。此前写入过 `streamIdleTimeoutMs` 的 profile 不会被自动清理，需要时可自行删除该行（桌面 profile 已只读勘察：`cordis.yml` / `cordis.patch.yml` / `package.json` 均无残留）。
- **客户端面清理**：设置页超时卡、`saveReviewTimeout` 保存通道与全部 `reviewTimeout*` 文案（中英各 10 键）已删除；`client-contract` 不再暴露 `autoReviewTimeoutMs` 视图字段与死常量（`AUTO_REVIEW_TIMEOUT_FIELD` / `UPSTREAM_DEFAULT_IDLE_TIMEOUT_MS`，全仓无引用）。**保留面**（对齐 0.4.59 automode 冻结先例）：host 侧 `autoReviewTimeoutMs` 设置键留在 schema（冻结模块仍读，存量值惰性留存，回退即恢复生效）；capabilities RPC 的 `status.reviewTimeout` 休眠保留（`applied` / `hotApplied` 恒空）；`package.json` 的 `./review-timeout` 导出与 tsdown 构建入口保留；`tests/review-timeout.spec.ts` 的纯函数测试保留全绿。
- **README 重构**：中文版升为主 `README.md`，英文版移至 `README.en.md`（npm 包页面随包内 README.md 显示中文）；`package.json` files 与 pack 闸门归档断言同步。过时内容修正（两份同步）：设置页卡片枚举补记忆蒸馏 / 审查豁免 / 供应商配置组并注明审查超时卡 0.4.67 移除；简介能力清单补记忆蒸馏；验证版本清单补 0.2.2-rc.1–rc.5（英文版原先停在 0.2.0-rc.2）；安装 / 发布段 `NOirBRight/dsh-model-switch` 链接全部改 `vandoor7-droid/dsh-model-switch`（第三方 providers-ui / codex / grok 链接保留）、版本示例统一 0.4.67、删除「复制本 README 的最小 YAML/JSON 示例」（README 无此示例）与 `journalctl --user -u dsh-web.service`（Linux 模板残留）、回滚指向 v0.4.66、「验证了 Main」措辞修正（Main 卡 0.4.23 已移除）；automode 冻结段后并列补「审查超时（0.4.67 起移除）」段。
- **截图重制**（原三张全部过时：settings 截图仍展示 0.4.25 已移除的「Compact on switch」卡且缺审查豁免 / 记忆蒸馏 / 供应商配置组卡；plan-review 截图为官方卡形态按钮；composer-picker 停留在 v0.4.1 时代）：lab 内无头重拍，中文界面——composer picker 弹层（模型 / 推理等级）、设置页内容列整高拼接图（内层滚动容器分段截取后按滚动偏移拼接，九张卡全可见）、本插件的计划审核卡（四动作按钮）。三张均经识图子代理逐项核对通过：预期元素齐全、无「审查超时 / 保存超时设置」字样、拼接无错位。
- **验证（virtual / 零真实额度）**：`dsh-artifacts\rc2-diff` 的 DSH `0.2.2-rc.5` lab（端口 3084，探针 4719）+ 0.4.67 构建产物：217 行全部激活、无 incompatible / did-not-activate；**`model-switch-review-timeout` 不在 loader 行列**；我方六行（model-switch / subagent-runtime / auto-review / compaction / session-title / prime-memory-compat）全部 active；`tools` RPC 正常且 `status.reviewTimeout` 休眠；设置命名空间在位；无头 Edge + CDP 驱动实测：设置页渲染**无「审查超时」卡**且含审查豁免 / 记忆蒸馏模型 / 供应商配置组（DOM 断言 + 截图复核双重确认）、composer picker 弹层与计划审核卡（标题 / 四按钮 / 模型选择）正常驱动。探针记录：会话模型 `gpt-6.1-sol`（含 `exit_plan_mode` 工具回放）与标题模型 `mimo-v2.6-flash`。证据：`dsh-artifacts\rc2-diff\report-freeze-0467-2026-11-19T14-21-15-749Z.json`、`probe-freeze-2026-11-19T14-21-15-749Z.jsonl`。
- `pnpm run check` 全绿（tsc + tsdown + 679 测试 + pack 闸门，归档含 README.en.md 断言）。

## v0.4.66

DSH `0.2.2-rc.5` 兼容声明 + 双线上游巡检（无代码变更；含 2026-11-17 的 prime-memory 0.26.61 巡检记录）。

- **dsh rc.3 → rc.5 变化面**：主包 `lib/` 零变化（6 个 docs + 新增 4 篇 upgrade-guide：rc.3 的 DeepSeek 拒绝码 `MALFORMED_RESPONSE`→`CONTENT_REFUSED`、rc.4 的 web-search 默认供应商改为按模型路由）；83 子包 lockstep。委派链三包 `dsh-subagent` / `dsh-tool-subagent` / `dsh-session-title-llm` 的 `lib/` 均仅版本号——扁平 `SubagentActivationSpec` 与 `interruptByUser` 原样保留；本插件 `src/` 对两个错误码零引用，搜索适配器读写面不受官方默认值变化影响。
- **prime-memory 0.26.61 → 0.26.63**：适配面全部不变（`projectDistillChain` 逐字节相同、`distill*` 键集无差异、`dsh.plugin.json` engines/components 一致、`package.json` 的 dsh 字段与依赖一致、`cordis.patch.yml` 未动）；7 个变更文件集中在 stats/类型层面。
- **验证（virtual / 零真实额度）**：rc.5 lab（`D:/dsh-artifacts/rc2-diff`，CLI `0.2.2-rc.5`，3084/4719，本插件 0.4.65 构建 + `dsh-prime-memory@0.26.63` + collector 0.2.8）全项通过——全部插件行 active、无 incompatible/did-not-activate；`subagents/interruptByUser` → `{accepted:true}`（旧名 not found）；回放 `subagent` 工具调用探针记录 `gpt-6.1-sol`（父）→ `mimo-v2.6-pro`（子代理，配置的分组固定对）→ 续跑；标题每轮路由 + 改分组 pin 免重启热切换；适配器 push（`installed:true, route apigoto/deepseek-flash, replays 0`）+ settings-get 读回 + memory.log 蒸馏路由行匹配。
- **`dshReleases`**：新增 `0.2.2-rc.5: compatible`（rc.4 未单独发布，其变化已并入 rc.5 验证）。npm `latest` 仍为 `0.2.2-rc.1`（`0.2.2-rc.5` 在 `next`，桌面 runtime 已实际更新至该版本），延续 `next` 线同等证据标准先例。
- 上游观察（2026-11-18）：`dsh-prime-memory` `latest` 0.26.63（dsh-* tags 0.26.41，无 `dsh-0.2.2-*` tag，engines `>=0.1.0-rc.2 <0.3.0-0` 不变）；automode 0.18.0 冻结中。
- `pnpm run check` 全绿（tsc + tsdown + 679 测试 + pack 闸门）。
## v0.4.65

DSH `0.2.2-rc.3` 兼容声明（无代码变更）。

- **变化面（rc.2 → rc.3）**：主包 `lib/` 零变化（仅 6 个 docs 与 package.json 版本推进）；83 个子包 lockstep 升 `0.2.2-rc.3`，新增 `dsh-deepseek-chat-import`；对本插件接触面最关键的三个包 `dsh-subagent`、`dsh-tool-subagent`、`dsh-session-title-llm` 的 `lib/` 均 byte-identical（仅版本号变），`dsh-compaction-basic` 同样零代码变化——rc.2 的扁平 `SubagentActivationSpec` 与 `interruptByUser` 端点在 rc.3 上原样保留。
- **验证（virtual / 零真实额度）**：rc.3 lab（`isolated lab profile`，CLI 升 `0.2.2-rc.3`，端口 3084，探针 4719，插件 0.4.64 构建 + `dsh-prime-memory@0.26.37` + `dsh-reference-session-collector@0.2.8`）全项通过：全部插件行 active、无 incompatible/did-not-activate；`subagents/interruptByUser` → `{accepted:true}`（旧名 `interruptByParent` 仍为 not found）；回放 `subagent` 工具调用探针记录 `gpt-6.1-sol`（父）→ `mimo-v2.6-pro`（子代理实际请求，配置的分组固定对）→ 续跑，即 0.4.64 的双形状路由在 rc.3 上完整生效；标题每轮命名请求 + 改分组 pin 免重启热切换（`mimo-v2.6-pro`）；prime-memory 适配器 push（`installed:true, route apigoto/deepseek-flash`）+ settings-get 读回 + 蒸馏请求命中探针。
- **`dshReleases`**：新增 `0.2.2-rc.3: compatible`。npm `latest` 仍为 `0.2.2-rc.1`（`0.2.2-rc.3` 在 `next` 上，桌面 runtime 已实际更新至该版本），延续 0.2.1-rc.3 / 0.2.2-rc.2 的 `next` 线同等证据标准先例。
- 上游观察：`dsh-prime-memory` 无新版本（`latest` 0.26.37 不变，无 `dsh-0.2.2-*` tag）；automode `latest` 0.18.0（冻结中，仅记录）。
- `pnpm run check` 全绿（tsc + tsdown + 679 测试 + pack 闸门）。
## v0.4.64

DSH `0.2.2-rc.2` 兼容 + 子代理委派路由修复。

- **根因**：`0.2.2-rc.2` 把 `subagents.startActivation` 的规格从嵌套改为扁平——`@deepseek-ai/dsh-tool-subagent` 以 `...request` 把 `SubagentStartRequest` 字段（`parent`/`prompt`/`agentOptions` 等）直接展开到 spec 顶层，不再有嵌套的 `request` 字段。0.4.63 的包装器检查 `spec.request` 看到 `undefined` 后原样放行，子代理回退到父会话模型，固定/分组路由都不再注入。
- **修复（`src/subagent-runtime.ts`）**：新增 `routedSpecOf`，同一包装器接受两种规格形状——嵌套（0.2.1–0.2.2-rc.1）与扁平（0.2.2-rc.2+）；无法识别的形状继续原样放行（未来形状保持官方回退可达）。`SubagentActivationSpecLike` 的 `request` 变为可选并继承 `RoutableSubagentRequest`；`src/subagent-runtime-legacy.ts` 的废弃入口同步类型。旧版 `start()` 线不受影响。
- **验证（virtual / 零真实额度）**：
  - **rc.2 lab**（`isolated lab profile`，端口 3084，探针 4719，DSH `0.2.2-rc.2` + 本构建 + `dsh-prime-memory@0.26.37` + `dsh-reference-session-collector@0.2.8`）：回放一次 `subagent` 工具调用，探针记录 `gpt-6.1-sol`（父）→ `mimo-v2.6-pro`（子代理实际请求，配置的分组固定对）→ `gpt-6.1-sol`（父续跑）；诊断行确认注入的 `agentOptions` 为 `apigoto/mimo-v2.6-pro/high`。同轮 `subagents/interruptByUser` 返回 `{accepted:true}`（rc.2 的 UI 停止端点；旧名 `interruptByParent` 已被上游撤回，返回 not found），全部插件行 active、无 incompatible/did-not-activate；`session/create` 正常（rc.2 对 standard preset 引用行新增 never-started 校验，lab 装齐依赖后通过）。
  - **rc.1 回归**（`D:/dsh-artifacts/rc1-diff/home-next`）：同一构建在嵌套形状上 delegation 仍命中 `mimo-v2.6-pro`。
  - **标题路由**：rc.2 上每轮命名请求走配置路由（`mimo-v2.6-flash`），改分组 pin 后下一请求即 `mimo-v2.6-pro`（免重启热切换）。all-prompts 节奏的触发依赖宿主在会话 log 中记录 `request/header` 事件——官方 all-prompts 行与本插件行走同一链路（`dsh-session-title-all-prompts-llm` 与 `dsh-session-title` 两包在 rc.1/rc.2 间 byte-identical）。
  - **prime-memory 0.26.37**：适配器 push `apigoto/deepseek-flash`（capabilities 报告 `installed:true`），`/dsh-memory/rpc/settings-get` 读回一致，memory.log「蒸馏模型路由」行匹配，蒸馏请求命中探针 `deepseek-flash`。0.26.37 的 `engines.dsh` 从精确枚举改为范围 `>=0.1.1-rc.2 <0.3.0`，是其支持 rc.1/rc.2 宿主的方式；上游已知降级：rc.2 上其 settings 分区注册 API 不可用（「记忆模式开关降级为恒开」），与本插件的 settings-forms 写入无关（适配器写入与读回均已验证）。
- **`dshReleases`**：新增 `0.2.2-rc.2: compatible`。npm `latest` 仍为 `0.2.2-rc.1`（`0.2.2-rc.2` 在 `next` 上，且桌面 runtime 已实际更新至该版本），按 0.2.1-rc.3 先例以 `latest` 同等证据标准验证。
- `pnpm run check` 全绿（tsc + tsdown + 679 测试 + pack 闸门）。

## v0.4.62

修复设置页「模型目录偶发加载失败后整个页面卡死」的问题：两个会话在不同供应商上并行、后台任务（如记忆蒸馏）恰在加载瞬间占用 Host 时，`session/modelCatalog` 的一次瞬时失败会把设置页永久留在空目录状态——供应商配置组下拉里所有供应商都带 ⚠、模型下拉没有选项、依赖目录的开关全部禁用，只能重开设置页恢复。

- **根因**：`useSettingsCatalog` 只在挂载与供应商排序变化时各加载一次，`.catch()` 只设置错误文案、`groups` 保持 `[]`，没有任何重试或刷新入口。空目录时 `groupProviderChoices` 把每个已配置供应商追加为 `unavailable ⚠`，且宿主目录响应里的 `failures`（哪些供应商只是暂时加载失败）被客户端整个丢弃，"暂时不可用"被渲染成"已删除"。
- **修复（`src/client/main-row-controller.ts`）**：目录加载改为状态机 `loading / ready / failed`——失败后按 400ms / 1200ms 退避重试（共 3 次尝试），重试成功即自愈；**失败时保留最近一次成功的 groups**（不再把可用目录清空）；只有最新一次加载可以落地（取消的加载被丢弃）。新增 `withCatalogFailures()` 把宿主 `failures` 合并为无模型的供应商条目：这些供应商保持可选（不再显示 ⚠），但不发明模型行（种子逻辑因 `models[0]` 为空自动跳过）。`src/client/index.tsx` 的 `loadCatalog` 现在把 `failures` 与 `groups` 一起返回。
- **UI（`src/client/ModelSwitchSettings.tsx`）**：目录失败时显示明确提示与「重试」按钮；从未加载成功时显示原始失败文案，还留着上一次成功目录时显示"目录暂时不可用（已保存的组仍可编辑）"；初始加载期显示"正在加载模型目录…"。供应商配置组的「删除该组」与已选组编辑在目录失败期间保持可用；依赖模型种子的能力开关语义不变（目录为空仍禁用，防误点）。
- **测试**：`tests/client-controller.spec.ts` 新增 8 条（failures 合并去重、空名回退 id、失败供应商在组编辑器可选、重试助手的首试即成/退避重试/预算用尽抛最后错误/取消即停）；`tests/settings-ui.client.spec.tsx` 新增 4 条（加载提示、失败重试按钮触发 reload、残留组可编辑可删除、宿主报失败的供应商不带 ⚠ 且可删除）。`pnpm run check` 全绿（tsc + tsdown + 656 测试 + pack 闸门）。

## v0.4.61

修复 DSH 0.2.1 上**子代理与团队通道全部不可用**的 P0：`spawn_teammate` / `subagent` 一律失败，报 `cannot get property "workingDirectory" without inject`。

- **根因**：`ModelSwitchSubagentRuntime` 继承官方 `@deepseek-ai/dsh-subagent` 的运行时并覆写路由；cordis 解析插件依赖时读的是**被挂载类自己的** `inject`，子类的 `static inject = ['modelSwitch']` 会**整体替换**而不是合并基类列表。DSH 0.2.1 起官方运行时声明并读取 `workingDirectory`（`ctx.workingDirectory.ensure(...)`），这一依赖被替换掉后，任何一次委派都在 cordis 的注入检查处抛出上述错误。这与 0.4.28 修过的自动审查门禁是同一类缺陷（覆写官方代码却手工镜像 `inject`）。
- **修复**：`src/subagent-runtime.ts` 新增 `subagentRuntimeInject()`，从**已安装的官方运行时**读取 `inject` 声明并与 `modelSwitch` 去重合并，子类改用该函数生成列表——官方新增依赖会被自动镜像，不再过时；基类在 0.1.7/0.2.0 没有该声明时退回 `['modelSwitch']`。`tests/subagent-runtime.spec.ts` 新增 4 条守卫（镜像基类列表、无声明时保留路由服务、去重、挂载列表与已安装运行时一致）。
- **验证（virtual / 零真实额度）**：DSH `0.2.1-rc.5` lab 的 headless profile（真实宿主 + 虚拟探针 4731，模型回放一次 `subagent` 工具调用）。发布版 **0.4.60** 复现：工具结果为 `Error: cannot get property "workingDirectory" without inject`（会话 `session-f783b457`）；装本修复构建后同一回放得到 `started subagent 4b1d65b1-1b91-4b41-a144-41cc7617e039`（`isError:false`，会话 `session-8ea93988`，探针记录 `dsh-artifacts\probe-subagent.jsonl`）。自动审查/命名/记忆等其它接管行未改动。
- **残余**：0.4.61 装到桌面 profile 后需实际点一次子代理/团队委派确认（桌面宿主无法在 lab 内复刻）。0.1.7 / 0.2.0 的 `start()` 线依赖列表照旧合并，语义不变。

## v0.4.63

- **子代理停止按钮（`subagents/interruptByParent` definition-unavailable）**：不再用子类替换官方 `@deepseek-ai/dsh-subagent` 运行时。`cordis.patch.yml` 保留官方 `subagent` 行启用（Typert 清单由其包拥有），`src/subagent-runtime.ts` 只在官方实例的 `start` / `startContinuable` / `startActivation` 三个入口上装可恢复包装：用 `symbols.original` 定位官方原对象、按 lease 幂等共享、乱序卸载只恢复自己仍拥有的属性，`prompt` / `interrupt` / `interruptByParent` / Typert 绑定一概不碰；旧的启动辅助与子类保留在 `src/subagent-runtime-legacy.ts` 供已有导入使用（标注 deprecated，不再挂载）。**运行时证据（virtual / 零真实额度）**：DSH `0.2.2-rc.1` lab（`D:/dsh-artifacts/rc1-diff/home-next`，端口 3084）+ 本构建 + `tools/route-probe.mjs`（4719）启动后，按 UI 停止按钮的调用原样发起 `POST /api/subagents/interruptByParent`，返回 `{"ok":true,"value":{"accepted":true}}`（此前为 `gateway/definition-unavailable … strict definition was withdrawn`）；同一宿主里 `include:subagent` 仍 active。同一 lab 用探针回放一次 `subagent` 工具调用（子路由分组设为 `apigoto/mimo-v2.6-pro`，会话模型 `gpt-6.1-sol`），探针依次记录 `gpt-6.1-sol`（父）→ `mimo-v2.6-pro`（子代理实际请求）→ `gpt-6.1-sol`（父续跑），即子代理请求携带的正是 Model Switch 计算的 provider/model。把 lab 的 bundles 换成 `@deepseek-ai/dsh-experimental-agent-team-profile` 后，回放 `spawn_teammate`（`context: fresh` 与 `fork` 各一次）同样出现 `mimo-v2.6-pro` 的子请求，证明 Teams 创建成员走官方运行时且继承同一路由；`spawn_teammate` 工具本身返回成功（否则不会产生子请求）。证据：`D:/dsh-artifacts/subagent-route-stop/lab/report-*.json`、`delegation3.log`、`teams.log`、`teams-fork.log`。
- **计划审查卡模型菜单裁切/错位**：菜单改为独立 Portal（`document.body`，`data-dsh-plan-review-menu`），`popup-placement.ts` 纯函数产出 `--dsh-menu-top/right/max-height` 三个变量，样式表再组合 `env(safe-area-inset-*)` 与 56dvh 上限；`useComposerPickerSurface` 用 `useLayoutEffect` + `ResizeObserver(trigger+menu)` + `resize`/捕获 `scroll` 幂等重定位（相等守卫防自回写），Escape 分层（搜索→根→关闭并回焦）、外点消失、SSR 无 `document` 时不渲染弹层。`tests/picker` 21 文件 / **166 测试**全绿（含真实 DOM portal 几何与 320px 右移基线）。浏览器视觉复核已完成（无头 Edge + CDP，1300×626）：composer 模型 chip 的菜单与 PlanReviewCard 共用同一 `ComposerPicker` 组件与 `useComposerPickerSurface` hook，实测 Portal 为 `document.body` 直接子节点、`position:fixed`、右缘与触发器对齐（差 0px）、上方放置、完全在视口内、CSS 变量 `--dsh-menu-top/right/max-height` 均正确写入。截图：`D:/dsh-artifacts/subagent-route-stop/lab/picker-menu.png`。
- **随对话更新的标题（all-prompts）路由**：`src/title-settings-reader.ts` 改为每次调用先读 `ctx.get('modelSwitch')`（active-only 严格读），再回落到 scoped `ctx.inject` 子作用域；读不到/抛错一律返回 undefined，回到官方回退且不阻塞行。**rc.1 实机定位到的两处真实缺陷**：①监听器把 `this`（发射上下文）当成事件负载，`loader/partial-dispose` 拿不到 entry，导致启动过程中无关条目的 teardown 释放槽位后不再重领——命名 provider 静默消失、标题退回截断文案；现改为优先取第一个参数并用 entry 形状判定。②无关条目的 `partial-dispose` 不再释放命名槽位，只有官方命名行消失才释放并重领。**运行时证据（virtual / 零真实额度）**：rc.1 lab 中一次会话发两条消息，探针记录 `gpt-6.1-sol`（会话模型）与 `mimo-v2.6-flash`（配置的标题模型）交替出现，即每轮对话都触发标题更新且走 Model Switch 标题路由。热切换用同一 `settings/update` 验证：只改扁平 `titleProvider/titleModel` 时第二条标题仍走旧模型——这是**有意优先级**（会话 provider `apigoto` 存有分组，分组 pin 优先于扁平对），不是缓存；把该分组的 `titleModel` 一并改到 `mimo-v2.6-pro` 后，下一次标题请求即使用 `mimo-v2.6-pro`，无需重启。**热切换已验收。**
- 说明：本轮所有改动均未提交、未打标签、未推送、未发 npm、未安装到桌面 profile（按用户指示，等“发布并推送”）。`pnpm run check` 全绿：69 文件 / 678 测试 + pack 闸门。

- **0.4.62 无头 lab 补验（2026-11-05，virtual / 零真实额度）**：DSH `0.2.1-rc.5` lab（`dsh-lab`，3082）+ `dsh-model-switch@0.4.62` 本地构建产物 + `tools/route-probe.mjs`（4731），用 dsh-browser-cdp 全程无头运行。基线目录加载正常（供应商下拉 8 项、无 ⚠）；页面级仅拦截 `POST /session/modelCatalog` 做确定性故障注入：前 2 次失败后第 3 次成功，自动恢复无点击（calls=3, faulted=2）；连续 3 次失败时显示错误与「重试」，「保存」「删除该组」保持可用；清除故障后点「重试」一次即恢复完整目录（calls=5, faulted=4，0 ⚠）。另在新建会话经 UI 发起一次真实工具调用：1 轮 2 步、页面显示「已读取文件」与 `ok`，探针记录 `deepseek-flash tool=read` → `mimo-v2.6-flash`（会话命名）→ `deepseek-flash` 后续请求，无 inactive context / body-not-executed 报错。宿主报告的 `ModelCatalogFailure` 合并在 lab 不可复现（pi-ai 提供商目录为静态配置，停探针不会让 `listModels` 抛错），该路径由 `tests/client-controller.spec.ts` 覆盖。证据：`dsh-artifacts\lab-0462-evidence.json`、`dsh-artifacts\probe-lab-0462-tool.jsonl`；宿主与探针已停止，3082/4731 已释放，lab 恢复为 npm `0.4.62`，桌面 profile 未改动。**仅文档，不发版。**
- **兼容巡检（2026-11-09，仅文档）**：DSH `latest` 仍是 `0.2.2-rc.1`（桌面应用运行 `@deepseek-ai/dsh-desktop-runtime@0.2.2-rc.1`），与 0.4.63 记录的基线一致，未移动、无需新适配。被监控的 `dsh-prime-memory` 从基线 **0.26.24 前进到 0.26.37**（`beta` 0.26.36、`dsh-0.2.1-rc.5` 标签仍是 0.26.35），`engines.dsh` 为 `>=0.1.1-rc.2 <0.3.0`，`0.2.1-rc.5` 与 `0.2.2-rc.1` 都被允许。**桌面实机结果（用户实测 2026-11-09）**：DSH `0.2.2-rc.1` + 本插件 `0.4.63` + `dsh-prime-memory@0.26.37` 下，当前插件已兼容最新 prime-memory，记忆行激活且蒸馏路由由本插件服务——这是真实部署面的结论（非 lab 复刻），因此按用户实测记为已验证；**0.26.37 的七步 lab 接入矩阵尚未重跑，明确列为未完成**。`docs/compat-watch-state.json` 的 `memory.latestVerified` 更新为 `0.26.37`（`verifiedWith` = `0.2.2-rc.1`），`checkedAt` 更新为 2026-11-09。**无代码改动，不发版。**
- **兼容巡检（2026-11-02，仅文档）**：DSH `latest` 仍是 `0.2.1-rc.5`（未移动，10-30/31 的验收结论继续有效）；`dsh-prime-memory` 从 **0.26.16 移到 0.26.24**，其 `engines.dsh` 含 rc.5，已在 rc.5 lab + 本插件 0.4.60 下跑完七项接入检查（行激活、适配推送落地、无 `llm:` 静态钉、`settings-set` 读回、`effectiveCfg` 单测 9/9、免重启改路由 `replays:1→2`、蒸馏走新路由）。`docs/compat-watch-state.json` 记录 0.26.24 为已验证版本。**无代码改动，不发版。**

## v0.4.60

纯读免审查默认名单扩展到 **84 条**（2026-11-01，按桌面端实际安装的插件重新校准）。

- **新装插件的纯读工具纳入默认名单**：`dsh-browser-cdp` 的 `bcdp_captcha`/`bcdp_page_info`/`bcdp_read_element`/`bcdp_screenshot`；`dsh-prime-memory` 的 11 个读工具（`memory_search`、`memory_search_graph`、`memory_expand_graph_node`、`memory_read_scene`、`memory_skill_list`、`memory_skill_read`、`memory_slot_list`、`memory_receipts`、`memory_conflicts`、`memory_conflicts_rejected`、`memory_ruminate_status`）；`dsh-ops` 的 `ops_glob`/`ops_grep`/`ops_inspect_local_file`/`ops_read_docx`/`ops_diff`/`ops_result`；`dsh-embedded-browser` 的 `browser_embedded_status`/`snapshot`/`screenshot`/`ask_human`；DSH 核心的 `conversation_search`。
- **来源归属修正**：`memory_` 不再作为前缀整体归到 `dsh-auto-memory`（0.26 版 prime-memory 的 26 个工具在设置卡片上一直显示错来源）；改为按名字表区分两个记忆插件，并新增 `dsh-prime-memory`、`dsh-embedded-browser` 两个来源条目。
- **仍然审查**：所有写/执行/混合动作工具都不在名单里（`ops_bash`/`ops_edit_file`/`ops_batch`、`bcdp_click`/`js`/`tab`/`space`/`wait`、`memory_add`/`update`/`import`/`ruminate`/`room_*`、`browser_embedded_click`/`type`/`navigate`、`working_directory` 等）。名单只决定"要不要送审"，不扩大任何权限。
- 验证：`tests/tool-allowlist.spec.ts` 覆盖 84 条长度与去重、来源映射（含两个记忆插件的拆分）、以及"写类工具不得被默认名单放行"；桌面 profile 的允许表同步扩到 84 条（配置层，不属于本包）。

## v0.4.59

冻结自动模式支持（按用户 2026-10-31 要求）。

- **不再支持 `@log.li/dsh-automode`**。`cordis.patch.yml` 里 `model-switch-automode-compat` 的 insert 行已删除，运行时不再挂载；`src/automode-compat.ts` 标注 `@deprecated`，源码保留一个版本用于回退，下个大版本删除。该第三方插件被禁用/卸载均属预期，本插件不再为其注入审查路由与纯读名单。
- **背景**：该适配会改写第三方行的内存配置，但 profile 补丁若整键重写 `permission.presets`，bundle 提供的 `auto-mode` 预设会被盖掉而插件仍工作——这类跨插件耦合已判定不再维护。
- 现有 `auto` 档位不受影响（由 `@deepseek-ai/dsh-experimental-auto-review` 注册，与本插件无关）。

## v0.4.58

修复两处配置层问题：已删除供应商的配置组现在可以选中并删除；Auto mode 预设缺失时可以在状态和日志里直接看到。

- **供应商配置组：已删除供应商的组不再"消失"**。`src/client/main-row-controller.ts` 新增 `groupProviderChoices`，把「实时模型目录」与「仍然存有配置组的供应商」取并集，目录里不存在的标 `unavailable`（下拉中显示 ⚠）。此前下拉只列目录供应商，除当前选中的那一个之外，其它孤儿组永远无法选中，自然也就删不掉——这正是"供应商删了、组还在、清不掉"的成因。删除仍走原有 `saveProviderGroupFenced → withProviderGroup`，没有新增存储路径。
- **Auto mode 缺失可诊断**。`automode-compat` 读取组合后的 `permission` 行，检查 `config.presets['auto-mode']`，在 `status.automode` 中给出 `preset: present | missing | unknown`；缺失时打一条 warn（每宿主一次），说明 profile 补丁重写了 `permission.presets`、把 bundle 的 auto-mode 预设盖掉了。
- **文档**：新增 `docs/notes/2026-10-31-patch-layer-overrides.md`，记录 DSH 补丁层是**整键替换**（`target[key] = value`）而非深合并，以及 Auto mode 预设应该写在哪一层。

验证（virtual / 零真实额度）：DSH 0.2.1-rc.5 lab 中造一个目录里不存在的 `ghost-provider` 组，设置页下拉可选中（带 ⚠），点「删除该组」后组数 4→3，且 profile 补丁里该组已消失；Auto mode 预设的有/无两态也在 lab 复现（删掉 `permission` 行后预设随 bundle 恢复并出现在权限选择器，改默认权限时新行会自动带上 4 个预设）。`pnpm run check` 全绿。

## v0.4.57

修复可选服务取用方式与记忆路由写入校验：0.4.56 的代理行在真实宿主上都静默停用，记忆蒸馏路由因此没有写进插件。

- **可选服务改用作用域注入**：`model-switch-auto-review`、`review-timeout`、`automode-compat`、`prime-memory-compat` 不再用 `ctx.get('modelSwitch', false)`。Cordis 的服务只在**声明依赖的作用域**内可读：跨行直接 `get` 返回 `undefined`，使代理行看起来已挂载、实际什么也没做。现改为 `ctx.inject(['modelSwitch'], scope => ...)`：不阻塞组态（不会出现 pending），且能真正读到服务。
- **记忆适配器另需同步注入 `webServer`**：写入插件 live 设置的唯一即时通道是它自己的 RPC，而该 RPC 需要 Web 服务提供端口。
- **推送后必须回读校验**：宿主对未携带会话凭据的本地写入可能返回 200 但**丢弃内容**；现在按回读结果判定成功，不一致就回落到文档写入并在状态里标 `live-rejected`（下次启动生效）。
- **修正"用户手设"误判**：live 段里保存的路由若正是本适配器上次写入的，不再被当成用户手写意图而拒绝更新。
- **新增状态**：`primeMemory`（`installed` / `route` / `routeSkipped` / `replays`）随 `plugin-rpc/model-switch` 的 `tools` 端点返回，排障时可直接看到路由是否真正写入插件。

验证（virtual / 零真实额度）：DSH 0.2.1-rc.5 + `dsh-prime-memory@0.26.16` lab 中，清空插件 live 路由后启动，`settings-get` 回读到我们配置的 `provider/model`（启动推送生效）；`pnpm run check` 全绿。**未验证**：改设置后不重启的即时切换在本轮 lab 未取得端到端证据（设置页面与插件自身写入受宿主会话校验影响），定为 Unverified。

## v0.4.56

修复插件在真实 DSH 上“启用失败”的死锁：依赖行不再因缺少 `modelSwitch` 服务而永久 pending。

- **主行不再被安装阶段拖垃**：`ModelSwitchRuntime` 在 `super(ctx, 'modelSwitch')` 之后的所有安装动作包进 try/catch；任一安装器（capabilities RPC、搜索适配、preset 桥接等）抛错时只记录日志，服务继续存在。之前该异常会让 fiber 失败并被回收，连带 `modelSwitch` 消失。
- **依赖行改为懒依赖**：`model-switch-auto-review`、`review-timeout`、`automode-compat`、`prime-memory-compat`、`subagent-runtime` 不再把 `modelSwitch` 写进静态 `inject`；服务缺席时行仍能挂载，只 warn 一次并退出（子代理行回落到官方路由）。
  原因：Cordis 的 `inject` 无法表达可选依赖，硬依赖会让该行永远停在 `pending (waiting for service: modelSwitch)`，并且**阻塞同一组成中后续所有行**。
- **诊断性**：每个降级路径都会打一条带行名的 warn，下次可直接从日志看出是哪一个服务、哪一行。

已验：本机 lab（DSH 0.2.1-rc.5、virtual）三种挂载组合均能启动；未在真实桌面上验证本版修复（需用户重试启用）。

## v0.4.55

声明兼容 DSH `0.2.1-rc.5`（该版本进入 `dsh.compatibility.dshReleases`，运行时下限仍是 `>=0.2.0-rc.2`，不设上界）。

**在 rc.5 上实测通过的（virtual / 零真实额度，lab `dsh-lab` 端口 3082，headless Edge over CDP）**

- 设置页渲染，含「模型切换」分组；模型选择器切换（`gpt-6.1-sol` ↔ `MiMo-V2.6-Flash`）。
- 「记忆蒸馏模型」卡片（0.4.54 恢复）显示 `apigoto · probe-memory` 与新文案。
- 「审查豁免」卡片：已开启、名单内 58 条，与 `tools` RPC 的 `recommended: 58` 一致。
- automode 行被适配层识别：`{installed: true, route: "apigoto/mimo-v2.6-flash", added: 53, skipped: 2}`。
- 「自动审查」预设下写操作**确实被审查**，审查请求走本插件配置的路由：
  `gpt-6.1-sol(tool=write)` → `mimo-v2.6-flash` → `gpt-6.1-sol`（记录器 `probe-ui-rv5.jsonl`）。

**静态契约核对**

- rc.5 的 `dsh-client-ui-user-questions` 用与本插件**逐条相同**的谓词判定计划审核
  （单问题 / `intent.kind === "plan-review"` / 有 detail / 非多选 / 选项 ≤ 2），宿主也正是用同一
  辅助函数产出该 kind，所以计划审核卡的数据面在本插件侧无需改动。

**如实记录的未验项与异常**

- 计划审核卡**已验通**：会话里执行 `/plan`（"Plan mode on. Use /plan off to leave."）后，
  回放 `exit_plan_mode` 会弹出审批卡，卡上出现本插件的 **「去聊天里说」**、拒绝、设置为目标并执行、
  确认执行；点「去聊天里说」后审批卡消失、回合停止、输入框切回计划模式（"描述你的任务以生成计划"）。
  截图 `dsh-artifacts\ui-plan-card.png`。此前三次尝试失败的原因是缺少 `/plan` 这一入口——
  `planMode` 不是预设 isolate 才能进入，命令即可。
- `allowedCalls` / `skippedReadOnly` 在 rc.5 上保持 0，**不是回归**：这两个计数只统计兜底路径
  （前者仅在审查基础设施抛错、本插件失败开放时 +1，`src/auto-review.ts:286`；后者仅在权限服务询问当前
  预设且环境工具命中纯读白名单时 +1，`src/auto-review.ts:424`）。正常审查不经过这两条分支，纯读跳过在
  rc.5 上由宿主自身完成，所以计数为 0 是预期结果。

## v0.4.54

记忆蒸馏路由**做通了并重新上线**（此前因未证实而撤卡）。

- **根因（lab 实测定位）**：`dsh-prime-memory` 的 `effectiveCfg` 只要 `cfg.llm.provider+model` 非空就视为 pinned，**同时忽略运行时链与 `distillProvider/distillModel` 对**。本插件早期写入的静态 pin 因此一直压过后续所有 live 写入——表现为「卡片改了、实际调用没变」。
- **修复**：①live 推送被确认成功后，主动删除自己写过的 `llm:` 块（`clearStaticPin`），让 live 对真正生效；②静态 pin 不再抢先写入，改为 **live 尝试耗尽后**的最后手段（`pinAsFallback`，4 次重试后）。
- **证据（virtual / 零真实额度，记录器 `dsh-artifacts\probe-hot.jsonl`）**：删 pin 后启动不再回写 pin；把本插件的记忆路由改成 `apigoto/gpt-6.1-sol` 重启 → 插件日志 `蒸馏模型路由: apigoto/gpt-6.1-sol`；`rebuild-start` 对 6 条合成 L0 触发真实蒸馏 → 探针记录 `gpt-6.1-sol: 3`、插件日志 `LLM 调用 apigoto/gpt-6.1-sol`。
- **卡恢复**：`MEMORY_CAPABILITY_UI = true`，「记忆蒸馏模型」卡片与分组行重新上线；文案改为「反复重试仍写不进去时才回落静态路由」。
- **已知限制（如实记录）**：新的路由要等本插件该行重跑才会被推送（重启，或经我们设置服务的改动）；`dsh-prime-memory` 自身 `engines.dsh` 只声明到 `0.2.1-rc.4`，在 rc.5 上宿主会跳过该 bundle，与本插件无关。
- **新增测试**：`tests/prime-memory-pin.spec.ts` 3 例（写入 → 清除 → 幂等清除 / 无该行 / 文档缺失）。

## v0.4.53

「自动审查模型」与「审查超时」两项设置改为**热生效**，不再需要重启 DSH。

- **机制**：用 Cordis 已发布的 `Fiber.update(config, noSave)`（`cordis/lib/types/fiber.d.ts:187-199`：校验→`internal/update` 瀑布→重挂该行，`noSave` 提示不写回持久化）把新配置推给正在运行的行。新增 `src/fiber-hot-update.ts`：只对 `ACTIVE` 的 fiber 动作，返回 `updated` / `no-fiber` / `not-active` / `failed`，异常全部包住，自身不持久化任何东西。
- **automode 分类器路由**：设置变化且路由相对上次写入发生变化时才重挂。必须走重挂——该行的 `apply(ctx, rawConfig)` 用 zod `Config()` 解析出闭包副本，只替换 `entry.options.config` 触达不到运行中的实例。**副作用**：重挂会清空该行的判定缓存与每会话断路器计数。
- **审查超时**：文档写入成功后重挂 `llm-pi-ai` 行使新值立即生效；文档仍是持久副本，重挂不可用（无活实例 / 校验失败 / 被瀑布否决）时回落到下次启动，状态里标注 `restart-required`。**副作用**：重挂会中断该 provider 的在途调用，因此只在值真正变化时触发。
- **状态面**：capabilities RPC 的 `status` 新增 `automode.hot/hotReason` 与 `reviewTimeout{configuredMs,applied,hotApplied,hot,hotReason}`；设置页文案改为“立即生效 + 副作用 + 回落说明”。
- **lab 证据（virtual / 零真实额度，`dsh-lab`）**：编辑 profile 触发 loader volatile-update 后**未重启**——automode 路由 `probe/gpt-6-luna` → `probe/deepseek-flash` 且 `hot: applied`；`autoReviewTimeoutMs` 设为 5 → 文档写入 `streamIdleTimeoutMs: 5`、`hotApplied: ["probe"]`、`hot: applied`；随后 30 秒 profile 哈希稳定（无重挂循环），profile 里没有 `classifier`（内存态未持久化）。
- **未验证（如实记录）**：热生效之后「下一次审查请求确实使用新路由/新超时」的请求级行为没有单独取证；重挂被上游否决时的回落只有单测覆盖。

## v0.4.52

修复一个自维持的 recompose 循环（lab 实测定位，DSH 0.2.1-rc.3 + dsh-prime-memory 0.26.10）：

- **根因**：记忆蒸馏适配层的幂等守卫把 `forms.describe()` 返回的值当 live 段顶层读，而该值是整行配置（`{ llm, live }`）→ 守卫永不命中 → 每次激活都向 memory 的 settings-set RPC 重推路由；memory 插件每次 set 都会把 live 段重新落盘（键序与上一次不同）→ profile 文档变化触发 recompose → 适配层再次激活 → 再次重推。表现为 profile 文档 mtime 约每 5-6 秒一跳、automode 的 `boot` 决策记录约 1.5 条/秒，宿主进程并不重启。
- **修复**：`memoryLiveMatchesRoute` 同时接受 live 段与整行两种形态（嵌套时取 `live`）；命中即跳过推送。新增嵌套形态单测。
- **证据**：修复前 40 秒窗口 3 次内容变化，相邻快照 diff 仅为 `mdExportMaxRecords` 键序位移（内容相同）；修复后 40 秒窗口 **1 次**变化（首启创建 memory 行），之后稳定。二分另确认：移除本插件后 30 秒 0 跳。

## v0.4.51

两处幂等加固，消除对 profile 文档的冗余写入：

- 记忆蒸馏适配层在推送前先比对 live 配置：路由、空链与三层分层链都已一致时**不再推送**（`memoryLiveMatchesRoute`，5 个新单测）。此前每次激活都无条件推送，而 memory 插件的 settings-set 每次都会把 live 段落盘。
- auto-review 接管在 `loader/patch-context` 里对**组合期已禁用**的官方行不再执行 `Entry.update({disabled:true})`（启动扫描原本就有这个判断，监听器漏了）。

已知未决问题（如实记录，不宣称已修复）：lab 里启用可选 auto-review bundle + automode + memory 的组合曾观察到间歇性 recompose 抖动（automode 的 `boot` 决策记录 ~1.5 条/秒、profile 文档 mtime ~5-6 秒一跳）。二分显示：移除本插件后抖动消失（30 秒 0 跳）；加入上述两处加固后**同一构建两次测量不一致**（一次 30 秒 6 跳、一次 25 秒快照窗口 0 次改写），写入者未能 conclusively 定位。详见 `docs/route-verification.md` 的 recompose churn 小节。


## Unreleased

- **记忆蒸馏路由修复（已提交，未发版）**：`fix(memory): stop the pin and the live push from cancelling each other`（`8e59fda`）。适配层不再"推链 + 清空 legacy 对 + 写静态 pin"三者互相抵消：live RPC 被接受时只发 `distillChain: []` + `distillProvider`/`distillModel` + 分层链，静态 pin 降级为 RPC 不可用时的兜底。`src/`、`lib/` 与测试（586 通过）已更新；**npm 上的 0.4.48 不含此修复**。
- **发版前置条件**：在隔离 lab（全虚拟探针）里证明 L1/L2/L3 的蒸馏调用确实带着配置路由、且改动即时生效；通过后才恢复「记忆蒸馏模型」卡片（`MEMORY_CAPABILITY_UI`）并随 v0.4.49 发布。未通过则保持撤卡。
- **其余待做**：DSH `0.2.1-rc.4` 运行时验证；Auto review 与 automode 分类器的虚拟取证；计划审阅卡两张截图（需 answerer）。

## v0.4.50

设置页新增「审查超时」：自动审查请求的流式空闲超时可自定义、可取消、可恢复默认。

- 作用点：写入审查模型所在 provider 的 `streamIdleTimeoutMs`（`@deepseek-ai/dsh-llm-pi-ai` 的 provider profile）。上游没有 per-request 覆盖，这是唯一入口。
- 「取消超时」写上游硬上限 `2147483647ms`（≈24.8 天）——上游拒绝 0/负数/Infinity，所以它 **不是真正的无限**；死端点会一直等待，UI 文案已如实标注。
- 作用范围：该 provider 的**全部调用**（审查、主对话、其他路由），不只是审查请求。
- 生效时机：写入发生在启动过程中，**下一次启动**才读取新值（实测写入当次仍按旧的 300 秒）；UI 已写明需重启一次。
- 恢复默认 = 删除该键（本插件是这条键的管理者）；实测删除后回到上游默认行为。

修复（本轮实测发现）：

- `model-switch-review-timeout` 行在激活期 `await` 设置写入会拖死加载器：headless profile 直接起不来，CLI 以 `unsettled top-level await` 退出（exit 13）。改为 fire-and-forget + 延迟重试 + 串行化。
- 清空超时字段改用 `unset` 而不是 `set null`：字段是数字，null 会被 host schema 拒绝。

lab 实测（virtual / 零真实额度；本地虚拟端点 `tools/route-probe.mjs`，DSH 0.2.1-rc.3）：

- 自定义 5 秒 + 探针挂起 8 秒 → 下次启动报 `TIMEOUT: pi-ai stream idle timeout after 5000ms`（写入当次仍成功，证明需重启）；
- 取消超时 → 键写为 `2147483647`，同样 8 秒挂起后正常完成；
- 恢复默认 → 键被删除，后续启动正常完成（回到 300 秒语义）。
- 复现方式：`node tools/route-probe.mjs --preset ok --hang 8000`（挂起 8 秒不回字节），配合上面三种设置重启各一次即可复跑。

## v0.4.48

兼容门限从「逐版本列举」改为「下界 + 区间」：

- **新增 `dsh.compatibility.dshRuntime: ">=0.2.0-rc.2"`**：凡 ≥ 该下界的 DSH 运行时都按已验证处理（不再逐个版本写白名单）；`blocklist` 仍最优先、加载仍 fail-open——区间只消除「未验证运行时」的警告噪音，不改变任何挂载行为。
- **实现**：`src/compatibility.ts` 新增 `compareDshVersions()`（含预发布排序：`rc.2 < rc.3 < 正式版`）与 `runtimeFloorOf()`（只认开区间 `>=x.y.z`，有界范围视为另一种承诺、忽略不半执行）；`allowDshRuntime()` 把区间透传给判定。
- **测试**：`tests/compatibility.spec.ts` 增 5 例（预发布排序、区间解析、≥下界不告警、低于下界仍告警、blocklist 仍拦截、清单里确有该键），11 例全绿。
- **工具**：`tools/route-probe.mjs` 随本版发布 `--map`（按模型分流回复）与 `once`（每模型只回放一次工具调用，避免自激循环）。
- **尚未取证**：DSH `0.2.1-rc.4` 的运行时验证仍待做（区间已覆盖其语义，但未单独实测，不据此声称已验收）；记忆蒸馏路由、Auto review 与 automode 分类器的虚拟实测同样待做。

## v0.4.47

两件用户可见修正（撤卡 + 计划卡换模型），均为热修。

- **设置页撤下「记忆蒸馏模型」卡片与供应商分组第五行**：该能力此前只有界面，路由未证实会改变 `dsh-prime-memory` 的实际蒸馏调用（见 `docs/route-verification.md` 的 memory 行与 `docs/prime-memory.md` 的负结果）。适配层 `src/prime-memory-compat.ts` 与 `memoryProvider` / `memoryModel` 设置字段**保留休眠**，等虚拟探针记录到 L1/L2/L3 命中配置路由后再恢复 UI（开关 `MEMORY_CAPABILITY_UI`）；分组说明文案同步收回到「压缩、自动审查、会话命名、子代理」四项。
- **计划审阅卡换模型后点「拒绝」/「讨论」，会话仍用旧模型**：卡片内的执行模型选择器只写草稿，唯一提交点原本只在「接受」路径。现在四个出口（接受 / 拒绝 / 讨论 / 作为目标执行）统一先提交草稿再执行 —— `commitThen()` 复用 `approvePlanReview` 的「未变更短路、提交被拒则不答复」；提交被拒时卡片保持打开并显示原因，不再静默回退旧模型。
- **测试**：计划卡新增 3 例（拒绝时提交、提交被拒保持打开且不答复、讨论前提交），`tests/picker/plan-review-card.spec.tsx` 32 例全绿；`pnpm run check` 全绿。
- **规则固化**：`AGENTS.md` 新增「Lab 验证：全程虚拟请求/虚拟答复，零真实额度」；`tools/route-probe.mjs` 增加 `--preset`（`classifier-allow` / `classifier-deny` / `title` / `memory` / `plan`）与 `--tool` 工具调用回放；每日巡检 prompt 同步该约束。
- **未在本次完成**（按计划随后续版本走）：记忆蒸馏路由落地与虚拟实测、DSH `0.2.1-rc.4` 的验证与声明、Auto review 与 automode 分类器的虚拟实测。

## v0.4.46

设置页「记忆蒸馏模型」的说明补上生效条件：**改完需重启一次 DSH**（该插件在启动时读取路由）。文案与实际行为对齐，避免再次出现"界面显示已改、实际调用没变"的误解。

## v0.4.45

「记忆蒸馏模型」现在真的会生效——方式是**改成静态路由并重启一次**，而不是运行时热切换。

- 适配层把按供应商分组解析出的蒸馏路由写进 `dsh-prime-memory` 行配置的 `llm.provider` / `llm.model`（源码里 `pinned` 优先级最高，`resolveModelRoute` 首先返回它），并在写前清掉旧的 `live.distillChain` 等运行时键，避免出现"界面显示 A、实际跑 B"。
- 同时仍通过插件自己的 `/dsh-memory/rpc/settings-set` 推全局链与三层分层链，让每次调用都重新解析路由的层立刻跟随。
- **生效时机**：路由属于配置，DSH **下次启动**时读取。lab 实测（DSH 0.2.1-rc.3 + `dsh-prime-memory@0.26.10`）：重启后 L1 抽取、L2 场景整合、L3 画像蒸馏三层全部调用 `apigoto/mimo-v2.6-flash` 并成功返回。

已知边界（实测记录）：

- 运行时改链（`live.distillChain`）经设置页、settings 服务、插件 RPC 三条写入通道，都只改显示不改实际调用——所以本版不再依赖它。
- 因此**切换供应商后蒸馏模型不会立刻变**，需要重启一次 DSH；这一点已写进设置页说明。

## v0.4.44

> **更正（2026-10-26，lab 实测后）**：本条目原称"记忆蒸馏的默认路由改为跟随本插件按供应商分组的配置"——**该条不成立**。在 DSH 0.2.1-rc.3 + `dsh-prime-memory@0.26.10` 上实测：改它的行配置无效（插件启动时已把配置读成快照）；改用宿主 `settings` 服务写 `config.live.distillChain` 虽然**写入成功且重启后仍在**，其蒸馏调用记录仍为 `apigoto/deepseek-flash`（部署默认模型）而非配置的 `mimo-v2.6-flash`——写入只改变它设置页的显示，不改变实际调用。因此该能力**不得按已实现宣传**；`src/prime-memory-compat.ts` 与设置页「记忆蒸馏模型」卡保留为未验证的实验路径。其余条目（本地探针工具、审阅卡窄窗修复、分组编辑器观感、v0.4.43 的会话标题槽位修复）均已实测生效。

「记忆蒸馏」成为第五个可配置能力：`dsh-prime-memory` 的蒸馏默认路由改为跟随本插件按供应商分组的配置，并新增一套本地探针，用来证明某条请求**实际**打到了哪个模型。

- **新能力「记忆蒸馏」（`memoryProvider` / `memoryModel`）**：与压缩/审查/命名/子代理并列，平面默认 + 每供应商组一行；因蒸馏是全局流水线、没有会话 provider，分组键取**部署默认供应商**（`agent-default-model.config.provider`），解析顺序 `组 → 平面 → 不注入`。设置页新增「记忆蒸馏模型」卡片，供应商组编辑器新增第五行。
- **适配层 `src/prime-memory-compat.ts`**：在内存里填充 `dsh-prime-memory` 行的 `config.llm.provider/model`（其 `resolveModelRoute` 的最高优先层），四段判定——用户显式设置则让位；本插件上次写的值可覆盖；本插件路由不完整则跳过；否则注入。不落盘、不写 `live.distillChain`，因此它自己的设置页仍显示「跟随默认模型」。挂载扫描 + `loader/patch-context` + `settings-update` 三时机一致生效。
- **行接线**：新增 loader 行 `model-switch-prime-memory-compat`（`inject: ['loader','modelSwitch']`）、tsdown 入口与 `package.json` 导出。**lab 首启曾因漏声明 `inject` 报 `cannot get property "modelSwitch" without inject`，已修并复验**。
- **用量探针 `tools/route-probe.mjs` + `tools/route-report.mjs`**：本地 OpenAI 兼容端点记录每次请求的 model/port/authPresent 到 JSONL；报告按 model×port 汇总，`--assert` 失败退非零。冒烟通过（POST 200 / 报告出表 / 断言 OK 与 MISSING 各一次）。
- **计划审阅卡窄窗截断**：`.actions` 改为可换行、按钮可收缩、主操作 `flex-shrink:0`，主操作不再被面板右缘裁掉。
- **分组编辑器观感**：`.rowCard:has(+ .formGrid)` 把能力头与其字段并成一张卡（下半圆角/边框拼接、字段区同底），字段可见时隐藏重复摘要行，五项之间留 14px 间距；文案统一为"五项（含记忆蒸馏）"。
- **测试**：新增 `tests/prime-memory-compat.spec.ts`（10 例：注入/让位/半对/自改/无路由/非对象/保留其它键 + `memoryRouteOf` 三级回落）；接管时序断言改为有界 `vi.waitFor`。`pnpm run check` 绿（62 文件 / **578** 测试 + pack 闸门）。
- **Lab 验证（DSH 0.2.1-rc.3，`DSH_HOME=~/.dsh-lab`，real apigoto 凭据从桌面 profile 导入）**：apigoto 可达（非 401/403；首次失败是 `UNSUPPORTED_REASONING_EFFORT`，去掉 effort 后正常）。已实测：主模型 `apigoto/deepseek-flash` 回复成功（3 秒）、会话命名走 `apigoto/mimo-v2.6-flash`（标题自动生成）、`memory.log` 出现 `蒸馏模型路由: apigoto/…` 证明适配层路由已到达该插件。**未逐一实测**：子代理 / 压缩 / 自动审查 / automode 分类器四条路径（仅单测覆盖），按项目规则这些路径不得对外宣称已验收。

## v0.4.43

修掉「同时启用本插件与『随对话更新的标题』时，添加模型供应商会失败」的冲突（`session-title provider "session-title-all-prompts-llm" is already registered`）。

- **根因（lab 复现 + 插桩取证）**：保存供应商会重写 profile 配置层并重建整个组合；官方 `optional-session-title-all-prompts`（由 `@deepseek-ai/dsh-experimental-session-titles-bundle` 插入）在重建时被**重新激活**，而本插件在 `loader/partial-dispose` 开始时**仍持有** `sessionTitle` 的单槽位注册，于是官方行自己的 `register()` 抛 `already registered`；一次激活失败会中止整个组合，保存因此失败。
- **插桩证据**：临时把 provider id 改成 `model-switch-…` 后，报错点名占用者是 `model-switch-session-title-all-prompts-llm`（本插件），排除"官方行自己重入"的猜测；再把 `loader/*` 事件落盘，确认保存时整树 `partial-dispose` 期间 `claimed=true`。
- **修复（`src/session-title.ts`）**：在**第一个** `loader/partial-dispose` 就 `yieldSlot()` 释放命名槽位；重建期间被重新插入的官方行因此能正常注册，本插件随后按既有接管流程（禁用该行 → 有界夺回）恢复可控命名路由。另加 `loader/entry-init` 让位与"无可接管行时补认领"两处兜底。
- **行为不变**：命名路由优先级（组 ?? 默认）、候选链、日志字段都不变；仅在组合拆除的短暂窗口内把槽位交还给官方行。
- **测试**：新增"官方行在同一次组合重建中激活时不得占位"回归用例；接管时序断言改为等待异步完成。`pnpm run check` 绿（**60 文件 / 559 测试** + pack 闸门）。
- **Lab 验证（DSH 0.2.1-rc.3 + 官方 session-titles bundle，`DSH_HOME=~/.dsh-lab`，3082）**：修复前连续复现 `did not activate … already registered`（与你桌面截图逐字一致）；修复后「添加模型提供商」连续两次（mistral、qwen-token-plan）均返回「已保存」，无任何激活告警；随后新建会话发送首条消息，标题正常生成（「验证结果一词总结」），证明命名接管在配置重写后仍然有效。

## v0.4.42

与第三方自动模式插件 `@log.li/dsh-automode` 的插件层适配：**不改用户配置、不新增依赖、不安装任何东西**——本插件在自己的 loader 行里，把「自动审查路由」与「纯读名单」注入到 `@log.li/dsh-automode` 行的**内存配置**，让它的 `auto-mode` 档位沿用我们的路由与豁免。

- **新行 `model-switch-automode-compat`**（`dsh-model-switch/automode-compat`）：`inject = ['loader','modelSwitch']`，在 `loader/patch-context` 里于该行挂载前改写 `entry.options.config`；行不存在时整行空转。可在插件管理器里单独停用，不影响审查闸门。
- **路由**：仅当 automode 的 `classifier.provider` / `classifier.model` **都为空**时填入我们的 `autoReviewProvider/Model`；任一字段已有值即视为用户意图，绝不覆盖（状态里标 `user-set`）；我们将自己上次写入的值记为可重写，设置变更时能跟随更新。
- **纯读豁免**：把我们的名单（默认 58 条）并入它的 `readOnlyTools`，并在「纯读工具免审查」开关关闭时**不注入**。它用精确匹配，所以 `sessions_list__*` 这类通配条目会跳过并在卡片上计数（默认名单里是 1 条）。注入后的工具仍会先过它自己的 deny 正则——不会削弱它的硬底线。
- **不落盘**：只改运行时 `entry.options`，从不调用 `Entry.update()`；启动前后 profile 的 `cordis.patch.yml` 不变，重启自动重放。
- **可见性**：「审查豁免」卡片新增一行 `Auto mode 已接入：审查路由 <provider>/<model>，直通 +N 个纯读工具（M 条通配未同步）`，未安装时不显示；`tools` RPC 的 `status.automode` 提供同数字段。
- **rc.3 lab 实测**（3083 / `~/.dsh-lab3`，automode `0.17.0` + 本插件 0.4.42）：automode 的 `boot` 审计行出现；在 `auto-mode` 会话的工具调用里，它的闸门实际读到 `preset="auto-mode"`、`classifier={"provider":"apigoto","model":"mimo-v2.6-flash",…}`、`readOnlyTools=58`、`preExecuteGate=true`（即注入生效）；启动前后 profile `cordis.patch.yml` 的 sha256 一致（未落盘）；卡片显示「Auto mode 已接入：审查路由 apigoto/mimo-v2.6-flash，直通 +53 个纯读工具（2 条通配未同步）」。注：automode 的逐调用审计行本次未出现，是因为它对未升级的 workspace-write 调用按设计静默放行，与兼容性无关。
- **边界**：它的分类器只有一个静态路由，逐步 provider 分组无法映射过去（取顶层自动审查路由）；它的 `readOnlyTools` 精确匹配，通配条目转不过去；这些都在文案与文档里写明。

## v0.4.41

DSH `0.2.1-rc.3`（2026-10-23 发布，当前在 `next` 通道）兼容性更新：**插件本体零改动**，本轮做的是实证与声明；旧线（`0.1.7-alpha.2` … `0.2.1-rc.2`）的声明与依赖下界原样保留。

- **rc.3 是纯客户端加法**（compare `dsh-v0.2.1-rc.2...dsh-v0.2.1-rc.3`，300 个文件）：`ui-conversation` 只新增 `conversation.session.header.views.actions` 槽位与 header 的 `entryPins`/`entryActions`/`setPinned`（`conversation.composer` 链与 `ComposerChainProps` 一字未改）；输入侧新增 `whenDraftExists`，`clearPreviousDraft` 语义保持兼容（本插件从不调用 `requestDraftInitialization`）；`ui-user-questions`、`ui-primitives` 只加不改；`experimental-auto-review`、`dsh-tools`、`dsh-session`、`dsh-subagent` 与 `api/*` 源码未变（只有版本号）。
- **rc.3 lab 实测**（独立 home `~/.dsh-lab3`、端口 3083、`@deepseek-ai/dsh@0.2.1-rc.3`）：挂载无 `best-effort on unverified runtime` 告警；「审查豁免」卡片正常，「恢复默认名单」得到 **58 条**；自动审查预设下 `read`+`glob`+`read` 让跳过计数到 **3**，随后 `write` 让计数保持 **3**（写操作仍走审查）；计划卡「去聊天里说」使回合以 **`aborted`** 结束、输入框回来、显示「已停止」；草稿跨会话切换保留（rc.3 的修复点）。
- **rc.2 回归**（3082，同一份 0.4.41 产物）：挂载正常、卡片正常、`glob`+`read` 跳过计数 **2**，与 0.4.40 行为一致。
- **声明**：`package.json#dsh.compatibility.dshReleases` 增加 `0.2.1-rc.3`；`README.md`、`README.zh.md` 与 `docs/dsh-compat-watch.md` 同步（含「rc.3 走 `next` 通道」与本次「用户显式要求、先于 `latest` 触发」的例外记录）。
- **测试**：`tests/compatibility.spec.ts` 新增两例——真实 `package.json` 必须同时保留旧线与 rc.3 的声明；rc.3 分类为 verified（不产生告警），未知版本仍 fail-open。

## v0.4.40

按你的点名，默认豁免名单从 47 条扩到 **58 条**：新增 11 个工具，全部在「设置 → 模型切换 → 审查豁免」里可查、可删、可恢复默认。

- **纯读 / 无副作用（6 个）**：`load_workspace_dependencies`（只返回打包依赖路径与版本）、`wait_agent`（只等待队友变化）、`ask_user_question`（把问题抛给人，决策权本来就在人手里）、`present`（只登记交付物卡片，不复制内容）、`sidebar_open`（只在侧栏打开文件/文件夹/URL）、`exit_plan_mode`（计划门由人审批，第二个审查者多余）。
- **只派发、副作用仍留在审查内（3 个）**：`send_message`（给队友投递消息，目标会话的预设是它被创建时定好的）、`team_task_create`（只写共享任务板）、`terminal_open`（只起 shell，后续 `terminal_send` 仍在审查）。
- **自治项（2 个，按你的明确决定放出）**：`create_goal`（创建持久目标，让本会话跨轮继续）、`schedule_create`（排一条未来投递的提示）。它们触发的新回合仍跑同一个 auto 预设，所以每轮里的工具调用照样逐次审查；风险是无人值守的 token 消耗，已在名单注释里标明。
- **明确排除：`subagent` / `subagent_fork` / `spawn_teammate` 永不进默认名单。** `dsh-subagent` 生成子会话时会读 `permissionPresets.current(parent.session)`，只有 `auto` / `danger-full-access` 会被继承；而本插件在"名单命中的调用正在飞"时把 `current()` 答成 `'custom'`——放行这三个会让子会话拿不到 auto 预设，等于造出**无审查的子 agent**。`tests/tool-allowlist.spec.ts` 新增 `DELEGATION_SPAWNS` 专项守卫，防止以后被顺手加进去。
- **守卫调整**：`MUTATING` 里移除 `send_message`、`team_task_create`（现按"派发类"放行），补入 `subagent`、`subagent_fork`。
- **注意**：默认名单只是"出厂值"。已经保存过名单的部署（含桌面）升级后不会自动多出这 11 条——需要点一次「恢复默认名单」，或手动加入。
- 测试：59 个测试文件 / **541** 测试（新增 delegation 守卫与"用户放行清单"两例）。

## v0.4.39

「自动审查」下，**纯读工具不再调用审查模型**：`read` / `grep` / `glob` 这类只读调用直接执行，写操作、命令执行与删除仍然逐次审查。功能默认**关闭**，在「设置 → 模型切换 → 审查豁免」一键开启。

- **机制：让官方 gate 自己走 `next()`，不截断流水线。** 官方 `@deepseek-ai/dsh-experimental-auto-review` 的 `tools/pre-execute` 监听器首行是 `if (permissionPresets.current(session) !== 'auto') return next()`——它对本插件挂载的 `permissionPresets` 影子提问。`defensivePermissionPresets().current()` 现在只在「当前有工具调用在飞 ∧ 该调用名命中名单 ∧ 真实预设就是 auto」时回答 `'custom'`，gate 因此自己跳过审查并调用 `next()`：其它 listener、`ctx.tools.guard` 与沙箱策略全部照常执行。只在飞行的异步上下文内生效（`AsyncLocalStorage`），工具调用之外的 `current()`（teardown 记账、设置卡片）仍报告真实值。读设置失败、名单为空、工具名为空一律 fail closed（照常审查）。
- **默认名单（47 条）按本机实测校准，覆盖本机 105 个工具中的全部纯读项**，每条都能回溯到来源与仓库：

  | 来源 | 仓库 | 默认放行 |
  | --- | --- | --- |
  | DSH 核心 | https://github.com/deepseek-ai/deepseek-harness | 25 条（`read` `grep` `glob` `read_image` `skill` `web_search` `web_search_pro` `web_fetch` `job_list` `job_output` `terminal_list` `terminal_read` `list_agents` `team_task_list` `team_task_get` `get_goal` `schedule_list` `list_mcp_resources` `list_mcp_resource_templates` `read_mcp_resource` `session_search` `session_event_search` `session_event_read` `session_event_trace` `session_trace`） |
  | dsh-ops | https://github.com/T-Auto/dsh-ops | 2 条（`ops_read_files` `ops_discover_tools`） |
  | dsh-browser-cdp | https://github.com/drscrewdriver/dsh-browser-cdp | 5 条（`bcdp_status` `bcdp_help` `bcdp_doctor` `bcdp_snapshot` `browser_window_status`） |
  | dsh-auto-memory | https://github.com/AskTheWay/dsh-auto-memory | 2 条（`memory_list` `memory_read`） |
  | MCP `wincu`（dsh-computer-use-win） | https://github.com/Yu-tao-Li/dsh-computer-use-win | 11 条（`accessibility_tree` `element_info` `find` `health` `list_windows` `ocr` `screenshot` `snapshot` `tools` `wait` `wait_for`） |
  | QQ 机器人扩展（框架 @zaofan/dsh-qqbot） | https://github.com/zaofan-make/dsh-qqbot | 2 条模式（`sessions_list__*` `bing_search__*`） |

  插件本身不注册纯读工具（`generate_image` 有副作用），因此不贡献默认条目。
- **通配符后缀**：QQ 机器人扩展的工具名是 `<工具>__<机器人名>`，机器人名可自由修改，所以默认用 `sessions_list__*` / `bing_search__*` 而不是写死 `__YiXuan`；换 bot 名无需改配置。裸 `*` 与 `*开头` 的条目在校验层直接拒绝，防止把名单配成"全部放行"。
- **设置界面可编辑并声明来源**：新增「审查豁免」卡片——开关即时保存（开关与名单作为一次原子写入，永不出现"开着但名单是旧的"）；每一行显示工具名 + 来源徽章 + 仓库链接；可按工具名/来源搜索；「恢复默认名单」；「扫描本机工具」调用新增的 `tools` RPC（`ctx.tools.schemas()` 公开接口）列出本机存在但未放行的工具，一键加入；扫描后还会显示本 Host 进程的实时计数「已为纯读调用跳过 N 次审查」，用来确认豁免真的生效。
- **测试**：新增 `tests/tool-allowlist.spec.ts`（16 例：默认名单规模与禁项、通配符匹配与裸 `*` 拒绝、来源解析六类分支、仓库表完备、RPC 负载与计数解码）与 `tests/auto-review.spec.ts` 的 5 例豁免语义（在飞/非在飞、非 auto 预设、计数、拒绝）。`pnpm run check` 全绿（59 个测试文件 / **539** 测试 + pack 闸门）。
- **lab 实测（`DSH_HOME=~/.dsh-lab`，3082，0.2.1-rc.2 官方 Host）**：手动选「自动审查」预设 + 开关开启后，一轮里 `read`×2 + `glob`×1 让计数变成 3（确实跳过了审查）；同一会话再 `write` 一次，计数仍是 3（写操作没有被豁免，仍走审查并被放行）；把开关关掉后再跑 `glob`+`read`，计数保持 3（审查恢复）。
- **本地留档**：`review/allowlist-excluded.md` 列出了本机 105 个工具中未放行的 58 个及其来源与原因，`.gitignore` 已忽略 `review/`，不推送、不进包。
- **「去聊天里说」改为中断回合，不再收起工作步骤**（`src/picker/discuss-plan.ts`、`src/client/picker/PlanReviewCard.tsx`、`src/client/picker/install.tsx`）。之前该按钮只做 `PendingQuestion.dismiss()`：计划工具返回 `ASK_CANCELLED`，模型再回一句，回合以 **completed** 结束，于是按官方「工作步骤收起时机=回答结束后」把步骤折叠——想边看计划边讨论就得手动再展开。官方 transcript 的折叠判断是 `alwaysOpen = … || reason === 'aborted' || reason === 'interrupted' || reason === 'error'`（asar `ui-chat` 的 `ChatGroupSeat`），所以改成走官方「停止」同款路径 `conversation.cancel()`（会话作用域公开方法），回合以 **aborted** 结束：输入框照样立刻回来、工作步骤保持展开、并显示「已停止」标记；取消接口不可用或被拒时自动回落到原来的 dismiss，不会让按钮失效。新增 `tests/picker/plan-discuss.spec.ts` 5 例覆盖中断 / 回落 / 无会话 id / 取消失败。lab 实测：计划卡上点「去聊天里说」后，会话日志的回合结束原因是 `aborted`（不再是 `completed`），输入框立即回来、会话显示「已停止」，工作步骤保持展开。

## v0.4.38

计划卡的「设置为目标并执行」现在会**真的顶掉**旧目标：宿主把 `GoalError` 经 RPC 网关中转成 `gateway/internal`，而插件只认 `GOAL_ALREADY_EXISTS`，于是 get→clear→create 的替换分支一直是死代码，点一次报一次「设置目标失败」。

- **P0 root cause: the conflict was matched on a code the gateway never sends (`src/picker/plan-goal.ts`).** `@deepseek-ai/dsh-goal` 的 `create()` 对任何非 `complete` 的现存目标 `throw new GoalError('goal "…" already exists with phase "…"', 'GOAL_ALREADY_EXISTS')`；网关把它转成 `{ code: 'gateway/internal', message: <原文> }`。插件比较的是 `error.code === 'GOAL_ALREADY_EXISTS'`，永远不成立，替换流程从未执行——用户看到的就是 `设置目标失败：gateway/internal: goal "goal-32ce…" already exists with phase "paused"`（该会话目标卡在 paused）。已核对内核实现：`clear(agent, ref)` 只做 id+revision 的 compare-and-set，**不限制 phase**，所以 active/paused/blocked 都能被顶替；`create` 只放过 `complete`。
- **Fix 1: recognise both refusal shapes.** `isAlreadyExistsError()` 先认域码，再用 `/already exists with phase/i` 识别网关转述的文本。只有这条消息才允许清旧目标——其它 `gateway/internal` 拒绝（如 agent 不存活）一律不碰现有目标，用例钉死。
- **Fix 2: transport failures no longer escape.** `create` / `get` / `clear` 全部经 `guarded()`：被 reject 的调用转成 `{ code: 'GOAL_TRANSPORT', message }` 的拒绝信封，不再冒泡成未处理异常（否则卡片丢掉错误态、计划停在待审却没有解释）。
- **Fix 3: readable messages.** `normalizeHostMessage()` 剥掉 `gateway/xxx:` 前缀，`failure()` 丢弃传输层码，卡片不会再出现双重前缀；失败信息在源头就干净，卡片无需改动。
- **Tests.** `tests/picker/plan-goal.spec.ts` 新增 6 例：网关形状的 paused / blocked 替换、非冲突网关拒绝不清目标、create / get / clear 三处 reject。`pnpm run check` 全绿（56 测试文件 / **510** 测试 + pack 闸门）。
- **Lab verification（0.2.1-rc.2，`DSH_HOME=~/.dsh-lab`，端口 3082，`mimo-v2.6-flash`）——端到端跑通了修复后的路径。** 在装了 0.4.38 的 lab Host 里用真实计划卡走完两轮：第一轮会话无目标，点「设置为目标并执行」→ `21:35:05 goal/change create goal-720a677c active`，计划执行完后自动 `complete`；随后用 `create_goal` 造了一个**未完成**的旧目标（`21:36:04 create goal-95e79b84 active`），再提交第二个计划、点同一个按钮 → 会话日志记录 **`21:39:54 goal/change clear`** 紧跟 **`21:39:54 goal/change create goal-358a71b2 active`**，卡片没有任何报错。也就是说 get→clear→create 的替换分支在真实 Host 上确实跑起来了。说明：本次没有做 0.4.37 的 A/B 对照（修复前该分支不可达，用户桌面上报出的 `gateway/internal: … already exists with phase "paused"` 就是它失败的现场）；另外 lab 宿主本身有两处损坏，先修好才跑通：`session-query-sqlite@0.2.1-alpha.2` 与运行时 0.2.1-rc.2 不兼容导致 `sessionController` 不可用（升级 `dsh-experimental-session-search` 到 rc.2 解决），以及工作区注册表为空导致无法新建会话。

## v0.4.37

「能力路由」四张卡片现在说明自己的层级：摘要行是**默认（无组时）**的值，另起一行列出所有覆盖它的供应商配置组，改完组不再看起来像"没生效"。

- **纯展示改动，解析行为不变。** `resolveCapabilityRoute` 仍是「组 ?? 默认」（`src/session-route.ts`）：压缩 / 自动审查 / 子代理是单次静态解析、不做失败回落，会话命名仍走既有候选链（组对 → 默认对 → 行自身对）。
- **新增 `capabilityGroupPins(groups, capability)`（`src/session-route.ts`）**：按 provider 排序收集"固定了该能力"的组；组内空串或半对一律视为未固定，因此 `titleProvider: ""`（跟随会话模型）不会被误当成固定值。
- **卡片新增一行 `note`（`src/client/ModelSwitchSettings.tsx`）**：子代理、自动审查、压缩、会话命名四处；≤3 个组时全列（`组覆盖：apigoto → apigoto · gpt-6-luna；…`），超过 3 个折叠为「… 等 N 个组」；无组覆盖时**不渲染**，与旧版输出一致。子代理行额外带上组里的 `subagentReasoningEffort`。
- **文案**：`src/client/locales.ts` 新增 `groupOverridesLabel` / `groupOverridesMore`（zh + en）。
- **测试**：`tests/capability-group-pins.spec.ts` 四例（provider 排序 / 子代理 effort / 空串跳过 / 无组表）。`pnpm run check` 绿（57 文件 / **508** 测试 + pack 闸门）。
- **Lab 验证（正式版 0.2.1-rc.2，`DSH_HOME=~/.dsh-lab`，3082，released artifact）**：注入一个 `deepseek-account` 组后打开「设置 → 模型切换」，子代理/自动审查/压缩三张卡片出现 `组覆盖：deepseek-account → deepseek-account · deepseek-flash；无组时用上方默认值`，会话命名因组内留空**不出现**；随后把组里自动审查与子代理两项清空，重载后组覆盖行从 3 条降为 1 条（只剩压缩）。改动在运行时重组后立即反映，无需重启。

## v0.4.36

「自动审查」不再在插件安装类重组后停在「完全权限」：Auto 选择改为**持续记录**，回放只消费真正恢复掉的会话。

- **P0 root cause: the snapshot could be destroyed before it was written (`src/auto-review.ts`).** `persistAutoSnapshot()` read the live session list at release time and **deleted the file whenever that read came back empty**. Two release orderings make it come back empty: the official gate's teardown can flip the `auto` sessions to the fallback preset *before* our teardown effect runs (a plugin install / bundle edit recompose reorders the rows), and a row that is going away can lose access to the session service entirely (`rememberAuto()` swallowed the error and returned `[]`). Either way the record was removed — `$DSH_HOME/model-switch/` was observed empty afterwards — and the next `claim()` had nothing to replay. Session-log evidence: four recomposes flipped and restored the selection within ~60 ms, and the single recompose that added a plugin row (18:20:56Z) flipped it and never restored.
- **Fix 1: a continuous record that survives reordering.** Every session's `permission/preset` feed is wired to the record as the session is seen; a change that arrives while this row has released the registration is the official teardown flip (not a user choice) and keeps its id recorded, anything else removes it. Release-time `persistAutoSnapshot()` now merges the live read **into** that record instead of replacing it, so an empty or failed read can no longer destroy the selection.
- **Fix 2: a replay consumes only what it restored (`src/auto-sessions-state.ts`).** `planAutoSnapshotReplay()` splits the recorded ids into the ones a live session claims and the rest; the rest stay in the file with their **original** `savedAt` — an early claim cannot eat the selection of sessions that load later, and the 15-minute replay window is not restarted behind the user's back. `flushAutoSnapshot()` removes the file only once every recorded id has been replayed.
- **Tests.** `tests/auto-sessions-state.spec.ts` adds the timestamp-preserving decode, the merge semantics that pin the out-of-order teardown case, the empty-list no-consume case, and a repeated-recompose pass that narrows the record to empty. `pnpm run check` green (56 test files / **504** tests + pack gate).
- **Lab verification (official 0.2.1-rc.2, `DSH_HOME=~/.dsh-lab`, port 3082) — and one gap it exposed, now closed.** The build was installed in both lab profiles and driven against the released `0.4.35` as the A/B: with a session on「自动审查」the plugin was removed and re-added, a new plugin row was inserted through `cordis.patch.yml`, and a bundle-list change forced a recompose. The record half of the fix ran end to end there — a teardown wrote `auto-sessions.json` with the exact session id, the record survived the plugin being absent, and the next mount's replay consumed it. That replay is what the lab caught being incomplete: a claim runs before the web Host has lazily loaded the session, so ids could sit in the file forever with nobody to consume them. The replay now also runs whenever a session is observed, on tool-call activity, and from a bounded 10-second sweep while the record holds ids — the file observed still pending after a plugin swap was consumed by the next session load. The flip itself (`auto` → `danger-full-access`) does not reproduce in the lab — even a full plugin removal leaves the stored preset name untouched there — so that scenario stays covered by the desktop session-log forensics above and the out-of-order teardown tests. Open-item audit of the deletion path: the empty-list delete has **no second loss face** — every caller (`trackAutoSelection`'s explicit un-select, a fully consumed replay, a teardown merge, and the stale/malformed cleanup in `flushAutoSnapshot`) deletes only a record that already decodes to empty. The one theoretical residual is on the *recording* side, not the deletion side: a session that switched to Auto while never observed (listener not yet wired) plus a teardown whose live read fails at the same moment; the observation passes (claim, replay, tool calls, 10-second sweep) bound that window to one sweep interval. Closing it entirely needs a session-load event on the public `sessions` face, which does not exist — recorded for a later upstream proposal, per the repo's public-seam rule.

## v0.4.35

「自动审查」不再在每次热重载后掉回「完全权限」：释放 Auto 注册之前先把当时选着 Auto 的会话落盘，重新认领后按 id 恢复。

- **P0 root cause: every release moves the selection, and the in-memory guard dies with the row (`src/auto-review.ts`).** The official gate's teardown moves live `auto` sessions to the fallback preset (`danger-full-access`) by design. This row triggers that teardown on both of its release paths: the `yieldRegistration` seam the takeover runs before a recompose, and its own row disposal during a hot reload. `preserveAuto` could not cover either window — it remembers around an **in-process** action, but a reload loses the selection before anything of ours runs again, and the next mount's `rememberAuto()` returns `[]` because the sessions were already flipped. The user-visible symptom: the session kept reverting from「自动审查」to「完全权限」, reproducibly **at the moment `cordis.patch.yml` was edited** (any profile patch edit forces a recompose).
- **Fix: durable snapshot + replay (`src/auto-sessions-state.ts`, `src/auto-review.ts`).** `persistAutoSnapshot()` writes the ids of the sessions currently on Auto to `$DSH_HOME/model-switch/auto-sessions.json` **before** each release — from the takeover's `yieldRegistration` seam and from the last-registered teardown effect (the first thing to run on disposal). `claim()` then calls `flushAutoSnapshot()` once the registration is held again, restoring exactly those sessions and consuming the file. A snapshot is rejected after 15 minutes (`AUTO_SESSION_STATE_MAX_AGE_MS`), so a later restart cannot resurrect a preset the user has since chosen; every malformed shape degrades to a no-op, and a read-only `DSH_HOME` never blocks the release.
- **Tests.** New `tests/auto-sessions-state.spec.ts` pins the round trip, dedupe and dropping of non-string ids, the malformed-shape matrix (missing, empty, invalid JSON, wrong shape, non-numeric `savedAt`), and the 15-minute replay window. `pnpm run check` green (56 test files / **500** tests + pack gate).
- **Live verification (before tagging).** The build was installed into the real desktop profile and the web UI was driven over CDP from this machine: the session was switched to「自动审查」, a `cordis.patch.yml` edit forced a recompose — the exact action that used to flip the preset — and the preset chip in the live page still read「自动审查」afterwards. The snapshot directory (`$DSH_HOME/model-switch/`) was created and consumed by the same recompose, so the persist → replay path ran end to end.

## v0.4.34

The「停用失败：dsh: warning: 1 entry did not activate auto-review … permission: preset "auto" is already registered」toast is gone: every official-row activation now gets the registration yielded first, and this row releases the slot in the first synchronous step of its own teardown.

- **P0 root cause: the yield was one-shot (`src/auto-review-takeover.ts`).** The `loader/patch-context` listener kept an `handled` set so "a repeated patch-context does not loop" — but that guard also **skipped the yield from the second activation on**. The loader calls `_patchContext([])` right before every `registry.plugin` mount (confirmed in the loader source: `Entry._init()` = import → `_patchContext([])` → `registry.plugin`), and a plugin-manager enable goes through `Entry.update({ disabled: false }) → init()` — so the re-activating official row's `registerAuto` ran while this row still held the slot, failed with `preset "auto" is already registered`, and the manager reported the whole operation as 「停用失败」. `Entry.update({ disabled: true })` never emits `partial-dispose`, so the set was never cleared and the suppression was permanent. The guard is gone: **every** activation of the official row yields synchronously before the loader continues (`releaseForTakeover` is idempotent), and the existing per-entry single-flight reclaim keeps repeated triggers on one cycle, so this cannot loop. Two regression tests pin it: a second activation yields again, and non-official rows stay out of the way.
- **Release first on our own teardown (`src/auto-review.ts`).** Disposing the gate fiber now releases the Auto registration in its **first synchronous step** (the loader does not await fiber disposal, and the official row's re-activation in the same recompose must find the slot free), and a last-registered effect releases it again as the teardown's first step — belt-and-braces for registrations claimed without a gate fiber (a direct `reclaimRegistration()`).
- **Live reproduction and verification.** Reproduced on the real desktop Host through the web UI before fixing: enabling「自动授权审查」with `dsh-model-switch` active **failed twice** (the switch silently reverted), and the very same operation succeeded with `dsh-model-switch` disabled — the seam conflict isolated by a single variable. `pnpm run check` green (55 test files / **496** tests + pack gate). Post-fix web-UI regression covers enable/disable cycles with the official row active: no toasts, no warnings, no failed activations.
- **Diagnosis recorded (the reported "运行失败" was not this plugin).** The turn-28 outage was a **model-request transport failure** (`Connection error.` / `TRANSPORT`, provider `apigoto`, five fast rejections in 8 s) — the same failure class this deployment has seen on provider accounts before (10-13 `ark` ×10, 10-15 `xiaomi` ×29). A web-UI A/B with this plugin **on and off** ran 5/5 model requests clean in both states (and the naming call alongside), and this repo has no code path that touches the request transport (no `llm/stream` listener, no fetch/global patch). The 17:49 recovery after disabling plugins is confounded: the permission preset flipped `auto → danger-full-access` in the same minute, which also removes the per-tool-call review traffic against the same account.

## v0.4.33

The reviewer takeover now reports its own health to the settings page instead of only writing a Host log line.

- **Runtime-capability field (`src/runtime-capabilities.ts`, `src/host-runtime.ts`).** `autoReview` joins the capability snapshot: `{ available: true }` while this row holds the official reviewer route, `{ available: false, reason: 'auto-review-takeover' }` once it does not. The value comes from a live record (`autoReviewStatus` in `src/auto-review.ts`) updated on every claim, on the lost-seam path, and by the tool-call safety net — which also counts the calls it allowed unreviewed, so the card can say how much review was skipped.
- **Settings card warning (`src/client/ModelSwitchSettings.tsx`, `src/client/locales.ts`).** The「自动审查」section renders `autoReviewTakeoverNote` while the route is held and `autoReviewTakeoverWarning` otherwise (zh + en: tool calls keep running, those calls are unreviewed, restart DSH to converge). What used to be a Host-only log line is now visible where the human configures the route.
- **Verification.** `pnpm run check` green (55 test files / 494 tests + pack gate). The safety net's test now also asserts the allowed-call counter the snapshot reads, so the card's data path is covered end to end (host record → capability snapshot → card text selected by `available`).
- **Lab reproduction of the reported outage (released artifact).** The published `dsh-model-switch@0.4.33` was installed in the lab profile (`DSH_HOME=~/.dsh-lab`) with the official `auto-review` row **force-enabled** in the profile patch, the Host was booted on 3082, and the web UI was driven over CDP (a dedicated Edge instance, the user's own browser untouched). A first real tool call completed in 8 s with the actual directory listing. **Without restarting the Host**, `dsh plugin --profile lab remove dsh-model-switch` + `add dsh-model-switch@0.4.33` performed the hot swap and the profile patch toggled the official row off and back on (two runtime recompositions); a second real tool call then completed in 7 s with the file list, and the page contained **no** `inactive context` / `cannot get required service` / `body was not executed` / `Auto review of tool` failure. This is the disable → remove → install → enable sequence that used to require a DSH restart.

## v0.4.32

A hot install could still break every tool call: replacing the plugin (disable → remove → install → enable, **without a DSH restart**) leaves the official `auto-review` row serving while this row's takeover is still trying to displace it, and its unshielded probe fails each call. This release makes that window non-fatal and shortens it.

- **P0: a broken reviewer seam no longer fails tool calls (`src/auto-review.ts`).** `installToolCallSafetyNet` registers a `{ prepend: true }` `tools/pre-execute` listener on this row's **own context**, so it is live even when the gate could not mount — the one window the defensive `permissionPresets` shadow cannot cover, because that shadow lives in the review scope while the serving official gate resolves the real service from the profile. It catches only seam failures (`inactive context`, `cannot get required service`, `cannot get property`, `without inject`, `TRANSPORT`), returns `{ kind: 'allow' }` so the body dispatches, and reports once with the fiber-chain dump. It is **inert while this row holds the route** (`isDegraded: () => !presets.registered`), so another plugin's broken listener keeps failing closed; reviewer transport/quota errors (`RATE_LIMIT`, `PI_AI_ERROR`) keep failing closed too — "the reviewer declined" and "the reviewer could not talk" are not broken seams. The waterfall only decides whether the body runs, so allowing here never masks a tool failure.
- **The takeover budget matches a real disposal (`src/auto-review-takeover.ts`).** 20×10 ms (~200 ms) → 60×50 ms (~3 s), plus `TAKEOVER_LATE_RETRY_DELAYS_MS` = 500/1000/1500 ms: three bounded re-claims after the loop gives up, because `Entry.update({ disabled: true })` starts the displaced fiber's teardown and the loader does not await it. A disposal that unmounts a gate, restores permission presets and unwinds fibers outlasted the old budget, which is exactly the reported hot-swap window. Timers are cleared with the row.
- **Actionable failure log.** The lost-seam error now says both what happens next ("the reviewer path is shielded instead of failing tool calls") and what the human can do ("Restart DSH to converge the reviewer row — a hot install cannot always displace the official row in time").
- **Docs.** `docs/seam-gap.md` records the two remaining gaps: no public seam lets a plugin **replace a bundled capability row at runtime** (only disable-and-reclaim through the loader), and the loader cannot address a row nested in a preset's `config.plugins` — the official bundle row is top-level today, but a future nesting would need a config-level bridge like 0.4.27's preset bridge.
- **Verification.** `pnpm run check` green (55 test files / 494 tests + pack gate). New coverage: the net allows the call and reports exactly once when the seam is broken, stays inert while this row holds the route, rethrows a reviewer quota error, and classifies an inject failure apart from a denial. The late-retry schedule is bounded by the row's lifetime. **Lab evidence, released artifact:** the published `dsh-model-switch@0.4.32` was installed into the lab profile (`DSH_HOME=~/.dsh-lab`, dependency pinned to the registry version) and booted on 3082 with the official `auto-review` row **force-enabled** in the profile patch — the Host started, served its token URL, and reported no failed activation, so the takeover and the new budget converge at startup on the immutable artifact. **Still not reproduced:** the *runtime* toggle (enabling the official row while the Host is already serving) together with a real tool call — plugin logs do not reach stdout in web mode, so that needs the Host API or a browser-driven session.

## v0.4.31

The recurring tool-call outage is closed at both ends it can be closed from: this plugin now **takes the Auto-reviewer seam over** from the official `auto-review` row (yield-then-claim, the session-title pattern), and its own gate's preset probe can no longer fail a tool call even while the preset service is broken — with a fiber-chain dump in the one degradation log so the upstream half of the failure names itself next time.

- **P0: the official `auto-review` row runs again and every tool call dies (`src/auto-review-takeover.ts`, `src/auto-review.ts`).** v0.4.30's defensive shadow protected only **this row's** gate; at 15:22:34 the plugin manager wrote `- id: auto-review / disabled: false` into the profile patch layer (it applies after every bundle layer, so this plugin's static `disabled` can never win), the official row re-activated beside this one, and its **unguarded** probe — `permissionPresets.current(session)` is the first `tools/pre-execute` step — turned every tool call into `cannot get required service "sessionProjections" in inactive context` until the plugin was disabled and the Host restarted. Two live rows are not survivable on that seam at all: `registerAuto` is single-registration, and whichever row loses it cannot keep serving. The row now displaces the official one through the loader's released seams (the same choreography as the session-title provider slot): on `loader/patch-context` it releases the Auto registration **synchronously before** `next()` — the loader runs the entry's plugin `apply` in the same turn, so an awaited yield would collide — lets the official row apply cleanly, disables it through `Entry.update({ disabled: true })`, and re-claims the registration with a bounded retry; `loader/partial-dispose` re-claims when a toggled-back-on official row goes away again, and an initial sweep covers rows composed before this one. Manual toggling of the official「自动审查」component is now a logged, self-healing no-op instead of an outage.
- **The Auto selection survives every displacement.** Disposing a gate moves live `auto` sessions to `danger-full-access` by design (the official teardown runs on both the displaced row and this row's own re-mounts), so every takeover step runs inside a preservation window that remembers the sessions on `auto` and restores them after the registration is live again.
- **P0: the preset probe can no longer fail a tool call, and the shadow is always on (`src/auto-review.ts`).** `defensivePermissionPresets` now resolves the presets service **lazily per call** (the shadow protects even while the service is still activating), degrades `current()` to `custom` so the gate skips review and runs the tool body, swallows a failing teardown `set()`, and reports the lost capability **once** — now including the exact resolution chain (`uid/state/name/inject` per fiber in the caller's chain). That dump matters because the upstream cause is real and recurring: `internal/get` walks the whole caller fiber chain and throws `… in inactive context` at the first fiber whose `inject` declares `sessionProjections` without a resolved snapshot — and **twenty-four** released rows declare it (`dsh-permission-presets` itself, `dsh-session-title`, `dsh-plan-mode`, `dsh-token-meter`, `dsh-tool-todo`, `dsh-agent-loop`, …), so any one of them mid-reload can break an unguarded probe. The upstream fix and the missing seams are recorded in `docs/seam-gap.md`.
- **`registerAuto` is brokered, not swallowed.** The gate's registration is held through `releaseForTakeover()` / `reclaimRegistration()` so the takeover can hand the single slot over and take it back **without unmounting the gate** (unmounting is what flips live sessions off Auto). A `registerAuto` conflict now fails the gate's mount loudly and the takeover retries, instead of leaving an Auto preset that silently does nothing — the behavior 0.4.30 shipped and which hid the first recurrence.
- **Honest correction to the v0.4.30 entry.** That entry's model was half right and half wrong, and the real-package harness settled it: the raw message does come from the official gate's unguarded probe (reproduced exactly), but the "half-applied effect leaks its listener" explanation is **false** — when `registerAuto` throws mid-effect, cordis cleans the already-yielded listener up (verified: zero probe calls after the failed mount). The outage needs the official gate actually **running**, which is why 0.4.30's shadow (covering only this row's gate) did not prevent it and why this release makes the official row unable to run at all.
- **Visibility.** The settings card's「自动审查」section now says that the official component is replaced by this plugin's configurable reviewer route and is re-disabled with a log line when toggled back on; `docs/seam-gap.md` gains the two missing seams (no supersede declaration for a bundled capability row + two layers of `disabled`; the caller-chain `sessionProjections` resolution), and READMEs point at the takeover behavior.
- **Verification.** `pnpm run check` green (55 test files / 490 tests + pack gate). New coverage: strict package identity (an id-only lookalike is never disabled), the displacement claims the registration around the window that preserves Auto sessions, the reclaim retries until the displaced registration releases and reports the lost seam otherwise, the patch-context yield is **synchronous before** the loader continues, repeated events join one reclaim per entry, the partial-dispose path re-claims, the sweep catches earlier-composed rows, and the lazy shadow degrades while the service is unresolvable and brokers yield/reclaim with the same admit callback. With the **real published packages** (official `auto-review` gate + cordis): the pre-fix shape's half-applied effect leaves **no** leaked listener (hypothesis disproven), the yield-then-claim shape lets the official row apply cleanly and its failure still fail-closes as a clean deny, and the shipped shadowed gate returns `allow` for a tool call with a broken preset service.
- **Residual (honest).** If the displaced registration never releases within the bounded retry, the takeover reports the lost seam and the official row keeps serving (unguarded) until the next loader cycle — no silent half-state, but also no reviewer route override. The upstream `sessionProjections` chain break can still fail **other** rows' own reads (anything else that injects it); this plugin cannot defend those, and the fiber-chain dump is the evidence-gathering step for the upstream report. Toggling the official component remains visible in the plugin manager as the user set it — the takeover's in-memory disable is re-applied at every startup rather than written over the user's patch.

## v0.4.30

One live failure class, three fixes: after a provider-group save every tool call in the session died before its body ran with `cannot get required service "sessionProjections" in inactive context`, the settings page sometimes answered a provider-group save with the raw `settings-rejected` sentinel, and the composer's permission selector sometimes disappeared.

- **P0: every tool call failed while the Auto preset was selected (`src/auto-review.ts`).** The official `@deepseek-ai/dsh-experimental-auto-review` gate opens every `tools/pre-execute` waterfall with `permissionPresets.current(session)`. That call resolves the preset service's **own** `sessionProjections` injection, and `sessionProjections` is exactly what `permissionState()` reads; when that fiber has turned inactive the probe throws `cannot get required service "sessionProjections" in inactive context` **outside** the gate's reviewer-error wrapper, so the raw service error becomes the tool result and the body never runs. `reviewScope` now shadows `permissionPresets` next to the already-shadowed `llm` (`defensivePermissionPresets`): a failing `current()` degrades to `custom`, which makes the gate skip review and call `next()` so the tool body still runs; a failing `set()` during teardown is swallowed; a `registerAuto` conflict is reported as one log line instead of failing the gate. The degradation is logged once, not once per tool call.
- **Auto integration lifecycle (`src/auto-review.ts`).** `registerAuto` is single-registration with an **effect lifetime** — its disposer is what clears the Auto preset, and its absence is what makes `auto` disappear from `permissionPresets.names` (and a restore fail with `cannot restore preset "auto" without its active integration`). A re-applied row now disposes the previously mounted gate fiber and awaits it (`Fiber.dispose` settles after cleanup) before mounting the next gate, so a re-mount cannot hit `preset "auto" is already registered` and leave the catalog without Auto.
- **Takeover hardening (`src/session-title.ts`).** `isOfficialTitleRow` now keys on the cadence **package name** only, and `reclaim` re-checks that package before `entry.update({ disabled: true })`, logging every disable. The takeover disposes the matched entry's fiber, so an id-only match must never reach a group or another plugin's row.
- **Provider-group saves are fenced and retried (`src/client/provider-group-save.ts`, `src/client/index.tsx`).** A save now lands as one atomic `mutate(ops, revision)` under the revision it actually read. When the host refuses it (another card, another window, or the runtime's own capture write moved the fence), the save re-reads the snapshot and retries — up to three times — instead of losing the edit, and only then reports failure. The settings page shows a localized "保存被拒绝，请重试" instead of the raw `settings-rejected` sentinel.
- **Permission selector disappearing.** The official selector renders nothing while the permission catalog has no complete value or the session's permission selection is missing; both states came from the same Auto-integration and preset-service instability above, so the lifecycle fix removes the trigger. `docs/seam-gap.md` records this as official-UI behavior this plugin cannot change, plus the single-registration `registerAuto` seam.
- **Verification.** `pnpm run check` green (54 test files / 478 tests + pack gate). New coverage: the degraded probe returns `custom` and logs once, a healthy face stays transparent, a registration conflict is reported and its disposer resolves, a failing preset write during teardown is swallowed, the takeover refuses an id-only lookalike and never disables it, and the fenced save writes under the read revision, retries after one refusal, reports `settings-rejected` only after every attempt was refused, and clears the field when the last group is deleted. With the **real published packages** (`@deepseek-ai/dsh-experimental-auto-review` + `@deepseek-ai/dsh-permission-presets` from the 0.2.1 line): the pre-fix shape reproduces the exact live message through the gate's prepended listener, and the shipped shape runs the gate with the same broken preset service while the tool call proceeds.
- **Residual (honest).** The defensive shadow trades a failed reviewer for a running tool: while the preset service is broken, review is skipped with one explicit log line instead of blocking every call. The single-registration constraint still has no public replace API; the missing seam and the proposed upstream shape are recorded in `docs/seam-gap.md`.
- **A/B caveat.** The live "plugin off → tools fine" observation was confounded: the permission preset was switched from `auto` to `danger-full-access` in the same minute the plugin was disabled. The controlled matrix (plugin on/off × preset auto/full-access × plan mode on/off × fresh session/resumed session) is the confirmation step after installing this release.

## v0.4.29

The experimental "随对话更新的标题" bundle (`dsh-experimental-session-titles-bundle`) no longer fails to enable while this plugin is active: the naming row now takes over the single provider slot the bundle's row competes for, mirrors that row's cadence, and keeps the configurable naming route working.

- **What broke.** Enabling the bundle produced `1 entry did not activate optional-session-title-all-prompts (@deepseek-ai/dsh-session-title-all-prompts-llm): session-title provider "session-title-first-prompt-llm" is already registered`. DSH 0.2.1's session-title service accepts exactly one registered provider, and this row already owned that slot with its mirrored first-prompt provider. The bundle's patch inserts its all-prompts row **after** this plugin's patch layer, so the static `- id: optional-session-title-all-prompts` disable this plugin ships can never reach a row that does not exist yet when that layer applies.
- **Fix: the row now takes the slot over instead of colliding (`src/session-title.ts`).** It mirrors the official row that exists in the tree — all-prompts winning whenever the experimental row is composed, first-prompt otherwise — and it watches `loader/patch-context`, which the loader runs inside the official entry before that entry's plugin `apply`. When an official naming row is about to register, this row yields the slot first (the service lets a registration be replaced once its disposer ran), so the official `register()` **succeeds** and the loader reports no failed activation; it then disables that row through the public `Entry.update({ disabled: true })` (which disposes the row's fiber and closes its registration) and claims the slot back under the row's cadence. A bounded retry absorbs the cases where the loader has not created the row's fiber yet, and an initial sweep handles the reverse composition order (an official row that activated before this row started). Only seams the loader already publishes are used: the `loader/patch-context` waterfall, `Entry.update`, and `sessionTitle.register` plus its disposer.
- **User-visible behavior.** Enabling the bundle: titles now update with every prompt **and** the configured naming model / provider-group route keeps applying (the provider id recorded with each title is `session-title-all-prompts-llm`, matching what the official row would record). Disabling the bundle: the first-prompt cadence comes back with the same route override. A Host that changes activation timing degrades to "the official provider serves naming, one explicit log line" rather than a crash or a wrong route.
- **Verification.** `pnpm run check` green (53 test files / 466 tests + pack gate). New coverage: the all-prompts row wins the mirror, the takeover yields before the official registration and reclaims the slot with the mirrored cadence, repeat patch-context events are idempotent, an already-active row is swept, and no official row keeps today's single first-prompt registration. Real published packages on `0.2.1-rc.2` (the real `dsh-session-title` service plus the real `dsh-session-title-all-prompts-llm` apply): the official row registers with **no** `already registered` error, the displaced row is disabled through `Entry.update`, the plugin owns the slot again, and the live provider is `session-title-all-prompts-llm` / `all-prompts`.
- **Residual (honest).** The takeover choreographs released loader seams rather than a dedicated "supersede this provider" API; `docs/seam-gap.md` records the missing seam and the upstream proposal (a decorate/replace registration or a multi-provider slot). The reverse direction — disabling the bundle at runtime without a profile restart — re-claims through `loader/partial-dispose` where the loader emits it, and otherwise needs the restart DSH already asks for on bundle changes.

## v0.4.28

Two fixes for the same DSH `0.2.1-rc.2` line: re-enabling the plugin on 0.2.1 made **every tool call fail before its body ran**, and the Subagent routing adapter that 0.4.26 had to fail closed is adapted to the release's activation API.

- **P0: every tool call failed under the Auto preset on DSH 0.2.1 (`src/auto-review.ts`).** With the plugin enabled and the approval policy on Auto, each tool call was rejected with `Auto review of tool "…" failed; its body was not executed: cannot get property "workingDirectory" without inject` — read, grep, pwsh, even exiting plan mode. Root cause: `model-switch-auto-review` called `official.apply(scope)` **directly inside its own fiber**, so every service the official gate reads had to be mirrored in this row's `inject`; 0.2.1's gate started reading `ctx.workingDirectory`, and the mirror list had gone stale. Fix: the official gate is now **mounted as a plugin** (`autoReviewGate` → `scope.plugin(...)`), so cordis resolves the official dependency list — including `workingDirectory` on 0.2.1 and its absence on 0.2.0 — and this row declares only the services its own code reads (`llm`, `modelSwitch`). The session-correlation listener is registered only after the gate's fiber reports that its `apply` actually ran, so it still lands ahead of the gate's own prepended listener; an already-active official row still fails loudly (single `registerAuto`), and a gate still waiting for host services is reported instead of silently mis-ordering.
- **Subagent routing adapted to the 0.2.1 activation API (`src/subagent-runtime.ts`).** 0.2.1 replaced `start()` / `startContinuable()` with `startActivation(spec)`. The routed runtime now recognizes **either published line** (`subagentSurfaceOf`), keeps both legacy overrides unchanged, and adds a `startActivation` override that rewrites `spec.request.agentOptions` through the same `provider group → flat subagent card → session model` resolver (a caller-named route still wins; a provider whose capability is not `agentOptions` is still never reinterpreted). Only a Host publishing neither surface falls back to the untouched official runtime with `routedRuntimeUnavailableNotice`, so the 0.2.1 fallback path is now unreachable in practice.
- **Correction to the v0.4.26 entry.** That entry claimed the official auto-review `apply` "runs unchanged under this row's scoped `llm`" on 0.2.1. The live desktop showed otherwise: it ran unchanged only until the reviewer read a service the mirrored `inject` did not carry. 0.4.26 and 0.4.27 therefore shipped that failure on 0.2.1; 0.4.28 is the first release where the gate actually runs there.
- **Verification.**
  - `pnpm run check` green (52 test files / 460 tests + pack gate). New coverage: the inject trap reproduced with a real cordis `Service` (an unwrapped gate fails with the exact live message, the wrapped gate passes), the official dependency list surviving the mount, gate-failure reporting, `subagentSurfaceOf` for the activation line, the start line, and neither, activation-spec routing (session group, flat fixed pair, follow-main, explicit caller route, external provider), spec passthrough, and mounting the routed runtime on an activation-only Host.
  - **Real published packages, `0.2.1-rc.2`** (lab CLI `node_modules`, a real `Service` registration so the trap is live, the real official gate): the pre-fix shape reproduces exactly `Auto review of tool "pwsh" failed; its body was not executed: cannot get property "workingDirectory" without inject`; the shipped shape reaches `workingDirectory.ensure` (one call), registers the Auto gate once, and never fails on inject. The real 0.2.1 `SubagentRuntime` classifies as the activation line and drops `start`/`startContinuable`; the adapter delegates to that exact method with `request.agentOptions` rewritten to the configured subagent route while `provider` / `label` / `delivery` / `signal` / `parent` identity pass through.
  - **Real published packages, `0.2.0-rc.2`**: the row registers the Auto gate **without** a `workingDirectory` service, the gate never hits an inject failure, the runtime classifies as the `start` line, and `start()` delegation still rewrites the route and preserves parent identity.
  - **Lab plane** (`DSH_HOME=~/.dsh-lab`, npm-installed `0.2.1-rc.2` runtime, packed `dsh-model-switch-0.4.28.tgz` installed in the `labh` profile): a headless turn ran a real tool (directory listing) with no inject failure and no `{{cwd}}` error; a second turn spawned a real subagent, and the child session's own `subagent/descriptor` records `mode: continuable`, `provider: spawn`, `agentProvider: apigoto`, `agentModel: mimo-v2.6-flash` — the fixed subagent route configured for that profile, not the session default `apigoto/deepseek-flash`. That is the end-to-end proof that the activation-line override reaches the child's route on 0.2.1.
- **Residual (honest).** The live desktop is the only place the Auto preset gate runs end to end with a real tool body: after updating, re-enable the plugin, switch the approval policy back from full-access mode to Auto, and run one tool call. The harness above exercises the real 0.2.1 packages and the real cordis `Service` trap, but not a full session snapshot — the fake session stops the reviewer right after `workingDirectory.ensure`, by design. 0.1.7 / 0.2.0 keep the same entries, the same route precedence, and the same fail-closed behavior.

## v0.4.27

A fix for a regression v0.4.26 introduced on DSH `0.2.1-rc.2`, plus the architecture change that removes its cause: the plugin no longer ships static copies of DSH's agent presets.

- **What broke (v0.4.26, DSH 0.2.1 only).** Every turn failed before the first token with `unknown prompt variable "{{cwd}}" in section "deployment:persona-suffix"`, and the composer needed the plugin disabled to continue. Cause: `cordis.patch.yml` replaced `preset-standard` / `preset-ptc` / `preset-cordis` wholesale with copies captured from the **0.2.0** presets. Those copies carried `suffix: Your working directory is {{cwd}}.` in the `persona` row; DSH 0.2.1 validates prompt variables and registers only `provider` and `model`, and its own presets dropped the `cwd` variable — so composing the persona suffix threw for every new turn. The copies had also drifted: they lacked the `time-context` and `tool-schedule` rows that 0.2.1 moved into presets, so even without the fatal error those rows would have been missing.
- **Fix: bridge the nested compaction engine at Host startup instead of copying presets (`src/preset-sync.ts`, wired from `ModelSwitchRuntime`).** On startup the Host finds each `@deepseek-ai/dsh-agent-preset` declaring row in the loader, walks its nested entry lists, disables the nested `@deepseek-ai/dsh-compaction-basic` row, and inserts `model-switch-compaction` directly after it. Every other row, prompt text, and `!!js` expression is left exactly as the installed DSH (or a deployment that edited the preset in the Web editor) wrote it. An entry that has not started yet gets its raw config swapped in place; a started entry is reloaded through the public loader `entry.update`. A failure is logged once and the official preset stays mounted, so the turn still runs and compaction simply keeps the official default route.
- **Why the copies are gone for good.** The static copies were a pinned snapshot that silently hid every later DSH preset change — this regression is exactly that failure mode. Reading each installed release's own preset definition removes the per-release re-sync step and restored the `time-context` / `tool-schedule` rows on 0.2.1.
- **Verification.** `pnpm run check` green (52 test files / 450 tests + pack gate). `tests/preset-patch.spec.ts` was rewritten to pin the bridge instead of the copies: 0.2.0-shaped (persona `{{cwd}}` suffix) and 0.2.1-shaped preset configs, idempotency, a preset without a compaction group, matching by package + preset id, both bridge paths (raw-config swap and loader reload), reload-failure logging, and a check that the patch no longer replaces any preset row. Lab plane on `0.2.1-rc.2` (`DSH_HOME=~/.dsh-lab`, port 3082): the composed tree now carries the official presets (`persona` prefix only, no `{{cwd}}`, with `time-context` and `tool-schedule` restored) and a headless host with 0.4.27 ran a full turn end to end — the answer streamed normally, and the naming record shows the new chain: a failed group candidate (`apigoto/no-such-title-model`) fell through to the deployment pair, `session/title-llm-request` recorded `apigoto/mimo-v2.6-flash` with `reasoningEffort: off` on the 0.2.1 call shape, and the provider title replaced the fallback title.
- **Residual.** The desktop app updated to `0.2.1-rc.2` is still running v0.4.26 with the plugin disabled; re-enable it after updating to 0.4.27 to confirm the live turn on that machine. 0.1.7 / 0.2.0 compositions are untouched by this change: with no preset row replacement, they keep their own shipped presets, and only the nested compaction swap is applied by the bridge at startup.

## v0.4.26

Two coordinated changes: automatic session naming now survives a failing title route (the auxiliary call is retried and then falls through the candidate routes instead of leaving the deterministic fallback title in place forever), and official DSH `0.2.1-rc.2` is declared compatible — that release replaced the shared title call with a provider-prepared one and replaced the Subagent start surface with its activation API, so both seams are now handled per installed line.

- **Session naming: one failing route no longer owns the title (`src/session-title.ts`).** Evidence from the five sessions that showed a `session/title-llm-request` and no provider title: all five routed to `ark/ark-code-latest`, each fired 1–5 ms after the main request header on the same account, and each session's main loop carried that account's `RATE_LIMIT` (`RequestBurstTooFast` / `AccountQuotaExceeded`) or `TRANSPORT` failures — the auxiliary call has no retry and no fallback, so one rejected call left the deterministic fallback. The row now tries the resolved route first (session provider group's title pair → deployment-wide pair → the row's own pair → the session's logged route, deduplicated) and **only moves on after a failure**: a max-token failure gets one widened-budget retry on the same route (`min(4 × maxOutputTokens, 4096)`), other failures fall through to the next candidate, and when every candidate fails the row logs one warning naming the routes and rethrows, so the official fallback still applies. The configured route stays the first choice and nothing is persisted.
- **DSH 0.2.1 naming line (`executeSessionTitleLlm`).** `0.2.1-rc.2` removed `generateSessionTitleWithLlm` / `registerSessionTitleLlmProvider` and split the shared policy: the new `executeSessionTitleLlm(ctx, config, request, id, prepared)` returns assembled blocks plus the terminal finish reason, each provider owns its system instruction, input framing, reasoning-effort selection, and output interpretation, and `targetWords` / `targetCjkCharacters` moved into the provider's own config. The row detects the installed line at runtime and mirrors the shipped 0.2.1 provider exactly: same system instruction (including the best-effort line and, for all-prompts, the current-title stability rules anchored on a provider-sourced `currentTitle`), same JSON framing, the route's least supported reasoning effort, and the same finish-reason / whole-line-emphasis / empty-output acceptance rules. `cordis.patch.yml` also disables the `optional-session-title-all-prompts` row that 0.2.1's experimental session-titles bundle inserts (unknown-row warning on profiles without it, like the optional auto-review row).
- **DSH 0.2.1 compatibility review (0.2.0-rc.2 → 0.2.1-rc.2, public API only).**
  - **Naming:** the service keeps `register` / `ensureFallback` / the `first-prompt` gate and only adds an optional `currentTitle` to the provider request; `onMainRequest` dropped one boundary-freshness condition. The provider request shape this row returns is unchanged.
  - **Auto review:** the official gate now resolves the reviewing agent's directory through `ctx.workingDirectory.ensure(...)` and injects `workingDirectory`; `dsh-base` 0.2.1 mounts the `working-directory` row. **[Corrected in v0.4.28]** This entry originally claimed the official `apply` "runs unchanged under this row's scoped `llm`" on 0.2.1. It did not: the row called `apply` directly and mirrored the gate's services in its own `inject`, so the new `workingDirectory` read failed for every tool call. v0.4.28 mounts the gate as a plugin instead.
  - **Compaction and presets:** `dsh-compaction-basic` and `dsh-agent-preset` are byte-identical to 0.2.0, so the wholesale preset copies and the compaction engine need no re-sync.
  - **Unchanged surfaces this plugin calls:** `llm.stream(GenerateOptions)` (with `prepareCall` added beside it), `web.registerSearchProvider`, `tools/pre-execute` (`exec.agent` kept), session `snapshotEvents` / `requestHeader` / `requestContext` / `append`, and the composer's `conversation.input.model` seat.
  - **Subagents:** `@deepseek-ai/dsh-subagent` replaced `start()` / `startContinuable()` with `startActivation(spec)` plus a provider registry. The routed runtime therefore cannot override the new entry point; this row mounts the untouched official runtime (fail-closed) and logs one explicit notice. Recorded in `docs/seam-gap.md` for a later upstream proposal.
- **Verification.** `pnpm run check` green (`tsc` + `tsdown`, 52 test files / 437 tests, pack gate). New coverage: both auxiliary-LLM lines end to end, route-candidate ordering and dedup, max-token widening, fall-through, all-candidate failure reporting, cancelled requests staying silent, provider-prepared prompt/framing/anchor/effort selection, and the replaced-Subagent notice. Both official lines were also exercised end to end against the **real published packages** (0.2.1 `executeSessionTitleLlm`, 0.1.7 `generateSessionTitleWithLlm`): registration through the real policy validator, route selection, the `session/title-llm-request` record, the official system prompt, the least reasoning effort (0.2.1), and title acceptance all agree. **Lab plane:** `DSH_HOME=~/.dsh-lab` with the npm-installed `0.2.1-rc.2` runtime and the packed `dsh-model-switch-0.4.26.tgz` — profile composition `exit 0` with the naming, compaction, auto-review, and subagent rows composed from this plugin, and the Web Host booted on port 3082 serving the auth-gated page. **Residual (honest):** the 3082 capability RPC was not exercised from a browser (no browser automation is available in this environment), and the live desktop is still `0.2.0-rc.2`, so the 0.2.1 claim rests on the package-surface review, the unit suite, the real-package line checks, and the lab boot; the naming differential on a live 0.2.1 desktop is re-checked after the app update.
- **Post-release probe (2026-10-19 ~00:08 +0800, after the pinned Ark account's weekly quota reset).** The route was probed with the exact recorded system prompt and framed input. Before the reset it answered `HTTP 429 AccountQuotaExceeded`; with quota available the same route returns `finish: stop` and a complete title in 2.6–5.0 s with thinking enabled (57–134 reasoning tokens) versus 0.5–0.7 s and 6 tokens with thinking disabled. Tight budgets (`max_tokens` 8/16/24) still return a complete title, so truncation was not the observed failure mode — the route fall-through, not the widened retry, is the primary fix on this account. Evidence table and fix mapping in `docs/session-title-failure-mode.md`.

## v0.4.25

Three coordinated changes: Provider groups now cover all four per-session capabilities (compaction, auto review, session naming, and subagents) with mid-session provider-switch following; capability switches stay disabled until the model catalog has loaded (and while any row save is in flight) so clicks are never silently dropped; and send-time switch compaction (`compactOnSwitch` / `src/switch-compact.ts`) has been removed completely.

- **Provider groups cover compaction, auto review, session naming, and subagents per session.**
  - **Compaction (`src/compaction.ts`):** `mountEngine` mounts the official `BasicCompactionEngine` under `compactionScope(ctx)` (`ctx.extend({ llm: compactionLlm(...) })`). When `options.purpose === 'compaction'` and `options.sessionId` resolves to a session in `ctx.sessions`, `compactionLlm` derives the session's provider (`pending` selection preferred over `lastUsed`, then logged routes), resolves **provider group → flat compaction card → engine default**, and updates `options.provider` / `options.model` in place before delegating to `real.stream(options)`. Because `summarizeWithLlm` returns `{ provider: options.provider, model: options.model }`, the durable `compaction/summary` record always matches the exact model that wrote the summary, and edits to `providerGroups` apply to the very next compaction with zero engine remounts.
  - **Auto review (`src/auto-review.ts`):** Immediately after running `official.apply(scope)`, `bindAutoReviewSessionCorrelation` registers a `{ prepend: true }` `tools/pre-execute` listener on the review scope — which Cordis places ahead of the official gate's own prepended listener in the waterfall — and binds `exec.agent?.session` in an `AsyncLocalStorage` scope around `next()`. When `classifyRisk` calls `scope.llm.stream(options)`, the wrapper reads the active session, resolves **provider group → flat reviewer card → session model**, and passes a shallow copy of the frozen options with the resolved route. Parallel sessions on different providers therefore review on their own configured models without cross-session interference, and mid-session provider switches take effect on the very next review.
  - **Provider groups UI (`src/client/ModelSwitchSettings.tsx`):** Restored the **压缩模型 (`compaction`)** and **自动审查模型 (`autoReview`)** rows alongside **会话命名模型 (`sessionTitle`)** and **子代理默认路由 (`subagent`)** in the Provider groups card, seeded unsaved groups from all four active cards, and automatically reactivated stored `compactProvider`/`compactModel` and `autoReviewProvider`/`autoReviewModel` entries from v0.4.22/23 without migration.
- **Fixed intermittent unresponsive capability switches (`src/client/ModelSwitchSettings.tsx`).** Previously, clicking a capability switch (such as Session naming) before the async model catalog finished loading — or while another card's save was in flight — hit a silent `return` in `persist*Enabled` / `run()` while the `InstantSwitch` itself rendered enabled. Every switch's `disabled` prop now reflects `busy !== undefined`, `!writable`, `value === undefined`, and `catalogSeed === undefined` when enabling a seed-dependent route.
- **Removed send-time switch compaction (`compactOnSwitch` / `src/switch-compact.ts`).** Removed the Send protection (`发送保护` / `切换时压缩`) setting, UI section, and `agent/pre-step` hook. All compaction policy and triggers now belong exclusively to DSH's official compaction engine (`/compact` and automatic pressure/overflow compaction).

## v0.4.24

Three coordinated changes: session naming gains a configurable model; provider groups (and the Default Subagent route) become per-session derived policy instead of a write, fixing sessions on different providers overwriting or redirecting each other's auxiliary routes; and every settings row save becomes one atomic revision-fenced mutation, fixing the save-while-running freeze, half-written provider/model pairs, and the ambiguous ⚠ marker.

- **New: session-naming model card.** The settings page now configures the model behind DSH's automatic session titles. Off (both fields empty) is the official behavior — naming follows the session's own model; On pins a provider/model. The route is **read through on every naming request**, so a saved change applies to the very next title with no restart, and a naming request already in flight is never interrupted by a save. Each request resolves the session's provider group first, then the flat pair, then the session's own model, and the official implementation records the exact pair used in the session's own `session/title-llm-request` event — the durable record and the real request can never disagree. The plugin replaces the official `session-title-llm` row (the seam allows one registered naming provider per context) and mirrors the cadence that row declared; because a `disabled` row is not an instantiated loader entry, a profile where the displaced row cannot be inspected mirrors the shipped first-prompt cadence rather than dropping model-backed naming.
- **Provider groups are derived, not written (cross-session overwrite fixed).** Previously a provider switch *wrote* the group's routes into the shared deployment-wide fields, so two sessions on different providers could overwrite or redirect each other's auxiliary routes — a real cross-session hazard. Now a group saved for provider X merely applies to the sessions whose own provider is X: the Host resolves **group pair → flat deployment-wide pair → official default** per session and per request, and switching a session's provider writes NOTHING. The group editor therefore covers exactly the session-naming and subagent routes; auto review and compaction stay deployment-wide cards (the official auto-review gate exposes no session identity at its interception point, and the official compaction transaction durably records the provider/model that wrote its summary — both recorded in `docs/seam-gap.md`). The stored configuration format is unchanged and no migration runs: an older entry may still carry its compaction/auto-review fields, and they are ignored.
- **Subagent routing follows the delegating session.** A spawn that names no provider, model, or effort is routed with the delegating session's derived route (its provider group's subagent pair and effort, else the fixed card), so sessions on different providers route their own spawns. A caller that names a route is never overridden, and a provider whose capability is not `agentOptions` (for example a one-shot process adapter) is never reinterpreted as an Agent-capable route; with nothing pinning, the request stays untouched — official inherit (parent live request, then creation snapshot).
- **Compaction stays deployment-wide by design, with a supported per-route alternative.** The official compaction transaction durably records the provider/model that wrote the summary, so rewriting the summarization call per session would make that record false. A deployment that needs route-scoped summarization uses the official exact-target `modelPolicies` array on the profile's `compaction-basic` row config — each entry matches one exact routed conversation target and overrides its policy including the summarization pair, and this plugin forwards that row config verbatim (YAML example in the READMEs).
- **Atomic settings writes (freeze / half-pair / ⚠ fixed).** Every row save is now ONE atomic, revision-fenced mutation through the official ConfigForm `mutate`: a refused write can no longer leave a half-written provider/model pair. A draft the user edited survives external snapshot updates; a conflict is reported with a reload path instead of silently losing either side; and a write that never settles is reported after 30 seconds instead of freezing the page on "保存中…". The ⚠ marker now means only "this value is not in the current provider catalog".
- **The switch-time compaction guard is never dropped.** The send-time guard is installed *before* the previous one retires, and a refused registration is reported while the live guard stays in place, so a failed refresh can no longer leave a session without switch-time protection for its remaining steps.
- **Documentation.** The settings-page inventory is documented as shipped — Subagent, Web search, Image generation, Auto review, Compaction, and Session naming route cards plus the Provider groups card — in `README.md`, `README.zh.md`, and `PRODUCT.md`, with the two deployment-wide justifications and the `modelPolicies` alternative recorded in `docs/seam-gap.md`.

- **Verification.** `pnpm run check` green (`tsc` + `tsdown`, 53 test files / 425 tests, pack gate). Reverse verification: inverting the group-vs-deployment precedence turns the resolver spec red, removing the draft's pristine guard turns the external-snapshot spec red, and restoring the retire-then-install guard order turns the guard-lifecycle spec red — each green again after restore. Lab 3082 smoke: the naming card's save arrives as ONE `settings/mutate` carrying both `titleProvider` and `titleModel`, the group editor lists exactly the naming and subagent rows, and session naming was checked in both modes — card off produced a model-generated title within seconds, the card pinned to the keyless `deepseek-official` route produced no title across three sessions, and the same card pinned to a working route produced a model-generated title within seconds, which is the differential that shows the pinned route is the one the naming request uses. Residual: the `session/title-llm-request` field itself was not read (the session store's concatenated zstd frames could not be walked offline, and the trace view did not render the event), so the route match rests on that differential; compaction and auto review remain deployment-wide by design (`docs/seam-gap.md`).

## v0.4.23

Three coordinated changes: the Main-default card is removed entirely; provider groups now apply on every switch surface of the seat session; and the subagent summary distinguishes a pinned effort from a provider default.

- **Removed: the Main model card and its protection.** The settings page no longer configures the deployment default — the provider/model/effort card, `saveMain`, the `agent-default-model` client contract (`MAIN_DEFAULT_CONFIG_ID`, `MainSettingsView`, `MainSettingsConflictError`), the Host-side `mainDefaultPort`/`currentMainSelection`/`saveMainSelection` surface (and the runtime's `agentDefaultModel` inject), and the whole pre-switch capture / revision-fenced restore module (`main-default-restore.ts`, removed with its spec) are gone. The picker switch itself is now never gated on settings state (the previous writable-Main admission guard, including the non-loopback `settings.*` notices and the Plan Review card's settings-blocking path, is deleted). **Behavior and migration:** the plugin neither reads nor writes the deployment default; like a native TUI switch, a picker switch lets the Host's own default write take effect, so a new session starts on whatever was last used. To pin a fixed default, use DSH's own **Settings → Models** page. Remaining capability switches (auto review, compaction, subagent) seed their On state from the catalog head instead of Main, and the group editor's row-enable seeds from that capability's live route with the same catalog-head fallback. `PlanCommitOutcome` is now `{ committed }` only (plugin-internal, ships together).
- **Provider groups watch the session, not just the plugin.** A new watcher (`provider-group-watch.ts`, one per seat session, shared by both slot faces) observes the official model-selection directory projection — whose only `model/selection` emitter is the `session.selectModel` RPC — so the target provider's saved group now applies whenever **this session's model provider** changes, whether the switch came from this plugin's picker, the TUI, or another client. Semantics are unchanged: a provider without a group, a model-only change within one provider, and the subscription baseline write nothing; applies are serialized with coalescing to the latest target; a failed apply logs `dsh-model-switch: provider group apply failed` and never disturbs the switch. Residual boundary: the watcher exists only for sessions open in this Web UI. Settings copy reworded from "主模型切换" to "会话模型切换" (zh/en).
- **Subagent summary effort wording.** The Default Subagent route card now shows 「已固定 · High」 (locale `effortPinned` / `Pinned`) when an effort is stored and 「Provider 默认 · High」 when the route follows the provider default, with the effort rendered through the catalog's localized name (same lookup the picker uses) instead of the raw id. Previously every fixed route read "Provider 默认 · …" regardless.
- Verification: `pnpm run check` green (`tsc` + `tsdown`, 52 test files / 370 tests, pack gate); reverse verification — restoring the picker's inline group apply turns the watcher integration red, breaking the watcher baseline/coalescing turns exactly its unit spec red; lab 3082 smoke: the settings page shows no Main card, a picker provider switch still applies the stored group, a second browser tab switching the same session drives the first tab's cards to follow, the subagent summary reads 「已固定 · High」 when pinned and 「Provider 默认 · …」 when unset, group-less providers leave routes untouched, and switching is no longer blocked by settings state.

## v0.4.22

One addition: per-provider capability groups — save the compaction, subagent, and review routes together for a provider, and apply that group automatically when the main model's provider changes.

- **Provider groups.** New settings card (供应商配置组 / Provider groups) stores one route group per provider in the existing shared `model-switch` namespace (`providerGroups`, an entry array normalized to a provider map) covering exactly the three session-level capability routes — compaction, subagent, and auto review; search and image stay out of scope. Applying a group is a **full replacement** through one ordered write sequence: the pinned pairs are set, pairs the group does not pin are unset as a pair (never a half pair), and `subagentMode` is written last (`fixed` when the subagent pair is pinned — with its effort only when the effort is non-blank, blank meaning the provider default — else `follow-main`), so every unpinned capability reverts to its own default. Two plugin-owned switch surfaces trigger the apply: the composer picker's `directoryFace.select()` and the Main card's `saveMain()`, both gated on an actual provider change; a same-provider switch, a provider without a stored group, or any other switch surface (TUI) writes nothing. The apply rides the public ConfigForm `set`/`unset` onto the existing flat settings fields, so the consumers (`compaction.ts`, `subagent-runtime.ts`, `auto-review.ts`) are untouched, and the effect is profile-level like the fields it writes. Failures never fail the switch or the Main save: the picker logs a warning and still commits, while the Main card surfaces "Main model saved, but applying the provider group failed …". In the editor, a provider's draft seeds from the active routes the first time it is configured, each capability switch seeds from Main when turned on and stores the capability default when off, applying a group overwrites the three standalone cards (including manual edits, stated in the card copy), and **Delete group** removes the provider's entry (clearing the stored field when the last group goes, no-op when nothing is stored).
- **Storage and typing.** `providerGroups` is a `z.array(entry).default([]).volatile()` field on the exported `Config` (annotated explicitly so declaration emit stays inside this package), coerced per entry with `''` defaults; `normalizeProviderGroups` never throws, accepts both the stored entry array and a hand-written provider→routes record, drops blank fields, unknown fields, and blank/duplicate entries, and treats a literal `__proto__` provider id as data. `readConfig` omits the field when no group exists, keeping the exact empty-config shape unchanged.
- Verification: `pnpm run check` green (`tsc` + `tsdown`, 52 test files / 386 tests, pack gate); reverse verification — removing the picker's apply wiring turns exactly the adopt test red, green again after restore; lab 3082 smoke: two stored groups (one pinning compaction onto the keyless `deepseek-official` route, one onto a working route) apply on a picker provider switch (all three cards show the group values, switching back restores the previous routes), no-group providers leave the routes untouched, and `/compact` under the keyless pin fails with that route's `MISSING_CREDENTIAL` while the working group summarizes normally.

## v0.4.21

Two product changes and one investigation: plan-exit auto-compaction is removed entirely; official compaction (`/compact` and official automatic compaction) gains one configurable summarization model; and the "endless automatic compaction" reports are investigated and attributed to the official engine.

- **Removed: plan-exit compaction (0.4.20).** The plan-exit auto-compaction feature ships no more: the `plan-compact` plugin RPC endpoint, the Host runner, the card call, and the `planCompactThreshold` setting are gone, and plan approvals commit immediately as they did before 0.4.20. Switch-time compaction (`compactOnSwitch`, the fork's original send-time protection) is untouched and still optional.
- **Compaction model.** New settings card (default **off = official default = the conversation target model**; on seeds from Main) pins the summarization route for **all** official compaction — `/compact` and official automatic compaction alike. `dsh-model-switch/compaction` mounts the **same official `BasicCompactionEngine`** with the official row's own config forwarded unchanged and only `summarizationProvider`/`summarizationModel` overlaid when both settings fields are set (either field alone is ignored). Reaching the engine takes two row replacements: the top-level `compaction-basic` row (surfaces that compose the agent process-wide, e.g. the TUI) and — because the Web surface runs session compaction inside each agent preset's isolated `compaction` group, which profile patches cannot address — a wholesale replacement of the shipped preset rows (the Web preset editor's own save mechanism) that swaps that group's engine for the routed one; the preset copies are re-synced per DSH release during the existing compatibility verification. The engine remounts dispose-first whenever the composed config changes (`model-switch/settings-update`, emitted on ordinary and volatile saves; the listener is global so preset-realm instances hear it), and the initial mount is awaited so `/compact` resolves the service the moment the row completes. Failure ladder: configured route → official defaults → unmounted, each step with explicit errors. Saving while a compaction is running may interrupt it; it retries next time.
- **Known issue (upstream): official automatic compaction churns under sustained context pressure.** While the working set stays above the engine's pressure threshold (`thresholdRatio`, default `0.8 × target context window`), every `agent/pre-step` attempts compaction; once the remaining compactable ranges are small, the official "summary is not smaller than the shadowed content" guard rejects the summary and the next step retries the same range — a visible loop of automatic compactions. A session-level A/B pinned the source to the official engine, not this plugin: 180 compaction events in one session (62 rejected summaries, 1–2 attempts per step for hours), churn active only while the active model's window kept the threshold crossed, identical before and after disabling this plugin. Mitigations: set `auto: false` (keeps `/compact`) or raise `thresholdRatio` on the compaction-basic row config — this plugin forwards row config unchanged; reduce mounted tool schema; or pin a compaction model that produces leaner summaries. Recorded for upstream in `docs/seam-gap.md`.
- Verification: `pnpm run check` green (`tsc` + `tsdown`, 51 test files / 349 tests, pack gate); reverse verification — breaking the route overlay or the official-row forwarding turns the compaction tests red, then green again after restore; lab 3082 smoke with the shipped patch only: a keyless `compactProvider` pin makes `/compact` fail with that route's `MISSING_CREDENTIAL`, saving a working pin applies on the very next `/compact` without a restart, and an empty pair summarizes via the conversation target; auto-review runtime check on 3082: a pinned reviewer route receives the review call (tool bodies stay blocked when it fails), pin off reviews follow the session model.

## v0.4.20

Three coordinated additions: the Plan Review card shows only the official summary and restores the right-sidebar full-plan preview; the official Auto reviewer's model becomes configurable; and switching models at plan exit compacts long context first.

- **Plan Review body = summary, full plan in the sidebar.** The card renders the official two-part summary (`extractMarkdownPlainText` first-line + first-paragraph) instead of the whole document, with a "View full plan" header action. The full plan auto-opens in the right sidebar by driving ui-plan's registered preview opener: a composer-takeover entry cannot render `conversation.plan-review.actions` (one declarer per child slot, plus per-entry `renderSlot` authorization), so the card drives ui-plan's own inject face — address, params, logged-plan branch, and mounted-session gate all stay ui-plan's. `planReviewOf` now passes `intent.callId` through, matching the official narrow. Recorded in `docs/seam-gap.md`.
- **Auto review model.** New settings card (default **off = reviews follow the session model**; on seeds from Main) pins the reviewer route in the shared `model-switch` namespace. `cordis.patch.yml` disables the official `auto-review` row and inserts `dsh-model-switch/auto-review`, which runs the **same official `apply`** under a scoped child context whose `llm.stream` `provider/model` are rewritten only when both settings fields are set (identity passthrough otherwise, route re-read per call). The row mounts only when the profile started with the optional `@deepseek-ai/dsh-experimental-auto-review` bundle and reports an already-active official row instead of double-registering. Optional peer `@deepseek-ai/dsh-experimental-auto-review >=0.1.7-rc.2` (lowest verified; the devDep pins the matching 0.1.7-rc.2 line).
- **Plan-exit compaction.** When an approval switches provider/model and the estimated next request exceeds the new threshold (tokens, default 200,000, `0` disables, edited in the Send protection group), the card calls a new `plan-compact` plugin-RPC endpoint **before** committing anything: the Host prices the session with `ctx.tokenMeter` (larger of the two envelope prices) and, over threshold, summarizes once through an isolated `compaction-basic` engine pinned to the switched-to model via the turn-safe `compactIfNeeded(..., 'context-overflow')` — `exit_plan_mode` awaits its question inside a live tool call, so the idle-only `compactNow` cannot run at plan exit. Then the model commits and the review answers; **Set as goal and run** compacts before arming the goal. Same-model or effort-only approvals never trigger the endpoint, an empty history proceeds after a notice, and a failed compaction keeps the review pending and retryable. Seams and the borrowed overflow trigger are recorded in `docs/seam-gap.md`.
- Verification: `pnpm run check` green (`tsc` + `tsdown`, 50 test files / 348 tests, pack gate); reverse verification — restoring the full-plan body, removing the switch gate, and dropping the route rewrite each turn the targeted tests red, then green again after restore.

## v0.4.19

Plan Review gains a **Set as goal and run** action: it arms the reviewed Plan as the session's goal and only then answers it, so `dsh-goal-round-driver` carries the Plan after plan mode exits.

- The goal is set before the answer, matching the card's existing commit-then-answer order; a refusal keeps the review pending and reports the Host's own wire code.
- An unfinished goal is replaced through `get` + `clear` + `create` rather than edited, so a new Plan starts with a fresh round cap, and the card says it replaced the previous goal.
- The goal face is resolved per render (`ctx.get('remote.goals', false)`) instead of listed in the static client `inject`, so a deployment that mounts no `@deepseek-ai/dsh-goal` keeps loading this plugin and the action disables itself with an explicit reason while the other three actions keep working. `@deepseek-ai/dsh-goal` is declared as an optional peer.
- The objective is the Plan's trimmed markdown. The plugin stores no goal state, owns no part of the goal domain, and schedules no rounds.
- Records the seam in `docs/seam-gap.md` (the released `remote.goals.create` exists while DSH's own goal surface deliberately omits creation) and the action in PRODUCT.md and both READMEs.

## v0.4.18

Declare official DSH `0.2.0-rc.2` compatible in `package.json#dsh.compatibility.dshReleases`.

Evidence, in the order this repository's compatibility policy requires:

- **Public API review:** the 0.2.x Host renamed the pending-question withdrawal verb (`PendingQuestion.cancel()` → `dismiss()`), fires `session.selectModel`'s deployment-default write without awaiting it, and reports a refused `ModelDirectory.select` as a returned `{ ok: false }` value instead of throwing. Each difference broke v0.4.16, and each is fixed in v0.4.17.
- **Tests and build:** `pnpm run check` green — `tsc` + `tsdown`, the full vitest suite, and the pack gate against a real tarball.
- **Lab plane:** profile composition `exit 0` with no skipped bundle, Host boot on port 3082 with the plugin's capability RPC answering, and the npm-installed build booting on port 3085 with its client bundle served.
- **Live desktop verification on 0.2.0-rc.2:** all three Plan Review actions exercised against a real session — Discuss withdraws the takeover and returns the composer; Reject delivers typed feedback verbatim as the answer's `custom` text; Confirm commits a different execution model, approves the plan, and restores the Main default to its pre-switch value.

## v0.4.17

First release published to the npm registry, so `dsh plugin --profile <name> add dsh-model-switch` installs prebuilt code without a git build authorization. Publishing builds `lib/` through `prepublishOnly`, and `pnpm run check` now runs its pack gate on Windows as well.

- Plan Review **Discuss in chat** now withdraws the takeover through the verb the running Host publishes (`PendingQuestion.dismiss()` on 0.2.x, `cancel()` on 0.1.x) instead of calling `cancel()` unconditionally, which threw on a Host that renamed it; a Host exposing neither is named explicitly.
- Plan Review **Reject** sends text from the card's feedback field as the answer's `custom` text, so a rejection reaches the model with what to change instead of a bare option label.
- Compensate the deployment default through the namespace revision actually observed: wait for the Host's unawaited `session.selectModel` default write, fence on the observed revision, retry once against a concurrent edit, and never fail the answer. The previous `captured + 1` fence assumed an awaiting Host and could either refuse the restore (leaving the Plan unanswerable) or silently leave the Main default switched.
- Treat a refused official `ModelDirectory.select` result as an uncommitted model change instead of reporting success.
- Keep Confirm and Reject closed after a settled review while Discuss and a reload affordance stay reachable, and surface the wire code of a failed action.
- Fix a line-ending fragile mobile width-budget assertion.
- Make the pack gate portable: resolve npm's own CLI when a shell-less spawn cannot launch the Windows `.cmd` shim, compare archive members across line endings, and link the extracted package with a junction on Windows.

## v0.4.16

- Bundle shared Provider UI helpers from the published v0.2.14 release.
- Apply the official menu backdrop material and preserve picker focus through model selection, pane changes, and search dismissal.
- Keep search autofocus and return focus to the trigger when Escape closes the summary.
- Verify official DSH 0.1.7-rc.2 with open-ended Host dependency ranges.

## v0.4.15

Accept DSH releases from 0.1.7-alpha.2 onward through open-ended peer and development ranges. Rebuild and verify against official 0.1.7-rc.1 without changing model routing behavior.

## v0.4.14

Target official DSH `0.1.7-alpha.2`, pin Provider UI `0.2.12`, and move Main, Subagent, search, image, and compaction controls to published ConfigForms. On non-loopback browsers the official forms are memory-only: Settings shows an explicit unavailable state and the picker refuses selections that would otherwise persist a deployment-wide default without a safe restoration path.

## v0.4.13

Replacement Subagent runtime exposes public `resolveMaxDepth` so Host 0.1.6-alpha.2 Standard remount keeps Model Switch routing. Compile target stays `0.1.5-rc.1`.

## v0.4.12

Optional Default Subagent route (Official inherit when off) and Switch compaction as a Send protection B-row.

## v0.4.11

Rank live catalogRoutes. Compact-on-switch uses previous-provider usage when present.

# Changelog

## [0.4.10] - 2026-09-13

- Include completion notices in the send-time budget; verify concurrent sessions, retained-input retry, live progress, and durable notice replay through the real agent loop.
- On send, when the assembled target model or context-tier id differs from the last request, check the pending request against the target window and compact once with the previous model if needed. Picker-only changes do no work. Default on; Settings → Model Switch can turn it off without disabling DSH automatic compaction.
- DSH Host packages are no longer version-locked. `@deepseek-ai/dsh-*` peers are `*` and optional; unknown Hosts warn once and still mount. Cordis stays `>=4.0.2 <5.0.0`. Compile-target `devDependencies` remain `0.1.5-rc.1`.
- Keep Fast / Context / Thinking / Effort switches on the current Agent after a turn; disable unpublished sibling rows instead of ignoring clicks.
- Composer picker Cursor mark comes from `dsh-llm-providers-ui` 0.2.6.

## [0.4.9] - 2026-09-09

- Reserve the selected execution runtime as soon as a prompt is submitted, before the first token or native binding.
- Native Antigravity keeps its models and effort; DSH keeps LLM-provider choices and disables Agent providers until cancel or a durable native binding.

## [0.4.8] - 2026-09-07

- Development dependency now points at the final `dsh-llm-providers-ui` 0.1.10 release URL with pinned integrity; Alpha.4 fixtures updated coherently (roots + provider identity + fresh self-root tarball).

## [0.4.7] - 2026-09-06

- Unify provider-owned independent Web search metadata and execution for DeepSeek, Codex and Grok through the existing adapter registry and authenticated capability RPC.
- Reuse official DeepSeek search settings/credentials and preserve the deployment’s complete Web config, including fetchProvider. Global search routing remains an explicit opt-in with no silent fallback.
- Recover capability polling after transient failures and Host revision resets; skip unchanged heartbeats without hiding unload warnings or enabling stale saves.
- Preserve Antigravity session routing and released v0.4.6 runtime compatibility; correct picker test fixtures without weakening approval safety assertions.
- Coordinate with Codex 0.3.14, Grok 0.3.11 and Provider Directory 0.1.9; install and validate immutable packages in lab before production promotion.

## [0.4.6] - 2026-09-03

### Changed

- DSH compatibility declarations cover the verified Alpha.4 and rc.1 runtimes.
- Unknown runtimes warn once and use the normal best-effort mount path; only reproduced failures may be blocklisted.


## 0.4.2

- Settings → LLM Providers: drag cards to reorder; chat picker follows `llm-providers.order` via dsh-llm-providers-ui.


## 0.4.3

- Keep a Host-accepted composer selection visible while its durable Session projection catches up, then return authority to newer projected selections.

## 0.4.1 - 2026-08-29

- Support DSH 0.1.2-alpha.1 through the public Cordis, Settings, Remote, Session, and Model Directory services after the monolithic client runtime removal.
- Carry fixed Subagent reasoning effort on alpha.1.
- Let the composer model trigger use the full available seat width on mobile instead of clipping long model labels.
- Keep Composer and Plan model switches session-local with a revision-fenced Main-default restore where the Host couples session selection to deployment defaults.
- Publish bilingual product documentation and screenshots, including the provider-catalog rules for custom Picker families.

## 0.3.11 - 2026-08-27

- Lock the real composer UI path for independent Context 1M and Fast On selection: when the provider catalog publishes a combined `*-1m-fast` row, the picker preserves both dimensions and submits that exact model id.
- Document through regression evidence that providers must publish the combined row; separate `*-1m` and `*-fast` rows cannot represent both dimensions simultaneously.

## 0.3.10 - 2026-08-27

- Keep mobile picker triggers, headings, model names, catalog descriptions, and values readable by rendering and wrapping instead of truncating.
- Resolve optional mobile interaction operations only through Cordis's typed public non-strict service lookup.
- Consolidate each picker snapshot and its operations into one render view backed by the official directory status/routability contract, retaining selected routes absent from the advisory catalog.
- Isolate popup activation, positioning, and dismissal in a deep internal module.
- Keep composer and Plan Review picker crashes mounted as localized, retryable diagnostics.
- Preserve Plan Review's one-row mobile footer while shrinking controls and wrapping action labels inside their buttons at narrow widths.

## 0.3.9 - 2026-08-27

- Preserve the 320px preferred picker width whenever the mobile viewport allows it, shifting away from the trigger instead of squeezing to 240px.
- Hide horizontal list overflow while retaining vertical scrolling, removing the mobile horizontal scrollbar.

## 0.3.8 - 2026-08-27

- Keep a mobile pointer's open/close intent idempotent through the 750ms tap-fallback window so a detail-zero programmatic click cannot reopen a picker that the user just closed.

## 0.3.7 - 2026-08-27

- Make click the sole owner of picker toggle state so one mobile touch cannot open on pointerdown and immediately close on its synthetic click.

## 0.3.6 - 2026-08-27

- Restore non-strict lookup for the optional mobile interaction service; Cordis may reject direct undeclared-property access, which previously crashed the custom seat on render.

## 0.3.5 - 2026-08-27

- Declare the merged picker's Sessions and model-directory services in the client plugin's top-level injection contract so production completes the custom seat registration.

## 0.3.4 - 2026-08-27

- Contain composer-seat render/effect errors inside the merged picker so a crash cannot silently abdicate to the official picker; show a retryable diagnostic instead.
- Treat the Sessions face as optional while the public model-directory service gate is active.

## 0.3.3 - 2026-08-27

- Restore merged picker ownership of the composer model seat by matching the official service gate and using an unambiguous winning priority.
- Treat optional mobile interaction-surface failures as a graceful degradation instead of crashing and abdicating the custom seat to the official picker.

## 0.3.2 - 2026-08-27

- Match Model Switch route cards to the shared LLM Providers chrome: radius, fill, border, spacing, icon treatment, title weight, summary size, chevron, and expanded body.

## 0.3.1 - 2026-08-27

- Keep the Model Switch settings nav glyph after the official Settings shell redraws its SVG.
- Restore a visible platform-gray fill for collapsed route cards; every route remains collapsed on mount.

## 0.3.0 - 2026-08-27

- Absorb the composer model picker and Plan Review execution picker into this package.
- Plan Review uses the official warn-strip card, a short capsule trigger, and a two-level Model/Effort/Context/Fast/Thinking menu.
- One `dsh plugin add dsh-model-switch` now covers routing Settings and composer/Plan selection. Remove a standalone `dsh-composer-picker` install to avoid a second model seat.
- Picker trigger shows the family name plus distinct effort / Fast / context bits; duplicate context windows collapse to one menu row.
- Known limitations: Settings nav icon still patches official nav DOM (no public icon field, same pattern as usage-monitor).

## 0.2.0 - 2026-08-26

- Keep official `web_search` ownership and add a thin `model-switch` Web Search provider with Codex model routing.
- Add stable `generate_image` routing through optional Codex and Grok adapters, with provider-specific schemas regenerated after Image route changes.
- Add Search and Image settings cards while keeping Vision/read_image excluded.
- Preserve existing provider-specific image tools and `web_fetch` as rollback paths.


## 0.1.1 - 2026-08-26

- Ship compiled Host/Client `lib/` in the git tag so `github:…#v0.1.1` installs can boot.

## 0.1.0 - 2026-08-26

- Add Main default and follow-main/fixed Subagent model routing for DSH 0.1.1-rc.2.
- Resolve follow-main from the active parent request header before stale session options.
- Preserve inherited provider/model when rc.2 cannot carry reasoning effort.
- Leave Search, Vision, image reading, ordinary chat attachments, and image generation on their existing official/provider paths.
- Add localized Model Switch settings and clean plugin lifecycle integration.
- Keep ordinary chat attachments on the official DSH path.
