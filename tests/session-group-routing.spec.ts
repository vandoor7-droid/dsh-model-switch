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

describe('a real provider keeps the default group', () => {
  it('ignores a stale state that names a main-model group', () => {
    expect(resolveCapabilityRoute(SETTINGS, 'apigoto', 'compaction', 's1')).toEqual({ provider: 'apigoto', model: 'default-compact' })
  })

  it('keeps subagent effort on the default group', () => {
    expect(subagentRouteOf(SETTINGS, 'apigoto', 's1')).toEqual({ provider: 'apigoto', model: 'default-subagent', reasoningEffort: 'low' })
  })

  it('serves a session without state', () => {
    expect(resolveCapabilityRoute(SETTINGS, 'apigoto', 'autoReview', 's2')).toEqual({ provider: 'apigoto', model: 'default-review' })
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
