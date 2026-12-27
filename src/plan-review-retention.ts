/*
 * Retain official plan-review cards when a nested PTC exit_plan_mode call
 * outlives its run_code program. Only public Cordis/tool seams are used.
 */
import { randomUUID } from 'node:crypto'
import type { Context } from '@deepseek-ai/cordis'

export const name = 'model-switch-plan-review'
export const inject = ['tools']

export const PLAN_REVIEW_PENDING = 'PLAN_REVIEW_PENDING'
export const DUPLICATE_MESSAGE = 'exit_plan_mode is unavailable while the user is reviewing the previously submitted plan. Do not resubmit it; wait for the user\'s approval or feedback.'
export const PENDING_ACK = 'Plan submitted to the user for review. The review is still pending; this is not an approval or a rejection. Do not call exit_plan_mode again. Wait for the approval or feedback delivered in a later message.'
export const PENDING_NOTICE_TEXT = 'The plan was submitted to the user for review and the review card is still pending. The user is reviewing it now. Do not call exit_plan_mode again or resubmit the plan while this review is pending; wait for the user\'s approval or feedback, which will arrive in a later message. Continue only read-only work that does not change the plan.'
export const APPROVED_TEXT = 'Plan approved by the user. Plan mode is exiting or has exited. Execute the approved plan starting with your next step. Do not submit that plan for review again.'
export const REJECTED_PREFIX = 'The user chose to keep planning. Plan mode remains active; revise the plan and present the revised plan for review when ready.'

/**
 * How long the retained path waits for the official execution to settle before
 * it narrates an already observed decision itself.
 *
 * A detached execution can outlive every hook that would finalize it (the
 * nested PTC program that owned the call may never settle). The decision is
 * already the user's, so it must reach the model either way; this is the bound
 * on waiting for the official path to do it.
 */
export const DECISION_DELIVERY_TIMEOUT_MS = 3000

/** The question id the official plan mode asks and answers under. */
export const REVIEW_ID = 'plan-review'

/** The approve label the official plan mode declares. */
export const DEFAULT_APPROVE_LABEL = 'Approve'

type RawAnswer = { answers?: readonly { id?: string; selected?: readonly string[]; custom?: string }[] }
type AgentLike = {
  status?: string
  session: { id?: string }
  steer(message: unknown): void
  followup(message: unknown): void
}
type ExecLike = { name?: string; parent?: unknown; agent?: AgentLike; signal?: AbortSignal; callId?: string; arguments?: unknown }
type ReviewState = 'opening' | 'pending' | 'deciding' | 'approved' | 'rejected' | 'dismissed' | 'cancelled' | 'failed'
type Review = {
  agent: AgentLike
  session: object
  parentCallId: string
  state: ReviewState
  controller: AbortController
  requested: Promise<void>
  markRequested(): void
  noticeDelivered: boolean
  /** The label this request declared as approving; read from its own intent, never guessed. */
  approveLabel: string
  /** This row already answered the model with the retained acknowledgement, so a decision must be narrated to it. */
  retained: boolean
  decision?: 'approved' | 'rejected'
  feedback?: string
  raw?: RawAnswer
  settled: boolean
}

export interface PlanReviewRetentionEntry {
  readonly at: string
  readonly sessionId: string | null
  readonly parentCallId: string
  readonly outcome: string
  readonly detail?: string
}
export const PLAN_REVIEW_HISTORY_LIMIT = 16
export const planReviewRetentionStatus = {
  active: false,
  opening: 0,
  pending: 0,
  approved: 0,
  rejected: 0,
  dismissed: 0,
  blocked: 0,
  last: [] as PlanReviewRetentionEntry[],
}
export function resetPlanReviewRetentionStatus(): void {
  planReviewRetentionStatus.active = false
  planReviewRetentionStatus.opening = 0
  planReviewRetentionStatus.pending = 0
  planReviewRetentionStatus.approved = 0
  planReviewRetentionStatus.rejected = 0
  planReviewRetentionStatus.dismissed = 0
  planReviewRetentionStatus.blocked = 0
  planReviewRetentionStatus.last = []
}

function notice(text: string, summary: string, kind = 'plugin:model-switch'): Record<string, unknown> {
  return { id: randomUUID(), role: 'user', content: [{ type: 'text', text }], source: { kind, form: 'notice', summary } }
}

/**
 * A failure label that never carries the failure's free-form text.
 *
 * The official rejection error embeds the user's own feedback in its message,
 * and this status object is published through the plugin diagnostics endpoint.
 * Only the machine-readable name and code may travel there.
 * @param value - a thrown value or an official tool error envelope.
 * @returns a short `name/code` label, or `error` when neither is present.
 */
