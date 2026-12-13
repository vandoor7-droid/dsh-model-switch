import { afterEach, describe, expect, it, vi } from 'vitest'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { findPlanCallById, newestPlanCall, newestPlanCallSeq, planTextOf, resolvePlanEvent, watchPlanCalls, writePlanFromClient, PLAN_TOOL, TAIL_WINDOW } from '../src/plan-doc.ts'
import { PLAN_DOCUMENT_LIMIT } from '../src/plan-file.ts'

/** The minimum context this module reads: an optional sessions service and the event bus. */
function ctxWith(sessions: unknown, handlers: Array<(session: unknown, event: unknown) => void> = []) {
  return {
    get: (name: string) => (name === 'sessions' ? sessions : undefined),
    on: (_event: string, handler: (session: unknown, event: unknown) => void) => { handlers.push(handler) },
  }
}

/** A logged plan call, the shape the session log stores. */
function planCall(seq: number, name = PLAN_TOOL, plan?: string) {
  const args = plan === undefined ? {} : { plan }
  return { type: 'tool/call', seq, data: { turn: 1, step: 1, callId: 'c' + String(seq), name, arguments: JSON.stringify(args) } }
}

/** One temp workspace, removed after the test. */
const workspaces: string[] = []
afterEach(() => { for (const dir of workspaces.splice(0)) rmSync(dir, { recursive: true, force: true }) })
function scratchWorkspace(): string { const dir = mkdtempSync(join(tmpdir(), 'dsh-plan-doc-')); workspaces.push(dir); return dir }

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

describe('planTextOf', () => {
  it('reads the plan out of the logged arguments', () => {
    expect(planTextOf(planCall(1, PLAN_TOOL, '# Plan'))).toBe('# Plan')
  })

  it('answers nothing for another tool, another event type or unusable arguments', () => {
    expect(planTextOf(planCall(1, 'other', '# Plan'))).toBeUndefined()
    expect(planTextOf({ type: 'tool/result', seq: 2, data: { name: PLAN_TOOL, arguments: '{"plan":"x"}' } })).toBeUndefined()
    expect(planTextOf({ type: 'tool/call', seq: 3, data: { name: PLAN_TOOL, arguments: 'not json' } })).toBeUndefined()
    expect(planTextOf({ type: 'tool/call', seq: 4, data: { name: PLAN_TOOL, arguments: '{"plan":"   "}' } })).toBeUndefined()
    expect(planTextOf({ type: 'tool/call', seq: 5, data: { name: PLAN_TOOL } })).toBeUndefined()
  })
})

describe('newestPlanCall', () => {
  it('keeps the text and call id of the newest call', () => {
    const call = newestPlanCall([planCall(4, PLAN_TOOL, 'old'), planCall(9, PLAN_TOOL, 'new')])
    expect(call).toEqual({ seq: 9, plan: 'new', callId: 'c9' })
  })
})

describe('resolvePlanEvent with persist', () => {
  it('writes the document for a tapped call and answers its project path', async () => {
    const handlers: Array<(session: unknown, event: unknown) => void> = []
    watchPlanCalls(ctxWith(undefined, handlers) as never)
    const session = { id: 'tap-1' }
    for (const handler of handlers) handler(session, planCall(9, PLAN_TOOL, '# Tapped'))
    const root = scratchWorkspace()
    const live = { header: { cwd: root }, readEvents: vi.fn(async () => [planCall(9, PLAN_TOOL, '# Tapped')]) }
    const result = await resolvePlanEvent(ctxWith({ get: () => live }) as never, { sessionId: 'tap-1', persist: true })
    expect(result.readable).toBe(true)
    if (result.path === undefined) throw new Error('no path')
    expect(result.path.startsWith('.dsh/plan/plan_')).toBe(true)
    expect(existsSync(join(root, result.path.split('/').join(require('node:path').sep)))).toBe(true)
    expect(readFileSync(join(root, '.dsh', 'plan', result.path.split('/').pop() ?? ''), 'utf8')).toContain('# Tapped')
  })

  it('writes nothing when the caller is only resolving the pointer', async () => {
    const handlers: Array<(session: unknown, event: unknown) => void> = []
    watchPlanCalls(ctxWith(undefined, handlers) as never)
    const session = { id: 'tap-2' }
    for (const handler of handlers) handler(session, planCall(11, PLAN_TOOL, '# Quiet'))
    const root = scratchWorkspace()
    const result = await resolvePlanEvent(ctxWith({ get: () => ({ header: { cwd: root } }) }) as never, { sessionId: 'tap-2' })
    expect(result).toEqual({ readable: true, seq: 11 })
    expect(existsSync(join(root, '.dsh'))).toBe(false)
  })

  it('writes the document on the cold path, using the text it already read', async () => {
    const root = scratchWorkspace()
    const session = { seq: 40, header: { cwd: root }, readEvents: vi.fn(async () => [planCall(38, PLAN_TOOL, '# Cold')]) }
    const result = await resolvePlanEvent(ctxWith({ get: () => session }) as never, { sessionId: 'cold-9', persist: true })
    expect(result.readable).toBe(true)
    expect(result.seq).toBe(38)
    expect(result.path).toBeDefined()
  })

  it('keeps the seq when the arguments carry no plan', async () => {
    const root = scratchWorkspace()
    const session = { seq: 30, header: { cwd: root }, readEvents: vi.fn(async () => [planCall(28)]) }
    const result = await resolvePlanEvent(ctxWith({ get: () => session }) as never, { sessionId: 'cold-10', persist: true })
    expect(result).toEqual({ readable: true, seq: 28 })
    expect(existsSync(join(root, '.dsh'))).toBe(false)
  })

  it('keeps the seq when the session names no workspace to write into', async () => {
    const handlers: Array<(session: unknown, event: unknown) => void> = []
    watchPlanCalls(ctxWith(undefined, handlers) as never)
    const session = { id: 'tap-3' }
    for (const handler of handlers) handler(session, planCall(7, PLAN_TOOL, '# No cwd'))
    const live = { readEvents: vi.fn(async () => [planCall(7, PLAN_TOOL, '# No cwd')]) }
    const result = await resolvePlanEvent(ctxWith({ get: () => live }) as never, { sessionId: 'tap-3', persist: true })
    expect(result).toEqual({ readable: true, seq: 7 })
  })
})

