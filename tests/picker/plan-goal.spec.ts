import { describe, expect, it, vi } from 'vitest'
import {
  clearArmedGoal,
  setPlanAsGoal,
  goalObjectiveFor,
  planDocumentAddress,
  planTitleOf,
  GOAL_OBJECTIVE_LIMIT,
  PLAN_BODY_FALLBACK_LIMIT,
  PLAN_PATH_LIMIT,
  PLAN_TITLE_LIMIT,
  planBodyFor,
  planPathOf,
  type GoalRef,
  type GoalRemote,
  type GoalRemoteResult,
  type GoalView,
} from '../../src/picker/plan-goal.ts'
import type { PlanEventPointer } from '../../src/plan-pointer.ts'

const SESSION = 'session-1'
const PLAN = '  # Ship it\n\n1. build  '
const REF: GoalRef = { id: 'goal-1', revision: 3 }
const VIEW: GoalView = { id: 'goal-1', revision: 3, phase: 'active', activation: 'armed' }
const DOC_REF = { requestKey: 'plan-1' } as const
/** A pointer the Host proved readable, with the seq it resolved. */
const POINTER: PlanEventPointer = { readable: true, seq: 42 }

/** A pointer the Host could not resolve, so the objective names a search instead. */
const NO_POINTER: PlanEventPointer = { readable: false }

/** The plan's title: first line, markdown decoration removed. */
const TITLE = 'Ship it'

/**
 * The contract: a bounded objective that names the plan and points at something the
 * model can actually read. No body (the round driver re-injects it every round) and
 * no resource address (a `dsh-resource://` plan address is browser-resolved, so the
 * model could never open it).
 */
function objectiveFor(seq: number): string {
  return [
    '持续推进本次会话里已批准的计划直到完成。',
    '',
    `计划标题：${TITLE}`,
    `读取完整计划：session_event_read(session_id="${SESSION}", seq=${seq})`,
  ].join('\n')
}
const OBJECTIVE = objectiveFor(POINTER.seq!)

const ok = <T,>(value: T): GoalRemoteResult<T> => ({ ok: true, value })
const refuse = (code: string, message = `${code} detail`): GoalRemoteResult<never> => ({ ok: false, error: { code, message } })

/** A goal remote whose create results are queued so the replace path is scriptable. */
function bench(options: {
  create?: readonly GoalRemoteResult<{ readonly ref: GoalRef }>[]
  get?: GoalRemoteResult<GoalView | null | undefined>
  clear?: GoalRemoteResult<unknown>
} = {}) {
  const queue = [...(options.create ?? [ok({ ref: REF })])]
  const create = vi.fn(async (_sessionId: string, request: { readonly objective: string }) => {
    void request
    const next = queue.shift()
    if (next === undefined) throw new Error('no scripted create result')
    return next
  })
  const get = vi.fn(async () => options.get ?? ok(VIEW))
  const clear = vi.fn(async () => options.clear ?? ok(undefined))
  const remote: GoalRemote = { create, get, clear }
  return { remote, create, get, clear }
}

