import { beforeEach, describe, expect, it } from 'vitest'
import { memoryRouteTargetOf, noteMemoryRouteTarget, resetMemoryRouteTarget, takeMemoryRouteDecision } from '../src/memory-route-target.ts'

beforeEach(() => { resetMemoryRouteTarget() })

describe('memory route target', () => {
  it('starts with no target so the deployment default keeps keying the route', () => {
    expect(memoryRouteTargetOf()).toBeUndefined()
    expect(takeMemoryRouteDecision()).toBe(false)
  })

  it('records the session, provider and group of the latest explicit switch', () => {
    noteMemoryRouteTarget('session-1', 'open-design', 'deep')
    expect(memoryRouteTargetOf()).toEqual({ sessionId: 'session-1', provider: 'open-design', groupId: 'deep' })
    noteMemoryRouteTarget('session-2', 'magpie', '')
    expect(memoryRouteTargetOf()).toEqual({ sessionId: 'session-2', provider: 'magpie', groupId: '' })
  })

  it('keeps one decision pending for exactly one reconciliation pass', () => {
    noteMemoryRouteTarget('session-1', 'open-design')
    expect(takeMemoryRouteDecision()).toBe(true)
    expect(takeMemoryRouteDecision()).toBe(false)
    // The target itself stays: later background passes keep resolving it, they
    // just stop treating it as a fresh user decision.
    expect(memoryRouteTargetOf()?.sessionId).toBe('session-1')
    noteMemoryRouteTarget('session-1', 'magpie')
    expect(takeMemoryRouteDecision()).toBe(true)
  })

  it('ignores a blank session id instead of erasing the target', () => {
    noteMemoryRouteTarget('session-1', 'open-design', 'deep')
    noteMemoryRouteTarget('   ', 'magpie', 'deep')
    expect(memoryRouteTargetOf()).toEqual({ sessionId: 'session-1', provider: 'open-design', groupId: 'deep' })
    expect(takeMemoryRouteDecision()).toBe(true)
  })
})
