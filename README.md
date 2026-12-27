# Model Switch

中文 | [English](README.en.md)

在 DeepSeek Harness 中为当前会话、Subagent、Plan 执行、自动会话命名、记忆蒸馏与识图（dsh-vision-router）配置明确路由。Model Switch 只使用 DSH 公开服务和 Provider 自有 Adapter；不修改 DSH Core，也不管理 Provider 凭据。

<p align="center"><img src="docs/screenshots/plan-review.png" alt="带执行模型选择与目标设置的 Plan Review 卡" width="380"></p>

自 0.4.84 起，模型席位交回官方 ModelSelect：输入框旁的模型菜单由官方渲染（官方选项行、智能体团队开关确定性可见），本插件对菜单零接管。Composer Picker 仅存在于 Plan Review 卡内（执行模型选择），键盘焦点行为作用于卡内 Picker。

## 路由

| 路由 | 行为 |
| --- | --- |
| 会话模型 | 当前对话的 provider/model/effort，由官方 ModelSelect 菜单或 Plan Review 卡的执行模型修改。部署默认模型（新建会话）归 DSH 自己管理；插件从不写它。 |
| Subagent | 子代理 spawn 未指定 provider/model/effort 时：使用委派会话自身推导出的路由——其供应商组的子代理对，其次是固定卡片的对；两者都没有则为官方继承（先父请求实时路由，再创建时快照）。显式指定路由的 spawn 永远不会被覆盖；Workflow 显式覆盖始终优先。 |
| Plan Review | 卡内 Composer Picker 在发送 Plan 审核确认前，先提交执行模型；卡另提供设置为目标、拒绝与去聊天里说。 |

无效、不可用或不受支持的路由会明确失败。Model Switch 不会静默换到另一个 provider 或模型。

External Agent 行为适用于 Plan Review 卡内的 Composer Picker：空闲的空白会话可以选择 External Agent；提交中、等待首个 turn 以及运行期间，从请求开始就锁定所选执行运行时。Antigravity 保留其模型和 effort 选择；DSH 保留 LLM provider 选择，但禁用 Agent provider。会话一旦有过用户消息，卡内 Picker 仍显示 Agent 角色行但将其禁用，除非该会话已经绑定原生运行时。DSH 全局锁仍拥有最高优先级。输入框旁官方菜单的 Agent 行为由官方 ModelSelect 自行管理。

## 配置 Subagent 与能力路由

打开 **设置 → Model Switch**。设置页的能力路由卡片覆盖 Subagent、自动审查、压缩、压缩阈值、上下文窗口联动、会话命名、记忆蒸馏、时间线报告与识图，外加「审查豁免」（纯读工具免审查名单）与「供应商配置组」卡片。

侧栏的「模型切换」入口渲染的是**同一个页面**（同一个组件、同一份注入面），只是外面多一个滚动容器：任何设置都不必为了侧栏而复制一份，也不会出现「设置页有、侧栏没有」。侧栏是根级面板，和设置页一样只改部署级状态；会话级的进组与切组仍在输入框左侧的切换器里。子代理可以使用委派会话推导出的路由，也可以使用固定的 provider、model 和 effort。「审查超时」卡片已于 0.4.67 移除并冻结（见下文兼容性一节）。

自 0.4.23 起本插件不再配置、也不再保护部署默认模型（原「主模型」卡片）。默认模型归 DSH 自己：Host 会把最后一次会话切换写成默认值（包括经本插件选择器或 TUI 的切换），与原生切换行为一致——新会话从"上次用过的模型"开始。需要固定默认值时，请使用 DSH 自带的 **设置 → 模型** 页面。官方 DSH 在非本机浏览器将 ConfigForms 设为仅内存模式，设置页会明确显示不可用；请在 Host 的 127.0.0.1 页面打开设置。移除主卡片的附带收益：模型切换从此不再依赖设置可写状态（此前选择器要等 Main 表单可写才允许切换）。

切换固定 Subagent 的 provider/model 时，会用目标模型的默认 effort 替换旧模型的 effort；目标模型不支持推理时不传 effort。

![Model Switch 设置页：对话路由、能力路由、审查豁免与供应商配置组](docs/screenshots/settings-subagent.png)

官方继承先读取当前父请求，再读取 Host 自身的会话默认模型。推导或固定的路由会在官方 Subagent descriptor 创建前注入，且仅当 spawn 未指定 provider、model 或 effort——显式指定路由的 spawn 永远不会被覆盖，能力不是 `agentOptions` 的 provider（例如一次性进程适配器）也不会被重新解释为可路由的 Agent。DSH 0.1.2-alpha.4 会在该 descriptor 中携带 provider、model 和固定 reasoning effort。

### 保存设置

每一行的保存都是**一次**原子的、带版本围栏的官方 ConfigForm `mutate`：写入被拒绝时要么整行生效、要么什么都不写，不会再留下只写了一半的 provider/model 对。你编辑中的草稿不会被外部快照更新（另一标签页的保存、能力轮询）覆盖；版本冲突会明确报告并提供重新加载路径，而不是悄悄丢掉任何一方；30 秒内始终没有落定的写入会明确报错，而不是让页面卡在「保存中…」。值旁边的 ⚠ 标记现在只有一个含义：该值不在当前 Provider 目录中。

## 自定义模型如何出现在 Picker

Picker 指 Plan Review 卡内的执行模型 Composer Picker（0.4.84 起插件不再接管输入框旁的模型菜单）。Model Switch 不会把自身设置中任意填写的字符串变成模型。Provider 插件必须先把模型发布到 DSH 官方 Model Catalog：

