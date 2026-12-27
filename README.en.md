# Model Switch

English | [中文](README.md)

Choose one explicit route for the active session, Subagents, Plan execution, automatic session naming, memory distillation, and vision (dsh-vision-router). Model Switch uses only public DSH services and provider-owned adapters; it never modifies DSH Core and never manages provider credentials.

<p align="center"><img src="docs/screenshots/plan-review.png" alt="Plan Review card with the execution model picker and goal actions" width="380"></p>

Since 0.4.84 the composer model seat is back with the official ModelSelect: the chat-input model menu is rendered by DSH itself (official option rows and the agent-team toggle stay deterministically visible); this plugin takes no part of it. The Composer Picker lives only inside the Plan Review card (execution model choice), and its keyboard-focus behavior applies there.

## Routes

| Route | Behavior |
| --- | --- |
| Session model | The active conversation's provider/model/effort, changed by the official ModelSelect menu or the Plan Review card's execution picker. The deployment default (new sessions) is DSH's own; this plugin never writes it. |
| Subagent | When a spawn names no provider, model, or effort: the delegating session's derived route — its provider group's subagent pair, else the fixed card's pair; with neither, official inherit (parent live request, then creation snapshot). A spawn that names a route is never overridden; workflow overrides remain authoritative. |
| Plan Review | The card's Composer Picker commits the execution model before answering the pending plan review; the card also offers set-as-goal, reject, and discuss. |

Invalid, unavailable, or unsupported routes fail explicitly. Model Switch never silently falls back to another provider or model. Composer icons identify the execution runtime: DSH-owned LLM routes use the theme-adaptive DSH whale; providers declaring the Agent role use their own mark. Sidebar quota icons remain provider-specific.

External Agent behavior applies to the Composer Picker inside the Plan Review card: idle blank sessions may pick an External Agent; submission, pending-first-turn, and running state reserve the selected runtime from the request onward. Native Antigravity keeps its model/effort choices; DSH keeps LLM-provider choices but disables Agent providers. After the first user message the in-card picker still shows Agent rows disabled unless the session has bound a native runtime. The DSH global lock still takes precedence. Agent rows in the chat-input menu are the official ModelSelect's own concern.

The existing 3082 lab replay probe is `node scripts/check-lab-runtime-lock.mjs [native|runtime-absent|plugin-absent]`. It checks the dedicated QA conversation under the already-established condition; it does not disable plugins, select a model, or send a turn. `node scripts/check-lab-native-execution.mjs` verifies the saved guard rejection, restored native continuation, DeepSeek-parent/Antigravity-child completion, and restoration of temporary subagent preferences through public history streams.

## Configure Subagents and capability routes

Open **Settings → Model Switch**. The page hosts route cards for Subagent, Auto review, Compaction, Session naming, Memory distillation, and Vision, plus the "Review bypass" (pure-read allowlist) and Provider groups cards. Subagents may follow the delegating session's derived route or a fixed provider, model, and effort. The "Review timeout" card was removed and frozen in 0.4.67 (see Compatibility).

Since 0.4.23 this plugin no longer configures or protects the deployment default ("Main model"). That default is DSH's own: the Host persists the last session switch as the default (including switches made through this plugin's picker or the TUI), exactly like native switching — so a new session starts on whatever was last used. To pin a fixed default, use DSH's own **Settings → Models** page. Official DSH makes ConfigForms memory-only in non-loopback browsers, so the Settings page shows an unavailable message there; open Settings on the Host loopback URL instead. As a side effect of the removal, model switching is never blocked by settings state (previously the picker waited for a writable Main ConfigForm).

Changing the fixed Subagent provider/model replaces the previous model's effort with the target model's default. Models without reasoning support receive no effort.

![Model Switch settings: conversation routes, capability routes, review bypass, and provider groups](docs/screenshots/settings-subagent.png)

Official inherit resolves the active parent request first, then the Host's own session default. A derived or fixed route is injected before the official Subagent descriptor is created, and only when the spawn names no provider, model, or effort — a caller that names a route is never overridden, and a provider whose capability is not `agentOptions` (for example a one-shot process adapter) is never reinterpreted as an Agent-capable route. DSH 0.1.2-alpha.4 carries provider, model, and fixed reasoning effort in that descriptor.

