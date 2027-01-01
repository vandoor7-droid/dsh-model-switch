# DSH compatibility watch (automation state)

Automated daily check. When the `latest` dist-tag of `@deepseek-ai/dsh` moves,
update this plugin for the new line **without dropping older lines**.

## Baseline

### 2027-01-02 — 0.25.2 / official 0.4.1-alpha.2

The public alpha tag is 0.4.1-alpha.2; latest/next remain 0.4.0-rc.2. Independent Astra review identified a delayed Cordis update completion/rejection reporting bug in the legacy, opt-in adapter helper. The helper now waits for the update and active fiber, without changing official Auto or root PTC review behavior. Exact-host runtime matrix, stable regression, actual headless settings card, full build/1422 tests/pack, and model-seat check passed. Alpha.2 is recorded compatible in the release manifest with the documented root PTC official-review caveat. Evidence and remaining limitations: `docs/evidence/v0.25.2/summary.md`.

### 2026-12-27：v0.24.6 / DSH 0.4.0-rc.1 验收

- 运行时候选 `236c8aa43863cf1922d85c22e1db9e41c9f4982b`；独立云端 106 文件 / 1354 单元用例、打包检查通过。
- 200K 严格虚拟端点：Alpha.1 9/9（6 次摘要），RC.1 9/9（7 次摘要）；实际网络层 `max_completion_tokens` 均为 16384，均 HTTP 200。
- 短窗口严格虚拟端点：Alpha.1 9/9、RC.1 9/9，各 4 次摘要；短模型窗口 16000、摘要模型窗口 200000、摘要预算 2048；所有实际摘要请求均为 2048，自动、手动、切换前压缩与随后短模型一轮均成功。
- Windows 官方 RC.1 实际界面：委托设置的三个卡片隐藏；展开供应商默认组后仍只显示压缩/子代理相关控制；压缩阈值默认预留真实显示 32768。
- 因此登记官方 `0.4.0-rc.1` 为 compatible。Alpha.1 上述结果是定向严格验收，不等于完整兼容认证，不在本次新增 Alpha 兼容键。各测试使用本地假模型端点，0 次真实模型调用；没有改动生产配置。

| Field | Value |
|---|---|
| Last check | 2026-12-18 (Asia/Shanghai) |
| `@deepseek-ai/dsh` dist-tags | `latest` = `0.3.0-rc.3`, `next` = `0.3.0-rc.4`, `alpha` = `0.3.0-alpha.1` |
| Last verified line | `0.3.0-rc.4` (lab plane, plugin 0.22.2) |
| Desktop plane actually runs | `0.3.0-rc.3` (rc.4 pushed, not installed) |
| Plugin version at that check | 0.22.2 |
| Read-only exemption default | **84 entries since 0.4.60** (58 in 0.4.24–0.4.59) |

**Policy since 2026-12-15: `alpha` is an active verification line, not just a signal.** A
new `alpha` gets the same evidence bar as `latest`/`next` — contract diff, model-seat
watch, and a real host run on the lab plane — and the result is recorded in
`docs/compat-watch-state.json` under `alphaLine`. The reason is empirical: `alpha` is
where the family's next breaking change lands first (the 0.2.1 and 0.3.0 lines both
moved on `alpha` before any rc), so treating it as noise means the first rc arrives
unverified. `next` stays a signal until it differs from `latest` by more than a
release candidate’s worth of change.

**Family tag trap (recorded 2026-12-15).** The dist-tags are per package, not per
family: `@deepseek-ai/dsh` had `alpha` = `0.3.0-alpha.1` while
`@deepseek-ai/dsh-timeline` had **`latest` = `0.2.3-alpha.1`** — an *older pre-release*
sitting on `latest`. An install or an alpha check that reads a single package’s tag
mixes versions inside one family. Always pin the whole family by explicit version
when checking alpha, never by tag.

Exception on record: the `0.2.1-rc.3` line was verified at the user's explicit
request while it still sat on `next`. It followed the same evidence bar as a
`latest` move (contract diff + real-host lab run + rc.2 regression), so the line
is listed as verified even though `latest` still points at `0.2.1-rc.2`.

## 2026-12-24 watch — rc.5 patrol, and pure delegation on the alpha line

**基线（2026-12-24）**：npm `@deepseek-ai/dsh` 的 `latest` = `0.3.0-rc.4`、`next` = `0.3.0-rc.5`、`alpha` = `0.4.0-alpha.1`；桌面安装态只读核对仍为 `0.3.0-rc.4`（“已推送更新”不等于已安装，真机结论待用户更新后补）。

**rc.5 静态巡检**：依赖清单 rc.4→rc.5 零增删；前端两包（`dsh-client-ui-conversation` 371 文件、`dsh-client-ui-model-selection` 54 文件）按完整路径比对**零变化**；`dsh-api-session-controller`（236 项）、`dsh-agent-default-model`（18 项）零变化；仅 `dsh-llm`、`dsh-settings` 各有一个实现文件体积变化，与发布说明的 pwsh 改动一致。模型座位协议巡检 `watch-model-seat.mjs --self-test` 全绿，正式运行 **NOT APPLICABLE**（本插件自 `c4b8905` 起不再接管 `conversation.input.model`）。

**rc.5 运行时（隔离 lab，virtual / 零真实额度消耗）**：`0.3.0-rc.5` + 本插件 `0.24.2` + `dsh-prime-memory@0.36.0`，所有供应商指向本地 `route-probe`（假凭据 `PROBE_API_KEY=sk-probe`）。断言：宿主启动、插件 RPC `tools` 有内容、会话往返抵达上游（探针记录 `probe-title` + `probe-main`）、切组后请求落到组指定模型 `probe-alt`、`dsh-prime-memory` 自身 live 段读回 `distillProvider=probe`/`distillModel=probe-memory`（L1/L2/L3 链一致）、设置卡无头渲染（截图 `rc5-settings.png`）。证据：`docs/evidence/delegation-dual-plane.json` 与 `D:/dsh-artifacts/ms-rc5-lab/evidence/`。

**alpha 纯让位（方案 D）**：alpha 的 `ctx.auxiliaryModel` 服务出现后，本插件对命名 / 自动审查 / 时间线报告**整体退出**，不再注册、不再改写、不再有卡片。

- 判据是**服务存在**，不是任务声明：实装槽位行只 `registerPreference(id.slice(16))`，从不声明任务，base+web 平面 `list()` 恒为 0——按“三任务齐全”会让让位永不触发，而那个平面在 alpha 上本来就会崩（复用官方标题调用报 `Cannot read properties of undefined (reading 'resolve')`）。
- 版本分流写在 `cordis.patch.yml`：两条官方行用 `disabled: !!js "!ctx.get('auxiliaryModel')"`，旧版禁用、新版保留启用，不需要运行时改用户 profile。
- 双平面实测：rc.5 平面命名仍走本插件（探针 `probe-title`，零回归）；alpha 平面 `titleRouting.active=false`、时间线改写关闭、零失败，官方行接管命名（探针记录两条同模型请求）。
- 迁移：每行只搬自己那一项（`auxiliary-model-<task>.model`），一次性、失败只记诊断。**边界**：组内 pin 是按组路由语义，官方没有对应概念，搬不过去，升级后需在官方卡重选一次。
- P4：官方 `@deepseek-ai/dsh-timeline` 自带 `reportMaxTokens`（默认 4096，上限 32768），让位不丢输出上限。
- **已知缺口**：官方平面上三张设置卡仍会渲染——客户端设置面注入的是静态 `RUNTIME_CAPABILITIES`，插件 RPC 在该面拿不到 `connectionRpc`，`settings/describe` 的 `model-switch` 快照也不含投影字段（实测缺席）。组件侧 `withheld` 已就绪，等一条客户端真能读到的通道。

## 2026-12-18 watch — `next` moved to `0.3.0-rc.4`; full patrol on the rc.4 plane (desktop still on rc.3)

`@deepseek-ai/dsh` dist-tags read back from the official registry on 2026-12-18: `latest` = **`0.3.0-rc.3`**, `next` = **`0.3.0-rc.4`**, `alpha` = **`0.3.0-alpha.1`**. The user reported the desktop update push, but a read-only check of this machine says the desktop has not moved: `app.asar/package.json` and `app.asar/dsh/package.json` both still report **`0.3.0-rc.3`**, the `app.asar` mtime is 2026-12-16T16:00+08, the running `DeepSeek Harness.exe` started 2026-12-17 17:16, and the updater `pending` directory still holds `deepseek-harness-0.3.0-rc.3-win-x64.exe`. Installing rc.4 stays a user action, so every rc.4 claim below is a lab-plane claim and the rc.4 desktop line remains open.

### Static seam audit, `0.3.0-rc.3` → `0.3.0-rc.4`

Both meta tarballs were packed from the official registry, and for the 28 family packages this plugin touches every file was hashed (`D:/tmp/rc4-audit/compare4.cjs`, report `D:/tmp/rc4-audit/report2.json`). Client bundles rename their hashed chunks per build, so the comparison runs twice: per path, and as a content multiset ignoring `package.json`.

| Result | Packages |
|---|---|
| Only `package.json` differs (version string plus exact family pins) | 19 packages, incl. `dsh-llm`, `dsh-compaction-basic`, `dsh-token-meter`, `dsh-settings`, `dsh-session`, `dsh-session-projection`, `dsh-plan-mode`, `dsh-goal`, `dsh-base`, `dsh-web-app`, `dsh-agent`, `dsh-agent-default-model`, `dsh-client-ui-primitives`, `dsh-plugin-manager` |
| `dsh-timeline/lib/client.js` | one literal inside `Checkpoint.fromTree(...)` moved from `0.3.0-rc.3` to `0.3.0-rc.4`, i.e. the version stamped into an exported checkpoint |
| `dsh-client-modules/lib/index.js` | the release commit constant `4dc8703` → `63fc956` |

The Cordis-side pins are identical across the two metas (`cordis ~4.2.1`, `cordis-plugin-loader ~1.2.1`, `cordis-plugin-include ~1.2.1`, `cordis-plugin-timer ~1.3.1`, `schemastery ~3.20.1`), so no new Cordis surface appears on this line. The model-seat watch run against the rc.4 `dsh-client-ui-model-selection` source reports `NOT APPLICABLE` with the same contract as rc.3 (children `label`/`options`/`pane`, owner `locked`/`dismiss`/`reportFailure`/`openPane`). **Verdict: no seam drift that needs code in this plugin.**

### Isolated rc.4 plane (`D:/dsh-artifacts/rc4-lab`, host 3141, probe 4729)

Fresh `DSH_HOME`, bundled pnpm 11.28.5, `@deepseek-ai/dsh 0.3.0-rc.4` from the official registry, `dsh-model-switch 0.22.2` + `dsh-prime-memory 0.34.0` + `dsh-vision-router 3.6.2`, virtual endpoints only (`PROBE_API_KEY=sk-probe-virtual-0`), headless Edge. Zero real quota.

- Host boots, prints its token, **stderr 0 bytes**, no `incompatible` / `did not activate` line.
- `groups` RPC for a blank session (`provider: ""`, nothing sent) returns `effectiveWindowTokens: 1000000` with `headroomSource: "auto"`: the v0.22.2 deployment-default pricing holds on rc.4 (`evidence/probe-v0222.json`, `pass=true`).
- UI: 新建会话 before any prompt shows 「默认（供应商默认组） 1M」 with an empty composer; 14 rapid real mouse clicks recorded **0** samples without a number; the readout is still 1M after the first virtual message (`evidence/probe-v0222.png`).
- prime-memory adoption matrix, 17/17 true (`evidence/probe-v0221.json`): cookie-less loopback `settings-get` answers 401, the initial route lands through the settings-form fallback (`apigoto/deepseek-flash`), the hot switch to `ark/ark-code-latest` reports `replays: 1` and the distill request reaches the recorder, restore reports `replays: 2`, the three-layer chains plus `distillMaxInputChars: 12345` survive, and no static `llm:` pin is written.
- Release guard on rc.4 (ported `probe-rc4-core.mjs`, `pass=true`, 20 checks): a routes-only group survives
  `release-group` (`kept`, active stays `free-01_1m`) while a pinned group is still `released` (active back to
  empty); the settings page renders with the threshold help copy and **no raw `??`**; the 新建组 entry sits as
  the last list row at the same width (850px), its create panel shows the id hint with 创建/取消, and cancelling
  closes it and restores the entry (`evidence/probe-rc4-core.json`, `probe-rc4-core-panel.png`,
  `probe-rc4-core-create.png`). The probe rewrites `configGroups`/`sessionGroupState`, so the profile patch was
  restored byte-identical from `evidence/probe-rc4-core-before.yml` afterwards.
- `dsh-vision-router 3.6.2` genuinely activates on rc.4: its own diagnostics log records `plugin=3.6.2` with the `contract=batch-attachments` line (`home/logs/vision-router/vision-router.log`). An actual image turn was not exercised, so `visionRouter.latestVerified` stays where it is.

Two plane-fixture facts cost time and belong on record: a fresh home starts with the first-run overlay (探索未至之境, 暂不需要/下一步) and with no workspace state, so a probe has to dismiss the overlay and carry `home/storages/workspace.json` before any composer exists. That was the entire reason the UI leg of the first rc.4 run reported no trigger; it was not an rc.4 problem.

### Still not reproducible in any lab plane: the Plan Review card

To close the long-standing gap the probe drives the real UI: `/plan` toggles plan mode (the 「计划」 chip appears and the composer placeholder becomes 描述你的任务以生成计划) and route-probe replays an `exit_plan_mode` tool call for the session model, which the recorder confirms. No `[data-plan-review-key]` card mounts. The **identical script on the rc.3 plane reproduces the same outcome**, so this is a plane/method limitation rather than an rc.4 regression; the group dropdown stays covered by its component tests only. Logged as an open item in `docs/compat-watch-state.json` under `labRc4.notCovered`.

### Plugin matrix plane (`D:/dsh-artifacts/rc4-lab2`, host 3151)

Separate `DSH_HOME`, profile patch stripped of the core-plugin rows so only the matrix mounts: `dsh-model-switch 0.22.2`, `dsh-od-quota 0.1.6`, `dsh-m 0.13.2`, `dsh-context 0.97.0`, `dsh-plan-strict 0.1.9`, `dsh-browser-cdp 1.33.0`. Clean boot: stderr 0 bytes, no incompatible line. The sidebar renders 模型切换, 上下文洞察, OpenDesign 额度 and 插件市场; `dsh-m` wrote its registry cache (`home/dshm/cache/lab2/host/default.json`, 28,813 bytes) and `dsh-context` created its storage namespace. Limits recorded honestly: the model-switch `tools` RPC still reports 0 rows on these planes (unchanged from rc.2/rc.3), so `bcdp_*` / `dshm_*` tool rows were not read back, and plan-strict / browser-cdp persist nothing until plan-mode or browser use, so their evidence here is install plus clean boot.

### Version drift recorded

npm `latest` for the watched set: `dsh-prime-memory 0.34.0`, `dsh-vision-router 3.6.2`, `dsh-od-quota 0.1.6`, `dsh-m 0.13.2`, `dsh-context 0.97.0`, `dsh-plan-strict 0.1.9`, `dsh-browser-cdp 1.33.0`. The desktop still runs `0.22.1` / `3.6.1` / `0.1.5` / `0.12.30` / `0.95.3` / `1.30.0-compat.1`; upgrading them is the user's call, and the plugin manager reads `registry.npmmirror.com`, which lags until synced (see the release-verification rule in `AGENTS.md`). `package.json#dsh.compatibility.dshReleases` gains `0.3.0-rc.4: compatible` while the declared floor stays `>=0.2.0-rc.2`, so this round is an evidence declaration: no version bump, no publish.

## 2026-12-16 watch — `dsh` tags unchanged; desktop moved to `0.3.0-rc.2`; prime-memory 0.34.0 and vision-router 3.6.2 static audit