```text
Provider 配置
→ Provider 将模型行发布到 DSH Catalog
→ 当前会话 Model Directory 提供 provider/model 元数据
→ Model Switch 对 Catalog 行分组
→ Picker 提交原始 provider id 和 model id
```

Catalog 提供 provider 名称、model id/name、reasoning efforts 和 default effort。已经保存但不再出现在 Catalog 中的路由，会在 Settings 中显示为 unavailable；Picker 不会假装它仍可路由。

### 变体 id 规则

Model Switch 按 provider，以及剥离以下后缀后的 model id 对 Catalog 行分组：

| Catalog model id | Picker 变体 |
| --- | --- |
| `acme-v1` | 标准模型 |
| `acme-v1-fast` | Fast |
| `acme-v1-128k` | Context 128K |
| `acme-v1-1m` | Context 1M |
| `acme-v1-1m-fast` | Context 1M + Fast |

规则：

- `-fast` 生成 Fast 轴。
- `-<n>k` 和 `-<n>m` 生成 Context 档位；可以与 `-fast` 按任意顺序组合。
- `reasoning.efforts` 生成 Effort 选项；`reasoning.defaultEffort` 是初始值。
- 切换 Fast、Context 或 Thinking 变体时，只有目标 Catalog 行支持当前 effort 才会保留；否则改用目标行的默认 effort，目标没有默认值时不传 effort。
- Catalog 中存在 reasoning 元数据时，该模型行具备 Thinking 能力。
- 无法识别的 id 不会被丢弃，而是作为独立 model family 显示。

组合选择必须由 Provider 发布组合行。只有 `acme-v1-fast` 和 `acme-v1-1m` 不能表示 Fast + 1M；还必须发布 `acme-v1-1m-fast`。Picker 永远不会合成 Provider 没有发布的 model id。

## Plan Review

Plan Review 拥有独立于会话当前路由的执行模型草稿。**确认执行**会先把该模型提交到当前会话，再回答待处理的 Plan 审核。提交被拒绝时，审核保持待处理并允许重试。**拒绝**和**去聊天里说**不会执行 Plan。

**拒绝**会发送提问方给出的选项，并把卡片反馈框里的文字作为答复自身的 `custom` 文本一并提交 —— plan 模式会把它作为"继续规划"的理由回报给模型，所以打回时可以带上要改什么。**去聊天里说**会撤下这张卡、把输入框还给你，用你自己的话说明；它在 Host 提供 `dismiss()` 时用它，在旧代际用 `cancel()`，两者都没有时明确指出这一点。审核一旦落定，**确认执行**与**拒绝**关闭，而**去聊天里说**与"重新加载"始终可达，卡片不会变成死路。失败会保留线上错误码（如 `session/writer-held: …`），而不是只给一句本地化文案。

**设置为目标并执行** 会先把这份 Plan 设为当前会话的 goal、再答复，于是 `dsh-goal-round-driver` 能在退出计划模式后继续推进。它调用已发布的 `remote.goals.create`；若已存在一个未完成的 goal，会先 `clear` 再 `create`，让新 Plan 拿到完整轮次预算，并在替换后提示。目标设置被拒时审核保持待处理、错误带真实错误码（如 `GOAL_AGENT_NOT_LIVE: …`）；部署未挂 goal 服务时该按钮禁用并给出原因，其余三个动作照常可用。

objective 只带三样东西：一句「持续推进本次会话里已批准的计划直到完成」、计划标题，以及一个可执行的读取指令。**计划正文落在项目里**：卡片点击时把已批准的正文交给 Host 写入 `<会话工作区>/.dsh/plan/plan_<YYYYMMDD-HHmmss>_<会话号前8位>.md`，objective 里是 `read(file_path=".dsh/plan/…")`（相对路径按会话工作目录解析，所以不出现本机绝对路径）。文件头是一段 HTML 注释，记录 `session` / `seq` / `call` / `created` / `sha256`（只对正文取摘要），便于核对文件是否被改过。

写盘**不经过会话日志**：早期版本要先在日志尾部找到 `exit_plan_mode` 的 seq 才写文件，长会话里一旦落在窗口外就写不出，只能把正文内嵌进目标。现在走独立的 `plan-write` 端点，定位只用于给 objective 补一行「若文件缺失，改读 `session_event_read(seq=…)`」的备选。写盘失败（只读工作区、权限、会话没有工作目录）不会阻断「设置为目标」，此时正文内嵌（上限 4000 字符，超出注明全文在 `exit_plan_mode` 的 `plan` 参数里），卡片也会给出具体原因。

`.dsh/` 下的忽略由本插件维护：首次写入时创建 `.dsh/.gitignore`，内容只有一行 `plan/`——**只忽略计划目录**，你在 `.dsh/` 下放的其他文件照常纳入 git。旧版本写的是 `*`（会把整个 `.dsh/` 连同它自己一起忽略），升级时只在文件内容**逐字节等于** `*` 那一行时才收窄，任何你自己改过的内容一律不动。注意：文件被删掉后，下一次写计划会重新创建；想长期提交计划文档请改内容（删掉 `plan/` 行），而不是删文件。同一项目只保留最近 10 份计划文件。

卡片正文只显示计划的首行标题与首段摘要，**完整计划**会由官方 ui-plan 自动开到右侧侧边栏（头部的"查看完整计划"可随时再开）。接管的 composer 条目无权渲染官方的 `conversation.plan-review.actions` 槽位（每个子槽只允许一个声明者），因此卡片直接驱动 ui-plan 已注册的 opener——计划文档的地址与参数始终由 ui-plan 自己构造（见 `docs/seam-gap.md`）。

