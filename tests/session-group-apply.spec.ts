import { describe, expect, it, vi } from 'vitest'
import type { Context } from '@deepseek-ai/cordis'
import type { ConfigGroup } from '../src/config-group.js'
import type { ModelSwitchSettings } from '../src/host-settings.js'
import {
  answerSwitchGroup,
  applyAgentGroup,
  desiredSelection,
  installSessionGroupApply,
  releaseStoredGroup,
  type GroupApplyResult,
  type GroupSelection,
} from '../src/session-group-apply.js'
import type { GroupProviderRuntime } from '../src/twin-adapter.js'
import { prepareModelSelectionProjection } from '../src/session-route.js'
import { memoryRouteTargetOf, resetMemoryRouteTarget } from '../src/memory-route-target.js'

const DEEP: ConfigGroup = {
  groupId: 'deep',
  label: 'Deep',
  main: { provider: 'apigoto', model: 'gpt-6.1-sol', reasoningEffort: 'high' },
  routes: { compactProvider: 'apigoto', compactModel: 'probe-memory' },
}
const ROUTES_ONLY: ConfigGroup = { groupId: 'routes', label: 'Routes', main: undefined, routes: { compactModel: 'probe-memory' } }

function settings(state?: { groupId: string; home?: { provider: string; model: string; reasoningEffort?: string } }): ModelSwitchSettings {
  return {
    configGroups: [DEEP, ROUTES_ONLY],
    ...(state === undefined ? {} : { sessionGroupState: { 'session-1': state } }),
  } as ModelSwitchSettings
}

interface FakeAgent {
  readonly agent: unknown
  readonly selections: GroupSelection[]
}

function fakeAgent(current: { provider: string; model: string; reasoningEffort?: string }, sessionId = 'session-1', failing = false): FakeAgent {
  const selections: GroupSelection[] = []
  let state = { ...current }
  const agent = {
    session: { id: sessionId },
    model: {
      current: () => state,
      select: (selection: GroupSelection) => {
        if (failing) throw new Error('model locked')
        selections.push(selection)
        state = { ...selection }
      },
    },
  }
  return { agent, selections }
}

/** A Host whose registry knows the deep route and whose meter reports `used`. */
function host(options: {
  agents?: Record<string, unknown>
  defaultSelection?: GroupSelection
  used?: number
  registered?: boolean
  /** Session objects the Host returns for an id; the agent's own object by default in tests that need identity. */
  sessionObjects?: Record<string, unknown>
  /** What the model-selection projection reports for any session. */
  projections?: unknown
  /** A registry object used instead of the legacy projection fixture. */
  projectionRegistry?: unknown
  /** The settings seam the Host writes through. */
  settingsForm?: { update(name: string, patch: unknown): Promise<void> }
} = {}) {
  const handlers = new Map<string, (payload: { agent?: unknown }, next?: () => unknown) => unknown>()
  const session = { requestHeader: () => ({ config: { provider: 'apigoto', model: 'gpt-6.1-sol' } }) }
  const services: Record<string, unknown> = {
    sessions: { get: (id: string) => options.sessionObjects?.[id] ?? (id === 'session-1' ? session : undefined) },
    tokenMeter: { measure: () => ({ totalTokens: options.used ?? 1_000 }) },
    agents: { get: (id: string) => options.agents?.[id] },
    ...(options.defaultSelection === undefined ? {} : { agentDefaultModel: { currentSelection: () => options.defaultSelection } }),
    ...(options.projections === undefined ? {} : { sessionProjections: { stateOf: () => options.projections } }),
    ...(options.projectionRegistry === undefined ? {} : { sessionProjections: options.projectionRegistry }),
    ...(options.settingsForm === undefined ? {} : { settings: options.settingsForm }),
  }
  const ctx = {
    get: (name: string) => services[name],
    on: (event: string, handler: (payload: { agent?: unknown }, next?: () => unknown) => unknown) => { handlers.set(event, handler); return () => undefined },
    logger: { info() {}, warn() {}, error() {} },
  } as unknown as Context
  const runtime = {
    statusOf: (groupId: string) => (groupId === 'deep'
      ? { groupId, route: 'ms-deep', registered: options.registered !== false, ...(options.registered === false ? { reason: 'source-provider-missing' } : {}) }
      : { groupId, route: 'ms-' + groupId, registered: true }),
    capacityOf: async (groupId: string) => (groupId === 'deep'
      ? { kind: 'narrowed', capacity: { contextWindow: 128_000, maxOutput: 16_384, thresholdTokens: 46_080 } } as const
      : { kind: 'kept', reason: 'not-smaller' } as const),
  } as unknown as GroupProviderRuntime
  return { ctx, runtime, handlers }
}