### Saving settings

Every row save is one atomic, revision-fenced mutation through the official ConfigForm `mutate`: a refused write either commits the whole row or nothing, so it can no longer leave a half-written provider/model pair. A draft you edited survives external snapshot updates (another tab's save, the capability poll); a revision conflict is reported with a reload path instead of silently losing either side; and a write that never settles is reported after 30 seconds rather than freezing the page on "Saving…". The ⚠ marker next to a value means exactly one thing: this value is not in the current provider catalog.

## How custom models appear in the Picker

The picker means the execution-model Composer Picker inside the Plan Review card (since 0.4.84 the plugin no longer takes over the chat-input model menu). Model Switch does not turn an arbitrary string in its own settings into a model. A provider plugin must publish the model to the official DSH model catalog first:

```text
Provider configuration
→ provider publishes model rows to the DSH catalog
→ the active session Model Directory exposes provider/model metadata
→ Model Switch groups those catalog rows
→ the Picker submits the original provider id and model id
```

The catalog supplies the provider name, model id/name, reasoning efforts, and default effort. A saved route that is no longer present remains visible as unavailable in Settings; the Picker does not pretend it is routable.

### Variant id grammar

Model Switch groups catalog rows by provider and by the model id after peeling these suffixes:

| Catalog model id | Picker variant |
| --- | --- |
| `acme-v1` | Standard row |
| `acme-v1-fast` | Fast |
| `acme-v1-128k` | Context 128K |
| `acme-v1-1m` | Context 1M |
| `acme-v1-1m-fast` | Context 1M + Fast |

Rules:

- `-fast` creates the Fast axis.
- `-<n>k` and `-<n>m` create Context tiers; suffixes may be combined with `-fast` in either order.
- `reasoning.efforts` creates the Effort choices; `reasoning.defaultEffort` selects the initial value.
- Switching Fast, Context, or Thinking variants keeps the current effort only when the target catalog row supports it; otherwise the target row's default effort (or no effort) is used.
- Reasoning metadata marks a catalog row as Thinking-capable.
- Unrecognized ids remain independent model families; Model Switch never drops them.

To support a combined selection, the provider must publish the combined row. Publishing only `acme-v1-fast` and `acme-v1-1m` cannot represent Fast + 1M; publish `acme-v1-1m-fast` as well. The Picker never synthesizes a model id that the provider did not publish.

## Plan Review

Plan Review owns an execution-model draft separate from the session's current route. **Confirm** first commits that model to the active session, then answers the pending Plan review. A refused commit leaves the review pending and retryable. **Reject** and **Discuss in chat** do not execute the Plan.

**Reject** sends the option the asker offered, and any text typed in the card's feedback field as the answer's own `custom` text — plan mode reports that text back to the model as the reason to keep planning, so a rejection can carry what to change. **Discuss in chat** withdraws the takeover so the composer returns and the human speaks in their own words; it uses the Host's `dismiss()` where published and the older generation's `cancel()` otherwise, and names the Host when neither exists. Answering a settled review closes Confirm and Reject, while Discuss and the reload affordance stay reachable so the card always has a way back. Failures keep their wire code (`session/writer-held: …`) visible instead of a bare localized sentence.

**Set as goal and run** arms this Plan as the session's goal and only then answers it, so `dsh-goal-round-driver` keeps the Plan moving after plan mode exits. It calls the released `remote.goals.create`; when a non-complete goal already exists it clears that one first so the new Plan starts with a fresh round cap, and says so in the card. A refusal keeps the review pending with its wire code (`GOAL_AGENT_NOT_LIVE: …`), and a deployment that mounts no goal service disables the button with an explicit reason while the other three actions keep working. The objective is the Plan's full markdown, trimmed — the goal domain imposes no length limit, and the objective rides along as model-visible context every round, so a long Plan costs tokens on each continuation.

The card body shows only the Plan's first-line title and first-paragraph summary; the **full plan** opens automatically in the right sidebar through official ui-plan (the header's "View full plan" reopens it any time). The takeover entry cannot render the official `conversation.plan-review.actions` slot (a child slot allows exactly one declarer), so the card drives ui-plan's registered opener instead — the preview document's address and params stay ui-plan's own construction (see `docs/seam-gap.md`).

