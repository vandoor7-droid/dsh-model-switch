# DSH 权限分层回退与通用默认权限方案（调研与待实施设计）

> 状态日期：2026-12-19  
> 当前状态：桌面用户层 `permission` 覆盖已删除（待用户重启生效）；独立配套插件已在 GitHub fork `vandoor7-droid/dsh-permission-defaults` 中实现，并在隔离 rc4 lab 完成全量验证（见 `D:/dsh-artifacts/permission-defaults-lab/evidence/`）。真实桌面安装/启用与 npm 首次发布仍由用户手动完成；automode 官方源码未改。

## 1. 本轮已执行部分：删除用户层权限覆盖

- 目标文件：`<DSH_HOME>/profiles/desktop/cordis.patch.yml`（当前桌面 profile）。
- 备份：同目录 `cordis.patch.yml.bak-permission-layering-<时间戳>`，备份后校验 SHA-256，与修改前文件一致。
- 删除内容：仅删除用户层 `- id: permission` 整块及其上方 5 行注释（约原 168–185 行，包含三档 `read-only` / `workspace-write` / `danger-full-access` 与 `defaultPreset: danger-full-access`）。
- 未动的配置：`optional-session-title-all-prompts` 旧覆盖保持已删除状态；其余 50 个顶层节点保留；`package.json`、bundle 顺序、权限/命名外的全部配置未改。
- 修改后验证：UTF-8 无 BOM、LF；YAML 解析通过，`permission` 行数为 0，`optional-session-title-all-prompts` 行数为 0，`agent-preset-registry` 等相邻节点存在。对备份与修改后文件做逐行对比：除被删块外，仅检测到宿主自身每 60 秒写入的动态字段与格式变化（`quotaJson` 时间/计数刷新、数组格式由宿主重写），非本次手动改动。
- 生效条件：**需用户完全退出并重启桌面端**；当前运行中的桌面进程尚未重启。重启后默认权限由缺失的用户覆盖恢复为官方推导值（预期为 `workspace-write`；本轮未设置 `DSH_PERMISSION_MODE`）。
- 回滚：用备份文件覆盖回 `cordis.patch.yml`，再完全退出并重启桌面。

## 2. 根因与官方机制（截至 2026-12-19 的取证结论）

### 2.1 用户层覆盖遮蔽插件权限模式

- 官方 `@deepseek-ai/dsh-permission-presets` 的预设目录来自宿主插件行 `permission` 的 `config.presets`。该行同时提供 `names` / `current(session)` / `set(session, name)` 与远端 `catalog()`。
- Cordis 补丁层对同 id 的 `config` 是**整体替换，不深合并**。桌面 profile 的用户层 `cordis.patch.yml` 位于所有 bundle 层之后；此前手写 `- id: permission` 只列三档，直接盖掉了 `@log.li/dsh-automode` bundle 补丁声明的四档（含 `auto-mode`）。
- 因此安装/启用 automode 后，`auto-mode` 也被用户层三档清单挡在目录外。删除该用户层覆盖、让 bundle 层正常合成，是恢复官方行为的前提。
- 官方正常分层（本机桌面 bundles 顺序）：`@deepseek-ai/dsh-base` 提供基础三档 → `@log.li/dsh-automode` bundle 层提供四档（含 `auto-mode`，位于 bundles 后部）→ 用户层不再写 `permission`。
- `catalog()` 返回两组选项：
  - `options`：配置表全部预设 + 当官方 auto-review 集成活跃时的保留名 `auto`（自动审查 EXP）；
  - `defaultOptions`：仅配置表预设，**不包含官方 `auto`**。

### 2.2 官方「默认权限」写回仍会快照 presets

- rc4 官方权限设置行在 `settings.general.group.display.item` 槽中注册（`id: permission`）。选择默认档时，它通过 `remote.settings.mutate('permission', [{ op:'set', path:['defaultPreset'], value }])` 写入。
- 宿主 `dsh-settings.write` 会把设置条目当前生效的非 volatile 字段一起写进用户层新 `permission` 行，因此 `presets`（包含当时所有插件的预设快照）也会被复制到 profile。
- 后果：只要在官方设置页保存过默认权限，就会重新产生用户层 `permission` 覆盖；以后新安装插件声明的新权限模式不会自动出现在默认目录里（甚至会被旧快照遮蔽）。这是宿主 rc4 的行为，不是 automode 单独的问题。