![带执行模型 Picker 的 Plan Review](docs/screenshots/plan-review.png)

## 自动审查模型（Auto review）

官方 `@deepseek-ai/dsh-experimental-auto-review`（Auto 权限预设的逐调用审查）把审查请求固定在会话自身的路由上。本插件通过 `cordis.patch.yml` 的行替换接管这一行：官方行被禁用，改挂 `dsh-model-switch/auto-review`，它在作用域子上下文里运行**同一份官方 `apply`**，把 `llm.stream` 的 `provider/model` 改写为该会话解析出的审查模型（供应商配置组 → 全局审查卡片 → 会话自身模型）。在 `official.apply(scope)` 之后，本行立即在同一作用域注册 `{ prepend: true }` 的 `tools/pre-execute` 监听器（在 Cordis 瀑布流中排在官方监听器之前），用 `AsyncLocalStorage` 将 `exec.agent.session` 绑定到审查调用链上，因此不同供应商的多个会话并行时互不干扰，会话中途切换供应商也会在下一次审查立即生效。设置页「自动审查模型」默认关闭 = 审查跟随当前会话模型；打开时以目录首位模型作为可再改的固定起点，保存后对下一次审查立即生效。审查未配置官方能力包（`@deepseek-ai/dsh-experimental-auto-review` 未随 profile 启动）时本行不挂载，Auto 预设保持官方的关闭状态。

0.4.31 起本行还在运行时接管这条缝，而不仅靠补丁文件：插件管理器会把组件开关写进"在所有 bundle 层之后生效"的层，手动把官方「自动审查」组件重新打开曾会让无防护的官方 gate 回来——而 `permissionPresets.registerAuto` 是单注册的，同一条缝上的两行最终杀掉每个工具调用。现在本行按接管会话命名槽位的同一手法接管：官方行将要 apply 时**先同步交出** Auto 注册（让官方行干净应用而不是撞车），再通过公开的 `Entry.update` 停用官方行，并以有界重试收回注册——整个位移过程保留会话的 Auto 选择。因此在插件管理器里把官方组件再打开只是一次会记日志、自愈的空操作；设置页「自动审查」卡片里也写明了这一点。

## 压缩模型（Compaction model）

官方压缩——`/compact` 与 DSH 的自动压缩——默认使用会话当前的目标模型做摘要。「压缩模型」卡片（默认关闭）改为固定摘要路由：打开时以目录首位模型作为可再改的固定起点，保存后对下一次压缩立即生效。两个字段都留空即回到官方默认。保存时若恰有压缩进行中，可能被打断并在下次重试。

每次摘要调用（`options.purpose === 'compaction'`）同样通过 `compactionScope` 按会话实时解析路由：该会话供应商组的压缩对 → 全局压缩卡片对 → 官方行的 `modelPolicies` / 会话目标模型默认。当解析出按会话路由时，子上下文的 `llm` 包装器在调用 `ctx.llm.stream(options)` 前原地更新 `options.provider` 与 `options.model`，从而让官方 `summarizeWithLlm` 返回并持久记录到 `compaction/summary` 的模型对与实际写摘要的模型完全一致。同时，profile 的 `compaction-basic` 行配置里的精确目标 `modelPolicies` 数组仍原样转发：

```yaml
- id: compaction-basic
  name: '@deepseek-ai/dsh-compaction-basic'
  config:
    modelPolicies:
      - provider: deepseek
        model: deepseek-chat
        summarizationProvider: deepseek
        summarizationModel: deepseek-reasoner
```

路由如何到达压缩引擎取决于部署在哪一层组合 agent。Web 面把压缩放进每个 Agent 预设的隔离 `compaction` 组里，而 profile patch 无法寻址 preset `plugins` 列表内部的行——因此 Host 在启动时桥接那一行（`src/preset-sync.ts`）：禁用该组的官方 `compaction-basic`，并在其后插入 `model-switch-compaction`，由它在 `compactionScope` 下挂载**同一份官方 `BasicCompactionEngine`**。其余预设行一律保持安装版 DSH（或部署在 Web 编辑器里保存的版本）的原样；插件不再随包携带预设副本，所以 DSH 改预设无需再同步副本，部署自己的预设修改也不会被覆盖。进程级组合 agent 的面（如 TUI）则走顶层行替换。

### 压缩阈值（Compaction threshold）

官方引擎在 `min(窗口 × 80%, 窗口 − 输出预留 − 压缩预留)` 处触发，其中**压缩预留是固定 65,536**（`compaction-basic` 的 `headroomTokens` 默认值）。这条固定项在窗口低于约 33 万时才是真正的触发线：一个 200k 的组因此到约 51% 就压缩，而不是 80%。

设置页的「压缩阈值」卡片把这组值写进本插件**自己构造**的那个引擎：压缩预留（65,536 官方默认 / 32,768 / 16,384 / 8,192）与摘要输出上限（留空 = 跟随预留）。两个都留空即官方行为，逐字节不变。要点：官方规则是 `maxTokens ?? headroomTokens`，只降低预留会连带把摘要调用也压小——只要任一值被覆盖，摘要上限就被显式钉住（优先你填的值，其次官方行自己带的值，最后官方默认）。

