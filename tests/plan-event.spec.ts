import { describe, expect, it, vi } from 'vitest'
import { decodePlanEventPointer, fetchPlanEvent, UNREADABLE_PLAN } from '../src/client/plan-event.ts'

describe('decodePlanEventPointer', () => {
  it('reads the seq the host resolved', () => {
    expect(decodePlanEventPointer({ readable: true, seq: 12 })).toEqual({ readable: true, seq: 12 })
  })

  it('keeps readable without a seq when the host answered a bare pointer', () => {
    expect(decodePlanEventPointer({ readable: true })).toEqual({ readable: true })
    expect(decodePlanEventPointer({ readable: true, seq: -1 })).toEqual({ readable: true })
    expect(decodePlanEventPointer({ readable: true, seq: '4' })).toEqual({ readable: true })
  })

  it('answers unreadable for anything else', () => {
    expect(decodePlanEventPointer(undefined)).toBe(UNREADABLE_PLAN)
    expect(decodePlanEventPointer(null)).toBe(UNREADABLE_PLAN)
    expect(decodePlanEventPointer([])).toBe(UNREADABLE_PLAN)
    expect(decodePlanEventPointer('yes')).toBe(UNREADABLE_PLAN)
    expect(decodePlanEventPointer({ readable: false, seq: 3 })).toBe(UNREADABLE_PLAN)
    expect(decodePlanEventPointer({ readable: 'true' })).toBe(UNREADABLE_PLAN)
  })
})

describe('fetchPlanEvent', () => {
  const rpc = (value: unknown, ok = true) => ({ call: vi.fn(async () => ({ ok, value })) })

  it('posts the session id to the plugin endpoint', async () => {
    const face = rpc({ readable: true, seq: 5 })
    await expect(fetchPlanEvent(face, 'session-1')).resolves.toEqual({ readable: true, seq: 5 })
    expect(face.call).toHaveBeenCalledExactlyOnceWith('/api', 'plugin-rpc/model-switch', { endpoint: 'plan-event', payload: { sessionId: 'session-1' } }, undefined)
  })

  it('answers unreadable without an rpc face or a session', async () => {
    await expect(fetchPlanEvent(undefined, 'session-1')).resolves.toBe(UNREADABLE_PLAN)
    const face = rpc({ readable: true, seq: 5 })
    await expect(fetchPlanEvent(face, '  ')).resolves.toBe(UNREADABLE_PLAN)
    expect(face.call).not.toHaveBeenCalled()
  })

  it('answers unreadable when the host refuses or throws', async () => {
    await expect(fetchPlanEvent(rpc(undefined, false), 'session-1')).resolves.toBe(UNREADABLE_PLAN)
    const throwing = { call: vi.fn(async () => { throw new Error('offline') }) }
    await expect(fetchPlanEvent(throwing, 'session-1')).resolves.toBe(UNREADABLE_PLAN)
  })
})