describe('desiredSelection', () => {
  it('asks for nothing when the session has no state', () => {
    const h = host()
    expect(desiredSelection(h.ctx, settings(), h.runtime, 'session-1', 'apigoto')).toEqual({ kind: 'none' })
  })

  it('targets the group route and its effort', () => {
    const h = host()
    expect(desiredSelection(h.ctx, settings({ groupId: 'deep' }), h.runtime, 'session-1', 'apigoto'))
      .toEqual({ kind: 'target', selection: { provider: 'ms-deep', model: 'gpt-6.1-sol', reasoningEffort: 'high' } })
  })

  it('has nothing to select for a group that pins no main model', () => {
    const h = host()
    expect(desiredSelection(h.ctx, settings({ groupId: 'routes' }), h.runtime, 'session-1', 'apigoto')).toEqual({ kind: 'none' })
  })

  it('refuses a group whose route is not registered', () => {
    const h = host({ registered: false })
    expect(desiredSelection(h.ctx, settings({ groupId: 'deep' }), h.runtime, 'session-1', 'apigoto'))
      .toEqual({ kind: 'unavailable', reason: 'source-provider-missing' })
  })

  it('refuses a group that is not configured', () => {
    const h = host()
    expect(desiredSelection(h.ctx, settings({ groupId: 'deleted' }), h.runtime, 'session-1', 'apigoto'))
      .toEqual({ kind: 'unavailable', reason: 'unknown-group' })
  })

  it('restores the home model when leaving a group, and only then', () => {
    const h = host()
    const leaving = settings({ groupId: '', home: { provider: 'apigoto', model: 'home-model', reasoningEffort: 'low' } })
    expect(desiredSelection(h.ctx, leaving, h.runtime, 'session-1', 'ms-deep'))
      .toEqual({ kind: 'target', selection: { provider: 'apigoto', model: 'home-model', reasoningEffort: 'low' } })
    // The user already moved the session off the group route by hand.
    expect(desiredSelection(h.ctx, leaving, h.runtime, 'session-1', 'ark')).toEqual({ kind: 'none' })
  })

  it('falls back to the deployment default when no home was recorded', () => {
    const withDefault = host({ defaultSelection: { provider: 'apigoto', model: 'default-model' } })
    expect(desiredSelection(withDefault.ctx, settings({ groupId: '' }), withDefault.runtime, 'session-1', 'ms-deep'))
      .toEqual({ kind: 'target', selection: { provider: 'apigoto', model: 'default-model' } })
    const without = host()
    expect(desiredSelection(without.ctx, settings({ groupId: '' }), without.runtime, 'session-1', 'ms-deep'))
      .toEqual({ kind: 'unavailable', reason: 'no-home-selection' })
  })
})

