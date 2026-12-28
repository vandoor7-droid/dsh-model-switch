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
  sessionObjects?: Record<string, unknown>
  projections?: unknown
  projectionRegistry?: unknown
  settingsForm?: { update(name: string, patch: unknown): Promise<void> }
} = {}) {
  const handlers = new Map<string, (payload: { agent?: unknown }, next?: () => unknown) => unknown>()
  const session = { id: 'session-1', requestHeader: () => ({ config: { provider: 'apigoto', model: 'gpt-6.1-sol' } }) }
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
  return { ctx, runtime, handlers, session }
}

describe('desiredSelection', () => {
  it('asks for nothing when the session has no state or runs an ordinary provider', () => {
    const h = host()
    expect(desiredSelection(h.ctx, settings(), h.runtime, 'session-1', 'apigoto')).toEqual({ kind: 'none' })
    expect(desiredSelection(h.ctx, settings({ groupId: 'deep' }), h.runtime, 'session-1', 'apigoto')).toEqual({ kind: 'none' })
    expect(desiredSelection(h.ctx, settings({ groupId: 'deleted' }), h.runtime, 'session-1', 'apigoto')).toEqual({ kind: 'none' })
  })

  it('migrates a legacy ms- alias session to a recoverable ordinary main model', () => {
    const h = host()
    expect(desiredSelection(h.ctx, settings({ groupId: 'deep' }), h.runtime, 'session-1', 'ms-deep'))
      .toEqual({ kind: 'target', selection: { provider: 'apigoto', model: 'gpt-6.1-sol', reasoningEffort: 'high' } })
  })

  it('asks for a manual model re-selection when a legacy alias has no recoverable ordinary pair', () => {
    const h = host()
    const noMain = { configGroups: [{ ...ROUTES_ONLY, routes: {} }], sessionGroupState: { 'session-1': { groupId: 'routes' } } } as ModelSwitchSettings
    expect(desiredSelection(h.ctx, noMain, h.runtime, 'session-1', 'ms-routes'))
      .toEqual({ kind: 'unavailable', reason: 'needs-model-reselect' })
  })

  it('restores the recorded home model for a legacy alias leaving a group, and only on that alias', () => {
    const h = host()
    const leaving = settings({ groupId: '', home: { provider: 'apigoto', model: 'home-model', reasoningEffort: 'low' } })
    expect(desiredSelection(h.ctx, leaving, h.runtime, 'session-1', 'ms-deep'))
      .toEqual({ kind: 'target', selection: { provider: 'apigoto', model: 'home-model', reasoningEffort: 'low' } })
    expect(desiredSelection(h.ctx, leaving, h.runtime, 'session-1', 'ark')).toEqual({ kind: 'none' })
    expect(desiredSelection(h.ctx, leaving, h.runtime, 'session-1', 'apigoto')).toEqual({ kind: 'none' })
  })
})

describe('applyAgentGroup', () => {
  it('never changes the model of a live agent on an ordinary provider', () => {
    const h = host()
    const { agent, selections } = fakeAgent({ provider: 'apigoto', model: 'home-model' })
    expect(applyAgentGroup(h.ctx, settings({ groupId: 'deep' }), h.runtime, agent)).toEqual({ status: 'unchanged' })
    expect(selections).toEqual([])
  })

  it('migrates a live legacy alias agent back to an ordinary model once', () => {
    const h = host()
    const { agent, selections } = fakeAgent({ provider: 'ms-deep', model: 'gpt-6.1-sol' })
    const stored = settings({ groupId: 'deep' })
    expect(applyAgentGroup(h.ctx, stored, h.runtime, agent)).toEqual({ status: 'applied' })
    expect(selections).toEqual([{ provider: 'apigoto', model: 'gpt-6.1-sol', reasoningEffort: 'high' }])
    // Now on an ordinary provider: further reconciles are a no-op.
    expect(applyAgentGroup(h.ctx, stored, h.runtime, agent)).toEqual({ status: 'unchanged' })
    expect(selections).toHaveLength(1)
  })

  it('reports select failures, missing select seams and non-agents without throwing', () => {
    const h = host()
    const failing = fakeAgent({ provider: 'ms-deep', model: 'x' }, 'session-1', true)
    expect(applyAgentGroup(h.ctx, settings({ groupId: 'deep' }), h.runtime, failing.agent)).toEqual({ status: 'unavailable', reason: 'model locked' })
    const noSelect = { session: { id: 'session-1' }, model: { current: () => ({ provider: 'ms-deep', model: 'x' }) } }
    expect(applyAgentGroup(h.ctx, settings({ groupId: 'deep' }), h.runtime, noSelect)).toEqual({ status: 'unavailable', reason: 'select-unavailable' })
    expect(applyAgentGroup(h.ctx, settings({ groupId: 'deep' }), h.runtime, { model: {} })).toEqual({ status: 'unchanged' })
    expect(applyAgentGroup(h.ctx, settings({ groupId: 'deep' }), h.runtime, null)).toEqual({ status: 'unchanged' })
  })
})

