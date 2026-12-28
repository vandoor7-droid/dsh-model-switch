import type { ConnectionHandle } from '@deepseek-ai/dsh-client-connection/client'
import type { ModelSwitchSettingsView } from '../client-contract.js'
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type {} from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import { AUTO_REVIEW_SETTINGS_FIELDS, decodeReviewStatus, decodeToolCatalog, deriveAutoReviewSettings, deriveCompactionSettings, deriveCompactionThresholdSettings, deriveMemorySettings, deriveSubagentSettings, deriveTimelineReportSettings, deriveTitleSettings, deriveVisionSettings, COMPACTION_SETTINGS_FIELDS, COMPACTION_THRESHOLD_SETTINGS_FIELDS, MEMORY_SETTINGS_FIELDS, MODEL_SWITCH_CONFIG_ID, PROVIDERS_CONFIG_ID, SUBAGENT_SETTINGS_FIELDS, TIMELINE_REPORT_SETTINGS_FIELDS, TITLE_SETTINGS_FIELDS, VISION_SETTINGS_FIELDS } from '../client-contract.js'
import type { ProviderGroupConfig } from '../provider-group.js'
import { configGroupOf, normalizeConfigGroups, normalizeSessionGroupState, type ConfigGroup } from '../config-group.js'
import { isTwinRoute } from '../twin-route.js'
import { configGroupSwitchView } from '../config-group-view.js'
import { shouldReleaseGroupOnPick } from '../group-pick-policy.js'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import { deriveConfigForm } from './derived-config-form.js'
import { RUNTIME_CAPABILITIES } from '../runtime-capabilities.js'
import { ModelSwitchSettings, type ModelSwitchSettingsFace } from './ModelSwitchSettings.js'
import { en, zh, type ModelSwitchLocaleKey } from './locales.js'
import { callPluginRpc, type PluginRpcClient } from './plugin-rpc.ts'
import { fetchAntigravityCatalogGroups, readProviderRole, withAntigravityCatalog } from './antigravity-catalog.ts'
import { installComposerPicker, providerOrderStore } from './picker/install.tsx'
import { saveProviderGroupFenced } from './provider-group-save.js'
import { saveConfigGroupFenced, saveConfigGroupsEnabledFenced, saveDefaultConfigGroupFenced } from './config-group-save.js'
import { saveSessionGroupStateFenced } from './session-group-state.js'
import { decodeGroupSwitchView } from '../client-contract.js'
import { GroupSwitcher } from './GroupSwitcher.tsx'
import { installModelDirectoryProjection } from './model-directory-projection.ts'
import { ModelSwitchPanel, ModelSwitchPanelIcon } from './ModelSwitchPanel.tsx'
import { en as groupEn, zh as groupZh, type GroupSwitchKey } from './group-locales.ts'
import type { ProviderOrderSettings } from 'dsh-llm-providers-ui/order'
import { readCatalogRoutes, sortCatalogGroupsWithRoutes, type ProviderDirectoryFace } from './provider-directory.ts'
import { CATALOG_UNMOUNTED, readCatalog } from './main-row-controller.js'
import { installModelSwitchNavIcon } from './nav-icon.ts'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    'settings.model-switch': ModelSwitchLocaleKey
    'group-switch': GroupSwitchKey
  }
}

export const name = 'dsh-model-switch-client'
export const inject = ['slots', 'locale', 'sessions', 'modelDirectories', 'configForms', 'remote', 'remote.session', 'connection']

/** Compact token label: `128k`, `1.5M`, or the raw count under a thousand. */
function formatWindow(tokens: number): string {
  if (!Number.isFinite(tokens) || tokens <= 0) return ''
  if (tokens >= 1_000_000) {
    const millions = tokens / 1_000_000
    return `${Number.isInteger(millions) ? millions : millions.toFixed(1)}M`
  }
  if (tokens >= 1000) return `${Math.round(tokens / 1000)}k`
  return String(tokens)
}

