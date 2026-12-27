/**
 * Hand a reviewed plan to the Host's goal domain before its review is answered.
 *
 * Goal state is owned by `@deepseek-ai/dsh-goal`: this module only drives the
 * released client remote (`ctx.remote.goals`), keeps no goal state of its own,
 * and never schedules continuation — `dsh-goal-round-driver` owns that. The
 * shape below mirrors the published remote face structurally so the plugin
 * neither imports generated client modules nor hard-requires the goal package
 * in a deployment that does not mount it.
 *
 * Goal creation is deliberately outside DSH's own goal surface ("Goal creation
 * remains outside this package"), so the published `remote.goals.create` is the
 * one seam this feature relies on; if a future Host drops it, the capability
 * reports `unsupported` instead of guessing another path.
 */

// Type-only: the pointer shape lives with the Host resolver, and a value import
// here would drag Host-only code into the client bundle.
import type { PlanEventPointer } from '../plan-pointer.js'

/** Compare-and-set identity of the current goal; carried by every live view. */
export interface GoalRef {
  readonly id: string
  readonly revision: number
}

/** Detached live view a client reads back from the goal remote. */
export interface GoalView extends GoalRef {
  readonly phase: 'active' | 'paused' | 'blocked' | 'complete'
  readonly activation: 'armed' | 'disarmed'
}

/** Envelope every generated remote method resolves to on the wire. */
export type GoalRemoteResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: { readonly code: string; readonly message: string } }

/** The released `ctx.remote.goals` surface this feature uses. */
export interface GoalRemote {
  /** Create and arm a goal for the session's live Agent. */
  create(sessionId: string, request: { readonly objective: string }): Promise<GoalRemoteResult<{ readonly ref: GoalRef }>>
  /** Current goal for the session, absent before the first create and after a clear. */
  get(sessionId: string): Promise<GoalRemoteResult<GoalView | null | undefined>>
  /** Remove the current goal; its history stays in the session log. */
  clear(sessionId: string, ref: GoalRef): Promise<GoalRemoteResult<unknown>>
}

/** Outcome of setting a plan as the session's goal. */
export type GoalHandoff =
  | { readonly kind: 'created'; readonly ref?: GoalRef }
  | { readonly kind: 'replaced'; readonly ref?: GoalRef }
  /** The deployment mounts no goal service; the caller must not proceed. */
  | { readonly kind: 'unsupported' }
  | { readonly kind: 'failed'; readonly code?: string; readonly message: string }

/**
 * Strip the gateway's transport prefix from a Host message.
 *
 * The goal service throws `GoalError`, and the RPC gateway relays a thrown
 * error as `code: "gateway/internal"` with the original text still in
 * `message`. Showing `gateway/internal: goal "…" already exists…` to a human
 * buries the only sentence that matters, so the prefix is removed here.
 */
function normalizeHostMessage(message: string): string {
  return message.replace(/^\s*gateway\/[a-z0-9-]+\s*:\s*/i, '').trim()
}

/**
 * Whether a refused goal call means "this session already has a goal".
 *
 * Two shapes reach here. A Host that returns the domain code says
 * `GOAL_ALREADY_EXISTS`; the gateway instead relays the thrown `GoalError` as
 * `gateway/internal` and keeps only the text, so the message itself has to be
 * recognised. The domain code is checked first and the text only decides the
 * message shape the Host is known to produce — a refusal for any other reason
 * must never clear the user's current goal.
 */
function isAlreadyExistsError(error: { readonly code: string, readonly message: string }): boolean {
  if (error.code === 'GOAL_ALREADY_EXISTS') return true
  return /already exists with phase/i.test(error.message)
}

/** Codes that describe the transport, not the goal domain. */
function isTransportCode(code: string): boolean {
  return code === 'GOAL_TRANSPORT' || code.startsWith('gateway/')
}

function failure<T>(result: GoalRemoteResult<T>, fallback: string): { code?: string, message: string } {
  if (result.ok) return { message: fallback }
  const { code, message } = result.error
  const text = normalizeHostMessage(message)
  const wording = text === '' ? fallback : text
  // A transport code says nothing a human can act on; keep it out of the card.
  return isTransportCode(code) ? { message: wording } : { code, message: wording }
}

