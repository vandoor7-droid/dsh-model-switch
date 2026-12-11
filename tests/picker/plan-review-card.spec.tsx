import React from 'react'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import { describe, expect, it, vi } from 'vitest'

const composerStub = vi.hoisted(() => ({ crash: false }))

vi.mock('@deepseek-ai/dsh-client-ui-primitives', () => ({
  Button: ({ children, icon, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon?: React.ReactNode }) => <button {...props}>{icon}{children}</button>,
  MarkdownText: ({ text }: { text: string }) => <span>{text}</span>,
  IconEditOutlineRegular: () => <span data-icon-edit />,
  extractMarkdownPlainText: (markdown: string, options?: { mode?: string }): string => {
    const blocks = markdown.split(/\r?\n\r?\n/u).map(block => block.trim()).filter(block => block !== '')
    const firstLine = (blocks[0] ?? '').split(/\r?\n/u)[0]!.replace(/^#{1,6}\s+/u, '').trim()
    if (options?.mode === 'first-line') return firstLine
    const paragraph = blocks.find(block => !/^#{1,6}\s/u.test(block))
    return (paragraph ?? firstLine).replace(/^#{1,6}\s+/u, '').replace(/\s+/gu, ' ').trim()
  },
}))
vi.mock('../../src/client/picker/ComposerPicker.tsx', () => ({
  ComposerPicker: (props: { tone?: string; embedded?: boolean }) => {
    if (composerStub.crash) throw new Error('directory exploded')
    return <div data-composer-picker data-tone={props.tone} data-embedded={props.embedded === true ? 'true' : undefined} />
  },
}))

import { PlanReviewCard } from '../../src/client/picker/PlanReviewCard.tsx'
import { ComposerPicker } from '../../src/client/picker/ComposerPicker.tsx'
import { en, zh, type PickerKey } from '../../src/client/picker/locales.ts'

const selection = { provider: 'codex', model: 'gpt-5.6-sol' }
const executionSelection = { provider: 'codex', model: 'gpt-5.6-luna' }
const baseSnapshot = { current: selection, routable: true, groups: [], failures: [], status: 'ready', error: null as string | null }
const COMMITTED = { committed: true }
const REFUSED = { committed: false }

/** A goal remote that always accepts; goal tests override it with spies. */
function acceptingGoalRemote() {
  return {
    create: async () => ({ ok: true, value: { ref: { id: 'goal-1', revision: 1 } } }),
    get: async () => ({ ok: true, value: { id: 'goal-1', revision: 3, phase: 'active', activation: 'armed' } }),
    clear: async () => ({ ok: true, value: undefined }),
  }
}

/** Click and let the whole async action chain settle. */
async function actClick(click: () => void): Promise<void> {
  await act(async () => {
    click()
    await new Promise(resolve => setTimeout(resolve, 0))
  })
}

function wait(
  answer = vi.fn(async () => undefined),
  key = 'plan-1',
  cancel?: () => Promise<void>,
  dismiss?: () => Promise<void>,
) {
  return {
    kind: 'plan-review', key, sessionId: 'session-1', answer,
    ...(cancel === undefined ? {} : { cancel }),
    ...(dismiss === undefined ? {} : { dismiss }),
    questions: [{
      id: 'approve-plan', question: 'Ready?', detail: '# Plan', multiSelect: false,
      intent: { kind: 'plan-review', approve: 'Approve' },
      options: [{ label: 'Approve' }, { label: 'Keep planning' }],
    }],
  }
}
const unlockedLockSnapshot = { provider: null, failed: false }
const lockedLockSnapshot = { provider: 'antigravity', failed: false }
const failedLockSnapshot = { provider: null, failed: true }
function props(overrides: Record<string, unknown> = {}) {
  let snapshot = baseSnapshot
  return {
    matched: wait() as never,
    available: true,
    useDirectory: (selector: (value: typeof baseSnapshot) => unknown) => selector(snapshot),
    useProviderOrder: (selector: (value: readonly string[]) => unknown) => selector([]),
    useInput: (selector: (value: { phase: string }) => unknown) => selector({ phase: 'plain' }),
    useSession: (selector: (value: { blank: boolean }) => unknown) => selector({ blank: false }),
    providerLockStore: {
      subscribe: () => () => undefined,
      getSnapshot: () => unlockedLockSnapshot,
    },
    refreshProviderLock: vi.fn(() => undefined),
    getDirectorySnapshot: () => snapshot,
    setSnapshot: (next: typeof baseSnapshot) => { snapshot = next },
    load: () => undefined,
    select: vi.fn(async () => COMMITTED),
    goalRemote: () => acceptingGoalRemote(),
    // Default bench has no ui-plan opener registered; preview cases override.
    planPreview: { available: () => false, open: () => false, autoOpen: () => () => undefined },
    t: (key: string, params?: Record<string, string>) => params?.message === undefined ? key : `${key}: ${params.message}`,
    ...overrides,
  }
}
function chooseExecution(card: ReturnType<typeof create>) {
  card.root.findByType(ComposerPicker).props.onDraftChange(executionSelection)
}

/** Plain rendered text of one subtree (fiber-safe, unlike JSON.stringify). */
function textContent(node: { children: ReadonlyArray<unknown> }): string {
  return node.children.map(child => {
    if (typeof child === 'string') return child
    if (child === null || typeof child !== 'object') return ''
    return textContent(child as { children: ReadonlyArray<unknown> })
  }).join('')
}

function approve(card: ReturnType<typeof create>, label = 'plan.approve') {
  return card.root.findAllByType('button').find(button => button.children.includes(label))!
}
/** The Keep (decline) action; the plan review's non-terminal exit. */
function keep(card: ReturnType<typeof create>, label = 'plan.keep') {
  return card.root.findAllByType('button').find(button => button.children.includes(label))!
}
/** The Discuss (withdraw) action; interrupts the turn instead of answering. */
function discuss(card: ReturnType<typeof create>, label = 'plan.discuss') {
  return card.root.findAllByType('button').find(button => button.children.includes(label))!
}
function locale(dictionary: Record<PickerKey, string>) {
  return (key: PickerKey, params?: Record<string, string>) => {
    const template = dictionary[key]
    return Object.entries(params ?? {}).reduce((copy, [name, value]) => copy.replace(`{${name}}`, value), template)
  }
}

describe('PlanReviewCard', () => {
  it('answers a same-model approval without any execution-model switch', async () => {
    const answer = vi.fn(async () => undefined)
    const fixture = props({ matched: wait(answer), t: locale(en) })
    let card!: ReactTestRenderer
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })
    expect(approve(card, en['plan.approve']).props.disabled).toBe(false)
    await act(async () => { approve(card, en['plan.approve']).props.onClick() })
    expect(answer).toHaveBeenCalledOnce()
    expect(fixture.select).not.toHaveBeenCalled()
    await act(async () => { card.unmount() })
  })

  it('keeps a localized Plan picker diagnostic mounted and retries the failed subtree', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    composerStub.crash = true
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...props({ t: locale(zh) }) as never} />) })
    const diagnostic = card.root.findByProps({ 'data-dsh-ms-plan-picker-error': true })
    expect(diagnostic.findByType('span').children.join('')).toBe('执行模型选择器出错：directory exploded')
    composerStub.crash = false
    await act(async () => { diagnostic.findByType('button').props.onClick() })
    expect(card.root.findByProps({ 'data-composer-picker': true })).toBeDefined()
    error.mockRestore()
  })

  it('puts a capsule execution picker on the left of the action row', async () => {
    const fixture = props({ t: locale(zh) })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })
    const picker = card.root.findByProps({ 'data-composer-picker': true })
    expect(picker.props['data-tone']).toBe('capsule')
    expect(picker.props['data-embedded']).toBe('true')
    expect(card.root.findByProps({ 'aria-label': zh['plan.execution'] })).toBeDefined()
    expect(card.root.findAllByType('button').some(button => button.children.includes(zh['plan.discuss']))).toBe(true)
    expect(card.root.findAllByType('button').some(button => button.children.includes(zh['plan.keep']))).toBe(true)
    expect(card.root.findAllByType('button').some(button => button.children.includes(zh['plan.approve']))).toBe(true)
  })

  it('refreshes the native binding on mount', async () => {
    const fixture = props({ t: locale(zh) })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })
    expect(card).toBeDefined()
    expect(fixture.refreshProviderLock).toHaveBeenCalled()
  })

  it('shows a failed lock-read status without blocking history', async () => {
    const fixture = props({
      t: locale(zh),
      providerLockStore: {
        subscribe: () => () => undefined,
        getSnapshot: () => failedLockSnapshot,
      },
    })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })
    const alert = card.root.findByProps({ 'data-provider-lock-failed': true })
    expect(alert.props.role).toBe('alert')
    const copy = alert.findAllByType('span').map(span => span.children.join('')).join('')
    expect(copy).toContain(zh['lock.readFailed'])
  })

  it('disables approval of a non-Antigravity execution model after native session startup', async () => {
    const fixture = props({
      providerLockStore: {
        subscribe: () => () => undefined,
        getSnapshot: () => lockedLockSnapshot,
      },
    })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })

    expect(approve(card).props.disabled).toBe(true)
  })

  it('does not treat a drafted Agent as current when the directory has no provider', async () => {
    const fixture = props({
      roleOf: (key: string) => key === 'antigravity' ? 'agent' : 'llm',
    })
    fixture.setSnapshot({ ...baseSnapshot, current: null })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })
    await act(async () => {
      card.root.findByType(ComposerPicker).props.onDraftChange({ provider: 'antigravity', model: 'gemini' })
    })
    expect(approve(card).props.disabled).toBe(true)
  })

  it('allows Approve for the current Agent after history', async () => {
    const current = { provider: 'cursor-agent', model: 'composer-2.5' }
    const fixture = props({
      roleOf: (key: string) => key === 'cursor-agent' ? 'agent' : 'llm',
    })
    fixture.setSnapshot({ ...baseSnapshot, current })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })
    expect(approve(card).props.disabled).toBe(false)
  })

  it('keeps Approve disabled until the rendered execution picker is ready', async () => {
    const fixture = props()
    fixture.setSnapshot({ ...baseSnapshot, current: null })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })
    expect(card.root.findByProps({ 'data-composer-picker': true })).toBeDefined()
    expect(approve(card).props.disabled).toBe(true)

    fixture.setSnapshot(baseSnapshot)
    await act(async () => { card.update(<PlanReviewCard {...fixture as never} />) })
    expect(approve(card).props.disabled).toBe(false)
  })

  it('keeps a rejected approval visible, shows a localized error, and retries it', async () => {
    const answer = vi.fn(async () => undefined)
    const select = vi.fn<() => Promise<{ committed: boolean }>>()
      .mockResolvedValueOnce(REFUSED)
      .mockResolvedValueOnce(COMMITTED)
    const fixture = props({ matched: wait(answer), select, t: locale(zh) })
    fixture.setSnapshot({ ...baseSnapshot, error: null })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })
    await act(async () => { chooseExecution(card) })
    expect(select).not.toHaveBeenCalled()

    await act(async () => { approve(card, zh['plan.approve']).props.onClick(); await Promise.resolve(); await Promise.resolve() })
    expect(card.root.findByProps({ 'data-plan-review-key': 'plan-1' })).toBeDefined()
    expect(card.root.findAllByProps({ role: 'status' }).some(node =>
      node.children.includes(zh['plan.modelFailed']),
    )).toBe(true)
    expect(approve(card, zh['plan.approve']).props.disabled).toBe(false)
    expect(answer).not.toHaveBeenCalled()

    await act(async () => { approve(card, zh['plan.approve']).props.onClick(); await Promise.resolve(); await Promise.resolve() })
    expect(select).toHaveBeenNthCalledWith(1, executionSelection)
    expect(select).toHaveBeenNthCalledWith(2, executionSelection)
    expect(select).toHaveBeenCalledTimes(2)
    expect(answer).toHaveBeenCalledTimes(1)
  })

  it('approves the unchanged execution model without a redundant commit', async () => {
    const answer = vi.fn(async () => undefined)
    const select = vi.fn(async () => false)
    const fixture = props({ matched: wait(answer), select })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })

    await act(async () => { approve(card).props.onClick() })
    expect(select).not.toHaveBeenCalled()
    expect(answer).toHaveBeenCalledOnce()
    expect(approve(card).props.disabled).toBe(true)
  })

  it('commits the model picked on the card even when the plan is kept', async () => {
    const answer = vi.fn(async () => undefined)
    const select = vi.fn(async () => COMMITTED)
    const fixture = props({ matched: wait(answer), select, t: locale(zh) })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })
    await act(async () => { chooseExecution(card) })
    expect(select).not.toHaveBeenCalled()

    await act(async () => { keep(card, zh['plan.keep']).props.onClick(); await Promise.resolve(); await Promise.resolve() })
    expect(select).toHaveBeenCalledWith(executionSelection)
    expect(select).toHaveBeenCalledTimes(1)
    expect(answer).toHaveBeenCalledOnce()
  })

  it('keeps the plan open when the kept model cannot be committed', async () => {
    const answer = vi.fn(async () => undefined)
    const select = vi.fn(async () => REFUSED)
    const fixture = props({ matched: wait(answer), select, t: locale(zh) })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })
    await act(async () => { chooseExecution(card) })

    await act(async () => { keep(card, zh['plan.keep']).props.onClick(); await Promise.resolve(); await Promise.resolve() })
    // The review stays pending and says why; the stale model is never answered.
    expect(card.root.findByProps({ 'data-plan-review-key': 'plan-1' })).toBeDefined()
    expect(card.root.findAllByProps({ role: 'status' }).some(node =>
      node.children.includes(zh['plan.modelFailed']),
    )).toBe(true)
    expect(answer).not.toHaveBeenCalled()
    expect(keep(card, zh['plan.keep']).props.disabled).toBe(false)
  })

  it('commits the model picked on the card before withdrawing to the composer', async () => {
    const answer = vi.fn(async () => undefined)
    const select = vi.fn(async () => COMMITTED)
    const cancel = vi.fn(async () => undefined)
    const fixture = props({ matched: wait(answer), select, cancelTurn: cancel, t: locale(zh) })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })
    await act(async () => { chooseExecution(card) })

    await act(async () => { discuss(card, zh['plan.discuss']).props.onClick(); await Promise.resolve(); await Promise.resolve() })
    expect(select).toHaveBeenCalledWith(executionSelection)
    expect(cancel).toHaveBeenCalledWith('session-1')
  })

  it('uses PendingQuestion.answer as a one-way local settlement', async () => {    const answer = vi.fn(async () => undefined)
    const select = vi.fn(async () => COMMITTED)
    const fixture = props({ matched: wait(answer), select, t: locale(en) })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })
    await act(async () => { chooseExecution(card) })
    expect(select).not.toHaveBeenCalled()

    await act(async () => { approve(card, en['plan.approve']).props.onClick(); await Promise.resolve(); await Promise.resolve() })
    expect(select).toHaveBeenCalledWith(executionSelection)
    expect(select).toHaveBeenCalledOnce()
    expect(answer).toHaveBeenCalledOnce()
    expect(card.root.findAllByProps({ role: 'status' }).every(node => node.children.length === 0)).toBe(true)
    expect(approve(card, en['plan.approve']).props.disabled).toBe(true)
  })

  it('fails closed when another client wins the non-atomic response race after commit', async () => {
    const answer = vi.fn(async () => { throw new Error('already-settled') })
    const select = vi.fn(async () => COMMITTED)
    const dismiss = vi.fn(async () => undefined)
    const fixture = props({ matched: wait(answer, 'plan-1', undefined, dismiss), select, t: locale(en) })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })
    await act(async () => { chooseExecution(card) })
    expect(select).not.toHaveBeenCalled()

    await act(async () => { approve(card, en['plan.approve']).props.onClick(); await Promise.resolve(); await Promise.resolve() })
    expect(select).toHaveBeenCalledWith(executionSelection)
    expect(select).toHaveBeenCalledTimes(1)
    expect(answer).toHaveBeenCalledTimes(1)
    expect(approve(card, en['plan.approve']).props.disabled).toBe(true)
    // A settled request closes the answering actions, but never the takeover
    // itself: the withdrawal action and the reload affordance stay reachable.
    expect(approve(card, en['plan.approve']).props.disabled).toBe(true)
    const buttons = card.root.findAllByType('button')
    const discuss = buttons.find(button => button.children.includes(en['plan.discuss']))!
    expect(discuss.props.disabled).toBe(false)
    expect(buttons.some(button => button.children.includes(en['action.reload']))).toBe(true)
    expect(card.root.findAllByProps({ role: 'status' }).some(node =>
      node.children.includes(en['plan.responseRejected']),
    )).toBe(true)

    await act(async () => { approve(card, en['plan.approve']).props.onClick(); await Promise.resolve() })
    expect(select).toHaveBeenCalledTimes(1)
    expect(answer).toHaveBeenCalledTimes(1)

    await act(async () => { discuss.props.onClick(); await Promise.resolve(); await Promise.resolve() })
    expect(dismiss).toHaveBeenCalledOnce()
  })

  it('keeps the wire code of a rejected answer visible', async () => {
    const answer = vi.fn(async () => {
      throw Object.assign(new Error('writer held'), { code: 'session/writer-held' })
    })
    const fixture = props({ matched: wait(answer), t: locale(en) })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })
    await act(async () => { approve(card, en['plan.approve']).props.onClick(); await Promise.resolve(); await Promise.resolve() })
    expect(card.root.findAllByProps({ role: 'status' }).some(node =>
      node.children.join('').includes('session/writer-held'),
    )).toBe(true)
  })

  it('resets terminal action state when the registered boundary receives a different wait', async () => {
    const first = vi.fn(async () => { throw new Error('already-settled') })
    const second = vi.fn(async () => undefined)
    const fixture = props({ matched: wait(first, 'plan-1'), t: locale(en) })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })
    await act(async () => { approve(card, en['plan.approve']).props.onClick(); await Promise.resolve(); await Promise.resolve() })
    expect(approve(card, en['plan.approve']).props.disabled).toBe(true)

    const replacement = { ...fixture, matched: wait(second, 'plan-2') }
    await act(async () => { card.update(<PlanReviewCard {...replacement as never} />) })
    expect(card.root.findByProps({ 'data-plan-review-key': 'plan-2' })).toBeDefined()
    expect(approve(card, en['plan.approve']).props.disabled).toBe(false)
    expect(card.root.findAllByProps({ role: 'status' }).some(node => node.children.includes(en['plan.responseRejected']))).toBe(false)
    await act(async () => { approve(card, en['plan.approve']).props.onClick(); await Promise.resolve(); await Promise.resolve() })
    expect(second).toHaveBeenCalledOnce()
  })

  it('renders localized cancellation rejection and leaves the uncommitted action retryable', async () => {
    const cancel = vi.fn(async () => { throw new Error('already-settled') })
    const fixture = props({ matched: wait(undefined, 'plan-1', cancel), t: locale(zh) })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })

    const discuss = card.root.findAllByType('button').find(button => button.children.includes(zh['plan.discuss']))!
    await act(async () => { discuss.props.onClick(); await Promise.resolve(); await Promise.resolve() })
    expect(cancel).toHaveBeenCalledOnce()
    expect(card.root.findAllByProps({ role: 'status' }).some(node =>
      node.children.includes(zh['plan.cancelRejected']),
    )).toBe(true)
    expect(approve(card, zh['plan.approve']).props.disabled).toBe(false)
  })

  it('starts at most one approval operation for same-tick gestures', async () => {
    let resolveCommit!: (outcome: { committed: boolean }) => void
    const select = vi.fn(() => new Promise<{ committed: boolean }>(resolve => { resolveCommit = resolve }))
    const answer = vi.fn(async () => undefined)
    const fixture = props({ matched: wait(answer), select })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })
    await act(async () => { chooseExecution(card) })
    expect(select).not.toHaveBeenCalled()

    const button = approve(card)
    await act(async () => { button.props.onClick(); button.props.onClick(); await Promise.resolve() })
    expect(select).toHaveBeenCalledWith(executionSelection)
    expect(select).toHaveBeenCalledTimes(1)
    expect(answer).not.toHaveBeenCalled()

    await act(async () => { resolveCommit(REFUSED); await Promise.resolve(); await Promise.resolve() })
  })

  it('cannot answer before the execution-model commit resolves', async () => {
    let resolveCommit!: (outcome: { committed: boolean }) => void
    const select = vi.fn(() => new Promise<{ committed: boolean }>(resolve => { resolveCommit = resolve }))
    const answer = vi.fn(async () => undefined)
    const fixture = props({ matched: wait(answer), select })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })
    await act(async () => { chooseExecution(card) })
    expect(select).not.toHaveBeenCalled()

    await act(async () => { approve(card).props.onClick(); await Promise.resolve() })
    expect(approve(card).props.disabled).toBe(true)
    expect(answer).not.toHaveBeenCalled()

    await act(async () => { resolveCommit(COMMITTED); await Promise.resolve(); await Promise.resolve() })
    expect(select.mock.invocationCallOrder[0]).toBeLessThan(answer.mock.invocationCallOrder[0]!)
  })

  it('withdraws the takeover through the Host generation that exposes dismiss()', async () => {
    const answer = vi.fn(async () => undefined)
    const cancel = vi.fn(async () => undefined)
    const dismiss = vi.fn(async () => undefined)
    const fixture = props({ matched: wait(answer, 'plan-1', cancel, dismiss), t: locale(en) })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })

    const discuss = card.root.findAllByType('button').find(button => button.children.includes(en['plan.discuss']))!
    await act(async () => { discuss.props.onClick(); await Promise.resolve(); await Promise.resolve() })

    expect(dismiss).toHaveBeenCalledOnce()
    expect(cancel).not.toHaveBeenCalled()
    expect(card.root.findAllByProps({ role: 'status' }).every(node => node.children.length === 0)).toBe(true)
    // A settled withdrawal leaves the card inert until the Host withdraws it.
    expect(approve(card, en['plan.approve']).props.disabled).toBe(true)
  })

  it('names a Host that exposes no withdrawal verb instead of guessing one', async () => {
    const fixture = props({ matched: wait(undefined, 'plan-1'), t: locale(en) })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })

    const discuss = card.root.findAllByType('button').find(button => button.children.includes(en['plan.discuss']))!
    await act(async () => { discuss.props.onClick(); await Promise.resolve(); await Promise.resolve() })

    expect(card.root.findAllByProps({ role: 'status' }).some(node =>
      node.children.includes(en['plan.dismissUnsupported']),
    )).toBe(true)
  })

  it('sends typed feedback with a declined Plan instead of a bare option label', async () => {
    const answer = vi.fn(async () => undefined)
    const fixture = props({ matched: wait(answer), t: locale(en) })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })

    await act(async () => {
      card.root.findByProps({ 'aria-label': en['plan.feedback'] }).props.onChange({ target: { value: '  split the migration  ' } })
    })
    const keep = card.root.findAllByType('button').find(button => button.children.includes(en['plan.keep']))!
    await act(async () => { keep.props.onClick(); await Promise.resolve(); await Promise.resolve() })

    // Official single-select convention: custom text replaces the option list,
    // and plan mode reads it as the feedback it reports to the model.
    expect(answer).toHaveBeenCalledWith({
      answers: [{ id: 'approve-plan', selected: [], custom: 'split the migration' }],
    })
  })

  it('declines without feedback text exactly as a bare option answer', async () => {
    const answer = vi.fn(async () => undefined)
    const fixture = props({ matched: wait(answer), t: locale(en) })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })

    const keep = card.root.findAllByType('button').find(button => button.children.includes(en['plan.keep']))!
    await act(async () => { keep.props.onClick(); await Promise.resolve(); await Promise.resolve() })

    expect(answer).toHaveBeenCalledWith({
      answers: [{ id: 'approve-plan', selected: ['Keep planning'] }],
    })
  })

  it('answers a committed switch without any Main-default compensation notice', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const answer = vi.fn(async () => undefined)
    const select = vi.fn(async () => COMMITTED)
    const fixture = props({ matched: wait(answer), select, t: locale(en) })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })
    await act(async () => { chooseExecution(card) })
    await act(async () => { approve(card, en['plan.approve']).props.onClick(); await Promise.resolve(); await Promise.resolve() })

    expect(answer).toHaveBeenCalledOnce()
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('arms the goal with the plan before approving', async () => {
    const answer = vi.fn(async () => undefined)
    // Named goalCreate: a local `create` would shadow react-test-renderer's.
    const goalCreate = vi.fn(async () => ({ ok: true, value: { ref: { id: 'goal-1', revision: 1 } } }))
    const fixture = props({
      matched: wait(answer),
      goalRemote: () => ({ create: goalCreate, get: acceptingGoalRemote().get, clear: acceptingGoalRemote().clear }),
      t: locale(zh),
    })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })

    const goalButton = card.root.findAllByType('button').find(button => button.children.includes(zh['plan.goalRun']))!
    expect(goalButton.props.disabled).toBe(false)
    await actClick(() => goalButton.props.onClick())

    // The objective must NOT carry the plan body: the round driver injects it into
    // every round, so a body is re-billed per round. This fixture injects no
    // planEvent lookup, so the objective also falls back to the search
    // instruction — the pointer the model can still follow.
    expect(goalCreate).toHaveBeenCalledOnce()
    const objective = (goalCreate.mock.calls[0]![1] as { objective: string }).objective
    expect(objective).toContain('持续推进本次会话里已批准的计划直到完成。')
    expect(objective).toContain('session_event_search')
    // The address survives only as a human-facing cross-reference.
    expect(objective).toContain('dsh-resource://plan-review/session-1/plan-1')
    expect(objective).not.toContain('# Plan')
    expect(goalCreate.mock.calls[0]![0]).toBe('session-1')
    expect(answer).toHaveBeenCalledOnce()
    // The goal is armed first: an approved Plan with no goal would leave the
    // round driver with nothing to carry.
    expect(goalCreate.mock.invocationCallOrder[0]).toBeLessThan(answer.mock.invocationCallOrder[0]!)
    expect(card.root.findAllByProps({ role: 'status' }).some(node => node.children.length === 0)).toBe(true)
  })

  it('keeps the Plan pending when the goal cannot be set', async () => {
    const answer = vi.fn(async () => undefined)
    const goalCreate = vi.fn(async () => ({ ok: false, error: { code: 'GOAL_AGENT_NOT_LIVE', message: 'agent is gone' } }))
    const fixture = props({
      matched: wait(answer),
      goalRemote: () => ({ create: goalCreate, get: acceptingGoalRemote().get, clear: acceptingGoalRemote().clear }),
      t: locale(zh),
    })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })

    await actClick(() => card.root.findAllByType('button').find(button => button.children.includes(zh['plan.goalRun']))!.props.onClick())

    expect(answer).not.toHaveBeenCalled()
    const status = card.root.findAllByProps({ role: 'status' }).map(node => node.children.join('')).join('|')
    expect(status).toContain(zh['plan.goalFailed'].replace('{message}', 'GOAL_AGENT_NOT_LIVE: agent is gone'))
    // The refusal is a plain failure, not a settled response: the Plan stays approvable.
    expect(approve(card, zh['plan.approve']).props.disabled).toBe(false)
  })

  it('reports a replaced goal and still approves the Plan', async () => {
    const answer = vi.fn(async () => undefined)
    let created = 0
    const goalCreate = vi.fn(async () => {
      created += 1
      return created === 1
        ? { ok: false, error: { code: 'GOAL_ALREADY_EXISTS', message: 'already active' } }
        : { ok: true, value: { ref: { id: 'goal-2', revision: 1 } } }
    })
    const fixture = props({
      matched: wait(answer),
      goalRemote: () => ({ create: goalCreate, get: acceptingGoalRemote().get, clear: acceptingGoalRemote().clear }),
      t: locale(zh),
    })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })

    await actClick(() => card.root.findAllByType('button').find(button => button.children.includes(zh['plan.goalRun']))!.props.onClick())

    expect(goalCreate).toHaveBeenCalledTimes(2)
    expect(answer).toHaveBeenCalledOnce()
    expect(card.root.findAllByProps({ role: 'status' }).some(node =>
      node.children.join('').includes(zh['plan.goalReplaced']),
    )).toBe(true)
  })

  it('disables the goal action when the deployment mounts no goal service', async () => {
    const fixture = props({ goalRemote: () => undefined, t: locale(zh) })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })

    const goalButton = card.root.findAllByType('button').find(button => button.children.includes(zh['plan.goalRun']))!
    expect(goalButton.props.disabled).toBe(true)
    expect(goalButton.props.title).toBe(zh['plan.goalUnsupported'])
    // The other actions keep working without the goal service.
    expect(approve(card, zh['plan.approve']).props.disabled).toBe(false)
  })

  it('shows only the official summary and drives the full-plan sidebar preview', async () => {
    const open = vi.fn(() => true)
    const stopAutoOpen = vi.fn()
    const autoOpen = vi.fn(() => stopAutoOpen)
    const matched = {
      ...wait(),
      questions: [{
        ...wait().questions[0]!,
        detail: '# Shipping the parser\n\nFirst paragraph of the plan.\n\n- a detail line only the sidebar should show',
      }],
    }
    const fixture = props({
      matched: matched as never,
      planPreview: { available: () => true, open, autoOpen },
      t: locale(en),
    })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })

    // The card body carries the two-part summary, never the whole document.
    const summary = card.root.findByProps({ 'data-plan-review-summary': true })
    expect(summary.children.join('')).toBe('Shipping the parser')
    const rendered = textContent(card.root)
    expect(rendered).toContain('First paragraph of the plan.')
    expect(rendered).not.toContain('a detail line only the sidebar should show')

    // Mounting auto-opens the sidebar preview exactly once, with this request's identity.
    expect(autoOpen).toHaveBeenCalledExactlyOnceWith('session-1', expect.objectContaining({ plan: expect.any(String) }), 'plan-1')

    const preview = card.root.findByProps({ 'data-plan-preview-open': true })
    expect(preview.children.join('')).toBe(en['plan.openFull'])
    await actClick(() => preview.props.onClick())
    expect(open).toHaveBeenCalledExactlyOnceWith('session-1', expect.objectContaining({ id: 'approve-plan' }), 'plan-1')

    await act(async () => { card.unmount() })
    expect(stopAutoOpen).toHaveBeenCalledOnce()
  })

  it('hides the preview action when no opener entry is registered', async () => {
    const fixture = props({ t: locale(en) })
    let card!: ReturnType<typeof create>
    await act(async () => { card = create(<PlanReviewCard {...fixture as never} />) })
    expect(card.root.findAllByProps({ 'data-plan-preview-open': true })).toHaveLength(0)
  })
})