describe('answerSwitchGroup', () => {
  it('leaves the live agent main model untouched and updates the memory target', async () => {
    resetMemoryRouteTarget()
    const { agent, selections } = fakeAgent({ provider: 'apigoto', model: 'home-model' })
    const h = host({ agents: { 'session-1': agent } })
    expect(await answerSwitchGroup(h.ctx, settings({ groupId: 'deep' }), h.runtime, { sessionId: 'session-1', groupId: 'deep' })).toEqual({ status: 'applied' })
    expect(selections).toEqual([])
    expect(memoryRouteTargetOf()).toMatchObject({ sessionId: 'session-1', groupId: 'deep' })
  })

  it('accepts a session that has no live agent yet without touching models', async () => {
    const h = host()
    expect(await answerSwitchGroup(h.ctx, settings({ groupId: 'deep' }), h.runtime, { sessionId: 'session-1', groupId: 'deep' })).toEqual({ status: 'applied' })
  })

  it('re-prices the over-threshold block against the session context before switching', async () => {
    const { agent, selections } = fakeAgent({ provider: 'apigoto', model: 'home-model' })
    const h = host({ agents: { 'session-1': agent }, used: 50_000 })
    expect(await answerSwitchGroup(h.ctx, settings(), h.runtime, { sessionId: 'session-1', groupId: 'deep' })).toEqual({ status: 'blocked', reason: 'over-threshold' })
    expect(selections).toEqual([])
  })

  it('refuses a group that is not configured and a request without a session', async () => {
    const h = host()
    expect(await answerSwitchGroup(h.ctx, settings(), h.runtime, { sessionId: 'session-1', groupId: 'deleted' })).toEqual({ status: 'unknown-group', reason: 'unknown-group' })
    expect(await answerSwitchGroup(h.ctx, settings(), h.runtime, { groupId: 'deep' })).toEqual({ status: 'unavailable', reason: 'no-session' })
    expect(await answerSwitchGroup(h.ctx, settings(), h.runtime, null)).toEqual({ status: 'unavailable', reason: 'no-session' })
  })

  it('lets a legacy alias session leave its group and recovers its home model', async () => {
    const { agent, selections } = fakeAgent({ provider: 'ms-deep', model: 'gpt-6.1-sol', reasoningEffort: 'high' })
    const h = host({ agents: { 'session-1': agent }, used: 900_000 })
    const leaving = settings({ groupId: '', home: { provider: 'apigoto', model: 'home-model' } })
    expect(await answerSwitchGroup(h.ctx, leaving, h.runtime, { sessionId: 'session-1', groupId: '' })).toEqual({ status: 'applied' })
    expect(selections).toEqual([{ provider: 'apigoto', model: 'home-model' }])
    expect(memoryRouteTargetOf()).toBeUndefined()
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

  it('keeps a manual group on a same-supplier pick and releases it on a cross-supplier pick, preserving others', async () => {
    const update = vi.fn(async () => undefined)
    const h = host({ settingsForm: { update } })
    const stored = {
      configGroups: [DEEP, ROUTES_ONLY],
      sessionGroupState: {
        'session-1': { groupId: 'deep', home: { provider: 'apigoto', model: 'home-model' } },
        'session-2': { groupId: 'routes' },
      },
    } as ModelSwitchSettings
    expect(await releaseStoredGroup(h.ctx, stored, { sessionId: 'session-1', provider: 'apigoto' })).toEqual({ status: 'kept' })
    expect(await releaseStoredGroup(h.ctx, stored, { sessionId: 'session-1', provider: 'ms-deep' })).toEqual({ status: 'kept' })
    expect(await releaseStoredGroup(h.ctx, stored, { sessionId: 'session-1' })).toEqual({ status: 'kept' })
    expect(update).not.toHaveBeenCalled()

    expect(await releaseStoredGroup(h.ctx, stored, { sessionId: 'session-1', provider: 'magpie' })).toEqual({ status: 'released' })
    expect(update).toHaveBeenCalledWith('model-switch', {
      sessionGroupState: [{ session: 'session-2', groupId: 'routes', homeProvider: '', homeModel: '', homeReasoningEffort: '' }],
    })
  })

  it('applies one uniform cross-supplier policy whether or not the group pins legacy main fields', async () => {
    const update = vi.fn(async () => undefined)
    const h = host({ settingsForm: { update } })
    const stored = {
      configGroups: [DEEP, ROUTES_ONLY],
      sessionGroupState: {
        'session-1': { groupId: 'deep' },
        'session-2': { groupId: 'routes' },
      },
    } as ModelSwitchSettings
    // Origin resolves from the session request header (apigoto) when home is absent.
    expect(await releaseStoredGroup(h.ctx, stored, { sessionId: 'session-1', provider: 'apigoto' })).toEqual({ status: 'kept' })
    expect(await releaseStoredGroup(h.ctx, stored, { sessionId: 'session-1', provider: 'ark' })).toEqual({ status: 'released' })
    expect(await releaseStoredGroup(h.ctx, stored, { sessionId: 'session-2', provider: 'ark' })).toEqual({ status: 'released' })
    expect(update).toHaveBeenCalledTimes(2)
  })

  it('reports what it could not do on a cross-supplier release', async () => {
    const h = host()
    expect(await releaseStoredGroup(h.ctx, settings({ groupId: 'deep' }), {})).toEqual({ status: 'unavailable', reason: 'no-session' })
    expect(await releaseStoredGroup(h.ctx, settings({ groupId: 'deep' }), { sessionId: 'session-1', provider: 'ark' })).toEqual({ status: 'unavailable', reason: 'settings-seam-missing' })
    const failing = host({ settingsForm: { update: async () => { throw new Error('write refused') } } })
    expect(await releaseStoredGroup(failing.ctx, settings({ groupId: 'deep' }), { sessionId: 'session-1', provider: 'ark' })).toEqual({ status: 'unavailable', reason: 'write refused' })
  })
})

describe('installSessionGroupApply', () => {
  it('never switches ordinary models on agent status or pre-step and still passes steps through', () => {
    const { agent, selections } = fakeAgent({ provider: 'apigoto', model: 'home-model' })
    const h = host()
    installSessionGroupApply(h.ctx, () => settings({ groupId: 'deep' }), h.runtime)
    h.handlers.get('agent/status')?.({ agent })
    expect(selections).toEqual([])
    let nextCalled = false
    const res = h.handlers.get('agent/pre-step')?.({ agent }, () => { nextCalled = true; return 'continued' })
    expect(nextCalled).toBe(true)
    expect(res).toBe('continued')
    expect(selections).toEqual([])
  })

  it('never lets a failing settings read break the listener', () => {
    const h = host()
    installSessionGroupApply(h.ctx, () => { throw new Error('settings unreadable') }, h.runtime)
    const result: unknown = h.handlers.get('agent/status')?.({ agent: fakeAgent({ provider: 'apigoto', model: 'x' }).agent })
    expect(result).toBeUndefined()
  })

  it('keeps a manual group on same-supplier model events and drops it durably on a cross-supplier pick', async () => {
    const updates: Array<Record<string, unknown>> = []
    const { agent } = fakeAgent({ provider: 'apigoto', model: 'home-model' })
    const h = host({ settingsForm: { update: async (_n: string, patch: unknown) => { updates.push(patch as Record<string, unknown>) } } })
    const stored = settings({ groupId: 'routes', home: { provider: 'apigoto', model: 'home-model' } })
    installSessionGroupApply(h.ctx, () => stored, h.runtime)
    const emit = (event: unknown) => (h.handlers.get('session/event') as unknown as (s: unknown, e: unknown) => void)(h.session, event)
    emit({ type: 'model/selection', data: { provider: 'apigoto', model: 'another-on-apigoto' } })
    emit({ type: 'model/selection', data: { provider: 'ms-deep', model: 'gpt-6.1-sol' } })
    emit({ type: 'model/selection', data: { provider: 'ark' } })
    emit({ type: 'turn/start', data: {} })
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(updates).toEqual([])

    emit({ type: 'model/selection', data: { provider: 'ark', model: 'ark-code-latest' } })
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(updates).toEqual([{ sessionGroupState: [] }])
  })

  it('resolves the origin supplier from lastUsed projection when home is absent', async () => {
    const updates: Array<Record<string, unknown>> = []
    const h = host({
      projections: { lastUsed: { provider: 'open-design', model: 'eco' }, pending: null },
      settingsForm: { update: async (_n: string, patch: unknown) => { updates.push(patch as Record<string, unknown>) } },
    })
    installSessionGroupApply(h.ctx, () => settings({ groupId: 'deep' }), h.runtime)
    await prepareModelSelectionProjection(h.ctx)
    const emit = (provider: string) => (h.handlers.get('session/event') as unknown as (s: unknown, e: unknown) => void)(h.session, {
      type: 'model/selection', data: { provider, model: 'm' },
    })
    emit('open-design')
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(updates).toEqual([])
    emit('magpie')
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(updates).toEqual([{ sessionGroupState: [] }])
  })

  it('reads the consumed route through the awaited projection handle without touching main models', async () => {
    const updates: Array<Record<string, unknown>> = []
    const registry = {
      register: () => Promise.resolve({ stateOf: () => ({ lastUsed: { provider: 'open-design' }, pending: null }) }),
      stateOf: () => { throw new Error('deprecated registry read') },
    }
    const h = host({
      projectionRegistry: registry,
      settingsForm: { update: async (_n: string, patch: unknown) => { updates.push(patch as Record<string, unknown>) } },
    })
    installSessionGroupApply(h.ctx, () => settings({ groupId: 'routes' }), h.runtime)
    await prepareModelSelectionProjection(h.ctx)
    ;(h.handlers.get('session/event') as unknown as (s: unknown, e: unknown) => void)(h.session, {
      type: 'model/selection', data: { provider: 'magpie', model: 'mix' },
    })
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(updates).toEqual([{ sessionGroupState: [] }])
  })

  it('updates the memory target on a successful switch and emits once without touching models', async () => {
    resetMemoryRouteTarget()
    const emitted: string[] = []
    const { agent, selections } = fakeAgent({ provider: 'open-design', model: 'eco' })
    const h = host({ agents: { 'session-1': agent } })
    ;(h.ctx as unknown as { emit?: (name: string) => void }).emit = (name: string) => { emitted.push(name) }
    installSessionGroupApply(h.ctx, () => settings({ groupId: 'routes' }), h.runtime)
    expect(await answerSwitchGroup(h.ctx, settings({ groupId: 'routes' }), h.runtime, { sessionId: 'session-1', groupId: 'routes' }))
      .toEqual({ status: 'applied' })
    expect(memoryRouteTargetOf()).toEqual({ sessionId: 'session-1', provider: 'open-design', groupId: 'routes' })
    expect(emitted).toEqual(['model-switch/memory-route-target'])
    expect(selections).toEqual([])
  })

  it('does not change the memory target when a switch is blocked or unknown', async () => {
    resetMemoryRouteTarget()
    const { agent } = fakeAgent({ provider: 'apigoto', model: 'eco' })
    const h = host({ agents: { 'session-1': agent }, used: 50_000 })
    const first = await answerSwitchGroup(h.ctx, settings(), h.runtime, { sessionId: 'session-1', groupId: 'routes' })
    expect(first).toEqual({ status: 'applied' })
    expect(memoryRouteTargetOf()?.groupId).toBe('routes')
    const before = memoryRouteTargetOf()
    expect(await answerSwitchGroup(h.ctx, settings(), h.runtime, { sessionId: 'session-1', groupId: 'deep' }))
      .toEqual({ status: 'blocked', reason: 'over-threshold' })
    expect(await answerSwitchGroup(h.ctx, settings(), h.runtime, { sessionId: 'session-1', groupId: 'missing' })).toEqual({ status: 'unknown-group', reason: 'unknown-group' })
    expect(memoryRouteTargetOf()).toEqual(before)
  })

  it('records a cold session with an empty provider so its stored group still resolves', async () => {
    resetMemoryRouteTarget()
    const h = host()
    installSessionGroupApply(h.ctx, () => settings({ groupId: 'routes' }), h.runtime)
    expect(await answerSwitchGroup(h.ctx, settings({ groupId: 'routes' }), h.runtime, { sessionId: 'session-1', groupId: 'routes' }))
      .toEqual({ status: 'applied' })
    expect(memoryRouteTargetOf()).toEqual({ sessionId: 'session-1', provider: '', groupId: 'routes' })
  })

  it('drops a manual group when the main supplier changed without a recorded home', async () => {
    const updates: Array<Record<string, unknown>> = []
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

  it('entering a group after leaving updates the memory target without a second model write', async () => {
    resetMemoryRouteTarget()
    const { agent, selections } = fakeAgent({ provider: 'apigoto', model: 'home-model' })
    const h = host({ agents: { 'session-1': agent }, settingsForm: { update: async () => undefined } })
    installSessionGroupApply(h.ctx, () => settings({ groupId: 'deep' }), h.runtime)
    h.handlers.get('agent/status')?.({ agent })
    expect(selections).toEqual([])
    expect(await answerSwitchGroup(h.ctx, settings({ groupId: 'deep' }), h.runtime, { sessionId: 'session-1', groupId: 'deep' })).toEqual({ status: 'applied' })
    expect(memoryRouteTargetOf()?.groupId).toBe('deep')
    expect(await answerSwitchGroup(h.ctx, settings(), h.runtime, { sessionId: 'session-1', groupId: '' })).toEqual({ status: 'applied' })
    expect(memoryRouteTargetOf()).toBeUndefined()
    expect(selections).toEqual([])
  })
})
