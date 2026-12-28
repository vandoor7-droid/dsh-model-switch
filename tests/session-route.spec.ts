import { describe, expect, it, vi } from 'vitest'
import type { Context } from '@deepseek-ai/cordis'
import type { Session } from '@deepseek-ai/dsh-session'
import {
  deploymentRoute,
  groupRoute,
  memoryRouteForGroup,
  memoryRouteOf,
  modelSelectionStateOf,
  prepareModelSelectionProjection,
  sessionGroupOf,
  resolveCapabilityRoute,
  sessionProviderOf,
  sessionSubagentRouteOf,
  subagentRouteOf,
  timelineReportRouteOf,
  type RouteBearingSettings,
} from '../src/session-route.js'

/** One provider's saved group: compaction, auto-review, naming, and subagent pins. */
const codexGroup = {
  compactProvider: 'grok',
  compactModel: 'grok-compact',
  autoReviewProvider: 'grok',
  autoReviewModel: 'grok-review',
  titleProvider: 'grok',
  titleModel: 'grok-title',
  subagentProvider: 'grok',
  subagentModel: 'grok-fast',
  subagentReasoningEffort: 'low',
}

/**
 * A global configuration group whose report pin must outrank its main model.
 *
 * Regression for the rc.2 wire run: the twin adapter handed the group's SOURCE
 * provider to the resolver, the stored-state layer read that as a stale state
 * (a group that pins a main model owns its sessions), and the report pin was
 * dropped — reports silently stayed on the group's main model.
 */
const reportGroup = {
  groupId: 'wire-a',
  label: 'wire-a',
  main: { provider: 'apigoto', model: 'mimo-v2.6-pro' },
  routes: { timelineReportProvider: 'apigoto', timelineReportModel: 'gemini-4-argon' },
}

/** Deployment-wide flat routes plus the saved group table. */
function settings(extra: Partial<RouteBearingSettings> = {}): RouteBearingSettings {
  return {
    subagentMode: 'follow-main',
    titleProvider: 'deepseek',
    titleModel: 'deep-title',
    providerGroups: { codex: codexGroup },
    ...extra,
  }
}

/** What one fake session reports through the public read faces. */
interface SessionProbe {
  /** `modelSelection` projection state; undefined means the key is unregistered. */
  projection?: { lastUsed?: { provider: string } | null; pending?: { provider: string } | null } | undefined
  /** Make the projection read throw, as a disposed registry would. */
  failingRegistry?: boolean
  /** Provider of the latest logged request-context route. */
  context?: string
  /** Provider of the latest logged request-header route. */
  header?: string
}

function fakeContext(probe: SessionProbe = {}): Context {
  const registry = probe.failingRegistry === true
    ? { stateOf: () => { throw new Error('registry disposed') } }
    : { stateOf: () => probe.projection }
  return {
    get: (name: string) => name === 'sessionProjections' ? registry : undefined,
  } as unknown as Context
}

function fakeSession(probe: SessionProbe = {}): Session {
  return {
    requestContext: () => probe.context === undefined ? undefined : { provider: probe.context, model: 'a-model' },
    requestHeader: () => probe.header === undefined ? undefined : { config: { provider: probe.header, model: 'a-model' } },
  } as unknown as Session
}

describe('deploymentRoute', () => {
  it('reads the flat pair a capability falls back to when no group applies', () => {
    expect(deploymentRoute(settings(), 'title')).toEqual({ provider: 'deepseek', model: 'deep-title' })
  })

  it('requires both halves, so a half-written pair resolves to the official default', () => {
    expect(deploymentRoute(settings({ titleModel: '   ' }), 'title')).toBeUndefined()
    expect(deploymentRoute(settings({ titleProvider: '' }), 'title')).toBeUndefined()
    expect(deploymentRoute(undefined, 'title')).toBeUndefined()
  })

  it('reports no route for a capability that pins nothing', () => {
    expect(deploymentRoute(settings(), 'autoReview')).toBeUndefined()
    expect(deploymentRoute(settings(), 'compaction')).toBeUndefined()
  })
})

