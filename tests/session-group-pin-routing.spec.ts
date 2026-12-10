import { describe, expect, it } from 'vitest'
import { groupRoute, resolveCapabilityRoute, subagentRouteOf } from '../src/session-route.js'

/**
 * A per-session group pin must reach every capability resolver.
 *
 * Before this contract was pinned, compaction and autoReview resolved without the
 * session id, so a manual switch showed the new group in the composer yet every real
 * call still used the provider default. These cases fail if that regresses.
 */
const SETTINGS = {
  providerGroups: {
    apigoto: {
      provider: 'apigoto',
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
  // An extra group is stored as `{ group, label }`, not as the bare route fields.
  providerGroupExtras: {
    apigoto: {
      deep: {
        label: 'Deep',
        group: {
          provider: 'apigoto',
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
    },
  },
  sessionGroupPins: { s1: { provider: 'apigoto', groupId: 'deep' } },
} as const

describe('a session pin reaches every resolver', () => {
  it('resolves the pinned group for compaction', () => {
    expect(resolveCapabilityRoute(SETTINGS, 'apigoto', 'compaction', 's1')).toEqual({ provider: 'apigoto', model: 'deep-compact' })
  })

  it('resolves the pinned group for autoReview', () => {
    expect(resolveCapabilityRoute(SETTINGS, 'apigoto', 'autoReview', 's1')).toEqual({ provider: 'apigoto', model: 'deep-review' })
  })

  it('resolves the pinned group for title', () => {
    expect(groupRoute(SETTINGS, 'apigoto', 'title', 's1')).toEqual({ provider: 'apigoto', model: 'deep-title' })
  })

  it('resolves the pinned group and its effort for subagent', () => {
    expect(subagentRouteOf(SETTINGS, 'apigoto', 's1')).toEqual({ provider: 'apigoto', model: 'deep-subagent', reasoningEffort: 'high' })
  })
})

describe('without a session id the provider default still applies', () => {
  it('keeps compaction on the default group', () => {
    expect(resolveCapabilityRoute(SETTINGS, 'apigoto', 'compaction')).toEqual({ provider: 'apigoto', model: 'default-compact' })
  })

  it('keeps subagent effort on the default group', () => {
    expect(subagentRouteOf(SETTINGS, 'apigoto')).toEqual({ provider: 'apigoto', model: 'default-subagent', reasoningEffort: 'low' })
  })
})

describe('a pin for another provider is ignored', () => {
  it('falls back to the default group', () => {
    const foreign = { ...SETTINGS, sessionGroupPins: { s1: { provider: 'ark', groupId: 'deep' } } }
    expect(resolveCapabilityRoute(foreign, 'apigoto', 'autoReview', 's1')).toEqual({ provider: 'apigoto', model: 'default-review' })
  })
})