同一份组合同时喂给两条读路径：构造引擎的那一次，以及给组路由定价的那一次（切换器里的窗口徽标与「需先压缩才能切换」判定）。两处不同源就会出现「界面说 80%、引擎按 51% 跑」——那正是第三方压缩插件的通病。

实算（W = 窗口，O = 该组输出预留）：200,000 窗口、O = 32,768、预留 8,192 → 阈值 159,040（79.5%）；把该组输出上限再压到 16,384 → 160,000（80.0%）。

**自动预留（v0.19.0）**：「压缩阈值」卡新增「自动预留」开关。开启后每次压缩按当前会话的**有效窗口 W_eff**（经上下文窗口联动取 min(主模型, 压缩模型)）与主模型的输出预留 O 自动算：

`H_auto = clamp(floor((1 − r) × W_eff) − O, 1024, 65536)`，`T_auto = floor(min(r × W_eff, W_eff − O − H_auto))`（r 为 thresholdRatio，默认 0.8）。

也就是在还能达到 80% 触发线的前提下取最大的压缩预留（大窗口保留官方 65,536，200k/O=32,768 时取 7,232 → 阈值 160,000）；当输出预留已吃掉 20% 空间时退到最小 1,024 并如实显示实际百分比。自动模式只动引擎策略的 `headroomTokens`，摘要输出上限仍按显式值 / 官方行携带值 / 65,536 钉住，不随小预留缩小；关闭或未设置时与旧版手动/官方行为一致。

输入框旁配置组切换器的当前行会给出 Host 以同一套算术算出的实况（有效窗口、触发线、预留来源）；设置卡里的摘要也会按真实钉住的摘要上限显示，不再把留空写成「跟随预留」的那个较小值。**注意**：第三方 `dsh-context` 0.95.3 自己从原始 `request/context` 事件取窗口并写死 65,536，所以它仍可能显示主模型原始窗口（例如 1,048,000 而不是被收窄的 960,000）与旧阈值——那不是本插件引擎的实际值；见 `docs/seam-gap.md`。

已知问题（上游侧，见 `docs/seam-gap.md`）：当工作集持续超过官方引擎的压力阈值时，自动压缩可能每步触发，并反复重试摘要过不了官方「摘要必须更小」守卫的小片段——表现为"不停自动压缩"，本插件不控制该行为（已在同一会话做过插件开/关 A/B 对照）。可用的缓解（都在转发行配置上）：`auto: false`（保留 `/compact`）、调高 `thresholdRatio`、减少挂载的工具 schema，或固定一个摘要更精炼的压缩模型。

## 时间线报告模型（Timeline report model）

官方时间线插件（`@deepseek-ai/dsh-timeline`）会按节拍为每个会话生成间隔报告：它复述会话的提问前缀，交给模型写一段进展小结。报告**另发一次模型调用**，默认走会话当前的路由——所以一个跑着大模型的长会话，每份报告也按大模型计费。

「时间线报告模型」卡片把报告单独钉到一个模型上。**两个字段都留空即官方行为：报告跟随会话当前模型。** 报告仍会消耗额度，只是换成更便宜的模型。

解析顺序是四级回退：该会话所在的**全局配置组**里钉的报告对 → 该供应商的**默认组**（设置页「按供应商默认组」卡里的报告行）→ 卡片的部署级对 → 会话当前模型。每一层只借自己的推理档位，不跨层串用；某一层只写了一半（有 provider 没 model）时按未配置处理，继续往下一层走。

**未进组的会话同样会被改派。** 这需要两层拦截：进了组的会话跑在组路由 `ms-<组名>` 上，改派发生在那个适配器的派发处（到那一步请求里已经带着 `purpose` 与 `sessionId`）；没进组的会话用的是供应商自己的适配器，本插件不拥有它，所以另给官方 timeline 条目的上下文挂一层自有 `llm` 影子，在它的 `prepareCall` 处解析完整链路后改派。影子是**自有属性**：Cordis 的 `_patchContext` 每次配置变更只重写原型，因此配置重载、行重启都不会把它冲掉，也不需要额外的重新挂载钩子；卸载时按原描述符还原。

改派走服务层的 `prepareCall`，**改派只换模型，不改请求。** 报告的控制参数——官方行的 `reportReasoningEffort`，以及 `min(模型输出上限, reportMaxTokens)`——由官方时间线自己算好，本插件把那份控制项原样带过去，从不重新决定。0.17.x 及之前不是这样：影子层与组路由适配器各自重算了一遍控制项，于是官方行的输出预算对被改派的报告根本不生效，还会给报告加上官方从没要求的推理档位。现在的边界是：钉住的模型若无法服务官方那套控制项（不支持的档位、拒绝的输出上限），报告**回落到自己的路由**，而不是被改写成一个「能跑」的请求。派发用的配置就是准备时解析出的那份，因此官方那句「派发请求必须与准备时一致」的校验照样成立。

报告请求在官方侧被记成 `plugin:timeline/request` 事件。0.15.0 起改派统一发生在 `prepareCall`，事件记录的就是**真正派发**的那个模型，不再有「记录近似」。

**本能力的验证层级（如实标注）**：四级回退的解析与 `prepareCall` 改派由单元测试覆盖（`tests/timeline-report-shadow-cordis.spec.ts` 跑在真实的 `@deepseek-ai/cordis` 上）。**端到端 wire 已在 0.3.0-rc.2 lab 平面取得**（0.15.2，virtual / 零真实额度）：进组会话的报告 2/2 落在钉住的独立模型上，未配置时 2/2 保持会话模型、零误伤。