/**
 * Run one remote call, turning a rejected promise into a refused envelope.
 *
 * Generated remotes normally resolve `{ ok: false }`, but a transport failure
 * (or an older Host that rejects instead of answering) must not escape as an
 * unhandled rejection: the card would lose its error state and the plan would
 * stay pending with no explanation.
 */
async function guarded<T>(
  call: () => Promise<GoalRemoteResult<T>>,
  fallback: string,
): Promise<GoalRemoteResult<T>> {
  try {
    return await call()
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error)
    const text = normalizeHostMessage(raw)
    return { ok: false, error: { code: 'GOAL_TRANSPORT', message: text === '' ? fallback : text } }
  }
}

/** Identity of the plan document under review, for its durable address. */
export interface PlanDocumentRef {
  /** Logged tool invocation that owns the plan; absent while only the review is pending. */
  readonly callId?: string
  /** Browser-unique pending request identity (the review card's key). */
  readonly requestKey: string
}

/**
 * Address the plan document exactly as the official opener does.
 *
 * @deprecated Since 0.13.2 the goal objective no longer carries this address: a
 * `dsh-resource://` plan address is resolved by the browser (ui-plan pages the
 * session log client-side), so the model could never read it, and the objective
 * already names a project file it can open. Kept for one release for callers that
 * build the address themselves; removed next minor.
 *
 * @param sessionId - the session that owns the review.
 * @param ref - logged call identity plus the pending request key.
 * @returns The plan resource address.
 */
export function planDocumentAddress(sessionId: string, ref: PlanDocumentRef): string {
  const encode = encodeURIComponent
  return ref.callId === undefined
    ? `dsh-resource://plan-review/${encode(sessionId)}/${encode(ref.requestKey)}`
    : `dsh-resource://plan/${encode(sessionId)}/${encode(ref.callId)}`
}

/**
 * Cap on the objective one reviewed plan produces.
 *
 * The objective is re-injected into every goal round by the round driver, so it
 * carries a title and a pointer, never the plan's body: a body would be re-billed
 * on each round and would eventually hit a model-side length limit. The cap is
 * a safety net for the pointer text itself, not a place to fit more prose.
 */
export const GOAL_OBJECTIVE_LIMIT = 600

/** Longest plan title an objective carries. */
export const PLAN_TITLE_LIMIT = 120

/**
 * Longest plan body an objective carries when the log pointer is unavailable.
 *
 * The round driver re-injects the objective every round, so this is a ceiling on
 * per-round cost, not a reading limit: the truncation note names the argument that
 * still holds the whole plan, so the model can ask for the rest instead of
 * summarising a fragment.
 */
export const PLAN_BODY_FALLBACK_LIMIT = 4000

/** Longest project-relative document path an objective carries. */
export const PLAN_PATH_LIMIT = 120

/**
 * The project-relative document path, when it is safe to name in an objective.
 *
 * The path is validated rather than trusted: it travels into an instruction the
 * model executes, so a quote, a newline or a traversal segment would rewrite that
 * instruction. Anything unexpected drops the path and leaves the log pointer.
 * @param pointer - what the Host resolved.
 * @returns the path to name, or undefined.
 */
