# 0.3.0-rc.2 兼容声明补录（计划，待用户审阅）

> 状态：**仅计划，未改代码/配置**。发现日期：2026-12-16（每日巡检）。
> 范围：`package.json` 的 `dsh.compatibility.dshReleases` 证据表。

## 一、问题

`package.json#dsh.compatibility.dshReleases` 目前只登记到 `0.3.0-rc.1`：

```json
"dshReleases": { "0.2.2-rc.5": "compatible", "0.3.0-rc.1": "compatible" }
```

但 `0.3.0-rc.2` 已经在 lab 平面验证过（2026-12-14，插件 0.14.0；`docs/dsh-compat-watch.md` 的
2026-12-14 条目与 `docs/compat-watch-state.json` 的 `dsh.verifiedDeclared` 都列有它），且桌面
应用今天实际运行的就是 `0.3.0-rc.2`（插件 0.19.0，`resources/app/dsh/package.json`）。

**影响**：无运行期影响。`allowDshRuntime` 先看开区间下限 `dshRuntime: ">=0.2.0-rc.2"`，
`0.3.0-rc.2` 已被判为 verified、不告警；`dshReleases` 是证据表而非允许列表（见 README 第 237 行附近）。
缺条目只是证据表与 state 的 `verifiedDeclared` 不一致，属于记录缺口。

## 二、拟改动（仅一处）

在 `package.json` 的 `dsh.compatibility.dshReleases` 增加：

```json
"0.3.0-rc.2": "compatible"
```

可选：若 `README.md` / `README.zh.md` 列举了已声明版本，同步补一条（需先确认是否真有清单；没有则不动）。

## 三、明确不做

- 不改 `dshRuntime` 下限、不加版本上界。
- 不改 `blocklist`、不改任何 `src/` 代码。
- 不升版本号、不写 CHANGELOG 版本条目、不打标签（属于证据记录，不是新功能）。

## 四、验收

1. `tests/compatibility.spec.ts` 的「shipped compatibility table」与全量 `pnpm run check` 通过。
2. 读回 `package.json` 合法 JSON，`dshReleases` 含 `0.3.0-rc.2`。
3. `docs/compat-watch-state.json` 的 `verifiedDeclared` 与 `dshReleases` 对齐。

## 五、为何以计划落盘

2026-12-15 用户给定时巡检加的硬约束：巡检不产生代码更改，只能推送文档更新；
需要改代码/配置的问题写成计划等待用户审阅，批准后才可动手。