**未进组会话（供应商默认组 / 全局卡）在 rc.2 宿主上仍不会被改派**，原因是接缝而非配置：Timeline 条目的 `llm` 由 Cordis 的代理机制解析，`loader/entry-init` 发生在 Entry 构造期、此时什么都解析不到；任何自有属性写到该槽位都会让 Timeline 自己的 `ctx.llm` 读成 `undefined`，导致带工具活动的报告全部以 `Cannot read properties of undefined (reading 'prepareCall')` 静默失败（0.15.0/0.15.1 即如此）。0.15.2 因此只在「该上下文此刻已能解析到活服务」时挂影子，否则完全不碰它——宿主行为回到官方，绝不打崩；进组会话由本插件自有的组路由适配器改派，不经过影子。宿主启动日志如实报告属于哪种：`model-switch: timeline report shadow armed on N entries` 或 `… shadow idle (no resolvable … llm context)`。通用拦截需要上游接缝，见 `docs/seam-gap.md`。
## 会话命名模型（Session naming model）

DSH 会自动为新会话起名；命名的触发节奏由 profile 的官方命名行决定（首条提示后一次，或每条提示一次）。「会话命名模型」卡片选择这些命名请求使用的模型。**关闭——两个字段都留空——即官方行为：命名跟随会话自身的模型。** 打开时以目录首位模型作为可再改的固定起点。

路由在**每次命名请求时现读**：保存后对下一次起名立即生效、无需重启，且进行中的命名请求不会被保存打断。每次请求按顺序解析路由：该会话供应商组里的命名对，其次卡片的部署级对，其次会话自身的模型。请求经由官方命名实现发出，它会把实际使用的 provider/model 记录到该会话自己的 `session/title-llm-request` 事件里，因此持久记录与真实请求永远一致。本插件替换官方的 `session-title-llm` 行而不分叉命名逻辑（该接缝每个上下文只允许注册一个命名 provider），并镜像该行声明的节奏；profile 没有官方命名行时保持 DSH 的确定性兜底标题。

0.4.29 起与实验包「随对话更新的标题」（`dsh-experimental-session-titles-bundle`，插入 all-prompts 命名行）兼容：启用该实验包时，本插件接管同一个命名 provider 槽位并镜像 all-prompts 节奏，标题随对话更新，同时命名模型路由与供应商组路由继续生效（`session/title` 记录中的 provider id 为 `session-title-all-prompts-llm`，与官方行一致）；禁用实验包即回到首条提示节奏与同样的路由覆写。实现只使用 loader 已发布的缝（`loader/patch-context` 瀑布、`Entry.update`、`sessionTitle.register` 及其 disposer），让官方行先成功注册、再被停用并由本行重占槽位，因此启用时不再出现 `already registered` 激活失败弹窗。

0.4.30 起 Auto 审查行还能在许可服务降级时保住工具调用：DSH 的 Auto gate 在每次工具调用前读取 `permissionPresets.current(session)`，一旦该服务失活，这次读取会在 gate 自己的审查错误包装之外抛出 `cannot get required service "sessionProjections" in inactive context`，导致每个工具调用都在执行前失败。本行在审查作用域内遮蔽该服务：探测失败即按「不在 Auto」处理，工具调用照常执行，并只记一行日志说明审查被跳过。0.4.31 起该遮蔽**常开**且按调用惰性解析服务（服务尚未激活时也受保护），并把失败的解析链（每级 fiber 的 `uid/state/name/inject`）记进唯一那行降级日志——因为上游成因是 loader 生命周期窗口：`internal/get` 会沿调用方 fiber 链整链查找，而有 24 个已发布行在 `inject` 里声明了 `sessionProjections`，其中任何一行处于重载中都可能打断无防护的探测（连同上游建议一并记录在 `docs/seam-gap.md`）。Auto 注册本身改为**托管**：位移时同步交出、事后收回而不卸载 gate（卸载会把在用 `auto` 的会话翻成 `danger-full-access`）；配置重载后重新挂载的 gate 会先卸载上一个注册，因此 `auto` 预设不会再从许可选择器里消失。


**故障排查：命名行「did not activate」。** 当 profile 的 bundles 里 session-titles bundle 排在 dsh-model-switch **之后**时，本插件补丁对 `optional-session-title-all-prompts` 的禁用无法命中后置层新插入的行（Include 语义限制），官方命名行会与本插件的接管行争夺唯一的命名槽位——日志出现「already registered / 1 entry did not activate」，并可能连带阻断 prime-memory 等插件的 settings-set 持久化写入。0.4.70 起启动日志会给出同样指引。两种修法：把 session-titles bundle 移到 dsh-model-switch 之前；或在 profile 的 cordis.patch.yml 显式加一行禁用：

```yaml
- id: optional-session-title-all-prompts
  disabled: true
```

## 记忆蒸馏与识图模型（Memory distillation & Vision Router）

「记忆蒸馏模型」卡片为第三方 `dsh-prime-memory` 指定蒸馏路由，并可附带**思考强度**（留空 = 该插件按模型能力自动解析）。保存后立即生效：先写该插件自己的 live RPC（逐层链与全局字段同时携带强度）；若宿主回环接口要求鉴权（401/403）或不可用，则改走宿主公开的 live 设置表单——`live` 是 volatile 节，宿主会热更新运行中的引用，同样无需重启；只有两层都写不进去时才回落静态路由（下次启动生效）。两条写入路径使用同一份字段形状，写后都读回校验，并保持用户自设路由与其余 live 开关不动。路由按部署默认供应商的配置组解析，无组时用平铺对（记忆蒸馏是部署级，不随单个会话切组变化）。