describe('groupRoute', () => {
  it('returns the saved pair for the provider the session reports across all four capabilities', () => {
    expect(groupRoute(settings(), 'codex', 'compaction')).toEqual({ provider: 'grok', model: 'grok-compact' })
    expect(groupRoute(settings(), 'codex', 'autoReview')).toEqual({ provider: 'grok', model: 'grok-review' })
    expect(groupRoute(settings(), 'codex', 'title')).toEqual({ provider: 'grok', model: 'grok-title' })
    expect(groupRoute(settings(), 'codex', 'subagent')).toEqual({ provider: 'grok', model: 'grok-fast' })
  })

  it('keeps the capability at its default for a provider without a group', () => {
    expect(groupRoute(settings(), 'deepseek', 'title')).toBeUndefined()
    expect(groupRoute(settings(), undefined, 'title')).toBeUndefined()
    expect(groupRoute(settings(), '  ', 'title')).toBeUndefined()
  })

  it('ignores a blank or half-written group field instead of pinning an empty route', () => {
    expect(groupRoute(settings({ providerGroups: { codex: { autoReviewModel: '  ' } } }), 'codex', 'autoReview')).toBeUndefined()
    expect(groupRoute(settings({ providerGroups: { codex: { compactProvider: 'grok' } } }), 'codex', 'compaction')).toBeUndefined()
    expect(groupRoute(settings({ providerGroups: { codex: { titleProvider: 'grok' } } }), 'codex', 'title')).toBeUndefined()
  })

  it('never lets a stored provider name reach the prototype chain', () => {
    expect(groupRoute(settings(), '__proto__', 'title')).toBeUndefined()
    expect(groupRoute(settings(), 'constructor', 'title')).toBeUndefined()
  })
})

describe('resolveCapabilityRoute', () => {
  it('prefers the session provider group over the deployment-wide pair for every capability', () => {
    const live = settings({
      compactProvider: 'deepseek',
      compactModel: 'deep-compact',
      autoReviewProvider: 'deepseek',
      autoReviewModel: 'deep-review',
    })
    expect(resolveCapabilityRoute(live, 'codex', 'compaction')).toEqual({ provider: 'grok', model: 'grok-compact' })
    expect(resolveCapabilityRoute(live, 'codex', 'autoReview')).toEqual({ provider: 'grok', model: 'grok-review' })
    expect(resolveCapabilityRoute(live, 'codex', 'title')).toEqual({ provider: 'grok', model: 'grok-title' })
  })

  it('falls back to the deployment-wide pair for a provider without a group', () => {
    const live = settings({
      compactProvider: 'deepseek',
      compactModel: 'deep-compact',
      autoReviewProvider: 'deepseek',
      autoReviewModel: 'deep-review',
    })
    expect(resolveCapabilityRoute(live, 'deepseek', 'compaction')).toEqual({ provider: 'deepseek', model: 'deep-compact' })
    expect(resolveCapabilityRoute(live, 'deepseek', 'autoReview')).toEqual({ provider: 'deepseek', model: 'deep-review' })
    expect(resolveCapabilityRoute(live, 'deepseek', 'title')).toEqual({ provider: 'deepseek', model: 'deep-title' })
  })

  it('falls back to the deployment-wide pair when no session provider is observable', () => {
    expect(resolveCapabilityRoute(settings(), undefined, 'title')).toEqual({ provider: 'deepseek', model: 'deep-title' })
  })

  it('keys on the provider alone, so a model change inside one provider never re-pins', () => {
    // The resolver has no model input by construction: the same provider always
    // resolves the same saved group, whatever model that session runs.
    const pinned = resolveCapabilityRoute(settings(), 'codex', 'title')
    expect(resolveCapabilityRoute(settings({ titleModel: 'another-deep-model' }), 'codex', 'title')).toEqual(pinned)
    expect(resolveCapabilityRoute(settings(), 'codex', 'title')).toEqual(pinned)
  })

  it('resolves one capability per call, so a group pin on naming leaves an unpinned capability alone', () => {
    const partial = settings({ providerGroups: { codex: { titleProvider: 'grok', titleModel: 'grok-title' } } })
    expect(resolveCapabilityRoute(partial, 'codex', 'autoReview')).toBeUndefined()
    expect(resolveCapabilityRoute(partial, 'codex', 'compaction')).toBeUndefined()
  })
})

