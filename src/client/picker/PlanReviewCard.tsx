import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { ModelSelection } from '@deepseek-ai/dsh-api-session-controller/types'
import type { PendingQuestion, PlanReview } from '@deepseek-ai/dsh-client-ui-user-questions/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import { Button, IconEditOutlineRegular, extractMarkdownPlainText } from '@deepseek-ai/dsh-client-ui-primitives'
import {
  PlanApprovalResponseError, approvePlanReview, planActionView, planReviewOf, settlePlanAction,
} from '../../picker/plan-review.ts'
import { PlanDismissalUnsupportedError, dismissPendingQuestion } from '../../picker/pending-dismissal.ts'
import { discussPlan, type CancelTurn } from '../../picker/discuss-plan.ts'
import { clearArmedGoal, setPlanAsGoal, type GoalRemote } from '../../picker/plan-goal.ts'
import type { PlanEventPointer } from '../../plan-pointer.js'
import { ComposerPicker } from './ComposerPicker.tsx'
import type { PlanPreviewBinding } from './plan-preview.ts'
import { pickerDirectoryViewOrdered, type PickerDirectoryFace, type PickerDirectoryView } from './PickerDirectory.ts'
import type { PickerInteractionOperations } from './popup-dismissal.ts'
import { mergeSwitchViews, type GroupSwitchView } from '../../config-group-view.ts'
import { groupIdOfTwinRoute, isTwinRoute } from '../../twin-route.ts'
import { RetryBoundary } from './RetryBoundary.tsx'
import { agentProviderLocked, effectiveProviderLock, runtimeChoiceAllowed, type RuntimeProviderLock } from '../runtime-lock.ts'
import { isAgentRole } from '../antigravity-catalog.ts'
import css from './PlanReviewCard.module.css'

interface PickerGuardProps {
  children: ReactNode
  errorLabel: (message: string) => string
  retryLabel: string
}

function PickerGuard({ children, errorLabel, retryLabel }: PickerGuardProps) {
  return (
    <RetryBoundary
      logLabel="dsh-model-switch: Plan Review picker crashed"
      renderFallback={(message, retry) => (
        <div data-dsh-ms-plan-picker-error role="alert" className={css.pickerError}>
          <span>{errorLabel(message)}</span>
          <Button type="button" variant="outline" onClick={retry}>{retryLabel}</Button>
        </div>
      )}
    >
      {children}
    </RetryBoundary>
  )
}

/**
 * Ask the Host where this plan was logged.
 *
 * A Host that answers nothing, throws, or exposes no endpoint only downgrades the
 * pointer: the goal is still armed, and its objective then falls back to the plan
 * body instead of to a search instruction that cannot finish.
 * @param planEvent - the Host lookup, absent when the endpoint is unavailable.
 * @param sessionId - the session that owns the review.
 * @param persist - ask the Host to write the plan document (arming only).
 * @returns the pointer, unreadable when nothing can be resolved.
 */
async function resolvePlanPointer(
  planEvent: ((sessionId: string, persist?: boolean) => Promise<PlanEventPointer>) | undefined,
  sessionId: string,
  persist = false,
): Promise<PlanEventPointer> {
  if (planEvent === undefined) return { readable: false }
  try {
    return await planEvent(sessionId, persist)
  } catch {
    return { readable: false }
  }
}

export interface PlanReviewFace extends PickerDirectoryFace {
  available: boolean
  resolveInteractionOperations?: () => PickerInteractionOperations | undefined
  /** Resolve a provider key to its ProviderDirectory role for runtime icons. */
  roleOf?: (providerKey: string) => string | undefined
  /** Shared native-binding lock state for the seat session. */
  providerLockStore: { subscribe: (listener: () => void) => () => void; getSnapshot: () => { provider: RuntimeProviderLock; failed: boolean } }
  /** Re-read the native binding now (mount, turn transitions, pre-selection). */
  refreshProviderLock: () => void
  /** Released goal remote; absent when this deployment mounts no goal service. */
  goalRemote: () => GoalRemote | undefined
  /** Host lookup of the logged plan pointer; absent on a Host that exposes none. */
  planEvent?: (sessionId: string, persist?: boolean) => Promise<PlanEventPointer>
  /** Writes the plan document from the text the card holds; independent of the pointer. */
  planWrite?: (sessionId: string, plan: string, callId?: string) => Promise<{ path?: string; reason?: string }>
  /** Full-plan sidebar navigation (ui-plan's registered opener). */
  planPreview: PlanPreviewBinding
  /** Live catalog-group-id → card-key map from ProviderDirectory. */
  catalogRoutes?: () => Readonly<Record<string, string>>
  /**
   * Session-scoped turn cancellation (the official Stop path).
   *
   * Absent on a Host that exposes no conversation service; the discuss action
   * then falls back to withdrawing the pending question.
   */
  cancelTurn?: CancelTurn
  /** Global config-group read/apply, shared with the composer group switcher. */
  loadGroups?: (sessionId: string, provider: string, signal?: AbortSignal, model?: string) => Promise<GroupSwitchView | undefined>
  loadLocalGroups?: (sessionId: string, provider: string) => GroupSwitchView | undefined
  switchGroup?: (sessionId: string, provider: string, groupId: string, home?: { provider: string; model: string; reasoningEffort?: string }) => Promise<void>
  /** Listen to the settings the group menu is built from; the card refreshes its rows on every write. */
  subscribeGroups?: (listener: () => void) => () => void
}