describe('applyAgentGroup', () => {
  it('switches a live agent onto the group route', () => {
    const h = host()
    const { agent, selections } = fakeAgent({ provider: 'apigoto', model: 'home-model' })
    expect(applyAgentGroup(h.ctx, settings({ groupId: 'deep' }), h.runtime, agent)).toEqual({ status: 'applied' })
    expect(selections).toEqual([{ provider: 'ms-deep', model: 'gpt-6.1-sol', reasoningEffort: 'high' }])
  })

  it('leaves an agent that already matches alone', () => {
    const h = host()
    const onRoute = fakeAgent({ provider: 'ms-deep', model: 'gpt-6.1-sol', reasoningEffort: 'high' })
    expect(applyAgentGroup(h.ctx, settings({ groupId: 'deep' }), h.runtime, onRoute.agent)).toEqual({ status: 'unchanged' })
    expect(onRoute.selections).toEqual([])
    // The group pins no effort: whatever the agent carries stays.
    const anyEffort = fakeAgent({ provider: 'ms-deep', model: 'gpt-6.1-sol', reasoningEffort: 'low' })
    expect(applyAgentGroup(h.ctx, { configGroups: [{ ...DEEP, main: { provider: 'apigoto', model: 'gpt-6.1-sol' } }] } as ModelSwitchSettings, h.runtime, anyEffort.agent))
      .toEqual({ status: 'unchanged' })
  })

  it('reports what the agent could not do', () => {
    const h = host()
    const failing = fakeAgent({ provider: 'apigoto', model: 'home-model' }, 'session-1', true)
    expect(applyAgentGroup(h.ctx, settings({ groupId: 'deep' }), h.runtime, failing.agent)).toEqual({ status: 'unavailable', reason: 'model locked' })
    const unknown = fakeAgent({ provider: 'apigoto', model: 'home-model' })
    expect(applyAgentGroup(h.ctx, settings({ groupId: 'deleted' }), h.runtime, unknown.agent)).toEqual({ status: 'unknown-group', reason: 'unknown-group' })
    expect(applyAgentGroup(h.ctx, settings({ groupId: 'deep' }), h.runtime, { model: {} })).toEqual({ status: 'unchanged' })
    expect(applyAgentGroup(h.ctx, settings({ groupId: 'deep' }), h.runtime, null)).toEqual({ status: 'unchanged' })
  })
})

describe('answerSwitchGroup', () => {
  it('applies the stored state to the live agent', async () => {
    const { agent, selections } = fakeAgent({ provider: 'apigoto', model: 'home-model' })
    const h = host({ agents: { 'session-1': agent } })
    expect(await answerSwitchGroup(h.ctx, settings({ groupId: 'deep' }), h.runtime, { sessionId: 'session-1', groupId: 'deep' })).toEqual({ status: 'applied' })
    expect(selections).toHaveLength(1)
  })

  it('queues a session that has no live agent yet', async () => {
    const h = host()
    expect(await answerSwitchGroup(h.ctx, settings({ groupId: 'deep' }), h.runtime, { sessionId: 'session-1', groupId: 'deep' })).toEqual({ status: 'queued' })
  })

  it('re-prices the block against the session context', async () => {
    const { agent, selections } = fakeAgent({ provider: 'apigoto', model: 'home-model' })
    const h = host({ agents: { 'session-1': agent }, used: 50_000 })
    expect(await answerSwitchGroup(h.ctx, settings({ groupId: 'deep' }), h.runtime, { sessionId: 'session-1', groupId: 'deep' })).toEqual({ status: 'blocked', reason: 'over-threshold' })
    expect(selections).toEqual([])
  })

  it('refuses a group that is not configured and a request without a session', async () => {
    const h = host()
    expect(await answerSwitchGroup(h.ctx, settings(), h.runtime, { sessionId: 'session-1', groupId: 'deleted' })).toEqual({ status: 'unknown-group', reason: 'unknown-group' })
    expect(await answerSwitchGroup(h.ctx, settings(), h.runtime, { groupId: 'deep' })).toEqual({ status: 'unavailable', reason: 'no-session' })
    expect(await answerSwitchGroup(h.ctx, settings(), h.runtime, null)).toEqual({ status: 'unavailable', reason: 'no-session' })
  })

  it('lets a session leave its group without a block', async () => {
    const { agent, selections } = fakeAgent({ provider: 'ms-deep', model: 'gpt-6.1-sol', reasoningEffort: 'high' })
    const h = host({ agents: { 'session-1': agent }, used: 900_000 })
    const leaving = settings({ groupId: '', home: { provider: 'apigoto', model: 'home-model' } })
    expect(await answerSwitchGroup(h.ctx, leaving, h.runtime, { sessionId: 'session-1', groupId: '' })).toEqual({ status: 'applied' })
    expect(selections).toEqual([{ provider: 'apigoto', model: 'home-model' }])
  })
})

