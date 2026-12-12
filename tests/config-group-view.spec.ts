import { describe, expect, it } from 'vitest'
import type { Context } from '@deepseek-ai/cordis'
import type { ConfigGroup } from '../src/config-group.js'
import type { ModelSwitchSettings } from '../src/host-settings.js'
import { activeGroupId, answerConfigGroupView, configGroupSwitchView } from '../src/config-group-view.js'
import type { GroupProviderRuntime } from '../src/twin-adapter.js'

const DEEP: ConfigGroup = {
  groupId: 'deep',
  label: 'Deep',
  main: { provider: 'apigoto', model: 'gpt-6.1-sol' },
  routes: { compactProvider: 'apigoto', compactModel: 'probe-memory' },
}
const WIDE: ConfigGroup = { groupId: 'wide', label: '', main: { provider: 'apigoto', model: 'gpt-6.1-sol' }, routes: {} }
const ROUTES_ONLY: ConfigGroup = { groupId: 'routes', label: 'Routes', main: undefined, routes: { compactModel: 'probe-memory' } }
const SETTINGS = { configGroups: [DEEP, WIDE, ROUTES_ONLY] } as ModelSwitchSettings

describe('activeGroupId', () => {
  it('names the group of a group route', () => {
    expect(activeGroupId(SETTINGS, 'ms-deep')).toBe('deep')
    expect(activeGroupId(SETTINGS, 'ms-deep-vision', 's1')).toBe('deep')
    expect(activeGroupId(SETTINGS, 'ms-deleted')).toBe('')
  })

  it('names a routes-only group from the stored state', () => {
    const settings = { ...SETTINGS, sessionGroupState: { s1: { groupId: 'routes' } } } as ModelSwitchSettings
    expect(activeGroupId(settings, 'apigoto', 's1')).toBe('routes')
    // A stale state for a main-model group does not make the session "in" it.
    expect(activeGroupId({ ...SETTINGS, sessionGroupState: { s1: { groupId: 'deep' } } } as ModelSwitchSettings, 'apigoto', 's1')).toBe('')
    expect(activeGroupId(SETTINGS, 'apigoto', 's1')).toBe('')
  })
})

describe('configGroupSwitchView', () => {
  it('lists the default first and every group after it', () => {
    const view = configGroupSwitchView(SETTINGS, { provider: 'apigoto', sessionId: 's1' })
    expect(view.activeId).toBe('')
    expect(view.groups.map(row => row.id)).toEqual(['', 'deep', 'wide', 'routes'])
    expect(view.groups[0]).toEqual({ id: '', label: '', active: true })
    expect(view.groups[2]?.label).toBe('wide')
    expect(view.groups.every(row => row.blocked === undefined)).toBe(true)
  })

  it('names the source model each group runs', () => {
    const view = configGroupSwitchView(SETTINGS, { provider: 'ms-deep' })
    expect(view.groups[0]?.mainProvider).toBeUndefined()
    expect(view.groups[0]?.mainModel).toBeUndefined()
    expect(view.groups[1]).toMatchObject({ id: 'deep', mainProvider: 'apigoto', mainModel: 'gpt-6.1-sol' })
    expect(view.groups[2]).toMatchObject({ id: 'wide', mainProvider: 'apigoto', mainModel: 'gpt-6.1-sol' })
    // A group that pins no main model names no source model.
    expect(view.groups[3]?.mainProvider).toBeUndefined()
    expect(view.groups[3]?.mainModel).toBeUndefined()
  })

  it('marks the active group and shows its declared window', () => {
    const view = configGroupSwitchView(SETTINGS, {
      provider: 'ms-deep',
      windowOf: groupId => (groupId === 'deep' ? { contextWindow: 256_000, thresholdTokens: 124_928 } : undefined),
    })
    expect(view.activeId).toBe('deep')
    expect(view.groups[0]?.active).toBe(false)
    expect(view.groups[1]).toEqual({ id: 'deep', label: 'Deep', active: true, blocked: 'already-active', windowTokens: 256_000, mainProvider: 'apigoto', mainModel: 'gpt-6.1-sol' })
  })

  it('blocks a group whose window the session already exceeds', () => {
    const view = configGroupSwitchView(SETTINGS, {
      provider: 'apigoto',
      usedTokens: 124_928,
      windowOf: groupId => (groupId === 'deep' ? { contextWindow: 256_000, thresholdTokens: 124_928 } : undefined),
    })
    expect(view.groups[1]).toMatchObject({ blocked: 'over-threshold', windowTokens: 256_000 })
    const below = configGroupSwitchView(SETTINGS, {
      provider: 'apigoto',
      usedTokens: 124_927,
      windowOf: groupId => (groupId === 'deep' ? { contextWindow: 256_000, thresholdTokens: 124_928 } : undefined),
    })
    expect(below.groups[1]?.blocked).toBeUndefined()
  })

  it('shows an unavailable route with its reason', () => {
    const view = configGroupSwitchView(SETTINGS, {
      provider: 'apigoto',
      unavailableOf: groupId => (groupId === 'deep' ? '主模型所属供应商未注册' : undefined),
    })
    expect(view.groups[1]).toEqual({ id: 'deep', label: 'Deep', active: false, blocked: 'unavailable', detail: '主模型所属供应商未注册', mainProvider: 'apigoto', mainModel: 'gpt-6.1-sol' })
  })

  it('offers the default alone when no group is configured', () => {
    expect(configGroupSwitchView(undefined, { provider: 'apigoto' }).groups).toEqual([{ id: '', label: '', active: true }])
  })
})