export type PlanReviewCardProps = PropsRuntime<'conversation.composer'>
  & PropsLocale<'composer-picker'>
  & InjectFace<PlanReviewFace>
  & { matched: PendingQuestion }

/**
 * Answer one review question.
 *
 * A typed feedback answer follows the official single-select convention: the
 * custom text replaces the option list, because plan mode reads `custom` as
 * "keep planning, and here is why" and falls back to the bare option when it
 * is absent.
 */
async function respondAnswer(
  wait: PendingQuestion,
  id: string,
  label: string,
  rejectedMessage: string,
  terminalRejection = false,
  feedback?: string,
): Promise<void> {
  const custom = feedback === undefined || feedback === '' ? undefined : feedback
  const answer = custom === undefined
    ? { answers: [{ id, selected: [label] }] }
    : { answers: [{ id, selected: [], custom }] }
  try {
    await wait.answer(answer)
  } catch (cause) {
    throw terminalRejection
      ? new PlanApprovalResponseError(rejectedMessage, { cause })
      : new Error(rejectedMessage, { cause })
  }
}

/**
 * Withdraw the takeover so the human can speak instead, on either Host
 * generation; a Host exposing no withdrawal verb is named instead of guessed.
 */
async function respondDismiss(
  wait: PendingQuestion,
  rejectedMessage: string,
  unsupportedMessage: string,
): Promise<void> {
  try {
    await dismissPendingQuestion(wait)
  } catch (cause) {
    throw cause instanceof PlanDismissalUnsupportedError
      ? new Error(unsupportedMessage, { cause })
      : new Error(rejectedMessage, { cause })
  }
}

/**
 * Withdraw the takeover, settling the Host call when closing the panel alone
 * would leave it waiting.
 *
 * A card keyed by a tool call (`dismissal === 'hide'`) is only removed from the
 * panel: the Host waterfall behind it keeps waiting, so the review stays pending
 * in the transcript and the next turn inherits it. Such a card is answered with
 * the non-approval label instead, exactly like Keep, and the withdrawal below
 * then clears the panel.
 *
 * A review that offers no decline option is only withdrawn, never answered:
 * the only label left to answer it with is the approve label, and Discuss must
 * never approve the plan it was asked to set aside.
 * @param wait - the matched pending question carrier.
 * @param rejectedMessage - message for a refused answer/withdrawal.
 * @param unsupportedMessage - message when the Host exposes no withdrawal verb.
 * @param settleByAnswer - answers the question with its non-approval option; absent when it has none.
 * @returns nothing; rejects with the same errors as {@link respondDismiss}.
 */
async function withdrawReview(
  wait: PendingQuestion,
  rejectedMessage: string,
  unsupportedMessage: string,
  settleByAnswer?: () => Promise<void>,
): Promise<void> {
  if (wait.dismissal === 'hide' && settleByAnswer !== undefined) {
    try {
      await settleByAnswer()
    } catch {
      // The answer can be refused (a terminal state, a vanished call); the
      // withdrawal below still gives the human the composer back.
    }
  }
  await respondDismiss(wait, rejectedMessage, unsupportedMessage)
}

function sourceProviderOf(provider: string, view: GroupSwitchView | undefined): string {
  if (!isTwinRoute(provider)) return provider
  const groupId = groupIdOfTwinRoute(provider)
  return view?.groups.find(group => group.id === groupId)?.mainProvider ?? provider
}

