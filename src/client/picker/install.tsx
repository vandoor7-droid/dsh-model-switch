/**
 * Composer model seat + Plan Review execution picker.
 */

import type { ModelSelection } from '@deepseek-ai/dsh-api-session-controller/types'
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client'
import type { ComposerChainProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-model-selection/client'
import { decodeGroupSwitchView, MODEL_SWITCH_CONFIG_ID, PROVIDERS_CONFIG_ID, type ModelSwitchSettingsView } from '../../client-contract.ts'
import { selectPlanReview, type PlanCommitOutcome } from '../../picker/plan-review.ts'
import type { CancelTurn } from '../../picker/discuss-plan.ts'
import type { GoalRemote } from '../../picker/plan-goal.ts'
import { createPlanPreviewBinding, type PlanPreviewBinding } from './plan-preview.ts'
import { fetchPlanEvent, writePlanDocumentViaHost } from '../plan-event.ts'
import type { PlanEventPointer } from '../../plan-pointer.js'
import type { ProviderOrderSettings } from 'dsh-llm-providers-ui/order'
import type { PickerDirectoryFace } from './PickerDirectory.ts'
import type { PickerInteractionOperations } from './popup-dismissal.ts'
import { PlanReviewCard } from './PlanReviewCard.tsx'
import {
  createProviderLockStore,
  fetchSessionBinding,
  isProviderAllowed,
  type ProviderLockState,
  type ProviderLockStore,
} from '../runtime-lock.ts'
import { isAgentRole, readProviderRole } from '../antigravity-catalog.ts'
import { readCatalogRoutes, readNativeBindings, type ProviderDirectoryFace } from '../provider-directory.ts'
import { en, zh, type PickerKey } from './locales.ts'
import { normalizeConfigGroups, normalizeSessionGroupState, type SessionGroupHome, type SessionGroupState } from '../../config-group.js'
import { configGroupSwitchView, type GroupSwitchView } from '../../config-group-view.js'
import { callPluginRpc, type PluginRpcClient } from '../plugin-rpc.ts'
import { saveSessionGroupStateGuarded } from '../session-group-state.js'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    'composer-picker': PickerKey
  }
}

const NS = 'composer-picker'
const PLAN_REVIEW_PRIORITY = -5

function interactionOperationsFrom(ctx: ClientContext): PickerInteractionOperations | undefined {
  let value: unknown
  try {
    value = ctx.get('interactionOperations', false)
  } catch {
    return undefined
  }
  if (value === null || typeof value !== 'object') return undefined
  const candidate = value as Partial<PickerInteractionOperations>
  return typeof candidate.registerSurface === 'function' ? candidate as PickerInteractionOperations : undefined
}

const EMPTY_ORDER: readonly string[] = []

/** Whether two home selections name the same model choice. */
function sameHome(left: SessionGroupHome | undefined, right: SessionGroupHome | undefined): boolean {
  if (left === undefined || right === undefined) return left === right
  return left.provider === right.provider && left.model === right.model
    && (left.reasoningEffort ?? '') === (right.reasoningEffort ?? '')
}

/** Whether two stored session group states are the same choice. */
function sameGroupState(left: SessionGroupState | undefined, right: SessionGroupState | undefined): boolean {
  if (left === undefined || right === undefined) return left === right
  return left.groupId === right.groupId && sameHome(left.home, right.home)
}

/**
 * Resolve the released goal remote without hard-depending on it.
 *
 * `remote.goals` exists only when the deployment mounts `@deepseek-ai/dsh-goal`,
 * so the capability must be looked up per render rather than injected: an
 * `inject` on a dotted service name would otherwise block this whole client
 * plugin on a deployment that does not mount the goal package. The dotted name
 * is read first, with the namespace object as the fallback shape.
 * @param ctx - client root context holding the remote namespace.
 * @returns The goal remote, or undefined when no goal service is mounted.
 */
function goalRemoteFrom(ctx: ClientContext): GoalRemote | undefined {
  const read = (name: string): unknown => {
    try {
      return ctx.get(name, false)
    } catch {
      return undefined
    }
  }
  const nested = read('remote.goals')
  if (nested !== undefined && nested !== null) return nested as GoalRemote
  const remote = read('remote') as { goals?: GoalRemote } | undefined
  return remote?.goals
}

/**
 * Bind the optional Providers entry order as a React external store.
 * @returns A subscribable order snapshot with an invalidation hook for directory changes.
 */