### 2.3 automode 0.18.3 的热切换缺陷（未修改其源码）

- 当前桌面已安装 `@log.li/dsh-automode@0.18.3`（npm latest，MIT），但已被用户手动停用，不在 `dsh.profile.bundles` 中。
- 源码事实（已在安装包的 `src/index.ts` / `lib/index.js`、`src/permission-state.ts` / `lib/permission-state.js` 核对）：
  - 在 `agent/created` 回调里通过 `agent.ctx.inject(['systemPrompt'], ...)` 给每个 agent 注册三个 `systemPrompt.context()`：`approval:policy`、`auto-mode:allowlist`、`auto-mode:deletion`；
  - 三个 `text()` 闭包捕获的是**插件行自己的 `ctx`**（`policyOf(ctx, ...)` / `isAuto(ctx, ...)`），最终在 `permissionSnapshot` 中读取 `ctx.sessionProjections`；
  - 插件行被停用后该 `ctx` 所在 fiber 变为 inactive，但已有 agent 上的 prompt-context 注册仍在；重新启用不会为已有 agent 重新触发 `agent/created`；下一条消息在 `systemPrompt.assemble → resolveContext` 调用旧闭包时抛 `cannot get required service "sessionProjections" in inactive context`，发生在模型请求之前。
- 现象时间线（操作日志）：12-19 02:04:04 停用 → 02:04:10 重新启用（同进程热切换）→ 02:05:43 首轮失败；11:11:58 再次停用 → 11:12:21 桌面进程重启，当前正常。
- 结论：
  - **可正常启用并生效的方式**：官方原包 0.18.3 在 DSH 进程启动时就启用，之后保持启用；此时所有新 agent 的闭包引用的是活动插件行 `ctx`。
  - **必须遵守的边界**：不改源码无法保证同进程热停用→热重启用安全。任何启停变更后必须完全退出并重启 DSH 才能继续使用已有会话；不要做运行中的开关循环。
  - 若要热切换也绝对安全，需上游修复（例如按 agent 真实活跃注入作用域读取服务，或随插件行生命周期 disposer 清理 agent-scope 的 context 注册），或另立修改 automode/宿主核心的方案。本轮不修改。

## 3. 插件侧可行性结论

### 3.1 官方快照问题：可以被插件绕过，但宿主实现本身仍需上游修复

- **不能靠普通插件改写官方 stock 设置行的写入实现**：该行为在宿主 `dsh-settings` 与官方 `dsh-client-ui-permission-presets` 中；仅靠公开插件 API 无法直接修改 `dsh-settings.write` 的快照逻辑。
- **可以通过替换/遮蔽默认权限行 + 自管新会话默认值来绕过**：
  - 不在 `permission.defaultPreset` 中保存默认值（不触发官方快照写回）；
  - 把所选默认值保存在同伴插件自己的 volatile 配置字段（写入的是同伴插件自己的 entry 行，不是 `permission` 行）；
  - 在公开事件 `agent/created` 时，对真正的新会话调用公开 `ctx.permissionPresets.set(session, preset)` 写入实际会话权限；
  - 客户端用公开槽 `settings.general.group.display.item` 注册同 id=`permission`、更低优先级（`priority: -1`，rc4 slot 规则为同 id 最低 priority 渲染；同 priority 重复会抛错）的行，遮蔽官方默认行；选项直接取 `catalog().options`，所以自动包含基础三档、官方 `auto`（若 auto-review 活跃）与任何插件 bundle 声明的 `auto-mode` / 未来新预设。
- 这解决用户可见行为与长期自动纳入新插件的需求；若用户仍直接调用官方 stock 设置写入，宿主快照问题仍在，需上游将非 volatile `presets` 从写入中剥离，或按此处同伴插件的路径使用。