export function apply(ctx: ClientContext): void {
  installComposerPicker(ctx)
  ctx.effect(installModelSwitchNavIcon, 'dsh-model-switch: settings nav icon')
  const localeNamespace = 'settings.model-switch'
  ctx.effect(() => ctx.locale.register(localeNamespace, { zh, en }), 'dsh-model-switch: localized Settings section')
  const t = ctx.locale.bind(localeNamespace) as ModelSwitchSettingsFace['t']
  const remote = ctx.remote
  // The catalog read lives on the `models` Remote namespace. That namespace is
  // its own service and mounts after this plugin does, so a reference captured
  // here alone cannot reach it on a Host that dropped `session.modelCatalog`:
  // subscribe softly, and read the fresher reference once it appears.
  let catalogRemote: unknown
  ctx.inject(['remote.models'], scope => {
    catalogRemote = scope.remote
    scope.effect(() => () => { catalogRemote = undefined })
  })
  const owned = ctx.configForms.get<ModelSwitchSettingsView>(MODEL_SWITCH_CONFIG_ID)
  // A group route advertises its main model so the official model seat can
  // resolve a session that runs on it; this keeps the route out of the picker
  // and shows the source model instead.
  installModelDirectoryProjection(ctx, () => owned.getSnapshot().value?.configGroups)
  const subagent = deriveConfigForm(owned, deriveSubagentSettings, SUBAGENT_SETTINGS_FIELDS)
  const autoReview = deriveConfigForm(owned, deriveAutoReviewSettings, AUTO_REVIEW_SETTINGS_FIELDS)
  const compaction = deriveConfigForm(owned, deriveCompactionSettings, COMPACTION_SETTINGS_FIELDS)
  const sessionTitle = deriveConfigForm(owned, deriveTitleSettings, TITLE_SETTINGS_FIELDS)
  const memory = deriveConfigForm(owned, deriveMemorySettings, MEMORY_SETTINGS_FIELDS)
  const vision = deriveConfigForm(owned, deriveVisionSettings, VISION_SETTINGS_FIELDS)
// The Timeline report route: the deployment-wide pair a report falls back to when
// no group pins one.
const timelineReport = deriveConfigForm(owned, deriveTimelineReportSettings, TIMELINE_REPORT_SETTINGS_FIELDS)
// Compaction thresholds: the headroom and the summarization budget this plugin
// writes onto the engine it constructs, and prices every group route with.
const compactionThreshold = deriveConfigForm(owned, deriveCompactionThresholdSettings, COMPACTION_THRESHOLD_SETTINGS_FIELDS)
  const connectionRpc = ((): PluginRpcClient | undefined => {
    try {
      const connection = ctx.get('connection', false) as ConnectionHandle | undefined
      const rpc = connection?.rpc
      return rpc !== undefined && typeof rpc.call === 'function' ? rpc : undefined
    } catch {
      return undefined
    }
  })()
  const orderStore = providerOrderStore(ctx.configForms.get<ProviderOrderSettings>(PROVIDERS_CONFIG_ID))
  let directory: ProviderDirectoryFace | undefined
  ctx.inject(['providerDirectory'], scope => {
    const current = scope.get('providerDirectory', false) as ProviderDirectoryFace | undefined
    if (current === undefined || typeof current.subscribe !== 'function') return
    directory = current
    orderStore.invalidate()
    scope.effect(() => current.subscribe(orderStore.invalidate))
    scope.effect(() => () => {
      if (directory === current) directory = undefined
      orderStore.invalidate()
    })
  })
  const providerRoleOf = (key: string) => readProviderRole(directory, key) ?? 'llm'
  const subscribeProviderOrder = orderStore.subscribe
  /**
   * The one face both surfaces render from.
   *
   * The Settings section and the sidebar panel register this SAME function, so every
   * control exists once and is reachable from both entry points.
   */
  const settingsFace = (): ModelSwitchSettingsFace => ({ t, hooks: { subagentSettings: subagent, autoReviewSettings: autoReview, compactionSettings: compaction, titleSettings: sessionTitle, memorySettings: memory, visionSettings: vision, timelineReportSettings: timelineReport, compactionThresholdSettings: compactionThreshold, switchSettings: owned }, capabilities: RUNTIME_CAPABILITIES, saveSubagent: ops => subagent.mutate(ops), saveCompactionThreshold: ops => compactionThreshold.mutate(ops), saveCapability: (route, ops) => { const scope = route === 'compaction' ? compaction : route === 'title' ? sessionTitle : route === 'memory' ? memory : route === 'vision' ? vision : route === 'timelineReport' ? timelineReport : autoReview; return scope.mutate(ops) }, saveMemory: ops => memory.mutate(ops), saveTimelineReport: ops => timelineReport.mutate(ops),
            saveReviewAllowlist: async ({ enabled, tools }: { enabled: boolean; tools: readonly string[] }) => {
        // One atomic write: the switch and the list are one setting unit, so a
        // refused write can never leave "enabled" pointing at a stale list.
        const accepted = await owned.mutate([
          { op: 'set', path: ['autoReviewSkipReadOnly'], value: enabled },
          { op: 'set', path: ['autoReviewAllowlist'], value: [...tools] },
        ])
        if (!accepted) throw new Error('settings-rejected')
      },
      ...(connectionRpc === undefined ? {} : { readAuxiliaryDelegation: async () => {
        const response = await callPluginRpc(connectionRpc, 'plugin-rpc/model-switch', 'tools', {})
        if (!response.ok || response.value === undefined) return undefined
        const status = (response.value as { status?: { auxiliaryModel?: { state?: unknown }; compaction?: { wholeWindowPressure?: unknown } } }).status
        const state = status?.auxiliaryModel?.state
        const flag = status?.compaction?.wholeWindowPressure
        return {
          ...(state === 'official' || state === 'plugin' ? { state } : {}),
          ...(typeof flag === 'boolean' ? { compactionWholeWindow: flag } : {}),
        }
      } }),
      ...(connectionRpc === undefined ? {} : { readReviewStatus: async () => {
        const response = await callPluginRpc(connectionRpc, 'plugin-rpc/model-switch', 'tools', {})
        return response.ok ? decodeReviewStatus(response.value) : undefined
      } }),
      ...(connectionRpc === undefined ? {} : { scanTools: async () => {
        const rpc = connectionRpc
        const response = await callPluginRpc(rpc, 'plugin-rpc/model-switch', 'tools', {})
        if (!response.ok || response.value === undefined) throw new Error(t('reviewAllowlistScanFailed'))
        const rows = decodeToolCatalog(response.value)
        if (rows === undefined) throw new Error(t('reviewAllowlistScanFailed'))
        // The Host also reports the live reviewer counters; a Host that does not
        // is simply missing the "skipped so far" line.
        const status = decodeReviewStatus(response.value)
        const rawView = (response.value as { catalogView?: unknown }).catalogView
        const catalogView = rawView === 'full' || rawView === 'program-only' || rawView === 'unavailable' ? rawView : undefined
        return { rows, ...(status === undefined ? {} : { status }), ...(catalogView === undefined ? {} : { catalogView }) }
      } }),
saveProviderGroup: async (provider: string, group: ProviderGroupConfig | undefined) => {
        await saveProviderGroupFenced(owned, provider, group)
      },
      saveConfigGroup: async (groupId: string, group: ConfigGroup | undefined) => {
        await saveConfigGroupFenced(owned, groupId, group)
      },
      setDefaultConfigGroup: groupId => saveDefaultConfigGroupFenced(owned, groupId),
      setConfigGroupsEnabled: async (enabled: boolean) => {
        await saveConfigGroupsEnabledFenced(owned, enabled)
      },
      setContextWindowSync: async (enabled: boolean) => {
        // Deployment-wide, like every other switch on this page: one write, and the
        // routed engine re-prices its window on the next reconcile.
        await owned.mutate([{ op: 'set', path: ['contextWindowSync'], value: enabled }])
      },
      providerRoleOf, loadCatalog: async () => {
      // DSH 0.2.3-alpha.3 moved the catalog to the `models` namespace; one build serves both Hosts.
      const response = await readCatalog(catalogRemote ?? remote).catch((cause: unknown) => {
        if (cause instanceof Error && cause.message === CATALOG_UNMOUNTED) throw new Error(t('catalogFailed'), { cause })
        throw cause
      })
      if (!response.ok || response.value === undefined) throw new Error(t('catalogFailed'))
      const enabled = await fetchAntigravityCatalogGroups(connectionRpc)
      const order = orderStore.getSnapshot()
      return {
        // Failures ride along so the settings page can keep a temporarily
        // unloadable provider selectable instead of rendering it as deleted.
        groups: sortCatalogGroupsWithRoutes(withAntigravityCatalog(response.value.groups, enabled), order, readCatalogRoutes(directory)),
        failures: response.value.failures,
      }
        }, subscribeProviderOrder })

  ctx.slots.inject('settings.section', () => ctx.slots.register({
    name: 'settings.section', id: 'model-switch', order: 9, label: () => t('nav'), locale: localeNamespace,
    inject: settingsFace,
  }, ModelSwitchSettings))

  // Composer group switcher: the compact control left of the model seat.
  // It renders nothing unless at least one global group is configured.
  const groupNs = 'group-switch'
  ctx.effect(() => ctx.locale.register(groupNs, { zh: groupZh, en: groupEn }), 'dsh-model-switch: group switcher dictionaries')
  // Sessions this client is switching right now: the projection still shows the
  // old selection until the Host applies the group. Sessions whose stale state
  // is being dropped: one write at a time.
  const switching = new Set<string>()
  const releasing = new Set<string>()
  /**
   * Which switch a session's clearing timer belongs to.
   *
   * A second switch started inside the first window used to be exposed by the
   * first window's timer: `releaseStale` then saw "not switching" and dropped the
   * group the user had just entered. The timer only clears its own generation.
   */
  const switchGenerations = new Map<string, number>()
  /**
   * Releases requested while this client was switching a session (or already writing
   * one). They used to be dropped, which left the stale group in place until a restart
   * put it back; each is retried once after the switching window closes.
   */
  const releaseRetries = new Map<string, string>()
  /**
   * Drop a Session's stored group after the user picked a model in the official
   * seat. The Host performs the same check itself; this keeps the client's own
   * settings in step so the next cold start does not put the Session back.
   */
  const releaseStale = (sessionId: string, provider: string): void => {
    if (provider === '' || isTwinRoute(provider)) return
    // A stored group that pins NO main model leaves the session on its ordinary
    // provider by design (entering it only swaps capability routes). A fresh
    // model pick there is therefore not the user leaving the group: only a
    // group with a main model owns a hidden route a pick could have left.
    const snapshot = owned.getSnapshot().value
    const stored = normalizeSessionGroupState(snapshot?.sessionGroupState)[sessionId]
    if (stored !== undefined && stored.groupId !== '') {
      const storedGroup = configGroupOf(normalizeConfigGroups(snapshot?.configGroups), stored.groupId)
      // Routes-only groups are kept across same-supplier model changes and only
      // released when the main provider changes; pinned groups release on a pick.
      if (!shouldReleaseGroupOnPick(stored, storedGroup, provider)) return
    }
    if (switching.has(sessionId) || releasing.has(sessionId)) { releaseRetries.set(sessionId, provider); return }
    releasing.add(sessionId)
    const done = (): void => {
      releasing.delete(sessionId)
      const retried = releaseRetries.get(sessionId)
      if (retried === undefined) return
      releaseRetries.delete(sessionId)
      // The switching window clears three seconds after the switch settles;
      // re-deciding against the settings read at that point is what keeps a
      // group the user just entered (its recorded home is the same supplier).
      setTimeout(() => { releaseStale(sessionId, retried) }, 3200)
    }
    // Fallback for a Host without the endpoint: drop the entry this client knows about.
    const local = (): void => {
      const stored = normalizeSessionGroupState(owned.getSnapshot().value?.sessionGroupState)[sessionId]
      if (stored === undefined || stored.groupId === '') { done(); return }
      void saveSessionGroupStateFenced(owned, sessionId, '', undefined, { drop: true }).catch(() => undefined).finally(done)
    }
    if (connectionRpc === undefined) { local(); return }
    // The Host reads and writes the live settings: this client's snapshot can be older than the state.
    void callPluginRpc(connectionRpc, 'plugin-rpc/model-switch', 'release-group', { sessionId, provider }).then(response => {
      if (response.ok) done(); else local()
    }, () => local())
  }

  // `conversation.input.right` is the row immediately before the official model
  // seat, which is where the group control belongs: the seat reports the route a
  // group makes, so the two read as one control pair.
  ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
    name: 'conversation.input.right',
    id: 'model-switch-group',
    order: 100,
    locale: groupNs,
    inject: () => ({
      formatWindow,
      // A group written by the settings card must reach this control without a
      // remount: subscribe to the same form the card writes.
      subscribe: (listener: () => void) => owned.subscribe(listener),
      load: async (sessionId: string, provider: string, signal?: AbortSignal, model?: string) => {
        if (connectionRpc === undefined) return undefined
        const response = await callPluginRpc(connectionRpc, 'plugin-rpc/model-switch', 'groups', { sessionId, provider, ...(model === undefined || model === '' ? {} : { model }) }, signal)
        return response.ok ? decodeGroupSwitchView(response.value) : undefined
      },
      // Built from the settings the client already holds: no RPC, so the switcher
      // still lists groups and marks the active one when the host is unreachable.
      // With no global group configured it still returns the default row, so the
      // control appears from the first client render instead of waiting for the Host.
      loadLocal: (sessionId: string, provider: string) => {
        const value = owned.getSnapshot().value
        return configGroupSwitchView(
          { configGroups: normalizeConfigGroups(value?.configGroups), sessionGroupState: normalizeSessionGroupState(value?.sessionGroupState), defaultConfigGroupId: value?.defaultConfigGroupId, configGroupsEnabled: value?.configGroupsEnabled },
          { provider, sessionId },
        )
      },
      switchTo: async (sessionId: string, _provider: string, groupId: string, home?: { provider: string; model: string; reasoningEffort?: string }) => {
        const generation = (switchGenerations.get(sessionId) ?? 0) + 1
        switchGenerations.set(sessionId, generation)
        switching.add(sessionId)
        // The stored entry is written first because the Host applies the same rule
        // right after; a refused switch therefore has to be rolled back. Otherwise
        // the entry names a group the Host just blocked, and the next reconcile
        // applies it — which is exactly the guard the over-threshold block exists
        // to stop.
        const previous = normalizeSessionGroupState(owned.getSnapshot().value?.sessionGroupState)[sessionId]
        const restore = async (): Promise<void> => {
          if (previous === undefined || previous.groupId === '') {
            await saveSessionGroupStateFenced(owned, sessionId, '', undefined, { drop: true })
            return
          }
          await saveSessionGroupStateFenced(owned, sessionId, previous.groupId, previous.home)
        }
        try {
          // Session-local write: only this Session's state moves, so another
          // Session keeps its own group. The Host then applies it to the live agent.
          await saveSessionGroupStateFenced(owned, sessionId, groupId, home)
          if (connectionRpc === undefined) return
          const response = await callPluginRpc(connectionRpc, 'plugin-rpc/model-switch', 'switch-group', { sessionId, groupId })
          if (!response.ok) throw new Error('switch-rejected')
          const result = response.value as { status?: unknown; reason?: unknown } | undefined
          if (result?.status === 'blocked') throw new Error('switch-blocked')
          if (result?.status === 'unavailable' || result?.status === 'unknown-group') throw new Error('switch-unavailable')
        } catch (cause) {
          // A rollback that itself fails must not replace the reason the human
          // needs; the refusal below is what the switcher reports.
          await restore().catch(() => undefined)
          throw cause
        } finally {
          // The projection lags the Host by a moment; do not read the old
          // selection as "the user left the group" in that window. Only the
          // newest switch owns that window.
          setTimeout(() => { if (switchGenerations.get(sessionId) === generation) switching.delete(sessionId) }, 3000)
        }
      },
      // The Session runs an ordinary provider while its stored state still names
      // a group: the user picked a model in the official seat. Drop the state so
      // the next cold start does not put the Session back into the group.
      releaseStale: (sessionId: string, provider: string) => { releaseStale(sessionId, provider) },
    }),
  }, GroupSwitcher))

  // Sidebar entry: the whole page, not a summary of it. The row is labelled and
  // titled with the SAME text the Settings navigation uses, so both entry points
  // read as one feature, and the panel is rendered from the same injected face —
  // there is exactly one implementation of every control.
  // The id doubles as the `main` key, which is how the row addresses its panel.
  const PANEL_ID = 'model-switch-groups' as MainPanelId
  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist',
    id: PANEL_ID,
    order: 12,
    label: () => t('nav'),
  }, ModelSwitchPanelIcon))
  ctx.slots.inject('main', () => ctx.slots.register({
    name: 'main',
    key: PANEL_ID,
    inject: settingsFace,
  }, ModelSwitchPanel))
}