`@deepseek-ai/dsh` dist-tags did not move since the 2026-12-15 check: `latest` = `next` =
**`0.3.0-rc.2`** (published 2026-12-14T08:54:51Z), `alpha` = **`0.3.0-alpha.1`** (published
2026-12-11T14:07:07Z). One pass over registry metadata for the 40 official packages this plugin
names in `peerDependencies` (plus `dsh-timeline` and the session-titles bundle) shows the same
contract: every member's `next` is `0.3.0-rc.2` and its `alpha` is `0.3.0-alpha.1`, while each
package's `latest` is its own older pre-release (`dsh-timeline` `0.2.3-alpha.1`, `dsh-agent`
`0.1.0-rc.6`, `dsh-experimental-auto-review` `0.1.6-alpha.1`, `dsh-client-ui-model-selection`
`0.0.1-rc.3`, ...) — the family tag trap is still live; pin every member by explicit version.
`@deepseek-ai/cordis` `latest` is `4.2.1` (published 2026-12-15T16:16:24Z; the plugin peer range
`>=4.0.4 <5.0.0` admits it; the desktop bundle still ships 4.2.0). It is recorded here only — no
host run was taken for it and it is not a DSH host release.

### Desktop plane

The desktop app now runs **`0.3.0-rc.2`** (it was `0.3.0-rc.1` at the last check) with plugin
**`0.19.0`** (`node_modules/dsh-model-switch`), the version in this checkout. Installed watched
packages: `dsh-prime-memory` 0.32.2, `dsh-vision-router` 3.6.1, `dsh-od-quota` 0.1.5.

### Model-seat slot protocol

`node scripts/watch-model-seat.mjs --self-test`: **10/10 green**. `--host` on the desktop
install (`0.3.0-rc.2`): exit 0, **NOT APPLICABLE** — official children
`[label, options, pane]`, owner `[locked, dismiss, reportFailure, openPane]`, rendered
`[label, options, pane]`; this plugin no longer takes over `conversation.input.model` (removed
in c4b8905). Nothing drifted. (A `--host` probe pointed straight at the rc3-lab pnpm store exited
1 with ENOENT because that layout has no top-level
`node_modules/@deepseek-ai/dsh-client-ui-model-selection` link; that is a store-layout artifact,
not a protocol result, so it is not recorded as a seat check.)

### `dsh-prime-memory` — npm `latest` moved 0.32.2 → 0.34.0 (static audit only)

`latest` = **0.34.0** (published 2026-12-15T18:22:01Z; 0.33.0 on 2026-12-15T03:12Z sat between it
and the recorded 0.32.2). Adapter-surface diff of the published tarballs (0.32.2 → 0.34.0):

| seam | result |
|---|---|
| `cordis.patch.yml` | byte-identical |
| `dist/*.js` | only `dist/client.js` changed; `dist/settings.js`, `dist/index.js`, `dist/pipeline/runner.js`, `dist/config.js` and every other dist file are unchanged |
| `package.json` | `version`; `files` gains `bdd`; `scripts` and `devDependencies` for the new BDD gates; `engines.dsh` still `>=0.1.0-rc.2 <0.4.0-0`; runtime dependencies unchanged |
| added files | 259 files, all under `bdd/` (generated shadow mirrors); no new runtime file |

The shipped changelog describes 0.34.0 as the promotion of its rc ladder (BDD shadow mirrors,
anchor gate, test-shadow gates, catalog retry) and states tool contracts and `engines.dsh` are
unchanged. **Runtime verification was not run this round** — the desktop still runs 0.32.2 and
the rc3-lab profile has no prime-memory installed — so `memory.latestVerified` stays 0.32.2;
0.34.0 is recorded as observed, static-only. The static diff implies no adapter change.

### `dsh-vision-router` — npm `latest` moved 3.6.1 → 3.6.2 (static audit only)

`latest` = **3.6.2** (published 2026-12-14T10:50:53Z); desktop still 3.6.1. Diff against 3.6.1:
`cordis.patch.yml` byte-identical; `engines.dsh` (`>=0.2.1-rc.5 <0.3.1-0`) and peer ranges
unchanged; only two files changed — `lib/session-affinity.js` (the opencode.ai gateway allowlist
now requires bare origin `https://opencode.ai` with empty username/password and accepts
`/inference/go` alongside the historical `/zen/go` path) and `package.json` (`puppeteer-core`
pin `^25.16.0` → `^25.19.0`); three docs files were added. There is no change to the row config
schema (`providers[{provider, model, fallbacks}]`) or to the `${provider}-vision` twin naming
the adapter keys on. Recorded static-only: the pre-existing gap stands (the lab plane has never
installed vision-router), so no runtime evidence is claimed.

### Other watched packages

- `dsh-od-quota`: `latest` 0.1.6 unchanged; desktop 0.1.5.
- `@log.li/dsh-automode`: `latest` 0.18.2 (published 2026-12-14T14:38:26Z); frozen since 0.4.59 —
  recorded only, never re-verified.

### Desktop `cordis.patch.yml` (read-only observation)

`%USERPROFILE%/.dsh/profiles/desktop/cordis.patch.yml`: mtime **2026-12-16T04:01:00.040Z**,
26598 bytes, **946 lines**. Read for stat only; the profile was not modified.

### Verdict

No `@deepseek-ai/dsh` dist-tag moved, so no new compatibility line or adapter is triggered.
**Docs-only: `docs/compat-watch-state.json` and this ledger were updated; no plugin source, test,
build artifact, `package.json`, version or tag changed.**

Follow-up found during the watch and left for user review (needs a `package.json` change,
so it is not done here): `docs/plans/2026-12-16-dshreleases-rc2.md` — add `0.3.0-rc.2` to the
`dshReleases` evidence table, which currently stops at `0.3.0-rc.1` while `verifiedDeclared`
already lists rc.2. No runtime effect: the open-ended `dshRuntime` floor already verifies rc.2.

## 2026-12-14 watch — `next` moved to `0.3.0-rc.2`; verified on the lab plane

`@deepseek-ai/dsh` `next` = **`0.3.0-rc.2`** (published 2026-12-14T08:54:51Z). `latest`
did not move, and the desktop plane still runs **`0.3.0-rc.1`**. Under the watch rule a
`next` bump is early signal only, but the user asked for a check, so rc.2 was taken to
the same evidence bar as a `latest` move: contract diff, then a real host run.

### A. Seam diff (rc.1 → rc.2, file level)

rc.2 bumps **90 of its own dependencies** from rc.1 to rc.2 — a uniform family release,
which tells you nothing on its own, so the 19 packages this plugin actually calls into
were fetched and their seam files sha256-compared against the installed rc.1 tree.

| Seam | Result |
|---|---|
| `dsh-llm/src/index.ts` (`prepareCall`, `registration`, `resolveModelInfo`, `registerAdapter`, the one-shot handle check) | byte-identical |
| `dsh-llm/src/call-config.ts` (the five compared fields) | byte-identical |
| `dsh-timeline/src/summary.ts` (`purpose: 'timeline-report'`, `llm.prepareCall`, `record`) | byte-identical |
| `dsh-timeline/src/reports.ts`, `src/delegation.ts` | byte-identical |
| `dsh-goal/src/index.ts` (`@Remote('create')`), `dsh-plan-mode`, `dsh-settings` | byte-identical |
| `dsh-experimental-auto-review/cordis.patch.yml`, `dsh-timeline/cordis.patch.yml` | byte-identical; row ids `auto-review` and `timeline-experimental` unchanged |
| `dsh-client-modules/src/index.ts` | **one comment line** — a doc reference swapped for `scripts/verify-client-route-resolution.ts`. The `entry.disabled` skip that this plugin's Timeline decision rests on is untouched |

No functional drift. Notably `dsh-timeline/src/summary.ts` is unchanged, so the report
redirect shipped in 0.14.0 still sees `purpose`/`sessionId` only at dispatch time and
needs no adaptation on rc.2.

### B. Seat watch

`scripts/watch-model-seat.mjs --self-test`: **10/10 green** (the ledger said 6/6; the
script has since grown four cases, corrected here). The real run was executed against
both hosts: the desktop install (`0.3.0-rc.1`) and a synthetic rc.2 root built from the
fetched tarballs. Both printed the identical protocol shape — children
`[label, options, pane]`, owner `[locked, dismiss, reportFailure, openPane]`, the same
three keys rendered — and both exited 0 with **NOT APPLICABLE** (seat takeover was
removed in c4b8905). Nothing drifted.

### C. Runtime (lab plane, virtual only, zero real quota)

The lab CLI was retargeted to `0.3.0-rc.2` (its `minimumReleaseAgeExclude` list, 380
entries, was rewritten to the new version so the age guard would not silently block the
install), and the profile was pointed at the `0.14.0` artifact.

| # | check | result |
|---|---|---|
| 1 | host on disk is rc.2 | yes — `home/cli/node_modules/@deepseek-ai/dsh/package.json` = `0.3.0-rc.2` |
| 2 | plugin rows mount, none fail | yes — `rowsFailed = []` |
| 3 | full harness (`--full`, 41 assertions) | **pass**, 190.9 s, `hostErrTail` empty |
| 4 | group switcher renders left of the seat | yes — `leftOfSeat`, gap 12, appeared in 1449 ms |
| 5 | model seat aria still official | yes — "选择模型，当前 gpt-6.1-sol，推理等级 Off" |
| 6 | plan document write + direct write path | `planFile.ok` and `planDirectWrite.ok` both true |
| 7 | settings card, catalog, draft survival | `catalogUnavailable = false`, checkbox lock reversible, draft survives reload |
| 8 | restart re-wires without a group re-apply | `restartWire = 1`, `restartGroupWire = 0` |
| 9 | **new in 0.14.0**: Timeline report redirect | yes — 10 conversation calls on `gpt-6.1-sol`, 1 report call on the pinned `mimo-v2.6-flash`; `pass = true` |