![Plan Review with an execution-model picker](docs/screenshots/plan-review.png)

## Auto review model

The official `@deepseek-ai/dsh-experimental-auto-review` (the per-call reviewer for the Auto permission preset) hardwires its review requests onto the session's own route. This plugin takes that row over through a `cordis.patch.yml` row replacement: the official row is disabled and `dsh-model-switch/auto-review` mounts the **same official `apply`** under a scoped child context whose `llm.stream` `provider/model` are rewritten to the reviewer route resolved for that session (provider group → flat card → session model). Session correlation rides a `{ prepend: true }` `tools/pre-execute` listener registered on the review scope immediately after `official.apply(scope)`, binding `exec.agent.session` in an `AsyncLocalStorage` scope around `next()` so parallel sessions on different providers never interfere and mid-session provider switches take effect on the very next review. The "Auto review model" card defaults to off = reviews follow the session model; turning it on pins the catalog head as an editable starting point, and saved changes apply to the very next review. When the optional auto-review bundle never started with the profile the row stays unmounted and the Auto preset keeps its official off state.

Since 0.4.31 the row also owns the seam at runtime, not just in the patch file. The plugin manager writes its component toggles into a layer that applies after every bundle layer, so a manual re-enable of the official「自动审查」component used to bring the official, unguarded gate back — and, because `permissionPresets.registerAuto` is single-registration, two live rows on that seam eventually killed every tool call. The row now takes the seam over the way the session-title slot is taken over: when the official row is about to apply it releases the Auto registration **synchronously first** (so the official row applies cleanly instead of colliding), disables the official row through the public `Entry.update`, and re-claims the registration with a bounded retry — preserving live sessions' Auto selection across the displacement. Toggling the official component back on is therefore a logged, self-healing no-op; the settings card's「自动审查」section says so too.

## Compaction model

Official compaction — `/compact` and DSH's automatic compaction — summarizes history with the conversation's target model by default. The "Compaction model" card (default off) pins that summarization route instead: turning it on pins the catalog head as an editable starting point, and saved changes apply to the very next compaction. Leaving both fields empty returns to the official default. Saving while a compaction is running may interrupt it; it retries next time.

Each summarization call (`options.purpose === 'compaction'`) also resolves its route per session through `compactionScope`: the session's provider group's compaction pair → the flat card pair → the official row's `modelPolicies` / conversation-target default. When a route applies, the child context's `llm` wrapper updates `options.provider` and `options.model` in place before `ctx.llm.stream(options)`, so `summarizeWithLlm` returns and durably records the exact provider/model that wrote the summary in `compaction/summary`. Exact-target `modelPolicies` on the profile's `compaction-basic` row config are still forwarded verbatim:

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

How the route reaches the engine depends on where the deployment runs its agent plane. The Web surface moves compaction into each agent preset's isolated `compaction` group, and profile patches cannot address rows inside a preset's `plugins` list — so the Host bridges that nested row at startup (`src/preset-sync.ts`): it disables the group's official `compaction-basic` and inserts `model-switch-compaction` directly after it, which mounts the **same official `BasicCompactionEngine`** under `compactionScope`. Every other preset row is left exactly as the installed DSH (or a deployment's own Web-editor save) wrote it; the plugin ships no preset copies, so a DSH preset change needs no re-sync and a deployment's preset edits are preserved. Surfaces that compose the agent process-wide (the TUI) use the top-level row replacement instead.

Known issue (upstream; recorded in `docs/seam-gap.md`): while the working set stays above the official engine's pressure threshold, automatic compaction can fire on every step and keep re-attempting ranges whose summaries fail the engine's own "summary must be smaller" guard — a visible loop of automatic compactions that this plugin does not control (verified in a session A/B with the plugin enabled and disabled). Mitigations on the forwarded row config: `auto: false` (keeps `/compact`), a higher `thresholdRatio`, a smaller mounted tool schema, or a pinned compaction model whose summaries are leaner.

## Timeline report model