### 3.2 现有插件检索（dsh 插件市场、npm、GitHub 源码，2026-12-19）

没有发现一个现成插件同时满足：① 自动合成所有插件权限模式；② 支持把官方 `auto` 与第三方 `auto-mode` 等任意可用模式设为新会话默认；③ 不写 `permission` 用户层快照；④ 在 rc4 最新公开槽上验证。现有最相关项目如下：

| 项目 | 版本/仓库 | 实际机制 | 对本需求的局限 |
|---|---|---|---|
| `dsh-permission-auto-default` | 1.0.0；wxp203/chliny（npm 与 GitHub） | 自有 volatile `enabled` + `agent/created` 调 `permissionPresets.set(session,'auto')`；客户端低优先级同 id 行接管设置行 | 只支持官方 `auto`，不支持 `auto-mode` 等任意插件预设；选非 auto 模式时仍写 `permission.defaultPreset`，会触发快照；客户端按旧槽 `settings.general.item` 注册，而 rc4 原生权限行用 `settings.general.group.display.item`，rc4 兼容性不能假设 |
| `@saoutax/dsh-full-access` | 0.1.1；Saoutax/dsh-full-access | 自有 volatile `defaultPreset` + `agent/created` 调 `permissionPresets.set`，可钉任意可用预设；同时替换输入框权限芯片并取消部分风险确认 | 无通用设置下拉去选择默认值（需改其插件配置），改变输入框权限体验，README 标注在 DSH 0.2.2-rc.1 验证，非 rc4 完整方案 |
| `dsh-auto-review-default` | devil233-ui/dsh-auto-review-default | 包装宿主内部 `PermissionPresetService#pinInitialPermission`，强制新/恢复会话到官方 `auto` | 只用官方 `auto`；包装非公开内部方法；恢复旧根会话也会强制切换 |
| `dsh-default-full-permission` | 1.0.1；18874530790/dsh-default-full-permission | 给新/已有会话追加权限覆盖，使其解析为 `danger-full-access` | 仅完全权限，不是通用默认选择 |
| `dsh-permission-modes`（peter9130） | 1.0.1；peter9130/dsh-permission-modes | bundle 中硬编码六个沙箱×审批预设；输入框拆成文件/审批两个控件；默认 `workspace-write` | 静态预设表，不会自动纳入其它插件的新预设 |
| 本地私有 `dsh-permission-modes` | `<项目目录>` 下未安装旧尝试 | 自带 bundle 仍硬编码三档 | 仍是静态覆盖，会遮蔽未来权限插件；不采用 |

**结论**：需要一个小型自建同伴插件（见下节）来补齐“任意可用预设可作为新会话默认”的 UI 与 host 行为；不修改 automode 源码，也不改 `dsh-model-switch` 冻结产品范围。

## 4. 已实施同伴插件：`dsh-permission-defaults`（独立 GitHub fork，已 lab 验证）

交付：GitHub fork `https://github.com/vandoor7-droid/dsh-permission-defaults`，本地 clone `<项目目录>/dsh-permission-defaults`，版本 `0.1.0`。实现仅使用公开 Cordis/DSH 接口；未改 `dsh-model-switch` 运行时代码。

### 4.1 Host 半边

- `inject = ['permissionPresets']`；配置形如 `Config = z.object({ defaultPreset: z.string().default('').volatile() })`（`@deepseek-ai/schemastery`）。空字符串表示跟随官方默认；非空保存所选预设名。
- 配置只持久化在本插件自己的 entry 行（例如 `permission-defaults`），不写 `permission` 行、不复制任何 `presets`。
- 用 `ctx.effect(() => ctx.on('agent/created', handler, { prepend: true }), ...)` 监听；处理逻辑：
  1. 仅真正新建的根会话生效：`source === 'startup' || source === 'clear'`；排除 `seeded`、`resume`、`compact`；若 header 可读，跳过 `origin === 'subagent'` 或正 `delegationDepth` 的委派子会话（避免改变子代理/自动化无人值守策略）；
  2. `desired = config.defaultPreset.get()`，空值直接返回；
  3. 若 `desired` 不在 `ctx.permissionPresets.names`（包含配置预设 + 活跃的官方 `auto`）→ 只 warn 一次并返回，让会话沿官方默认，绝不抛错中断创建；
  4. 若 `ctx.permissionPresets.current(agent.session) === desired` 则跳过；否则 `try { ctx.permissionPresets.set(agent.session, desired) } catch` 仅告警降级。