describe('setPlanAsGoal', () => {
  it('creates the goal with a bounded objective that points at the logged call', async () => {
    const { remote, create, get, clear } = bench()

    await expect(setPlanAsGoal(remote, SESSION, PLAN, DOC_REF, POINTER)).resolves.toEqual({ kind: 'created', ref: REF })

    expect(create).toHaveBeenCalledExactlyOnceWith(SESSION, { objective: OBJECTIVE })
    const objective = (create.mock.calls[0]![1] as { objective: string }).objective
    // The body must NOT ride on the objective: the round driver injects it into
    // every round, so a long plan is re-billed per round and eventually hits a
    // model-side length limit. That shape was rejected once before.
    expect(objective).not.toContain('# Ship it')
    expect(objective).not.toContain('1. build')
    // What it carries instead: the title and a pointer the model can act on.
    expect(objective).toContain(`计划标题：${TITLE}`)
    expect(objective).toContain('session_event_read')
    expect(objective.length).toBeLessThanOrEqual(GOAL_OBJECTIVE_LIMIT)
    expect(get).not.toHaveBeenCalled()
    expect(clear).not.toHaveBeenCalled()
  })

  it('omits the resource address even when the review carries a logged call id', async () => {
    const { remote, create } = bench()

    await expect(setPlanAsGoal(remote, SESSION, PLAN, { callId: 'call/ 1', requestKey: 'plan-1' }, POINTER)).resolves.toEqual({ kind: 'created', ref: REF })

    expect(create).toHaveBeenCalledExactlyOnceWith(SESSION, { objective: objectiveFor(POINTER.seq!) })
    const objective = (create.mock.calls[0]![1] as { objective: string }).objective
    expect(objective).not.toContain('dsh-resource://')
  })

  it('replaces an unfinished goal with a fresh one before returning', async () => {
    const { remote, create, get, clear } = bench({
      create: [refuse('GOAL_ALREADY_EXISTS'), ok({ ref: { id: 'goal-2', revision: 1 } })],
    })

    await expect(setPlanAsGoal(remote, SESSION, PLAN, DOC_REF, POINTER)).resolves.toEqual({ kind: 'replaced', ref: { id: 'goal-2', revision: 1 } })

    expect(get).toHaveBeenCalledExactlyOnceWith(SESSION)
    expect(clear).toHaveBeenCalledExactlyOnceWith(SESSION, { id: 'goal-1', revision: 3 })
    expect(create).toHaveBeenCalledTimes(2)
    expect(create).toHaveBeenNthCalledWith(2, SESSION, { objective: OBJECTIVE })
    // The clear settles before the retry: clearing after the second create would
    // race the goal that just replaced the first one.
    expect(clear.mock.invocationCallOrder[0]).toBeLessThan(create.mock.invocationCallOrder[1]!)
  })

  it('reads the compare-and-set ref from the current view', async () => {
    const { remote, clear } = bench({
      create: [refuse('GOAL_ALREADY_EXISTS'), ok({ ref: REF })],
      get: ok({ id: 'goal-9', revision: 42, phase: 'paused', activation: 'disarmed' }),
    })

    await expect(setPlanAsGoal(remote, SESSION, PLAN, DOC_REF, POINTER)).resolves.toEqual({ kind: 'replaced', ref: REF })

    expect(clear).toHaveBeenCalledWith(SESSION, { id: 'goal-9', revision: 42 })
  })

  it.each(['GOAL_INVALID_OBJECTIVE', 'GOAL_AGENT_NOT_LIVE', 'GOAL_INVALID_TRANSITION'])(
    'reports a refused create without touching the current goal (%s)',
    async (code) => {
      const { remote, create, get, clear } = bench({ create: [refuse(code, 'create refused')] })

      await expect(setPlanAsGoal(remote, SESSION, PLAN, DOC_REF, POINTER)).resolves.toEqual({ kind: 'failed', code, message: 'create refused' })

      expect(create).toHaveBeenCalledOnce()
      expect(get).not.toHaveBeenCalled()
      expect(clear).not.toHaveBeenCalled()
    },
  )

  it('reports an unreadable current goal', async () => {
    const { remote, clear } = bench({ create: [refuse('GOAL_ALREADY_EXISTS'), ok({ ref: REF })], get: refuse('GOAL_AGENT_NOT_LIVE', 'agent is gone') })

    await expect(setPlanAsGoal(remote, SESSION, PLAN, DOC_REF, POINTER)).resolves.toEqual({ kind: 'failed', code: 'GOAL_AGENT_NOT_LIVE', message: 'agent is gone' })

    expect(clear).not.toHaveBeenCalled()
  })

  it('reports a clear that refuses, without retrying the create', async () => {
    const { remote, create } = bench({
      create: [refuse('GOAL_ALREADY_EXISTS'), ok({ ref: REF })],
      clear: refuse('GOAL_STALE_REVISION', 'someone else edited'),
    })

    await expect(setPlanAsGoal(remote, SESSION, PLAN, DOC_REF, POINTER)).resolves.toEqual({ kind: 'failed', code: 'GOAL_STALE_REVISION', message: 'someone else edited' })

    expect(create).toHaveBeenCalledOnce()
  })

  it('reports the second create refusing after a successful clear', async () => {
    const { remote, create } = bench({ create: [refuse('GOAL_ALREADY_EXISTS'), refuse('GOAL_INVALID_OBJECTIVE', 'untrimmed')] })

    await expect(setPlanAsGoal(remote, SESSION, PLAN, DOC_REF, POINTER)).resolves.toEqual({ kind: 'failed', code: 'GOAL_INVALID_OBJECTIVE', message: 'untrimmed' })
  })

  it('falls back to its own wording when the Host sends a blank message', async () => {
    const { remote } = bench({ create: [refuse('GOAL_INVALID_TRANSISION', '   ')] })

    await expect(setPlanAsGoal(remote, SESSION, PLAN, DOC_REF, POINTER))
      .resolves.toEqual({ kind: 'failed', code: 'GOAL_INVALID_TRANSISION', message: 'the goal could not be created' })
  })

  it('reports an unsupported deployment before any call', async () => {
    const create = vi.fn()

    await expect(setPlanAsGoal(undefined, SESSION, PLAN, DOC_REF, POINTER)).resolves.toEqual({ kind: 'unsupported' })

    expect(create).not.toHaveBeenCalled()
  })

  it('refuses an empty plan locally with the Host objective code', async () => {
    const { remote, create } = bench()

    await expect(setPlanAsGoal(remote, SESSION, '   \n ', DOC_REF, POINTER))
      .resolves.toEqual({ kind: 'failed', code: 'GOAL_INVALID_OBJECTIVE', message: 'goal objective must be a non-empty string' })

    expect(create).not.toHaveBeenCalled()
  })

  it('replaces the goal when the gateway relays the refusal as gateway/internal', async () => {
    // The Host throws GoalError; the RPC gateway answers
    // `{ code: 'gateway/internal', message: <thrown text> }` instead of the
    // domain code, so the text is the only conflict signal a client ever sees.
    const { remote, create, clear } = bench({
      create: [
        refuse('gateway/internal', 'goal "goal-1" already exists with phase "paused"'),
        ok({ ref: { id: 'goal-2', revision: 1 } }),
      ],
      get: ok({ id: 'goal-1', revision: 7, phase: 'paused', activation: 'disarmed' }),
    })

    await expect(setPlanAsGoal(remote, SESSION, PLAN, DOC_REF, POINTER)).resolves.toMatchObject({ kind: 'replaced' })

    expect(clear).toHaveBeenCalledExactlyOnceWith(SESSION, { id: 'goal-1', revision: 7 })
    expect(create).toHaveBeenCalledTimes(2)
  })

  it('replaces a blocked goal the same way', async () => {
    const { remote, clear } = bench({
      create: [refuse('gateway/internal', 'goal "goal-1" already exists with phase "blocked"'), ok({ ref: REF })],
      get: ok({ id: 'goal-1', revision: 4, phase: 'blocked', activation: 'disarmed' }),
    })

    await expect(setPlanAsGoal(remote, SESSION, PLAN, DOC_REF, POINTER)).resolves.toMatchObject({ kind: 'replaced' })

    expect(clear).toHaveBeenCalledWith(SESSION, { id: 'goal-1', revision: 4 })
  })

  it('never clears the current goal for a gateway refusal that is not a conflict', async () => {
    const { remote, create, get, clear } = bench({
      create: [refuse('gateway/internal', 'goal "goal-1" owner agent is not live')],
    })

    await expect(setPlanAsGoal(remote, SESSION, PLAN, DOC_REF, POINTER)).resolves.toEqual({
      kind: 'failed',
      message: 'goal "goal-1" owner agent is not live',
    })

    expect(create).toHaveBeenCalledOnce()
    expect(get).not.toHaveBeenCalled()
    expect(clear).not.toHaveBeenCalled()
  })

  it('turns a rejected create into a failed handoff instead of throwing', async () => {
    const remote: GoalRemote = {
      create: (async () => { throw new Error('gateway/internal: connection lost') }) as unknown as GoalRemote['create'],
      get: vi.fn() as unknown as GoalRemote['get'],
      clear: vi.fn() as unknown as GoalRemote['clear'],
    }

    await expect(setPlanAsGoal(remote, SESSION, PLAN, DOC_REF, POINTER)).resolves.toEqual({
      kind: 'failed',
      message: 'connection lost',
    })
  })

  it('reports a rejected read without clearing anything', async () => {
    const clear = vi.fn()
    const remote: GoalRemote = {
      create: (async () => refuse('GOAL_ALREADY_EXISTS')) as unknown as GoalRemote['create'],
      get: (async () => { throw new Error('read exploded') }) as unknown as GoalRemote['get'],
      clear: clear as unknown as GoalRemote['clear'],
    }

    await expect(setPlanAsGoal(remote, SESSION, PLAN, DOC_REF, POINTER)).resolves.toEqual({ kind: 'failed', message: 'read exploded' })

    expect(clear).not.toHaveBeenCalled()
  })

  it('reports a rejected clear without retrying the create', async () => {
    const create = vi.fn(async () => refuse('GOAL_ALREADY_EXISTS')) as unknown as GoalRemote['create']
    const remote: GoalRemote = {
      create,
      get: (async () => ok({ id: 'goal-1', revision: 2, phase: 'blocked', activation: 'disarmed' })) as unknown as GoalRemote['get'],
      clear: (async () => { throw new Error('clear exploded') }) as unknown as GoalRemote['clear'],
    }

    await expect(setPlanAsGoal(remote, SESSION, PLAN, DOC_REF, POINTER)).resolves.toEqual({ kind: 'failed', message: 'clear exploded' })

    expect(create).toHaveBeenCalledOnce()
  })

  // The body-in-objective shape was rejected once before: the round driver
  // re-injects the objective into every round, so a long plan is re-billed each
  // round and eventually hits a model-side length limit.
  it('never carries the plan body, and bounds the objective', () => {
    const objective = goalObjectiveFor(SESSION, DOC_REF, PLAN, POINTER)
    expect(objective).not.toContain('# Ship it')
    expect(objective).not.toContain('1. build')
    expect(objective.length).toBeLessThanOrEqual(GOAL_OBJECTIVE_LIMIT)
    // No address line: the model cannot resolve it, and the objective already
    // names a file it can open.
    expect(objective).not.toContain('dsh-resource://')
  })

  it('keeps a pointer objective well under the cap', () => {
    const objective = goalObjectiveFor(SESSION, DOC_REF, PLAN, {
      readable: true, seq: 42, path: '.dsh/plan/plan_20261213-220000_10f08570.md',
    })
    // Three lines of instruction, no cross-reference tail.
    expect(objective.length).toBeLessThanOrEqual(400)
  })

  it('still builds the deprecated address for callers that want it', () => {
    expect(planDocumentAddress(SESSION, DOC_REF)).toBe('dsh-resource://plan-review/session-1/plan-1')
    expect(planDocumentAddress(SESSION, { callId: 'call/ 1', requestKey: 'plan-1' }))
      .toBe('dsh-resource://plan/session-1/call%2F%201')
  })

  it('names the exact read the model should perform when the Host resolved a seq', () => {
    const objective = goalObjectiveFor(SESSION, DOC_REF, PLAN, POINTER)
    expect(objective).toContain(`读取完整计划：session_event_read(session_id="${SESSION}", seq=${POINTER.seq})`)
    expect(objective).not.toContain('session_event_search')
    // The single-step shape stays a single line, not a numbered list.
    expect(objective).not.toContain('两步')
  })

  // The pointer shape is one call. The fallback is deliberately NOT a search
  // instruction: `session_event_search` isolates behind a service this plugin
  // cannot see and times out on a large session, so the body rides instead —
  // bounded, and only when the log really could not name the call.
  it('embeds the plan body when the Host could not resolve a seq', () => {
    const objective = goalObjectiveFor(SESSION, DOC_REF, PLAN, NO_POINTER)
    expect(objective).toContain('下面是本次已批准计划的正文')
    expect(objective).toContain('# Ship it')
    expect(objective).toContain('1. build')
    expect(objective).not.toContain('session_event_search')
    expect(objective.length).toBeLessThanOrEqual(PLAN_BODY_FALLBACK_LIMIT + 400)
  })

  it('takes the body path when a pointer is readable but carries no seq', () => {
    const objective = goalObjectiveFor(SESSION, DOC_REF, PLAN, { readable: true })
    expect(objective).toContain('# Ship it')
    expect(objective).not.toContain('session_event_read')
  })

  it('clips a plan longer than the body budget and names where the rest lives', () => {
    const long = 'z'.repeat(PLAN_BODY_FALLBACK_LIMIT * 2)
    const objective = goalObjectiveFor(SESSION, DOC_REF, long, NO_POINTER)
    expect(objective).toContain('exit_plan_mode')
    expect(objective).toContain('plan 参数')
    expect(objective).toContain('z'.repeat(PLAN_BODY_FALLBACK_LIMIT))
    expect(objective.length).toBeLessThan(PLAN_BODY_FALLBACK_LIMIT + 1000)
  })


  it('names the written document, with the log read as its fallback', () => {
    const objective = goalObjectiveFor(SESSION, DOC_REF, PLAN, { readable: true, seq: 42, path: '.dsh/plan/plan_20261213-185500_abcdef12.md' })
    expect(objective).toContain('读取完整计划：read(file_path=".dsh/plan/plan_20261213-185500_abcdef12.md")')
    // The seq stays as the fallback for a document that was deleted by hand.
    expect(objective).toContain('session_event_read(session_id="session-1", seq=42)')
    expect(objective).not.toContain('session_event_search')
    expect(objective).not.toContain('# Ship it')
    expect(objective.length).toBeLessThanOrEqual(GOAL_OBJECTIVE_LIMIT)
  })

  it('names only the document when no seq came back with it', () => {
    const objective = goalObjectiveFor(SESSION, DOC_REF, PLAN, { readable: true, path: '.dsh/plan/plan_20261213-185500_abcdef12.md' })
    expect(objective).toContain('read(file_path=')
    expect(objective).not.toContain('session_event_read')
  })

  it('ignores an unsafe path and keeps the log pointer', () => {
    const objective = goalObjectiveFor(SESSION, DOC_REF, PLAN, { readable: true, seq: 42, path: '../escape.md' })
    expect(objective).toContain('session_event_read(session_id="session-1", seq=42)')
    expect(objective).not.toContain('read(file_path=')
  })

  it('stays within the objective budget with a maximal path and title', () => {
    const path = '.dsh/plan/' + 'a'.repeat(PLAN_PATH_LIMIT - '.dsh/plan/'.length - '.md'.length) + '.md'
    expect(path).toHaveLength(PLAN_PATH_LIMIT)
    const objective = goalObjectiveFor(SESSION, DOC_REF, `# ${'x'.repeat(PLAN_TITLE_LIMIT)}`, { readable: true, seq: 42, path })
    expect(objective.length).toBeLessThanOrEqual(GOAL_OBJECTIVE_LIMIT)
    expect(objective).toContain(`read(file_path="${path}")`)
  })

  it('stays within the objective budget even with a maximal title', () => {
    // The title is the only variable part of any length, so a plan whose title
    // hits PLAN_TITLE_LIMIT is the worst case the cap has to hold for.
    const huge = `# ${'x'.repeat(PLAN_TITLE_LIMIT)}`
    const objective = goalObjectiveFor(SESSION, DOC_REF, huge, POINTER)
    expect(objective.length).toBeLessThanOrEqual(GOAL_OBJECTIVE_LIMIT)
    // The read instruction must survive intact: clipping it would leave the
    // model without anything it can act on.
    expect(objective).toContain(`session_event_read(session_id="${SESSION}", seq=${POINTER.seq})`)
  })
})