export function providerOrderStore(form: ConfigForm<ProviderOrderSettings>) {
  const listeners = new Set<() => void>()
  let last: readonly string[] = EMPTY_ORDER
  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      const stop = form.subscribe(listener)
      return () => { listeners.delete(listener); stop() }
    },
    getSnapshot: () => {
      const next = form.getSnapshot().value?.order ?? EMPTY_ORDER
      if (next.length !== last.length || next.some((key, index) => key !== last[index])) last = [...next]
      return last
    },
    invalidate: () => {
      last = [...last]
      for (const listener of listeners) listener()
    },
  }
}

interface DirectoryFace extends PickerDirectoryFace {
  available: boolean
  resolveInteractionOperations?: () => PickerInteractionOperations | undefined
  /** Shared native-binding lock state for the seat session. */
  providerLockStore: ProviderLockStore
  /** Re-read the native binding now (mount, turn transitions, pre-selection). */
  refreshProviderLock: () => void
  /** Released goal remote; absent when this deployment mounts no goal service. */
  goalRemote: () => GoalRemote | undefined
  /**
   * Host lookup of the logged plan pointer; absent when the endpoint is unavailable.
   *
   * `persist` asks the Host to write the plan document as well; only goal arming
   * passes it, so merely opening a review leaves no file behind.
   */
  planEvent?: (sessionId: string, persist?: boolean) => Promise<PlanEventPointer>
  /**
   * Write the plan document from the text the card holds.
   *
   * Independent of `planEvent` on purpose: the pointer is a convenience, the
   * document is the artifact, and a session whose plan call cannot be located
   * still gets a document.
   */
  planWrite?: (sessionId: string, plan: string, callId?: string) => Promise<{ path?: string; reason?: string }>
  /** Full-plan sidebar navigation (ui-plan's registered opener). */
  planPreview: PlanPreviewBinding
  /** Resolve a provider key to its ProviderDirectory role for runtime icons. */
  roleOf?: (key: string) => string | undefined
  /** Live catalog-group-id → card-key map from ProviderDirectory. */
  catalogRoutes?: () => Readonly<Record<string, string>>
  /** Session-scoped turn cancellation (the official Stop path), when the Host exposes it. */
  cancelTurn?: CancelTurn
  loadGroups?: (sessionId: string, provider: string, signal?: AbortSignal, model?: string) => Promise<GroupSwitchView | undefined>
  loadLocalGroups?: (sessionId: string, provider: string) => GroupSwitchView | undefined
  switchGroup?: (sessionId: string, provider: string, groupId: string, home?: { provider: string; model: string; reasoningEffort?: string }) => Promise<void>
  /** Settings subscription the plan card refreshes its group rows from. */
  subscribeGroups: (listener: () => void) => () => void
}

function readSessionState(sessions: unknown, sessionId: unknown): { blank?: boolean; active: boolean } | undefined {
  if (sessions === null || typeof sessions !== 'object') return undefined
  const get = (sessions as { get?: (id: unknown) => { getSnapshot?: () => { blank?: boolean; running?: boolean; awaitingFirstTurn?: boolean; pendingSubmissions?: readonly unknown[] } } }).get
  if (typeof get !== 'function') return undefined
  try {
    const snapshot = get.call(sessions, sessionId)?.getSnapshot?.()
    if (snapshot === undefined) return undefined
    return {
      ...(typeof snapshot.blank === 'boolean' ? { blank: snapshot.blank } : {}),
      active: snapshot.running === true || snapshot.awaitingFirstTurn === true || (snapshot.pendingSubmissions?.length ?? 0) > 0,
    }
  } catch {
    // Public Session snapshot threw; fail closed so Agent conversion cannot proceed.
    return { blank: false, active: true }
  }
}