- 不调用 `remote.settings.mutate('permission', ...)`，不写 `permission.defaultPreset`；不接管 `permissionPresets` 服务本体；不改 `/permission`、输入框权限芯片、官方 auto-review 或 automode 的 gate/classifier。

### 4.2 Client 半边

- 依赖公开客户端服务：`slots`、`configForms`、`locale`、`remote`、`remote.permissionPresets`。
- 通过 `ctx.configForms.get('<自身 entry id>')` 读写本插件 entry 的 `defaultPreset`；通过 `remote.permissionPresets.catalog()` 读取目录；`remote.$on('permission-presets/catalog-changed', refresh)` 订阅权限目录刷新。
- 在 rc4 的通用设置显示槽 `settings.general.group.display.item` 注册 `id: 'permission'`、`priority: -1`、`order: 0` 的行（与官方同 id 但更低优先级，按 rc4 slot 规则遮蔽官方静态默认行）；自定义界面文案/图标可沿用官方或自有 locale。
- 选项直接取 `catalog.options`，不从 `defaultOptions` 取，从而包含：
  - 基础 `read-only` / `workspace-write` / `danger-full-access`；
  - automode bundle 活跃时的 `auto-mode`；
  - 官方 `@deepseek-ai/dsh-experimental-auto-review` 活跃时的 `auto`（显示为自动审查 EXP）；
  - 以后任何插件在 `permission.presets` 中声明的新名字。
- 选择行为：
  - 选择任意模式（包括 `auto`、`auto-mode`）只写本插件自己的 volatile `defaultPreset`；不调用官方 `permission` namespace 写接口；因此不会产生 `permission` 用户覆盖快照；
  - `danger-full-access` 与官方 `auto` 保留风险确认（可复用 `dsh-client-ui-primitives` 的 `RiskConfirmation` 等原生组件）；普通插件预设沿用其自身风险提示；
  - 可选提供「跟随官方默认」= 将自身 `defaultPreset` 清空。
- 状态显示：自身配置非空且该 preset 仍在 `catalog.options` → 显示为当前；自身配置为空或预设已消失（对应插件被停用）→ 显示跟随官方默认并提示不可用；Host 自动回退不崩溃。
- 配置写入后下一个新建会话即时生效（Host 每次读取 volatile `.get()`）；已有/恢复/压缩/seeded 会话保持自己的权限。停用或卸载同伴插件后回到官方默认，且不遗留 `permission` 覆盖。

### 4.3 为什么不用现成插件替代

- `dsh-permission-auto-default` 的思路（volatile 自有配置 + `agent/created` + 公开 set）可借鉴，但范围只到 `auto`，且旧槽/非 auto 写回存在上述限制；
- `@saoutax/dsh-full-access` 的 host pin 思路正确但无默认选择 UI 且改权限芯片；
- 自建同伴插件可保持单一职责、与 automode 源码解耦，且遵循“不改 DSH Core”规则（放在独立插件，不加入 `dsh-model-switch` 冻结产品范围）。

## 5. 官方 automode 启用与生命周期方案（待用户另行执行）

1. 保留官方 `@log.li/dsh-automode@0.18.3` 零改动；不建 fork、不重打包、不改 `node_modules`。
2. 由用户在 plugin manager 重新启用该 bundle；确认 `<DSH_HOME>/profiles/desktop/package.json` 的 `dsh.profile.bundles` 包含它（依赖版本保持 0.18.3）。
3. 启用后、在发任何消息前**完全退出并重启桌面端**（含托盘/后台进程）。
4. 运行纪律：保持启用；需要停用或再次启用时，操作后必须完全退出并重启，再继续使用已有会话。
5. 官方 `auto-mode` 在 bundle 层四档中存在；配合同伴插件即可作为新会话默认。默认或现有会话仍可在输入框/`/permission` 中切换 `Auto mode`。
6. 不改源码的边界：同进程热停用→热重启用后的 `sessionProjections inactive context` 缺陷仍在；本方案以生命周期纪律规避，不声称修复该上游 bug。

