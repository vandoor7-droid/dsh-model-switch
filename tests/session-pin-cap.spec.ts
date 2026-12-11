import { describe, expect, it } from 'vitest'
import { SESSION_GROUP_PIN_LIMIT, withSessionGroupPin } from '../src/session-pin.ts'

/** Build a stored pin list of the given length, oldest first. */
function stored(count: number): { session: string; provider: string; groupId: string }[] {
  return Array.from({ length: count }, (_, index) => ({ session: `session-${index}`, provider: 'codex', groupId: 'deep' }))
}

describe('withSessionGroupPin cap', () => {
  it('keeps the newest entries when the list would exceed the cap', () => {
    // A pin outlives the session it names, so an uncapped list grows with every
    // deleted session; the oldest pins are the ones a switch cannot affect any
    // more, so they are the ones to drop.
    const rows = withSessionGroupPin(stored(SESSION_GROUP_PIN_LIMIT), 'session-new', 'codex', 'deep')
    expect(rows).toHaveLength(SESSION_GROUP_PIN_LIMIT)
    expect(rows[0]!.session).toBe('session-1')
    expect(rows[rows.length - 1]!.session).toBe('session-new')
  })

  it('leaves a list under the cap untouched', () => {
    const rows = withSessionGroupPin(stored(3), 'session-new', 'codex', 'deep')
    expect(rows.map(row => row.session)).toEqual(['session-0', 'session-1', 'session-2', 'session-new'])
  })

  it('re-emitting a switched session moves it to the end', () => {
    // The writer drops the target row and appends the new one, so a switched
    // session becomes the newest entry. That ordering is what makes the cap
    // safe: the entries it drops are the ones nobody has touched.
    const rows = withSessionGroupPin(stored(3), 'session-1', 'codex', 'tight')
    expect(rows.map(row => row.session)).toEqual(['session-0', 'session-2', 'session-1'])
    expect(rows[2]!.groupId).toBe('tight')
  })
})
