# dsh-prime-memory 0.34.0 蒸馏路由未被推送（计划，待审阅）

> 状态：**仅计划，未改代码**。发现日期：2026-12-17（兼容性巡检）。

## 一、实测事实

在隔离 rc3 lab（`D:/dsh-artifacts/rc3-0-lab`，DSH 0.3.0-rc.3 + `dsh-model-switch@0.22.0` + `dsh-prime-memory@0.34.0`，全虚拟端点）：

- memory 行成功挂载；`POST /dsh-memory/rpc/settings-get` → 200，`supported: true`。
- 但返回的 live 设置为空路由：`distillProvider: ""`、`distillModel: ""`、`distillChain: []`、`distillLayerChains.l1/l2/l3` 全为 `[]`。
- 本插件 profile 卡片配置的是 `memoryProvider: apigoto` / `memoryModel: deepseek-flash`（虚拟端点）。

所以：**插件没有把配置的蒸馏路由写进 0.34.0 的 live 设置**。按本仓库巡检口径，这既不能算 0.34.0 已验证，也不能宣称 0.32.2 的结论继续成立。

## 二、根因已定位（本轮补测）

适配器读 live 设置用的是**无凭据的回环请求**：`readMemoryLive()` 走 `http://127.0.0.1:<webServer.port>/dsh-memory/rpc/settings-get`，不带 cookie。lab 平面里这个请求返回 **401 unauthorized**（同一请求带会话 cookie 返回 200 且 `supported:true`），于是 `routeSkipped = 'live-unavailable'`，`status.primeMemory = {installed:false, routeSkipped:'live-unavailable', replays:0}`。

同版本组合在**桌面实机是好的**：DSH 0.3.0-rc.2 + 本插件 0.22.0 + prime-memory 0.34.0，profile patch 的 `dsh-memory` 行 `live.distillProvider: magpie`、`live.distillModel: group/free-1m`，`distillLayerChains.l1/l2/l3` 三链同对且 `reasoningEffort: max`，`distillChain: []`，且**没有** `llm:` 静态 pin（patch mtime 2026-12-17T06:17Z）。所以这不是 0.34.0 的回归，而是 lab 平面的回环鉴权差异。

**但暴露了一个真实的健壮性缺口**：`run()` 在 `live === undefined` 时直接 `scheduleRetry(); return`，**不会**继续走后面那条 `forms.update` 文档写路径。也就是说，任何要求回环鉴权的宿主上，本适配器永远推不上去（桌面能成是因为它的回环请求不需要 cookie）。下面第三节第 2 条改为处理这个降级顺序问题。

## 三、待查方向（按证据顺序）

1. `src/prime-memory-compat.ts` 的 `routeOf()` 在无会话、仅部署默认 provider 的启动时刻是否返回空（`no-route`）；若是，属设计选择但会让裸启动看不到推送。
2. 让 `live === undefined` 不再终止本轮：继续尝试 `forms.update` 文档写与（在预算耗尽后）静态 pin，并把 `routeSkipped` 区分成 `live-unauthorized`（401/403）与 `live-absent`（404/无端口），日志说明降级到哪一层。
3. `settings-set` 返回 200 但实际未写入（既有已知陷阱）时需要读回校验；当前适配器已有读回，但需确认读的是同一字段。
4. `isPrimeMemoryRow` 的行识别（包名/row id）在 0.34.0 是否仍匹配，避免 `no-row` 静默跳过。
5. schemastery 双副本（本插件 `~3.18.4` vs rc3 `3.20.1`）是否影响 settings 描述读取。

## 四、拟做的事（批准后才动手）

1. 在 lab 复现并用日志定位是 `no-route`、`live-unavailable` 还是 `live-rejected`；把 `primeMemoryCompatStatus.routeSkipped` 打进 lab 探测输出（只加日志/探测，不改行为）。
2. 若为端点或载荷形状变化：在适配器内做**版本自适应**（先试 0.34.0 形状，失败再退回旧形状），保留读回校验，失败时明确 log 而不是静默。
3. 复核 `pushMemoryRoute` 的 401/403 当前被映射成 `'absent'`，与真正的「端点不存在」混在一起；需要分开处理，避免把鉴权失败当成插件没注册 RPC。
4. lab 侧要能真正验证采用矩阵，需要给 lab 平面的回环请求带上凭据（或在该平面关闭回环鉴权）；这属于夹具改造，不改插件行为。
5. 回归：`tests/prime-memory-route.spec.ts` 全绿；lab 采用矩阵 7 项（激活、push 读回、无静态 pin、settings-set 读回、effectiveCfg 三形态、卡片热切 replays+1、蒸馏请求命中虚拟路由）通过后才把 `docs/compat-watch-state.json` 的 `memory.latestVerified` 写成 0.34.0。
6. 修复涉及 `src/`，必须独立版本（patch 位），走 `pnpm run check` + 无头 lab 闸门后再发版；不与文档推送混在一起。

## 五、不做什么

- 不改桌面 profile，不代装、不代升级。
- 不在本轮巡检里修改任何代码或版本号。
- 不因为 0.32.2 曾经通过就把 0.34.0 记成 verified。
