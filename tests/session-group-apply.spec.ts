import { describe, expect, it } from 'vitest'
import type { Context } from '@deepseek-ai/cordis'
import type { ConfigGroup } from '../src/config-group.js'
import type { ModelSwitchSettings } from '../src/host-settings.js'
import {
  answerSwitchGroup,
  applyAgentGroup,
  desiredSelection,
  installSessionGroupApply,
  type GroupApplyResult,
  type GroupSelection,
} from '../src/session-group-apply.js'
import type { GroupProviderRuntime } from '../src/twin-adapter.js'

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
function host(options: { agents?: Record<string, unknown>; defaultSelection?: GroupSelection; used?: number; registered?: boolean } = {}) {
  const handlers = new Map<string, (payload: { agent?: unknown }, next?: () => unknown) => unknown>()
  const session = { requestHeader: () => ({ config: { provider: 'apigoto', model: 'gpt-6.1-sol' } }) }
  const services: Record<string, unknown> = {
    sessions: { get: (id: string) => (id === 'session-1' ? session : undefined) },
    tokenMeter: { measure: () => ({ totalTokens: options.used ?? 1_000 }) },
    agents: { get: (id: string) => options.agents?.[id] },
    ...(options.defaultSelection === undefined ? {} : { agentDefaultModel: { currentSelection: () => options.defaultSelection } }),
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
      ? { kind: 'narrowed', capacity: { contextWindow: 128_000, maxOutput: 32_768, thresholdTokens: 29_696 } } as const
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
    const h = host({ agents: { 'session-1': agent }, used: 30_000 })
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
})
