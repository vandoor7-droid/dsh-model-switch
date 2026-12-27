import { describe, expect, it, beforeEach } from 'vitest'
import {
  APPROVED_TEXT, DECISION_DELIVERY_TIMEOUT_MS, PENDING_ACK, PLAN_REVIEW_PENDING, PENDING_NOTICE_TEXT, REJECTED_PREFIX,
  installPlanReviewRetention, isPlanReviewRequest, resetPlanReviewRetentionStatus,
  reviewAnswer, failureLabel, planReviewRetentionStatus, PLAN_REVIEW_HISTORY_LIMIT,
} from '../src/plan-review-retention.ts'

const tick = async () => { for (let i = 0; i < 8; i++) await Promise.resolve() }
function deferred<T>() { let resolve!: (v: T) => void; let reject!: (e: unknown) => void; const promise = new Promise<T>((a, b) => { resolve = a; reject = b }); return { promise, resolve, reject } }

function bench(options?: { decisionDeliveryTimeoutMs?: number }) {
  const listeners = new Map<string, Function[]>()
  const setCalls: boolean[] = []
  let effects: Function[] = []
  const ctx: any = {
    logger: { debug() {}, info() {}, warn() {} },
    on(event: string, fn: Function) { const a = listeners.get(event) ?? []; a.push(fn); listeners.set(event, a); return () => { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1) } },
    get(name: string) { return name === 'planMode' ? { set: (_a: unknown, active: boolean) => { setCalls.push(active); return active ? 'queued' : 'committed' } } : undefined },
    effect(fn: Function) { effects.push(fn) },
  }
  const dispose = installPlanReviewRetention(ctx, options)
  return { ctx, listeners, setCalls, dispose, effects }
}
function fixture(benches: ReturnType<typeof bench>, raw?: any) {
  const answer = deferred<any>()
  let requestCount = 0
  const agent: any = { status: 'idle', session: { id: 'session-a' }, sent: [] as any[], steer(m: any) { this.sent.push(['steer', m]) }, followup(m: any) { this.sent.push(['followup', m]) } }
  const exec: any = { name: 'exit_plan_mode', parent: { token: 'outer' }, callId: 'sub-1', signal: new AbortController().signal, agent, arguments: { plan: '# SECRET PLAN BODY' } }
  const request = () => ({ agent, questions: [{ id: 'plan-review', intent: { kind: 'plan-review', approve: 'Approve', callId: 'sub-1' }, detail: '# SECRET PLAN BODY' }] })
  const supplied = Array.isArray(raw) ? raw : raw === 'approve' ? { answers: [{ id: 'plan-review', selected: ['Approve'] }] } : raw === 'reject' ? { answers: [{ id: 'plan-review', selected: ['Keep planning'], custom: 'PRIVATE FEEDBACK' }] } : raw === 'dismiss' ? { answers: [] } : raw
  const original = async () => {
    requestCount++
    const hook = benches.listeners.get('user-questions/request')![0]
    const got = await hook(request(), async () => answer.promise)
    if (raw === 'dismiss' || got?.answers?.[0]?.selected?.[0] !== 'Approve') return { isError: true, error: { message: 'PLAN_REVISION_REQUESTED' }, value: { approved: false } }
    return { isError: false, value: { approved: true }, content: [{ type: 'text', text: 'Plan approved' }] }
  }
  return { answer, requestCount: () => requestCount, agent, exec, original, request, supplied }
}
async function accept(benches: ReturnType<typeof bench>, exec: any, raw: any, downstream?: any) { return benches.listeners.get('tools/post-execute')![0](exec, raw, async () => (downstream ?? { kind: 'accept' })) }
async function preStep(benches: ReturnType<typeof bench>, agent: any) { return benches.listeners.get('agent/pre-step')![0]({ agent }, async () => ({ kind: 'enter', messages: [] })) }