describe('writePlanFromClient', () => {
  it('writes from the text the card holds, without reading the log', async () => {
    const root = scratchWorkspace()
    const live = { header: { cwd: root }, readEvents: vi.fn(async () => { throw new Error('log must not be read') }) }
    const result = await writePlanFromClient(ctxWith({ get: () => live }) as never, { sessionId: 'write-1', plan: '# From card' })
    expect(result.path).toBeDefined()
    expect(live.readEvents).not.toHaveBeenCalled()
    expect(readFileSync(join(root, '.dsh', 'plan', result.path!.split('/').pop() ?? ''), 'utf8')).toContain('# From card')
  })

  it('refuses without a plan, a session id or a workspace', async () => {
    await expect(writePlanFromClient(ctxWith({ get: () => ({ header: { cwd: scratchWorkspace() } }) }) as never, { sessionId: 'w', plan: '  ' })).resolves.toEqual({ reason: 'no-plan' })
    await expect(writePlanFromClient(ctxWith({ get: () => ({ header: { cwd: scratchWorkspace() } }) }) as never, { sessionId: '  ', plan: '# P' })).resolves.toEqual({ reason: 'no-session' })
    await expect(writePlanFromClient(ctxWith({ get: () => ({}) }) as never, { sessionId: 'w', plan: '# P' })).resolves.toEqual({ reason: 'no-workspace' })
    await expect(writePlanFromClient(ctxWith(undefined) as never, { sessionId: 'w', plan: '# P' })).resolves.toEqual({ reason: 'no-workspace' })
  })

  it('refuses a plan past the document limit instead of writing a fragment', async () => {
    const root = scratchWorkspace()
    const huge = "x".repeat(PLAN_DOCUMENT_LIMIT + 1)
    await expect(writePlanFromClient(ctxWith({ get: () => ({ header: { cwd: root } }) }) as never, { sessionId: 'w', plan: huge })).resolves.toEqual({ reason: 'plan-too-long' })
    expect(existsSync(join(root, '.dsh'))).toBe(false)
  })
})

describe('locating a plan call in the log', () => {
  it('prefers the call id the card named over the newest call', async () => {
    const root = scratchWorkspace()
    const older = planCall(20, PLAN_TOOL, '# Older')
    const newer = planCall(30, PLAN_TOOL, '# Newer')
    // A session that ran plan mode twice: the card is arming the older review.
    const session = { seq: 40, header: { cwd: root }, readEvents: vi.fn(async () => [older, newer]) }
    const result = await resolvePlanEvent(ctxWith({ get: () => session }) as never, { sessionId: 'by-id', callId: older.data.callId })
    expect(result).toEqual({ readable: true, seq: 20 })
  })

  it('falls back to the synchronous snapshot when the async read throws', async () => {
    const root = scratchWorkspace()
    const session = {
      seq: 50,
      header: { cwd: root },
      readEvents: vi.fn(async () => { throw new Error('log storage unavailable') }),
      snapshotEvents: vi.fn(() => [planCall(48, PLAN_TOOL, '# Snapshot')]),
    }
    const result = await resolvePlanEvent(ctxWith({ get: () => session }) as never, { sessionId: 'fallback' })
    expect(result).toEqual({ readable: true, seq: 48 })
    expect(session.snapshotEvents).toHaveBeenCalled()
  })

  it('reads the whole log once when the call predates the tail window', async () => {
    const root = scratchWorkspace()
    const calls: Array<number | undefined> = []
    const session = {
      seq: 20_000,
      header: { cwd: root },
      readEvents: vi.fn(async (from?: number) => {
        calls.push(from)
        // The tail holds nothing; the whole log holds the plan call.
        return from === 0 ? [planCall(12, PLAN_TOOL, '# Old')] : []
      }),
    }
    const result = await resolvePlanEvent(ctxWith({ get: () => session }) as never, { sessionId: 'old-call' })
    expect(result).toEqual({ readable: true, seq: 12 })
    expect(calls).toEqual([20_000 - TAIL_WINDOW, 0])
  })

  it('answers unreadable when neither window holds a plan call', async () => {
    const session = { seq: 100, header: { cwd: scratchWorkspace() }, readEvents: vi.fn(async () => []) }
    await expect(resolvePlanEvent(ctxWith({ get: () => session }) as never, { sessionId: 'none' })).resolves.toEqual({ readable: false })
  })
})