describe('releaseStoredGroup', () => {
  it('does nothing when the session has no stored group', async () => {
    const update = vi.fn(async () => undefined)
    const h = host({ settingsForm: { update } })
    expect(await releaseStoredGroup(h.ctx, settings(), { sessionId: 'session-1' })).toEqual({ status: 'absent' })
    expect(await releaseStoredGroup(h.ctx, settings({ groupId: '' }), { sessionId: 'session-1' })).toEqual({ status: 'absent' })
    expect(update).not.toHaveBeenCalled()
  })

  it('removes one session and keeps the others', async () => {
    const update = vi.fn(async () => undefined)
    const { agent } = fakeAgent({ provider: 'apigoto', model: 'home-model' })
    const session = (agent as { session: object }).session
    const h = host({ settingsForm: { update }, sessionObjects: { 'session-1': session } })
    const stored = {
      configGroups: [DEEP, ROUTES_ONLY],
      sessionGroupState: {
        'session-1': { groupId: 'deep', home: { provider: 'apigoto', model: 'home-model' } },
        'session-2': { groupId: 'routes' },
      },
    } as ModelSwitchSettings
    expect(await releaseStoredGroup(h.ctx, stored, { sessionId: 'session-1' })).toEqual({ status: 'released' })
    expect(update).toHaveBeenCalledWith('model-switch', {
      sessionGroupState: [{ session: 'session-2', groupId: 'routes', homeProvider: '', homeModel: '', homeReasoningEffort: '' }],
    })
    // The session stays out of its group until the user enters one again.
    expect(applyAgentGroup(h.ctx, stored, h.runtime, agent)).toEqual({ status: 'unchanged' })
  })

  it('keeps a group that pins no main model, because an ordinary provider is its normal state', async () => {
    const update = vi.fn(async () => undefined)
    const h = host({ settingsForm: { update } })
    const stored = {
      configGroups: [DEEP, ROUTES_ONLY],
      sessionGroupState: {
        'session-1': { groupId: 'routes', home: { provider: 'magpie', model: 'group/free-1m' } },
      },
    } as ModelSwitchSettings
    // A fresh pick on an ordinary provider is what the client sends when a remount
    // sees a pending model selection. This group never moved the provider onto a
    // hidden route, so dropping the state would silently revert the session.
    expect(await releaseStoredGroup(h.ctx, stored, { sessionId: 'session-1' })).toEqual({ status: 'kept' })
    expect(update).not.toHaveBeenCalled()
    expect(stored.sessionGroupState['session-1']?.groupId).toBe('routes')
  })

  it('releases a routes-only group when the main model switches to another supplier', async () => {
    const update = vi.fn(async () => undefined)
    const h = host({ settingsForm: { update } })
    const stored = {
      configGroups: [DEEP, ROUTES_ONLY],
      sessionGroupState: {
        'session-1': { groupId: 'routes', home: { provider: 'open-design', model: 'deepseek-v4.1-flash-1214' } },
        'session-2': { groupId: 'deep', home: { provider: 'apigoto', model: 'home-model' } },
      },
    } as ModelSwitchSettings
    // The client decided the pick changed supplier; the Host must apply the
    // same policy instead of keeping the routes-only state and ignoring it.
    expect(await releaseStoredGroup(h.ctx, stored, { sessionId: 'session-1', provider: 'magpie' })).toEqual({ status: 'released' })
    expect(update).toHaveBeenCalledWith('model-switch', {
      sessionGroupState: [{ session: 'session-2', groupId: 'deep', homeProvider: 'apigoto', homeModel: 'home-model', homeReasoningEffort: '' }],
    })
    // Same supplier, a missing provider (older client) or a twin route keeps it.
    expect(await releaseStoredGroup(h.ctx, stored, { sessionId: 'session-1', provider: 'open-design' })).toEqual({ status: 'kept' })
    expect(await releaseStoredGroup(h.ctx, stored, { sessionId: 'session-1' })).toEqual({ status: 'kept' })
    expect(await releaseStoredGroup(h.ctx, stored, { sessionId: 'session-1', provider: 'ms-deep' })).toEqual({ status: 'kept' })
    expect(update).toHaveBeenCalledTimes(1)
  })

  it('still releases a group that pins a main model beside an unpinned one', async () => {
    const update = vi.fn(async () => undefined)
    const h = host({ settingsForm: { update } })
    const stored = {
      configGroups: [DEEP, ROUTES_ONLY],
      sessionGroupState: {
        'session-1': { groupId: 'deep' },
        'session-2': { groupId: 'routes' },
      },
    } as ModelSwitchSettings
    expect(await releaseStoredGroup(h.ctx, stored, { sessionId: 'session-1' })).toEqual({ status: 'released' })
    expect(update).toHaveBeenCalledWith('model-switch', {
      sessionGroupState: [{ session: 'session-2', groupId: 'routes', homeProvider: '', homeModel: '', homeReasoningEffort: '' }],
    })
    expect(await releaseStoredGroup(h.ctx, stored, { sessionId: 'session-2' })).toEqual({ status: 'kept' })
    expect(update).toHaveBeenCalledTimes(1)
  })
  it('reports what it could not do', async () => {
    const h = host()
    expect(await releaseStoredGroup(h.ctx, settings({ groupId: 'deep' }), {})).toEqual({ status: 'unavailable', reason: 'no-session' })
    expect(await releaseStoredGroup(h.ctx, settings({ groupId: 'deep' }), { sessionId: 'session-1' })).toEqual({ status: 'unavailable', reason: 'settings-seam-missing' })
    const failing = host({ settingsForm: { update: async () => { throw new Error('write refused') } } })
    expect(await releaseStoredGroup(failing.ctx, settings({ groupId: 'deep' }), { sessionId: 'session-1' })).toEqual({ status: 'unavailable', reason: 'write refused' })
  })
})