The official Timeline plugin (`@deepseek-ai/dsh-timeline`) writes an interval report for every session: it replays the session's own prompt prefix and has a model write a short progress summary. The report is a **separate model call**, and by default it runs on the session's current route — so a long conversation on a large model pays that model for every background summary too.

The "Timeline report model" card pins the report to its own model. **Leaving both fields empty is the official behaviour: the report follows the conversation model.** Reports still consume quota; they just run on a cheaper model.

The resolution order is a four-layer fallback: the report pair pinned in the session's **global configuration group** → that provider's **default group** (the report row on the "Per-provider default group" card) → the card's deployment-wide pair → the session's current model. Each layer contributes only its own reasoning effort; a half-written layer (a provider with no model) counts as unset and falls through.

**Sessions outside every group are redirected too.** That takes two interception layers: a session inside a group runs on the group route `ms-<group>`, where the redirect happens at that adapter's dispatch (by which point the request carries `purpose` and `sessionId`); a session outside every group runs on its own provider's adapter, which this plugin does not own, so the official timeline entry's context gets a shadowing `llm` of its own that resolves the full chain in `prepareCall`. The shadow is an **own property**: Cordis's `_patchContext` only rewrites the prototype on a config change, so reloads and row restarts keep it without a re-application hook, and unloading restores the original descriptor.

The redirect is prepared through the service's own `prepareCall`, so the controls (reasoning effort, output cap) are decided by **the pinned model's own** capabilities: an effort that model does not publish is dropped rather than failing the request, and the output cap never exceeds what it publishes. The dispatched request is the configuration that was prepared, so the official "the dispatched request must match what was prepared" check still holds.

The official side records the report request as a `plugin:timeline/request` event. Since 0.15.0 the redirect happens in `prepareCall`, so that event records the model the request was **actually dispatched** on — no more approximate record.

**Verification level (stated plainly)**: the four-layer resolution and the `prepareCall` redirect are covered by unit tests (`tests/timeline-report-shadow-cordis.spec.ts` runs against the real `@deepseek-ai/cordis`). **An end-to-end wire capture now exists** (0.15.2, `0.3.0-rc.2` lab plane, virtual endpoints, zero real quota): a grouped session's reports landed 2/2 on the pinned standalone model, and with nothing pinned 2/2 stayed on the session model — no collateral redirects.

**Ungrouped sessions (provider default group / flat card) are still not redirected on an rc.2 host**, and the reason is the seam, not the settings: Timeline's entry `llm` is resolved through Cordis' proxy machinery, `loader/entry-init` fires from the Entry constructor when nothing resolves yet, and any own property written over that slot makes Timeline's own `ctx.llm` read `undefined` — every report with tool activity then fails silently with `Cannot read properties of undefined (reading 'prepareCall')` (which is what 0.15.0/0.15.1 did). 0.15.2 therefore installs the shadow ONLY where the context already resolves a live service and otherwise never touches the slot, so host behaviour stays official and can never crash; grouped sessions are redirected by this plugin's own group-route adapter, which does not go through the shadow. The boot log states which case applies: `model-switch: timeline report shadow armed on N entries` or `… shadow idle (no resolvable … llm context)`. A general interception needs the upstream seam documented in `docs/seam-gap.md`.
## Session naming model

DSH names new sessions automatically; the profile's official naming row decides the cadence (right after the first prompt, or on every prompt). The "Session naming model" card picks the model those naming requests use. **Off — both fields empty — is the official behavior: naming follows the session's own model.** On pins a provider/model as an editable starting point.

The route is read through on every naming request: a saved change applies to the very next title with no restart, and a naming request already in flight is never interrupted by a save. Each request resolves its route in order — the session's provider group's naming pair, then the card's flat pair, then the session's own model. The request runs through the official naming implementation, which records the exact provider/model in the session's own `session/title-llm-request` event, so the durable record and the real request always agree. The plugin replaces the official `session-title-llm` row instead of forking the naming logic (the seam allows one registered naming provider per context) and mirrors the cadence that row declared; a profile with no official naming row keeps DSH's deterministic fallback title.