describe('subagentRouteOf', () => {
  it('applies a provider group pin even while the deployment default follows the main route', () => {
    expect(subagentRouteOf(settings(), 'codex')).toEqual({ provider: 'grok', model: 'grok-fast', reasoningEffort: 'low' })
  })

  it('omits the effort when the group pins none', () => {
    const flat = settings({ providerGroups: { codex: { subagentProvider: 'grok', subagentModel: 'grok-fast' } } })
    expect(subagentRouteOf(flat, 'codex')).toEqual({ provider: 'grok', model: 'grok-fast' })
  })

  it('uses the flat pair with its effort only in fixed mode', () => {
    const fixed = settings({ subagentMode: 'fixed', subagentProvider: 'deepseek', subagentModel: 'deep-chat', subagentReasoningEffort: 'max' })
    expect(subagentRouteOf(fixed, 'deepseek')).toEqual({ provider: 'deepseek', model: 'deep-chat', reasoningEffort: 'max' })
  })

  it('keeps official inherit in follow-main mode, and when the fixed pair is incomplete', () => {
    expect(subagentRouteOf(settings(), 'deepseek')).toBeUndefined()
    expect(subagentRouteOf(settings({ subagentMode: 'fixed' }), 'deepseek')).toBeUndefined()
    expect(subagentRouteOf(undefined, 'codex')).toBeUndefined()
  })

  it('treats a blank group effort as absent rather than pinning an empty one', () => {
    const blank = settings({ providerGroups: { codex: { ...codexGroup, subagentReasoningEffort: ' ' } } })
    const route = subagentRouteOf(blank, 'codex')
    expect(route).toEqual({ provider: 'grok', model: 'grok-fast' })
    expect(Object.prototype.hasOwnProperty.call(route, 'reasoningEffort')).toBe(false)
  })
})

describe('sessionProviderOf', () => {
  it('prefers a selection the user just made over the last one a request consumed', () => {
    const probe: SessionProbe = { projection: { lastUsed: { provider: 'deepseek' }, pending: { provider: 'codex' } } }
    expect(sessionProviderOf(fakeContext(probe), fakeSession(probe))).toBe('codex')
  })

  it('falls back to the last used provider, then to the logged request routes', () => {
    expect(sessionProviderOf(fakeContext({ projection: { lastUsed: { provider: 'deepseek' }, pending: null } }), fakeSession({ context: 'grok' }))).toBe('deepseek')
    expect(sessionProviderOf(fakeContext({ projection: undefined }), fakeSession({ context: 'grok' }))).toBe('grok')
    expect(sessionProviderOf(fakeContext({ projection: undefined }), fakeSession({ header: 'codex' }))).toBe('codex')
  })

  it('resolves nothing for a profile without the projection package or a session that logged no route', () => {
    expect(sessionProviderOf(fakeContext({ projection: undefined }), fakeSession())).toBeUndefined()
    expect(sessionProviderOf(fakeContext(), undefined)).toBeUndefined()
  })

  it('survives a registry that throws instead of failing the request', () => {
    expect(sessionProviderOf(fakeContext({ failingRegistry: true }), fakeSession({ context: 'grok' }))).toBe('grok')
  })

  it('treats blank identifiers as absent', () => {
    expect(sessionProviderOf(fakeContext({ projection: { lastUsed: { provider: '  ' }, pending: null } }), fakeSession({ context: 'grok' }))).toBe('grok')
    expect(sessionProviderOf(fakeContext({ projection: undefined }), fakeSession({ context: ' ' }))).toBeUndefined()
  })
})