describe('installSessionGroupApply', () => {
  it('applies on agent status and before every step', () => {
    const { agent, selections } = fakeAgent({ provider: 'apigoto', model: 'home-model' })
    const h = host()
    installSessionGroupApply(h.ctx, () => settings({ groupId: 'deep' }), h.runtime)
    h.handlers.get('agent/status')?.({ agent })
    expect(selections).toHaveLength(1)
    const other = fakeAgent({ provider: 'apigoto', model: 'home-model' })
    let nextCalled = false
    h.handlers.get('agent/pre-step')?.({ agent: other.agent }, () => { nextCalled = true; return 'continued' })
    expect(nextCalled).toBe(true)
    expect(other.selections).toHaveLength(1)
  })

  it('never lets a failing apply break the listener', () => {
    const h = host()
    installSessionGroupApply(h.ctx, () => { throw new Error('settings unreadable') }, h.runtime)
    const result: unknown = h.handlers.get('agent/status')?.({ agent: fakeAgent({ provider: 'apigoto', model: 'x' }).agent })
    expect(result).toBeUndefined()
  })

  it('stops applying after the user picks a model in the official seat', () => {
    const { agent, selections } = fakeAgent({ provider: 'apigoto', model: 'home-model' })
    const h = host()
    installSessionGroupApply(h.ctx, () => settings({ groupId: 'deep' }), h.runtime)
    const status = h.handlers.get('agent/status')!
    const emit = (session: unknown, event: unknown): void => {
      (h.handlers.get('session/event') as unknown as (s: unknown, e: unknown) => void)(session, event)
    }
    status({ agent })
    expect(selections).toHaveLength(1)
    const session = (agent as { session: object }).session
    emit(session, { type: 'model/selection', data: { provider: 'ark', model: 'ark-code-latest' } })
    status({ agent })
    expect(selections).toHaveLength(1)
  })

  it('ignores its own selections, unreadable picks and sessions that never ran on the route', () => {
    const { agent, selections } = fakeAgent({ provider: 'apigoto', model: 'home-model' })
    const h = host()
    installSessionGroupApply(h.ctx, () => settings({ groupId: 'deep' }), h.runtime)
    const status = h.handlers.get('agent/status')!
    const emit = (session: unknown, event: unknown): void => {
      (h.handlers.get('session/event') as unknown as (s: unknown, e: unknown) => void)(session, event)
    }
    const session = (agent as { session: object }).session
    // The Host selects the default model before the group was ever applied.
    emit(session, { type: 'model/selection', data: { provider: 'apigoto', model: 'home-model' } })
    status({ agent })
    expect(selections).toHaveLength(1)
    // Our own selections, the group's vision twin, and picks that carry no route.
    emit(session, { type: 'model/selection', data: { provider: 'ms-deep', model: 'gpt-6.1-sol' } })
    emit(session, { type: 'model/selection', data: { provider: 'ms-deep-vision', model: 'gpt-6.1-sol' } })
    emit(session, { type: 'model/selection', data: { provider: 'ark' } })
    emit(session, { type: 'turn/start', data: {} })
    // A later ordinary pick still leaves the group.
    emit(session, { type: 'model/selection', data: { provider: 'ark', model: 'ark-code-latest' } })
    status({ agent })
    expect(selections).toHaveLength(1)
  })

  it('reads the consumed route from the session projection', () => {
    const { agent, selections } = fakeAgent({ provider: 'ms-deep', model: 'gpt-6.1-sol', reasoningEffort: 'high' })
    const h = host({ projections: { lastUsed: { provider: 'ms-deep', model: 'gpt-6.1-sol' }, pending: null } })
    installSessionGroupApply(h.ctx, () => settings({ groupId: 'deep' }), h.runtime)
    const session = (agent as { session: object }).session
    ;(h.handlers.get('session/event') as unknown as (s: unknown, e: unknown) => void)(session, {
      type: 'model/selection',
      data: { provider: 'apigoto', model: 'home-model' },
    })
    h.handlers.get('agent/status')!({ agent })
    expect(selections).toEqual([])
  })

  it('reads the consumed route through the awaited projection handle', async () => {
    const { agent, selections } = fakeAgent({ provider: 'ms-deep', model: 'gpt-6.1-sol', reasoningEffort: 'high' })
    // This registry refuses the deprecated face, so a read that bypassed the
    // handle would leave the session unmarked and the group re-applied below.
    const registry = {
      register: () => Promise.resolve({ stateOf: () => ({ lastUsed: { provider: 'ms-deep' }, pending: null }) }),
      stateOf: () => { throw new Error('deprecated registry read') },
    }
    const h = host({ projectionRegistry: registry })
    installSessionGroupApply(h.ctx, () => settings({ groupId: 'deep' }), h.runtime)
    // The installer warms this same registration; awaiting it makes the test
    // independent of module-loading timing.
    await prepareModelSelectionProjection(h.ctx)
    const session = (agent as { session: object }).session
    ;(h.handlers.get('session/event') as unknown as (s: unknown, e: unknown) => void)(session, {
      type: 'model/selection',
      data: { provider: 'apigoto', model: 'home-model' },
    })
    h.handlers.get('agent/status')!({ agent })
    expect(selections).toEqual([])
  })

  it('records the switched session as the memory route target and announces it', async () => {
    // One live memory route serves the process, so the switch has to name the
    // session that owns it or the adapter keeps the deployment default forever.
    resetMemoryRouteTarget()
    const emitted: string[] = []
    const { agent } = fakeAgent({ provider: 'open-design', model: 'eco' })
    const h = host({ agents: { 'session-1': agent } })
    ;(h.ctx as unknown as { emit?: (name: string) => void }).emit = (name: string) => { emitted.push(name) }
    installSessionGroupApply(h.ctx, () => settings({ groupId: 'routes' }), h.runtime)
    expect(await answerSwitchGroup(h.ctx, settings({ groupId: 'routes' }), h.runtime, { sessionId: 'session-1', groupId: 'routes' }))
      .toEqual({ status: 'unchanged' })
    expect(memoryRouteTargetOf()).toEqual({ sessionId: 'session-1', provider: 'open-design', groupId: 'routes' })
    expect(emitted).toEqual(['model-switch/memory-route-target'])
  })

  it('records a cold session with an empty provider so its stored group still resolves', async () => {
    resetMemoryRouteTarget()
    const h = host()
    installSessionGroupApply(h.ctx, () => settings({ groupId: 'routes' }), h.runtime)
    expect(await answerSwitchGroup(h.ctx, settings({ groupId: 'routes' }), h.runtime, { sessionId: 'session-1', groupId: 'routes' }))
      .toEqual({ status: 'queued' })
    expect(memoryRouteTargetOf()).toEqual({ sessionId: 'session-1', provider: '', groupId: 'routes' })
  })

  it('drops a routes-only group when the main supplier changed without a recorded home', async () => {
    // The reported bug: the entry outlives the process-only `left` mark, so a
    // group used at the previous supplier came back after switching providers.
    const updates: Record<string, unknown>[] = []
    const { agent } = fakeAgent({ provider: 'open-design', model: 'eco' })
    const h = host({
      projections: { lastUsed: { provider: 'open-design', model: 'eco' }, pending: null },
      settingsForm: { update: async (_name: string, patch: unknown) => { updates.push(patch as Record<string, unknown>) } },
    })
    installSessionGroupApply(h.ctx, () => settings({ groupId: 'routes' }), h.runtime)
    const session = (agent as { session: object }).session
    ;(h.handlers.get('session/event') as unknown as (s: unknown, e: unknown) => void)(session, {
      type: 'model/selection',
      data: { provider: 'magpie', model: 'mix' },
    })
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(updates).toEqual([{ sessionGroupState: [] }])
  })

  it('keeps a routes-only group across a model change on the same supplier', async () => {
    const updates: unknown[] = []
    const { agent } = fakeAgent({ provider: 'open-design', model: 'eco' })
    const h = host({
      projections: { lastUsed: { provider: 'open-design', model: 'eco' }, pending: null },
      settingsForm: { update: async (_name: string, patch: unknown) => { updates.push(patch) } },
    })
    installSessionGroupApply(h.ctx, () => settings({ groupId: 'routes' }), h.runtime)
    const session = (agent as { session: object }).session
    ;(h.handlers.get('session/event') as unknown as (s: unknown, e: unknown) => void)(session, {
      type: 'model/selection',
      data: { provider: 'open-design', model: 'flash-1214' },
    })
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(updates).toEqual([])
  })

  it('drops a pinned group the user left through the official seat', async () => {
    const updates: Record<string, unknown>[] = []
    const { agent } = fakeAgent({ provider: 'ms-deep', model: 'gpt-6.1-sol', reasoningEffort: 'high' })
    const h = host({
      agents: { 'session-1': agent },
      projections: { lastUsed: { provider: 'ms-deep', model: 'gpt-6.1-sol' }, pending: null },
      settingsForm: { update: async (_name: string, patch: unknown) => { updates.push(patch as Record<string, unknown>) } },
    })
    installSessionGroupApply(h.ctx, () => settings({ groupId: 'deep' }), h.runtime)
    h.handlers.get('agent/status')!({ agent })
    const session = (agent as { session: object }).session
    ;(h.handlers.get('session/event') as unknown as (s: unknown, e: unknown) => void)(session, {
      type: 'model/selection',
      data: { provider: 'apigoto', model: 'gpt-6.1-sol' },
    })
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(updates).toEqual([{ sessionGroupState: [] }])
  })

  it('entering a group again clears a previous pick', async () => {
    const { agent, selections } = fakeAgent({ provider: 'apigoto', model: 'home-model' })
    const face = agent as { session: { id: string }; model: { select: (selection: GroupSelection) => void } }
    const h = host({ agents: { 'session-1': agent }, sessionObjects: { 'session-1': face.session } })
    installSessionGroupApply(h.ctx, () => settings({ groupId: 'deep' }), h.runtime)
    const status = h.handlers.get('agent/status')!
    status({ agent })
    // The official seat moves the session to an ordinary provider.
    face.model.select({ provider: 'ark', model: 'ark-code-latest' })
    ;(h.handlers.get('session/event') as unknown as (s: unknown, e: unknown) => void)(face.session, {
      type: 'model/selection',
      data: { provider: 'ark', model: 'ark-code-latest' },
    })
    status({ agent })
    expect(selections).toHaveLength(2)
    expect(await answerSwitchGroup(h.ctx, settings({ groupId: 'deep' }), h.runtime, { sessionId: 'session-1', groupId: 'deep' })).toEqual({ status: 'applied' })
    expect(selections[2]).toEqual({ provider: 'ms-deep', model: 'gpt-6.1-sol', reasoningEffort: 'high' })
  })
})