describe('planPathOf', () => {
  it('accepts a project-relative document path', () => {
    expect(planPathOf({ readable: true, seq: 1, path: '.dsh/plan/plan_20261213-185500_abcdef12.md' }))
      .toBe('.dsh/plan/plan_20261213-185500_abcdef12.md')
  })

  it('refuses anything that would rewrite the instruction', () => {
    expect(planPathOf({ readable: true, path: '.dsh/plan/../secrets.md' })).toBeUndefined()
    expect(planPathOf({ readable: true, path: '.dsh/plan/a".md' })).toBeUndefined()
    expect(planPathOf({ readable: true, path: '.dsh/plan/a\nb.md' })).toBeUndefined()
    expect(planPathOf({ readable: true, path: 'src/plan.md' })).toBeUndefined()
    expect(planPathOf({ readable: true, path: '' })).toBeUndefined()
    expect(planPathOf({ readable: true, path: '.dsh/plan/' + 'a'.repeat(PLAN_PATH_LIMIT) + '.md' })).toBeUndefined()
  })
})
describe('planBodyFor', () => {
  it('carries a short plan whole, trimmed', () => {
    expect(planBodyFor('  # Ship it\n\n1. build  ')).toBe('# Ship it\n\n1. build')
  })

  it('clips a long plan to the budget and names where the rest lives', () => {
    const long = 'q'.repeat(PLAN_BODY_FALLBACK_LIMIT + 250)
    const body = planBodyFor(long)
    expect(body.startsWith('q'.repeat(PLAN_BODY_FALLBACK_LIMIT))).toBe(true)
    expect(body).toContain('exit_plan_mode')
    expect(body.length).toBeLessThan(PLAN_BODY_FALLBACK_LIMIT + 200)
  })
})

