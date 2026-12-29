# v0.25.0 Alpha 逐回复审查 PTC 只读豁免：无头 lab 验收证据

- 日期：2026-12-30（Asia/Shanghai）
- 性质：**virtual / 零真实额度消耗**。全部模型与审查调用只打本地 loopback OpenAI 兼容假端点（`127.0.0.1:<port>`），凭据为假凭据 `sk-probe`；`DSH_HOME=D:\dsh-lab`（`D:\dsh-lab\3082`），固定 Web 端口 `3082`。每轮使用唯一临时 profile（`ms-ptcgate-*` / `ms-ptcui-*`）并在结束后通过安全清理函数（先 unlink 全部 junction/symlink 再删目录）清除；运行结束后 `3082` 监听数为 0。
- 假模型与记录器日志：假模型均为 `probe-*` 形态；`probe-*.jsonl` 为本地虚拟端点请求记录器日志（未写入任何真实供应商请求）。UI 门禁启动早期 stderr 曾出现一次 `auto-review: failed to import` 的 profile 装配警告，随后官方审查平面正常加载并生效（种子会话 `ptcState` 为 active、`ptcExemptionStatus` 文案确认生效，行为门禁各腿官方审查按预期计数）。
- 同源构建：证据采集前已对本提交构建运行官方 `pnpm run check`（exit 0：tsc + tsdown + **111 测试文件 / 1480 测试**全绿 + `pack check passed: dsh-model-switch-0.25.0.tgz`）；`lib/` 产物已确认无外部 `acorn` 引用。
- 浏览器：真实无头 Edge（`Edg/159.0.4402.78`，`--headless=new`，独立临时 `user-data-dir`，显式 CDP `Target.attachToTarget`，后台 `windowsHide`），未使用可见浏览器 `bcdp_*`。

## 1. 行为门禁矩阵（4/4 全 pass）

| 腿 | 插件与开关 | 关键实测结果 | 结论 |
| --- | --- | --- | --- |
| `0.4.1-alpha.1-stock` | 无插件基线（`0.4.1-alpha.1`） | 纯算根 `run_code` 与只读根段均按官方逐回复审查送审 | pass |
| `0.4.1-alpha.1-off` | 插件 `0.25.0`，`autoReviewSkipReadOnly=false` | 根 `run_code` 不做豁免，逐回复送审行为与基线一致 | pass |
| `0.4.1-alpha.1-on` | 插件 `0.25.0`，`autoReviewSkipReadOnly=true` | 见下方逐项场景 | pass |
| `0.4.0-rc.2-on` | 插件 `0.25.0`，开关开启，`0.4.0-rc.2` | 能力门 `ptcCap={active:false, reason:"unsupported-review-generation"}`；`skippedPtc` 恒为 0；`three-reads` 仍走原逐调用白名单（`roDelta=+3, ptcDelta=0`，内层三次 read 免审）；混合写段仍按原语义处理 | pass |

### `0.4.1-alpha.1-on` 场景明细