export function failureLabel(value: unknown): string {
  const record = value !== null && typeof value === 'object' ? value as Record<string, unknown> : undefined
  const info = record?.['info']
  const infoRecord = info !== null && typeof info === 'object' ? info as Record<string, unknown> : undefined
  const name = typeof record?.['name'] === 'string' && record['name'] !== '' ? record['name'] : undefined
  const code = typeof record?.['code'] === 'string' && record['code'] !== '' ? record['code'] : undefined
  const infoName = typeof infoRecord?.['name'] === 'string' && infoRecord['name'] !== '' ? infoRecord['name'] as string : undefined
  const infoCode = typeof infoRecord?.['code'] === 'string' && infoRecord['code'] !== '' ? infoRecord['code'] as string : undefined
  const label = [name ?? infoName, code ?? infoCode].filter(item => item !== undefined).join('/')
  return label === '' ? 'error' : label
}

/** Structural compatibility with the official asking waterfall. */
export function isPlanReviewRequest(request: any, review: Pick<Review, 'agent' | 'parentCallId'>): boolean {
  if (request?.agent !== review.agent || !Array.isArray(request.questions) || request.questions.length !== 1) return false
  const question = request.questions[0]
  return question?.intent?.kind === 'plan-review' && question.intent.callId === review.parentCallId
}

/**
 * Read the review verdict exactly the way the official plan-mode execute step does.
 *
 * That rule is the contract every review UI answers under: a rejecting answer
 * arrives either as the decline label **or as free-form feedback alone**
 * (`selected: []` plus `custom`), and only one selected approve label **without**
 * any custom text approves. Requiring exactly one selected label therefore
 * dropped a typed rejection on the floor: the decision was never recorded, the
 * retained review was finalized as dismissed, and the model was never told
 * anything.
 *
 * @param raw - the answer batch the asking waterfall resolved with.
 * @param approveLabel - the label this request declared as approving.
 * @returns the verdict, with the user's feedback when they typed any.
 */
export function reviewAnswer(
  raw: RawAnswer | undefined,
  approveLabel: string = DEFAULT_APPROVE_LABEL,
): { verdict: 'approved' | 'rejected'; feedback: string } {
  const items = Array.isArray(raw?.answers) ? raw.answers.filter(item => item?.id === REVIEW_ID) : []
  const item = items.length === 1 ? items[0] : undefined
  const selected = Array.isArray(item?.selected) ? item.selected : []
  const custom = typeof item?.custom === 'string' ? item.custom : ''
  if (selected.length === 1 && selected[0] === approveLabel && item?.custom === undefined) {
    return { verdict: 'approved', feedback: '' }
  }
  return { verdict: 'rejected', feedback: custom }
}

function textResult(message: string, error = false): Record<string, unknown> {
  return error
    ? { isError: true, error: { message, info: { name: 'PlanReviewPendingError', code: PLAN_REVIEW_PENDING } }, content: [{ type: 'text', text: 'Error: ' + message }] }
    : { isError: false, value: { approved: false } }
}

/** The narration one decided review sends to the model. */
function decisionNotice(review: Review): { state: 'approved' | 'rejected'; message: Record<string, unknown> } {
  if (review.decision === 'approved') return { state: 'approved', message: notice(APPROVED_TEXT, 'Plan approved — execute the reviewed plan') }
  const feedback = review.feedback?.trim() ? ' User feedback: ' + review.feedback : ''
  return { state: 'rejected', message: notice(REJECTED_PREFIX + feedback, 'Plan review kept planning — user feedback') }
}

/** Knobs a test (or a deployment) may tighten; production uses the exported defaults. */
export interface PlanReviewRetentionOptions {
  /** Bound on waiting for the official execution to settle before narrating an observed decision. */
  decisionDeliveryTimeoutMs?: number
}

