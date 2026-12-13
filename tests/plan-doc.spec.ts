import { describe, expect, it, vi } from 'vitest'
import { newestPlanCallSeq, resolvePlanEvent, watchPlanCalls, PLAN_TOOL, TAIL_WINDOW } from '../src/plan-doc.ts'

/** The minimum context this module reads: an optional sessions service and the event bus. */
function ctxWith(sessions: unknown, handlers: Array<(session: unknown, event: unknown) => void> = []) {
  return {
    get: (name: string) => (name === 'sessions' ? sessions : undefined),
    on: (_event: string, handler: (session: unknown, event: unknown) => void) => { handlers.push(handler) },
  }
}

/** A logged plan call, the shape the session log stores. */
function planCall(seq: number, name = PLAN_TOOL) {
  return { type: 'tool/call', seq, data: { turn: 1, step: 1, callId: 'c' + seq, name, arguments: '{}' } }
}

/** A session whose log holds the given events and ends at `seq`. */
function sessionWith(events: readonly unknown[], seq = events.length) {
  return { seq, readEvents: vi.fn(async () => events) }
}

describe('newestPlanCallSeq', () => {
  it('takes the highest seq of a plan call, not the last entry', () => {
    const events = [planCall(12), planCall(40), planCall(27)]
    expect(newestPlanCallSeq(events)).toBe(40)
  })

  it('ignores other tools, other event types and junk', () => {
    const events = [null, 'x', { type: 'tool/call', seq: 3, data: { name: 'other' } }, planCall(9)]
    expect(newestPlanCallSeq(events)).toBe(9)
    expect(newestPlanCallSeq([{ type: 'tool/result', seq: 4, data: { name: PLAN_TOOL } }])).toBeUndefined()
  })

  it('answers nothing for anything that is not a usable call list', () => {
    expect(newestPlanCallSeq(undefined)).toBeUndefined()
    expect(newestPlanCallSeq(null)).toBeUndefined()
    expect(newestPlanCallSeq({ items: [planCall(4)] })).toBeUndefined()
    expect(newestPlanCallSeq([{ type: 'tool/call', seq: -1, data: { name: PLAN_TOOL } }, { type: 'tool/call', seq: 1.5, data: { name: PLAN_TOOL } }, { type: 'tool/call', seq: '7', data: { name: PLAN_TOOL } }])).toBeUndefined()
  })
})

describe('watchPlanCalls', () => {
  it('remembers the newest plan call of a live session', async () => {
    const handlers: Array<(session: unknown, event: unknown) => void> = []
    watchPlanCalls(ctxWith(undefined, handlers) as never)
    expect(handlers).toHaveLength(1)
    const session = { id: 'live-1' }
    for (const handler of handlers) {
      handler(session, planCall(30))
      handler(session, planCall(12))
      handler(session, { type: 'tool/call', seq: 40, data: { name: 'other' } })
    }
    // The tap answers without reading the log at all.
    const sessions = { get: vi.fn() }
    const result = await resolvePlanEvent(ctxWith(sessions) as never, { sessionId: 'live-1' })
    expect(result).toEqual({ readable: true, seq: 30 })
    expect(sessions.get).not.toHaveBeenCalled()
  })

  it('ignores an event from a session without an id', async () => {
    const handlers: Array<(session: unknown, event: unknown) => void> = []
    watchPlanCalls(ctxWith(undefined, handlers) as never)
    for (const handler of handlers) handler({}, planCall(5))
    expect(await resolvePlanEvent(ctxWith({ get: vi.fn() }) as never, { sessionId: '' })).toEqual({ readable: false })
  })
})

describe('resolvePlanEvent', () => {
  it('reads a bounded tail of the log and offers the plan call it finds', async () => {
    const session = sessionWith([planCall(11), planCall(8)], 10_000)
    const result = await resolvePlanEvent(ctxWith({ get: () => session }) as never, { sessionId: 'cold-1' })
    expect(result).toEqual({ readable: true, seq: 11 })
    expect(session.readEvents).toHaveBeenCalledExactlyOnceWith(10_000 - TAIL_WINDOW)
  })

  it('answers unreadable when the payload names no session', async () => {
    const sessions = { get: vi.fn() }
    expect(await resolvePlanEvent(ctxWith(sessions) as never, { sessionId: '   ' })).toEqual({ readable: false })
    expect(sessions.get).not.toHaveBeenCalled()
  })

  it('answers unreadable when the host exposes no sessions service', async () => {
    expect(await resolvePlanEvent(ctxWith(undefined) as never, { sessionId: 'cold-2' })).toEqual({ readable: false })
    expect(await resolvePlanEvent(ctxWith({}) as never, { sessionId: 'cold-2' })).toEqual({ readable: false })
  })

  it('answers unreadable when the tail holds no plan call', async () => {
    const session = sessionWith([planCall(4, 'other')], 50)
    expect(await resolvePlanEvent(ctxWith({ get: () => session }) as never, { sessionId: 'cold-3' })).toEqual({ readable: false })
  })

  it('answers unreadable when the read itself fails', async () => {
    const throwing = { seq: 10, readEvents: vi.fn(async () => { throw new Error('storage unavailable') }) }
    expect(await resolvePlanEvent(ctxWith({ get: () => throwing }) as never, { sessionId: 'cold-4' })).toEqual({ readable: false })
  })

  it('falls back to the synchronous snapshot when the session offers no async read', async () => {
    const session = { seq: 20, snapshotEvents: vi.fn(() => [planCall(18)]) }
    expect(await resolvePlanEvent(ctxWith({ get: () => session }) as never, { sessionId: 'cold-5' })).toEqual({ readable: true, seq: 18 })
    // A session shorter than the window starts at 0, never at a negative seq.
    expect(session.snapshotEvents).toHaveBeenCalledExactlyOnceWith(0)
  })

  it('reads from the log start when the session reports no length', async () => {
    const session = { readEvents: vi.fn(async () => [planCall(3)]) }
    expect(await resolvePlanEvent(ctxWith({ get: () => session }) as never, { sessionId: 'cold-6' })).toEqual({ readable: true, seq: 3 })
    expect(session.readEvents).toHaveBeenCalledExactlyOnceWith(undefined)
  })

  it('answers unreadable for a non-object payload', async () => {
    await expect(resolvePlanEvent(ctxWith({ get: vi.fn() }) as never, 'session-1')).resolves.toEqual({ readable: false })
    await expect(resolvePlanEvent(ctxWith({ get: vi.fn() }) as never, undefined)).resolves.toEqual({ readable: false })
  })
})
