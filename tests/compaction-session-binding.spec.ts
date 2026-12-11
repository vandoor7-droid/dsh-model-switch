import { describe, expect, it } from 'vitest'
import type { RouteBearingSettings } from '../src/session-route.js'
import { boundCompactionRoute, sessionBoundEngine, sessionIdOfAgent } from '../src/compaction.js'

/** One provider with a default group and one global group that only swaps routes. */
const SETTINGS: RouteBearingSettings = {
  providerGroups: {
    apigoto: { compactProvider: 'apigoto', compactModel: 'mimo-v2.6-flash' },
  },
  configGroups: [
    {
      groupId: 'deep',
      label: 'Deep',
      main: undefined,
      routes: { compactProvider: 'apigoto', compactModel: 'mimo-v2.6-pro' },
    },
  ],
  sessionGroupState: { s1: { groupId: 'deep' } },
}

describe('sessionIdOfAgent', () => {
  it('reads the id the engine is handed', () => {
    expect(sessionIdOfAgent({ session: { id: 'session-s1' } })).toBe('session-s1')
  })

  it('reports nothing when the host exposes no usable id', () => {
    // Every one of these keeps the official behaviour: no binding, so the
    // narrowing stays on the provider's default group.
    expect(sessionIdOfAgent(undefined)).toBeUndefined()
    expect(sessionIdOfAgent(null)).toBeUndefined()
    expect(sessionIdOfAgent('session-s1')).toBeUndefined()
    expect(sessionIdOfAgent({})).toBeUndefined()
    expect(sessionIdOfAgent({ session: undefined })).toBeUndefined()
    expect(sessionIdOfAgent({ session: {} })).toBeUndefined()
    expect(sessionIdOfAgent({ session: { id: 42 } })).toBeUndefined()
    expect(sessionIdOfAgent({ session: { id: '   ' } })).toBeUndefined()
  })
})

describe('boundCompactionRoute', () => {
  it('answers the default group when no session is bound', () => {
    // This is the pre-binding behaviour that keeps unconfigured deployments
    // byte-identical: resolveModelInfo's own call has no session to bind.
    expect(boundCompactionRoute(SETTINGS, 'apigoto')).toEqual({ provider: 'apigoto', model: 'mimo-v2.6-flash' })
  })

  it('answers nothing for a provider whose groups pin no compaction model', () => {
    expect(boundCompactionRoute(SETTINGS, 'ark')).toBeUndefined()
    expect(boundCompactionRoute(undefined, 'apigoto')).toBeUndefined()
  })

  it('resolves a group route without any bound session', () => {
    expect(boundCompactionRoute(SETTINGS, 'ms-deep')).toEqual({ provider: 'apigoto', model: 'mimo-v2.6-pro' })
  })
})

/** A stand-in for the official engine: records which route its pricing call would see. */
class FakeEngine {
  static readonly seen: Array<{ provider: string; model: string } | undefined> = []

  async compactIfNeeded(agent: { session?: { id?: string } }): Promise<string | null> {
    // The official engine awaits its own work before pricing; the delay proves
    // the binding survives a suspension instead of only the synchronous prefix.
    await new Promise(resolve => setTimeout(resolve, 5))
    FakeEngine.seen.push(boundCompactionRoute(SETTINGS, 'apigoto'))
    return null
  }
}

const BoundFake = sessionBoundEngine(FakeEngine as never) as unknown as typeof FakeEngine

describe('sessionBoundEngine', () => {
  it('hands the engine its own session id', async () => {
    FakeEngine.seen.length = 0
    await new BoundFake().compactIfNeeded({ session: { id: 's1' } })
    expect(FakeEngine.seen[0]).toEqual({ provider: 'apigoto', model: 'mimo-v2.6-pro' })
  })

  it('keeps the default group when the call carries no session', async () => {
    FakeEngine.seen.length = 0
    await new BoundFake().compactIfNeeded({})
    expect(FakeEngine.seen[0]).toEqual({ provider: 'apigoto', model: 'mimo-v2.6-flash' })
  })

  it('keeps two concurrent sessions apart', async () => {
    // s1 runs the routes-only deep group; s2 has no state on the same provider.
    // A shared "current session" variable would leak one into the other.
    FakeEngine.seen.length = 0
    await Promise.all([
      new BoundFake().compactIfNeeded({ session: { id: 's1' } }),
      new BoundFake().compactIfNeeded({ session: { id: 's2' } }),
    ])
    expect(FakeEngine.seen).toEqual([
      { provider: 'apigoto', model: 'mimo-v2.6-pro' },
      { provider: 'apigoto', model: 'mimo-v2.6-flash' },
    ])
  })

  it('leaves a host that dropped the entry on the official class', async () => {
    class NoEntry {
      async compactNow(): Promise<null> { return null }
    }
    const Wrapped = sessionBoundEngine(NoEntry as never) as unknown as typeof NoEntry
    expect(Wrapped).toBe(NoEntry)
  })
})