/** Which of the card's draft items stopped following the session's live selection. */
export interface DraftTouched {
  /** The provider/model pair the picker changed; both follow the session until then. */
  readonly model: boolean
  /** The reasoning effort the picker changed; it follows the session until then. */
  readonly effort: boolean
}

/**
 * The execution selection the card shows and commits.
 *
 * Until the human changes an item it follows the session's latest committed
 * selection, so a card opened before a switch keeps naming what the next
 * request will actually run. Once an item is changed it keeps the draft, so a
 * concurrent session switch cannot silently overwrite the human's pick.
 * @param draft - the picker's latest emission; undefined until the picker emits.
 * @param latest - the session's committed selection, when the directory holds one.
 * @param touched - which items stopped following the session.
 * @returns the selection to display and commit.
 */
export function followSessionSelection(
  draft: ModelSelection | undefined,
  latest: ModelSelection | null,
  touched: DraftTouched,
): ModelSelection | undefined {
  if (draft === undefined) return latest ?? undefined
  if (latest === null) return draft
  if (!touched.model && !touched.effort) return latest
  if (touched.model && touched.effort) return draft
  if (touched.model) {
    const base = { provider: draft.provider, model: draft.model }
    return latest.reasoningEffort === undefined ? base : { ...base, reasoningEffort: latest.reasoningEffort }
  }
  const base = { provider: latest.provider, model: latest.model }
  return draft.reasoningEffort === undefined ? base : { ...base, reasoningEffort: draft.reasoningEffort }
}

/**
 * Record which items one picker emission changed.
 *
 * The provider and the model move together: a different provider is a
 * different model even with the same model id, so both stop following together.
 * @param previous - the selection the card showed before this emission.
 * @param next - the picker's new selection.
 * @param touched - the flags before this emission.
 * @returns the flags after it.
 */
export function markDraftTouched(
  previous: ModelSelection | undefined,
  next: ModelSelection,
  touched: DraftTouched,
): DraftTouched {
  if (previous === undefined) return { model: true, effort: true }
  return {
    model: touched.model || previous.provider !== next.provider || previous.model !== next.model,
    effort: touched.effort || previous.reasoningEffort !== next.reasoningEffort,
  }
}

interface PlanReviewStateProps {
  matched: PendingQuestion
  review: PlanReview
  available: boolean
  providerLock: RuntimeProviderLock
  agentLocked: boolean
  lockFailed: boolean
  directory: PickerDirectoryView
  t: PlanReviewCardProps['t']
  goalRemote: () => GoalRemote | undefined
  /** Host lookup of the logged plan pointer; absent on a Host that exposes none. */
  planEvent?: (sessionId: string, persist?: boolean) => Promise<PlanEventPointer>
  /** Writes the plan document from the text the card holds; independent of the pointer. */
  planWrite?: (sessionId: string, plan: string, callId?: string) => Promise<{ path?: string; reason?: string }>
  planPreview: PlanPreviewBinding
  resolveInteractionOperations?: () => PickerInteractionOperations | undefined
  /** Resolve a provider key to its ProviderDirectory role for runtime icons. */
  roleOf?: (providerKey: string) => string | undefined
  /** Session-scoped turn cancellation; absent when the Host exposes no conversation service. */
  cancelTurn?: CancelTurn
  loadGroups?: (sessionId: string, provider: string, signal?: AbortSignal, model?: string) => Promise<GroupSwitchView | undefined>
  loadLocalGroups?: (sessionId: string, provider: string) => GroupSwitchView | undefined
  switchGroup?: (sessionId: string, provider: string, groupId: string, home?: { provider: string; model: string; reasoningEffort?: string }) => Promise<void>
  /** Same settings subscription the composer switcher uses; group writes refresh the card. */
  subscribeGroups?: (listener: () => void) => () => void
}

/** Inline failed lock-read status; history and log reading stay unaffected. */
export function ProviderLockHint(props: { t: PlanReviewCardProps['t'] }) {
  return (
    <div role="alert" className={css.strip} data-provider-lock-failed>
      <span className={css.dot} />
      <span className={css.stripTitle}>{props.t('lock.readFailed')}</span>
    </div>
  )
}