Since 0.4.29 the row also coexists with the experimental "titles that update with the conversation" bundle (`dsh-experimental-session-titles-bundle`, which inserts an all-prompts naming row): enabling that bundle keeps this plugin owning the single naming-provider slot, mirrors the all-prompts cadence so titles refresh with every prompt, and keeps the naming-model and provider-group routes in force (the provider id recorded per title is `session-title-all-prompts-llm`, exactly what the official row would record). Disabling the bundle restores the first-prompt cadence with the same route override. The takeover only uses released loader seams — the `loader/patch-context` waterfall, `Entry.update`, and `sessionTitle.register` plus its disposer — letting the official row register successfully first and then disabling it, so enabling the bundle no longer raises the `already registered` activation-failure toast.

Since 0.4.30 the Auto review row also survives a degraded permission service. DSH's Auto gate reads `permissionPresets.current(session)` before every tool call, and when that service has gone inactive the read throws `cannot get required service "sessionProjections" in inactive context` outside the gate's own reviewer-error handling — so every tool call died before its body ran. The row shadows that service inside its review scope: a failed probe reports "not on Auto", the tool call runs normally, and one log line states that review was skipped. Since 0.4.31 the shadow is **always on** and resolves the service lazily per call (so it protects even while the service is still activating), and its one degradation line carries the exact fiber chain (`uid/state/name/inject` per fiber) that failed resolution — because the upstream cause is a loader lifecycle window: `internal/get` walks the whole caller fiber chain and twenty-four released rows declare `sessionProjections`, so any one of them mid-reload can break an unguarded probe (recorded in `docs/seam-gap.md` with the upstream proposal). The Auto registration itself is brokered — handed over and reclaimed around displacements without unmounting the gate, since unmounting is what flips live `auto` sessions to `danger-full-access` — and a gate re-mounted after a profile reload unloads its previous registration first, so the `auto` preset cannot disappear from the permission picker.


**Troubleshooting: a naming row "did not activate".** When the session-titles bundle sits **after** dsh-model-switch in the profile's bundles list, this plugin's patch cannot disable `optional-session-title-all-prompts` (an Include disable cannot reach a row a later layer inserts), so the official naming row fights this plugin's takeover row for the single naming slot — the log shows "already registered / 1 entry did not activate", and unrelated profile-persisting writes (prime-memory's settings-set among them) can be blocked by the composition warning. From 0.4.70 the startup log carries the same guidance. Two fixes: move the session-titles bundle before dsh-model-switch, or add an explicit disable to the profile's cordis.patch.yml:

```yaml
- id: optional-session-title-all-prompts
  disabled: true
```

## Memory distillation & Vision Router

The "Memory distillation model" card pins the distillation route for the third-party `dsh-prime-memory` plugin and may carry a **reasoning effort** (empty = the plugin's auto resolution from model capability). Saving writes that plugin's own live settings immediately — the per-layer chains and the global field both carry the effort — with no restart; only when the live attempts keep failing does the static route fall back to the next start. The route resolves from the deployment default provider's group, else the flat pair.

The "Vision model" card pins the vision backend for the third-party `dsh-vision-router` plugin: the configured provider/model becomes the chain's **first row** (the managed head) while the rows you configured yourself stay below in their own order as fallbacks; clearing both fields hands the chain back to that plugin (the last injected head can be removed manually in its settings). The write crosses the official ConfigEditor seam — the same boundary the plugin's own settings facade uses — and hot-applies without a restart; without that plugin installed the card is a no-op. Pick a model that accepts image input. The route resolves from the deployment default provider's group, else the flat pair.

## Provider groups

The "Provider groups" card stores one route group per provider — the compaction, auto-review, session-naming, memory-distillation, vision, and subagent routes saved together — and a group saved for provider X applies to the sessions whose own provider is X. **Vision on/off shares one group per provider:** `dsh-vision-router` registers a `<provider>-vision` twin route per provider, and a session with vision on runs on that twin, but the group key is always the base provider; twin-keyed groups saved earlier fold into their base on read and clear out on the next save. Groups are **derived, not written**: switching a session's provider writes nothing, so two sessions on different providers can never overwrite or redirect each other's auxiliary routes.

Every request derives its own route from durable state: the session's provider (its model selection — a just-made pending selection counts — else its latest logged request route), then the group pair for that provider, then the flat deployment-wide pair, then the official default (the conversation target for compaction; the session's own model for auto review and naming; official inherit for subagents, where the fixed card applies only in `fixed` mode). Because nothing is written, this works for sessions this browser never opened and for switches made from the TUI or another client, with no watcher and no residual boundary; a session with no observable provider simply resolves to the deployment default. Mid-session provider switches take effect on the very next compaction, review, title, or subagent call. In the editor, a provider's draft seeds from the currently active routes the first time you configure it, each row's off state means "no pin — fall through to the card, then the official default", and **Delete group** removes the provider's entry entirely (clearing the stored field when the last group goes).

