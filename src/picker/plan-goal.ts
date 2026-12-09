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
  | { readonly kind: 'created' }
  | { readonly kind: 'replaced' }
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
 * A logged plan (`callId` present) resolves from `dsh-resource://plan/...`
 * for as long as the session log holds the call; before that the pending
 * review's own `dsh-resource://plan-review/...` address is the one that
 * opens its preview.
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
 * Cap on the plan body carried by a goal objective.
 *
 * `dsh-goal` registers no prompt section, so an objective is returned by
 * `get_goal` rather than injected into every round: the body costs tokens only
 * when the model actually reads it. The cap still exists because a pathological
 * plan would otherwise bloat every `get_goal` reply; past it the objective keeps
 * the plan's opening plus an explicit note pointing at the logged call.
 */
export const GOAL_PLAN_BODY_LIMIT = 4000

/**
 * Build the goal objective for a reviewed plan.
 *
 * The objective carries the plan's own text rather than only a resource address.
 * A `dsh-resource://plan/...` address is served by the *browser* resource provider
 * (`dsh-client-ui-plan`'s `planResourceProvider`, which pages the session log
 * client-side) and no host-side tool resolves it, so an objective built from the
 * address alone is unreadable by the model — the failure this function fixes.
 * The address stays in the text as a human-facing cross-reference.
 *
 * @param sessionId - the session that owns the review.
 * @param ref - logged call identity plus the pending request key.
 * @param plan - the reviewed plan markdown (validated non-empty by the caller).
 * @returns A self-contained objective the model can act on without any tool.
 */
export function goalObjectiveFor(sessionId: string, ref: PlanDocumentRef, plan: string): string {
  const address = planDocumentAddress(sessionId, ref)
  const body = plan.trim()
  const clipped = body.length > GOAL_PLAN_BODY_LIMIT
  const carried = clipped
    ? [body.slice(0, GOAL_PLAN_BODY_LIMIT).trimEnd(), '', TRUNCATION_NOTE].join('\n')
    : body
  return [
    '持续推进以下计划直到完成。计划正文如下，无需读取任何外部地址：',
    '',
    carried,
    '',
    `（交叉参考：${address}）`,
  ].join('\n')
}

/** Note appended when a plan exceeds {@link GOAL_PLAN_BODY_LIMIT}. */
const TRUNCATION_NOTE = '…（计划正文超长，其余部分见本次会话中 exit_plan_mode 调用提交的完整 plan 参数）'

/**
 * Make this plan the session's armed goal, replacing any unfinished goal.
 *
 * The objective carries the plan's text (see {@link goalObjectiveFor}); it used
 * to carry only a `dsh-resource://plan/...` address on the assumption that the
 * round driver resolved it, but that protocol is browser-side and unreadable by
 * the model, so goals created that way could not see their plan at all.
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
 * @returns Whether the goal now tracks this plan, or why it does not.
 */
export async function setPlanAsGoal(
  remote: GoalRemote | undefined,
  sessionId: string,
  plan: string,
  ref: PlanDocumentRef,
): Promise<GoalHandoff> {
  if (remote === undefined) return { kind: 'unsupported' }
  if (plan.trim() === '') {
    return { kind: 'failed', code: 'GOAL_INVALID_OBJECTIVE', message: 'goal objective must be a non-empty string' }
  }
  const objective = goalObjectiveFor(sessionId, ref, plan)

  const created = await guarded(() => remote.create(sessionId, { objective }), 'the goal could not be created')
  if (created.ok) return { kind: 'created' }
  if (!isAlreadyExistsError(created.error)) return { kind: 'failed', ...failure(created, 'the goal could not be created') }

  // A goal already tracks this session: replace it with a fresh one. This runs
  // for every phase a create refuses (active, paused, blocked), which is the
  // behaviour the card's "set this plan as the goal" button promises.
  const current = await guarded(() => remote.get(sessionId), 'the current goal could not be read for replacement')
  if (!current.ok || current.value === undefined || current.value === null) {
    return { kind: 'failed', ...failure(current, 'the current goal could not be read for replacement') }
  }
  const cleared = await guarded(
    () => remote.clear(sessionId, { id: current.value!.id, revision: current.value!.revision }),
    'the current goal could not be cleared',
  )
  if (!cleared.ok) return { kind: 'failed', ...failure(cleared, 'the current goal could not be cleared') }

  const retry = await guarded(() => remote.create(sessionId, { objective }), 'the goal could not be created')
  if (retry.ok) return { kind: 'replaced' }
  return { kind: 'failed', ...failure(retry, 'the goal could not be created') }
}