export function planPathOf(pointer: PlanEventPointer): string | undefined {
  const path = pointer.path
  if (typeof path !== 'string') return undefined
  const trimmed = path.trim()
  if (trimmed === '' || trimmed.length > PLAN_PATH_LIMIT) return undefined
  if (!trimmed.startsWith('.dsh/plan/')) return undefined
  if (trimmed.includes('..') || /["'\n\r]/.test(trimmed)) return undefined
  return trimmed
}

/**
 * The plan body an unreadable-pointer objective carries.
 *
 * @param plan - the reviewed plan markdown.
 * @returns the whole plan within {@link PLAN_BODY_FALLBACK_LIMIT}, or its head plus
 * a note naming where the rest still lives.
 */
export function planBodyFor(plan: string): string {
  const body = plan.trim()
  if (body.length <= PLAN_BODY_FALLBACK_LIMIT) return body
  return [
    body.slice(0, PLAN_BODY_FALLBACK_LIMIT),
    '',
    `…（正文超过 ${PLAN_BODY_FALLBACK_LIMIT} 字符，其余部分在最后一次 exit_plan_mode 的 plan 参数里）`,
  ].join('\n')
}

/**
 * The plan's title: its first non-blank line with markdown decoration removed.
 *
 * The objective needs a handle a human recognises without carrying the body,
 * which is the part the round driver would otherwise re-bill every round.
 * @param plan - the reviewed plan markdown.
 * @returns the title clipped to {@link PLAN_TITLE_LIMIT}; '' when no line has text.
 */
export function planTitleOf(plan: string): string {
  const line = plan.split('\n').find(candidate => candidate.trim() !== '') ?? ''
  return line
    .trim()
    .replace(/^[#>*\-+]+\s*/, '')
    .replace(/[`*_]/g, '')
    .trim()
    .slice(0, PLAN_TITLE_LIMIT)
}

/**
 * Build the goal objective for a reviewed plan.
 *
 * The objective names the plan and tells the model how to read it. Three shapes,
 * in order of preference: the project document written at arming time, the logged
 * plan call as a `session_event_read` fallback, and only when neither can be
 * proved the plan body itself (bounded). Two earlier shapes are deliberately not
 * used: a `dsh-resource://plan/...` address is resolved by the browser (ui-plan
 * pages the session log client-side), so the model could not read it at all; and
 * an unbounded body is re-injected into every goal round and re-billed per round.
 * @param sessionId - the session that owns the review.
 * @param ref - logged call identity plus the pending request key.
 * @param plan - the reviewed plan markdown (validated non-empty by the caller).
 * @param pointer - whether the logged plan can be read back, and at which seq.
 * @returns A bounded objective naming the plan and how to read it.
 */
export function goalObjectiveFor(
  sessionId: string,
  // Retained for call-site compatibility; the objective no longer carries a
  // resource address, so nothing here reads it. Dropped next minor.
  _ref: PlanDocumentRef,
  plan: string,
  pointer: PlanEventPointer,
): string {
  const title = planTitleOf(plan)
  // The readable shape is one call. The fallback is NOT a search instruction:
  // `session_event_search` sits behind a service this plugin cannot see and
  // times out on a large session, so with no proved seq the body travels —
  // bounded by `planBodyFor`, and only then.
  const document = planPathOf(pointer)
  const read = document !== undefined
    ? [
        // The document is the primary pointer: a file the model can open, the
        // user can edit, and another session in this project can read.
        `读取完整计划：read(file_path="${document}")`,
        ...(pointer.readable && pointer.seq !== undefined
          ? [`（若该文件不存在，改读 session_event_read(session_id="${sessionId}", seq=${pointer.seq})）`]
          : []),
      ]
    : pointer.readable && pointer.seq !== undefined
      ? [`读取完整计划：session_event_read(session_id="${sessionId}", seq=${pointer.seq})`]
      : [
          // No pointer at all: the log read could not locate the call and the
          // document could not be written. A search instruction is not a way out
          // (`session_event_search` times out on a large session), so the body
          // travels instead, bounded.
          '下面是本次已批准计划的正文（会话日志里定位不到工具调用，故直接内嵌）：',
          '',
          planBodyFor(plan),
        ]
  const head = [
    '持续推进本次会话里已批准的计划直到完成。',
    '',
    ...(title === '' ? [] : [`计划标题：${title}`]),
    ...read,
  ]
  // Bounded by construction (the title by PLAN_TITLE_LIMIT, the read line by its
  // own literal shape), so GOAL_OBJECTIVE_LIMIT is an asserted ceiling, not a
  // runtime truncation: clipping the read instruction would break the one thing
  // the model has to act on. The body shape is bounded by
  // PLAN_BODY_FALLBACK_LIMIT instead, because it is the round driver that re-sends
  // it. No resource address: a `dsh-resource://plan/...` address is resolved by
  // the browser, so the model could not read it, and the objective already names a
  // file the model can open.
  return head.join('\n')
}

/**
 * Make this plan the session's armed goal, replacing any unfinished goal.
 *
 * The objective names the plan and points at the logged call (see
 * {@link goalObjectiveFor}), because both earlier shapes failed: a
 * `dsh-resource://plan/...` address is browser-resolved and unreadable by the
 * model, while the plan's whole body is re-injected into every goal round.
 *
 * Ordering mirrors the card's own commit-then-answer rule: a refusal here keeps
 * the Plan pending instead of approving work that no goal tracks. The replace
 * path clears rather than edits so a new plan receives a fresh round budget —
 * `edit` would inherit the rounds the previous goal already spent.
 *
 * @param remote - the released goal remote, absent when no goal package is mounted.
 * @param sessionId - the session that owns both the review and the goal.
 * @param plan - the plan markdown under review (validated non-empty).
 * @param ref - the plan document identity used for its address.
 * @param pointer - whether the logged plan can be read back, and at which seq.
 * @returns Whether the goal now tracks this plan, or why it does not.
 */
export async function setPlanAsGoal(
  remote: GoalRemote | undefined,
  sessionId: string,
  plan: string,
  ref: PlanDocumentRef,
  pointer: PlanEventPointer,
): Promise<GoalHandoff> {
  if (remote === undefined) return { kind: 'unsupported' }
  if (plan.trim() === '') {
    return { kind: 'failed', code: 'GOAL_INVALID_OBJECTIVE', message: 'goal objective must be a non-empty string' }
  }
  const objective = goalObjectiveFor(sessionId, ref, plan, pointer)

  const created = await guarded(() => remote.create(sessionId, { objective }), 'the goal could not be created')
  if (created.ok) return { kind: 'created', ...(created.value?.ref === undefined ? {} : { ref: created.value.ref }) }
  if (!isAlreadyExistsError(created.error)) return { kind: 'failed', ...failure(created, 'the goal could not be created') }

  // A goal already tracks this session: replace it with a fresh one. This runs
  // for every phase a create refuses (active, paused, blocked), which is the
  // behaviour the card's "set this plan as the goal" button promises.
  const current = await guarded(() => remote.get(sessionId), 'the current goal could not be read for replacement')
  if (!current.ok) {
    return { kind: 'failed', ...failure(current, 'the current goal could not be read for replacement') }
  }
  const live = current.value
  if (live === undefined || live === null) {
    // The goal vanished between the refusal and this read (another window
    // cleared it). Creating again is the only correct step: reporting "the
    // current goal could not be read" would refuse work nobody refused.
    const again = await guarded(() => remote.create(sessionId, { objective }), 'the goal could not be created')
    if (again.ok) return { kind: 'created', ...(again.value?.ref === undefined ? {} : { ref: again.value.ref }) }
    return { kind: 'failed', ...failure(again, 'the goal could not be created') }
  }
  const cleared = await guarded(
    () => remote.clear(sessionId, { id: live.id, revision: live.revision }),
    'the current goal could not be cleared',
  )
  if (!cleared.ok) return { kind: 'failed', ...failure(cleared, 'the current goal could not be cleared') }

  const retry = await guarded(() => remote.create(sessionId, { objective }), 'the goal could not be created')
  if (retry.ok) return { kind: 'replaced', ...(retry.value?.ref === undefined ? {} : { ref: retry.value.ref }) }
  return { kind: 'failed', ...failure(retry, 'the goal could not be created') }
}

/**
 * Drop a goal this card armed, when the answer it was armed for never landed.
 *
 * The order (arm, then answer) is what keeps a refused approval from leaving
 * unapproved work tracked. The reverse case exists too: the goal was armed and
 * the answer was refused terminally (another client already settled the review),
 * and the armed goal would keep driving a plan nobody approved. Best effort —
 * the refusal itself is what the human needs to see.
 * @param remote - the released goal remote, absent when no goal package is mounted.
 * @param sessionId - the session that owns the goal.
 * @param ref - the goal identity returned by {@link setPlanAsGoal}.
 * @returns whether the goal was dropped.
 */
export async function clearArmedGoal(
  remote: GoalRemote | undefined,
  sessionId: string,
  ref: GoalRef | undefined,
): Promise<boolean> {
  if (remote === undefined || ref === undefined) return false
  const cleared = await guarded(
    () => remote.clear(sessionId, { id: ref.id, revision: ref.revision }),
    'the goal could not be cleared',
  )
  return cleared.ok
}