describe('sessionSubagentRouteOf', () => {
  it('routes a spawn by the delegating session provider, not by the profile', () => {
    const probe: SessionProbe = { projection: { lastUsed: { provider: 'codex' }, pending: null } }
    expect(sessionSubagentRouteOf(fakeContext(probe), fakeSession(probe), settings())).toEqual({ provider: 'grok', model: 'grok-fast', reasoningEffort: 'low' })
  })

  it('gives two delegating sessions on different providers their own routes', () => {
    const ctx = fakeContext({ projection: undefined })
    const codexParent = fakeSession({ context: 'codex' })
    const deepseekParent = fakeSession({ context: 'deepseek' })
    const live = settings({ subagentMode: 'fixed', subagentProvider: 'deepseek', subagentModel: 'deep-chat' })
    expect(sessionSubagentRouteOf(ctx, codexParent, live)).toEqual({ provider: 'grok', model: 'grok-fast', reasoningEffort: 'low' })
    expect(sessionSubagentRouteOf(ctx, deepseekParent, live)).toEqual({ provider: 'deepseek', model: 'deep-chat' })
  })

  it('keeps official inherit when the delegating session reports no provider and the default follows the main route', () => {
    expect(sessionSubagentRouteOf(fakeContext(), fakeSession(), settings())).toBeUndefined()
  })
})


/**
 * Session-level group switching (2026-12-12).
 *
 * The provider decides the group: a group route names its global group, and
 * any real provider names that provider's single default group. The stored
 * state only fills what the provider cannot answer.
 */
describe('timelineReportRouteOf', () => {
  it('resolves a group pin when the twin route names the group', () => {
    const live = settings({ configGroups: [reportGroup], providerGroups: {} })
    expect(timelineReportRouteOf(live, 'ms-wire-a', undefined)).toEqual({ provider: 'apigoto', model: 'gemini-4-argon' })
  })

  it('applies a stored manual group on a real provider for timeline reports', () => {
    // Manual groups no longer claim a main model, so a real provider is their
    // normal state rather than evidence of leaving the group.
    const live = settings({ configGroups: [reportGroup], providerGroups: {}, sessionGroupState: { s1: { groupId: 'wire-a', home: undefined } } })
    expect(timelineReportRouteOf(live, 'apigoto', 's1')).toEqual({ provider: 'apigoto', model: 'gemini-4-argon' })
  })
})