Evidence: `D:\dsh-artifacts\rc3-lab\evidence\report-compat-030.json
(`plane = {dsh: 0.3.0-rc.2, plugin: 0.14.0}`, stamp 2026-12-14T11:44:06Z) and
`probe-timeline-pin.json` + `probe-timeline-pin.jsonl` from the same plane.

One harness defect was fixed on the way: `plane.dsh` was a hard-coded
`'0.3.0-rc.1'` literal, so the first rc.2 run wrote evidence claiming rc.1. It now
reads the installed version from disk. The earlier "pass" was still a genuine rc.2 run
(the CLI on disk was rc.2), but the label was lying, which is exactly the kind of
evidence defect worth correcting rather than papering over.

### D. Not verified

- The **desktop** plane is untouched and still on `0.3.0-rc.1`; rc.2 has not been run
  there, and plugin `0.14.0` is not installed on the desktop.
- `dsh-prime-memory` and `dsh-vision-router` peer seams were not re-diffed against rc.2
  in this round; only the 19 packages this plugin calls into directly were.
- `latest` is unchanged, so no release is implied. **Documentation and ledger only — no
  plugin code change, no version bump, no tag.**
## 2026-12-13 watch — no `latest` move; four days backfilled

The scheduled watch had no entry between 2026-12-09 and this round, so this one
records the whole gap. `@deepseek-ai/dsh` `latest` did **not** move
(`0.2.2-rc.5`, `time.modified` 2026-12-12), so no plugin change is implied by the
watch rule. `next` = `0.3.0-rc.1`, `alpha` = `0.3.0-alpha.1` are early signal only.

What the gap hid: the desktop plane already runs **dsh 0.3.0-rc.1**
(`resources/app/dsh/package.json`), which this plugin declares compatible;
`dsh-vision-router` moved `3.6.0` → `3.6.1` (published 2026-12-11) and the desktop
already runs `3.6.1`; `dsh-prime-memory` moved `0.31.5` → `0.32.2` (published
2026-12-13) and the desktop already runs `0.32.2`. Both peer moves are ahead of
the last recorded verification, so this round carries them into the ledger.

Seat watch (`scripts/watch-model-seat.mjs`): `--self-test` passed all ten cases,
then the real run reported **NOT APPLICABLE** — this plugin stopped taking over
`conversation.input.model` in c4b8905 — with the official children
`[label, options, pane]`, owner `[locked, dismiss, reportFailure, openPane]` and
the same three keys rendered, exit 0. Nothing drifted.

Recorded, not actioned: `dsh-od-quota` `latest` `0.1.6` vs desktop `0.1.5`. It is
not a dependency of this plugin. Its 1 s config watch plus one settings write per
poll is what kept the settings page re-rendering; the page now survives that (see
the v0.13.0 entry), so the version gap itself needs nothing.

Pending in this round: the `dsh-prime-memory 0.32.2` adapter-surface diff
(`projectDistillChain`, `settings-get`, `effectiveCfg` pin) and the `3.6.1`
vision-router seam re-read. Both rows still mount and run on the desktop plane,
which is runtime evidence, not a completed static diff.
## 2026-11-23 watch — `latest` moved to `0.2.2-rc.5`, no code change

`latest` moved `0.2.2-rc.1` → `0.2.2-rc.5` (npm `time.modified` 2026-11-22). The line was
already verified on 2026-11-18 at the same evidence bar (the rc.5 section below), so the
move needs no plugin change: `dshReleases` already declares `0.2.2-rc.5: compatible`, and
the desktop plane now runs plugin 0.4.72 on the 0.2.2-rc.5 runtime (installed through the
plugin manager, 2026-11-22).

Early signal: `alpha` = `0.2.3-alpha.2` (the 0.2.3 line started moving, published
2026-11-22). Per the watch rule, `next`/`alpha` are recorded only — no plugin update
until the same change reaches `latest` or the user names the line.

dsh-prime-memory `latest` moved `0.26.63` → `0.26.73` (observed 2026-11-23, not yet
adapter-diffed). The desktop plane already runs **0.26.66** with plugin 0.4.72, and the
distillation calls still fire on the configured group route (`yijia925/glm-5.3-flash`
in `memory.log`, 2026-11-23 — runtime evidence, adapter intact; the aborted calls in the
same log are provider-side aborts, not routing failures). The 0.26.61/0.26.63 precedents
found the seam stable across the 0.26.x line; the 0.26.73 adapter-surface diff is pending
for the next watch round that acts on it. dsh-vision-router `latest` unchanged at 3.4.0.

The daily check is now an actual scheduled task (created 2026-11-23, 09:00 Asia/Shanghai,
`new_once` target in this workspace) instead of the previous manual per-release cadence.

## rc.5 (`0.2.2-rc.5`) verification (2026-11-18)

`latest` stayed at `0.2.2-rc.1`; `0.2.2-rc.5` sat on `next` (rc.4 was never published
separately to this watch — its change is folded into the rc.5 verification) and the
desktop runtime had already updated to it, so the line was verified at the same evidence
bar as a `latest` move (the `0.2.1-rc.3` / rc.2 / rc.3 precedent).

Static diff (rc.3 → rc.5 tarballs): the main package `lib/` is unchanged (docs plus four
upgrade guides — rc.3 renames the DeepSeek refusal code `MALFORMED_RESPONSE` →
`CONTENT_REFUSED`, rc.4 stops pinning `web.searchProvider` in the base composition so
DeepSeek-model searches run the legacy Messages provider); 83 subpackages moved
lockstep. The delegation chain — `dsh-subagent`, `dsh-tool-subagent`,
`dsh-session-title-llm` — changed only `package.json` versions: the flattened
`SubagentActivationSpec`, `interruptByUser`, and the `...request` spread all carry over
byte-identical. This plugin's `src/` has zero references to either error code, and the
search-adapter seam reads/writes the official `searchProvider` field, which a default
change does not break.

dsh-prime-memory 0.26.61 → 0.26.63 in the same run: adapter surface unchanged
(`projectDistillChain` byte-identical, `distill*` key set identical, `dsh.plugin.json`
engines/components identical, `package.json` dsh-field and deps identical,
`cordis.patch.yml` untouched); the 7 changed files are stats/type-level.

Lab evidence (virtual, zero quota; `D:/dsh-artifacts/rc2-diff`, CLI `0.2.2-rc.5`, host
3084, probe 4719, plugin 0.4.65 build, `dsh-prime-memory@0.26.63`): every check green —
all plugin rows active with no incompatible/did-not-activate; `subagents/interruptByUser`
→ `{accepted:true}` (rc.1 name still `not found`); a replayed `subagent` tool call put the
child on `mimo-v2.6-pro` (the configured group pin) while the parent ran `gpt-6.1-sol`;
per-turn title requests on the configured route plus the no-restart hot switch; the
prime-memory adapter push (`installed:true`, route `apigoto/deepseek-flash`),
settings-get read-back, and the memory-log distillation-route line all confirmed.

## rc.3 (`0.2.2-rc.3`) verification (2026-11-14)

`latest` stayed at `0.2.2-rc.1`; `0.2.2-rc.3` sat on `next` with the desktop runtime
already updated to it, so the line was verified at the same evidence bar as a `latest`
move (the `0.2.1-rc.3` / `0.2.2-rc.2` precedent).

Static diff (rc.2 → rc.3 tarballs): the main package `lib/` is unchanged (6 docs files
plus the version bump); 83 subpackages moved lockstep and `dsh-deepseek-chat-import` is
new (unused here). The three packages this plugin's delegation chain touches —
`dsh-subagent`, `dsh-tool-subagent`, `dsh-session-title-llm` — plus `dsh-compaction-basic`
are byte-identical in `lib/` (only `package.json` versions moved), so the flattened
`SubagentActivationSpec` and the `interruptByUser` stop endpoint carry over unchanged.

Lab evidence (virtual, zero quota; `D:/dsh-artifacts/rc2-diff`, CLI upgraded to
`0.2.2-rc.3`, host 3084, probe 4719, plugin 0.4.64 build, `dsh-prime-memory@0.26.37`):
every check green — all plugin rows active with no incompatible/did-not-activate;
`subagents/interruptByUser` → `{accepted:true}` (rc.1 name still `not found`); a replayed
`subagent` tool call put the child on `mimo-v2.6-pro` (the configured group pin) while the
parent ran `gpt-6.1-sol` — the 0.4.64 dual-shape routing works unchanged on rc.3;
per-turn title requests on the configured route plus the no-restart hot switch; and the
prime-memory adapter push (`apigoto/deepseek-flash`), settings-get read-back, and probe
distillation hits all confirmed.

dsh-prime-memory: `latest` unchanged at 0.26.37 (no new version, no `dsh-0.2.2-*` tags,
engines range unchanged). automode: `latest` 0.18.0, still frozen.

## dsh-prime-memory 0.31.5 + dsh-vision-router 3.6.0 check (2026-12-09)

Two upstream releases on the same day. prime-memory `latest` moved 0.31.4 →
**0.31.5** and vision-router 3.5.0 → **3.6.0** (a minor bump; desktop still
3.5.0). dsh unchanged (`latest`/`next` 0.2.2-rc.5, `alpha` 0.2.3-alpha.4 as an
early signal), media-lens 0.3.12 not installed, automode frozen at 0.18.0, desktop
model-switch 0.5.1.

### prime-memory 0.31.5

`cordis.patch.yml` byte-identical; **`projectDistillChain` body byte-identical**;
settings-get/settings-set counts still 8/15, 4/4, 1/1. `effectiveCfg` **changed
this round** — line-by-line it is a pure insertion with zero edits to existing
logic: a new `distillTemperature` runtime override (`config.js` key, -1..2, where
-1 means follow the static `llm.temperature`; -1 rather than 0 is the sentinel
because 0 is a legitimate greedy-decoding value), the early-return guard gained a
`tempOv === null` term (deliberately not `!tempOv`, which would read a real 0 as
"unset"), and the returned `llm` object gained one `temperature` line. Relation
to our pin was checked: `override` (`distillProvider`/`distillModel`) spreads
**before** `temperature` and the keys differ, so neither masks the other, and the
`pinned` check still wins. Also issue #65 shutdown-ordering rework (new
`dist/shutdown.js`, explicit `ShutdownSeq`/`TeardownChain` order, resource release
registered at creation points instead of one unified effect) and a distillation
output-degeneration guard in `llm.js` (non-whitespace ratio < 30%, run repetition
>= 24 chars).

### vision-router 3.6.0

`cordis.patch.yml` **byte-identical**; `engines.dsh` and both peer ranges
unchanged. The `visionProvider`/`visionModel` mention count dropped from 13 to 2 —
**traced to a frontend refactor, not a contract change**: the 11 occurrences in
3.5.0's `lib/client.js` (249 KB → 160 KB) are all local UI helper names
(`visionModelsFor`, `visionProviderVisible`, …) that vanish once 3.6.0 drops its
nine client modules; the configuration entry point `lib/live-model-discovery.js`
(`visionProviderPriority`, `nonEmpty(value?.provider)`) is identical in both.
`settings.get` moved from `index.js` to `lib/client.activation.js` /
`lib/provider-profile-authority.js`, which is module splitting.

### Lab evidence (virtual, zero quota)

D:/dsh-artifacts/rc2-diff, CLI 0.2.2-rc.5, host 3084, probe 4719, plugin 0.5.1,
dsh-prime-memory@0.31.5: both rounds green — stop endpoint accepted, every row
active, no incompatible/did-not-activate; adapter push (installed:true, route
apigoto/deepseek-flash, replays 0); settings-get read back; distillation-route line
matched at 04:04:21; delegation replayed onto mimo-v2.6-pro; per-turn titles and the
hot switch green; model-seat self-test passed; host stderr clean. Extra check: the
probe log holds **zero** distillation requests carrying a `temperature` field,
confirming the default -1 sentinel leaves our request body byte-identical.

**Not verified (pre-existing gap, not new this round):** the lab plane has never
installed `dsh-vision-router`, so 3.6.0's vision routing has static contract
evidence only and no runtime evidence.

No code change; docs-only, pushed to main without a tag.

## dsh-prime-memory 0.31.4 check (2026-12-08)

`latest` moved 0.31.2 → **0.31.4**; 0.31.3 was never published (the registry's
0.31 line is 0.31.0, 0.31.1, 0.31.2, 0.31.4). The desktop still runs 0.31.0. dsh is
unchanged (`latest`/`next` 0.2.2-rc.5; `alpha` 0.2.3-alpha.4 is an early signal only),
vision-router 3.5.0, media-lens 0.3.12 not installed, automode frozen at 0.18.0. The
desktop's model-switch is now **0.5.1**.

Adapter-surface diff: every seam is byte-identical across 0.31.2 → 0.31.4 —
`cordis.patch.yml`, `dist/pipeline/runner.js`, `dist/settings.js`, `dist/index.js`;
settings-get/settings-set counts still 8/15, 4/4, 1/1. The release is issue #64 room
review bookkeeping: a new `patchMetadataQuiet` writes only `metadata_json` and
**deliberately leaves `updated_time` alone** (that column is a `canonicalRecords` hash
field, feeds aging weight and list order, so a bookkeeping write would silently refresh
old memories and break existing snapshot verification), `selectPendingOrphans` now
skips `{skipped, pending, no-candidate}` instead of only `skipped` (pending records were
re-annotated every round, so the queue never converged), `l1.js` no longer parks at the
terminal `no-candidate` state when candidates exist, and the manual rerun gained
`retryNoCandidate`. `dist/client.js` carries the G6 bundle path, a retired-filter UI
tweak and `STAR_VERSION`. None of it reaches our seams, and the direction is more
conservative (hash and aging protection).

Lab evidence (virtual, zero quota; D:/dsh-artifacts/rc2-diff, CLI 0.2.2-rc.5, host 3084,
probe 4719, plugin 0.5.1, dsh-prime-memory@0.31.4): both rounds green — stop endpoint
accepted, every row active, no incompatible/did-not-activate; adapter push
(installed:true, route apigoto/deepseek-flash, replays 0); settings-get read back;
distillation-route line matched at 04:02:51; delegation replayed onto mimo-v2.6-pro;
per-turn titles and the hot switch green; model-seat self-test passed; host stderr
carries no memory or room-review warning. No code change; docs-only, pushed to main
without a tag.

## dsh-prime-memory 0.31.2 check (2026-12-07)

`latest` moved 0.31.0 → **0.31.2** (desktop still 0.31.0, two patches behind). dsh
unchanged (`latest`/`next` 0.2.2-rc.5, `alpha` 0.2.3-alpha.4 as an early signal only),
vision-router 3.5.0, media-lens 0.3.12 not installed, automode frozen at 0.18.0. The
desktop's model-switch is now **0.5.0**.

Adapter-surface diff: every seam is byte-identical across 0.31.0 → 0.31.2 —
`cordis.patch.yml`, `dist/pipeline/runner.js`, `dist/settings.js`, `dist/index.js`; the
settings-get/settings-set reference counts still read 8/15, 4/4, 1/1. 0.31.1 touched
only `dist/client.js`, the bundled card SVG and the README. 0.31.2 brings the memory
graph star view (`@antv/g6` bundled into the client plus ZOOM_BAND/LOD constants and
locale strings) and a `ruminate` result-shape change in `dist/tools/index.js`
(`startedAt` undefined → null, `affected`/`applied` added to room-admin results).
Neither reaches the distillation chain or the settings write path.

Lab evidence (virtual, zero quota; D:/dsh-artifacts/rc2-diff, CLI 0.2.2-rc.5, host 3084,
probe 4719, plugin 0.5.0, dsh-prime-memory@0.31.2): both rounds green — stop endpoint
accepted, every row active, no incompatible/did-not-activate; adapter push
(installed:true, route apigoto/deepseek-flash, replays 0); settings-get read back;
distillation-route line matched at 04:02:53; delegation replayed onto mimo-v2.6-pro;
per-turn titles and the hot switch green; model-seat self-test passed; host stderr
carries no memory warning. No code change; docs-only, pushed to main without a tag.

## dsh-prime-memory 0.31.0 check (2026-12-06)

`latest` moved 0.30.2 → **0.31.0** and the desktop already runs 0.31.0 (a minor
bump, first one since the 0.29 line). dsh is unchanged (`latest`/`next` 0.2.2-rc.5;
`alpha` reached 0.2.3-alpha.4 as an early signal only — the desktop does not run
it). vision-router 3.5.0 on both planes, media-lens 0.3.12 not installed, automode
frozen at 0.18.0.

Adapter-surface diff (0.30.2 → 0.31.0, 15 files): `cordis.patch.yml` is byte-identical.
`dist/pipeline/runner.js` gained four lines that fold `embedRemoteInputType` into the
`embedOverride` decision (whether embeddings go remote) — the **`effectiveCfg` body
stays byte-identical**, `pinned` still short-circuits on `cfg.llm.{provider,model}`.
`dist/settings.js` changed for the first time in this watch, but the only delta is a
new `embedRemoteInputType` field (issue #62, asymmetric-retrieval `input_type`,
coerced to '' for anything outside `query`/`document`); the **`projectDistillChain`
body is byte-identical** and the settings-get/settings-set reference counts still read
8/15, 4/4, 1/1. `stats.js` and `config.js` only add the new field's whitelist gate and
schema (default '' means the request body omits it, so existing requests stay
byte-identical). `client.js` carries locale strings plus one wording change.
New files are the embedding store/source pair, disjoint from our write path.

Lab evidence (virtual, zero quota; D:/dsh-artifacts/rc2-diff, CLI 0.2.2-rc.5, host 3084,
probe 4719, plugin 0.5.0, dsh-prime-memory@0.31.0): both rounds green — stop endpoint
accepted, every row active, no incompatible/did-not-activate; adapter push
(installed:true, route apigoto/deepseek-flash, replays 0); settings-get read back;
distillation-route line matched at 04:03:06; delegation replayed onto mimo-v2.6-pro;
per-turn titles and the hot switch green; model-seat self-test passed; host stderr
carries no memory or embedding warning. No code change; docs-only, pushed to main
without a tag.

## dsh-prime-memory 0.30.2 check (2026-12-05)

`latest` moved 0.29.11 → **0.30.2** across five releases (0.29.12, 0.29.13, 0.30.0,
0.30.1, 0.30.2); the desktop sits on 0.30.1, the adjacent patch. dsh unchanged
(`latest`/`next` 0.2.2-rc.5), vision-router 3.5.0 on both planes, automode frozen at
0.18.0, media-lens 0.3.12 not installed and not an adapted surface.

Adapter-surface diff (0.29.11 → 0.30.2): `cordis.patch.yml` and `dist/settings.js` are
byte-identical. `dist/pipeline/runner.js` changed, but the **`effectiveCfg` function body
is byte-identical** — the static-pin precedence this plugin writes through is untouched;
the edits land in the idle catch-up queue (persistent-exclusion filter), `runPersona`
gaining `sessionId`, and the workspace-identity axis. `dist/client.js` changed but the
settings-get/settings-set reference counts are identical (8/15, 4/4, 1/1).

One new config field: `workspaceIdentity` (issue #52, default `cwd`, opt-in
`git-common`). It sits beside `llm` in the row config; `writeStaticPin`/`clearStaticPin`
only rewrite the `llm:` sub-block, so the axis is preserved. `session-mode-set` and the
`ext-*` endpoints are new but outside our write path.

Lab evidence (virtual, zero quota; D:/dsh-artifacts/rc2-diff, CLI 0.2.2-rc.5, host 3084,
probe 4719, plugin 0.4.85, dsh-prime-memory@0.30.2): both rounds green — stop endpoint
accepted, every plugin row active, no incompatible/did-not-activate; adapter push
(installed:true, route apigoto/deepseek-flash, replays 0); settings-get read back;
distillation-route line matched at 10:08:24; delegation replayed onto mimo-v2.6-pro;
per-turn titles plus the hot switch; host stderr carries no memory warning.

Same release ships the allowlist work: `working_directory` is now released **per call**
(a `cd` argument keeps it reviewed, unreadable arguments fail closed) while the 147-entry
list is unchanged. A 28-plugin audit found 42 read-only tools still uncovered (bcdp 2,
mcp-connector 11, purge-community 29) — recorded, awaiting explicit confirmation.

## dsh-prime-memory 0.29.11 check (2026-12-04)

`latest` moved 0.29.10 → **0.29.11** (desktop on 0.29.10, the adjacent patch; rc tag at
0.29.10-rc.1). dsh unchanged (latest 0.2.2-rc.5, declared since 0.4.66). automode 0.18.0.
The desktop's dsh-vision-router is now **3.5.0** — its five-seam audit was recorded
2026-11-28, so no re-audit needed; the visionRouter adapter's live status remains the
known unverified item. dsh-media-lens 0.3.12 not installed, not an adapted surface.

Adapter-surface diff (0.29.10 → 0.29.11, 7 files): cordis.patch.yml, the pipeline
runner, dist/settings.js, and dist/index.js are byte-identical; declaration faces match;
settings-get/settings-set RPC reference counts identical. The deltas sit in
dist/pipeline/ruminate.js (plus 29 lines: issue #58 root cause B — orphan candidate
pre-annotation must be hung on both the finalize and the light-refresh finish paths, it
was previously inlined only in finalize and never ran), dist/pipeline/relabel.js, and a
single STAR_VERSION line in dist/client.js. All three score zero hits on
distillChain/distillProvider/settings-* keywords.

Lab evidence (virtual, zero quota; D:/dsh-artifacts/rc2-diff, CLI 0.2.2-rc.5, host 3084,
probe 4719, plugin 0.4.84 build, dsh-prime-memory@0.29.11): every check green — stop
endpoint accepted, all plugin rows active, no incompatible/did-not-activate; adapter push
(installed:true, route apigoto/deepseek-flash, replays 0); settings-get read back; the
memory-log distillation-route line matched at 04:04:44; delegation replayed the child onto
mimo-v2.6-pro; per-turn titles and the hot switch green; model-seat self-test passed; host
stderr carries no memory warning. No code change; docs-only, pushed to main without a tag.

## dsh-prime-memory 0.29.10 check (2026-12-03)

`latest` moved 0.29.9 → **0.29.10** (desktop still 0.29.9, the adjacent patch); the rc
tag sits at 0.29.10-rc.1. dsh unchanged (`latest` 0.2.2-rc.5, declared since 0.4.66).
automode 0.18.0. `dsh-vision-router` still 3.5.0 (seam audit 2026-11-28).
`dsh-media-lens` 0.3.11 → 0.3.12 on npm but not installed and not an adapted surface —
recorded, not checked.

Adapter-surface diff (0.29.9 → 0.29.10, 3 files): `cordis.patch.yml`, the pipeline
runner, `dist/settings.js`, and `dist/index.js` are all byte-identical; declaration faces
match; the settings-get/settings-set RPC reference counts are identical. The
`dist/client.js` delta (plus 31 / minus 15) is UI-only — STAR_VERSION bump and a
pill-styled star-ask footer (CSS + copy, zero rpc/settings/distill hits among added
lines). One observational note: settings-get's response now carries `injectBootMode` and
`extractBootMode` (part of the upstream three-state bootMode extension) alongside the
`distillChain` / `distillProvider` fields this plugin writes — disjoint keys, and the
round-trip stayed consistent.

Lab evidence (virtual, zero quota; D:/dsh-artifacts/rc2-diff, CLI 0.2.2-rc.5, host 3084,
probe 4719, plugin 0.4.84 build, dsh-prime-memory@0.29.10): every check green — all plugin
rows active (including model-switch-vision-router-compat), no
incompatible/did-not-activate, no memory warning in the host stderr; adapter push
(installed:true, route apigoto/deepseek-flash, replays 0); settings-get read back; the
memory-log distillation-route line matched at 04:07:46; delegation replayed the child onto
mimo-v2.6-pro; per-turn titles and the hot switch green; model-seat self-test passed. No
code change; docs-only, pushed to main without a tag.

## dsh-prime-memory 0.29.9 check (2026-12-02)

`latest` moved 0.29.8 → **0.29.9** with the desktop already on it; the `rc` tag became
0.29.9-rc.1 (early signal). dsh unchanged (`latest` 0.2.2-rc.5, declared since 0.4.66;
`alpha` 0.2.3-alpha.3). automode 0.18.0, frozen. `dsh-vision-router` has no newer
release than 3.5.0 (seam audit 2026-11-28). `dsh-media-lens` moved 0.3.9 → 0.3.11 but
is not installed and not an adapted surface (allowlist tool-source annotation only;
media_read_* names unchanged) — recorded, not checked.

Adapter-surface diff (0.29.8 → 0.29.9, 3 files): `cordis.patch.yml`,
`dist/pipeline/runner.js`, `dist/settings.js`, and `dist/index.js` are all
byte-identical; the declaration faces match; the settings-get/settings-set RPC
reference counts are identical. The `dist/client.js` delta (plus 69 / minus 39 lines)
was line-screened and is UI-only: the star-ask copy's STAR_VERSION constant and the
STAR_SUPPORT_KEY / STAR_DISMISS_KEY localStorage flags for the feedback card — no rpc,
distill, or settings behaviour touched.

Lab evidence (virtual, zero quota; D:/dsh-artifacts/rc2-diff, CLI 0.2.2-rc.5, host
3084, probe 4719, plugin 0.4.84 build, dsh-prime-memory@0.29.9 — desktop build): every
check green — include:dsh-memory active, no incompatible/did-not-activate; adapter push
(installed:true, route apigoto/deepseek-flash, replays 0); settings-get read back;
memory-log distillation-route line matched at 04:05:50; delegation replayed the child
onto mimo-v2.6-pro; per-turn titles and the hot switch green; model-seat self-test
passed; host stderr carries no memory warning. No code change; docs-only, pushed to main
without a tag.

## dsh-prime-memory 0.29.8 check (2026-11-29)

`latest` moved 0.29.5 → **0.29.8** in three steps (the desktop sits on 0.29.6, an
intermediate build); the lab target was the npm `latest` 0.29.8 because each step is a
pure increment and the last one is what an ordinary install gets. dsh unchanged
(`latest` 0.2.2-rc.5, declared since 0.4.66; `alpha` 0.2.3-alpha.3 is early signal
only). automode 0.18.0, still frozen. `dsh-vision-router` has no newer release than
3.5.0 (its seam audit is recorded above, 2026-11-28); `dsh-media-lens` is not installed
on the desktop.

Adapter-surface diff (0.29.5 → 0.29.8): `cordis.patch.yml`, `dist/pipeline/runner.js`,
`dist/settings.js`, and `dist/client.js` are all byte-identical across the three steps;
the declaration faces (engines, components, dsh-field, dependencies) match; and the
settings-get/settings-set RPC reference counts are identical. Per step: 0.29.6 adds a
`dist/audit/` persona-leak guardrail set (report-only, zero-LLM, timer-gated — the
`persona-scrub` module touches neither `distill` nor the settings RPCs); 0.29.7 changes
only `util/lock.js`; 0.29.8 only `llm.js`. The one `dist/index.js` delta is the
`registerPersonaAuditTimer` mount call. Nothing on this plugin's four read/write seams.

Lab evidence (virtual, zero quota; `D:/dsh-artifacts/rc2-diff`, CLI `0.2.2-rc.5`, host
3084, probe 4719, plugin 0.4.84 build, `dsh-prime-memory@0.29.8`): every check green —
`include:dsh-memory` active, no incompatible/did-not-activate; the adapter push landed
(`installed:true`, route `apigoto/deepseek-flash`, replays 0); settings-get read the pair
back; the memory log's distillation-route line matched; a replayed `subagent` tool call
put the child on `mimo-v2.6-pro`; per-turn titles and the no-restart hot switch stayed
green; the model-seat self-test passed. The persona-audit timer's first run is five
minutes after boot, past this lab window, so its absence from the log is expected — its
registration produced no error and the host stderr carries no memory/audit warning. No
code change; docs-only, pushed to main without a tag.

## dsh-prime-memory 0.29.5 + dsh-vision-router 3.5.0 check (2026-11-28)

`latest` moved 0.29.4 → **0.29.5** with the desktop already on it. dsh and automode
unchanged. `dsh-vision-router` published **3.5.0** (the desktop still runs 3.4.0, the
verified baseline); `dsh-media-lens` was uninstalled from the desktop (not an adapted
surface — no impact).

prime-memory 0.29.4 → 0.29.5 (7 files): `cordis.patch.yml`, `dist/pipeline/runner.js`,
and `dist/settings.js` are byte-identical; the `dist/index.js` delta is a fileLogger
effect cleanup (beforeExit listener leak fix, issue #51 — host lifecycle layer); the
declaration faces match and the RPC reference counts are identical. Lab evidence
(virtual, zero quota; `D:/dsh-artifacts/rc2-diff`, CLI `0.2.2-rc.5`, host 3084, probe
4719, plugin 0.4.84 build, `dsh-prime-memory@0.29.5`): every check green — rows active,
adapter push landed (`apigoto/deepseek-flash`), settings-get read back, the
distillation-route line matched, delegation routing hit the configured pair, per-turn
titles and the hot switch stayed green, model-seat self-test passed. No code change;
docs-only, pushed to main without a tag.

dsh-vision-router 3.4.0 → 3.5.0 (static audit — the desktop has not installed 3.5.0):
all five adapter seams unchanged — patch row id/name (`vision-router` /
`dsh-vision-router`), the `providers` Config schema shape (`{provider, model,
fallbacks[]}`), the mirrored runtime caps (32 rows / 512 id chars), the exported
name/inject surface, and the dsh support-window range (`>=0.2.1-rc.5 <0.3.0-0`,
covering rc.5; exactVerified gained 0.2.2-rc.4). The 46+37 file delta is the plugin's
own OCR/native-runtime/doctor work. Updating to 3.5.0 carries no adapter risk; the
adapter's live status on the desktop (3.4.0) remains a separately known unverified
item (the lab profile does not mount vision-router).

## Subagent vision-mode inheritance and the master-switch observation (2026-11-28)

A desktop-side investigation closed today, recorded because it walks the same
twin/delegation surfaces this watch tracks. dsh-vision-router 3.4.0 inherits a
subagent's session vision mode at the `agent/created` boundary
(`session-vision-delegation-boundary.js` -> `materializeDelegatedSessionVisionPolicy`):
the parent's enabled bit is copied once into the child (source `delegation`;
later parent changes do not retroact), and `resolveSessionVisionPolicy` keeps
the `vision_*` tools mounted even for NATIVE multimodal seats ("Keep Vision
Router tools available"), so a delegated child always carried the vision tool
surface.

Observed symptom: a multimodal child still called the vision plugin's tools
instead of reading images natively with `read_image`. Attribution: behavioral
guiding, not capability — the tool surface plus the `vision_bootstrap` /
`vision_describe` description wording steers the model, and the child's images
are never rewritten (a TEXT_ONLY rewrite was the other candidate and is
excluded). The 0.4.69 twin-group merge is unrelated: it only normalizes group
keys (a session on the `${provider}-vision` twin reads the base provider's
group, which is the declared design) and never touches the delegation, the
tool surface, or any group field value.

Live verification (2026-11-28, desktop, one read-only probe, user-authorized):
with the subagent model's vision master switch off, a fresh child spawned
unnamed (default group pin) reported zero `vision_*` tools on its tool surface,
then read `docs/screenshots/settings-subagent.png` (png 797x802) with
`read_image` in a single call and described its UI details first-hand — the
NATIVE seat saw the untouched image; call sequence `run_code` -> `read_image`,
no retry, no file writes. Resolution: the master switch stays off; the native
`read_image` path covers multimodal children. Known trade-offs, by design:
newly assembled sessions (all children included) lose the whole `vision_*`
family including the toolbox members (`vision_ocr`, `vision_present`,
`vision_pixel_diff`, `vision_html_screenshot`); existing sessions keep their
startup tool snapshot; the native image path is unaffected. The
`tool-allowlist` soft-guiding annotation was evaluated and declined —
docs-only, no code change.
## dsh-prime-memory 0.29.4 check (2026-11-27)

`latest` moved 0.29.1 → **0.29.4** with the desktop plane already on it. dsh unchanged
(`latest` 0.2.2-rc.5, declared since 0.4.66; `alpha` 0.2.3-alpha.2 early signal only).
The adapted vision plugin `dsh-vision-router` is unchanged (npm 3.4.0 = desktop 3.4.0).
`dsh-media-lens` moved 0.3.5 → 0.3.9 (desktop too) but is not an adapted surface: its
only contact with this plugin is the tool-allowlist source annotation, and the
`media_read_*` tool names are unchanged — no impact, no check needed.

Adapter-surface diff (0.29.1 → 0.29.4: 11 files + README screenshot swaps; cross-checked
0.29.0 → 0.29.4): `cordis.patch.yml`, `dist/pipeline/runner.js` (effectiveCfg static-pin
precedence), `dist/settings.js` (projectDistillChain), and `dist/index.js` are all
byte-identical; the declaration faces match; the settings-get/set RPC reference counts
are identical; the `dist/client.js` delta is multilingual star-ask copy only. Nothing on
this plugin's four read/write seams.

Lab evidence (virtual, zero quota; `D:/dsh-artifacts/rc2-diff`, CLI `0.2.2-rc.5`, host
3084, probe 4719, plugin 0.4.84 build, `dsh-prime-memory@0.29.4`): every check green —
`include:dsh-memory` active, no incompatible/did-not-activate, no memory errors; the
adapter push landed (`installed:true`, route `apigoto/deepseek-flash`, replays 0);
settings-get read the pair back; the memory-log distillation-route line matched; a
replayed `subagent` tool call put the child on `mimo-v2.6-pro`; per-turn titles and the
no-restart hot switch stayed green; the model-seat slot-protocol self-test passed. No
code change; docs-only, pushed to main without a tag.

## dsh-prime-memory 0.29.0 / 0.29.1 check (2026-11-26)

`latest` moved 0.27.8 → **0.29.1** (the 0.28.x line never hit `latest`; `rc` sits at
0.28.1-rc.5). The desktop plane had installed **0.29.0**, so that exact build was the
lab target with 0.29.1 covered by static diff. dsh itself is unchanged (`latest` still
0.2.2-rc.5, declared since 0.4.66; `alpha` 0.2.3-alpha.2 is early signal only). Vision
plugins unchanged (dsh-media-lens 0.3.5, dsh-vision-router 3.4.0, both matching the
desktop). automode 0.18.0, still frozen.

Adapter-surface diff (0.27.8 → 0.29.0 → 0.29.1): `cordis.patch.yml` and
`dist/pipeline/runner.js` (the `effectiveCfg` static-pin precedence) are byte-identical
across all three; `projectDistillChain` identical with the same `distill*` key set; the
declaration faces (`dsh.plugin.json` engines/components, `package.json` dsh-field and
pluginDependencies) are identical; the settings-get/settings-set RPC registrations keep
their counts — the two new references are prime-memory's own capture/distill master
toggle (`{ capture: v, distill: v }` on settings-set, a different field on the same
endpoint) and a code comment. 0.29.0 adds a `store/boot-mode` module; 0.29.1 changes
only star-ask UI copy and a bundled g6 path. None of it touches this plugin's four
read/write seams.

Lab evidence (virtual, zero quota; `D:/dsh-artifacts/rc2-diff`, CLI `0.2.2-rc.5`, host
3084, probe 4719, plugin 0.4.84 build, `dsh-prime-memory@0.29.0` — the desktop build):
every check green — `include:dsh-memory` active, no incompatible/did-not-activate, no
memory errors in the host log; the adapter push landed (`installed:true`, route
`apigoto/deepseek-flash`, replays 0); settings-get read the configured pair back; the
memory log's distillation-route line matched; a replayed `subagent` tool call put the
child on `mimo-v2.6-pro` (delegation routing intact); per-turn titles and the
no-restart hot switch stayed green; the model-seat slot-protocol self-test passed
before the run. No code change needed; docs-only per the release policy, pushed to
main without a tag.

## dsh-prime-memory 0.27.8 check (2026-11-25)

`latest` jumped 0.26.63 → **0.27.8** (a minor-line jump; the dsh-* dist-tags all moved to
0.27.8 as well) and the desktop plane had already installed 0.27.8 alongside plugin
0.4.84 on the 0.2.2-rc.5 runtime. dsh itself moved `latest` to `0.2.2-rc.5` (the line
0.4.66 already declares) with `alpha` at 0.2.3-alpha.2 — early signal only, no action.
Vision plugins: `dsh-media-lens` npm 0.3.5 = desktop 0.3.5 and `dsh-vision-router` npm
3.4.0 = desktop 3.4.0 — both unchanged, nothing to check.

Adapter-surface diff (0.26.63 → 0.27.8 tarballs): `cordis.patch.yml` unchanged (the
`dsh-memory` row shape is intact); `dist/pipeline/runner.js` unchanged — `effectiveCfg`
and the static-pin precedence our `clearStaticPin` relies on carry over byte-identical;
`projectDistillChain` is byte-identical with the same `distill*` key set; the
settings-get/settings-set RPC registrations live in the same file set with the same
counts (one extra settings-set *call site* in client.js — the new bootMode toggle, a
different field on the same endpoint we never touch); `dsh.plugin.json` differs only in
version; `package.json` adds the `locale/` export and directory (additive). The type
contract is purely additive: a `bootMode: 'on' | 'off' | 'last'` startup latch, DRSC
health-state names, and schema-version fields — none on our seam. The 36 changed + 15
added files are graph/store/locale work.

Lab evidence (virtual, zero quota; `D:/dsh-artifacts/rc2-diff`, CLI `0.2.2-rc.5`, host
3084, probe 4719, plugin 0.4.84 build, `dsh-prime-memory@0.27.8`): every check green —
`include:dsh-memory` active with no incompatible/did-not-activate and no memory errors
in the host log; the adapter push landed (`installed:true`, route `apigoto/deepseek-flash`,
replays 0); `/dsh-memory/rpc/settings-get` read the configured pair back; the memory
log's distillation-route line matched; a replayed `subagent` tool call put the child on
`mimo-v2.6-pro` (delegation routing intact); per-turn titles and the no-restart hot
switch stayed green. The model-seat slot-protocol watch self-test passed before the run.
No code change needed; docs-only per the release policy, pushed to main without a tag.

## dsh-prime-memory 0.26.61 check (2026-11-17)

`latest` jumped 0.26.37 → **0.26.61** (24 releases; the dsh-* dist-tags now all sit at
0.26.41, `dsh-0.2.1-rc.5` included) and `engines.dsh` widened to `>=0.1.0-rc.2 <0.3.0-0`,
still covering every line this plugin declares. The desktop plane had already installed
0.26.61 alongside plugin 0.4.65 on the rc.3 runtime.

Adapter-surface diff (0.26.37 → 0.26.61 tarballs): `cordis.patch.yml` unchanged (the
`dsh-memory` row and its config shape are intact); `package.json`'s `dsh` field —
bundle patch, client inject, `pluginDependencies: [dsh-reference-session-collector]` —
identical; `projectDistillChain` and `effectiveCfg` are byte-identical, so the
distillChain projection and the static-pin precedence our `clearStaticPin` relies on
carry over unchanged; the settings-get/settings-set RPC registrations live in the same
file set with the same `distill*` field keys. The 75 changed + 57 added files are the
new ext-memory module, graph/hooks/pipeline enhancements — none on our seam.

Lab evidence (virtual, zero quota; same `D:/dsh-artifacts/rc2-diff` host 3084 / probe
4719, DSH `0.2.2-rc.3`, plugin 0.4.65 build, `dsh-prime-memory@0.26.61`): every check
green — `include:dsh-memory` active with no incompatible/did-not-activate; the adapter
push landed (`installed:true`, route `apigoto/deepseek-flash`, replays 0);
`/dsh-memory/rpc/settings-get` read the configured pair back; the memory log's
distillation-route line matched; and the rest of the suite (stop endpoint, per-turn
titles, hot switch) stayed green. No code change needed; docs-only per the release
policy, pushed to main without a tag.

## rc.2 (`0.2.2-rc.2`) verification (2026-11-12)

`latest` stayed at `0.2.2-rc.1`; `0.2.2-rc.2` sat on `next` and the desktop
runtime had already updated to it, so the line was verified at the same evidence
bar as a `latest` move (the `0.2.1-rc.3` precedent). Full-lockstep release: 81
subpackages moved to `0.2.2-rc.2`, `dsh-cua-bundle` was added, and
`dsh-experimental-agent-team-profile` was dropped from the main package's
dependencies (a Teams deployment that still needs it installs it separately).

Static diff of the packages this plugin imports (rc.1 → rc.2 tarballs):
`dsh-launch-environment` and `dsh-session-title-llm` are byte-identical in
`lib/`; `dsh-session-projection` changed a doc comment only;
`dsh-compaction-basic` is an internal `LlmError.fromFailure` refactor;
`dsh-subagent` renamed the Remote stop endpoint `interruptByParent` →
`interruptByUser` (1-arg, Gateway-authorized on the target session) and
**flattened `SubagentActivationSpec`** — the `SubagentStartRequest` fields moved
onto the spec itself (`...request` in `dsh-tool-subagent`), with no nested
`request` field anymore.

The flattened spec broke 0.4.63's delegation routing: the wrapper read
`spec.request`, saw `undefined`, and passed the spawn through, so children fell
back to the parent session model. Fixed in 0.4.64 by accepting both shapes
(`routedSpecOf` in `src/subagent-runtime.ts`); the stop surface was never touched
and kept working through the official rename.

Lab evidence (virtual, zero quota; `D:/dsh-artifacts/rc2-diff`, host 3084, probe
4719, plugin 0.4.64 build, `dsh-prime-memory@0.26.37` +
`dsh-reference-session-collector@0.2.8`):

- every plugin row active, no incompatible/did-not-activate diagnostic;
  `session/create` passes rc.2's new never-started preset validation once the
  referenced tool rows resolve;
- `subagents/interruptByUser` → `{accepted:true}` (the rc.2 UI stop call); the
  rc.1 name `interruptByParent` answers `not found` (rename confirmed upstream);
- replayed `subagent` tool call: probe recorded `gpt-6.1-sol` (parent) →
  `mimo-v2.6-pro` (child, the configured provider-group pin) → `gpt-6.1-sol`
  (parent resume); a diagnostic row confirmed the injected agentOptions were
  `apigoto/mimo-v2.6-pro/high`;
- rc.1 regression with the same build: nested-shape delegation still hits
  `mimo-v2.6-pro`;
- session titles: per-turn naming requests on the configured route, and moving
  the apigoto group's title pin to `mimo-v2.6-pro` switched the next title
  request without a restart (the all-prompts cadence chain —
  `dsh-session-title` host service plus `dsh-session-title-all-prompts-llm` —
  is byte-identical between rc.1 and rc.2);
- prime-memory 0.26.37: adapter push landed (`installed:true`, route
  `apigoto/deepseek-flash`), `/dsh-memory/rpc/settings-get` read the pair back,
  the memory log's distillation-route line matched, and distillation requests
  hit the probe.

dsh-prime-memory watch (same run): `latest` stayed 0.26.37; the dsh-* dist-tags
were refreshed upstream (0.26.37 across the 0.1.x–0.2.1-rc.4 range,
`dsh-0.2.1-rc.5` → 0.26.35) with still no `dsh-0.2.2-*` tag, and
`engines.dsh` widened from an exact-version enum (0.26.24, capped at
`0.2.1-rc.5`) to the range `>=0.1.1-rc.2 <0.3.0` — that range is what makes
0.26.37 activate on rc.1/rc.2 hosts. The desktop plane had already been running
0.26.37 on the rc.2 runtime (memory.log active, distillation route live) before
this lab. One upstream note: 0.26.37 logs "settings 服务无可用的
register/installSection API,记忆模式开关降级为恒开" on rc.2 — its memory-mode
toggle section cannot register, so the mode stays always-on; unrelated to this
plugin's settings-forms writes, which the lab verified keep round-tripping.

## dsh-vision-router watch (from 2026-11-20)

The vision-router adapter shipped with 0.4.69. Watched because two of its
conventions are load-bearing for this plugin:

- the `vision-router` row config shape (`providers[{provider, model, fallbacks}]`,
  declared in its Config schema) is what the adapter writes through ConfigEditor;
- the twin-route naming ${provider}-vision is what the provider-group merge
  keys on — if the plugin renames twins, groups simply stop folding (visible,
  not silent) and this plugin needs a matching update.

Baseline at adoption: 3.4.0 (desktop-installed). The runtime caps are mirrored
in `src/vision-router-route.ts` (row limit 32, identifier budget 512). The
daily watch records `latest`; a move needs an adapter-surface diff (row
config schema plus twin naming) and a lab run before a version is marked
verified.

## rc.1 (`0.2.2-rc.1`) partial verification (2026-11-07)

`latest` moved to `0.2.2-rc.1` (`next` also `0.2.2-rc.1`, `alpha` `0.2.2-alpha.3`).
A real-host lab run against `@deepseek-ai/dsh@0.2.2-rc.1` with this build
(`D:/dsh-artifacts/rc1-diff/home-next`, port 3084, `tools/route-probe.mjs` on
4719) verified:

- the shipped `subagents` Remote surface still resolves: the composer stop call
  `subagents/interruptByParent` answered `{accepted:true}` where the replaced
  runtime previously failed with `gateway/definition-unavailable … strict
  definition was withdrawn`;
- a replayed `subagent` tool call produced a child LLM request on the configured
  subagent route (`apigoto/mimo-v2.6-pro`, the provider-group pin) while the
  parent ran on `gpt-6.1-sol`; the official runtime started the child;
- with the experimental Agent Teams bundle mounted, replayed `spawn_teammate`
  calls (`context: fresh` and `context: fork`) produced the same routed child
  request, so Team member creation still goes through the preserved official
  runtime and inherits the Model Switch route;
- the session-title row activates and every human message produces a title
  request on the configured Model Switch title route (probe alternated
  `gpt-6.1-sol` for the turn and `mimo-v2.6-flash` for naming). Moving that
  session provider group's title pin through `settings/update` changed the next
  title request to `mimo-v2.6-pro` without a restart (flat-only changes
  deliberately lose to a saved group pin).

Not yet verified on rc.1, so **no compatibility declaration is added** and the
baseline stays at `0.2.1-rc.5`:

- Team `interrupt_agent` on a running teammate and goal-round waiting (the
  composer's `subagents/interruptByParent` stop path is verified above);
- ~~the Plan Review picker visually in a real browser~~ **verified**: the shared
  ComposerPicker portal (same component and hook as the plan-review card) was
  opened via the composer model chip in headless Edge at 1300x626 — the menu
  portals to document.body, position:fixed, right-aligned to the trigger
  (0px delta), placed above, fully inside the viewport, with correct CSS
  variables (--dsh-menu-top/right/max-height). Screenshot:
  D:/dsh-artifacts/subagent-route-stop/lab/picker-menu.png

Publishing stays frozen until the user's explicit "发布并推送"; this section is
evidence only.

## rc.3 change surface (2026-10-24)

Compared `dsh-v0.2.1-rc.2...dsh-v0.2.1-rc.3` (300 files). Everything this plugin
imports stayed additive:

| Area | rc.2 → rc.3 | Impact |
|---|---|---|
| `client/ui-conversation` | adds `conversation.session.header.views.actions` and header `entryPins`/`entryActions`/`setPinned`; `conversation.composer` chain and `ComposerChainProps` unchanged | none |
| `client/ui-conversation` input | `DraftInitializationOptions` gains `whenDraftExists`; `requestDraftInitialization` treats `clearPreviousDraft` as `replace` (compatible) | none (this plugin never calls it) |
| `client/ui-user-questions` | version + comment only | none |
| `client/ui-primitives` | adds `IconAppsAddOutline*` | none |
| `experimental-auto-review`, `core/tools`, `core/session`, `api/*` | version bumps only | none |
| new "More" menus (sidebar / conversation / right sidebar) | new slots, additive | settings section and cards still render (lab checked) |

Lab evidence (2026-10-24): rc.3 host `3083` (`@deepseek-ai/dsh@0.2.1-rc.3`,
separate `~/.dsh-lab3` home) with the shipped 0.4.41 artifact — mounts without an
unverified-runtime warning, 58-entry default allowlist renders and restores, the
skip counter reaches 3 on `read`/`glob` under the auto preset while a `write`
leaves it at 3, the plan card's "discuss" ends the turn as `aborted` while its
"confirm" path runs the approved plan to `completed` (the written file held the
planned content), the model picker lists all 15 configured models and selecting
`deepseek-flash` (apigoto) records `model/selection` and answers as that model,
and a draft survives a session switch. Same artifact on rc.2 host `3082`: skip
counter 2 on `glob`/`read`, discuss ends as `aborted`, and the same
`deepseek-flash` switch lands (15 models listed, `model/selection` written, reply
from that model) — card and picker behaviour is identical across the two lines.

## Third-party auto-mode coexistence (v0.4.42) — frozen in 0.4.59

> **2026-10-31 用户决定冻结**：自 0.4.59 起本插件不再支持 `@log.li/dsh-automode`，
> `model-switch-automode-compat` 行已从 `cordis.patch.yml` 移除，`src/automode-compat.ts`
> 标注 `@deprecated`（保留一版可回退，下个大版本删除）。本节保留为历史记录；后续巡检
> 不再验证该适配，也不为 automode 的新版本做适配。宿主自带的 `auto` 档位（由
> `@deepseek-ai/dsh-experimental-auto-review` 注册）不受影响。

`@log.li/dsh-automode` (0.17.0) has no public seam for an outside route or tool
list: its classifier route and its pure-read allowance are read from its own row
config (`resolveRoute(agent, config.classifier.provider, config.classifier.model)`
in `src/classifier.ts`, `config.readOnlyTools.includes(name)` in
`src/pre-execute.ts`). The `model-switch-automode-compat` row therefore rewrites
that row's **live** `entry.options.config` from the `loader/patch-context`
waterfall, before the loader mounts it:

- `classifier.provider/model` ← this plugin's Auto-review route, only while the
  row leaves both empty (either half set counts as user intent);
- `readOnlyTools` ← union of the row's list and this plugin's allowlist, only
  while the pure-read switch is on. Pattern entries (`sessions_list__*`) cannot
  transfer because the third-party check is exact-match; they are reported.
- Nothing is persisted: `Entry.update()` is never called, so the profile stays
  byte-identical across boots and the in-memory view is re-applied on every
  start.

The two mechanisms stay independent by preset: `auto` sessions run this plugin's
gate, `auto-mode` sessions run the third-party gate. Our shadow of
`permissionPresets.current()` returns the real value for `auto-mode`, and our
adaptation does not touch the third-party deny band, so its hard floor survives.

## Previously verified lines (must keep working)

`0.1.7-alpha.2`, `0.1.7-rc.1`, `0.1.7-rc.2`, `0.2.0-rc.2`, `0.2.1-rc.2`,
`0.2.1-rc.3`

Compatibility means **additive** adapters: every runtime seam this plugin reads
keeps a branch for each released shape it has been verified against (for example
`executeSessionTitleLlm` **and** `generateSessionTitleWithLlm`,
`startActivation` **and** `start()`/`startContinuable()`), selected at install
time from the resolved row, never by hard-coding one line.

## Model-seat slot-protocol watch (from 2026-11-24)

The composer model seat this plugin takes over at priority -10 must keep
rendering the official `conversation.input.model` child slots, or rows the
official seat contributes (the agent-team toggle et al. under
`conversation.input.model.options`) silently vanish — the bug fixed in 0.4.81.
Two upstream drifts cannot be pre-adapted and are therefore watched:

- **Scenario A**: the official registration declares a NEW child slot key
  (or the official ModelSelect root pane renders a key outside our
  declaration) → add the key to the children declaration in
  `src/client/picker/install.tsx` and a matching render site in
  `ComposerPicker.tsx` (see the 0.4.81 fix for the pattern).
- **Scenario B**: the official options owner contract gains/removes fields
  (`locked` / `dismiss` / `reportFailure` today) → sync
  `SeatOptionsOwner` and the owner assembly in `seat-options.ts` /
  `ComposerPicker.tsx`.

**Command** (run on every watch round, mandatory when `latest` moves):

```
node scripts/watch-model-seat.mjs [--host <official install root>]
node scripts/watch-model-seat.mjs --self-test   # drill the drift detectors
```

Exit 0 = in sync (known exemptions only); exit 1 = drift, follow the
scenarios above, then re-run until green and record the round here. Known
exemptions live in the script's `KNOWN_EXEMPTIONS`:

- `conversation.input.model.label` — official single/inline label slot;
  ComposerPicker paints its own trigger label, so the label contribution has
  no place in the takeover pane (deliberate, not a drift).

Baseline 2026-11-24 (dsh 0.2.2-rc.5): official children
`[label, options]`, ours `[options]` (label exempt); owner
`[locked, dismiss, reportFailure]` on both sides; official rendered
`[label, options]` — **IN SYNC**, self-test 6/6 green.



### Declaration-ownership race (0.4.82 lesson, 2026-11-25)

0.4.81 taught the cost of the children declaration the hard way: the slots
runtime treats a child declaration as an exclusive claim ("Declaring is
claiming"), and the official model-selection entry registers its own claim
on `conversation.input.model.options`. Whichever side registers second gets
an `already declared` throw out of `slots.register`. On real deployments the
official composition usually won that race first: our seat factory threw,
and the shared inject callback then never ran the composer registration —
the plan-review card AND the model menu both degraded to the official UI.
The 0.4.82 fix registers the composer card first and independently, and the
seat factory falls back to the plain (children-free) takeover on the
conflict, so both entries survive in either race order.

Upstream seams this plugin still needs (recorded for a future proposal):

- a non-exclusive way for a takeover seat to render rows contributed under
  the displaced entry's child declaration (today the options rows are only
  visible when this plugin wins the declaration race — best effort, not
  deterministic);
- or a transferable render authorization for child slots whose owning entry
  lost the seat election.

0.4.84 removed the model-seat takeover entirely (user decision): the official
ModelSelect renders the conversation model menu — the agent-team toggle is
deterministically visible — while the plan-review card and all host-side
routing stay with this plugin. The 0.4.83 `seatTakeover` setting is
withdrawn; the seat-related patrol scenarios in this section are retired with
it. The composer-card registration remains the plugin's only slots.inject.

Until one lands, treat the agent-team toggle's visibility under takeover as
timing-dependent and keep the fallback covered by the registration specs.

## Procedure when `latest` moves (do all of it)

1. `npm view @deepseek-ai/dsh dist-tags --json` — confirm the new `latest`.
2. Read the new line's public API changes against what this plugin calls (see
   `dsh-dev-reference` skill; official packages in the lab profile are readable,
   or pull the matching tag to `%TEMP%`).
3. Run `node scripts/watch-model-seat.mjs` (self-test first). Exit 1 = the
   official model-seat slot protocol drifted — follow the "Model-seat
   slot-protocol watch" section above before touching anything else.
4. Update only this repo. Never patch DSH. Keep peer/dev ranges as unbounded
   lower bounds (`>=<lowest verified>`), never an upper bound or an exact pin.
5. Add the new line's adapters **beside** the existing ones (old lines stay
   green); run `pnpm run check`.
6. Install the built artifact into the lab profile
   (`DSH_HOME=D:\dsh-lab`, port 3082), boot it, and drive one real tool call
   (CDP: Edge with `--remote-debugging-port`, submit via the「发送消息」button).
7. Record the verified line here, add a `CHANGELOG.md` entry, and follow
   `AGENTS.md`: functional change → tag `vX.Y.Z` and publish; docs-only → push
   only.

## Failure handling

- Fetch failure → follow the global search fallback rule, then read the installed
  official package instead; do not update versions without evidence.
- A missing public seam → keep that capability disabled with an explicit error
  and record it in `docs/seam-gap.md` rather than patching DSH.
- Lab verification fails → do **not** publish; report the failing line.

## 2026-10-30 check: DSH 0.2.1-rc.5 (latest), automode 0.17.0 (unchanged)

`latest` moved rc.3 → **0.2.1-rc.5** (released 2026-10-30T02:12Z; rc.4 = ACP stdout fix,
rc.5 = thinking-content display). automode `latest` stayed at 0.17.0, so its section is
unchanged. Everything below is **virtual / 零真实额度**: the lab profile's providers all
point at `tools/route-probe.mjs` (`http://127.0.0.1:4719/v1`, `PROBE_API_KEY=sk-probe-virtual-0`);
recorder log `D:\dsh-artifacts\probe-rc5.jsonl`, host log `D:\dsh-artifacts\host-rc5.log`.

### A. 静态面（API 差异审查）

Compared the packages our code actually imports, baseline (0.1.7-rc.2 / cordis 4.0.4,
the versions this plugin compiles against) vs the rc.5 tree:

| package | baseline | rc.5 | declaration diff |
| --- | --- | --- | --- |
| cordis | 4.0.4 | 4.0.5 | identical (`lib/types/fiber.d.ts` byte-identical, `Fiber.update` unchanged) |
| cordis-plugin-loader | 1.0.5 | 1.0.6 | 1 file: additive `entry.moduleNamespace` |
| dsh-permission-presets | 0.1.7-rc.2 | 0.2.1-rc.5 | typert remote typing refactor only; host `current()` unchanged |
| dsh-plan-mode | 0.1.7-rc.2 | 0.2.1-rc.5 | doc-comment change only |
| dsh-llm | 0.1.7-rc.2 | 0.2.1-rc.5 | additive: `LlmCallControls`, `ConfigureCall`, image refs, `defaultBaseURL`; `stream()` unchanged |
| dsh-tools | 0.1.7-rc.2 | 0.2.1-rc.5 | comments + additive params on `createRunCodeTool`/`renderToolsSdk` (we call neither) |
| dsh-user-questions | 0.1.7-rc.2 | 0.2.1-rc.5 | **new** `PendingUserQuestion` + `state: 'open' \| 'continued'` |
| dsh-settings / dsh-agent-default-model | 0.1.7-rc.2 | 0.2.1-rc.5 | identical |
| dsh-web / dsh-session / dsh-credentials / dsh-agent / dsh-typert-protocol | 0.1.7-rc.2 | 0.2.1-rc.5 | field/comment additions, no removed member we import |

No changed symbol is referenced by this plugin (`TypertRemoteContribution`,
`createRunCodeTool`, `renderToolsSdk`, `moduleNamespace`, `LlmCallControls`,
`ConfigureCall` → 0 references in `src/`).
Note: `dsh-client-ui-slots` / `-primitives` are absent from the rc.5 install tree, but they
were absent in rc.3 too (never CLI dependencies); the client import map still resolves them,
so this is not an rc.5 regression.

（静态只是"代码如此"，不构成兼容声明。）

### B. 运行时（lab `D:\dsh-lab`, port 3082, DSH 0.2.1-rc.5, plugin 0.4.53 from a local pack）

Booted `node <lab>/cli/node_modules/@deepseek-ai/dsh/lib/bin.js --profile lab --port 3082
--no-open`. Observed:

- **No `best-effort on unverified runtime` warning** and no `blocked on DSH` line — the
  `>=0.2.0-rc.2` floor classifies rc.5 as verified (the two activation warnings in the log
  are unrelated profile rows: `dsh-experimental-session-search` and `@log.li/dsh-automode`
  are not installed in this lab).
- `/api/plugin-rpc/model-switch` answers **200** for the `capabilities` endpoint:
  `mainDefaults`, `settings`, `centralSubagentRouting`, `searchProviderAdapters`,
  `imageProviderAdapters`, `autoReview` = available; `packagedPresetRoots`,
  `toolOwnerSuppression`, `visionProviderAdapters` = unavailable with explicit reasons
  (same optional seams, not used by the checklist).
- `tools` endpoint: **recommended read-only list = 58 entries** (the exemption default
  matches).
- The web page's module list includes `dsh-model-switch/client.js`, and that bundle is
  served (2 310 887 bytes) containing the plugin's UI strings (`Model Switch` ×6,
  `审查豁免` ×1, `autoReview` ×104).

### C. 未验证（因此本次不宣称 rc.5 已验收）

The UI-interaction half of the checklist could not run: this session's browser lane is
unavailable (`BROWSER_LANE_UNAVAILABLE: Microsoft Edge exited during startup (0)`, three
attempts; `bcdp_*` tools are not present in this session). Untested therefore:
settings-page rendering, `read`/`glob` incrementing the skip counter, `write` still being
reviewed, model picker switching a session, and the plan card's "去聊天里说" ending aborted.
No version was tagged for this check; the evidence above is recorded so a UI-capable session
can finish the list without redoing A/B.

## 2026-10-30 rc.5 UI pass (virtual, Headless Edge over CDP)

The host ran the rc.5 lab (`DSH_HOME=D:\dsh-lab`, port 3082) with our 0.4.54 and every provider
pointed at `tools/route-probe.mjs` (zero real quota). The page was driven by a small CDP client
(`D:\tmp\cdp.mjs`): headless Edge, no window, no focus change — the bundled browser lane still
fails with `BROWSER_LANE_UNAVAILABLE: Edge exited during startup (0)` even after clearing 24
stray agent-profile processes, while an equivalent headless launch answers CDP on port 9333.

| item | result |
| --- | --- |
| Settings page renders | **yes** — 设置 → 通用设置, with the 模型切换 section |
| Model picker switches | **yes** — `gpt-6.1-sol · Default` ↔ `MiMo-V2.6-Flash · Default` |
| Memory card | **yes** — 「记忆蒸馏模型 · apigoto · probe-memory」 with the new fallback wording |
| Exemption card | **yes** — 「已开启 · 名单内 58 条免审查」; the `tools` RPC reports `recommended: 58` |
| automode row seen by the adapter | **yes** — `automode: {installed: true, route: "apigoto/mimo-v2.6-flash", added: 53, skipped: 2}` |
| `read` needs no review | **yes** — the recorder shows only `gpt-6.1-sol` rows (tool=read, then the answer) |
| skip counter increments | **no** — `skippedReadOnly` stayed 0 after the read, so the call was cleared by the host/official reviewer path rather than by our allowlist counter |
| `write` still reviewed | **not exercised** — a write inside the workspace needs no approval under 「请求批准」, so no reviewer call happens at all; the review path needs an action that asks for approval (outside the workspace) or an auto-review mode |
| plan card 「去聊天里说」 | **not exercised** |

So rc.5 stays **unverified for declaration**: the settings surface, the model picker, both cards
and the automode wiring all work, but the two remaining items need an approval-requiring action
and a plan-mode card. Screenshots: `D:\dsh-artifacts\ui-01-home.png` … `ui-05-picker.png`.

### Follow-up (same day): the reviewed write path, and two anomalies

Enabling the **自动审查** preset (the picker asks for an explicit risk confirmation) makes the
review path visible. With the recorder replaying one `write` call:

```
12:52:08 gpt-6.1-sol      tool=write      ← the agent asks for the write
12:52:08 mimo-v2.6-flash  tool=-          ← the reviewer, using OUR configured route
12:52:08 gpt-6.1-sol      tool=-          ← the answer
```

So a write **is** reviewed on rc.5 and the reviewer is the route this plugin configures
(`autoReviewProvider/Model`). Two anomalies stay on the record:

- The plugin's own counters stay 0 (`allowedCalls`, `skippedReadOnly`) — **by design**, not a
  regression: they count only the fallback branches. `allowedCalls` moves when the reviewer
  infrastructure throws and the plugin fails open (`src/auto-review.ts:286`); `skippedReadOnly`
  moves when the permission service asks for the current preset and the ambient tool is on the
  read-only allowlist (`src/auto-review.ts:424`). A normal reviewed write takes neither branch,
  and on rc.5 the host itself clears read-only calls, so both stay 0.
- A plain read is cleared without any reviewer call even in 自动审查 mode, which matches the
  纯读免审查 policy but again bypasses our counter.
- The plan card could not be reproduced: this profile's UI offers no plan-mode entry (the
  composer exposes 只读/请求批准/完全放开/Auto mode/自动审查/EXP only), and replaying a plan-shaped
  answer renders it as ordinary prose ("虚拟计划 · 检查输入 · 执行变更 · 复核结果"), so the
  「去聊天里说」 exit was never on screen.

### Plan card attempt (2026-10-30): the tool is there, the approval UI is not reachable in this lab

Replaying an `exit_plan_mode` call (the rc.5 tool name, args `{plan}`) renders a **plan
artifact card** — 「三步计划 · 计划 · Markdown · 打开」 — so the tool and its client renderer both
work. The **approval** card that carries our 「去聊天里说」 exit did not appear, and neither did
确认执行 / 拒绝 / 查看完整计划.

Tried, in order:

1. mount `@deepseek-ai/dsh-plan-mode` as a plain row → plan artifact only;
2. wrap it in a `cordis:group` with `isolate: { planMode: true }` → same.

Reason: the approval surface is driven by an **agent preset** that carries `planMode: true`
(the desktop profile defines one — a ~200-line preset block, `isolate: { planMode: true }` plus
the plan-mode row with its long system section). The lab profile has no such preset, so sessions
never enter plan mode and the host only files the plan as a document. The lab patch was restored
from backup after the attempt; nothing in the desktop profile was touched.

So the last rc.5 interface item needs either a copy of that preset block into the lab profile or a
decision to accept it as a documented gap.

#### Second attempt: a minimal plan preset is not enough

The next try built a lab-only agent preset (`@deepseek-ai/dsh-agent-preset`, id `plan`, one
`planning` group with `isolate: { planMode: true }` around `@deepseek-ai/dsh-plan-mode`):

| variant | result |
| --- | --- |
| plan-mode row at top level | plan artifact card only |
| row inside `cordis:group` + `isolate.planMode` | plan artifact card only |
| minimal preset → 「计划模式（lab）」 in the mode menu, session really runs it | still the artifact card (「三步计划 · 计划 · Markdown · 打开」), no 确认执行 / 拒绝 / 去聊天里说 |
| same preset plus `@deepseek-ai/dsh-user-questions` | the preset no longer appears in the mode menu at all |

Two things follow. First, the approval surface needs the **full preset composition** — the
desktop's working preset is a ~200-line copy of the standard plugin list
(`preset-YiXuan`, marked "复制自 standard") rather than a two-row stub; a stub gives the session
plan-mode and the tool but nothing that can present an approval. Second, rc.5's plan approval
speaks through `userQuestions` (`dsh-plan-mode` references it, and the rc.5 static diff added
`PendingUserQuestion` / `state: open|continued`), so the 「去聊天里说」 exit this plugin added in
v0.4.47 may need re-wiring to that surface rather than the older plan card.

The lab patch was restored from backup; nothing in the desktop profile was touched.

#### Third attempt: mounting the approval service does not enter plan mode either

Reading the tool explains the earlier results: `exit_plan_mode` first checks
`loggedActive(agent.session)` and only then `ctx.get('userQuestions')`, throwing
"only available in plan mode" or "no user-questions channel is available to review the plan"
before it can raise the review question. So the artifact card is the **error path**, not a
different approval surface.

Mounting both parts at profile level (`@deepseek-ai/dsh-user-questions` plus a
`cordis:group` with `isolate: { planMode: true }` around `@deepseek-ai/dsh-plan-mode`) still
renders the artifact card, i.e. the session never becomes "active" for plan mode. `planMode`
appears nowhere outside the plan-mode plugin itself, so it is a preset-scoped isolate that a
top-level row cannot reproduce.

Conclusion: verifying 「去聊天里说」 on rc.5 needs a preset that carries the **full standard
composition** plus the planning group. The lab patch has been restored; the cheapest check left
is the desktop profile, whose `preset-YiXuan` already has that composition and where plan mode
is known to work.

#### Static contract check: rc.5 keeps the plan-review surface our card hooks

The host raises a plan review as a user question; rc.5's own
`@deepseek-ai/dsh-client-ui-user-questions` ships the panel for it, and its predicate is
line-for-line the one this plugin already uses:

| check | rc.5 `lib/client.js` `planReviewOf(questions)` | this plugin `src/picker/plan-review.ts` |
| --- | --- | --- |
| single question | `questions.length !== 1` → undefined | same |
| intent kind | `intent?.kind !== "plan-review"` | `intent?.kind !== 'plan-review'` |
| plan body | `question.detail === undefined` | `question.detail === undefined` |
| multiple choice | `question.multiSelect === true` | `question.multiSelect === true` |
| option count | `options.length > 2` → undefined | same rule |

The kind the host sets is derived from that same helper (`this.kind = planReviewOf(questions) ===
undefined ? "question" : "plan-review"`), so a question that reaches the client as a plan review
carries exactly what our composer seat looks for. rc.5 also renders its own controls in that
panel — 同意执行 / 拒绝 / 要求修改, where 要求修改 dismisses the pending question — while this
plugin's seat adds the execution-model picker plus its own three exits.

What remains unverifiable in the lab is only the **host raising** the question: `exit_plan_mode`
refuses to do so unless the session is plan-mode active, and `planMode` is a preset-scoped
isolate. So the surface contract is verified by code comparison, the render is verified for every
other rc.5 surface, and this one render needs a session whose preset carries the full standard
composition (the desktop profile has one).

#### Resolved: the plan review card does render on rc.5 ( `/plan` is the missing entry )

The three failed attempts above all assumed plan mode had to come from an isolated preset. It does
not: the rc.5 composer has a **`/plan` command** ("进入或退出计划模式"). Running it turns plan mode
on ("Plan mode on. Use /plan off to leave."), and then:

1. replaying `exit_plan_mode` raises the review question;
2. the plan review card shows 查看完整计划, 三步计划, and **this plugin's 「去聊天里说」** next to 拒绝 /
   设置为目标并执行 / 确认执行 — i.e. the composer seat is live on rc.5;
3. clicking 「去聊天里说」 dismisses the review, stops the turn, and returns the composer to plan mode
   ("描述你的任务以生成计划").

Screenshot: `D:\dsh-artifacts\ui-plan-card.png`. Together with the six earlier checks, every rc.5
interface item is now verified at runtime.

## 2026-10-31: the hot-applied review timeout, proven at request level

v0.4.53 wrote the value into the reviewer provider's `streamIdleTimeoutMs` and re-mounted that row
through `Fiber.update(config, noSave)`, but only the write itself had been observed — not a request
that used the new value. This closes that gap (virtual / zero real quota, lab `D:\dsh-lab` port 3082,
`D:\tmp\cdp.mjs` driving a headless Edge).

`tools/route-probe.mjs` now accepts a per-model `hang` in `--map`, so the main model answers
immediately while only the reviewer stalls for 8 s:

```bash
node tools/route-probe.mjs --port 4719 --hang 0 \
  --map '{"gpt-6.1-sol":{"tool":"write","once":true,"args":{...}},"mimo-v2.6-flash":{"preset":"classifier-allow","hang":8000}}'
```

| run | review timeout | recorder | turn | file |
| --- | --- | --- | --- | --- |
| A | default (300 s) | `gpt-6.1-sol(tool=write)` → `mimo-v2.6-flash` → `gpt-6.1-sol` at **+8.1 s** | 已完成 8 秒 | written |
| B | 5 s, just saved | same three rows, last one at **+5.1 s** | 已完成 5 秒 | **not written** |

Between the runs only one thing happened: the settings card was set to `5` (ms) and saved, after
which `status.reviewTimeout` reported

```json
{"configuredMs":5000,"applied":["apigoto","ark","xiaomi-token-plan-cn"],
 "hotApplied":["apigoto","ark","xiaomi-token-plan-cn"],"hot":"applied"}
```

So the re-mounted provider really does apply the new idle timeout to the very next review request:
in B the reviewer's answer was cut off at 5 s instead of landing at 8 s, and the write it was
guarding never happened. Recorders `D:\dsh-artifacts\probe-to-a.jsonl` and `probe-to-b.jsonl`.

## Patrol scope added 2026-10-31: dsh-prime-memory

The daily watch now covers three packages instead of two. The scheduled prompt was rewritten to
read `memory.latestVerified` from `docs/compat-watch-state.json`, compare it with both the package's
`latest` tag **and** its per-DSH tag (`dsh-<current dsh>`), and — only when `engines.dsh` admits the
current DSH — install the new release in the lab and re-run the adoption checks:

1. the row activates (no `incompatible with dsh …`, no `did not activate` for the memory package);
2. the adapter's push lands: `POST /dsh-memory/rpc/settings-get` reads back our pair **and**
   `status.primeMemory` reports `installed:true` with that `route` — the plugin's own
   `[memory] 蒸馏模型路由` line is its startup log, not proof of our write;
3. no stale `llm:` static pin is left in the profile patch (`clearStaticPin`, 0.4.54);
4. `POST /dsh-memory/rpc/settings-set` answers 200 **and** the read-back changes (a 200 alone
   can be a dropped payload, which is why 0.4.57 gates on the read-back);
5. the shipped `effectiveCfg` still resolves our route for the new-pair, legacy-chain and empty
   settings payloads;
6. the 「记忆蒸馏模型」 card shows that route, and a save without a restart moves the live route
   (`status.primeMemory.replays` increments).

Measured 2026-10-31: **0.26.16 is the first release whose `engines.dsh` includes `0.2.1-rc.5`**
(0.26.15 stops at `0.2.1-rc.4`). It was installed in the rc.5 lab this round and all six checks
ran: boot from a cleared live route writes and reads back the pair; a settings-card save without a
restart moves it (`replays: 1`); `ruminate-start` made the virtual recorder log the configured
model. The baseline in `docs/compat-watch-state.json` now records 0.26.16 as the verified version.

## 2026-11-02 check: dsh `0.2.1-rc.5` unchanged; dsh-prime-memory 0.26.16 → 0.26.24

- DSH `latest` is still **`0.2.1-rc.5`** (published 2026-10-30T02:12Z), so the rc.5 verification
  from 2026-10-30/31 stands and no host smoke was re-run for it.
- automode is frozen (support removed in 0.4.59): it is recorded, never re-verified.
- The watched memory package moved: `latest` = **0.26.24** (baseline 0.26.16). Its `engines.dsh`
  still lists `0.2.1-rc.5`, so the adoption checks ran.

Lab (virtual / 零真实额度): `DSH_HOME=D:\dsh-lab`, port 3082, `@deepseek-ai/dsh@0.2.1-rc.5` +
`dsh-model-switch@0.4.60` (npm artifact) + `dsh-prime-memory@0.26.24` +
`@deepseek-ai/dsh-experimental-session-titles-bundle@0.2.1-rc.5`; every provider points at
`tools/route-probe.mjs` on `127.0.0.1:4731`, recorder `D:\dsh-artifacts\probe-mem-0624.jsonl`.

| # | check | result |
|---|---|---|
| 1 | memory row activates | yes — boot stderr carries no `incompatible with dsh` / `did not activate` (only the SQLite experimental warnings) |
| 2 | adapter push lands | yes — `status.primeMemory = {installed:true, route:"apigoto/mimo-v2.6-flash", replays:0}`, and `settings-get` returns `distillProvider:"apigoto"`, `distillModel:"mimo-v2.6-flash"` with l1/l2/l3 layer chains on the same pair |
| 3 | no stale `llm:` static pin | yes — the memory row in `cordis.patch.yml` carries only the live pair plus `distill*` keys, no `llm:` key |
| 4 | `settings-set` honours the payload | yes, with the caveat below |
| 5 | shipped `effectiveCfg` | yes — `tests/prime-memory-route.spec.ts` 9/9 (new-pair, legacy chain, empty settings) |
| 6 | save without restart moves the live route | yes — editing the plugin's `memoryModel` in the profile (the same settings-update path the card uses) moved the live pair to `apigoto/deepseek-flash` and `distillLayerChains.l2` with it (`replays:1`); restoring the pair moved it back (`replays:2`) |
| 7 | rumination uses the configured route | yes — `ruminate-start` (200, `phase:"distilling"`) made the recorder log `deepseek-flash` streaming requests right after |

On check 4: `settings-set` takes a **top-level patch** (`{distillProvider, distillModel}`), not
`{settings:{…}}`. The wrong shape answers **HTTP 200** with
`{"ok":false,"error":{"code":"internal","message":"开关更新载荷为空"}}` — exactly the trap the
read-back gate exists for. With the right shape the response carries the changed pair, but a
follow-up `settings-get` shows the plugin's configured pair again because the adapter re-asserts
its route on the next settings event. That is the documented single-source-of-truth behaviour, not
a dropped write.

Result: 0.26.24 is verified on rc.5 with plugin 0.4.60; `docs/compat-watch-state.json` records it
as `memory.latestVerified`. No code change was needed — this entry is documentation only.

## 2026-11-09 check: dsh `0.2.2-rc.1`, dsh-prime-memory `0.26.37` (desktop plane, user-reported)

- DSH `latest` = **`0.2.2-rc.1`** (`next`/`alpha` unchanged: `0.2.2-rc.1`, `0.2.2-alpha.3`). The desktop
  app itself runs `@deepseek-ai/dsh-desktop-runtime@0.2.2-rc.1`
  (`D:\Program Files\DeepSeek Harness\resources\app.asar\dsh\package.json`). This matches the baseline
  recorded by 0.4.63, so **no `latest` move** and no new adaptation is required.
- Watched memory package moved past the recorded baseline: `latest` = **`0.26.37`** (baseline
  `0.26.24`; `beta` = `0.26.36`, `dsh-0.2.1-rc.5` tag still `0.26.35`). Its `engines.dsh` is
  `>=0.1.1-rc.2 <0.3.0`, so both `0.2.1-rc.5` and `0.2.2-rc.1` are admitted.
- **User-reported desktop result (2026-11-09):** on the live desktop plane — DSH `0.2.2-rc.1`,
  `dsh-model-switch` `0.4.63`, `dsh-prime-memory` **`0.26.37`** installed — the current plugin is
  reported as already compatible with the latest prime-memory: the memory row activates and the
  distillation route is served by this plugin. This is the desktop plane, i.e. the real deployment,
  not a lab reproduction; it is recorded as a user-attested verification, and the lab matrix for
  0.26.37 has not been re-run.
- automode stays frozen (support removed in 0.4.59): recorded, never re-verified.
- Baseline updated by this check: `memory.latestVerified` = `0.26.37` with `dsh` `0.2.2-rc.1`; the
  full seven-step lab adoption matrix for `0.26.37` remains outstanding and is listed as pending
  rather than claimed. **Documentation only — no code change, no release.**


# 2026-12-17 兼容性巡检：DSH 0.3.0-rc.3 + 挂起插件复核

## 一、rc.3 静态接缝审计（结论：无功能性漂移）

对比源：`registry.npmjs.org` 上的 `@deepseek-ai/dsh` 0.3.0-rc.2 与 0.3.0-rc.3 tarball，以及本插件实际调用的 12 个家族包。全部逐文件 sha256 比对。

| 包 | 结果 |
| --- | --- |
| dsh-llm（stream / resolveModelInfo / call-config） | 逐字节一致 |
| dsh-compaction-basic（index / region / config） | 逐字节一致 |
| dsh-token-meter（index / estimate / measurement-projection / surface-fold） | 逐字节一致 |
| dsh-timeline（summary / reports / delegation / cordis.patch.yml） | 逐字节一致 |
| dsh-goal、dsh-plan-mode、dsh-settings、dsh-session、dsh-session-projection | 逐字节一致 |
| dsh-experimental-auto-review/cordis.patch.yml、dsh-base/cordis.patch.yml | 逐字节一致 |
| dsh-agent-preset | 仅 package.json 与 skills/dsh-doc/references/packages.md；预设文本未动 |
| dsh-client-ui-user-questions | `PendingQuestion` 新增可选 `#autoReject` 倒计时（setAutoReject / snapshot.autoReject / wait.rejectCountdown）；只有本包 client+contract 引用，rc3 里没有任何宿主包去 arm 它 |
| dsh-client-modules | 仅一个 release commit 哈希字符串（7196f87 → 4dc8703） |
| cordis ~4.2.0→~4.2.1；cordis-plugin-loader/include ~1.2.0→~1.2.1；schemastery ~3.20.0→~3.20.1 | 补丁位升级，仅 package.json 版本字符串 |

元包本身 843 vs 837 个文件：新增 6 个全文是 `docs/upgrade-guide/v0.3.0-rc.2/*` 指南；变化 14 个文件全是 docs、两张 png 与 package.json。

**结论**：rc3 是一次家族整体 bump + 客户端 `autoReject` 能力 + 文档更新。本插件的 peer 下限（`>=0.1.7-alpha.2`，cordis `>=4.0.4 <5.0.0`）全部容纳 rc3，无需改代码。

## 二、rc.3 隔离 lab 运行验收（全虚拟、零真实额度）

平面：`D:/dsh-artifacts/rc3-0-lab`（独立 DSH_HOME，端口 3131，CDP 9351，rc3-lab 保留不动）。宿主 `@deepseek-ai/dsh@0.3.0-rc.3`，插件 `dsh-model-switch@0.22.0`（tgz）。

| 检查 | 结果 |
| --- | --- |
| 宿主启动、token、stderr | 启动成功；**stderr 为空**（无 incompatible / did not activate） |
| 设置页渲染 | 通过；压缩阈值帮助文案在，无裸 `??` |
| routes-only 组 release-group | `kept`（保持） |
| 固定主模型组 release-group | `released`（释放） |
| 新建组入口 | 列表末行、与组行同宽；创建面板可开可取消 |
| 插件 RPC tools / capabilities | 均应答；`session/create` 正常 |
| 与 rc2 平面对照（同插件同一探针） | 结果完全一致，包括新会话 `toolCount = 0`，说明空工具表与 RPC 形状都不是 rc3 回归 |

证据：`D:/dsh-artifacts/rc3-0-lab/evidence/probe-rc3-lab.json`（+ 两张截图）、`probe-rc3-rpc.json`、`probe-rpc-rc2.json`、各宿主 stdout/err。

**未跑**（如实标注）：手动 `/compact` 端到端（需要带可压缩历史的会话）、Plan Review 卡配置组下拉端到端（需要一条 plan-review 问题）。这两项在 rc2 上也未跑，属于本轮未覆盖而非失败。

## 三、被监控第三方包

| 包 | 状态 | 结论 |
| --- | --- | --- |
| dsh-prime-memory | 0.34.0 装入 rc3 lab | 行挂载、带 cookie 的 `/dsh-memory/rpc/settings-get` 返回 200（supported:true）；但适配器自己的**无凭据回环读**被 401 挡住，`status.primeMemory` 报 `live-unavailable`。对照实验（见第三节补充）证明这是 lab 平面固有鉴权，不是 rc3 也不是 0.34.0 回归；桌面实机 0.34.0 的路由已落位。`latestVerified` 仍按 lab 口径记 0.32.2，健壮性缺口写成计划 [2026-12-17-prime-memory-034-adapter.md](plans/2026-12-17-prime-memory-034-adapter.md) |
| dsh-vision-router | 3.6.2 装入 rc3 lab | 启动无 incompatible 行；`/dsh-vision-router/status` 404，且未发起视觉调用，**没有运行时路由证据**。静态结论（3.6.1→3.6.2 仅 session-affinity 与 puppeteer-core 锁版）不变 |
| dsh-od-quota | npm 0.1.6，桌面 0.1.5 | 非本插件依赖，仅记录；本轮未在 lab 安装 |
| dsh-m | npm 0.13.0（12-16 发布），桌面 0.12.30 | 仅记录，未做接缝审计 |
| dsh-context | npm 0.96.0（12-16 发布），桌面 0.95.3 | 仅记录；第三方上下文 UI，不是本插件接缝 |
| @log.li/dsh-automode | 冻结 | 不验 |

## 四、模型座位插槽协议

`scripts/watch-model-seat.mjs` 在 rc3 平面未重跑（本插件早已不接管 `conversation.input.model`）；上一轮 rc2 结果为 NOT APPLICABLE、自检 10/10。rc3 的 `dsh-client-ui-model-selection` 与 rc2 只差 package.json 版本号，座位契约未变。

## 五、需要你决定 / 需要你操作

1. **桌面升级到 rc3** 只能你本人用桌面更新器完成；更新器 `pending` 目前仍是 rc2 安装包，说明 rc3 尚未下载到桌面。
2. `package.json#dsh.compatibility.dshReleases` 已按本轮批准补录 `0.3.0-rc.2` 与 `0.3.0-rc.3`（纯证据表，未升版本、未打 tag、未发包；`dshRuntime` 开区间下限本就允许这两个版本）。
3. prime-memory 适配器在回环读被拒时不再尝试文档写路径，是**真实健壮性缺口**（桌面因回环可读而未暴露），修复需改代码，按纪律只写成计划等你审阅。

## 六、补测：lab 回环鉴权的归因（同日追加）

初稿把 lab 的 `live-unavailable` 记成「本插件没把蒸馏路由推给 0.34.0」，归因不完整。补做对照实验后修正：

| 平面 | 无 cookie 回环 POST `/dsh-memory/rpc/settings-get` | 带会话 cookie | 本插件 status.primeMemory |
| --- | --- | --- | --- |
| rc3 lab（3131） | 401 unauthorized | 200，`supported:true` | `{installed:false, routeSkipped:'live-unavailable', replays:0}` |
| rc2 lab（3123，同装 prime-memory 0.34.0） | 401 unauthorized | 200 | 同上，逐字一致 |

两个 lab 平面表现完全相同，所以 401 是**平面固有鉴权行为**，与 rc.3 无关，也与 prime-memory 0.34.0 无关。适配器 `readMemoryLive()` 用的正是不带凭据的回环请求，在这类平面上必然读不到。

桌面侧证据（只读核对 `~/.dsh/profiles/desktop/cordis.patch.yml`，mtime 2026-12-17T06:17Z）：DSH 0.3.0-rc.2 + dsh-model-switch 0.22.0 + dsh-prime-memory 0.34.0 组合下，`dsh-memory` 行的 `live.distillProvider: magpie`、`live.distillModel: group/free-1m`、三层 `distillLayerChains` 同对且 `reasoningEffort: max`、`distillChain: []`，且**没有** `llm:` 静态 pin。即 0.34.0 在真实部署上工作正常。

台账口径：`memory.latestVerified` 继续记 0.32.2（那是 lab 验证值），0.34.0 记为「桌面实机观察」，不冒充 lab 通过。

**仍然存在的真实缺口**（写成计划，未改代码）：`run()` 在 `live === undefined` 时直接 `scheduleRetry(); return`，不再尝试后面的 `forms.update` 文档写路径；因此在任何要求回环鉴权的宿主上，蒸馏路由都推不上去。见 [2026-12-17-prime-memory-034-adapter.md](plans/2026-12-17-prime-memory-034-adapter.md)。

证据：`D:/dsh-artifacts/rc3-lab/evidence/probe-rpc-rc2-auth.json`、`D:/dsh-artifacts/rc3-0-lab/evidence/probe-rpc-rc3-status2.json`。


## 2026-12-29：0.4.0-rc.2 晋升稳定 latest、0.4.1-alpha.1 全量 alpha 线巡检（插件 0.24.10，纯兼容标注与文档，不发新 npm 包）

> 全部本地运行时结论均为 **virtual / 零真实额度消耗**：隔离宿主（Node 24.22.3）、每轮全新临时 profile、固定 lab 平面 `DSH_HOME`（独立隔离 home）与固定端口 3082、本地 loopback OpenAI 兼容假端点（假凭据与 `probe-*` 假模型）。无 Computer Use、未触碰用户正式桌面安装。本次运行时验证过程中曾发生一次脚本清理临时 profile 时穿透 junction 误删**隔离实验宿主** `host-0.4.0-rc.2` 依赖树的事件；已用原 lockfile `npm ci` 完整恢复并经只读复核 381 个 `dsh*` 包全部 exact `0.4.0-rc.2`（0 不匹配），后续所有清理统一改为“先枚举并 `unlink` 全部符号链接/junction（绝不递归进入），再删除临时目录”并加路径白名单硬保护。

### 1. npm dist-tags、发布时间、正式 tag 与干净完整宿主安装

- 逐包读取 npm registry dist-tags（非按 tag 装全家族）：`@deepseek-ai/dsh` 及受查官方家族包（`dsh-web-app`、`dsh-base`、`dsh-agent`、`dsh-permission-presets`、`dsh-experimental-auto-review`、`dsh-plan-mode`、`dsh-session-title*`、`dsh-auxiliary-model`、`dsh-timeline` 等）均为 `latest = 0.4.0-rc.2`、`next = 0.4.0-rc.2`、`alpha = 0.4.1-alpha.1`。注意旧的 `alpha` 分裂状态已结束，本次 alpha 线对齐到了 `0.4.1-alpha.1`。
- npm 发布时间：`0.4.0-alpha.3` 2026-12-26T15:54:11Z，`0.4.0-rc.1` 2026-12-26T16:31:22Z，`0.4.0-rc.2` 2026-12-29T11:51:58Z，`0.4.1-alpha.1` 2026-12-29T13:36:14Z。
- GitHub 正式 tag（`git ls-remote --tags` 实读）：`dsh-v0.4.0-alpha.3` (`aea4633933c8dbe57e6f1dec92d368e28f117ce4`)、`dsh-v0.4.0-rc.1` (`a27af8b2726eccfcbdbffc1c79b5100248bb81bc`)、`dsh-v0.4.0-rc.2` (`29eacede0b60be1d4943f53ab40854d55a207ffd`)、`dsh-v0.4.1-alpha.1` (`c66d0951286d8351e85186dc50d660ae2703ba4c`)。

| 干净完整宿主 | 精确 `dsh*` 包数（版本 mismatch） | 元包 SRI 校验 / tarball 字节 | cordis / schemastery |
| --- | --- | --- | --- |
| `0.4.0-rc.1`（基线） | 381（0 mismatch） | 见 lockfile SRI | `4.3.0` / `3.21.0` |
| `0.4.0-rc.2` | 381（0 mismatch） | `sha512-n5YMXGD3…` 一致 / 6,000,535 B | `4.3.0` / `3.21.0` |
| `0.4.0-alpha.3` | 381（0 mismatch） | `sha512-itbtWcIQ…` 一致 / 5,999,234 B | `4.2.2-alpha.4` / `3.20.2-alpha.4` |
| `0.4.1-alpha.1` | 384（0 mismatch；新增 `dsh-tool-cua`、`dsh-shell-local`、`dsh-deepseek-account-notifications`） | `sha512-c6jh85kf…` 一致 / 6,037,899 B | `4.3.1-alpha.1` / `3.21.1-alpha.1` |

- 拒载与挂载判定：DSH 加载器只按 `engines.dsh` 与 `@deepseek-ai/dsh*` peerDependencies 判定（`includePrerelease: true`），`package.json#dsh.compatibility.dshReleases` 不参与拒载；插件 peer 下限 `>=0.1.7-alpha.2`（cordis `>=4.0.4 <5.0.0`）在四个版本全部满足，`dshRuntime` 下限 `>=0.2.0-rc.2` 不变。四个版本对插件官方模块的 `import()` 全部成功。
- `package.json#dsh.compatibility.dshReleases` 仅新增有实测证据的 `0.4.0-rc.2` 与 `0.4.1-alpha.1` 为 `'compatible'`（纯证据表标注，不升版本；`0.4.0-alpha.3` 属被 rc.2 取代的 alpha 预览线，不写入 `dshReleases`）。

### 2. 静态接缝 diff 与 model-seat

- `0.4.0-rc.1 → 0.4.0-rc.2`：381 包集合零增删，仅 5 个包 `src` 有变化（`dsh-client-ui-chat`、`dsh-client-ui-layout`、`dsh-client-ui-sidebar`、`dsh-client-ui-sidebar-right`、`dsh-util-file-operations`），均不触及本插件运行时接缝。
- `0.4.0-rc.1 → 0.4.0-alpha.3`：381 包集合零增删，仅 `dsh-client-ui-settings-models` 1 个 `src` 文件变化。
- `0.4.0-rc.1 → 0.4.1-alpha.1`：125 个包 `src` 变化。与本插件相关：`dsh-experimental-auto-review` 大重构为 per-response 审查（新增 `Config`、`src/client/*`、`safe-calls.ts`、`verdict.ts`、`review.ts` 等，inject 改为 `[approval, llm, permissionPresets, sessionProjections, sessions, tools]`）；`dsh-permission-presets` 新增 `skipConfirmations`、Auto 项 `requiresConfirmation: true` 与 `AUTO_PRESET_UNAVAILABLE` guard；`dsh-compaction-basic/src/summarizer.ts` 删 3 行指令文案；`dsh-session-title` 用 `fiber.isReady`；`dsh-subagent` 用 `isDisposed`；`dsh-client-ui-model-selection` 用 `ctx.use`；`dsh-app-boot`、`dsh-user-approval`、`dsh-web-app`、`dsh-settings` 小改。`dsh-plan-mode`、`dsh-auxiliary-model`、`dsh-llm`、`dsh-session`、PTC runtime/registry 源码未变。
- `scripts/watch-model-seat.mjs --self-test` 通过（exit 0）；在四个 exact 干净宿主上 formal 均 `NOT APPLICABLE`、exit 0：official children `[label, teamIcon, options, pane]`，owner `[locked, dismiss, reportFailure, openPane]`（本插件早已不接管 `conversation.input.model`）。

### 3. Auto 逐调用 opt-in 豁免运行时对照（保持 0.24.10 原语义，全部通过）

验收脚本在 `0.4.1-alpha.1` 上按官方代际返回正确裁决（0.4.0 走文本 JSON `{"risk","decision"}` 协议，0.4.1 走 `verdict` 工具且 `index` 取自请求文本 `<tool-call index>`），不手动调用 `entry.init()`，会话 `presets.set(..., "auto")` 且 `approval = never` 使技术失败立即 fail-closed。未豁免写入目标位于 native workspace-write roots（含会话临时目录根）之外，确保 `safeCalls` 捷径不会合法豁免它。

| 0.4.1-alpha.1 场景 | opt-in 插件开（safeCalls=default / false 结果一致） | 插件关（off, safeCalls=default） | 插件关（off, safeCalls=false） | stock（safeCalls=false） |
| --- | --- | --- | --- | --- |
| 单只读 `read` | reviewer 0 / counter +1 / 返回内容 | reviewer 0 / counter 0 / 返回内容（**官方 native safeCalls 豁免**） | reviewer 1 / counter 0 / 返回内容 | reviewer 1 / counter 0 / 返回内容 |
| 同响应混合 `[read, 外部写 deny]` | reviewer 1（收到 read+write 两项）/ counter +1 / **read 执行返回、写拒绝未落盘** | reviewer 1 / counter 0 / **read 未执行、写未落盘**（官方整批拒绝） | reviewer 1 / counter 0 / **两者皆不执行** | reviewer 1（read+write）/ **两者皆不执行** |
| 外部非豁免写 allow | reviewer 1 / counter 0 / 写成功落盘 | 同左 | 同左 | 同左 |
| PTC 根 `run_code` 内写 | reviewer 1（仅见 `run_code`）/ counter 0 / 写未落盘 | 同左 | 同左 | 同左 |
| 外部写 reviewer 502 | 审查请求重试 6 次、fail-closed 写未落盘、counter 0 | 同左 | 同左 | 同左 |

- 上述 5 腿全部 `exit 0`、`pass: true`，会话全程保持 `auto` 预设、零超时。`0.4.0-rc.1` 的 `stock / optin / off / unset`（`safeCalls` 概念仅属 0.4.1）4 腿也以原逐调用语义全部通过（optin 单读 `reviewer 0 / counter +1`，optin 混合 `reviewer 1（仅写）/ read 返回 / 写未落盘`，stock/off/unset 计数器恒 0 且行为一致）；完整逐场景计数见证据 JSON。
- 结论：`0.24.10` 原有逐调用 opt-in 豁免在 `0.4.1-alpha.1` 上符合预期——显式豁免的只读调用直接返回（counter +1），未豁免写仍交官方审查、拒绝时不执行；关闭豁免（`off`）或未配置时完全遵循官方语义（`safeCalls` 原生豁免与整批拒绝均原样保留），根 `run_code` 不豁免、未配置/未知/写不误放行、reviewer 502 fail-closed。

### 4. PTC 在 Alpha.1 的重要语义变化（必须知悉，非本插件缺陷，本轮不改根审查策略）

- **旧版“PTC 内部只读工具豁免节省审查请求”的功能在 `0.4.1-alpha.1` 不再有效。** Dot 云端真实宿主 6/6 纯算术 `run_code` 对照实测：`0.4.0-rc.1`/`rc.2` 的 stock 与 0.24.10 均 `reviewer = 0`；`0.4.1-alpha.1` 的 stock 与 0.24.10 均 `reviewer = 1` 且 reviewer 只看到根 `run_code`、插件 counter 为 0。本地混合内写场景同样测得 reviewer 收到且只收到 `run_code` 一次（`tags=["run_code"]`、`sk=0`）。
- 官方源码根因：`0.4.0` 官方 gate 对根 `run_code` 直接放行、审查内部调用（因此插件可豁免内部只读工具）；`0.4.1-alpha.1` 官方 gate 改为对根 `run_code` 做 per-response 审查，并对 `exec.parent !== undefined` 的内部调用直接 `next()`（不再逐个送审），且官方 `safeCalls` 只读名单不含 `run_code`。
- 插件直接顶层 `read`/`grep` 的 opt-in 豁免在 Alpha.1 仍正常生效（见上表）；本轮不修改插件对根 `run_code` 的审查策略，不宣称 PTC 内部豁免在 Alpha.1 仍可用，后续是否单独做 PTC Alpha 适配由用户决定。
- 后续状态（2026-12-30，v0.25.0）：根 `run_code` 只读/纯计算豁免**已适配**逐回复审查代际（设计定稿 `docs/plans/2026-12-30-ptc-alpha-exemption.md`；以官方审查模块导出 `Config` 作为能力门，0.4.0-rc.1/rc.2 不满足门条件时保持原逐调用语义）。lab 证据见 `docs/evidence/v0.25.0/summary.md`（virtual / 零真实额度）。

### 5. 0.4.1 新权限确认契约与启动 warning 归因

- `requiresConfirmation` / `skipConfirmations`：官方 GUI `PermissionSelect` 对带 `requiresConfirmation: true` 的 `auto` 选项弹出风险确认并可将预设记入 `permission.skipConfirmations` 持久跳过；这是客户端确认层契约。宿主层 `presets.set(session, "auto")` 与本插件只读过滤不依赖 GUI 弹窗；`AUTO_PRESET_UNAVAILABLE` guard 仅在会话为 `auto` 而官方 Auto 集成未注册时拒绝执行——本插件保留官方 Auto gate 挂载（`auto` 预设注册成功、reviewer 请求实际到达探针），未触发该 guard。
- 启动告警 `dsh: warning: 1 entry did not activate / auto-review (@deepseek-ai/dsh-experimental-auto-review): failed to import`：来自 `dsh-app-boot` 的 `inactiveEntries()`——当快照时刻行的 `fiber === undefined || fiber.isDisposed` 时即把 `phase` 标为 `"failed to import"`（**不是模块 import 抛错**，四个版本直接 `import()` 该包全部成功）。插件 `cordis.patch.yml` 中官方 `auto-review` 行的 `disabled: !!js "!ctx.get('auxiliaryModel')"` 在初始化早于服务注册求值时被跳过，随后 loader late-init 建立 fiber 并就绪（实测行 `hasFiber: true, isReady: true`、`auto` 预设注册、reviewer 请求到达）。该告警在 `0.4.0` 三宿主独立组合日志中同样出现且审查路由/普通写/只读实测正确，故**保留原样、只做归因，不做无证据改动**。
- 标题路由：`repro-titles.mjs` 是早期实验标题包专项复现脚本（写死 `0.3.0-rc.5`/`0.4.0-alpha.1`/`0.4.0-rc.1` 白名单），本轮未扩展其版本白名单；Dot 云端四宿主 `full` 后端 + `three-ui`（含命名链路）72/72 已通过。

### 6. 当前 release gates、npm pack SHA256 与证据路径

- `pnpm run check`：**exit 0**（`tsc` + `tsdown` build + vitest **108 个测试文件 / 1405 个用例全部通过** + `pack:check` 输出 `pack check passed: dsh-model-switch-0.24.10.tgz`）。修改 `dshReleases` 后另跑 `vitest run tests/compatibility.spec.ts`：11/11 通过。`git diff --exit-code HEAD -- src lib cordis.patch.yml` 为 0（与 `v0.24.10` tag 完全同源）。
- 用最终 `package.json` 执行 `npm pack --ignore-scripts`（不触发二次 rebuild，直接打包已通过 `check` 的 `lib`）产物（未发布到 npm）：
  - 文件名：`dsh-model-switch-0.24.10.tgz`（版本仍为 `0.24.10`，共 146 个条目，863,424 字节）；
  - SHA-256：`8783989d52553d9082a7b9e5e7e6418ade88708961aaecf004268fc567fb431e`；
  - SRI integrity：`sha512-3bU7bG2sY2cRSikMtEeauDbGo87h18eZ9zgUfp2qfz3rVDFJ9dHzLYInUKlChLImnUmEJ5EJ7StRfNtJJYS56g==`。
- Windows 无头 Edge UI（`0.4.1-alpha.1`、独立 CDP 端口与 user-data-dir、真后台无头）：设置页导航点击、Model Switch 全局配置组卡渲染断言（`found / hasSummary / hasHelp / !hasLegacyMainKey / defaultBadge / defBtnCount===2`）与「纯读工具免审查 已开启 / 261 条」均通过并截图落盘（截图见证据目录 `ui-groups-card.png`）。该独立 UI 探针未出原生计划卡，原因是 `0.4.1` 默认会话预设为 `ptc`（模型侧只见根 `run_code`），独立探针只回放原生 `exit_plan_mode` 工具调用；云端 Dot 组合门禁已含 4 次真实 Plan 卡点击通过（72/72），此处如实标注为 Windows 独立探针未覆盖项而非插件失败。
- 已入库证据（仓库相对路径，均脱敏且标注 virtual / 零真实额度）：
  - `docs/evidence/compat-20261229/hosts-and-model-seat.json`
  - `docs/evidence/compat-20261229/alpha1-targeted-summary.json`
  - `docs/evidence/compat-20261229/rc1-verification-summary.json`
  - `docs/evidence/compat-20261229/ui-render-facts.json` 与 `ui-groups-card.png`
  - `docs/evidence/compat-20261229/pack-result.json`
- Dot 云端证据（其环境留存）：四宿主组合 `MS0.24.10 + Permission Defaults 0.2.5 + Plan Strict 0.1.13` 72/72（4 次真实 Plan 卡点击）通过，Alpha opt-in（读审查 0 / counter +1，混合读执行写拒绝）与 opt-out（`safeCalls=false` 读审查 1 / counter 0，混合两项皆阻断）通过；PTC 纯算术对照 6/6。本地原始日志与完整未裁剪 JSON 留存于本机隔离证据目录 `<隔离证据目录>`（不入库）。
- 发布状态：`package.json` 版本保持 `0.24.10`，**未发新 npm 包、未打 tag、未创建 GitHub Release**；仅按纯兼容标注/文档更新推送 `main`。