## What Model Switch does not change

- `web_fetch` and its configured provider
- Vision routing, `read_image`, and ordinary chat attachments
- Provider login, credentials, or provider settings cards
- Official Agent Presets
- Existing provider-specific image tools
- The deployment default model (DSH persists the last session switch itself, same as native TUI switching)
- Global compaction policy, naming cadence (only the naming model is configurable), or DSH Core

## Installation

Model Switch ships prebuilt code, so an install needs no build authorization. Install it from the npm registry:

```sh
dsh plugin --profile web add --force dsh-model-switch
```

A packed tarball installs the same build without a registry:

```sh
dsh plugin --profile web add --force ./dsh-model-switch-0.4.67.tgz
```

Then install only the provider adapters you use. This release was checked against official DeepSeek Harness `0.1.7-rc.2` and verified on `0.2.0-rc.2` through `0.2.2-rc.5` (0.2.1-rc.2/rc.3 and 0.2.2-rc.1/rc.2/rc.3/rc.5; rc lines ship on the `next` dist-tag):

```sh
dsh plugin --profile web add --force \
  https://github.com/NOirBRight/dsh-llm-providers-ui/releases/latest/download/dsh-llm-providers-ui-0.2.14.tgz
dsh plugin --profile web add --force \
  https://github.com/NOirBRight/dsh-llm-codex/releases/latest/download/dsh-llm-codex-0.3.23.tgz
dsh plugin --profile web add --force \
  https://github.com/NOirBRight/dsh-llm-grok/releases/latest/download/dsh-llm-grok-0.3.19.tgz
```

### Search and image generation were removed (0.5.0)

On 2026-12-06, at the user's request, the plugin stopped registering a `web` search provider and stopped shipping `generate_image`: both capabilities, their settings cards and the four config keys (`searchProvider`/`searchModel`/`imageProvider`/`imageModel`) are gone. The official Web search picker lists **registered** providers only (`listProviders()` never filters by `available()`), so removing the registration drops `model-switch` from that picker.

The 0.4.7–0.4.x search design and its lab evidence stay in [search-provider-audit.md](docs/search-provider-audit.md) as history.

### Hot self-update repair on rc.5 (0.24.1)

DSH `0.2.2-rc.5` deactivates the old plugin before installing the new version. After pnpm removes the old virtual-store directory, HMR still imports through the captured absolute path, so a successful install is reported as ten `ENOENT` rows and rolled back. This package ships an independent Host row, `dsh-model-switch/hot-update-bridge`: it arms a bounded detached child only for this package's own `remove`/`install` operation, survives the plugin unload, watches the profile's package link, and—once the new version is stable and the old path is gone—creates a junction from each old physical path to the new package. Real directories, symlinks not owned by the bridge, and path escapes are rejected; a normal stop or timeout records a bounded status. It does not modify DSH Core, take over other plugins' updates, or make the first migration from an older package automatic.

## Compatibility

**v0.24.6: official DSH `0.4.0-rc.1` is verified and registered in the published package’s `dsh.compatibility.dshReleases`.** The isolated Windows host verified the delegated controls, provider-group UI, and default compaction headroom of 32768. Independent cloud tests against a local fake provider verified automatic, manual and pre-switch summaries at 200K (all seven wire requests succeeded at the 16384 output cap), and 16K short-context switching (all four summary requests used the 2048 cap and the next short-model turn succeeded). No real model quota was consumed. See the [compatibility watch](docs/dsh-compat-watch.md).

DSH Host peers and development dependencies accept `>=0.1.7-alpha.2`, including rc.1 and later releases. The development lockfile resolves to rc.2. Cordis accepts `>=4.0.4 <5.0.0`.

