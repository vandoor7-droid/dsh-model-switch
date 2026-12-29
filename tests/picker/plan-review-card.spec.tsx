// @vitest-environment happy-dom

/**
 * Plan Review takeover card: approvals, keeps, withdrawals, goal handoff and
 * the sidebar preview. Migrated from react-test-renderer to a real DOM root;
 * every original behavior assertion is preserved.
 */

import { act, type ButtonHTMLAttributes, type ReactElement, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

const composerStub = vi.hoisted(() => ({
  crash: false,
  onDraftChange: undefined as undefined | ((selection: { provider: string, model: string }) => void),
}))

vi.mock('@deepseek-ai/dsh-client-ui-primitives', () => ({
  Button: ({ children, icon, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { icon?: ReactNode }) => <button {...props}>{icon}{children}</button>,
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
  ComposerPicker: (props: {
    tone?: string
    embedded?: boolean
    onDraftChange?: (selection: { provider: string, model: string }) => void
  }) => {
    if (composerStub.crash) throw new Error('directory exploded')
    composerStub.onDraftChange = props.onDraftChange
    return <div data-composer-picker data-tone={props.tone} data-embedded={props.embedded === true ? 'true' : undefined} />
  },
}))

import { PlanReviewCard } from '../../src/client/picker/PlanReviewCard.tsx'
import { en, zh, type PickerKey } from '../../src/client/picker/locales.ts'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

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

/**
 * One released pending-question carrier for the card.
 *
 * Mirrors the official card's own state: `getSnapshot().channel` is the answer
 * surface, and it becomes `none` once the question settles. A fixture that never
 * settles (\`settles: false\`) reproduces the reported freeze, where the Host keeps
 * waiting after the action reported success.
 */
function wait(
  answer = vi.fn(async () => undefined),
  key = 'plan-1',
  cancel?: () => Promise<void>,
  dismiss?: () => Promise<void>,
  options: { settles?: boolean } = {},
) {
  let channel: 'waterfall' | 'none' = 'waterfall'
  const settles = options.settles !== false
  const settle = (): void => { if (settles) channel = 'none' }
  return {
    kind: 'plan-review', key, sessionId: 'session-1', dismissal: 'cancel' as const,
    answer: async (...args: unknown[]) => { await answer(...args); settle() },
    getSnapshot: () => ({ state: 'open', waitState: 'editing', countdown: undefined, channel, closed: false }),
    ...(cancel === undefined ? {} : { cancel }),
    ...(dismiss === undefined ? {} : { dismiss: async () => { await dismiss(); settle() } }),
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

const mounted: Array<{ container: HTMLDivElement, root: Root }> = []

afterEach(async () => {
  for (const entry of mounted.splice(0)) {
    await act(async () => { entry.root.unmount() })
    entry.container.remove()
  }
  composerStub.crash = false
  document.body.replaceChildren()
})

interface Bench {
  container: HTMLDivElement
  update: (element: ReactElement) => Promise<void>
  unmount: () => Promise<void>
}

async function mountCard(fixture: Record<string, unknown>): Promise<Bench> {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  mounted.push({ container, root })
  await act(async () => { root.render(<PlanReviewCard {...fixture as never} />) })
  return {
    container,
    update: async (element: ReactElement) => { await act(async () => { root.render(element) }) },
    unmount: async () => { await act(async () => { root.unmount() }) },
  }
}

function buttons(container: HTMLElement): HTMLButtonElement[] {
  return [...container.querySelectorAll<HTMLButtonElement>('button')]
}

function buttonWithText(container: HTMLElement, label: string): HTMLButtonElement {
  const hit = buttons(container).find(button => (button.textContent ?? '').includes(label))
  if (hit === undefined) throw new Error('button not found: ' + label)
  return hit
}

/** Every inline status line the card renders (empty ones included). */
function statusTexts(container: HTMLElement): string[] {
  return [...container.querySelectorAll('[role="status"]')].map(node => node.textContent ?? '')
}

/** Type into the controlled feedback field the way a user does. */
function typeInto(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

async function chooseExecution(next = executionSelection): Promise<void> {
  await act(async () => { composerStub.onDraftChange?.(next) })
}

function approve(card: Bench, label = 'plan.approve'): HTMLButtonElement {
  return buttonWithText(card.container, label)
}
/** The Keep (decline) action; the plan review's non-terminal exit. */
function keep(card: Bench, label = 'plan.keep'): HTMLButtonElement {
  return buttonWithText(card.container, label)
}
/** The Discuss (withdraw) action; interrupts the turn instead of answering. */
function discuss(card: Bench, label = 'plan.discuss'): HTMLButtonElement {
  return buttonWithText(card.container, label)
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
    const card = await mountCard(fixture)
    expect(approve(card, en['plan.approve']).disabled).toBe(false)
    await act(async () => { approve(card, en['plan.approve']).click() })
    expect(answer).toHaveBeenCalledOnce()
    expect(fixture.select).not.toHaveBeenCalled()
    await card.unmount()
  })

  it('keeps a localized Plan picker diagnostic mounted and retries the failed subtree', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    composerStub.crash = true
    const card = await mountCard(props({ t: locale(zh) }))
    const diagnostic = card.container.querySelector<HTMLElement>('[data-dsh-ms-plan-picker-error]')
    expect(diagnostic).not.toBeNull()
    expect(diagnostic?.querySelector('span')?.textContent).toBe('执行模型选择器出错：directory exploded')
    composerStub.crash = false
    await act(async () => { diagnostic?.querySelector<HTMLButtonElement>('button')?.click() })
    expect(card.container.querySelector('[data-composer-picker]')).not.toBeNull()
    error.mockRestore()
  })

  it('puts a capsule execution picker on the left of the action row', async () => {
    const card = await mountCard(props({ t: locale(zh) }))
    const picker = card.container.querySelector<HTMLElement>('[data-composer-picker]')
    expect(picker?.getAttribute('data-tone')).toBe('capsule')
    expect(picker?.getAttribute('data-embedded')).toBe('true')
    expect(card.container.querySelector(`[aria-label="${zh['plan.execution']}"]`)).not.toBeNull()
    expect(buttons(card.container).some(button => (button.textContent ?? '').includes(zh['plan.discuss']))).toBe(true)
    expect(buttons(card.container).some(button => (button.textContent ?? '').includes(zh['plan.keep']))).toBe(true)
    expect(buttons(card.container).some(button => (button.textContent ?? '').includes(zh['plan.approve']))).toBe(true)
  })

  it('refreshes the native binding on mount', async () => {
    const fixture = props({ t: locale(zh) })
    await mountCard(fixture)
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
    const card = await mountCard(fixture)
    const alert = card.container.querySelector<HTMLElement>('[data-provider-lock-failed]')
    expect(alert?.getAttribute('role')).toBe('alert')
    const copy = [...(alert?.querySelectorAll('span') ?? [])].map(span => span.textContent ?? '').join('')
    expect(copy).toContain(zh['lock.readFailed'])
  })

  it('disables approval of a non-Antigravity execution model after native session startup', async () => {
    const fixture = props({
      providerLockStore: {
        subscribe: () => () => undefined,
        getSnapshot: () => lockedLockSnapshot,
      },
    })
    const card = await mountCard(fixture)

    expect(approve(card).disabled).toBe(true)
  })

  it('does not treat a drafted Agent as current when the directory has no provider', async () => {
    const fixture = props({
      roleOf: (key: string) => key === 'antigravity' ? 'agent' : 'llm',
    })
    fixture.setSnapshot({ ...baseSnapshot, current: null })
    const card = await mountCard(fixture)
    await chooseExecution({ provider: 'antigravity', model: 'gemini' })
    expect(approve(card).disabled).toBe(true)
  })

  it('allows Approve for the current Agent after history', async () => {
    const current = { provider: 'cursor-agent', model: 'composer-2.5' }
    const fixture = props({
      roleOf: (key: string) => key === 'cursor-agent' ? 'agent' : 'llm',
    })
    fixture.setSnapshot({ ...baseSnapshot, current })
    const card = await mountCard(fixture)
    expect(approve(card).disabled).toBe(false)
  })

  it('keeps Approve disabled until the rendered execution picker is ready', async () => {
    const fixture = props()
    fixture.setSnapshot({ ...baseSnapshot, current: null })
    const card = await mountCard(fixture)
    expect(card.container.querySelector('[data-composer-picker]')).not.toBeNull()
    expect(approve(card).disabled).toBe(true)

    fixture.setSnapshot(baseSnapshot)
    await card.update(<PlanReviewCard {...fixture as never} />)
    expect(approve(card).disabled).toBe(false)
  })

  it('keeps a rejected approval visible, shows a localized error, and retries it', async () => {
    const answer = vi.fn(async () => undefined)
    const select = vi.fn<() => Promise<{ committed: boolean }>>()
      .mockResolvedValueOnce(REFUSED)
      .mockResolvedValueOnce(COMMITTED)
    const fixture = props({ matched: wait(answer), select, t: locale(zh) })
    fixture.setSnapshot({ ...baseSnapshot, error: null })
    const card = await mountCard(fixture)
    await chooseExecution()
    expect(select).not.toHaveBeenCalled()

    await act(async () => { approve(card, zh['plan.approve']).click(); await Promise.resolve(); await Promise.resolve() })
    expect(card.container.querySelector('[data-plan-review-key="plan-1"]')).not.toBeNull()
    expect(statusTexts(card.container).some(text => text.includes(zh['plan.modelFailed']))).toBe(true)
    expect(approve(card, zh['plan.approve']).disabled).toBe(false)
    expect(answer).not.toHaveBeenCalled()

    await act(async () => { approve(card, zh['plan.approve']).click(); await Promise.resolve(); await Promise.resolve() })
    expect(select).toHaveBeenNthCalledWith(1, executionSelection)
    expect(select).toHaveBeenNthCalledWith(2, executionSelection)
    expect(select).toHaveBeenCalledTimes(2)
    expect(answer).toHaveBeenCalledTimes(1)
  })

  it('approves the unchanged execution model without a redundant commit', async () => {
    const answer = vi.fn(async () => undefined)
    const select = vi.fn(async () => false)
    const fixture = props({ matched: wait(answer), select })
    const card = await mountCard(fixture)

    await act(async () => { approve(card).click() })
    expect(select).not.toHaveBeenCalled()
    expect(answer).toHaveBeenCalledOnce()
    expect(approve(card).disabled).toBe(true)
  })

  it('commits the model picked on the card even when the plan is kept', async () => {
    const answer = vi.fn(async () => undefined)
    const select = vi.fn(async () => COMMITTED)
    const fixture = props({ matched: wait(answer), select, t: locale(zh) })
    const card = await mountCard(fixture)
    await chooseExecution()
    expect(select).not.toHaveBeenCalled()

    await act(async () => { keep(card, zh['plan.keep']).click(); await Promise.resolve(); await Promise.resolve() })
    expect(select).toHaveBeenCalledWith(executionSelection)
    expect(select).toHaveBeenCalledTimes(1)
    expect(answer).toHaveBeenCalledOnce()
  })

  it('keeps the plan open when the kept model cannot be committed', async () => {
    const answer = vi.fn(async () => undefined)
    const select = vi.fn(async () => REFUSED)
    const fixture = props({ matched: wait(answer), select, t: locale(zh) })
    const card = await mountCard(fixture)
    await chooseExecution()

    await act(async () => { keep(card, zh['plan.keep']).click(); await Promise.resolve(); await Promise.resolve() })
    // The review stays pending and says why; the stale model is never answered.
    expect(card.container.querySelector('[data-plan-review-key="plan-1"]')).not.toBeNull()
    expect(statusTexts(card.container).some(text => text.includes(zh['plan.modelFailed']))).toBe(true)
    expect(answer).not.toHaveBeenCalled()
    expect(keep(card, zh['plan.keep']).disabled).toBe(false)
  })

  it('commits the model picked on the card before withdrawing to the composer', async () => {
    const answer = vi.fn(async () => undefined)
    const select = vi.fn(async () => COMMITTED)
    const cancel = vi.fn(async () => undefined)
    const fixture = props({ matched: wait(answer), select, cancelTurn: cancel, t: locale(zh) })
    const card = await mountCard(fixture)
    await chooseExecution()

    await act(async () => { discuss(card, zh['plan.discuss']).click(); await Promise.resolve(); await Promise.resolve() })
    expect(select).toHaveBeenCalledWith(executionSelection)
    expect(cancel).toHaveBeenCalledWith('session-1')
  })

  it('uses PendingQuestion.answer as a one-way local settlement', async () => {
    const answer = vi.fn(async () => undefined)
    const select = vi.fn(async () => COMMITTED)
    const fixture = props({ matched: wait(answer), select, t: locale(en) })
    const card = await mountCard(fixture)
    await chooseExecution()
    expect(select).not.toHaveBeenCalled()

    await act(async () => { approve(card, en['plan.approve']).click(); await Promise.resolve(); await Promise.resolve() })
    expect(select).toHaveBeenCalledWith(executionSelection)
    expect(select).toHaveBeenCalledOnce()
    expect(answer).toHaveBeenCalledOnce()
    expect(statusTexts(card.container).every(text => text === '')).toBe(true)
    expect(approve(card, en['plan.approve']).disabled).toBe(true)
  })

  it('fails closed when another client wins the non-atomic response race after commit', async () => {
    const answer = vi.fn(async () => { throw new Error('already-settled') })
    const select = vi.fn(async () => COMMITTED)
    const dismiss = vi.fn(async () => undefined)
    const fixture = props({ matched: wait(answer, 'plan-1', undefined, dismiss), select, t: locale(en) })
    const card = await mountCard(fixture)
    await chooseExecution()
    expect(select).not.toHaveBeenCalled()

    await act(async () => { approve(card, en['plan.approve']).click(); await Promise.resolve(); await Promise.resolve() })
    expect(select).toHaveBeenCalledWith(executionSelection)
    expect(select).toHaveBeenCalledTimes(1)
    expect(answer).toHaveBeenCalledTimes(1)
    expect(approve(card, en['plan.approve']).disabled).toBe(true)
    // A settled request closes the answering actions, but never the takeover
    // itself: the withdrawal action and the reload affordance stay reachable.
    expect(approve(card, en['plan.approve']).disabled).toBe(true)
    const discussButton = buttonWithText(card.container, en['plan.discuss'])
    expect(discussButton.disabled).toBe(false)
    expect(buttons(card.container).some(button => (button.textContent ?? '').includes(en['action.reload']))).toBe(true)
    expect(statusTexts(card.container).some(text => text.includes(en['plan.responseRejected']))).toBe(true)

    await act(async () => { approve(card, en['plan.approve']).click(); await Promise.resolve() })
    expect(select).toHaveBeenCalledTimes(1)
    expect(answer).toHaveBeenCalledTimes(1)

    await act(async () => { discussButton.click(); await Promise.resolve(); await Promise.resolve() })
    expect(dismiss).toHaveBeenCalledOnce()
  })

  it('keeps the wire code of a rejected answer visible', async () => {
    const answer = vi.fn(async () => {
      throw Object.assign(new Error('writer held'), { code: 'session/writer-held' })
    })
    const fixture = props({ matched: wait(answer), t: locale(en) })
    const card = await mountCard(fixture)
    await act(async () => { approve(card, en['plan.approve']).click(); await Promise.resolve(); await Promise.resolve() })
    expect(statusTexts(card.container).some(text => text.includes('session/writer-held'))).toBe(true)
  })

  it('resets terminal action state when the registered boundary receives a different wait', async () => {
    const first = vi.fn(async () => { throw new Error('already-settled') })
    const second = vi.fn(async () => undefined)
    const fixture = props({ matched: wait(first, 'plan-1'), t: locale(en) })
    const card = await mountCard(fixture)
    await act(async () => { approve(card, en['plan.approve']).click(); await Promise.resolve(); await Promise.resolve() })
    expect(approve(card, en['plan.approve']).disabled).toBe(true)

    const replacement = { ...fixture, matched: wait(second, 'plan-2') }
    await card.update(<PlanReviewCard {...replacement as never} />)
    expect(card.container.querySelector('[data-plan-review-key="plan-2"]')).not.toBeNull()
    expect(approve(card, en['plan.approve']).disabled).toBe(false)
    expect(statusTexts(card.container).some(text => text.includes(en['plan.responseRejected']))).toBe(false)
    await act(async () => { approve(card, en['plan.approve']).click(); await Promise.resolve(); await Promise.resolve() })
    expect(second).toHaveBeenCalledOnce()
  })

  it('renders localized cancellation rejection and leaves the uncommitted action retryable', async () => {
    const cancel = vi.fn(async () => { throw new Error('already-settled') })
    const fixture = props({ matched: wait(undefined, 'plan-1', cancel), t: locale(zh) })
    const card = await mountCard(fixture)

    const discussButton = buttonWithText(card.container, zh['plan.discuss'])
    await act(async () => { discussButton.click(); await Promise.resolve(); await Promise.resolve() })
    expect(cancel).toHaveBeenCalledOnce()
    expect(statusTexts(card.container).some(text => text.includes(zh['plan.cancelRejected']))).toBe(true)
    expect(approve(card, zh['plan.approve']).disabled).toBe(false)
  })

  it('starts at most one approval operation for same-tick gestures', async () => {
    let resolveCommit!: (outcome: { committed: boolean }) => void
    const select = vi.fn(() => new Promise<{ committed: boolean }>(resolve => { resolveCommit = resolve }))
    const answer = vi.fn(async () => undefined)
    const fixture = props({ matched: wait(answer), select })
    const card = await mountCard(fixture)
    await chooseExecution()
    expect(select).not.toHaveBeenCalled()

    const button = approve(card)
    await act(async () => { button.click(); button.click(); await Promise.resolve() })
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
    const card = await mountCard(fixture)
    await chooseExecution()
    expect(select).not.toHaveBeenCalled()

    await act(async () => { approve(card).click(); await Promise.resolve() })
    expect(approve(card).disabled).toBe(true)
    expect(answer).not.toHaveBeenCalled()

    await act(async () => { resolveCommit(COMMITTED); await Promise.resolve(); await Promise.resolve() })
    expect(select.mock.invocationCallOrder[0]).toBeLessThan(answer.mock.invocationCallOrder[0]!)
  })

  it('withdraws the takeover through the Host generation that exposes dismiss()', async () => {
    const answer = vi.fn(async () => undefined)
    const cancel = vi.fn(async () => undefined)
    const dismiss = vi.fn(async () => undefined)
    const fixture = props({ matched: wait(answer, 'plan-1', cancel, dismiss), t: locale(en) })
    const card = await mountCard(fixture)

    const discussButton = buttonWithText(card.container, en['plan.discuss'])
    await act(async () => { discussButton.click(); await Promise.resolve(); await Promise.resolve() })

    expect(dismiss).toHaveBeenCalledOnce()
    expect(cancel).not.toHaveBeenCalled()
    expect(statusTexts(card.container).every(text => text === '')).toBe(true)
    // A settled withdrawal leaves the card inert until the Host withdraws it.
    expect(approve(card, en['plan.approve']).disabled).toBe(true)
  })

  it('withdraws and stays reachable when an ended turn leaves the review pending', async () => {
    // The reported bug: the turn had already finished, so the official cancel()
    // resolved as a no-op, nothing withdrew the question, and the card locked
    // every action. The withdrawal must still run, and an ineffective one must
    // not leave the card frozen.
    const answer = vi.fn(async () => undefined)
    const cancel = vi.fn(async () => undefined)
    const dismiss = vi.fn(async () => undefined)
    const matched = wait(answer, 'plan-1', cancel, dismiss, { settles: false })
    const fixture = props({ matched, cancelTurn: async () => undefined, t: locale(en) })
    const card = await mountCard(fixture)

    await act(async () => { discuss(card, en['plan.discuss']).click(); await Promise.resolve(); await Promise.resolve() })

    expect(dismiss).toHaveBeenCalledOnce()
    expect(statusTexts(card.container).every(text => text === '')).toBe(true)
    expect(approve(card, en['plan.approve']).disabled).toBe(false)
    expect(buttonWithText(card.container, en['plan.discuss']).disabled).toBe(false)
  })

  it('names a Host that exposes no withdrawal verb instead of guessing one', async () => {
    const fixture = props({ matched: wait(undefined, 'plan-1'), t: locale(en) })
    const card = await mountCard(fixture)

    const discussButton = buttonWithText(card.container, en['plan.discuss'])
    await act(async () => { discussButton.click(); await Promise.resolve(); await Promise.resolve() })

    expect(statusTexts(card.container).some(text => text.includes(en['plan.dismissUnsupported']))).toBe(true)
  })

  it('sends typed feedback with a declined Plan instead of a bare option label', async () => {
    const answer = vi.fn(async () => undefined)
    const fixture = props({ matched: wait(answer), t: locale(en) })
    const card = await mountCard(fixture)

    await act(async () => {
      const field = card.container.querySelector<HTMLInputElement>(`input[aria-label="${en['plan.feedback']}"]`)
      if (field === null) throw new Error('feedback field is not rendered')
      typeInto(field, '  split the migration  ')
    })
    const keepButton = buttonWithText(card.container, en['plan.keep'])
    await act(async () => { keepButton.click(); await Promise.resolve(); await Promise.resolve() })

    // Official single-select convention: custom text replaces the option list,
    // and plan mode reads it as the feedback it reports to the model.
    expect(answer).toHaveBeenCalledWith({
      answers: [{ id: 'approve-plan', selected: [], custom: 'split the migration' }],
    })
  })

  it('declines without feedback text exactly as a bare option answer', async () => {
    const answer = vi.fn(async () => undefined)
    const fixture = props({ matched: wait(answer), t: locale(en) })
    const card = await mountCard(fixture)

    const keepButton = buttonWithText(card.container, en['plan.keep'])
    await act(async () => { keepButton.click(); await Promise.resolve(); await Promise.resolve() })

    expect(answer).toHaveBeenCalledWith({
      answers: [{ id: 'approve-plan', selected: ['Keep planning'] }],
    })
  })

  it('answers a committed switch without any Main-default compensation notice', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const answer = vi.fn(async () => undefined)
    const select = vi.fn(async () => COMMITTED)
    const fixture = props({ matched: wait(answer), select, t: locale(en) })
    const card = await mountCard(fixture)
    await chooseExecution()
    await act(async () => { approve(card, en['plan.approve']).click(); await Promise.resolve(); await Promise.resolve() })

    expect(answer).toHaveBeenCalledOnce()
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('arms the goal with the plan before approving', async () => {
    const answer = vi.fn(async () => undefined)
    const goalCreate = vi.fn(async () => ({ ok: true, value: { ref: { id: 'goal-1', revision: 1 } } }))
    const fixture = props({
      matched: wait(answer),
      goalRemote: () => ({ create: goalCreate, get: acceptingGoalRemote().get, clear: acceptingGoalRemote().clear }),
      t: locale(zh),
    })
    const card = await mountCard(fixture)

    const goalButton = buttonWithText(card.container, zh['plan.goalRun'])
    expect(goalButton.disabled).toBe(false)
    await actClick(() => goalButton.click())

    // This fixture injects no planEvent lookup, so the objective cannot point at
    // the logged call and carries the body instead — a search instruction is not
    // a fallback, because `session_event_search` times out on a large session.
    expect(goalCreate).toHaveBeenCalledOnce()
    const objective = (goalCreate.mock.calls[0]![1] as { objective: string }).objective
    expect(objective).toContain('持续推进本次会话里已批准的计划直到完成。')
    expect(objective).toContain('本次已批准计划的正文')
    expect(objective).not.toContain('session_event_search')
    // The address survives only as a human-facing cross-reference.
    // The objective carries no resource address: a dsh-resource plan address is
    // browser-resolved, so the model could never open it.
    expect(objective).not.toContain('dsh-resource://')
    expect(objective).toContain('# Plan')
    // The card says so before the click: the body shape re-sends every round.
    expect(card.container.querySelector('[data-plan-goal-body-fallback]')?.textContent).toBe(zh['plan.goalBodyFallback'])
    expect(goalCreate.mock.calls[0]![0]).toBe('session-1')
    expect(answer).toHaveBeenCalledOnce()
    // The goal is armed first: an approved Plan with no goal would leave the
    // round driver with nothing to carry.
    expect(goalCreate.mock.invocationCallOrder[0]).toBeLessThan(answer.mock.invocationCallOrder[0]!)
    expect(statusTexts(card.container).some(text => text === '')).toBe(true)
  })


  it('writes the document from the card and points the goal at it', async () => {
    const answer = vi.fn(async () => undefined)
    const goalCreate = vi.fn(async () => ({ ok: true, value: { ref: { id: 'goal-1', revision: 1 } } }))
    // The write takes the plan from the card, so it never depends on the log lookup.
    const planWrite = vi.fn(async () => ({ path: '.dsh/plan/plan_20261213-185500_10f08570.md' }))
    const planEvent = vi.fn(async () => ({ readable: true, seq: 7 }))
    const fixture = props({
      matched: wait(answer),
      goalRemote: () => ({ create: goalCreate, get: acceptingGoalRemote().get, clear: acceptingGoalRemote().clear }),
      planEvent,
      planWrite,
      t: locale(zh),
    })
    const card = await mountCard(fixture)

    // A write path is the normal case, so the hint row stays empty; only the body
    // fallback below is worth a line of its own.
    expect(card.container.querySelector('[data-plan-goal-file]')).toBeNull()
    expect(card.container.querySelector('[data-plan-goal-body-fallback]')).toBeNull()

    await actClick(() => buttonWithText(card.container, zh['plan.goalRun']).click())

    // Arming writes with the approved text the card holds.
    expect(planWrite).toHaveBeenCalledWith('session-1', '# Plan', undefined)
    const objective = (goalCreate.mock.calls[0]![1] as { objective: string }).objective
    expect(objective).toContain('read(file_path=".dsh/plan/plan_20261213-185500_10f08570.md")')
    expect(objective).toContain('session_event_read(session_id="session-1", seq=7)')
    expect(objective).not.toContain('本次已批准计划的正文')
  })

  it('still arms with the body when the document cannot be written', async () => {
    const answer = vi.fn(async () => undefined)
    const goalCreate = vi.fn(async () => ({ ok: true, value: { ref: { id: 'goal-1', revision: 1 } } }))
    const planWrite = vi.fn(async () => ({ reason: 'no-workspace' }))
    // The log lookup fails too: this is the shape that used to leave no artifact.
    const planEvent = vi.fn(async () => ({ readable: false }))
    const fixture = props({
      matched: wait(answer),
      goalRemote: () => ({ create: goalCreate, get: acceptingGoalRemote().get, clear: acceptingGoalRemote().clear }),
      planEvent,
      planWrite,
      t: locale(zh),
    })
    const card = await mountCard(fixture)
    await actClick(() => buttonWithText(card.container, zh['plan.goalRun']).click())

    const objective = (goalCreate.mock.calls[0]![1] as { objective: string }).objective
    // No path and no seq: the body rides, and the card names the concrete reason.
    expect(objective).toContain('本次已批准计划的正文')
    expect(card.container.querySelector('[data-plan-goal-file]')).toBeNull()
    const text = card.container.textContent ?? ''
    expect(text).toContain('no-workspace')
  })

  it('keeps the Plan pending when the goal cannot be set', async () => {
    const answer = vi.fn(async () => undefined)
    const goalCreate = vi.fn(async () => ({ ok: false, error: { code: 'GOAL_AGENT_NOT_LIVE', message: 'agent is gone' } }))
    const fixture = props({
      matched: wait(answer),
      goalRemote: () => ({ create: goalCreate, get: acceptingGoalRemote().get, clear: acceptingGoalRemote().clear }),
      t: locale(zh),
    })
    const card = await mountCard(fixture)

    await actClick(() => buttonWithText(card.container, zh['plan.goalRun']).click())

    expect(answer).not.toHaveBeenCalled()
    const status = statusTexts(card.container).join('|')
    expect(status).toContain(zh['plan.goalFailed'].replace('{message}', 'GOAL_AGENT_NOT_LIVE: agent is gone'))
    // The refusal is a plain failure, not a settled response: the Plan stays approvable.
    expect(approve(card, zh['plan.approve']).disabled).toBe(false)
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
    const card = await mountCard(fixture)

    await actClick(() => buttonWithText(card.container, zh['plan.goalRun']).click())

    expect(goalCreate).toHaveBeenCalledTimes(2)
    expect(answer).toHaveBeenCalledOnce()
    expect(statusTexts(card.container).some(text => text.includes(zh['plan.goalReplaced']))).toBe(true)
  })

  it('disables the goal action when the deployment mounts no goal service', async () => {
    const fixture = props({ goalRemote: () => undefined, t: locale(zh) })
    const card = await mountCard(fixture)

    const goalButton = buttonWithText(card.container, zh['plan.goalRun'])
    expect(goalButton.disabled).toBe(true)
    expect(goalButton.title).toBe(zh['plan.goalUnsupported'])
    // The other actions keep working without the goal service.
    expect(approve(card, zh['plan.approve']).disabled).toBe(false)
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
    const card = await mountCard(fixture)

    // The card body carries the two-part summary, never the whole document.
    const summary = card.container.querySelector<HTMLElement>('[data-plan-review-summary]')
    expect(summary?.textContent).toBe('Shipping the parser')
    const rendered = card.container.textContent ?? ''
    expect(rendered).toContain('First paragraph of the plan.')
    expect(rendered).not.toContain('a detail line only the sidebar should show')

    // Mounting auto-opens the sidebar preview exactly once, with this request's identity.
    expect(autoOpen).toHaveBeenCalledExactlyOnceWith('session-1', expect.objectContaining({ plan: expect.any(String) }), 'plan-1')

    const preview = card.container.querySelector<HTMLButtonElement>('[data-plan-preview-open]')
    expect(preview?.textContent).toBe(en['plan.openFull'])
    await actClick(() => preview?.click())
    expect(open).toHaveBeenCalledExactlyOnceWith('session-1', expect.objectContaining({ id: 'approve-plan' }), 'plan-1')

    await card.unmount()
    expect(stopAutoOpen).toHaveBeenCalledOnce()
  })

  it('hides the preview action when no opener entry is registered', async () => {
    const fixture = props({ t: locale(en) })
    const card = await mountCard(fixture)
    expect(card.container.querySelectorAll('[data-plan-preview-open]')).toHaveLength(0)
  })
})

describe('Plan Review group picker', () => {
  const groupView = { provider: 'codex', activeId: '', groups: [
    { id: '', label: '', active: true, blocked: 'already-active' },
    { id: 'free', label: 'Free', active: false, windowTokens: 960000 },
  ] }
  const settle = async (): Promise<void> => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) }) }
  it('commits the model draft then switches the selected group before approving', async () => {
    const answer = vi.fn(async () => undefined)
    const select = vi.fn(async () => COMMITTED)
    const switchGroup = vi.fn(async () => undefined)
    const loadGroups = vi.fn(async () => groupView)
    const fixture = props({ matched: wait(answer), loadGroups, switchGroup, select })
    const { container } = await mountCard(fixture)
    await settle()
    const picker = container.querySelector('select[aria-label="plan.groupAria"]') as HTMLSelectElement | null
    expect(picker).not.toBeNull()
    await act(async () => {
      composerStub.onDraftChange?.({ provider: 'codex', model: 'gpt-5.6-luna' })
    })
    await settle()
    // The model change discarded the cached Host view, so the select can remount
    // while the refreshed view lands; drive the live node instead of the stale one.
    const livePicker = container.querySelector('select[aria-label="plan.groupAria"]') as HTMLSelectElement | null
    expect(livePicker).not.toBeNull()
    await act(async () => {
      livePicker!.value = 'free'
      livePicker!.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await actClick(() => { buttonWithText(container, 'plan.approve').click() })
    expect(select).toHaveBeenCalledTimes(1)
    expect(switchGroup).toHaveBeenCalledWith('session-1', 'codex', 'free', { provider: 'codex', model: 'gpt-5.6-luna' })
    expect(answer).toHaveBeenCalledTimes(1)
    expect(select.mock.invocationCallOrder[0]).toBeLessThan(switchGroup.mock.invocationCallOrder[0]!)
    expect(switchGroup.mock.invocationCallOrder[0]).toBeLessThan(answer.mock.invocationCallOrder[0]!)
  })
  it('keeps the approval pending and shows an error when the group switch is refused', async () => {
    const answer = vi.fn(async () => undefined)
    const switchGroup = vi.fn(async () => { throw new Error('switch-blocked') })
    const fixture = props({ matched: wait(answer), loadGroups: async () => groupView, switchGroup, select: async () => COMMITTED })
    const { container } = await mountCard(fixture)
    await settle()
    const picker = container.querySelector('select[aria-label="plan.groupAria"]') as HTMLSelectElement
    await act(async () => { picker.value = 'free'; picker.dispatchEvent(new Event('change', { bubbles: true })) })
    await actClick(() => { buttonWithText(container, 'plan.approve').click() })
    expect(answer).not.toHaveBeenCalled()
    expect(container.textContent).toContain('plan.groupFailed')
  })
  it('resets the group to default on a supplier change but keeps it for another model of the same supplier', async () => {
    const activeView = { provider: 'codex', activeId: 'free', groups: [
      { id: '', label: '', active: false },
      { id: 'free', label: 'Free', active: true, blocked: 'already-active' },
    ] }
    const fixture = props({ loadGroups: async () => activeView, switchGroup: async () => undefined })
    const { container } = await mountCard(fixture)
    await settle()
    const picker = (): HTMLSelectElement => container.querySelector('select[aria-label="plan.groupAria"]') as HTMLSelectElement
    expect(picker().value).toBe('free')
    await act(async () => { composerStub.onDraftChange?.({ provider: 'codex', model: 'gpt-5.6-luna' }) })
    await settle()
    expect(picker().value).toBe('free')
    await act(async () => { composerStub.onDraftChange?.({ provider: 'ark', model: 'ark-code-latest' }) })
    await settle()
    expect(picker().value).toBe('')
  })
})
