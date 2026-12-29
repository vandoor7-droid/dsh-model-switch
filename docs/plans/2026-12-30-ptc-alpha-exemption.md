# Alpha 逐回复审查下的 PTC 代码免审（设计定稿）

- 日期：2026-12-30
- 状态：已批准实施（计划 `.dsh/plan/plan_20261230-005318_36822d62.md`，用户审阅通过）
- 适用代际：DSH 0.4.1-alpha.1 及以后采用「逐回复（per-response）审查」的宿主；0.4.0 系列保持原有逐调用语义不变。
- 实测口径：本文阶段 0 结论全部来自本地隔离宿主 `0.4.1-alpha.1`（Node 24.22.3）、`DSH_HOME=D:\dsh-lab` 下临时 profile、本地 loopback OpenAI 兼容假端点（`sk-probe`）的 **virtual / 零真实额度消耗** 实验。原始报告在仓库外 `D:\tmp\ms-rc2-alpha3-audit\stage0-evidence\`（不入库）。

## 1. 已拍板的七项决定

1. **覆盖范围**：纯计算 + 全部符合白名单条件的只读组合。
2. **名单关系**：与现有「纯读工具免审查」名单共用同一份 `autoReviewAllowlist`，自动同步增删（PTC 在此基础上再叠加一层严格只读资格过滤）。
3. **首版深度**：支持跨轮方案（追踪跨轮变量的可信来源）。
4. **普通程序中断后的恢复**：精确追踪优先；无法证明对外层零写入时，保留原生变量、暂停相关免审（降级回官方审查）。
5. **联网只读工具**：仅允许「可确认的公开联网查询」免审。本设计落地的唯一静态可判口径为：**查询词/URL 必须是无插值字面量，且逐字出现在本会话某条用户消息中**。
6. **开关**：直接沿用现有总开关 `autoReviewSkipReadOnly`，不新增子开关。
7. **同回复多个 `run_code`**：每段独立判定豁免。

## 2. 背景与代际分界

- `0.4.0-rc.1` / `0.4.0-rc.2`：官方 auto-review 跳过根 `run_code`、逐个审查内部调用，因此插件的逐调用白名单（豁免内部只读调用）能减少审查请求。
- `0.4.1-alpha.1`：官方改为审查根 `run_code`（`exec.parent !== undefined` 的内部调用直接 `next()` 不送审），审核模型每次收到整条回复的调用列表。根 `run_code` 不在官方 `safeCalls` 名单里，纯计算也每回复送审一次。
- **能力门（行为探测，不比较版本串）**：检查官方 `@deepseek-ai/dsh-experimental-auto-review` 模块命名空间是否导出 `Config`（zod 配置对象）。实测导出情况：
  - `0.4.0-alpha.3`：`export { apply, inject, name }`（无 `Config`）
  - `0.4.0-rc.1`：`export { apply, inject, name }`（无 `Config`）
  - `0.4.0-rc.2`：`export { apply, inject, name }`（无 `Config`）
  - `0.4.1-alpha.1`：`export { Config, apply, inject, name }`（有 `Config`，逐回复审查）

## 3. 阶段 0 实测结果（0.4.1-alpha.1，stock 与 0.24.10 各一组，均 pass）

| 核对项 | 实测结果 | 对设计的影响 |
| --- | --- | --- |
| 双段同回复（段1 三只读、段2 外部写） | 官方 1 次审查，reviewer 看到两项 `run_code`；判 `1=allow, 2=deny` 时，段1 未执行、段2 拒绝，写文件未创建 | 官方对未被拒段返回 `stoppedDecision`（源码 `index.js:2371`），不是放行；「逐段独立豁免」只豁免第一段后，第一段可真正执行 |
| 插件 0.24.10 对根 `run_code` 的效果 | 根送审 `review=1`，但内层三个 `read` 走了 `installOfficialReadOnlyFilter` 逐调用豁免，`skippedReadOnly` 计数 +3（stock 为 0） | 现有豁免位置在 Alpha.1 减少不了根审查；新增根豁免时计数改为按豁免根段记入 `skippedPtc`，内层豁免在豁免根下不重复计入 `skippedReadOnly` |
| 段2 引用段1 顶层 `var`：段1 被拒 | 段1 deny、段2 官方判 allow 但被 `stoppedDecision` 阻断；两段 `isError=true`，`tools/post-execute` 与 `tools/result` 均触发 | 被拒段和连坐段的 `tools/result` 都是 `isError: true`，可作为信任引擎的失败信号 |
| 段1 抛错（`throw new Error`） | 段1 `err=true`（`code run failed (exception): Error: ...`）；段2 正常执行，`SEG2_SEES_AFTER_THROW=SEED_OLD_FOR_THROW` | 抛错在赋值前中断则旧绑定保留；不能只看代码声明就假定新值生效——以 `tools/result` 的 `isError` 为准，失败段的声明名标记不可信 |
| 段1 正常执行 | 段1 `err=false`；段2 `SEG2_SEES_AFTER_OK=FRESH_FROM_SEG1` | 同回复多根按模型顺序串行、后段能读到前段新值 |
| 并发时序（段1 sleep 600ms，段2 立即打印） | 段1 `pre` t=…8265、`result` t=…9086（`S1-SLEPT=608`）；段2 `Date.now()` 为 `…9100`、result `…9101` | 根 `run_code` 严格串行执行，且上一根 `tools/result` 发射早于下一根程序体执行；同步 `tools/result` 监听器可在下一根 `pre-execute` 前完成信任更新 |
| 内层调用关联与守卫 | 内层 `exec.parent !== undefined`（`parent.token` 为 Symbol），`exec.rootCallId` 等于根 `callId`（如根 `call_x`、内层 `call_x:ptc:1`）；`Promise.all` 下三个内层 `pre` 连续并发触发。临时守卫 listener 对特定内层 `write` 返回 `{kind:'deny', reason}`：文件未落盘；程序内 `try/catch` 能捕获错误且 `.message` 等于守卫 `reason`；未捕获则根 `run_code` 报错 | 内层守卫以 `exec.rootCallId` 归属「本插件已豁免的根调用集合」，按单次调用无状态复核；拒绝用官方 `PreToolDecision` 的 `{kind:'deny', reason}`，不抛异常 |
| 接缝字段 | `exec` 键：`token, callId, rootCallId, name, signal, agent, toolStep, definition, deferContext, concludeTurn, arguments`；根 `exec.arguments.code` 可读 | 公开字段足够，无需私有字段或 monkeypatch |
| `ptc-runtime/state-lost` | 通过 `ctx.on('ptc-runtime/state-lost', ...)` 可监听；载荷键 `{runtime, owner}`，`owner` 为 Agent 对象（含 `.session`）；`handle.dispose()` 销毁会话时每次真实触发 | 监听 `ptc-runtime/state-lost` 与 `session/disposed`，用 `payload.owner?.session?.id ?? payload.owner?.id` 清理该会话信任表 |
| `const` 跨轮重声明 | 第1轮 `const topC = 'V1'` 与第2轮 `const topC = 'V2'` 均执行成功并分别输出 `V1`/`V2`（`ptcRuntime` `retainsState=true`、`programFormat='scoped-repl'`） | scoped-repl 允许跨轮重名声明并遮蔽旧绑定，所以「重声明已有顶层名」必须将该名从可信表移除并记为不可信 |
| 程序 vm 全局环境 | 程序内 `typeof process === 'object'`、`globalThis === 'object'`、`Buffer === 'function'`、`fetch === 'function'`、`Function === 'function'`、`setTimeout === 'function'`、`Date === 'function'`、`Reflect === 'object'`、`WebAssembly === 'object'`；`typeof require === 'undefined'`。运行时另有 `VmModuleImportLoader` 支持动态 `import()` | 静态分析必须默认拒绝一切未在白名单里的标识符与任何 `import()`；仅查 `tools.*` 或仅靠正则完全不够 |

## 4. 判定器（`src/ptc-exemption.ts`，纯函数、fail-closed）

管线：`node:module.stripTypeScriptTypes(code, { mode: 'strip' })`（不可用时能力整体关闭）→ `acorn.parse(stripped, { ecmaVersion: 'latest', sourceType: 'script', allowAwaitOutsideFunction: true, allowReturnOutsideFunction: false, locations: false, ranges: true })`。解析或类型剥离抛错一律 `verdict: 'review'`。

输出（只含结构化元数据，绝不记录程序正文、参数值或用户消息内容）：
`{ verdict: 'exempt' | 'review', reason, declared: string[], functions: string[], freeTrusted: string[], outerReads: string[], outerWrites: boolean, mutatesOuter: boolean, zeroOuterWrite: boolean, toolNames: string[], networkLiterals: string[] }`

### 4.1 标识符与作用域

- 自建词法作用域栈（`Program`/函数体/块/`for`/`catch` 参数），两遍处理：先收集声明绑定（`let/const/var/FunctionDeclaration/参数/CatchClause 参数` 及其解构模式里的名字），再遍历表达式。`var` 提升到函数作用域，其余按块作用域。
- 标识符引用只允许三类：本段词法作用域内声明（参数、局部变量、函数名、catch 变量）、跨轮可信绑定（由信任引擎传入的 `trustedNames` 集合）、以及下述全局白名单：
  `tools, inspect, console, JSON, Math, Number, String, Boolean, Array, Object, Promise, Map, Set, Error, TypeError, RangeError, ToolCallError, undefined, NaN, Infinity, parseInt, parseFloat, isNaN, isFinite`。
- 以下全局虽在 vm 中真实存在但一律不在白名单：`process, globalThis, Buffer, fetch, Function, Reflect, Proxy, Symbol, Date, RegExp, setTimeout, setInterval, clearTimeout, clearInterval, WebAssembly, eval, encodeURI, decodeURI, Intl, BigInt, DataView, Atomics`（含 `RegExp` 字面量——首版一并禁止非确定性时钟与正则字面量，求简求稳）。
- `tools` 标识符的唯一合法出现位置：作为非计算 `MemberExpression` 的 `object`（`tools.<name>`），且该成员表达式是非可选 `CallExpression` 的直接 `callee`。任何其他位置的 `tools`（`const t = tools`、`const { read } = tools`、`inspect(tools)`、`tools['read']`、`tools['re'+'ad']`、模板串内嵌等）一律拒绝 `tools-alias`。

### 4.2 允许的语法节点

- 语句：`Program, ExpressionStatement, BlockStatement, VariableDeclaration (var/let/const), VariableDeclarator, FunctionDeclaration (非 generator), ReturnStatement, IfStatement, ForStatement, ForOfStatement (await=false), WhileStatement, DoWhileStatement, BreakStatement, ContinueStatement, TryStatement, CatchClause, ThrowStatement, EmptyStatement`。
- 表达式：`Identifier, Literal (string/number/boolean/null，不含 regex 与 bigint), TemplateLiteral (tagged 除外), ArrayExpression, ObjectExpression (仅 kind==='init' 的 Property 与 SpreadElement，禁 method/getter/setter), MemberExpression (禁可选链以外的限制见下), CallExpression (optional=false), NewExpression (仅 Map/Set/Error/TypeError/RangeError), ArrowFunctionExpression (非 generator), FunctionExpression (非 generator), AssignmentExpression, UpdateExpression, UnaryExpression (禁 delete), BinaryExpression, LogicalExpression, ConditionalExpression, SequenceExpression, AwaitExpression, SpreadElement`。
- 明确禁止：`ImportExpression`、静态 `import/export`、class（含静态块）、generator、`yield`、`MetaProperty`、`WithStatement`、标签语句与标签 `break/continue`（避免控制流绕过简单推理，也够用）、`TaggedTemplateExpression`、正则字面量。

### 4.3 成员访问、函数调用与赋值

- 成员属性名黑名单（非计算名或字符串字面量键命中即拒）：`constructor, prototype, __proto__, __defineGetter__, __defineSetter__, __lookupGetter__, __lookupSetter__, call, apply, bind, arguments, caller, callee, constructor`。计算成员访问 `obj[k]`：仅允许 `k` 为 `Literal`（字符串/数字）且不在黑名单，或非成员调用语境下的纯读取。
- `CallExpression` 的 `callee` 只允许四种形态：
  1. `tools.<合法标识符>`（静态属性名，非计算、非可选；工具名记入 `toolNames`）；
  2. 全局白名单函数标识符：`inspect, parseInt, parseFloat, isNaN, isFinite`（`JSON/Math` 走第 4 类成员方法）；
  3. 本段声明的函数（`FunctionDeclaration` 或初始化为非 generator 函数的局部变量）标识符，或 `trustedNames` 中的函数绑定名；
  4. `obj.<prop>(...)` 非计算成员调用，且 `prop ∈ SAFE_METHODS`（纯函数式标准库方法）：`map, filter, forEach, find, findIndex, some, every, reduce, reduceRight, slice, concat, join, includes, indexOf, lastIndexOf, flat, flatMap, entries, keys, values, has, get, toString, trim, trimStart, trimEnd, toUpperCase, toLowerCase, split, charAt, charCodeAt, substring, substr, startsWith, endsWith, repeat, padStart, padEnd, replaceAll, at, parse, stringify, fromEntries`（覆盖 `JSON.parse/stringify` 与 `Object.keys/values/entries/fromEntries`）。回调函数作为参数传入时，其 AST 同样经过全部规则校验。
- callee 必须是 `Identifier` 或满足第 4 条的 `MemberExpression`；首版不允许 IIFE（如 `(() => {})()`）直接调用匿名表达式，函数先声明命名再按名字调用。
- `AssignmentExpression` 左值：只允许本段作用域内声明的简单标识符（`outerWrites` 仅在违规时置 true；对外层或 `tools`/全局赋值直接判 `review`）。成员左值 `obj.prop = ...` 仅允许 `obj` 的根标识符是本段 `freshObjects`（初始化为纯字面量对象/数组且初始化表达式不引用任何外部或可信绑定）时允许，且属性键不在黑名单。`UpdateExpression` 同样只允许本段局部标识符。
- 局部绑定别名追踪：若局部变量由外层标识符直接赋值初始化（`const a = outerObj`），把 `a` 标为 `aliasesOuter`；对 `aliasesOuter` 局部变量做成员赋值或调用变异方法（`push, pop, shift, unshift, splice, sort, reverse, fill, copyWithin`）一律拒绝。

### 4.4 工具资格与联网规则

- `PTC_ELIGIBLE` 本地只读工具分类表（`src/ptc-exemption.ts` 导出）：仅收录纯本地读取/检索类工具——`read, grep, glob, read_image, skill, file_search, load_workspace_dependencies, list_agents, team_task_list, team_task_get, get_goal, schedule_list, schedule_view, list_mcp_resources, list_mcp_resource_templates, read_mcp_resource, session_search, session_event_search, session_event_read, session_event_trace, session_trace, conversation_search, list_host, cordis_inspect, list_subagent_models, list_connector_agents, list_connector_sessions, user_terminal_list, user_terminal_read, terminal_list, terminal_read, job_list, job_output, memory_list, memory_read, memory_search, memory_search_graph, memory_expand_graph_node, memory_read_scene, memory_skill_list, memory_skill_read, memory_slot_list, memory_receipts, memory_conflicts, memory_conflicts_rejected, ops_read_files, ops_glob, ops_grep, ops_inspect_local_file, ops_read_docx, ops_diff, archive_list, archive_history` 等本地只读白名单子集。
- **不包含**在 `PTC_ELIGIBLE` 内的默认白名单项（这些工具仍走原有顶层逐调用豁免，只是不进入 PTC 根豁免）：`ask_user_question, present, sidebar_open, exit_plan_mode, wait_agent, send_message, team_task_create, create_goal, schedule_create, terminal_open, todo_write, update_goal, timeline_tree, timeline_tasks, document_render, vision_*（截图/渲染产物类）, bcdp_*`（浏览器检查也暂不放入 PTC 首版，缩小面）以及 `DEFAULT_READ_ONLY_TOOLS` 里所有显式特批的写/外发/付费工具（`memory_write, schedule_*, send_message` 等）。
- 工具调用合格条件：`isAllowedByList(toolName, allowlist)` 且 `PTC_ELIGIBLE.has(toolName)`。用户手动添加但不在 `PTC_ELIGIBLE` 的工具不具 PTC 资格（决策 ②「自动同步」：从白名单移除立即失去 PTC 资格；加入白名单的已知只读工具自动获得 PTC 资格）。
- 联网工具表 `PTC_NETWORK_TOOLS`：`web_search, web_search_pro, advanced_search, multi_search, platform_search, domain_search, video_search, research, weather, cache_search, free_search_test, image_search, web_fetch, scholar_citations, scholar_fulltext`。
  - 联网工具**不进** `PTC_ELIGIBLE` 常规集，而由网络分支专门判定（它们虽可能出现在用户共用白名单里，但只有满足下述字面量条件才可 PTC 免审）。
  - 判定：调用第一个参数必须是 `ObjectExpression`；提取查询参数（`web_search*`/`advanced_search`/`multi_search`/`platform_search`/`domain_search`/`video_search`/`research`/`scholar_*` 取 `query` 或 `queries` 的字符串字面量集合，`weather` 取 `location`，`web_fetch` 取 `url`）；每个字面量必须非空且**逐字**包含于本会话某条 `role === 'user'` 且 speaker 为 human/person 的消息文本里（取 `session.deriveMessages()` 中 user 消息的文本内容拼接集合做子串检查；`web_fetch` 的 `url` 字面量同理须逐字出现在用户消息里）。
  - 任一参数不是字面量、含模板插值、变量引用、或不出现在用户消息里 → `verdict: 'review'`（`reason: 'network-not-user-literal'`）。

## 5. 根调用接线与内层守卫（`src/auto-review.ts`、`src/host-runtime.ts`）

- 统一服务入口：`ModelSwitchRuntime`（`host-runtime.ts`）提供 `ptcExemption` 判定方法供两条路径调用：
  - 路径 A（官方 gate 在服务平面）：`installOfficialReadOnlyFilter` 的 `internal/listener` 包装。当 `exec.name === 'run_code'` 且 `exec.parent === undefined` 且 `permissionPresets.current(session) === 'auto'` 时，调用 `owner.get('modelSwitch', false)?.shouldSkipPtcReview(exec)`；返回 true 则 `next()`（跳过官方 listener，其他监听器与 guard 仍照常执行）。非 `run_code` 保持原 `skipOfficialReview` 逻辑，仅新增：若内层调用属于已豁免根，跳过 `skipOfficialReview`（直接交官方内层 pass-through + 本插件内层守卫），避免 `skippedReadOnly` 虚高。
  - 路径 B（插件 gate 接管）：`defensivePermissionPresets.current()` 的 ambient bypass 同样支持 `tool === 'run_code'` 时委托给同一 `shouldSkipPtcReview` 判定（在 `reviewScope`/`defensivePermissionPresets` 的 `ReadOnlyBypass.allows` 调用处提供完整 `exec` 上下文；`AsyncLocalStorage` 的 `AutoCallContext` 扩展携带可选 `exec` 或 `rootCallId`）。
- `shouldSkipPtcReview(exec)` 前置条件（全部满足才继续，否则 false）：
  1. `officialAutoReviewIsPerResponse` 能力门为 true（模块导出 `Config`，且 `stripTypeScriptTypes` 与 `acorn` 可用）；
  2. `settings.autoReviewSkipReadOnly === true` 且 `Array.isArray(settings.autoReviewAllowlist)` 非空；
  3. `exec.parent === undefined && exec.name === 'run_code'`，`exec.agent?.session` 存在，`permissionPresets.current(session)` 为 `'auto'`（不主动改会话预设）；
  4. `exec.signal?.aborted` 不为 true。
- 判定通过且**同回复顺序约束**（2.4）满足后：
  - 记录 `exemptedRoots.add(String(exec.rootCallId ?? exec.callId))`（上限 512 条，FIFO 淘汰，防内存泄漏）；
  - 在信任引擎中登记该根调用为 pending（记录其 `declared`、是否引用外部、是否 `zeroOuterWrite`、`exempted: true`），`skippedPtc += 1`（`skippedReadOnly` 保持原有非 `run_code` 计数口径不变，PTC 豁免段数单独用 `skippedPtc` 展示，避免两套计数混淆）；
  - 返回 true 放行。
- 同回复顺序约束（2.4）：判定当前根 `exec` 时，从 `session.deriveMessages()` 找到包含 `exec.rootCallId` 的最新 assistant 消息，取其 tool calls 列表；若当前根在列表中的位置 > 0，且存在索引更小的根调用满足以下任一条件：
  - 该更早根调用被记录为「已送审且结果失败/被拒」（由 `tools/result` 同步监听记录）→ 若当前段引用了任何外层标识符（`outerReads.length > 0` 或引用 `trustedNames`），则本段不豁免（交官方），自包含段（`outerReads.length === 0` 且不引用 `trustedNames`）仍可豁免；
  - 该更早根调用尚未完成（`tools/result` 尚未触发）→ 正常情况因串行执行不会发生；若发生（例如未来宿主改并行）则同样按保守分支处理：依赖外层变量的段不豁免。
- **内层守卫**（独立于根豁免，也作为纵深防御）：在 `installOfficialReadOnlyFilter` 的 `tools/pre-execute` 包装以及插件 gate scope 都检查：
  - 若 `exec.parent !== undefined`（内层调用）且 `exemptedRoots.has(String(exec.rootCallId))`：
    - 若 `PTC_ELIGIBLE.has(exec.name)` 且 `isAllowedByList(exec.name, allowlist)` → `next()` 放行；
    - 若 `PTC_NETWORK_TOOLS.has(exec.name)` 且运行时参数（`query`/`url` 等）是字符串且逐字出现在该会话用户消息文本中，且 `isAllowedByList` 为真 → `next()` 放行；
    - 其他（写入、非白名单、动态传入的联网参数等）→ 返回 `{ kind: 'deny', reason: 'PTC inner call not eligible for exempted program (tool: ' + exec.name + ')' }`（reason 不含参数值），`ptcBlockedInner += 1`；
  - 非豁免根的内层调用不触碰（保持官方 Alpha.1 行为）。
- **结果与信任引擎监听**（公开事件 `tools/result`）：
  - 仅处理 `exec.name === 'run_code'` 且 `exec.parent === undefined` 的结果：根据 `result.isError === true` 判定成功或失败，把该根调用在 pending 表里的声明/重声明/外部写入信息结算进 `PtcTrustStore`，并标记该根调用完成（供同回复后续根的 2.4 检查查询 `completedRootCallIds` 与 `failedRootCallIds`）。
  - 非豁免根（未走豁免的普通 `run_code`）：同样进入信任引擎结算——用 `analyzePtcProgram(code, ...)` 的静态特征计算 `zeroOuterWrite` 以决定精确保留还是降级清空（决策 ④），并清除该会话所有「仅本轮有效」的临时记录。
  - `ptc-runtime/state-lost` 与 `session/disposed`：清空对应 sessionId 的信任表、pending/exempted/failed/completed 记录，记 `ptcTrustResets += 1`（仅 state-lost 非主动清理时计数或统一计重置）。

## 6. 跨轮信任引擎（`src/ptc-trust.ts`）

- 每会话状态：`trusted: Map<string, 'data' | 'function'>`、`untrustedNames: Set<string>`、`pendingByRoot: Map<string, PendingSegment>`、`completed: Set<string>`、`failed: Set<string>`。容量上限：会话表最多 256 个会话（LRU 淘汰）、每会话追踪名最多 512 个，超限按保守分支清空该会话信任表。
- 豁免段成功（`isError === false`）：`declared` 中所有名字写入 `trusted`（若该名来自函数声明/函数初始化则为 `'function'`，否则为 `'data'`），同时从 `untrustedNames` 移除。
- 豁免段失败：其 `declared` 名全部移入 `untrustedNames`（从 `trusted` 删除）；若它引用过外层（非零外部读取）且不满足 `zeroOuterWrite` 无法保证——保守把该会话 `trusted` 清空？不：段失败若是抛错发生在声明后，绑定可能已被赋部分值，故其 `declared` 标记不可信即可；其他未被它写入的 `trusted` 绑定保留（因为赋值/变异规则已静态禁止非零外部写入）。
- 非豁免段（普通 `run_code` 或审查后运行的段）结算：
  - `zeroOuterWrite === true`（判定器证明不写任何外层标识符、不对 `trusted` 派生对象做成员赋值/变异方法、不调用外层未知函数、无 `import`、仅新增不与现有绑定重名的顶层 `const`）：保留现有 `trusted`，将其新声明名登记进 `untrustedNames`（重名检查不过的不会拿到 `zeroOuterWrite`）。
  - 否则（默认降级分支）：清空该会话 `trusted`，所有涉及名登记进 `untrustedNames`。
- 重声明规则：任何段 `declared` 与 `trusted` 已有键重名时：豁免段成功会把新值（由豁免段验证过的代码产生）重新置为可信；非豁免段一律将重名从 `trusted` 移除并放入 `untrustedNames`。
- 引用不可信名或不在 `trusted` 的外层自由变量：该段判定直接 `review`（`outerReads` 中所有引用必须在 `trusted` 集合内才放行）。

## 7. 状态展示与计数（不新增配置键）

- `autoReviewStatus` 新增字段：`skippedPtc: 0, ptcBlockedInner: 0, ptcTrustResets: 0`；新增模块级 `ptcExemptionStatus: { state: 'active' | 'inactive', reason: string }` 报告能力状态（如 `ready`、`unsupported-review-generation`、`disabled-by-switch`、`toolchain-unavailable`）。
- `ReviewStatus`（`capabilities-rpc.ts` 与 `client-contract.ts`）增加可选字段 `skippedPtc?: number, ptcBlockedInner?: number, ptcTrustResets?: number, ptcState?: string, ptcReason?: string`；`decodeReviewStatus` 向后兼容缺省。
- `ModelSwitchSettings.tsx`「纯读工具免审查」卡内，在既有生效提示下新增一行 `data-field="ptcExemptionStatus"` 状态文案与计数说明（locale `reviewPtcStatusActive` / `reviewPtcStatusOff` / `reviewPtcStatusUnsupported`，附 `skippedPtc` 与拦截计数），中英文同步。

## 8. 依赖与非目标 / 已知限制

- 构建依赖：`acorn` 作为 `devDependency`（MIT、零依赖），在 `tsdown.config.ts` 的 host `deps` 中**不**列入 `neverBundle`（内联进 `lib/auto-review.js` 或对应 chunk），运行时 `dependencies` 不变。类型 `@types/acorn` 同样仅 devDependency。
- 非目标：不豁免非 PTC 普通工具的既有规则（保持不变）；不修改官方包或 DSH Core；不恢复 Web 搜索注册或图像工具（保持冻结）；不读取或外传真实凭据。
- 已知限制：
  1. 模型自拟的联网搜索词、拼接的 URL、搜索结果里的链接（即便 `web_fetch`）在首版都不免审；只有逐字来自用户消息的查询/URL 免审。
  2. 非豁免段只要不能证明 `zeroOuterWrite`（例如绝大多数含变量赋值的普通程序），跨轮免审即降级清空；这是决策 ④ 选择的保守行为，覆盖率换安全性。
  3. 豁免只跳过「官方 Auto reviewer」这一次模型调用；内层只读工具仍受宿主自身的沙箱/fs/sandbox-policy 等其他 guard 约束。
  4. `tools` 参数运行期才构造的动态工具名（`tools[name]`）静态一律拒绝，因此无法用字面量写死的 MCP/插件只读工具若不在静态 `tools.<name>` 形态也走送审。