「识图模型」卡片为第三方 `dsh-vision-router` 指定识图后端：配置的 provider/model 成为该插件后端链的**首行**（托管首行），你自己配置的其余链路原序保留为降级后备；清空两个字段即把链路交还该插件自己管理（此前注入的首行可在该插件设置里手动删除）。写入走官方 ConfigEditor 接缝（与该插件自己的设置门面同一边界），热生效、无需重启；未安装该插件时本卡无操作。应选择支持图片输入的模型。路由同样按部署默认供应商的配置组解析。

## 供应商配置组（Provider groups）

「供应商配置组」卡片为每个供应商保存一组路由——压缩、自动审查、会话命名、记忆蒸馏、识图与子代理一起存；为供应商 X 保存的组，作用于自身供应商就是 X 的会话。**同一供应商开/关视觉共用同一个组**：`dsh-vision-router` 为每个供应商注册 `<provider>-vision` 孪生路由，会话开「👁 识图」即切到孪生，但分组键始终是基座供应商；历史上保存过的孪生组会在读取时并入基座、下次保存时收敛清除。组是**推导出来的，而不是写进去的**：切换某个会话的供应商不写任何东西，因此不同供应商上的多个会话并行时再也不会互相覆盖、互相改写对方的辅助路由。

**范围差异**：上表六项里，压缩 / 自动审查 / 会话命名 / 子代理是**会话级**——组跟着会话的供应商与它 pin 的组走，切组立即生效。记忆蒸馏与识图是**部署级**：它们的调用方（`dsh-prime-memory` 的蒸馏链、`dsh-vision-router` 的后端链）没有会话可归属，所以永远按**部署默认供应商**解析那一组，**不随会话切组变化**。设置卡与组编辑行都写明了这一点。

每次请求都从持久状态推导自己的路由：先取该会话的供应商（它的模型选择——刚做出、尚未被请求消费的 pending 选择优先——其次最近一次已记录的请求路由），再取该供应商的组对，再取部署级的平铺对，最后是官方默认（压缩用会话目标模型；自动审查与命名用会话自身模型；子代理用官方继承，且平铺卡片仅在 `fixed` 模式下生效）。因为什么都不写，本浏览器从未打开过的会话、以及来自 TUI 或其他客户端的切换同样生效——没有 watcher，也没有剩余边界；观察不到供应商的会话直接落到部署默认。会话中途切换供应商后，下一次压缩、自动审查、命名或子代理调用都会立即跟随新供应商的配置组。编辑器里首次配置某供应商时，草稿从当前生效的路由种子化；每行的关闭态表示"不固定——先落到卡片、再落到官方默认"；「删除该组」彻底移除该供应商的条目（删掉最后一组时同时清掉存储字段）。

## Model Switch 不会改变什么

- `web_fetch` 及其配置的 provider
- Vision 路由、`read_image` 和普通聊天附件
- Provider 登录、凭证或 Provider 设置卡
- 官方 Agent Presets
- 已有的 Provider 专属图像工具
- 部署默认模型本身（DSH 自己把最后一次会话切换写成默认值，与原生 TUI 切换一致）
- 全局压缩策略、命名节奏（只可配置命名模型）或 DSH Core

## 安装

Model Switch 交付的是预构建代码，安装不需要任何构建授权。从 npm 注册表安装：

```sh
dsh plugin --profile web add --force dsh-model-switch
```

打包好的 tarball 可以在不走注册表的情况下安装同一份构建：

```sh
dsh plugin --profile web add --force ./dsh-model-switch-0.4.67.tgz
```

然后只安装实际使用的 Provider Adapter。此版本已在官方 DeepSeek Harness `0.1.7-rc.2` 上检查，并在 `0.2.0-rc.2` 至 `0.2.2-rc.5`（含 0.2.1-rc.2/rc.3 与 0.2.2-rc.1/rc.2/rc.3/rc.5；rc 线走 `next` 通道）上验证：

```sh
dsh plugin --profile web add --force \
  https://github.com/NOirBRight/dsh-llm-providers-ui/releases/latest/download/dsh-llm-providers-ui-0.2.14.tgz
dsh plugin --profile web add --force \
  https://github.com/NOirBRight/dsh-llm-codex/releases/latest/download/dsh-llm-codex-0.3.23.tgz
dsh plugin --profile web add --force \
  https://github.com/NOirBRight/dsh-llm-grok/releases/latest/download/dsh-llm-grok-0.3.19.tgz
```

### 搜索与图像生成已移除（0.5.0）

2026-12-06 按用户要求，本插件不再注册官方 `web` 搜索 provider，也不再提供 `generate_image` 工具：两套能力、它们的设置卡与四个配置键（`searchProvider`/`searchModel`/`imageProvider`/`imageModel`）一并删除。官方「网页搜索与获取」下拉列的是**已注册** provider（`listProviders()` 不按 `available()` 过滤），因此删除注册后 `model-switch` 会自动从该下拉消失。

0.4.7 至 0.4.x 的搜索接入设计与实测证据保留在 [搜索接入审计](docs/search-provider-audit.md)，仅作历史记录。

### rc.5 插件自更新热修复（0.24.1）