## 6. 验证矩阵（已在隔离 rc4 lab 运行通过；真实桌面验收仍待用户安装后执行）

### 6.1 隔离 rc4 lab（虚拟端点、零真实额度）

- lab profile 不写用户层 `permission` 行；bundles 含官方 `dsh-base`、`dsh-web-app`、官方 `dsh-experimental-auto-review`（测 auto 时）、官方 `@log.li/dsh-automode@0.18.3`（最后）及同伴插件目录/本地包；
- `--dump-config`：`permission` 预设由 automode bundle 合成四档；同伴插件配置默认空；
- 用无头浏览器打开设置页：官方权限默认行被同伴行遮蔽，无重复行；选项含基础三档、`auto-mode`、官方 `auto`（保证实验层活跃）；
- 选择 `auto-mode`：只写同伴插件行 `defaultPreset: auto-mode`，profile 无 `- id: permission`；新会话权限投影为 `auto-mode`；虚拟消息正常、无 `sessionProjections` 错误；
- 选择官方 `auto`：profile 仍无 `permission` 行；新会话 preset=`auto`，官方 auto-review 用虚拟审查回放验证；
- 选择内置模式（如 `workspace-write`）：同上无快照；
- 用测试 bundle 加入新预设名（例如 `test-plugin-mode`）：无需改任何配置，同伴设置行自动出现该选项并可设为新会话默认且生效；
- 停用/移除 automode bundle 并重启：原 `auto-mode` 默认自动降级为官方默认，同伴插件只告警不崩溃；UI 显示不可用/可重选；
- 验证 `resume`/`compact`/seeded 会话与委派子会话不被改写；
- 验证官方 stock `permission.defaultPreset` 写入仍会快照（仅对照记录，不使用）；
- automode 启停实验仅在隔离 lab 进行：保留热切换失败证据；验证启用/停用后各自完全重启的正常路径。

### 6.2 桌面落地（待用户批准另行执行）

1. 备份 `cordis.patch.yml`（`.bak-permission-defaults-<时间戳>`）与 `package.json`；记录 SHA-256/行数；
2. 删除用户层 `permission` 行（本次已完成的一部分，落地时保持该状态）；
3. 交付同伴插件 tarball 与 SHA-256；由用户通过 plugin manager 安装/启用（不代装）；并在 plugin manager 启用官方 automode；
4. 用户完全退出并重启桌面；
5. 只读验收：权限设置行显示所有 `catalog.options`；选择所需默认模式只写同伴插件行、无 `permission` 行；新会话实际 preset 与所选一致；普通消息与 automode 正常，无 `sessionProjections` 报错；一个 60s `dsh-od-quota` 周期后用户层 `permission` 未被复活；旧会话/恢复会话未被改写；
6. 回滚：恢复 profile 备份、由用户卸载同伴插件、恢复 automode 原状并完全重启。

## 7. 上游问题记录与边界

1. `dsh-settings.write` 保存 `permission.defaultPreset` 时把非 volatile `presets` 快照写进用户层，建议上游只持久化 volatile 字段/剥离 `presets`；
2. 官方 `catalog.defaultOptions` 不含运行时 `auto`，官方 UI 无法将 Auto review 设为默认（文档有意如此）；同伴插件通过公开 `agent/created`+`set` 扩展新会话选择，不改变官方设置语义；
3. `@log.li/dsh-automode@0.18.3` 的 agent-scope prompt context 闭包捕获插件行 ctx 的热启停缺陷，需上游修复（建议使用活跃注入作用域或插件行生命周期 disposer 清理）；
4. 本轮不改 DSH Core、官方安装文件、`@log.li/dsh-automode` 源码或 `dsh-model-switch` 运行时代码；同伴插件为独立本地包，是否发布 npm 另行决定。