describe('sessionGroupOf', () => {
  const groups = { codex: { compactProvider: 'codex', compactModel: 'fast' } }
  const configGroups = [
    { groupId: 'deep', label: 'Deep', main: { provider: 'codex', model: 'gpt' }, routes: { compactProvider: 'codex', compactModel: 'slow' } },
    { groupId: 'routes-only', label: 'Routes only', main: undefined, routes: { compactProvider: 'codex', compactModel: 'sideways' } },
  ]

  it('resolves the provider default for a session on a real provider', () => {
    expect(sessionGroupOf({ providerGroups: groups, configGroups }, 'codex')?.compactModel).toBe('fast')
    expect(sessionGroupOf({ providerGroups: groups, configGroups }, 'codex', 'other-session')?.compactModel).toBe('fast')
  })

  it('resolves the global group of a group route, with or without a session id', () => {
    expect(sessionGroupOf({ providerGroups: groups, configGroups }, 'ms-deep', 'session-a')?.compactModel).toBe('slow')
    expect(sessionGroupOf({ providerGroups: groups, configGroups }, 'ms-deep')?.compactModel).toBe('slow')
    expect(sessionGroupOf({ providerGroups: groups, configGroups }, 'ms-deep-vision')?.compactModel).toBe('slow')
  })

  it('lets a stored manual group outrank the provider default group on a real provider', () => {
    const settings = { providerGroups: groups, configGroups, sessionGroupState: { 'session-a': { groupId: 'deep' } } }
    expect(sessionGroupOf(settings, 'codex', 'session-a')?.compactModel).toBe('slow')
  })

  it('applies a group that pins no main model from the stored state', () => {
    const settings = { providerGroups: groups, configGroups, sessionGroupState: { 'session-a': { groupId: 'routes-only' } } }
    expect(sessionGroupOf(settings, 'codex', 'session-a')?.compactModel).toBe('sideways')
    expect(sessionGroupOf(settings, 'codex', 'session-b')?.compactModel).toBe('fast')
  })

  it('keeps a routes-only group on its home supplier and leaves it when the supplier changes', () => {
    const providerGroups = { ...groups, grok: { compactProvider: 'grok', compactModel: 'grok-fast' } }
    const settings = { providerGroups, configGroups, sessionGroupState: { 'session-a': { groupId: 'routes-only', home: { provider: 'codex', model: 'home-model' } } } }
    expect(sessionGroupOf(settings, 'codex', 'session-a')?.compactModel).toBe('sideways')
    expect(sessionGroupOf(settings, 'grok', 'session-a')?.compactModel).toBe('grok-fast')
    // An unknown provider still answers from the stored state; that is the caller
    // that has only a session id (reviewer/report), not a supplier switch.
    expect(sessionGroupOf(settings, undefined, 'session-a')?.compactModel).toBe('sideways')
  })

  it('answers from the stored state when the provider is unknown', () => {
    const settings = { providerGroups: groups, configGroups, sessionGroupState: { 'session-a': { groupId: 'deep' } } }
    expect(sessionGroupOf(settings, undefined, 'session-a')?.compactModel).toBe('slow')
    expect(sessionGroupOf(settings, '', 'session-b')).toBeUndefined()
  })

  it('falls back to the default when the state names a group that no longer exists', () => {
    const settings = { providerGroups: groups, sessionGroupState: { 'session-a': { groupId: 'deleted' } } }
    expect(sessionGroupOf(settings, 'codex', 'session-a')?.compactModel).toBe('fast')
    expect(sessionGroupOf(settings, 'ms-deleted', 'session-a')).toBeUndefined()
  })
})

describe('memory distillation route', () => {
  const providerGroups = { 'open-design': { memoryProvider: 'open-design', memoryModel: 'eco', memoryReasoningEffort: 'max' } }
  const configGroups = [
    { groupId: 'free-01', label: 'Free', main: undefined, routes: { memoryProvider: 'magpie', memoryModel: 'free-1m', memoryReasoningEffort: 'max' } },
  ]

  it('keys the route on the deployment default provider without a session', () => {
    expect(memoryRouteOf({ providerGroups }, 'open-design')).toEqual({ provider: 'open-design', model: 'eco', reasoningEffort: 'max' })
    expect(memoryRouteOf({ providerGroups }, '')).toBeUndefined()
  })

  it('lets a session group outrank the provider default', () => {
    // The reported bug: the dialog group switch never reached distillation, so
    // the route stayed on the deployment default for every session.
    const settings = { providerGroups, configGroups, sessionGroupState: { s1: { groupId: 'free-01' } } }
    expect(memoryRouteOf(settings, 'open-design', 's1')).toEqual({ provider: 'magpie', model: 'free-1m', reasoningEffort: 'max' })
    // Another session, and this session after it left the group, stay on the
    // provider's own default group.
    expect(memoryRouteOf(settings, 'open-design', 's2')).toEqual({ provider: 'open-design', model: 'eco', reasoningEffort: 'max' })
    expect(memoryRouteOf({ providerGroups, configGroups, sessionGroupState: { s1: { groupId: '' } } }, 'open-design', 's1'))
      .toEqual({ provider: 'open-design', model: 'eco', reasoningEffort: 'max' })
  })

  it('resolves the group an explicit dialog switch names, before any state write', () => {
    // The client writes the session state separately; the switch request itself
    // must already move the route or the two seats disagree until it lands.
    expect(memoryRouteForGroup({ providerGroups, configGroups }, 'free-01', 'open-design'))
      .toEqual({ provider: 'magpie', model: 'free-1m', reasoningEffort: 'max' })
    // An unnamed (default) group and a group without a memory pin both fall back
    // to the provider's default group.
    expect(memoryRouteForGroup({ providerGroups, configGroups }, '', 'open-design'))
      .toEqual({ provider: 'open-design', model: 'eco', reasoningEffort: 'max' })
    expect(memoryRouteForGroup({ providerGroups, configGroups: [{ groupId: 'plain', label: 'Plain', main: undefined, routes: {} }] }, 'plain', 'open-design'))
      .toEqual({ provider: 'open-design', model: 'eco', reasoningEffort: 'max' })
  })

  it('falls back to the flat memory pair when the group pins no memory route', () => {
    const settings = {
      providerGroups: {},
      configGroups: [{ groupId: 'plain', label: 'Plain', main: undefined, routes: {} }],
      sessionGroupState: { s1: { groupId: 'plain' } },
      memoryProvider: 'apigoto',
      memoryModel: 'mimo-v2.6-flash',
      memoryReasoningEffort: 'low',
    }
    expect(memoryRouteOf(settings, 'open-design', 's1')).toEqual({ provider: 'apigoto', model: 'mimo-v2.6-flash', reasoningEffort: 'low' })
  })
})