DSH `0.2.2-rc.5` 的插件管理器在自更新时先停用旧插件、再安装新版本；pnpm 删除旧 virtual store 后，HMR 仍按旧绝对路径导入，导致一次成功安装被报成 10 个入口 `ENOENT`。本插件随包提供独立 Host 行 `dsh-model-switch/hot-update-bridge`：它只在检测到对本包的 `remove`/`install` 操作时启动一个有界子进程，跨过插件卸载继续观察 profile 的包链接；新版本稳定后，如果旧路径已被删除，就建立指向新物理目录的 junction。真实旧目录、非本包的 symlink 与路径逃逸一律拒绝，正常停止或超时也会写明确状态。它不修改 DSH Core，不接管其他插件的更新，只承接本包在 rc.5 上的更新窗口。

## 兼容性

**v0.24.6：官方 DSH `0.4.0-rc.1` 已通过兼容性验收并写入发布包的 `dsh.compatibility.dshReleases`。** 隔离 Windows 官方宿主实际界面验证了辅助能力委托、供应商默认组隐藏项及压缩预留默认值 32768；独立云端虚拟供应商测试验证了 200K 上下文的自动、手动及切换前摘要（7 次实际网络请求均以 16384 输出上限成功），以及 16K 短窗口切换（4 次实际摘要请求上限均为 2048，后续短模型请求成功）。使用本地假端点，零真实模型额度消耗。详见 [兼容性巡检](docs/dsh-compat-watch.md)。

DSH Host peer 和开发依赖接受 `>=0.1.7-alpha.2`，包括 rc.1 和后续版本。开发锁文件解析到 rc.2。Cordis 接受 `>=4.0.4 <5.0.0`。

已验证版本：`0.1.7-alpha.2`、`0.1.7-rc.1`、`0.1.7-rc.2`、`0.2.0-rc.2`、`0.2.1-rc.2`、`0.2.1-rc.3`、`0.2.2-rc.1`、`0.2.2-rc.2`、`0.2.2-rc.3`、`0.2.2-rc.5`。0.2.0 的声明覆盖三处差异：Host 改名的提问撤下动词（`cancel()` → `dismiss()`）、`session.selectModel` 不 await 的部署默认值写入、以返回值报出的 `ModelDirectory.select` 拒绝；三者均已在 lab（3082/3085）与真实桌面会话中逐一验证。0.2.1 的声明覆盖两处被替换的 seam：共享命名调用改为 provider 自备提示词与解析的 `executeSessionTitleLlm`（本插件按安装行在运行时适配，并镜像官方 0.2.1 的提示词、取最低 reasoning effort 与 `currentTitle` 锚定）；Subagent 运行时以 `startActivation` 取代 `start()`/`startContinuable()`，本插件同时识别两条已发布线，并为激活入口覆写 `spec.request.agentOptions`（显式路由仍优先、非 agentOptions 能力的外部适配器不改写），路由语义与旧线一致（0.4.28，记录于 `docs/seam-gap.md`）；0.2.1 还新增了自动审查门禁对 `ctx.workingDirectory` 的读取，旧实现因在自己的 fiber 里直调 `official.apply` 而需要手工镜像门禁的 `inject`，于是每个工具调用都被拒（`cannot get property "workingDirectory" without inject`），0.4.28 改为把官方门禁以插件方式挂载、由官方 `inject` 解析依赖，本行只声明自身需要的服务。0.4.28 的真实包证据：0.2.1 上旧形态精确复现该注入错误、新形态到达 `workingDirectory.ensure` 且成功注册门禁、激活入口的路由改写与 spec 透传通过；0.2.0 上无需 `workingDirectory` 服务即可注册门禁，`start()` 路由改写与父身份保持不变。0.2.1 的 lab 证据为：npm 安装的 0.2.1 运行时 + 打包后的 0.4.26 组合 `exit 0`、命名/压缩/自动审查/子代理四行均来自本插件、Web Host 在 3082 启动并服务需要鉴权的页面；该次未经浏览器调用 3082 能力 RPC，真实桌面的 0.2.1 命名差分在应用升级后复验。0.2.1 还暴露出一处预设层面的差异（0.2.1 校验提示词变量、只有 `provider`/`model`，且把 `time-context`/`tool-schedule` 移进预设）：0.4.26 的静态预设副本因此让每一轮都报 `unknown prompt variable "{{cwd}}"`，0.4.27 删除副本改为启动期运行时桥接，并在 lab 的 0.2.1 headless 真实回合中验证通过（展开见 CHANGELOG 0.4.27）。0.2.1-rc.3 是纯客户端改动：本品读到的三个包都是加法——`ui-conversation` 新增 `conversation.session.header.views.actions` 槽位与 header 的 `entryPins`/`entryActions`/`setPinned`（`conversation.composer` 链与 `ComposerChainProps` 一字未改）、`ui-primitives` 新增 `IconAppsAddOutline*` 图标、`ui-user-questions` 只有版本号；`experimental-auto-review`、`dsh-tools`、`dsh-session`、`dsh-subagent` 与 `api/*` 在 rc.3 中源码未变（后者只有版本号）。插件本体零改动，在 rc.3 lab（3083，`@deepseek-ai/dsh@0.2.1-rc.3`）复验：挂载无 unverified 告警、58 条默认名单、纯读跳过计数、写操作仍审查、计划卡「去聊天里说」回合以 `aborted` 结束、草稿跨会话保留；再用同一产物在 rc.2 lab（3082）回归通过（展开见 CHANGELOG 0.4.41）。0.2.2 线（rc.1 至 rc.5）已逐版本验证并声明兼容：rc.2 把 SubagentActivationSpec 扁平化，由 0.4.64 的双形状兼容承接；rc.4 未单独发布，其变化并入 rc.5 验证；npm `latest` 仍是 `0.2.2-rc.1`，rc 线走 `next` 通道，桌面 runtime 已实际更新（详见 CHANGELOG 0.4.63–0.4.66）。

