import { describe, expect, it, vi } from 'vitest'
import { newestPlanCallSeq, resolvePlanEvent, PLAN_TOOL } from '../src/plan-doc.ts'

/** The minimum context this module reads: one optional service. */
function ctxWith(service: unknown): { get(name: string, strict: boolean): unknown } {
  return { get: (name: string) => (name === 'sessionQuery' ? service : undefined) }
}

describe('newestPlanCallSeq', () => {
  it('takes the highest seq, not the highest-ranked hit', () => {
    // The search is relevance-ranked, so a session that ran plan mode twice can
    // return the older call first; the goal must point at the later plan.
    expect(newestPlanCallSeq({ items: [{ seq: 12 }, { seq: 40 }, { seq: 27 }] })).toBe(40)
  })

  it('answers nothing for a page with no usable seq', () => {
    expect(newestPlanCallSeq(undefined)).toBeUndefined()
    expect(newestPlanCallSeq(null)).toBeUndefined()
    expect(newestPlanCallSeq({})).toBeUndefined()
    expect(newestPlanCallSeq({ items: [] })).toBeUndefined()
    expect(newestPlanCallSeq({ items: [{ seq: -1 }, { seq: 1.5 }, { seq: '7' }, null] })).toBeUndefined()
  })

  it('ignores a junk item beside a usable one', () => {
    expect(newestPlanCallSeq({ items: [null, { seq: 3 }] })).toBe(3)
  })
})

describe('resolvePlanEvent', () => {
  it('proves the read before offering a seq', async () => {
    const searchEvents = vi.fn(async () => ({ items: [{ seq: 11 }, { seq: 8 }] }))
    const readEvent = vi.fn(async () => ({ events: [] }))
    const result = await resolvePlanEvent(ctxWith({ searchEvents, readEvent }) as never, { sessionId: 'session-1' })
    expect(result).toEqual({ readable: true, seq: 11 })
    // The search is scoped to the plan tool and to logged calls.
    expect(searchEvents).toHaveBeenCalledExactlyOnceWith({
      sessionId: 'session-1',
      query: PLAN_TOOL,
      filters: [{ kind: 'type', values: ['tool/call'] }],
      limit: 8,
    })
    expect(readEvent).toHaveBeenCalledExactlyOnceWith({ sessionId: 'session-1', seq: 11 })
  })

  it('answers unreadable when the payload names no session', async () => {
    const searchEvents = vi.fn()
    const result = await resolvePlanEvent(ctxWith({ searchEvents, readEvent: vi.fn() }) as never, { sessionId: '   ' })
    expect(result).toEqual({ readable: false })
    expect(searchEvents).not.toHaveBeenCalled()
  })

  it('answers unreadable when the host exposes no session query', async () => {
    // A deployment without the session-search bundle must still arm the goal;
    // its objective then falls back to the search-based instruction.
    await expect(resolvePlanEvent(ctxWith(undefined) as never, { sessionId: 'session-1' })).resolves.toEqual({ readable: false })
    await expect(resolvePlanEvent(ctxWith({ searchEvents: vi.fn() }) as never, { sessionId: 'session-1' })).resolves.toEqual({ readable: false })
  })

  it('answers unreadable when the search finds no call', async () => {
    const searchEvents = vi.fn(async () => ({ items: [] }))
    const result = await resolvePlanEvent(ctxWith({ searchEvents, readEvent: vi.fn() }) as never, { sessionId: 'session-1' })
    expect(result).toEqual({ readable: false })
  })

  it('answers unreadable when the search itself fails', async () => {
    const searchEvents = vi.fn(async () => { throw new Error('storage unavailable') })
    const result = await resolvePlanEvent(ctxWith({ searchEvents, readEvent: vi.fn() }) as never, { sessionId: 'session-1' })
    expect(result).toEqual({ readable: false })
  })

  it('answers unreadable when the read refuses the seq the search returned', async () => {
    // A seq the index knows but the read path cannot open would send the round
    // driver to a dead pointer, so it must not be offered.
    const searchEvents = vi.fn(async () => ({ items: [{ seq: 9 }] }))
    const readEvent = vi.fn(async () => { throw new Error('EVENT_NOT_FOUND') })
    const result = await resolvePlanEvent(ctxWith({ searchEvents, readEvent }) as never, { sessionId: 'session-1' })
    expect(result).toEqual({ readable: false })
  })

  it('answers unreadable for a non-object payload', async () => {
    await expect(resolvePlanEvent(ctxWith({ searchEvents: vi.fn(), readEvent: vi.fn() }) as never, 'session-1')).resolves.toEqual({ readable: false })
    await expect(resolvePlanEvent(ctxWith({ searchEvents: vi.fn(), readEvent: vi.fn() }) as never, undefined)).resolves.toEqual({ readable: false })
  })
})