/**
 * Durable model-selection reads since DSH 0.2.1-rc.2 / 0.3.0.
 *
 * The registry-level stateOf(session, key) is deprecated (it warns and returns
 * nothing once no plugin holds the key); an awaited registration yields a handle
 * that keeps reading the same fold. Every read here is synchronous, so the
 * handle is retained in the background and the deprecated face covers the gap.
 */
describe('modelSelection projection handle', () => {
  const session = {} as Session

  function ctxWith(registry: unknown): Context {
    return { get: (name: string) => name === 'sessionProjections' ? registry : undefined } as unknown as Context
  }

  it('registers the owner definition once and reads through the retained handle', async () => {
    const state = { lastUsed: { provider: 'codex' }, pending: { provider: 'grok' } }
    const definitions: unknown[] = []
    let legacy = 0
    const registry = {
      register: (definition: unknown) => {
        definitions.push(definition)
        return Promise.resolve({ stateOf: () => state })
      },
      stateOf: () => { legacy += 1; return { lastUsed: { provider: 'legacy' }, pending: null } },
    }
    const ctx = ctxWith(registry)
    // Before the handle settles, the deprecated read answers.
    expect(modelSelectionStateOf(ctx, session)).toEqual({ lastUsed: { provider: 'legacy' }, pending: null })
    expect(await prepareModelSelectionProjection(ctx)).toBe(true)
    expect(modelSelectionStateOf(ctx, session)).toEqual(state)
    expect(sessionProviderOf(ctx, fakeSession({}))).toBe('grok')
    expect(sessionProviderOf(ctx, fakeSession({ header: 'old-header' }), 'caller-hint')).toBe('grok')
    expect(legacy).toBe(1)
    expect(definitions).toHaveLength(1)
    // The registered definition is the owner's own fold, not a local copy.
    expect((definitions[0] as { key: string }).key).toBe('modelSelection')
    expect((definitions[0] as { stateVersion: number }).stateVersion).toBe(3)
  })

  it('keeps the deprecated read on a registry without the handle API', async () => {
    let legacy = 0
    const registry = { stateOf: () => { legacy += 1; return { lastUsed: { provider: 'deepseek' }, pending: null } } }
    const ctx = ctxWith(registry)
    expect(await prepareModelSelectionProjection(ctx)).toBe(false)
    expect(modelSelectionStateOf(ctx, session)).toEqual({ lastUsed: { provider: 'deepseek' }, pending: null })
    expect(legacy).toBe(1)
  })

  it('leaves an old disposer-shaped registration alone', async () => {
    const disposer = vi.fn()
    const registry = {
      register: () => disposer,
      stateOf: () => ({ lastUsed: { provider: 'legacy' }, pending: null }),
    }
    const ctx = ctxWith(registry)
    expect(await prepareModelSelectionProjection(ctx)).toBe(false)
    expect(disposer).not.toHaveBeenCalled()
    expect(modelSelectionStateOf(ctx, session)).toEqual({ lastUsed: { provider: 'legacy' }, pending: null })
  })

  it('keeps the deprecated read when registration rejects', async () => {
    const registry = {
      register: () => Promise.reject(new Error('no state store')),
      stateOf: () => ({ lastUsed: { provider: 'legacy' }, pending: null }),
    }
    const ctx = ctxWith(registry)
    expect(await prepareModelSelectionProjection(ctx)).toBe(false)
    expect(modelSelectionStateOf(ctx, session)).toEqual({ lastUsed: { provider: 'legacy' }, pending: null })
  })

  it('reads a stopped unit as absent instead of failing the request', async () => {
    const registry = { register: () => Promise.resolve({ stateOf: () => { throw new Error('stopped at seq 4') } }) }
    const ctx = ctxWith(registry)
    expect(await prepareModelSelectionProjection(ctx)).toBe(true)
    expect(modelSelectionStateOf(ctx, session)).toBeUndefined()
    expect(sessionProviderOf(ctx, fakeSession({ context: 'grok' }))).toBe('grok')
  })
})