DSH 兼容按「下界 + 区间」声明（`dsh.compatibility.dshRuntime: ">=0.2.0-rc.2"`）：≥ 该下界一律挂载且不再告警，`blocklist` 仍最优先，加载保持 fail-open。`package.json#dsh.compatibility.dshReleases` 里的逐版本记录是证据，不是允许列表。新增验证声明前要审查公开 API 变化并测试新 Host 版本。

**第三方自动模式（0.4.59 起不再支持）。** 本插件曾把自动审查路由与纯读名单注入 [`@log.li/dsh-automode`](https://github.com/log-li/dsh-automode) 的内存配置；该适配已冻结并从 `cordis.patch.yml` 移除，源码标注 `@deprecated`，下个大版本删除。该插件被禁用或卸载均属预期，profile 里也不应再出现 `auto-mode` 预设；`auto` 档位由 `@deepseek-ai/dsh-experimental-auto-review` 提供，与本插件无关。

**审查超时（0.4.67 起移除）。** 本插件曾把自动审查的流式空闲超时写入审查模型所在 Provider 的 `streamIdleTimeoutMs`；该适配已冻结并从 `cordis.patch.yml` 移除，源码标注 `@deprecated`，下个大版本删除。设置页的「审查超时」卡片已撤下，Provider 的空闲超时回归上游默认（300 秒）；此前写入过该键的 profile 不会被自动清理，需要时可自行删除该行。

## 开发

需要 Node 22.19+ 和 pnpm。

```sh
pnpm install
pnpm run check
```

`check` 会构建 Host/Client artifacts，运行单元测试和 Cordis/Settings 组合测试，检查提取后的发布包，并验证 bundle 可复现。产品范围见 [PRODUCT.md](PRODUCT.md)，实现约束见 [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md)。

## 正式版安装（Latest）

本版在官方 DeepSeek Harness `0.1.7-rc.2` 至 `0.2.2-rc.5` 上验证了子代理、Composer、Plan Review 与能力路由；发布包只包含构建后的 Host/Client 产物，不包含兄弟仓库源码或本机路径。

本插件从 npm 注册表安装（本仓库的 Release 页不带附件，安装不依赖 Release 资产）；需要固定版本时先用 `npm pack dsh-model-switch@<版本>` 取得归档，再按上文本地 tarball 方式安装：

~~~sh
dsh plugin --profile web add --force dsh-model-switch
~~~

Provider Adapter 从其各自 Release 安装：

~~~sh
dsh plugin --profile web add --force \
  https://github.com/NOirBRight/dsh-llm-providers-ui/releases/latest/download/dsh-llm-providers-ui-0.2.14.tgz
~~~

更新、卸载与验证：

~~~sh
# 更新到最新版
dsh plugin --profile web add --force dsh-model-switch
# 验证加载与版本
dsh plugin --profile web list
# 只卸载本插件
dsh plugin --profile web remove dsh-model-switch
~~~

配置入口：Web 使用「设置」中的本插件页面；Host-only 插件使用 profile 的 dsh.profile.bundles 配置。

回滚：重新安装上一版（`npm pack dsh-model-switch@0.4.66` 后本地安装）并恢复已记录的 profile；不需要降级 Host。失败时查看 DSH Host 日志，不要将源码 checkout 链入生产 profile。

Release 记录：[v0.4.67](https://github.com/vandoor7-droid/dsh-model-switch/releases/tag/v0.4.67)（npm 包附带构建来源 provenance 签名）。


### v0.20.0 手动压缩与窗口建议

- 手动 `/compact` 也使用配置组的压缩模型与「摘要输出上限」（`compactionMaxTokens`），并保留官方选段规则；插件会在 host 日志记录 `manual compaction ... before/after/added/removed/systemFloor/newestRetained`，用于解释压缩后残留。
- 手动压缩不会动系统提示词，且官方 `selectCompactableRange(...,0)` 仍保留最新 surface 节点；本机 PTC 会话的系统提示词约 68.6K 启发式 tokens（空会话首次请求 provider 即报 80,865，约 40% × 200K），压缩后残留主要是它 + 新检查点 + 保留的最新节点。**保持现有提示词时建议有效窗口至少 400–500K（500K 起从容；960K 很宽裕）**，200K 会频繁压缩。
- 切换近期未使用的对话时，组选择器现在用会话投影的 provider/model 直接向 Host 取实况，并在暂缺时有界重试，无需再点开菜单加载上下文数字。新建对话但尚未发送第一条消息时还没有模型选择投影，Host 改用 DSH 的部署默认模型（`agentDefaultModel.currentSelection()`）与对应的供应商组/能力路由定价，因此默认组的选择器同样显示有效窗口数字；空白会话在前两次暂缺时仍按 400ms/1200ms 有界重试。


### v0.22.0 Plan Review 配置组与供应商回退

- 计划审批卡现在同时提供执行模型选择和全局配置组选择（默认=供应商默认组，全局组按 Host 实况显示可用/阈值阻断）。退出审批时先提交模型、再提交组；组切换失败则不批准计划并显示原因。
- 输入框旁组选择与卡内组选择遵循同一规则：路由型（不固定主模型）全局组在同供应商内换模型时保留；主代理供应商变化时回退到新供应商默认组。固定主模型的组仍以该组主模型为准，另选普通模型视为手动离开该组。