/** Register composer model picker and Plan Review execution picker. */
export function installComposerPicker(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-model-switch: composer picker dictionaries')

  ctx.inject(['slots', 'modelDirectories', 'configForms'], (scope: ClientContext) => {
    const models = scope.modelDirectories
    const sessions = scope.sessions as {
      subagentAddress?: (id: unknown) => unknown
      get?: (id: unknown) => { getSnapshot?: () => { blank?: boolean } }
      /** Session-scope address used by the official composer to reach the conversation service. */
      scope?: (id: string) => { get?: (name: string) => unknown } | undefined
    } | undefined
    let directoryService: ProviderDirectoryFace | undefined
    const orderStore = providerOrderStore(scope.configForms.get<ProviderOrderSettings>(PROVIDERS_CONFIG_ID))
    scope.inject(['providerDirectory'], directoryScope => {
      const directory = directoryScope.get('providerDirectory', false) as ProviderDirectoryFace | undefined
      if (directory === undefined || typeof directory.subscribe !== 'function') return
      directoryService = directory
      orderStore.invalidate()
      directoryScope.effect(() => directory.subscribe(orderStore.invalidate))
      directoryScope.effect(() => () => {
        if (directoryService === directory) directoryService = undefined
        orderStore.invalidate()
      })
    })
    const resolveInteractionOperations = (): PickerInteractionOperations | undefined => interactionOperationsFrom(scope)
    const groupSettings = scope.configForms.get<ModelSwitchSettingsView>(MODEL_SWITCH_CONFIG_ID)
    const pluginRpc = (): PluginRpcClient | undefined => {
      try {
        const connection = scope.get('connection', false) as { rpc?: PluginRpcClient } | undefined
        return connection?.rpc
      } catch { return undefined }
    }
    const loadGroups = async (sessionId: string, provider: string, signal?: AbortSignal, model?: string): Promise<GroupSwitchView | undefined> => {
      const rpc = pluginRpc()
      if (rpc === undefined) return undefined
      const response = await callPluginRpc(rpc, 'plugin-rpc/model-switch', 'groups', { sessionId, provider, ...(model === undefined || model === '' ? {} : { model }) }, signal)
      return response.ok ? decodeGroupSwitchView(response.value) : undefined
    }
    const loadLocalGroups = (sessionId: string, provider: string): GroupSwitchView | undefined => {
      const value = groupSettings.getSnapshot().value
      if ((value?.configGroups ?? []).length === 0) return undefined
      // The same slice the composer switcher reads: the default group and the
      // enabled flag decide the automatic row's label, so both must travel.
      return configGroupSwitchView({
        configGroups: normalizeConfigGroups(value?.configGroups),
        sessionGroupState: normalizeSessionGroupState(value?.sessionGroupState),
        defaultConfigGroupId: value?.defaultConfigGroupId,
        configGroupsEnabled: value?.configGroupsEnabled,
      }, { provider, sessionId })
    }
    const switchGroup = async (sessionId: string, _provider: string, groupId: string, home?: { provider: string; model: string; reasoningEffort?: string }): Promise<void> => {
      // The stored entry is written first because the Host applies the same rule
      // right after; a refused switch must therefore roll the entry back, exactly
      // like the composer switcher, or the next reconcile would re-apply a group
      // the Host just refused. Both directions are conditional: the write lands
      // only while the entry still equals what this card read, and the rollback
      // only runs while the entry is still exactly this attempt's write — a
      // concurrent newer choice (another window, a release, a reconcile) is never
      // overwritten. A save that itself fails writes nothing back.
      const previous = normalizeSessionGroupState(groupSettings.getSnapshot().value?.sessionGroupState)[sessionId]
      const previousHome = previous?.home
      const written: SessionGroupState = home !== undefined
        ? { groupId, home }
        : previousHome !== undefined ? { groupId, home: previousHome } : { groupId }
      let saved = false
      try {
        saved = await saveSessionGroupStateGuarded(groupSettings, sessionId, groupId, home, current => sameGroupState(current, previous))
        if (!saved) throw new Error('switch-conflict')
        const rpc = pluginRpc()
        if (rpc === undefined) return
        const response = await callPluginRpc(rpc, 'plugin-rpc/model-switch', 'switch-group', { sessionId, groupId })
        if (!response.ok) throw new Error('switch-rejected')
        const result = response.value as { status?: unknown } | undefined
        if (result?.status === 'blocked') throw new Error('switch-blocked')
        if (result?.status === 'unavailable' || result?.status === 'unknown-group') throw new Error('switch-unavailable')
      } catch (cause) {
        if (saved) {
          // A rollback that itself fails must not replace the reason the human
          // needs; a concurrent newer value is preserved by the guard refusing.
          await saveSessionGroupStateGuarded(
            groupSettings,
            sessionId,
            previous?.groupId ?? '',
            previous?.home,
            current => sameGroupState(current, written),
            previous === undefined ? { drop: true } : undefined,
          ).catch(() => undefined)
        }
        throw cause
      }
    }
    // ui-plan owns the review-preview address; the takeover card drives its opener.
    const planPreview = createPlanPreviewBinding(scope.slots)
    type SessionRpc = Parameters<typeof fetchSessionBinding>[0]
    const rpcOf = (): SessionRpc => {
      const connection = scope.get('connection', false) as { rpc?: SessionRpc } | undefined
      return connection?.rpc
    }
    /**
     * Cancel the session's running turn through the official Stop seam.
     *
     * The discuss action interrupts instead of merely withdrawing the pending
     * question: an aborted turn is kept expanded by the transcript, so the work
     * details the human was reading never fold. The conversation service is
     * addressed through the session scope exactly like the official composer's
     * Stop button does.
     */
    const cancelTurn = async (sessionId: string): Promise<void> => {
      const scoped = sessions?.scope?.(sessionId)
      const conversation = scoped?.get?.('conversation') as { cancel?: () => Promise<void> } | undefined
      if (typeof conversation?.cancel !== 'function') {
        throw new Error('model-switch: the conversation service exposes no cancel() through the session scope')
      }
      await conversation.cancel()
    }
    const directoryFace = (sessionId: Parameters<typeof models.directoryFor>[0]): DirectoryFace => {
      const directory = models.directoryFor(sessionId)
      const available = sessions?.subagentAddress?.(sessionId) === undefined
      const readLock = async (previous: ProviderLockState): Promise<ProviderLockState> => {
        const result = await fetchSessionBinding(rpcOf(), sessionId, readNativeBindings(directoryService))
        return result.failed ? { provider: result.provider ?? previous.provider, failed: true } : result
      }
      const roleOf = (key: string): string | undefined => readProviderRole(directoryService, key)
      const providerLockStore = createProviderLockStore(readLock)
      return {
        available,
        loadGroups,
        loadLocalGroups,
        switchGroup,
        subscribeGroups: (listener: () => void) => groupSettings.subscribe(listener),
        roleOf,
        catalogRoutes: () => readCatalogRoutes(directoryService),
        providerLockStore,
        refreshProviderLock: () => {
          void providerLockStore.refresh()
        },
        goalRemote: () => goalRemoteFrom(scope),
        // The pointer lookup rides the same plugin RPC endpoint the group switcher
        // uses; an unreachable Host simply yields the unreadable pointer.
        planEvent: (sessionId: string, persist?: boolean) => fetchPlanEvent(rpcOf() as never, sessionId, undefined, persist === true),
        planWrite: (sessionId: string, plan: string, callId?: string) => writePlanDocumentViaHost(rpcOf() as never, sessionId, plan, callId),
        planPreview,
        cancelTurn,
        hooks: { directory: directory.store, providerOrder: orderStore },
        getDirectorySnapshot: directory.store.getSnapshot,
        resolveInteractionOperations,
        load: () => {
          if (available) directory.load().catch(() => { /* surfaced on the store */ })
        },
        select: async (selection: ModelSelection): Promise<PlanCommitOutcome> => {
          if (!available) return { committed: false }
          const state = await providerLockStore.refresh()
          const currentProvider = directory.store.getSnapshot().current?.provider
          if (!isProviderAllowed(state, selection.provider, currentProvider, {
            ...readSessionState(sessions, sessionId),
            agent: isAgentRole(roleOf(selection.provider)),
            currentAgent: currentProvider !== undefined && isAgentRole(roleOf(currentProvider)),
          })) return { committed: false }
          let result: Awaited<ReturnType<typeof directory.select>>
          try {
            result = await directory.select(selection)
          } catch {
            return { committed: false }
          }
          // The official directory reports a refused switch as a value, not a
          // throw; treating it as success would answer a Plan under a model the
          // Session never adopted.
          if (!result.ok) return { committed: false }
          return { committed: true }
        },
      }
    }

    // The plan-review card registers first and independently of the seat: the
    // seat factory below can hit the official declaration race (see the
    // conflict fallback), and a failure there must never take this card down
    // with it (0.4.81 lost both when the official entry declared the options
    // child first and the thrown registration aborted the shared scope).
    scope.slots.inject('conversation.composer', () => scope.slots.register({
      name: 'conversation.composer',
      locale: NS,
      priority: PLAN_REVIEW_PRIORITY,
      select: (owner: ComposerChainProps) => selectPlanReview(owner),
      inject: directoryFace,
    }, PlanReviewCard))
  })
}