/** A Host with one session, a meter and a route registry. */
function host(options: { headerProvider?: string; used?: number; registered?: boolean } = {}) {
  const session = { requestHeader: () => ({ config: { provider: options.headerProvider ?? 'apigoto', model: 'gpt-6.1-sol' } }) }
  const services: Record<string, unknown> = {
    sessions: { get: (id: string) => (id === 'session-1' ? session : undefined) },
    tokenMeter: { measure: () => ({ totalTokens: options.used ?? 1_000 }) },
  }
  const ctx = { get: (name: string) => services[name] } as unknown as Context
  const runtime = {
    statusOf: (groupId: string) => (groupId === 'deep'
      ? { groupId, route: 'ms-deep', registered: options.registered !== false, ...(options.registered === false ? { reason: 'source-provider-missing' } : {}) }
      : { groupId, route: 'ms-' + groupId, registered: true }),
    capacityOf: async (groupId: string) => (groupId === 'deep'
      ? { kind: 'narrowed', capacity: { contextWindow: 128_000, maxOutput: 32_768, thresholdTokens: 29_696 } } as const
      : { kind: 'kept', reason: 'not-smaller' } as const),
  } as unknown as GroupProviderRuntime
  return { ctx, runtime }
}

describe('answerConfigGroupView', () => {
  it('prices the session it is asked about', async () => {
    const h = host({ headerProvider: 'ms-deep', used: 1_000 })
    const view = await answerConfigGroupView(h.ctx, SETTINGS, h.runtime, { sessionId: 'session-1' })
    expect(view.provider).toBe('ms-deep')
    expect(view.activeId).toBe('deep')
    expect(view.groups[1]).toMatchObject({ active: true, blocked: 'already-active', windowTokens: 128_000 })
  })

  it('blocks a group the measured context no longer fits', async () => {
    const h = host({ used: 30_000 })
    const view = await answerConfigGroupView(h.ctx, SETTINGS, h.runtime, { sessionId: 'session-1' })
    expect(view.groups[1]).toMatchObject({ blocked: 'over-threshold', windowTokens: 128_000 })
  })

  it('explains a route that is not registered', async () => {
    const h = host({ registered: false })
    const view = await answerConfigGroupView(h.ctx, SETTINGS, h.runtime, { sessionId: 'session-1' })
    expect(view.groups[1]).toMatchObject({ blocked: 'unavailable', detail: '主模型所属供应商未注册' })
  })

  it('falls back to the provider the client names for an unknown session', async () => {
    const h = host()
    const view = await answerConfigGroupView(h.ctx, SETTINGS, h.runtime, { sessionId: 'missing', provider: 'ms-wide' })
    expect(view.provider).toBe('ms-wide')
    expect(view.activeId).toBe('wide')
    expect(view.groups[2]).toMatchObject({ id: 'wide', active: true, blocked: 'already-active' })
    // A group that narrows nothing declares no window at all.
    expect(view.groups[2]?.windowTokens).toBeUndefined()
    expect(view.groups[1]?.windowTokens).toBe(128_000)
  })
})
