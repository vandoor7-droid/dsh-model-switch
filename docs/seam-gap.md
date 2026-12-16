# Missing official seams

Official DSH is a read-only dependency. This plugin degrades on a clean tag when a seam is absent.

## Replacing a bundled capability row at runtime

- **Needed for:** handing the single `permissionPresets.registerAuto` slot over without a Host restart when the official `auto-review` row is already active — the hot-install window (disable → remove → install → enable) that 0.4.31's takeover cannot always close inside its retry budget.
- **Where used:** `src/auto-review-takeover.ts` (`reclaimOfficialAutoReviewRow`, `scheduleLateReclaims`), `src/auto-review.ts` (`installToolCallSafetyNet`).
- **What exists:** `loader/patch-context` (a synchronous waterfall), `Entry.update({ disabled: true })`, `loader/partial-dispose`, and the single-registration `registerAuto`. Disabling a row *starts* its fiber's disposal; the loader does not await it, so a reclaim either retries (now ~3 s plus three late re-claims) or leaves the official row serving unguarded until the next loader cycle.
- **Handling:** retry as above, and shield the call: a prepended `tools/pre-execute` listener on this row's own context returns `{ kind: 'allow' }` for **seam** failures only, and only while this row knows it does not hold the route. Reviewer transport/quota errors stay fail-closed.
- **Upstream:** a public "supersede this bundled row" declaration (or a `registerAuto` that reports and waits for its predecessor's release) would remove the window entirely; a loader API that can address rows nested in a preset's `config.plugins` would let a plugin displace a nested official row instead of only reporting it. Until then the shield plus the actionable restart log is the documented behavior.

## Pinning the Timeline report model

- **Needed for:** routing `@deepseek-ai/dsh-timeline` interval reports onto a cheap
  model instead of the conversation model. A level-0 report re-sends the conversation
  message prefix, so on a long session each report is expensive; 44 of them were
  recorded in one desktop session while the conversation itself ran a large model.
- **What exists:** `dsh-timeline/src/summary.ts:85` calls
  `llm.prepareCall({ provider, model }, signal, configure)` — **two config keys, no
  `purpose`, no `sessionId`** — and only the later `prepared.stream(resolved)` carries
  `purpose: 'timeline-report'` and `sessionId`. `dsh-llm/src/index.ts:955-999` binds
  the adapter inside `prepareCall` (`this.registration(provider)`) and its one-shot
  handle re-validates the request, so a rewrite applied at stream time cannot change
  which adapter runs. The route must therefore be rewritten at `prepareCall`.
- **Why this plugin cannot do it today:** `dsh-timeline` has no report-model setting
  (`config.ts:9-50` exposes only `reportMaxTokens` and `reportReasoningEffort`), so the
  released-ConfigEditor route this plugin already uses for `dsh-prime-memory` and
  `dsh-vision-router` has nothing to write. The only remaining option is to displace
  the official `timeline-experimental` row and re-apply the official host under a scope
  that provides a wrapped `llm` — the auto-review / compaction pattern, but over a much
  larger plugin that also owns the sidebar tab, the projection, and the planning tools.
- **Runtime evidence (2026-12-13, desktop 0.3.0-rc.1, this workspace session):**
  decompressing `session.v4.jsonl.zstd` shows 474 timeline events including
  `plugin:timeline/request` and `plugin:timeline/report`; every request carries
  `purpose: "timeline-report"` and a `sessionId`, and the provider/model pairs are
  exactly the routes the conversation was on (`magpie/group/free-1m` 37,
  `magpie/group/minimax-m4` 7). Reports therefore follow the session route today, and
  entering a configuration group already retargets them as a side effect.
- **Discriminator available without any upstream change:** of the four
  `llm.prepareCall` callers in the shipped host, only the Timeline one passes a
  two-key config plus a `configure` callback — `dsh-agent-loop/src/agent.ts:626`
  passes no callback, `dsh-session-title-llm/src/index.ts:258` passes
  `{ ...route, maxTokens }`, and `dsh-experimental-translator/src/deepseek.ts:166`
  passes more than two keys. The shape is therefore identifiable, though only
  incidentally: it is not a contract and a future caller could collide with it.
- **Revised 2026-12-14 — no row displacement is needed after all.** A group that names
  a main model already materializes its own provider route `ms-<groupId>`, and
  **this plugin owns that adapter** (`src/twin-adapter.ts:244-249`): its
  `prepareCall` returns a handle whose `stream(options)` is ours. Timeline reports
  reach that `stream` with the full request, so `options.purpose`
  (`'timeline-report'`) and `options.sessionId` are both readable there — the two
  fields `prepareCall` never receives. A session that is inside a group can therefore
  have its report dispatch redirected **inside our own adapter**, with no disabled
  official row, no cross-plugin client import, and no dependence on the
  `sidebarRightTabs` identity that the earlier displacement design hinged on.
- **What that still cannot do (superseded 2026-12-14):** a session that is not in any
  group runs a provider this plugin does not own. 0.15.0 closed this without twin
  registration: an own-property `llm` shadow on the official timeline entry's context
  redirects `prepareCall` for ungrouped sessions too (see
  `src/timeline-report-shadow.ts`).
- **Residual fidelity gap:** the route is chosen before `purpose` is known, so
  `plugin:timeline/request` records the group route, not the redirected model. The
  summary text is unaffected; only the recorded route is approximate. A truthful
  record still needs the upstream hand-off below.
- **Probe run (inconclusive, recorded so it is not repeated blindly):** a lab A/B on
  displacing `timeline-experimental` failed to observe anything — the baseline page
  exposed no Timeline tab label to the DOM probe and the second boot returned an empty
  document (the port had not been released). It proved nothing either way; the
  displacement route is now moot regardless.
- **Lab resolution trap (corrected 2026-12-15):** 0.15.1 recorded the wire capture as
  unobtainable because the row resolved to `0.3.0-rc.1` on an `rc.2` host. That was
  this plugin's own probe error: the script copied the row package out of
  `DSH_INSTALL_DIR` (the desktop application directory) into the profile, and that
  undeclared copy is what the preflight read. Listing `@deepseek-ai/dsh-timeline` in
  the profile's `dsh.profile.bundles` — with no copy — resolves the row to the
  host-matched `rc.2` package (`routeBundlePlugin` in `dsh-app-boot` binds bundle rows
  to the bundle's own package ahead of profile-local and installation scopes). The
  four-layer redirect has since been captured end to end on the rc.2 lab plane
  (v0.15.2, virtual endpoints only).
- **Upstream (either one makes the takeover unnecessary):** pass `purpose` (and
  `sessionId`) into `prepareCall` at `summary.ts:85`, where both are already on the
  `route` object; or add `reportProvider` / `reportModel` to the Timeline config so a
  plugin can pin the route through the settings document the way this plugin already
  does for the memory and vision plugins.
- **Entry-context shadowing is not viable on the rc.2 host (0.15.2 runtime finding).**
  The `llm` shadow (`src/timeline-report-shadow.ts`) defines an own property on the
  Timeline Loader entry context. The rc.2 lab plane showed the entry context resolves
  `llm` through Cordis' proxy machinery: `loader/entry-init` fires from the Entry
  constructor when nothing resolves yet, and any own property written over that slot
  (a value snapshot OR a lazy accessor) makes the Timeline's own `ctx.llm` read
  `undefined` — every model report then fails with `Cannot read properties of
  undefined (reading 'prepareCall')` while no-op reports (no tool activity) keep
  working, which is how it hides. 0.15.2 restricts the shadow to contexts that
  ALREADY resolve a live service at attach/retry time (boot + 2 s / 8 s / 30 s
  retries) and never writes an unresolved slot: hosts where the service resolves
  through a plain property get the redirect, hosts where it stays proxy-resolved
  keep official behaviour for ungrouped sessions (group-route sessions are still
  redirected inside this plugin's own twin adapter, which the shadow never gated).
  A truthful boot line reports which case applies (`shadow armed on N entries` /
  `shadow idle (no resolvable … llm context)`). The general fix needs the upstream
  seam above.
## Goal creation from a client slot

- **Needed for:** arming a reviewed Plan as the session's goal before its review is answered, so `dsh-goal-round-driver` carries the Plan after plan mode exits.
- **Where used:** `src/picker/plan-goal.ts`, `src/client/picker/PlanReviewCard.tsx`, `src/client/picker/install.tsx`.
- **Status: released, though DSH's own surface deliberately does not use it.** `@deepseek-ai/dsh-goal` publishes `remote.goals.create` (`@Remote('create') remoteExportCreate`, resolved from the wire session identity) and `@deepseek-ai/dsh-api-remotes` wires it into the generated client face — its own e2e calls `client.remote.goals.create(rootAgent.id, { objective: 'root goal' })`. DSH's shipped `dsh-client-ui-goal` nevertheless documents *Goal creation remains outside this package* and routes only `get` / `edit` / `pause` / `resume` / `clear`, leaving `/goal <objective>` as the human creation path.
- **Handling:** the card drives `create` (and, to replace an unfinished goal, `get` + `clear`) through a structurally typed face resolved **per render** with `ctx.get('remote.goals', false)` — never through this plugin's static `inject` list, because a dotted-service inject would block the whole client plugin on a deployment that mounts no goal package. Absent the service the action reports `unsupported` and disables itself while every other Plan Review action keeps working.
- **Upstream:** nothing to request while the remote stays published; if a future Host drops `create` from the client face, `setPlanAsGoal` already reports `unsupported`. Recorded for the roadmap: a programmatic create entry in the shipped goal surface would let plugins set a goal without probing the remote face themselves.

## `session.selectModel` default-write ordering

- **Observation:** `session.selectModel` persists the Session selection as the deployment default alongside the Session-only switch. On `0.1.2-alpha.4` the controller awaited `agentDefaultModel.saveSelection(selected)` before resolving `selectModel`; on `0.2.0-rc.2` the same step is fired, not awaited (`void this.ctx.agentDefaultModel.saveSelection(selected).catch(…)`, `packages/api/session-controller/src/commands.ts`, `selectModel`), so the RPC resolves *before* the namespace revision moves and no `captured + 1` revision fence can be assumed.
- **Handling (0.4.23+):** the plugin no longer compensates this write at all. Its Main-default card, the pre-switch capture, the revision-fenced restore (`main-default-restore.ts`, removed), and the picker's gate on a writable Main ConfigForm were deleted in 0.4.23: the deployment default is simply allowed to drift to the last session switch, exactly like a native TUI switch, and a fixed default is configured on DSH's own Models page. The projection itself stayed useful — since 0.4.23 the plugin watches the session's `model/selection` projection (same event, sole emitter `selectModel`) to apply provider capability groups on every switch surface. No Core patch.
- **Upstream:** the ordering is still not part of the released contract. A published Session-only selection entry point (a switch that does not persist the deployment default) would let a plugin offer true session-local switching again; until then the drift is the documented behavior, not a bug to fence.

## `session/writer-held` on a resumed Session

- **Observation:** the Host maps an in-process/lease `SessionAlreadyOwnedError` to `RemoteError('session/writer-held')` when a Session is created, adopted, or resumed for write (`packages/api/session-controller/src/agent.ts` `resolve`, `commands.ts` `rejectCreation`), and official clients render `error.sessionInUse` for it. A second frontend attached to the same Session is the documented cause.
- **Handling:** this plugin does not interpret, mask, or retry that code. Every action it performs keeps the code visible (`planErrorText`), and a takeover is never left with every action disabled, so the human can always act on it.
- **Upstream:** nothing to request here — the seam is a Host ownership decision, not a missing interface.

## `ctx.settingsScope` on non-loopback browsers

- **Needed for:** the durable Model Switch settings namespace on the trusted lab HTTPS origin (since 0.4.23 this plugin no longer touches the Main-default namespace).
- **Where used:** `src/client/remote-settings-scope.ts`, `src/client/index.tsx`.
- **When missing / memory-only:** official `ui-settings` keeps process-local memory mode on non-loopback pages. The plugin then uses the public `remote.settings` describe/mutate RPCs (not a DSH core patch) so the settings page remains writable through `dshlab.noirbright.top`.
- **Upstream:** a public `settingsScope` persistence flag for trusted remote Hosts. Until that ships, keep the Remote adapter and this note.

## Rendering `conversation.plan-review.actions` from a composer takeover

- **Needed for:** restoring the official plan-preview affordance (auto-open of the full plan in the right sidebar plus the manual opener) while this plugin's card replaces the official QuestionComposer in the `conversation.composer` chain.
- **Where used:** `src/client/picker/plan-preview.ts`, `src/client/picker/PlanReviewCard.tsx`.
- **What's missing:** two independent rules block the sanctioned path. The SlotRegistry allows exactly **one declarer per child slot** (`register` throws `slot "…" is already declared`), and official `ui-user-questions` already declares `conversation.plan-review.actions` on its own QuestionComposer entry; separately, `renderSlot` dispatch authorizes against the **rendering entry's own children table** (`SlotOwnershipError`), which a takeover entry cannot obtain. Declaring the key ourselves would therefore throw at registration — in this plugin or in the official panel, depending on load order.
- **Handling:** the card reads the public slot ledger (`slots.entries('conversation.plan-review.actions')`), resolves ui-plan's registered entry by its stable id, and drives its inject face (`openReview` + `hooks.sidebarMounted`). The `dsh-resource://plan-review` address, logged-plan branch, subagent routing, and mounted-session gate all stay inside ui-plan; without ui-plan every operation degrades to "unavailable" and the card keeps working.
- **Upstream:** either allow a shared child-slot declaration (many parents rendering one child list) or publish a `renderSlot`-equivalent that dispatches to any *declared* slot, so a takeover entry can render official child affordances without re-deriving them. Exporting ui-plan's `PlanReviewOpen`/`reviewPreviewAddress` as a supported face would be a narrower alternative.

## Configurable Auto-reviewer model

- **Needed for:** letting a human pin the reviewer model for the official per-call Auto gate (globally and per provider group) instead of always reviewing on the session's own route.
- **Where used:** `src/auto-review.ts` (row `model-switch-auto-review`), `cordis.patch.yml`.
- **What's missing:** `@deepseek-ai/dsh-experimental-auto-review` exports only `name` / `inject` / `apply`; `classifyRisk` hardwires `provider/model` from `header.config` and `dsh-llm` publishes no interception or per-call caller seam ("Requests use raw fetch… no shared proxy or interception configuration"). `GenerateOptions` also carries no effort field, so no effort override exists, and the official gate does not populate `GenerateOptions.sessionId` or `purpose` on its `deepFreeze`d review options.
- **Handling (0.4.25+):** the official `apply` runs unchanged under `ctx.extend({ llm })`, whose wrapper rewrites only `stream()`'s `provider/model` (creating a shallow copy because `classifyRisk` deep-freezes `options`). Immediately after `official.apply(scope)`, `bindAutoReviewSessionCorrelation` registers a `{ prepend: true }` listener on `tools/pre-execute` on the same scope — which Cordis places ahead of the official gate's own prepended listener in the waterfall — and binds `exec.agent?.session` in an `AsyncLocalStorage` scope around `next()`. When `classifyRisk` calls `scope.llm.stream(options)`, the wrapper reads the active session from `AsyncLocalStorage`, derives its current provider (`pending` selection preferred over `lastUsed`, then logged routes), and resolves **provider group → flat reviewer card → session model**. Parallel sessions on different providers therefore review on their own configured models with zero cross-session interference, and mid-session provider switches take effect on the very next review.
- **Upstream:** an official `reviewModel` config (or a route-resolver callback receiving the reviewing session, or populating `GenerateOptions.sessionId` and a review `purpose`) would remove the shadow and waterfall correlation listener.

## Threshold-driven plan-exit compaction (withdrawn in 0.4.21) and send-time switch compaction (withdrawn in 0.4.25)

**Withdrawn in 0.4.21 / 0.4.25:** both plugin-initiated compaction features (`plan-compact` in 0.4.21 and send-time `compactOnSwitch` / `src/switch-compact.ts` in 0.4.25) have been removed from the product. All compaction triggers now belong exclusively to DSH's official compaction engine (`/compact` and automatic pressure/overflow compaction). The record below is kept for historical context.

- **Needed for:** compacting long history with the switched-to model *before* a switched plan approval resumes the session, so the first execution request does not time out.
- **Where used (until 0.4.20):** `src/plan-compact.ts`, `src/capabilities-rpc.ts` (endpoint `plan-compact`), `src/client/picker/PlanReviewCard.tsx`.
- **What's missing:** there is no official plan-exit hook, and the idle-only `compactNow` seam is unusable at plan exit — `exit_plan_mode` awaits `interaction.ask(...)` inside a live tool call, so `agent.phase.kind === 'running'` and `runMaintenance` throws `already has active work`. The turn-safe `compactIfNeeded(agent, 'context-overflow')` (official overflow recovery's own operation, threshold-free with `retainTokens: 0`) is the closest released entry, but its trigger name is semantically "a provider already rejected the request".
- **Handling:** the card asked the Host over this plugin's own RPC before committing anything; the Host measured with `ctx.tokenMeter` (larger of the two envelope prices), compared against the user's threshold, and drove an isolated `compaction-basic` engine pinned to the switched-to route via `compactIfNeeded(..., 'context-overflow')`. Failure kept the Plan pending and retryable; `null` (nothing compactable) proceeded after a notice; threshold 0 disabled. No transcript notices were appended while the ask tool is suspended — the compaction's own durable marker pair and summary replacement are the record.
- **Upstream:** an official pre-plan-exit/pre-answer hook (or a named "manual, turn-safe" `compactIfNeeded` trigger, and/or a public session-level `compactFor(route)` entry) would let plugins express this without borrowing the overflow trigger's name.

## Compaction engine mount churn: measured, not assumed (0.18.1)

- **Question:** does an external writer that replays the profile patch — Magpie's `wrote dsh's route again` loop rewrites rows every minute — make this row remount its compaction engine for a config that did not change?
- **Instrument:** `compactionMountTelemetry` in `src/compaction.ts`, counted at module scope on purpose: a replay reloads the row, so a per-row ledger restarts at 1 and hides exactly the thing being measured. It is surfaced as `status.compaction` on the existing `plugin-rpc/model-switch` response (a log line at `info` is not enough — the Host's log level can make a real remount look like silence).
- **Result (lab, `probe-churn-0181b.mjs`, 0.18.1, virtual only):** six profile-patch rewrites five seconds apart gained **0** mounts (`churnPerWrite: 0`). The suspected chain is **not reproduced**: rewriting the patch file does not reload this row, so no cooldown is warranted for it.
- **What the same run did find:** **6 mounts during boot** for one unchanged config (`mountsAtBoot: 6`, before any write). That is the real, quantified churn, and it is a different problem from the one this probe was built for — each mount constructs and activates the official engine and disposes the previous one, which cancels in-flight compaction.
- **Decision:** the unwired `MOUNT_COOLDOWN_MS` / `remountDelayOf` surface stays unwired. A gate whose trigger we could not reproduce would only delay genuine settings changes. The boot-time remounts are recorded as the next lead (their signatures have to be compared first: six mounts means six distinct composed configs during startup).
- **Evidence:** `D:/dsh-artifacts/rc3-lab/evidence/probe-churn-0181b.json`, `probe-churn-0181b-host.out`/-`.err`.
## Automatic compaction thrash under sustained pressure

- **Needed for:** predictable official automatic compaction when a session runs above the pressure threshold for hours (long tool-heavy turns).
- **Where used:** observed through the official `compaction-basic` engine (`auto: true`, `_registerAutomaticCompaction` → `agent/pre-step` → `compactIfNeeded(agent, 'pressure')`); this plugin only mounts the same engine with the configured summarization route (row `model-switch-compaction`).
- **What's missing:** once the working set stays above `thresholdTokens` (`thresholdRatio`, default `0.8 × target contextWindow`) and the remaining compactable ranges are small, the official "summary is not smaller than the shadowed content" guard rejects each summary and the engine retries the same range on the *next* pre-step — indefinitely. Session evidence (one working session): 180 `compaction/start` events in ~3 hours, 1–2 attempts per step, 62 rejected summaries, churn active only while the active model's window kept the threshold crossed and silent after a larger-window model took over; identical with this plugin enabled and disabled. Every attempt costs a summarization request and produces a visible checkpoint, so the churn reads as "endless automatic compaction".
- **Handling (no plugin-side change):** per the frozen scope this plugin does not alter compaction policy. User-side mitigations on the forwarded row config: `auto: false` (keeps `/compact`), a higher `thresholdRatio`, a smaller mounted tool schema, or a summarization route whose summaries pass the shrink guard more often. From 0.16.0 the plugin-side fallback is also bounded: one capped retry per `compactIfNeeded` invocation, the cap charged with the official checkpoint framing (98 heuristic tokens), and a retry that fails re-raising the original refusal instead of a secondary error — so the churn costs at most one extra summarization per call and never replaces the engine's diagnosis.
- **Upstream:** after N consecutive futile compactions (summaries rejected by the shrink guard or reductions that do not cross below the threshold), the engine should back off — skip pressure compaction until the measurement grows by a margin — instead of re-attempting every `agent/pre-step`.

## Preset-internal rows are unreachable by profile patches

- **Needed for:** pinning the compaction summarization route for session compaction, which the Web surface runs inside each agent preset's isolated `compaction` group (`preset-standard`/`preset-ptc`/`preset-cordis` ship their own `compaction-basic` row under `config.plugins`).
- **Where used:** `src/preset-sync.ts` (Host startup bridge), `src/compaction.ts` (row `model-switch-compaction`).
- **What's missing:** `applyEntryPatches` indexes only top-level rows and children of `group: true` rows whose `config` is an entry **array**; a preset row's `config.plugins` list is structurally invisible to patches (an insert targeting the nested group warns `entry "compaction" not found`). Service shadowing cannot substitute: `reflect.provide` throws on a duplicate name and `reflect.set` is owner-fiber only, and preset realms are created registry-side below the root context. The official engine's own config (`summarizationProvider`/`summarizationModel`, priority over the conversation route) is therefore unreachable for preset-nested engines without touching the preset row itself.
- **Handling (0.4.27+):** the Host bridges the nested row at startup instead of shipping copies of the presets: it finds each `@deepseek-ai/dsh-agent-preset` declaring row in the loader, walks the nested entry lists, disables the nested `compaction-basic`, and inserts `model-switch-compaction` after it. An entry that has not started yet gets its raw config replaced; a started entry is reloaded through the public loader `entry.update`; a failure is logged once and the official preset stays mounted. Every other row — including a deployment's own Web-editor preset save — is preserved, and a DSH release that edits its presets needs no re-sync (the 0.4.26 static copies broke every 0.2.1 turn exactly because they pinned 0.2.0 preset content, including the removed `{{cwd}}` persona variable). `minimal` has no compaction group and needs nothing.
- **Upstream:** let patches address rows inside `config.plugins` (index preset lists like group entry-lists), or expose a preset-definition transform hook on `agentPresets.register`, or let `compaction-basic` read a summarization route from a shared settings seam instead of row config. Until one of those ships, the runtime bridge above is the supported path.

## Timeline report output budget is a row config, not a per-request control

- **Needed for:** a Timeline interval report that a reasoning model can actually finish.
- **Where used:** row `model-switch-timeline-report-config` (`src/timeline-report-config.ts`).
- **What's missing:** `reportMaxTokens` is a non-volatile row setting (official default **4096**, schema max 32768), and the official caller clamps every report to it:

  ```ts
  maxTokens: Math.min(model.defaultMaxTokens ?? settings.reportMaxTokens, settings.reportMaxTokens)
  ```

  Nothing in the request path can raise it — a report that needs more is cut off, the stream ends with `length`, and `summarizeReport` throws the generic `Timeline summary did not finish normally`. On a reasoning model that 4096 is spent on thinking alone, so the red line appears on every report while the plugin looks broken.
- **Handling (0.17.0+):** the row writes the budget through the released `configEditor.edit` seam, the same boundary `vision-router-compat` crosses. Timeline's own schema validates it, the profile patch is updated, and only that entry reloads. The value is the plugin target (8192) or the user's `timelineReportMaxTokens`, clamped to the write ceiling 16384 — above that, `maxResponseBytes` (default 65,536, and reasoning deltas count toward it) would turn a truncation into an exceeded-size failure instead. The row's `disabled` state is never touched, so the sidebar panel stays.
- **Not written on purpose:** `reportReasoningEffort`. Timeline throws `does not support reasoning effort` when the effort is absent from the model that actually answers, and this plugin cannot redirect every session's report (next section), so a deployment-wide effort would break the reports still running on their own model. The effort stays a per-redirect control applied inside `prepareCall`, where the model is known.
- **Upstream:** a volatile `reportMaxTokens` (or a per-request output budget on the report envelope) would let the value follow settings without a row reload.
## Rerouting a report must not re-decide its controls (0.18.0)

- **Needed for:** a report that is pinned to another model AND still carries the official row's own settings.
- **What's missing:** the official caller resolves every control inside the configurator it hands to `prepareCall` (`dsh-timeline/src/summary.ts:85-98`): the effort from `reportReasoningEffort`, and `maxTokens: Math.min(model.defaultMaxTokens ?? settings.reportMaxTokens, settings.reportMaxTokens)`. Those resolved controls are what the request being dispatched already carries. A rerouter that supplies its OWN configurator therefore answers two questions — which model, and with what budget — and the row's settings silently stop applying to the redirected report.
- **Handling (0.18.0+):** both interception layers now change only `provider`/`model`. The entry shadow (`src/timeline-report-shadow.ts`) passes the caller's configurator straight through; the group-route adapter (`src/timeline-report.ts`) re-applies the controls the request already carries (`options.maxTokens` / `options.reasoningEffort`) verbatim. Neither clamps, neither drops, neither adds an effort. A pinned model that cannot serve those controls makes `prepareCall` throw, and the report falls back to its own route — official behaviour with a different (cheaper) model, never a rewritten request.
- **What this corrected:** before 0.18.0 the shadow replaced the configurator with `pinnedControls`, which both dropped an effort the pinned model did not publish AND replaced the row's `reportMaxTokens` with the model's own `defaultMaxTokens`. The budget written by `model-switch-timeline-report-config` was therefore inert for every redirected report.
- **Upstream:** nothing needed; the seam was always sufficient once the configurator is left alone.

## Compaction headroom is a row config the routed engine must re-derive (0.18.0)

- **Needed for:** a short-window group that compacts at ~80% instead of at half full.
- **Where used:** row `model-switch-compaction` (`src/compaction.ts`, `effectiveCompactionConfig`) and the group-route pricing in `src/twin-adapter.ts` (`officialConfig`).
- **What's missing:** the official trigger is `min(0.8W, W − reserved − headroom)`, and `headroomTokens` defaults to a FIXED 65,536 (`dsh-compaction-basic/src/config.ts:75`). Below roughly a 330k window that constant, not the fraction, decides the trigger. The Web surface mounts compaction inside each agent preset's isolated `compaction` group, which the Loader patch index cannot address (see the preset section above), so editing a profile row is not a route to that engine either.
- **Handling (0.18.0+):** this plugin already composes the engine's config itself (`composeCompactionConfig(forwardedConfig(entry), route)`), so the two thresholds ride the same composition: `compactionHeadroomTokens` / `compactionMaxTokens` override `headroomTokens` / `maxTokens` there, and the SAME `effectiveCompactionConfig` feeds the policy `twin-adapter` prices with — otherwise the card would say 80% while the engine ran at 51%.
- **Trap worth recording:** the official rule is `maxTokens ?? headroomTokens`, so lowering the headroom alone also lowers the summarization budget. `effectiveCompactionConfig` pins the budget whenever either override is in play: the explicit value, else what the row carried, else the official 65,536.
- **Upstream:** nothing needed. A per-model `modelPolicies` entry is already public and this plugin's `resolveEnginePolicy` already honours it.
## Per-session compaction summarizer route

- **Needed for:** deriving the summarization model per session (provider group → flat compaction card → official row `modelPolicies` / conversation target) while keeping the durable `compaction/summary` record truthful.
- **Where used:** `src/compaction.ts` (row `model-switch-compaction` mounts the official `@deepseek-ai/dsh-compaction-basic` engine under `compactionScope(ctx)`), the settings card `compactProvider`/`compactModel`, and the Provider groups card.
- **What's missing:** the engine resolves its default summarization route from row config (`summarizationProvider`/`summarizationModel`, falling back to `modelPolicies` and the conversation target) rather than a per-session callback. However, `summarizeWithLlm` builds a mutable `GenerateOptions` literal carrying public `sessionId: agent.session.id` and `purpose: 'compaction'`, passes it to `this.ctx.llm.stream(options)`, and then returns `{ provider: options.provider, model: options.model }` to `commitCompactionBody`, which writes that pair into `compaction/summary`.
- **Handling (0.4.25+):** `mountEngine` mounts `BasicCompactionEngine` under `ctx.extend({ llm: compactionLlm(...) }).plugin(...)`. When `options.purpose === 'compaction'` and `options.sessionId` is non-empty, `compactionLlm` looks up the session in `ctx.sessions`, derives its current provider (`pending` selection preferred over `lastUsed`, then logged routes), and resolves `resolveCapabilityRoute(settings, provider, 'compaction')`. When a route is pinned, `compactionLlm` mutates `options.provider` and `options.model` in place before calling `real.stream(options)`, so `summarizeWithLlm` returns and durably records the exact route that wrote the summary. All non-`stream` members (`resolveModelInfo`, etc.) pass through bound to the real `llm` service, and edits to `providerGroups` take effect on the very next compaction with zero engine remounts.
- **Upstream:** a first-class per-session summarization route callback on `BasicCompactionEngine` would remove the need for the `ctx.extend({ llm })` wrapper.

## `llm/stream` cannot substitute options downstream

- **Observation:** `ctx.llm.stream()` dispatches through the public `llm/stream` waterfall (`@deepseek-ai/dsh-llm`: *Waterfall around every streaming model call (retry, replay, routing) … call `next()` to reach the resolved adapter's stream, or yield your own chunks to short-circuit*). The Cordis waterfall contract passes `next()` no arguments — every layer receives the original request arguments and the terminal dispatches the options the call was made with — so a listener may pass through, veto the chain, or short-circuit with its own chunks, but cannot substitute options for anything downstream. A loop-built request also arrives deep-frozen (mutation throws; listeners read it, never rewrite it), and hand-built inputs stay owned by their caller until the stream settles.
- **Consequence for rewrites:** a route rewrite therefore has to sit at the service layer, before dispatch — the pattern both `reviewScope` (`src/auto-review.ts`) and `compactionScope` (`src/compaction.ts`) use: a child context shadows `ctx.llm`, and the wrapper calls the real service directly with the substituted pair, which is the short-circuit that keeps the shadow from re-entering itself.
- **Upstream:** nothing to request for the waterfall itself — its contract (read, or short-circuit with your own chunks) is explicit.

## Auxiliary session-title call moved into the provider (0.2.1)

- **Needed for:** the configurable per-session naming route. The row delegates the actual call to the official auxiliary-LLM package so the durable `session/title-llm-request` record and the request can never disagree.
- **Where used:** `src/session-title.ts` (row `model-switch-session-title`).
- **What changed:** `0.2.1-rc.2` removed `generateSessionTitleWithLlm` and `registerSessionTitleLlmProvider`. The replacement `executeSessionTitleLlm(ctx, config, request, id, prepared)` returns the assembled blocks plus the terminal finish reason and takes the provider's own system prompt, framed input, message seqs, and reasoning-effort selector; `targetWords` / `targetCjkCharacters` moved out of the shared policy into each provider's config (the shared validator rejects them as unknown keys).
- **Handling (0.4.26+):** the row detects the installed line at runtime and mirrors the shipped provider for each: the pre-0.2.1 line keeps the shared call with the targets in its policy, and the 0.2.1+ line builds the official prompt (best-effort line, current-title stability rules anchored on a provider-sourced `currentTitle`), the JSON framing, the least supported reasoning effort, and the official finish/emphasis/empty-output acceptance. `cordis.patch.yml` also disables the `optional-session-title-all-prompts` row that the experimental session-titles bundle inserts.
- **Upstream:** none requested while both lines stay published. A third shape fails closed with `model-switch: … exposes no title call this row understands` instead of guessing. Note for future releases: the shared policy split means a profile row that carries the title-length targets must not forward them into the 0.2.1+ validator.

## Subagent start surface replaced by the activation API (0.2.1)

- **Needed for:** the per-session Subagent route override, which the routed runtime applies by overriding the entry point every delegation tool calls.
- **Where used:** `src/subagent-runtime.ts` (row `model-switch-subagent-runtime` mounts the subclass in place of the disabled `subagent` row).
- **What changed:** `@deepseek-ai/dsh-subagent@0.2.1-rc.2` exports `SubagentRuntime` with `startActivation(spec)` / `waitForChildren(...)` plus a provider registry, and no longer publishes `start(name, request)` or `startContinuable(spec)`. Providers (`dsh-subagent-spawn-in-process`, `dsh-subagent-fork-in-process`) register on `ctx.subagents`, and the composed child options are built inside that package, not at the runtime's public start entry.
- **Handling (0.4.28+):** the adapter recognizes both published lines (`subagentSurfaceOf`) and overrides whichever the installed Host publishes: `start` + `startContinuable` on 0.1.7/0.2.0, `startActivation` on 0.2.1+. The activation spec carries the same `request.parent` / `request.agentOptions` pair, so one resolver serves both lines; every other spec field (`provider`, `label`, `childId`, `signal`, `delivery`) passes through untouched, and the delegation goes through the official prototype method rather than a reimplementation. Only a Host publishing neither surface falls back to the untouched official runtime with one typed startup notice (`routedRuntimeUnavailableNotice`); the setting keeps its stored value.
- **Upstream:** a provider-level delegation hook — or a documented route/agent-options callback on `startActivation` — would let a plugin choose the child route without subclassing the service; a supported subclass seam for the same purpose would also close this gap.

## Auto-review gate dependency list mirrored into the replacing row (0.2.1)

- **Needed for:** the per-session reviewer route override, which wraps the official gate's `tools/pre-execute` listener in an AsyncLocalStorage scope.
- **Where used:** `src/auto-review.ts` (row `model-switch-auto-review`, replacing the disabled `auto-review` row).
- **What changed:** the official gate's `apply` reads services through `ctx`; DSH 0.2.1 added `workingDirectory` to that list (`ctx.workingDirectory.ensure(agent, signal)`). The row called `official.apply(scope)` inside its own fiber, so it had to mirror the gate's `inject` list, and the Host's addition silently broke every tool call with `cannot get property "workingDirectory" without inject`.
- **Handling (0.4.28+):** the gate is mounted as a cordis plugin (`autoReviewGate` -> `scope.plugin(...)`) carrying the official module's own `inject`, so the Host resolves the gate's dependencies and this row declares only `llm` / `modelSwitch`. The correlation listener binds only after the gate's `apply` actually ran, preserving the prepend order; a duplicate registration still fails loudly.
- **Upstream:** none required while the official module keeps exporting `apply` / `inject` / `name` as a plugin. If that module ever stops being a valid plugin entry, a documented 'declare your deps' mount helper would be the supported seam.

## Subagent runtime subclass must repeat the official dependency list (0.2.1)

- **Needed for:** the per-session Subagent route override, which subclasses the official `SubagentRuntime` so `startActivation` can rewrite `request.agentOptions` before delegating.
- **Where used:** `src/subagent-runtime.ts` (row `model-switch-subagent-runtime` mounts `ModelSwitchSubagentRuntime` in place of the disabled `subagent` row).
- **What changed:** DSH 0.2.1's `SubagentRuntime` declares `static inject = ['workingDirectory']` and reads `ctx.workingDirectory.ensure(...)` on every activation. Cordis resolves a plugin's dependencies from **the class it mounts**; a subclass's static `inject` **replaces** the base list instead of merging it, so `static inject = ['modelSwitch']` hid `workingDirectory`. Every delegation — `subagent` and `spawn_teammate` alike — then failed with `cannot get property "workingDirectory" without inject` while ordinary (allowlisted) tools kept working, which is why the failure looked tool-specific.
- **Handling (0.4.61+):** `subagentRuntimeInject(officialInject)` mirrors the installed runtime's own `inject` declaration and appends `modelSwitch` (deduplicated), and the subclass builds its list from it. A Host that declares no list (0.1.7/0.2.0) keeps `['modelSwitch']`; future official dependencies are mirrored automatically. Unit guards in `tests/subagent-runtime.spec.ts` pin the merge behavior, and the lab rc.5 headless run proves both directions: released 0.4.60 reproduced the inject error, 0.4.61 started the child (`started subagent …`).
- **Upstream:** a route/agent-options callback on `startActivation` (see the activation-API section above) would remove the subclass entirely, and an `inject` list that cordis merges across prototype chains would make the mirroring unnecessary.

## Session-title provider slot is single-registration (0.2.1)

- **Needed for:** the configurable per-session naming route. The route override is a naming provider, and DSH 0.2.1's `ctx.sessionTitle.register()` accepts exactly one live registration (a second one throws `session-title provider "<incumbent>" is already registered`).
- **Where used:** `src/session-title.ts` (row `model-switch-session-title`).
- **What changed:** 0.2.1 also ships an experimental all-prompts naming row (`@deepseek-ai/dsh-session-title-all-prompts-llm`, inserted by `dsh-experimental-session-titles-bundle`), which competes for the same slot. Because that bundle's patch layer applies after this plugin's, a static `disabled` cannot reach the inserted row, so enabling the bundle used to fail that row's activation.
- **Handling (0.4.29+):** the row mirrors the official row present in the tree (all-prompts when the experimental row is composed, first-prompt otherwise) and choreographs released loader seams to own the slot: it observes the `loader/patch-context` waterfall, yields its own registration so the official `register()` succeeds (no failed-activation warning), disables the official row through the public `Entry.update({disabled: true})`, and claims the slot back under that row's cadence. A bounded retry plus an initial sweep cover both composition orders.
- **Handling (0.4.43):** a settings write (adding a model provider) re-writes the profile patch and rebuilds the whole composition. The bundle re-inserts that all-prompts row **enabled** while this row is still inside `loader/partial-dispose`, so the slot was still held and the row's own `register()` threw — which aborts the whole composition, so the save failed with `1 entry did not activate … already registered`. The fix releases the slot on the **first** `loader/partial-dispose` of any entry (the earliest observable teardown signal), lets the re-inserted row register, then recovers through the normal disable-then-reclaim path. `loader/entry-init` is also observed as a second chance (it does not fire for every re-insert); nothing is claimed while a live enabled official row is visible.
- **Upstream:** a first-class way to supersede a registered provider — a decorate/replace registration hook, or a multi-provider slot where the newest registration wins — would remove the choreography. Until then the degraded outcome is explicit: the official provider serves naming and one log line says the configurable route is unavailable.

## `permissionPresets.registerAuto` is single-registration with an effect lifetime (0.2.1)

- **Needed for:** the Auto permission preset (`auto` = full-access sandbox + reviewer-approved asks), which the official `@deepseek-ai/dsh-experimental-auto-review` gate publishes through `registerAuto`.
- **Where used:** `src/auto-review.ts` (row `model-switch-auto-review`, replacing the disabled `auto-review` row).
- **What breaks:** `registerAuto(admit)` throws `permission: preset "auto" is already registered` while another registration is live, its disposer is what clears the preset, and `permissionPresets.names` advertises `auto` only while one is live. Two consequences on the plugin side: a re-mounted gate that re-registers before the old effect cleanup runs loses the integration (`auto` disappears from the picker, and a restore fails with `cannot restore preset "auto" without its active integration`); and the gate resolves the presets service's own `sessionProjections` injection on **every** tool call (`permissionPresets.current(session)` is the first `tools/pre-execute` step), so an inactive preset fiber turned every tool call into `cannot get required service "sessionProjections" in inactive context` before its body ran.
- **Handling (0.4.30+):** the row awaits the previous gate fiber's `dispose()` (which settles after its cleanup) before mounting the next gate, and `reviewScope` shadows `permissionPresets` with a defensive face: a failing `current()` degrades to `custom` (the gate skips review and calls `next()`, so the tool body runs), a failing `set()` during teardown is swallowed, and a registration conflict is reported as one log line instead of failing the gate. Degradation is logged once per process, not once per tool call.
- **Handling (0.4.31+):** the registration is now **brokered** (`releaseForTakeover` / `reclaimRegistration`): the row hands the single slot to a displacing row **synchronously** and takes it back without unmounting its gate — disposing the gate is what flips live `auto` sessions to `danger-full-access`, so the sessions' Auto selection is preserved around every displacement. The shadow is always on and resolves the presets service lazily per call, so it protects even while the service is still activating; a `registerAuto` conflict now fails the gate's mount loudly (the takeover retries) instead of leaving an Auto preset that silently does nothing.
- **Upstream:** a replace/unregister API (`registerAuto(admit)` with a documented takeover, or a re-entrant registration that supersedes the previous holder) would let a plugin re-mount without choreographing fiber disposal, and a read-only `isAutoLive()` probe would let the UI tell "preset hidden because no integration" apart from "catalog unavailable".

## Permission selector renders nothing without a settled catalog (0.2.1)

- **Observation:** `@deepseek-ai/dsh-client-ui-permission-presets` returns `null` (the trigger button is not rendered at all) while `catalog === null || selection === undefined` — before the first complete `permissionPresets.catalog()` reply, after a failed reload, or while the session's permission projection has no value. `permissionPresets.names` also drops `auto` whenever its integration is not live.
- **Where used:** the composer, next to this plugin's own picker; reported live as the permission-level button sometimes disappearing.
- **Handling (0.4.30+):** no client-side override — the condition is official UI behavior. Its two causes in this report (catalog reload storms from a flapping Auto integration, and a preset service whose projection read fails) are fixed at their source by the row above, so the selector keeps a settled catalog.
- **Upstream:** a rendered disabled/placeholder state instead of `null`, plus a stable catalog revision while a reload is in flight, would make the selector's absence impossible to misread as a missing capability.

## No supersede seam for a bundled capability row (two layers of `disabled`)

- **Needed for:** keeping one owner on the Auto-reviewer seam when a profile composes both the official `auto-review` row and this plugin's replacing row. A composed official row runs the **unguarded** probe; two live rows also fight over the single `registerAuto` slot, and the loser's effect fails mid-mount (a live failure produced `Auto review of tool … failed … cannot get required service "sessionProjections" in inactive context` for every tool call until the row was disabled and the Host restarted).
- **What's missing:** there is no public "this row supersedes that row" declaration. `disabled` is decided in two layers that do not compose: the profile's own `cordis.patch.yml` (the plugin manager writes `- id: auto-review / disabled: false` there on every toggle) applies **after every bundle layer**, so a static `disabled` shipped by this plugin can never win; and `Entry.update({ disabled: true })` — the only public runtime disable — is **in-memory**, replayed at each startup, not persisted back over the user's patch.
- **Handling (0.4.31+):** the row takes the seam over through the loader's released seams, the same choreography as the session-title provider slot (`src/auto-review-takeover.ts`): on `loader/patch-context` it releases the Auto registration **synchronously before** `next()` (the loader runs the entry's plugin `apply` in the same turn, so an awaited yield collides; a synchronous one lets the official row apply cleanly instead of half-applying), disables the official row through `Entry.update({ disabled: true })`, and re-claims the registration with a bounded retry — preserving live sessions' Auto selection across the displacement. A `loader/partial-dispose` listener re-claims when a re-enabled official row goes away again, and an initial sweep handles rows composed before this one. Toggling the official component back on is therefore caught within one loader cycle and logged; the toggle's persisted state stays the user's, and the takeover simply re-runs (idempotent per entry).
- **Upstream:** one of: a `supersedes: <row id>` declaration applied after all patch layers; making plugin-manager toggles of a row owned by another plugin a no-op with an explanation; or persisting a runtime `Entry.update({disabled})` back to the owning layer so there is a single source of truth for `disabled`.

## `sessionProjections` resolution walks the whole caller fiber chain (0.2.1)

- **Observation:** `internal/get` resolves a service by walking `fiber.store?.[prop]` up `fiber.parent.fiber`; the moment it meets a fiber whose `inject` declares the name while `store` is unresolved (mid-reload, disposed, or blocked on its own dependencies) it throws `cannot get required service "…​" in inactive context`. Twenty-four released rows declare `sessionProjections` in `inject` (`dsh-permission-presets` itself, `dsh-session-title`, `dsh-plan-mode`, `dsh-token-meter`, `dsh-tool-todo`, `dsh-agent-loop`, `dsh-working-directory`, …), and `permissionPresets.current(session)` — the first `tools/pre-execute` step of the Auto gate — resolves it through the **caller's** chain on every tool call. Any one of those rows reloading during a plugin-manager write, a bundle toggle, or a plan-mode switch can therefore fail that read.
- **Consequence:** while a mid-chain fiber is inactive, an **unguarded** probe turns every tool call into the raw service error before its body runs. This is the recurring outage behind the live reports; what varies between occurrences is which row was mid-reload (the trigger this time: the plugin manager's patch write at 15:22:34 re-enabling the official `auto-review` row, which re-applied a chain of entries around it).
- **Handling (0.4.31+):** this plugin cannot change Host lifecycle, so it removes its exposure instead: the official unguarded gate is never left running beside this row's (takeover above), and this row's own gate resolves the presets service through the always-on shadow, which degrades the probe to `custom` — the tool body runs — and logs the failure **once with the exact fiber chain** (`uid/state/name/inject` per fiber), so the next occurrence names the inactive fiber instead of guessing.
- **Upstream:** `permissionState()` should resolve `sessionProjections` from the **presets service's own** fiber (its `inject` already declares it) instead of the traceable caller's chain, or gate resolution should skip fibers whose `store` is not yet resolved when a further-up parent provides the name. Both keep the tool path free of neighboring rows' reload windows.

## Include id-disable cannot reach rows a later bundle layer inserts

- **Needed for:** cleanly disabling the official `optional-session-title-all-prompts` row when the session-titles bundle composes **after** this plugin's bundle layer (observed on a lab profile whose bundles list had the reverse of the desktop order).
- **What's missing:** an Include patch's id-targeted disable only applies to rows present in the tree at that layer; a row a later layer inserts is out of reach, so the official naming row arrives enabled and fights this plugin's takeover row for the single naming slot ("already registered / 1 entry did not activate").
- **Handling (0.4.70+):** the takeover choreography still displaces the row at runtime, and the session-title row logs `NAMING_CONFLICT_GUIDANCE` naming the two profile-side fixes (reorder the bundles list, or add an explicit profile-patch disable). README documents the same.
- **Upstream:** a cross-layer `supersedes`/`disable-by-id` applied after all patch layers (the same ask as the two-layer `disabled` item above), or a composition-order guarantee for capability-takeover bundles.

## Composition warnings abort profile-persisting settings writes (prime-memory)

- **Observation (lab, 2026-11-21):** with one unrelated "1 entry did not activate" warning in the composition (the naming-slot conflict above), `POST /dsh-memory/rpc/settings-set` answers `{ok:false, error:{code:"internal", message:"dsh: warning: 1 entry did not activate …"}}` and rolls the write back — the write targets the memory row only and never touches the failed row.
- **Consequence:** every settings write through that RPC fails while the composition carries any warning; this plugin's memory adapter pushes route through it, so the push cannot land until the composition is clean (or the static-pin fallback fires at the next start).
- **Handling:** the lab fixed the composition (explicit profile-patch disable); the adapter's read-back verification surfaces the failure as `live-rejected` / (0.4.70+) `live-unavailable` instead of pretending success. Nothing in this plugin can make another plugin's write path tolerant.
- **Upstream:** a settings write should validate and reconcile **only the row it edits** (the ConfigEditor seam already does exactly this); a whole-composition warning is diagnostics, not a reason to roll back an unrelated row's write.

## Timeline report route is not on the prepareCall seam

- **Needed for:** redirecting the official Timeline plugin's interval reports onto a cheaper model for **every** session, not only the ones running on a route this plugin registers.
- **What exists:** `dsh-timeline/src/summary.ts:85` calls `llm.prepareCall({ provider, model }, signal, configure)` — the request handed to that call carries **only** the route it decided to use. `purpose` (`'timeline-report'`) and `sessionId` appear later, on the `GenerateOptions` given to the prepared handle's `stream`. `dsh-llm/src/index.ts` resolves the adapter registration *inside* `prepareCall` (line 962) and the one-shot handle refuses a dispatch whose call config differs from what it prepared (line 998), so the route cannot be changed at the stream layer either.
- **Consequence:** a plugin that owns no adapter for the session's provider has no seam at which to recognise a report. Until 0.15.0 the redirect therefore lived in the group-route adapter (`ms-<group>`), which covers only grouped sessions; an ungrouped session's reports kept following the conversation model no matter what was configured.
- **Handling (0.15.0+):** this plugin shadows `llm` on the **official Timeline Loader entry's context** — an own property whose `prepareCall` resolves the report route and prepares through the real service. Own properties survive `Entry._patchContext` (it calls `Object.setPrototypeOf`, line 120), so no re-application hook is needed; the effect restores the original descriptor on unload. `loader/entry-init` covers a Timeline row that appears after this plugin loaded. The official row is never disabled, so its client bundle (sidebar panel) stays mounted — see `dsh-client-modules/src/index.ts:1087`, which skips disabled entries.
- **Upstream:** pass `purpose` (and the session id) in the object handed to `prepareCall`, or expose a documented "auxiliary call" hook on `llm` that carries the purpose before adapter resolution. Either makes the redirect a first-class seam instead of a context shadow, and removes this plugin's dependence on `Entry._patchContext`'s prototype-only rewrite.

## Effective context window and threshold are invisible to request/context and dsh-context

- **Needed for:** showing the same effective window / compaction trigger in the official context view that the compaction engine actually prices, including for routes-only groups (no pinned main model).
- **What exists:** `src/context-window-sync.ts` narrows `min(main, compaction model)` only inside the `ctx.llm` shadow built by `compactionScope` (`compaction.ts`); that is the only place a session id is in reach. `answerConfigGroupView` additionally exposes a Host-computed `effective` plan to the composer switcher.
- **What's missing:** official `agent-loop` records `request/context` from the real `ctx.llm.prepareCall` (`dsh-llm` has no per-session model-info hook; `prepareCall` carries no session id). A routes-only group keeps the ordinary provider adapter, so `request/context` records the native window (1,048,000) even though the compaction engine prices 960,000. The third-party `dsh-context@0.95.3` client also hardcodes headroom 65,536 (`Te`/`we=65536`) and reads raw `request/context`, so it cannot see this plugin's manual/auto headroom or the narrowing.
- **Handling (0.19.0+):** the Host's `groups` RPC attaches an `effective` plan from the same arithmetic as the engine/twin pricing; the composer switcher shows effective window, trigger line and headroom source. `docs`/README state that dsh-context's figures are its own approximation for routes-only groups.
- **Upstream:** expose a session-aware effective model-info/context-budget projection from the Host or let dsh-context read the plugin's effective context; only then can the third-party context UI display the true window and headroom without being patched out-of-tree.

### v0.20.0: manual-compaction route and honest before/after

- Official `compactNow` is now wrapped alongside `compactIfNeeded`: the wrapper binds the live agent's session, resolves the configured compaction route even when the session registry lookup is cold, and overrides `compactionLlm.stream` provider/model and `maxTokens` for that call without changing the official selected range or threshold.
- `dsh-context@0.95.3`'s footer percentage is its own estimate and differs from the official token-meter heuristic (after seq 1460: footer ~74% vs tokenMeter 83,445/200,000=41.7%). No new provider usage exists until the next request; do not treat the footer as provider-metered. The plugin cannot patch that third-party bundle; an upstream alignment is needed.