export function PlanReviewCard(props: PlanReviewCardProps) {
  const snapshot = props.useDirectory(value => value)
  const order = props.useProviderOrder(value => value)
  const lock = useSyncExternalStore(props.providerLockStore.subscribe, props.providerLockStore.getSnapshot)
  const phase = props.useInput(input => input.phase)
  const blank = props.useSession(session => session.blank)
  const active = props.useSession(session => session.running || session.awaitingFirstTurn) || phase === 'submitting'
  useEffect(() => { props.refreshProviderLock() }, [props.refreshProviderLock, phase, active, snapshot, order])
  const providerLock = effectiveProviderLock(lock, snapshot.current?.provider, active, isAgentRole(props.roleOf?.(snapshot.current?.provider ?? '')))
  const agentLocked = agentProviderLocked(blank, providerLock, active)
  const review = planReviewOf(props.matched.questions)
  if (review === undefined) {
    return (
      <div className={css.frame} data-plan-review-key={props.matched.key}>
        <section className={css.card} aria-label={props.t('plan.header')}>
          <div className={css.strip}><span className={css.dot} />{props.t('plan.header')}</div>
          {lock.failed && <ProviderLockHint t={props.t} />}
        </section>
      </div>
    )
  }
  return <PlanReviewState
    key={props.matched.key}
    matched={props.matched}
    review={review}
    available={props.available && (!lock.failed || snapshot.current !== null)}
    providerLock={providerLock}
    agentLocked={agentLocked}
    lockFailed={lock.failed}
    directory={pickerDirectoryViewOrdered(snapshot, props, order, props.catalogRoutes?.() ?? {})}
    t={props.t}
    goalRemote={props.goalRemote}
    {...props.planEvent === undefined ? {} : { planEvent: props.planEvent }}
    {...props.planWrite === undefined ? {} : { planWrite: props.planWrite }}
    planPreview={props.planPreview}
    {...props.resolveInteractionOperations === undefined ? {} : { resolveInteractionOperations: props.resolveInteractionOperations }}
    {...props.roleOf === undefined ? {} : { roleOf: props.roleOf }}
    {...props.cancelTurn === undefined ? {} : { cancelTurn: props.cancelTurn }}
    {...props.loadGroups === undefined ? {} : { loadGroups: props.loadGroups }}
    {...props.loadLocalGroups === undefined ? {} : { loadLocalGroups: props.loadLocalGroups }}
    {...props.switchGroup === undefined ? {} : { switchGroup: props.switchGroup }}
    {...props.subscribeGroups === undefined ? {} : { subscribeGroups: props.subscribeGroups }}
  />
}

