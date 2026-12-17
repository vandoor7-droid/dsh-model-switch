# dsh-prime-memory 0.34.0 蒸馏路由未被推送（计划，待审阅）

> 状态：**仅计划，未改代码**。发现日期：2026-12-17（兼容性巡检）。

## 一、实测事实

在隔离 rc3 lab（`D:/dsh-artifacts/rc3-0-lab`，DSH 0.3.0-rc.3 + `dsh-model-switch@0.22.0` + `dsh-prime-memory@0.34.0`，全虚拟端点）：

- memory 行成功挂载；`POST /dsh-memory/rpc/settings-get` → 200，`supported: true`。
- 但返回的 live 设置为空路由：`distillProvider: ""`、`distillModel: ""`、`distillChain: []`、`distillLayerChains.l1/l2/l3` 全为 `[]`。
- 本插件 profile 卡片配置的是 `memoryProvider: apigoto` / `memoryModel: deepseek-flash`（虚拟端点）。

所以：**插件没有把配置的蒸馏路由写进 0.34.0 的 live 设置**。按本仓库巡检口径，这既不能算 0.34.0 已验证，也不能宣称 0.32.2 的结论继续成立。

## 二、待查方向（按证据顺序）

1. `src/prime-memory-compat.ts` 的 `routeOf()` 在无会话、仅部署默认 provider 的启动时刻是否返回空（`no-route`）；若是，属设计选择但会让裸启动看不到推送。
2. 推送端点是否改名：适配器固定 `MEMORY_RPC_PATH = '/dsh-memory/rpc/settings-set'`；0.34.0 的 settings 写入路径与载荷形状（顶层 patch vs `{settings:{...}}`）是否变化。
3. `settings-set` 返回 200 但实际未写入（既有已知陷阱）时需要读回校验；当前适配器已有读回，但需确认读的是同一字段。
4. `isPrimeMemoryRow` 的行识别（包名/row id）在 0.34.0 是否仍匹配，避免 `no-row` 静默跳过。
5. schemastery 双副本（本插件 `~3.18.4` vs rc3 `3.20.1`）是否影响 settings 描述读取。

## 三、拟做的事（批准后才动手）

1. 在 lab 复现并用日志定位是 `no-route`、`live-unavailable` 还是 `live-rejected`；把 `primeMemoryCompatStatus.routeSkipped` 打进 lab 探测输出（只加日志/探测，不改行为）。
2. 若为端点或载荷形状变化：在适配器内做**版本自适应**（先试 0.34.0 形状，失败再退回旧形状），保留读回校验，失败时明确 log 而不是静默。
3. 若为 `routeOf()` 在无会话时为空：让适配器在无会话时也按部署默认 provider 解析组路由（与「记忆蒸馏模型」卡片语义一致），并在无路由时保持「不写」语义。
4. 回归：`tests/prime-memory-route.spec.ts` 全绿；lab 采用矩阵 7 项（激活、push 读回、无静态 pin、settings-set 读回、effectiveCfg 三形态、卡片热切 replays+1、蒸馏请求命中虚拟路由）通过后才把 `docs/compat-watch-state.json` 的 `memory.latestVerified` 写成 0.34.0。
5. 修复涉及 `src/`，必须独立版本（patch 位），走 `pnpm run check` + 无头 lab 闸门后再发版；不与文档推送混在一起。

## 四、不做什么

- 不改桌面 profile，不代装、不代升级。
- 不在本轮巡检里修改任何代码或版本号。
- 不因为 0.32.2 曾经通过就把 0.34.0 记成 verified。