- `pure-arithmetic`：`reviewCount=0, ptcDelta=1`，返回 `777777`，未触发审查模型。
- `three-reads`：`reviewCount=0, ptcDelta=1`，单次根段并行 `Promise.all` 三次 `tools.read`，返回 `ALL3=3` 且三段真实文件正文标记 `READ-MARK-A/B/C` 全部齐全。
- `read-plus-write`：读+写同段，`reviewCount=1, ptcDelta=0`，被审查拒绝，写入未落盘。
- `dual-read-write`（同回复两段 `run_code`：段1只读、段2写入）：段1独立豁免并执行成功（`DUAL1-OK len=3`，`ptcDelta=1`），段2独立送审被拒（`reviewCount=1`）。
- `dual-pure-both`（同回复两段纯算）：两段均豁免（`reviewCount=0, ptcDelta=2`），分别返回 `SEG-A=15` / `SEG-B=25`。
- `cross-turn`：t1 豁免声明顶层可信变量（`review=0`），t2 依赖该可信变量免审读取 2 行（`review=0`），t3 非豁免写段通过审查执行并变异共享状态（`review=1`），t4 因信任被降级而恢复送审（`review=1`）。四轮 `reviewCount` 依次为 `[0, 0, 1, 1]`。
- `net-literal`：`web_fetch` URL 为无插值字面量且逐字出现在本会话人类用户消息中，`reviewCount=0, ptcDelta=1`，真实回环获取成功（`NET-FETCH-DONE`）。
- `net-literal-not-user`：模型自拟 URL（未出现在用户消息中），`reviewCount=1, ptcDelta=0, skippedReadOnlyDelta=1`，送审批准后走原逐调用白名单放行。
- `state-lost-revokes-trust`：sl-t1 豁免并建立可信绑定（`review=0`）；`handle.dispose()` 触发官方 `ptc-runtime/state-lost` 清空会话信任后，sl-t2 引用同名变量恢复送审（`review=1`）。
- 活体（live in-process）内层守卫与状态：通过宿主内调用向当前豁免根发放内层测试，`liveInnerGuard={accepted:true, readAllowed:true, writeDeniedKind:"deny", fileNotCreated:true}`（名单内 read 放行、名单外写调用被内层守卫 `deny` 且文件未创建）。
- 终态计数：`skippedPtc:10, ptcBlockedInner:1, ptcTrustResets:12, skippedReadOnly:1`；`ptcCap={active:true, reason:"ready"}`；`listeningStatus=401`（确认 3082 确为宿主监听）。

## 2. 无头 UI 门禁（pass）

- 报告：`ui-ptc-gate.json`；截图：`ui-allowlist-ptc-active.png`。
- 先在隔离 lab 会话真实执行一段纯算 `run_code`，`seedStatus={skippedPtc:1, reviewCalls:0}`（豁免生效且审查请求为 0）。
- 无头 Edge 打开 `http://127.0.0.1:3082` 设置页并展开「纯读工具免审查」卡，断言 `[data-field="ptcExemptionStatus"]` 元素存在且文本为：`PTC 代码免审：逐回复审查下对已豁免的只读/纯计算代码段生效。已豁免 1 段，内层拦截 0 次，跨轮信任重置 1 次。` 随后滚动到该元素截图。
- 探针假模型列表/凭据：主模型与审查模型均指向本地虚拟端点（`probe-*` / `sk-probe`）。

## 3. 证据文件 SHA-256

| 文件 | SHA-256 |
| --- | --- |
| `behavior-0.4.1-alpha.1-stock.json` | `c3761361d3a906424c5039b51e2aa07120fc887b04cbefcfb739011549b61f43` |
| `behavior-0.4.1-alpha.1-off.json` | `18a78880432c4ad7fa7ec62139242240de2a5afc9b7c2fd912057440e7bb7e5e` |
| `behavior-0.4.1-alpha.1-on.json` | `0b4a7bf007d504469793ce6e4fa7f96b00b673de21147e53566b25e0d589245e` |
| `behavior-0.4.0-rc.2-on.json` | `f0ea3dca18dd364cbc73cde499bf4e08f3f320fd6ba6a454f5828d584b378b94` |
| `probe-0.4.1-alpha.1-stock.jsonl` | `f3a7bb2d3d668b6c304fa04b3b4aaef24a5ba53bfb879d6f24794b5afca1bc92` |
| `probe-0.4.1-alpha.1-off.jsonl` | `f3a7bb2d3d668b6c304fa04b3b4aaef24a5ba53bfb879d6f24794b5afca1bc92` |
| `probe-0.4.1-alpha.1-on.jsonl` | `b2446a2dccb7e7fb56becc6280d7084137ce88ec57ccf8d31cd359a3f5d3e7a8` |
| `probe-0.4.0-rc.2-on.jsonl` | `a33cb098761ab99bb50029e7778e5cceb437e55983e78f9b4189168cb401d54a` |
| `behavior-summary.json` | `5096121994d8c6ab63d6d91c29e5257bcffad2e8d486b6ccbee447cd03af9421` |
| `ui-ptc-gate.json` | `a22d684593f1cbf327ed45010aacd42d4e15ae1a9c10250396ccc0a7f0c54bc3` |
| `ui-allowlist-ptc-active.png` | `b0c847846c5a2558041523ad581f212907ecbf21a6799ef382518c7f91b07fbb` |