Verified releases: `0.1.7-alpha.2`, `0.1.7-rc.1`, `0.1.7-rc.2`, `0.2.0-rc.2`, `0.2.1-rc.2`, `0.2.1-rc.3`, `0.2.2-rc.1`, `0.2.2-rc.2`, `0.2.2-rc.3`, `0.2.2-rc.5`. The 0.2.0 claim covers the Host's renamed question verbs, its unawaited `session.selectModel` default write, and its returned `ModelDirectory.select` refusal, each verified in the lab and on a live desktop session. The 0.2.1 claim covers the replaced session-title seam and the Auto gate's `workingDirectory` read (0.4.28); the 0.2.2 claim covers the flattened `SubagentActivationSpec` of rc.2, carried by the dual-shape compat of 0.4.64 — rc.4 was never published separately, its changes were verified with rc.5 (see CHANGELOG 0.4.63–0.4.66).

DSH compatibility is declared as an open-ended floor (`dsh.compatibility.dshRuntime: ">=0.2.0-rc.2"`): every runtime at or above it mounts without an unverified warning, a `blocklist` still wins, and loading stays fail-open. The releases in `package.json#dsh.compatibility.dshReleases` are evidence, not an allowlist. Review public API changes and test new Host releases before adding a verification claim.

**Third-party auto modes (dropped in 0.4.59).** This plugin used to inject its Auto-review route and pure-read list into the in-memory config of [`@log.li/dsh-automode`](https://github.com/log-li/dsh-automode). That adapter is frozen and removed from `cordis.patch.yml`; the source is marked `@deprecated` and will be deleted next major. Disabling or uninstalling that plugin is expected, and no `auto-mode` preset should be written in the profile. The `auto` preset comes from `@deepseek-ai/dsh-experimental-auto-review`, not from this plugin.

**Review timeout (removed in 0.4.67).** This plugin used to write the auto-reviewer's stream idle timeout into the reviewer provider's `streamIdleTimeoutMs`. That adapter is frozen and removed from `cordis.patch.yml`; the source is marked `@deprecated` and will be deleted next major. The settings card is gone and the provider idle timeout returns to the upstream default (300 s); a profile that carries a previously written key keeps it until the line is removed by hand.

## Development

Requires Node 22.19+ and pnpm.

```sh
pnpm install
pnpm run check
```

`check` builds Host and Client artifacts, runs unit and Cordis/Settings composition tests, validates the extracted package, and verifies reproducible bundles. Product scope is defined in [PRODUCT.md](PRODUCT.md); implementation constraints live in [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md).

## Release installation (Latest)

Explicit model routing for Subagents, Composer, Plan Review, and capability tools, checked on official DeepSeek Harness `0.1.7-rc.2` through `0.2.2-rc.5`. The release artifact contains built Host/Client files, not sibling source or local paths.

This plugin installs from the npm registry (this repository's releases carry no attachments, so an install never depends on release assets); to pin a version, fetch the archive with `npm pack dsh-model-switch@<version>` and install the local tarball as shown above:

~~~sh
dsh plugin --profile web add --force dsh-model-switch
~~~

Provider adapters install from their own releases:

~~~sh
dsh plugin --profile web add --force \
  https://github.com/NOirBRight/dsh-llm-providers-ui/releases/latest/download/dsh-llm-providers-ui-0.2.14.tgz
~~~

Update, uninstall, and verify:

~~~sh
# Update to the latest release
dsh plugin --profile web add --force dsh-model-switch
# Verify the loaded version
dsh plugin --profile web list
# Uninstall only this plugin
dsh plugin --profile web remove dsh-model-switch
~~~

Configuration: use the plugin section in Settings for Web UI plugins, or the profile dsh.profile.bundles entry for Host-only plugins.

Rollback: reinstall the previous release (`npm pack dsh-model-switch@0.4.66`, then the local tarball) and restore the recorded profile; no Host downgrade is required. Inspect the DSH Host logs; never link a checkout into production.

Release record: [v0.4.67](https://github.com/vandoor7-droid/dsh-model-switch/releases/tag/v0.4.67) (the npm package carries a signed build-provenance statement).