describe('plan-review retention (public around-wrapper state machine)', () => {
  beforeEach(() => resetPlanReviewRetentionStatus())

  it('reads a verdict the way the official plan mode does, keeping typed feedback', () => {
    expect(reviewAnswer({ answers: [{ id: 'plan-review', selected: ['Approve'] }] })).toEqual({ verdict: 'approved', feedback: '' })
    expect(reviewAnswer({ answers: [{ id: 'plan-review', selected: ['Approve'], custom: 'x' }] })).toEqual({ verdict: 'rejected', feedback: 'x' })
    // The reported freeze: feedback alone, no selected label at all.
    expect(reviewAnswer({ answers: [{ id: 'plan-review', selected: [], custom: 'it is wrong' }] })).toEqual({ verdict: 'rejected', feedback: 'it is wrong' })
    expect(reviewAnswer({ answers: [] })).toEqual({ verdict: 'rejected', feedback: '' })
    expect(reviewAnswer(undefined)).toEqual({ verdict: 'rejected', feedback: '' })
    expect(reviewAnswer({ answers: [{ id: 'plan-review', selected: ['Keep planning'] }] })).toEqual({ verdict: 'rejected', feedback: '' })
  })
  it('reads the approve label from the request instead of assuming the official copy', () => {
    expect(reviewAnswer({ answers: [{ id: 'plan-review', selected: ['Approve plan'] }] }, 'Approve plan')).toEqual({ verdict: 'approved', feedback: '' })
    expect(reviewAnswer({ answers: [{ id: 'plan-review', selected: ['Approve'] }] }, 'Approve plan')).toEqual({ verdict: 'rejected', feedback: '' })
  })
  it('labels a failure without its free-form text', () => {
    expect(failureLabel({ code: 'PLAN_REVISION_REQUESTED', name: 'PlanModeError', message: 'feedback: PRIVATE' })).toBe('PlanModeError/PLAN_REVISION_REQUESTED')
    expect(failureLabel({ info: { name: 'PlanReviewPendingError', code: PLAN_REVIEW_PENDING } })).toBe('PlanReviewPendingError/PLAN_REVIEW_PENDING')
    expect(failureLabel(new TypeError('late frozen execution cleanup'))).toBe('TypeError')
    expect(failureLabel(undefined)).toBe('error')
  })
  it('returns a pending acknowledgement while the original official ask stays alive, then injects context once', async () => {
    const b = bench(); const f = fixture(b, 'approve')
    const running = b.listeners.get('tools/execute')![0](f.exec, f.original)
    await tick(); const raw = await running
    expect(raw).toEqual({ isError: false, value: { approved: false } })
    const post = await accept(b, f.exec, raw)
    expect(post.content).toEqual([{ type: 'text', text: PENDING_ACK }])
    expect(f.answer.promise).toBeDefined(); expect(f.agent.sent).toEqual([]); expect(b.setCalls).toEqual([])
    const first = await preStep(b, f.agent); expect(first.messages.at(-1).content[0].text).toBe(PENDING_NOTICE_TEXT); expect(first.messages.at(-1).source.kind).toBe('plugin:model-switch')
    expect(JSON.stringify(planReviewRetentionStatus)).not.toContain('SECRET PLAN')
    expect((await preStep(b, f.agent)).messages).toEqual([])
    expect(planReviewRetentionStatus).toMatchObject({ active: true, pending: 1, approved: 0 })
    f.answer.resolve({ answers: [{ id: 'plan-review', selected: ['Approve'] }] })
    await tick()
    expect(b.setCalls).toEqual([false]); expect(f.agent.sent).toHaveLength(1); expect(f.agent.sent[0][0]).toBe('followup'); expect(f.agent.sent[0][1].content[0].text).toBe(APPROVED_TEXT)
    expect(planReviewRetentionStatus).toMatchObject({ pending: 0, approved: 1 })
  })
  it('keeps a downstream accept that replaced its own value instead of colliding with content', async () => {
    const b = bench(); const f = fixture(b, 'approve')
    const raw = await b.listeners.get('tools/execute')![0](f.exec, f.original); await tick()
    const replaced = { kind: 'accept', value: { approved: true } }
    expect(await accept(b, f.exec, raw, replaced)).toBe(replaced)
    expect(await accept(b, f.exec, raw)).toEqual({ kind: 'accept', content: [{ type: 'text', text: PENDING_ACK }] })
  })
  it('blocks repeated nested submissions without opening or cancelling the first review', async () => {
    const b = bench(); const f = fixture(b, 'approve'); const handler = b.listeners.get('tools/execute')![0]
    expect((await handler(f.exec, f.original)).isError).toBe(false); await tick()
    const dup = await handler({ ...f.exec, callId: 'sub-2' }, async () => { throw new Error('must not call next') })
    expect(dup.isError).toBe(true); expect(dup.error.info.code).toBe(PLAN_REVIEW_PENDING); expect(dup.content[0].text).toContain('unavailable while the user is reviewing')
    expect(f.requestCount()).toBe(1); expect(planReviewRetentionStatus).toMatchObject({ blocked: 1, pending: 1 })
    f.answer.resolve({ answers: [{ id: 'plan-review', selected: ['Approve'] }] }); await tick(); expect(planReviewRetentionStatus.pending).toBe(0)
  })
  it('keeps plan mode active on rejection and wakes a running agent with the user feedback', async () => {
    const b = bench(); const f = fixture(b, 'reject'); f.agent.status = 'running'
    await b.listeners.get('tools/execute')![0](f.exec, f.original); await tick(); f.answer.resolve({ answers: [{ id: 'plan-review', selected: ['Keep planning'], custom: 'PRIVATE FEEDBACK' }] }); await tick()
    expect(b.setCalls).toEqual([]); expect(f.agent.sent[0][0]).toBe('steer'); expect(f.agent.sent[0][1].content[0].text).toContain(REJECTED_PREFIX); expect(f.agent.sent[0][1].content[0].text).toContain('PRIVATE FEEDBACK')
    expect(planReviewRetentionStatus).toMatchObject({ rejected: 1, pending: 0 }); expect(JSON.stringify(planReviewRetentionStatus)).not.toContain('PRIVATE FEEDBACK')
  })
  it('delivers a typed rejection that carries no selected label at all', async () => {
    const b = bench(); const f = fixture(b, 'reject'); f.agent.status = 'running'
    await b.listeners.get('tools/execute')![0](f.exec, f.original); await tick()
    f.answer.resolve({ answers: [{ id: 'plan-review', selected: [], custom: 'the third step is wrong' }] }); await tick()
    expect(b.setCalls).toEqual([])
    expect(f.agent.sent).toHaveLength(1)
    expect(f.agent.sent[0][1].content[0].text).toContain('the third step is wrong')
    expect(planReviewRetentionStatus).toMatchObject({ rejected: 1, pending: 0 })
    expect(JSON.stringify(planReviewRetentionStatus)).not.toContain('the third step is wrong')
  })
  it('delivers an empty answer batch as a rejection instead of dropping it', async () => {
    const b = bench(); const f = fixture(b, 'reject'); f.agent.status = 'running'
    await b.listeners.get('tools/execute')![0](f.exec, f.original); await tick()
    f.answer.resolve({ answers: [] }); await tick()
    expect(f.agent.sent).toHaveLength(1); expect(f.agent.sent[0][1].content[0].text).toBe(REJECTED_PREFIX)
    expect(planReviewRetentionStatus).toMatchObject({ rejected: 1, pending: 0 })
  })
  it('returns the official result when the execution ends before asking, without narrating', async () => {
    const b = bench(); const f = fixture(b, 'approve')
    const early = async () => ({ isError: false, value: { approved: true }, content: [{ type: 'text', text: 'Plan approved' }] })
    const raw = await b.listeners.get('tools/execute')![0](f.exec, early)
    expect(raw.value).toEqual({ approved: true })
    expect(f.agent.sent).toEqual([])
    expect(planReviewRetentionStatus).toMatchObject({ opening: 0, approved: 0, dismissed: 0 })
  })
  it('narrates an observed decision when the official execution never settles', async () => {
    const b = bench({ decisionDeliveryTimeoutMs: 120 }); const f = fixture(b, 'reject'); f.agent.status = 'running'
    const detached = async () => {
      const hook = b.listeners.get('user-questions/request')![0]
      await hook(f.request(), async () => f.answer.promise)
      await new Promise<void>(() => {})
    }
    const raw = await b.listeners.get('tools/execute')![0](f.exec, detached)
    expect(raw).toEqual({ isError: false, value: { approved: false } })
    f.answer.resolve({ answers: [{ id: 'plan-review', selected: [], custom: 'PRIVATE FEEDBACK' }] })
    await tick()
    // The official execution is still pending; nothing has been narrated yet.
    expect(f.agent.sent).toEqual([])
    await new Promise<void>(resolve => setTimeout(resolve, 180))
    await tick()
    expect(f.agent.sent).toHaveLength(1)
    expect(f.agent.sent[0][1].content[0].text).toContain('PRIVATE FEEDBACK')
    expect(planReviewRetentionStatus.last.map(entry => entry.outcome)).toContain('decision-delivered-detached')
  })
  it('does not wake or approve on cancellation, and a later submission is accepted again', async () => {
    const b = bench(); const f = fixture(b, 'cancel')
    await b.listeners.get('tools/execute')![0](f.exec, f.original); await tick(); f.answer.reject(new Error('ASK_CANCELLED')); await tick()
    expect(f.agent.sent).toEqual([]); expect(b.setCalls).toEqual([]); expect(planReviewRetentionStatus).toMatchObject({ dismissed: 1, pending: 0 })
    const g = fixture(b, 'approve'); const raw = await b.listeners.get('tools/execute')![0](g.exec, g.original); await tick(); expect(raw.isError).toBe(false); g.answer.reject(new Error('ASK_CANCELLED')); await tick()
  })
  it('delivers an observed approval even when detached original cleanup rejects late', async () => {
    const b = bench(); const f = fixture(b, 'approve')
    const original = async () => { const hook = b.listeners.get('user-questions/request')![0]; await hook(f.request(), async () => f.answer.promise); await tick(); throw new TypeError('late frozen execution cleanup') }
    const raw = await b.listeners.get('tools/execute')![0](f.exec, original); await tick(); expect(raw.isError).toBe(false)
    f.answer.resolve({ answers: [{ id: 'plan-review', selected: ['Approve'] }] }); await tick(); await tick()
    expect(b.setCalls).toEqual([false]); expect(f.agent.sent[0][1].content[0].text).toBe(APPROVED_TEXT); expect(planReviewRetentionStatus).toMatchObject({ approved: 1, pending: 0 })
  })
  it('passes immediate official validation failures through without a pending record', async () => {
    const b = bench(); const handler = b.listeners.get('tools/execute')![0]
    const bad = { name: 'exit_plan_mode', parent: {}, callId: 'bad', signal: new AbortController().signal, agent: { session: { id: 's' }, steer() {}, followup() {} } }
    const err = { isError: true, error: { message: 'requires heading' }, content: [{ type: 'text', text: 'Error' }] }
    const out = await handler(bad, async () => err)
    expect(out).toBe(err); expect(planReviewRetentionStatus).toMatchObject({ pending: 0, opening: 0, approved: 0 })
  })
  it('passes non-nested calls untouched', async () => {
    const b = bench(); const seen = { isError: false, value: { approved: true } }
    const out = await b.listeners.get('tools/execute')![0]({ name: 'exit_plan_mode', callId: 'x', agent: {} }, async () => seen)
    expect(out).toBe(seen); expect(planReviewRetentionStatus.opening).toBe(0)
  })
  it('cancels still-live reviews on unload', async () => {
    const b = bench(); const f = fixture(b, 'approve'); let aborted = false
    const running = b.listeners.get('tools/execute')![0](f.exec, f.original)
    f.exec.signal?.addEventListener('abort', () => { aborted = true })
    await running; await tick(); b.dispose(); await tick()
    const raw = await running; expect(raw.value).toEqual({ approved: false })
    expect(aborted).toBe(true); expect(planReviewRetentionStatus.active).toBe(false)
    f.answer.reject(new Error('ASK_CANCELLED')); await tick(); expect(planReviewRetentionStatus).toMatchObject({ pending: 0, dismissed: 1 })
  })
  it('keeps diagnostics metadata-only and bounded', async () => {
    const b = bench(); for (let i = 0; i < PLAN_REVIEW_HISTORY_LIMIT + 4; i++) { const f = fixture(b, 'approve'); await b.listeners.get('tools/execute')![0](f.exec, f.original); await tick(); f.answer.reject(new Error('ASK_CANCELLED')); await tick() }
    expect(planReviewRetentionStatus.last).toHaveLength(PLAN_REVIEW_HISTORY_LIMIT); expect(planReviewRetentionStatus.dismissed).toBe(PLAN_REVIEW_HISTORY_LIMIT + 4)
  })
})
