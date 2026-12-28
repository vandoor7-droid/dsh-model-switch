import { describe, expect, it } from 'vitest'
import { groupRoute, resolveCapabilityRoute, subagentRouteOf, type RouteBearingSettings } from '../src/session-route.js'

/**
 * A session's global group must reach every capability resolver.
 *
 * The session's provider carries the group (a group route names it), so a
 * switch shows up in the composer and in every real call at once. These cases
 * fail if a resolver stops reading the group.
 */
const SETTINGS: RouteBearingSettings = {
  providerGroups: {
    apigoto: {
      compactProvider: 'apigoto',
      compactModel: 'default-compact',
      autoReviewProvider: 'apigoto',
      autoReviewModel: 'default-review',
      subagentProvider: 'apigoto',
      subagentModel: 'default-subagent',
      subagentReasoningEffort: 'low',
      titleProvider: 'apigoto',
      titleModel: 'default-title',
    },
  },
  configGroups: [
    {
      groupId: 'deep',
      label: 'Deep',
      main: { provider: 'apigoto', model: 'gpt-6.1-sol' },
      routes: {
        compactProvider: 'apigoto',
        compactModel: 'deep-compact',
        autoReviewProvider: 'apigoto',
        autoReviewModel: 'deep-review',
        subagentProvider: 'apigoto',
        subagentModel: 'deep-subagent',
        subagentReasoningEffort: 'high',
        titleProvider: 'apigoto',
        titleModel: 'deep-title',
      },
    },
  ],
  sessionGroupState: { s1: { groupId: 'deep', home: { provider: 'apigoto', model: 'gpt-6.1-sol' } } },
}

describe('a group route reaches every resolver', () => {
  it('resolves the group for compaction', () => {
    expect(resolveCapabilityRoute(SETTINGS, 'ms-deep', 'compaction', 's1')).toEqual({ provider: 'apigoto', model: 'deep-compact' })
  })

  it('resolves the group for autoReview', () => {
    expect(resolveCapabilityRoute(SETTINGS, 'ms-deep', 'autoReview', 's1')).toEqual({ provider: 'apigoto', model: 'deep-review' })
  })

  it('resolves the group for title', () => {
    expect(groupRoute(SETTINGS, 'ms-deep', 'title', 's1')).toEqual({ provider: 'apigoto', model: 'deep-title' })
  })

  it('resolves the group and its effort for subagent', () => {
    expect(subagentRouteOf(SETTINGS, 'ms-deep', 's1')).toEqual({ provider: 'apigoto', model: 'deep-subagent', reasoningEffort: 'high' })
  })

  it('needs no session id: the provider carries the group', () => {
    expect(resolveCapabilityRoute(SETTINGS, 'ms-deep', 'compaction')).toEqual({ provider: 'apigoto', model: 'deep-compact' })
  })
})

describe('manual group on an ordinary provider vs provider default group', () => {
  it('applies a stored manual group even when the group carries legacy main fields', () => {
    expect(resolveCapabilityRoute(SETTINGS, 'apigoto', 'compaction', 's1')).toEqual({ provider: 'apigoto', model: 'deep-compact' })
  })

  it('takes subagent model and effort from the manual group', () => {
    expect(subagentRouteOf(SETTINGS, 'apigoto', 's1')).toEqual({ provider: 'apigoto', model: 'deep-subagent', reasoningEffort: 'high' })
  })

  it('serves a session without state', () => {
    expect(resolveCapabilityRoute(SETTINGS, 'apigoto', 'autoReview', 's2')).toEqual({ provider: 'apigoto', model: 'default-review' })
  })
})

describe('default global group per-capability fallback', () => {
  const fallbackSettings: RouteBearingSettings = {
    defaultConfigGroupId: 'auto',
    configGroups: [{
      groupId: 'auto',
      label: 'Auto group',
      main: undefined,
      routes: {
        compactProvider: 'auto-prov',
        compactModel: 'auto-compact',
        // Deliberately half-written: never masks a lower complete layer.
        subagentProvider: 'auto-prov',
      },
    }],
    providerGroups: {
      apigoto: {
        compactProvider: 'apigoto',
        compactModel: 'prov-compact',
        subagentProvider: 'apigoto',
        subagentModel: 'prov-subagent',
        subagentReasoningEffort: 'low',
      },
    },
    titleProvider: 'flat-prov',
    titleModel: 'flat-title',
  } as RouteBearingSettings

  it('uses the default global group first, then the provider group, then the flat setting', () => {
    expect(resolveCapabilityRoute(fallbackSettings, 'apigoto', 'compaction', 's9')).toEqual({ provider: 'auto-prov', model: 'auto-compact' })
    expect(subagentRouteOf(fallbackSettings, 'apigoto', 's9')).toEqual({ provider: 'apigoto', model: 'prov-subagent', reasoningEffort: 'low' })
    expect(resolveCapabilityRoute(fallbackSettings, 'apigoto', 'title', 's9')).toEqual({ provider: 'flat-prov', model: 'flat-title' })
  })

  it('falls back to the provider group when configGroupsEnabled is false or default group id is dangling', () => {
    expect(resolveCapabilityRoute({ ...fallbackSettings, configGroupsEnabled: false }, 'apigoto', 'compaction', 's9')).toEqual({ provider: 'apigoto', model: 'prov-compact' })
    expect(resolveCapabilityRoute({ ...fallbackSettings, defaultConfigGroupId: 'deleted' }, 'apigoto', 'compaction', 's9')).toEqual({ provider: 'apigoto', model: 'prov-compact' })
  })

  it('prefers a manual group over the default global group and follows default changes only in auto mode', () => {
    const withManual = { ...fallbackSettings, sessionGroupState: { s9: { groupId: 'manual', home: { provider: 'apigoto', model: 'm' } } }, configGroups: [...fallbackSettings.configGroups!, { groupId: 'manual', label: 'Manual', main: undefined, routes: { compactProvider: 'mp', compactModel: 'manual-compact' } }] } as RouteBearingSettings
    expect(resolveCapabilityRoute(withManual, 'apigoto', 'compaction', 's9')).toEqual({ provider: 'mp', model: 'manual-compact' })
    // Manual group lacks title: falls to provider group (absent) then flat title.
    expect(resolveCapabilityRoute(withManual, 'apigoto', 'title', 's9')).toEqual({ provider: 'flat-prov', model: 'flat-title' })
  })
})

describe('a caller that knows only the session id', () => {
  it('answers from the stored state', () => {
    expect(resolveCapabilityRoute(SETTINGS, undefined, 'autoReview', 's1')).toEqual({ provider: 'apigoto', model: 'deep-review' })
    expect(subagentRouteOf(SETTINGS, undefined, 's1')).toEqual({ provider: 'apigoto', model: 'deep-subagent', reasoningEffort: 'high' })
  })

  it('has nothing to say for another session', () => {
    expect(resolveCapabilityRoute(SETTINGS, undefined, 'compaction', 's2')).toBeUndefined()
    expect(subagentRouteOf(SETTINGS, undefined, 's2')).toBeUndefined()
  })
})