function PlanReviewState({
  matched, review, available, providerLock, agentLocked, lockFailed, directory, t, goalRemote, planEvent, planWrite, planPreview, resolveInteractionOperations, roleOf, cancelTurn, loadGroups, loadLocalGroups, switchGroup, subscribeGroups,
}: PlanReviewStateProps) {
  const { snapshot, getDirectorySnapshot, load, select } = directory
  /** The execution draft the picker holds; undefined until the human changes it. */
  const [draft, setDraft] = useState<ModelSelection | undefined>(undefined)
  /** Which draft items stopped following the session's committed selection. */
  const touchedRef = useRef<DraftTouched>({ model: false, effort: false })
  const execution = followSessionSelection(draft, snapshot.current, touchedRef.current)
  const onDraftChange = (selection: ModelSelection): void => {
    touchedRef.current = markDraftTouched(execution, selection, touchedRef.current)
    setDraft(selection)
  }
  // Two sources, kept apart like the composer switcher: the Host prices a
  // switch, but its snapshot can lag a settings write, while the client
  // settings already carry the group the user just saved. The menu merges
  // them, so a stale Host answer can neither hide a configured group nor
  // overwrite the local facts.
  const [hostAnswer, setHostAnswer] = useState<{ key: string, view: GroupSwitchView } | undefined>(undefined)
  const [localView, setLocalView] = useState<GroupSwitchView | undefined>(undefined)
  const [groupChoice, setGroupChoice] = useState<string | undefined>(undefined)
  // Bumped on every settings write so a renamed, defaulted or deleted group
  // reaches the card without a remount.
  const [groupsRevision, setGroupsRevision] = useState(0)
  // Everything a Host answer is priced against: session, route, model and the
  // settings revision. An answer whose key is not the current one drops out of
  // the merge immediately, so a settings write followed by a failed refresh
  // shows the fresh local view instead of a cached pre-write answer.
  const groupRouteKey = `${matched.sessionId}\u0000${(execution?.provider ?? '').trim()}\u0000${execution?.model ?? ''}\u0000${groupsRevision}`
  const hostView = hostAnswer !== undefined && hostAnswer.key === groupRouteKey ? hostAnswer.view : undefined
  const groupView = mergeSwitchViews(hostView, localView)
  const supplierRef = useRef<string | undefined>(undefined)
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  /** Where the Host says this plan was logged; undefined until the lookup answers. */
  const [planPointer, setPlanPointer] = useState<PlanEventPointer | undefined>(undefined)
  /** Why the last write attempt failed, so the hint stops promising a file. */
  const [planWriteReason, setPlanWriteReason] = useState<string | undefined>(undefined)
  const operationLocked = useRef(false)
  /** False once this card unmounted, so a settled action cannot set state on a gone card. */
  const aliveRef = useRef(true)
  useEffect(() => () => { aliveRef.current = false }, [])
  const alive = (): boolean => aliveRef.current
  /**
   * Whether the Host still waits on this review.
   *
   * `channel` is the released answer surface: `none` means the question already
   * settled (a concurrent answer, or the turn teardown withdrew it). A card whose
   * request is still live must be withdrawn even when the turn cancel resolved.
   */
  const stillPending = (): boolean => {
    try {
      return matched.getSnapshot().channel !== 'none'
    } catch {
      return true
    }
  }

  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (subscribeGroups === undefined) return
    return subscribeGroups(() => { setGroupsRevision(revision => revision + 1) })
  }, [subscribeGroups])
  // Group list follows the execution route; the local settings view answers
  // first when the Host is cold, and a superseded route discards its own reply.
  useEffect(() => {
    const provider = (execution?.provider ?? '').trim()
    if (provider === '' || loadGroups === undefined) {
      setLocalView(undefined)
      return
    }
    const controller = new AbortController()
    let alive = true
    // Assigned even when undefined: a group deleted or disabled in settings
    // must stop being offered by a view built before that write.
    setLocalView(loadLocalGroups?.(matched.sessionId, provider))
    void loadGroups(matched.sessionId, provider, controller.signal, execution?.model).then(view => {
      if (alive && view !== undefined) setHostAnswer({ key: groupRouteKey, view })
    }, () => undefined)
    return () => { alive = false; controller.abort() }
  }, [groupRouteKey, loadGroups, loadLocalGroups, matched.sessionId])
  // A different supplier starts on that supplier's default group; another model of the same supplier keeps the choice.
  useEffect(() => {
    if (execution === undefined) return
    const supplier = sourceProviderOf(execution.provider, groupView)
    const previous = supplierRef.current
    supplierRef.current = supplier
    if (previous === undefined || previous === supplier || isTwinRoute(previous)) return
    setGroupChoice('')
  }, [execution?.provider, groupView])
  // Resolve the pointer before the click, so the card can say which objective
  // shape arming this plan will produce instead of reporting it after the fact.
  useEffect(() => {
    let alive = true
    void resolvePlanPointer(planEvent, matched.sessionId).then(
      pointer => { if (alive) setPlanPointer(pointer) },
      () => { if (alive) setPlanPointer({ readable: false }) },
    )
    return () => { alive = false }
  }, [planEvent, matched.sessionId])

  /**
   * The takeover hides the official panel, so this card drives ui-plan's
   * registered opener: the full plan opens in the right sidebar as soon as a
   * Session is on screen (identity-deduped inside the binding).
   */
  useEffect(
    () => planPreview.autoOpen(matched.sessionId, review, matched.key),
    [planPreview, matched.sessionId, matched.key, review],
  )
  /** Official two-part summary: first line as title, first paragraph as body. */
  const summary = useMemo(() => {
    const title = extractMarkdownPlainText(review.plan, { mode: 'first-line' })
    const description = extractMarkdownPlainText(review.plan, { mode: 'first-paragraph' })
    return { title, description: description === title ? '' : description }
  }, [review.plan])

  /**
   * Run one takeover action. `force` reaches past a terminal answer state: the
   * withdrawal action must stay reachable, or a rejected answer would leave the
   * card with no way back to the composer.
   */
  const settle = (send: () => Promise<void>, force = false, stillWaiting?: () => boolean): void => {
    if (busy) return
    if (!force && (operationLocked.current || blocked)) return
    operationLocked.current = true
    let terminal = false
    void settlePlanAction(send, (state) => {
      terminal = state.blocked
      setBusy(state.busy)
      setBlocked(state.blocked)
      setError(state.error)
    }).then((completed) => {
      if (!completed && !terminal) { operationLocked.current = false; return }
      // A completed answer settles the review and the slot drops this card, so the
      // lock stays set: it is what stops a second click from answering twice. A
      // withdrawal is different — a resolved `cancel()` on an already-finished turn
      // returns without settling anything, and such a card would stay disabled for
      // the lifetime of its mount (the reported freeze). When the caller supplies
      // the observation that the Host still waits on the review, release the lock
      // so the action stays reachable.
      if (completed && !terminal && alive() && stillWaiting !== undefined && stillWaiting()) {
        operationLocked.current = false
        setBusy(false)
      }
    })
  }

  /** Re-read the Host and re-enable every action after a failed settlement. */
  const recover = (): void => {
    operationLocked.current = false
    setBusy(false)
    setBlocked(false)
    setError(null)
    setNotice(null)
    load()
  }

  const executionAllowed = execution !== undefined
    && runtimeChoiceAllowed(
      providerLock,
      agentLocked,
      execution.provider,
      snapshot.current?.provider,
      isAgentRole(roleOf?.(execution.provider)),
    )
  const action = planActionView({ busy, blocked, error }, available, executionAllowed)

  /**
   * Commit one execution model, then run the card exit.
   *
   * The picker on this card only holds a **draft** (`onDraftChange`), so a
   * model chosen here reaches the session only when something commits it. That
   * used to be Approve alone: keeping the plan or withdrawing to the composer
   * silently discarded the change and the conversation continued on the
   * previous model. Every exit now runs through this helper instead.
   *
   * @param model - the execution model to commit; `undefined` means the card
   *   has not resolved a picker yet, so the exit runs uncommitted.
   * @param act - the exit to perform once the commit landed.
   * @returns nothing; a refused commit throws so the card stays open with the
   *   error, exactly like a refused approval, instead of dropping the choice.
   */
  // The row the select shows: the draft when one exists, else the live active
  // row. A draft naming a group the menu no longer offers falls back to the
  // live row instead of committing a write the Host would refuse anyway.
  const groupDraft = groupChoice !== undefined && groupChoice !== '' && groupView !== undefined
    && !groupView.groups.some(group => group.id === groupChoice)
    ? groupView.activeId
    : (groupChoice ?? groupView?.activeId ?? '')
  // One textual source for the option labels and the select's title: a long
  // group name truncates inside the narrow control, while the title still
  // names the full selected option on hover.
  const groupOptions = groupView === undefined
    ? []
    : [...groupView.groups]
      .sort((left, right) => Number(right.id === '') - Number(left.id === ''))
      .map(group => {
        const name = group.id === ''
          ? ((groupView.autoGroupLabel ?? '') !== '' ? t('plan.groupAuto', { group: groupView.autoGroupLabel ?? '' }) : t('plan.groupDefault'))
          : (group.label === '' ? group.id : group.label)
        const suffix = group.blocked === 'over-threshold' ? t('plan.groupOver') : group.blocked === 'unavailable' ? t('plan.groupUnavailable') : ''
        return {
          value: group.id,
          label: name + suffix,
          disabled: group.blocked !== undefined && group.blocked !== 'already-active',
        }
      })
  const selectedGroupLabel = groupOptions.find(option => option.value === groupDraft)?.label ?? ''
  const commitGroupDraft = async (): Promise<void> => {
    if (switchGroup === undefined || groupView === undefined || groupDraft === groupView.activeId) return
    const provider = (execution?.provider ?? groupView.provider).trim()
    if (provider === '') return
    const home = execution === undefined ? undefined : {
      provider: execution.provider, model: execution.model,
      ...(execution.reasoningEffort === undefined ? {} : { reasoningEffort: execution.reasoningEffort }),
    }
    try {
      await switchGroup(matched.sessionId, provider, groupDraft, home)
    } catch (cause) {
      // The refused switch rolls the stored state back (the install face),
      // and the card drops this draft so the select names the group the
      // session really runs again — unless the human already picked a newer
      // one while this switch was in flight.
      setGroupChoice(previous => (previous === groupDraft ? undefined : previous))
      const detail = cause instanceof Error ? cause.message : String(cause)
      throw new Error(`${t('plan.groupFailed')} ${detail}`)
    }
  }
  const commitThen = async (model: ModelSelection | undefined, act: () => Promise<void>): Promise<void> => {
    const finish = async (): Promise<void> => {
      await commitGroupDraft()
      await act()
    }
    if (model === undefined) {
      await finish()
      return
    }
    const committed = await approvePlanReview({
      select,
      selection: model,
      current: snapshot.current,
      answer: finish,
    })
    if (!committed) {
      const message = getDirectorySnapshot().error
      throw new Error(message === null ? t('plan.modelFailed') : t('error.action', { message }))
    }
  }

  /** Commit whatever the picker currently holds, then run the exit. */
  const commitDraftThen = (act: () => Promise<void>): Promise<void> => commitThen(execution, act)

  /** Approve this review after committing its execution model; a refused commit keeps the Plan pending. */
  const approveWith = (model: ModelSelection): Promise<void> => commitThen(
    model,
    () => respondAnswer(matched, review.id, review.approve.label, t('plan.responseRejected'), true),
  )

  const onApprove = (): void => {
    if (execution === undefined || !executionAllowed || !available || busy || blocked) return
    settle(async () => {
      await approveWith(execution)
    })
  }

  // Resolved per render so a deployment without the goal service reports an
  // honest disabled reason instead of failing at click time.
  const goal = goalRemote()
  const goalReason = goal === undefined ? t('plan.goalUnsupported') : undefined

  /**
   * Arm this plan as the session's goal first, then approve. The goal must be
   * set before the answer because a refusal must leave the Plan pending, and
   * because only an armed goal lets the round driver carry the plan after plan
   * mode exits.
   */
  const onRunAsGoal = (): void => {
    if (execution === undefined || !executionAllowed || !available || busy || blocked || goal === undefined) return
    settle(async () => {
      // Arming writes the document from the text this card already holds, so it
      // never waits on locating the call in the log. The pointer stays a separate,
      // optional lookup: it only adds a fallback read line to the objective.
      const written: { path?: string; reason?: string } = planWrite === undefined
        ? {}
        : await planWrite(matched.sessionId, review.plan, review.callId).catch(() => ({ reason: 'transport' }))
      setPlanWriteReason(written.reason)
      const pointer = await resolvePlanPointer(planEvent, matched.sessionId, false)
      const objectivePointer = written.path === undefined ? pointer : { ...pointer, path: written.path }
      const handoff = await setPlanAsGoal(goal, matched.sessionId, review.plan, {
        ...(review.callId === undefined ? {} : { callId: review.callId }),
        requestKey: matched.key,
      }, objectivePointer)
      if (handoff.kind === 'unsupported') throw new Error(t('plan.goalUnsupported'))
      if (handoff.kind === 'failed') {
        const message = handoff.code === undefined ? handoff.message : `${handoff.code}: ${handoff.message}`
        throw new Error(t('plan.goalFailed', { message }))
      }
      if (handoff.kind === 'replaced') setNotice(t('plan.goalReplaced'))
      // A write that failed for a concrete reason says so: the body shape is a
      // fallback, and the reason is what the user needs to fix it.
      else if (written.reason !== undefined) setNotice(t('plan.goalWriteFailed').replace('{reason}', written.reason))
      try {
        await approveWith(execution)
      } catch (cause) {
        // The goal was armed for an approval that never landed (another client
        // settled the review first). Leaving it armed would keep the round
        // driver advancing a plan nobody approved.
        if (cause instanceof PlanApprovalResponseError) await clearArmedGoal(goal, matched.sessionId, handoff.ref)
        throw cause
      }
    })
  }

  const decline = review.decline

  return (
    <div className={css.frame} data-plan-review-key={matched.key}>
      <section className={css.card} aria-label={review.question}>
        {lockFailed && <ProviderLockHint t={t} />}
        <div className={css.strip}>
          <span className={css.dot} />
          <span className={css.stripTitle}>{t('plan.header')}</span>
          {planPreview.available() && (
            <button
              type="button"
              className={css.previewLink}
              data-plan-preview-open
              onClick={() => { planPreview.open(matched.sessionId, review, matched.key) }}
            >
              {t('plan.openFull')}
            </button>
          )}
          <div
            className={css.headerPicker}
            aria-label={t('plan.execution')}
            onPointerDown={event => { event.stopPropagation() }}
          >
            {loadGroups !== undefined && groupView !== undefined && groupView.groups.length >= 2 && (
              <select
                className={css.groupSelect}
                data-plan-review-group-select
                aria-label={t('plan.groupAria')}
                title={selectedGroupLabel === '' ? t('plan.group') : selectedGroupLabel}
                value={groupDraft}
                disabled={busy || blocked}
                onChange={event => { setGroupChoice(event.target.value) }}
              >
                {groupOptions.map(option => (
                  <option key={option.value === '' ? '__default' : option.value} value={option.value} disabled={option.disabled}>
                    {option.label}
                  </option>
                ))}
              </select>
            )}
            <div className={css.modelPicker}>
              <PickerGuard
                errorLabel={message => t('plan.pickerCrash', { message })}
                retryLabel={t('retry')}
              >
                <ComposerPicker
              locked={busy || blocked}
              providerLock={providerLock}
              agentLocked={agentLocked}
              {...(roleOf === undefined ? {} : { roleOf })}
              available={available}
              directory={directory}
              t={t}
              {...resolveInteractionOperations === undefined ? {} : { resolveInteractionOperations }}
              {...execution === undefined ? {} : { draft: execution }}
              onDraftChange={onDraftChange}
              embedded
              tone="capsule"
                />
              </PickerGuard>
            </div>
          </div>
        </div>
        <div className={css.body} data-plan-review-scroll>
          <div className={css.summary}>
            <h3 className={css.summaryTitle} data-plan-review-summary>{summary.title}</h3>
            {summary.description !== '' && <p className={css.summaryText}>{summary.description}</p>}
          </div>
        </div>
        <div className={css.footer}>
          {/* Errors keep the error tone; a status hint (goal replaced, write
             fell back) is information and renders in the secondary label tone. */}
          <div className={action.error === null && notice !== null ? `${css.feedback} ${css.notice}` : css.feedback} role="status">{action.error ?? notice}</div>
          {decline !== undefined && (
            <div className={css.feedbackRow}>
              <input
                className={css.feedbackInput}
                type="text"
                value={feedback}
                disabled={busy || blocked}
                placeholder={t('plan.feedbackPlaceholder')}
                aria-label={t('plan.feedback')}
                onChange={event => { setFeedback(event.target.value) }}
                onPointerDown={event => { event.stopPropagation() }}
              />
            </div>
          )}
          <div className={css.bar}>
            <div className={css.actions}>
              {error !== null && (
                <Button variant="ghost" className={css.recover} onClick={recover}>
                  {t('action.reload')}
                </Button>
              )}
              <Button
                variant="ghost"
                className={css.discuss}
                icon={<IconEditOutlineRegular size={14} />}
                disabled={busy}
                onClick={() => {
                  // Interrupt (not dismiss): an aborted turn keeps the work
                  // details expanded, which is the whole point of this action.
                  // The draft model is committed first for the same reason as
                  // Keep: withdrawing must not throw the choice away.
                  settle(
                    async () => {
                      await commitDraftThen(async () => {
                        await discussPlan(
                          cancelTurn,
                          matched.sessionId,
                          () => withdrawReview(
                            matched,
                            t('plan.cancelRejected'),
                            t('plan.dismissUnsupported'),
                            decline === undefined
                              ? undefined
                              : () => respondAnswer(matched, review.id, decline.label, t('plan.responseRejected'), false),
                          ),
                          stillPending,
                        )
                      })
                    },
                    true,
                    stillPending,
                  )
                }}
              >
                {t('plan.discuss')}
              </Button>
              {decline !== undefined && (
                <Button
                  variant="outline"
                  className={css.keep}
                  disabled={busy || blocked}
                  title={decline.description ?? t('plan.keep')}
                  onClick={() => {
                    // Keep closes the review; the model picked above must
                    // survive the exit, so it is committed before the answer.
                    settle(() => commitDraftThen(
                      () => respondAnswer(matched, review.id, decline.label, t('plan.responseRejected'), false, feedback.trim()),
                    ))
                  }}
                >
                  {t('plan.keep')}
                </Button>
              )}
              <Button
                variant="outline"
                className={css.goalRun}
                disabled={action.approveDisabled || goalReason !== undefined}
                {...(goalReason === undefined ? {} : { title: goalReason })}
                onClick={onRunAsGoal}
              >
                {t('plan.goalRun')}
              </Button>
              <Button variant="primary" className={css.approve} disabled={action.approveDisabled} onClick={onApprove}>
                {t('plan.approve')}
              </Button>
            </div>
            {goal === undefined || (planPointer === undefined && planWrite === undefined)
              ? null
              : planWrite !== undefined && planWriteReason === undefined
                // Writing the document is the normal case, so it stays silent: the
                // hint row speaks only when the goal has to carry the plan body.
                ? null
                : <p className={`${css.feedback} ${css.notice}`} data-plan-goal-body-fallback>{t('plan.goalBodyFallback')}</p>}
          </div>
        </div>
      </section>
    </div>
  )
}