describe('timeline report route', () => {
  const group = {
    groupId: 'deep',
    label: 'Deep',
    main: { provider: 'apigoto', model: 'big-model' },
    routes: { timelineReportProvider: 'cheap', timelineReportModel: 'tiny' },
  }

  it('resolves the deployment-wide pair', () => {
    expect(resolveCapabilityRoute(settings({ timelineReportProvider: 'cheap', timelineReportModel: 'tiny' }), 'apigoto', 'timelineReport'))
      .toEqual({ provider: 'cheap', model: 'tiny' })
  })

  // The group's own route outranks a deployment-wide pair; a session whose stored
  // home supplier differs from its current provider has left the group.
  it('prefers the group pin over the deployment-wide pair', () => {
    const live = settings({
      timelineReportProvider: 'other',
      timelineReportModel: 'other-tiny',
      configGroups: [group as never],
    })
    expect(resolveCapabilityRoute(live, 'ms-deep', 'timelineReport')).toEqual({ provider: 'cheap', model: 'tiny' })
    const moved = settings({
      timelineReportProvider: 'other',
      timelineReportModel: 'other-tiny',
      configGroups: [group as never],
      sessionGroupState: { 'session-1': { groupId: 'deep', home: { provider: 'magpie', model: 'big-model' } } },
    })
    expect(resolveCapabilityRoute(moved, 'apigoto', 'timelineReport', 'session-1')).toEqual({ provider: 'other', model: 'other-tiny' })
    // Same supplier as the recorded home keeps the manual group on an ordinary provider.
    const same = settings({
      timelineReportProvider: 'other',
      timelineReportModel: 'other-tiny',
      configGroups: [group as never],
      sessionGroupState: { 'session-1': { groupId: 'deep', home: { provider: 'apigoto', model: 'big-model' } } },
    })
    expect(resolveCapabilityRoute(same, 'apigoto', 'timelineReport', 'session-1')).toEqual({ provider: 'cheap', model: 'tiny' })
  })

  it('resolves through the group route name alone, without a stored session state', () => {
    const live = settings({ configGroups: [group as never] })
    expect(resolveCapabilityRoute(live, 'ms-deep', 'timelineReport')).toEqual({ provider: 'cheap', model: 'tiny' })
  })

  it('stays unpinned when nothing names a report route, so reports follow the session', () => {
    expect(resolveCapabilityRoute(settings(), 'apigoto', 'timelineReport')).toBeUndefined()
    expect(resolveCapabilityRoute(settings(), undefined, 'timelineReport')).toBeUndefined()
  })

  it('ignores a half-written report pair instead of pinning an empty route', () => {
    expect(resolveCapabilityRoute(settings({ timelineReportProvider: 'cheap' }), 'apigoto', 'timelineReport')).toBeUndefined()
    expect(resolveCapabilityRoute(settings({ timelineReportModel: 'tiny' }), 'apigoto', 'timelineReport')).toBeUndefined()
  })
})