describe('planTitleOf', () => {
  it('uses the first non-blank line and strips markdown decoration', () => {
    expect(planTitleOf(PLAN)).toBe(TITLE)
    expect(planTitleOf('\n\n## Ship it now\n\nbody')).toBe('Ship it now')
    expect(planTitleOf('* **bold** title')).toBe('bold title')
  })

  it('answers nothing when the plan has no text at all', () => {
    expect(planTitleOf('   \n\n  ')).toBe('')
  })

  it('clips a very long first line', () => {
    expect(planTitleOf('y'.repeat(PLAN_TITLE_LIMIT + 40))).toHaveLength(PLAN_TITLE_LIMIT)
  })
})

describe('setPlanAsGoal when the current goal vanishes before the read', () => {
  it('creates again instead of reporting a read it never needed', async () => {
    const { remote, create, clear } = bench({
      create: [refuse('GOAL_ALREADY_EXISTS'), ok({ ref: REF })],
      get: ok(null),
    })

    await expect(setPlanAsGoal(remote, SESSION, PLAN, DOC_REF, POINTER)).resolves.toEqual({ kind: 'created', ref: REF })

    expect(clear).not.toHaveBeenCalled()
    expect(create).toHaveBeenCalledTimes(2)
  })
})

describe('clearArmedGoal', () => {
  it('drops the goal this card armed', async () => {
    const { remote, clear } = bench()

    await expect(clearArmedGoal(remote, SESSION, REF)).resolves.toBe(true)

    expect(clear).toHaveBeenCalledExactlyOnceWith(SESSION, { id: REF.id, revision: REF.revision })
  })
  it('does nothing when there is no goal remote or no ref to drop', async () => {
    const { remote, clear } = bench()

    await expect(clearArmedGoal(undefined, SESSION, REF)).resolves.toBe(false)
    await expect(clearArmedGoal(remote, SESSION, undefined)).resolves.toBe(false)

    expect(clear).not.toHaveBeenCalled()
  })
  it('reports a refused clear without throwing', async () => {
    const { remote } = bench({ clear: refuse('GOAL_STALE_REVISION', 'someone else edited') })

    await expect(clearArmedGoal(remote, SESSION, REF)).resolves.toBe(false)
  })
})