/** Install the standalone host row. Returns an idempotent disposer for tests/unload. */
export function installPlanReviewRetention(ctx: Context, options: PlanReviewRetentionOptions = {}): () => void {
  const decisionDeliveryTimeoutMs = options.decisionDeliveryTimeoutMs ?? DECISION_DELIVERY_TIMEOUT_MS
  const api = ctx as any
  const reviews = new WeakMap<object, Review>()
  const ackExecutions = new WeakSet<object>()
  const live = new Set<Review>()
  const watchdogTimers = new Set<ReturnType<typeof setTimeout>>()
  let disposed = false
  const observe = (review: Review, outcome: string, detail?: string): void => {
    const entry: PlanReviewRetentionEntry = { at: new Date().toISOString(), sessionId: review.agent.session.id ?? null, parentCallId: review.parentCallId, outcome, ...(detail === undefined ? {} : { detail: detail.slice(0, 200) }) }
    planReviewRetentionStatus.last.push(entry)
    if (planReviewRetentionStatus.last.length > PLAN_REVIEW_HISTORY_LIMIT) planReviewRetentionStatus.last.splice(0, planReviewRetentionStatus.last.length - PLAN_REVIEW_HISTORY_LIMIT)
    api.logger?.[outcome === 'duplicate-blocked' || outcome === 'failed' ? 'warn' : 'debug']?.('model-switch: plan review ' + outcome + ' (session=' + String(entry.sessionId) + ', call=' + review.parentCallId + ')' + (detail === undefined ? '' : ': ' + detail))
  }
  const wake = (review: Review, message: Record<string, unknown>): void => {
    if (review.agent.status === 'running') review.agent.steer(message)
    else review.agent.followup(message)
  }
  const settle = (review: Review, state: ReviewState): void => {
    if (review.settled) return
    review.settled = true
    live.delete(review)
    if (review.state === 'pending' || review.state === 'deciding') planReviewRetentionStatus.pending = Math.max(0, planReviewRetentionStatus.pending - 1)
    review.state = state
    if (reviews.get(review.session) === review) reviews.delete(review.session)
  }
  /**
   * Publish one already observed decision.
   *
   * Idempotent by construction: the first caller settles the review and every
   * later caller returns without counting or narrating again. Only the retained
   * path narrates, because the opening path hands the official result straight
   * back to the model — narrating there too would say it twice.
   * @param review - the review holding the decision.
   * @returns whether this call published it.
   */
  const deliver = (review: Review): boolean => {
    if (review.settled || review.decision === undefined) return false
    const { state, message } = decisionNotice(review)
    try {
      const retained = review.retained
      settle(review, state)
      planReviewRetentionStatus[state] += 1
      if (retained) wake(review, message)
      observe(review, state)
      return true
    } catch (error) {
      settle(review, 'failed')
      observe(review, 'failed', 'decision delivery failed: ' + failureLabel(error))
      return false
    }
  }
  /**
   * Narrate an observed decision the official execution never settled.
   *
   * A detached call can keep the official promise pending forever; the reply is
   * the user's either way, so this bounded fallback publishes it and records
   * that it, not the official path, delivered it.
   * @param review - the review whose decision is already recorded.
   */
  const scheduleDetachedDelivery = (review: Review): void => {
    if (disposed) return
    // The handle is read back inside its own callback, so it lives in a holder:
    // a bare `const timer` would sit in its temporal dead zone there.
    const handle: { timer?: ReturnType<typeof setTimeout> } = {}
    handle.timer = setTimeout(() => {
      if (handle.timer !== undefined) watchdogTimers.delete(handle.timer)
      if (disposed || !deliver(review)) return
      observe(review, 'decision-delivered-detached')
    }, decisionDeliveryTimeoutMs)
    handle.timer.unref?.()
    watchdogTimers.add(handle.timer)
  }

  const removeExecute = api.on('tools/execute', async (exec: ExecLike, next: () => Promise<any>) => {
    if (exec.name !== 'exit_plan_mode' || exec.parent === undefined || exec.agent === undefined) return next()
    const prior = reviews.get(exec.agent.session)
    if (prior !== undefined && (prior.state === 'opening' || prior.state === 'pending' || prior.state === 'deciding')) {
      planReviewRetentionStatus.blocked += 1
      observe(prior, 'duplicate-blocked', 'previous review is still pending')
      return textResult(DUPLICATE_MESSAGE, true)
    }
    let markRequested!: () => void
    const requested = new Promise<void>(resolve => { markRequested = resolve })
    const review: Review = { agent: exec.agent, session: exec.agent.session, parentCallId: exec.callId ?? 'unknown', state: 'opening', controller: new AbortController(), requested, markRequested, noticeDelivered: false, approveLabel: DEFAULT_APPROVE_LABEL, retained: false, settled: false }
    reviews.set(review.session, review)
    live.add(review)
    planReviewRetentionStatus.opening += 1
    const signalBefore = exec.signal
    if (signalBefore !== undefined) exec.signal = AbortSignal.any([signalBefore, review.controller.signal])
    const original = next()
    const finalizeOriginal = (result?: any, lateError?: unknown): void => {
      if (review.decision !== undefined) {
        deliver(review)
      } else if (review.state === 'opening') {
        settle(review, 'failed'); planReviewRetentionStatus.opening = Math.max(0, planReviewRetentionStatus.opening - 1); observe(review, 'failed', result?.isError ? failureLabel(result.error) : 'official execution ended before asking')
      } else if (review.state === 'pending' || review.state === 'deciding') {
        settle(review, 'dismissed'); planReviewRetentionStatus.dismissed += 1; observe(review, 'dismissed')
      } else if (lateError !== undefined) {
        observe(review, 'late-cleanup', failureLabel(lateError))
      }
    }
    original.then((result: any) => finalizeOriginal(result), (error: unknown) => finalizeOriginal(undefined, error))
    type First = { kind: 'result'; result: any } | { kind: 'error'; error: unknown } | { kind: 'asked' }
    const first: First = await Promise.race<First>([original.then((result: any): First => ({ kind: 'result', result }), (error: unknown): First => ({ kind: 'error', error })), requested.then((): First => ({ kind: 'asked' }))])
    if (first.kind === 'result') return first.result
    if (first.kind === 'error') throw first.error
    review.state = 'pending'
    // The model is answered with the acknowledgement below, so any later
    // decision has to be narrated to it instead of riding on the official result.
    review.retained = true
    planReviewRetentionStatus.opening = Math.max(0, planReviewRetentionStatus.opening - 1)
    planReviewRetentionStatus.pending += 1
    ackExecutions.add(exec)
    observe(review, 'pending')
    return { isError: false, value: { approved: false } }
  }, { prepend: true })

  const removePost = api.on('tools/post-execute', async (exec: object, _result: unknown, next: () => Promise<any>) => {
    const decision = await next()
    if (!ackExecutions.has(exec) || decision?.kind !== 'accept') return decision
    // The official pipeline refuses an accept that replaces both value and
    // content; a downstream listener that already replaced the value keeps it.
    if (Object.hasOwn(decision, 'value')) return decision
    return { ...decision, content: [{ type: 'text', text: PENDING_ACK }] }
  }, { prepend: true })

  const removeQuestions = api.on('user-questions/request', async (request: any, next: () => Promise<any>) => {
    const agent = request?.agent as AgentLike | undefined
    const review = agent === undefined ? undefined : reviews.get(agent.session)
    if (review === undefined || review.state !== 'opening' || !isPlanReviewRequest(request, review)) return next()
    const declared = request.questions[0]?.intent?.approve
    if (typeof declared === 'string' && declared !== '') review.approveLabel = declared
    review.markRequested()
    const answer = next()
    return Promise.resolve(answer).then((raw: RawAnswer) => {
      review.raw = raw
      const verdict = reviewAnswer(raw, review.approveLabel)
      if (review.state === 'opening' || review.state === 'pending' || review.state === 'deciding') {
        review.state = 'deciding'
        review.decision = verdict.verdict
        review.feedback = verdict.feedback
        if (verdict.verdict === 'approved') {
          try { api.get('planMode')?.set(agent, false) } catch (error) { observe(review, 'state-sync-failed', failureLabel(error)) }
        }
        // The official execution normally settles within the same tick. A
        // detached one may never settle, and the decision must still arrive.
        scheduleDetachedDelivery(review)
      }
      return raw
    })
  }, { prepend: true })

  const removePreStep = api.on('agent/pre-step', async (payload: any, next: () => Promise<any>) => {
    const decision = await next()
    if (decision?.kind === 'reject') return decision
    const session = payload?.agent?.session
    const review = session === undefined ? undefined : reviews.get(session)
    if (review === undefined || review.state !== 'pending' || review.noticeDelivered) return decision
    review.noticeDelivered = true
    return { ...decision, kind: decision?.kind ?? 'enter', messages: [...(Array.isArray(decision?.messages) ? decision.messages : []), notice(PENDING_NOTICE_TEXT, 'Plan pending user review')] }
  }, { prepend: true })

  const wasActive = planReviewRetentionStatus.active
  planReviewRetentionStatus.active = true
  return () => {
    if (disposed) return
    disposed = true
    for (const timer of watchdogTimers) clearTimeout(timer)
    watchdogTimers.clear()
    for (const dispose of [removeExecute, removePost, removeQuestions, removePreStep]) { try { dispose() } catch {} }
    for (const review of [...live]) { try { review.controller.abort(new Error('model-switch plan-review retention unloaded')) } catch {} }
    live.clear()
    if (!wasActive) planReviewRetentionStatus.active = false
  }
}

export function apply(ctx: Context): void {
  const dispose = installPlanReviewRetention(ctx)
  ctx.effect(() => dispose)
}
