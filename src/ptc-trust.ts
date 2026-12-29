/**
 * Cross-turn trust ledger for PTC `run_code` exemption.
 *
 * Pure state machine keyed by Session id; never touches runtime bindings. Only
 * top-level names produced by plugin-exempted segments are ever promoted to
 * `trusted`; non-exempt ordinary code downgrades them unless it is provably
 * zero-outer-write with only fresh top-level `const` additions.
 */

export type TrustedKind = 'data' | 'function'

export interface PendingSegment {
  readonly rootKey: string
  readonly exempt: boolean
  readonly declared: readonly string[]
  readonly declaredKinds: Readonly<Record<string, string>>
  readonly functions: readonly string[]
  readonly zeroOuterWrite: boolean
}

interface SessionState {
  readonly trusted: Map<string, TrustedKind>
  readonly untrusted: Set<string>
  readonly seenNames: Set<string>
  readonly pending: Map<string, PendingSegment>
  readonly completed: Set<string>
  readonly failed: Set<string>
}

export interface TrustView {
  readonly trustedNames: ReadonlySet<string>
  readonly trustedFunctions: ReadonlySet<string>
}

const MAX_SESSIONS = 256
const MAX_NAMES = 512
const MAX_TRACKED_KEYS = 64

function trimSet(set: Set<string>, max: number): void {
  while (set.size > max) {
    const oldest = set.values().next().value as string | undefined
    if (oldest === undefined) break
    set.delete(oldest)
  }
}

export class PtcTrustStore {
  private readonly sessions = new Map<string, SessionState>()
  private resetCount = 0

  get resets(): number { return this.resetCount }

  private state(sessionId: string, create = true): SessionState | undefined {
    let st = this.sessions.get(sessionId)
    if (!st && create) {
      st = { trusted: new Map(), untrusted: new Set(), seenNames: new Set(), pending: new Map(), completed: new Set(), failed: new Set() }
      this.sessions.set(sessionId, st)
      if (this.sessions.size > MAX_SESSIONS) {
        const oldest = this.sessions.keys().next().value as string | undefined
        if (oldest !== undefined && oldest !== sessionId) this.sessions.delete(oldest)
      }
    } else if (st && this.sessions.get(sessionId) !== st) {
      // Refresh LRU position.
      this.sessions.delete(sessionId)
      this.sessions.set(sessionId, st)
    }
    return st
  }

  view(sessionId: string): TrustView {
    const st = this.state(sessionId, false)
    if (!st) return { trustedNames: new Set(), trustedFunctions: new Set() }
    return { trustedNames: new Set(st.trusted.keys()), trustedFunctions: new Set([...st.trusted].filter(([, k]) => k === 'function').map(([n]) => n)) }
  }

  beginRoot(sessionId: string, rootKey: string, segment: PendingSegment): void {
    const st = this.state(sessionId, true)
    if (!st) return
    st.pending.set(rootKey, segment)
    if (st.pending.size > MAX_NAMES) st.pending.clear()
  }

  /** True when any earlier root call of the same response did not complete with `isError: false`. */
  hasIncompleteOrFailedEarlier(sessionId: string, earlierRootKeys: readonly string[]): boolean {
    const st = this.state(sessionId, false)
    if (earlierRootKeys.length === 0) return false
    if (!st) return true
    return earlierRootKeys.some(k => !st.completed.has(k))
  }

  /** Settle one finished root `run_code` from its `tools/result` `isError` flag. */
  settle(sessionId: string, rootKey: string, isError: boolean, fallback?: PendingSegment): void {
    const st = this.state(sessionId, true)
    if (!st) return
    const p = st.pending.get(rootKey) ?? fallback
    st.pending.delete(rootKey)
    if (!p) return

    if (isError) { st.failed.add(rootKey); trimSet(st.failed, MAX_TRACKED_KEYS) }
    else { st.completed.add(rootKey); trimSet(st.completed, MAX_TRACKED_KEYS) }

    if (p.exempt) {
      if (isError) {
        // A failed segment's declared names may hold partial values: never trust them.
        for (const n of p.declared) { st.trusted.delete(n); st.untrusted.add(n); st.seenNames.add(n) }
      } else {
        const fns = new Set(p.functions)
        for (const n of p.declared) {
          st.trusted.set(n, fns.has(n) ? 'function' : 'data')
          st.untrusted.delete(n)
          st.seenNames.add(n)
        }
      }
    } else {
      // Non-exempt code: downgrade trusted state unless provably non-interfering.
      const onlyFreshConst = p.declared.every(n => p.declaredKinds[n] === 'const' && !st.trusted.has(n) && !st.untrusted.has(n) && !st.seenNames.has(n))
      if (p.zeroOuterWrite && onlyFreshConst && !isError) {
        for (const n of p.declared) { st.untrusted.add(n); st.seenNames.add(n) }
      } else {
        if (st.trusted.size > 0) this.resetCount += 1
        st.trusted.clear()
        for (const n of p.declared) { st.untrusted.add(n); st.seenNames.add(n) }
      }
    }
    if (st.trusted.size + st.untrusted.size > MAX_NAMES) {
      if (st.trusted.size > 0) this.resetCount += 1
      st.trusted.clear()
      st.untrusted.clear()
    }
    trimSet(st.seenNames, MAX_NAMES * 2)
    trimSet(st.untrusted, MAX_NAMES)
  }

  resetAll(): void {
    if (this.sessions.size > 0) {
      for (const st of this.sessions.values()) if (st.trusted.size > 0) this.resetCount += 1
      this.sessions.clear()
    }
  }

  resetSession(sessionId: string): void {
    const st = this.sessions.get(sessionId)
    if (!st) return
    this.sessions.delete(sessionId)
  }

  /** Clear trust on PTC environment invalidation; count resets. */
  stateLost(sessionId: string): void {
    const st = this.sessions.get(sessionId)
    if (st) {
      this.resetCount += 1
      this.sessions.delete(sessionId)
    }
  }
}