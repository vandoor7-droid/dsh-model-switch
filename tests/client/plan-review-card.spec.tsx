// @vitest-environment happy-dom

import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

// The primitives package ships a loader-wrapped browser bundle this test
// environment cannot import, so the stand-in keeps exactly what the card
// consumes: a Button that renders its label and click handler, the edit
// glyph, and plain-text plan extraction (the first line stands for both
// summary parts).
vi.mock('@deepseek-ai/dsh-client-ui-primitives', async () => {
  const React = await import('react')
  return {
    Button: (props: { children?: unknown, onClick?: () => void, disabled?: boolean }) =>
      React.createElement('button', {
        type: 'button',
        disabled: props.disabled === true,
        onClick: props.onClick,
      }, props.children as never),
    IconEditOutlineRegular: () => React.createElement('span', { 'data-icon-edit': true }),
    extractMarkdownPlainText: (text: string) => text.split('\n')[0] ?? '',
  }
})

// The embedded picker is a pane machine of its own; the stand-in keeps the
// contract the card depends on: it displays the draft it was handed and
// exposes the emit hook the tests feed drafts through.
vi.mock('../../src/client/picker/ComposerPicker.tsx', async () => {
  const React = await import('react')
  const pickerEmit = {
    current: undefined as undefined | ((selection: { provider: string, model: string, reasoningEffort?: string }) => void),
  }
  function ComposerPicker(props: {
    draft?: { provider: string, model: string, reasoningEffort?: string },
    onDraftChange?: (selection: { provider: string, model: string, reasoningEffort?: string }) => void,
  }) {
    React.useEffect(() => {
      pickerEmit.current = selection => { props.onDraftChange?.(selection) }
      return () => { pickerEmit.current = undefined }
    })
    return React.createElement('span', {
      'data-picker': 'true',
      'data-draft-provider': props.draft?.provider ?? '',
      'data-draft-model': props.draft?.model ?? '',
      'data-draft-effort': props.draft?.reasoningEffort ?? '',
    })
  }
  return { ComposerPicker, pickerEmit }
})

import { PlanReviewCard, followSessionSelection, markDraftTouched } from '../../src/client/picker/PlanReviewCard.tsx'
import * as ComposerPickerModule from '../../src/client/picker/ComposerPicker.tsx'
import { zh as pickerZh, en as pickerEn } from '../../src/client/picker/locales.ts'
import { zh as groupZh, en as groupEn } from '../../src/client/group-locales.ts'

interface Selection {
  provider: string
  model: string
  reasoningEffort?: string
}

const pickerEmit = (ComposerPickerModule as unknown as {
  pickerEmit: { current: undefined | ((selection: Selection) => void) }
}).pickerEmit

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const t = (key: string, params?: Record<string, string>): string =>
  params?.group === undefined ? key : `${key}:${params.group}`

function view(groups: readonly unknown[], options: { activeId?: string, autoGroupLabel?: string } = {}) {
  return {
    provider: 'codex',
    activeId: options.activeId ?? '',
    groups,
    ...(options.autoGroupLabel === undefined ? {} : { autoGroupLabel: options.autoGroupLabel }),
  }
}

function rows(...ids: readonly string[]): Array<{ id: string, label: string, active: boolean }> {
  return [{ id: '', label: '', active: false }, ...ids.map(id => ({ id, label: id, active: false }))]
}

function optionOf(select: HTMLSelectElement, value: string): HTMLOptionElement | undefined {
  return [...select.options].find(option => option.value === value)
}

const mounted: Array<{ container: HTMLDivElement, root: Root }> = []

afterEach(async () => {
  for (const entry of mounted.splice(0)) {
    await act(async () => { entry.root.unmount() })
    entry.container.remove()
  }
  document.body.replaceChildren()
})

interface MountOptions {
  current?: Selection | null
  host?: unknown
  local?: unknown
  subscribe?: boolean
  /** Hand-resolved Host answers, for stale-reply and pending-request cases. */
  hostImpl?: () => Promise<unknown>
}

async function mountCard(options: MountOptions = {}) {
  const current = 'current' in options ? options.current ?? null : { provider: 'codex', model: 'probe-main' }
  let directorySnapshot: { current: Selection | null, routable: boolean, groups: unknown[], failures: unknown[], status: string, error: string | null } = {
    current, routable: true, groups: [], failures: [], status: 'ready', error: null,
  }
  let hostValue = options.host
  let localValue = options.local
  const useDirectory = (select: (value: unknown) => unknown) => select(directorySnapshot)
  const useProviderOrder = (select: (value: unknown) => unknown) => select([])
  const useInput = (select: (value: unknown) => unknown) => select({ phase: 'idle' })
  const useSession = (select: (value: unknown) => unknown) => select({ blank: false, running: false, awaitingFirstTurn: false })
  const lockSnapshot = { provider: null, failed: false }
  const providerLockStore = { subscribe: () => () => {}, getSnapshot: () => lockSnapshot }
  const loadGroups = vi.fn(options.hostImpl === undefined
    ? async (..._args: unknown[]) => hostValue
    : () => options.hostImpl!())
  const loadLocalGroups = vi.fn((..._args: unknown[]) => localValue)
  const switchGroup = vi.fn(async (..._args: unknown[]) => undefined)
  const selectModel = vi.fn(async (..._args: unknown[]) => ({ committed: true }))
  const answer = vi.fn(async (..._args: unknown[]) => undefined)
  const settingsListeners = new Set<() => void>()
  const subscribeGroups = vi.fn((listener: () => void) => { settingsListeners.add(listener); return () => { settingsListeners.delete(listener) } })
  const matched = {
    key: 'q1',
    sessionId: 's1',
    dismissal: 'hide',
    questions: [{
      id: 'qid',
      question: 'Approve the plan?',
      detail: '# Plan\nDo the work',
      multiSelect: false,
      intent: { kind: 'plan-review', approve: 'Approve' },
      options: [
        { id: 'o1', label: 'Approve', description: 'Run it' },
        { id: 'o2', label: 'Keep planning', description: 'Not yet' },
      ],
    }],
    getSnapshot: () => ({ channel: 'panel' }),
    answer,
  }
  const planPreview = { available: () => false, open: () => false, autoOpen: () => () => {} }
  const element = (): ReactElement => (
    <PlanReviewCard
      useDirectory={useDirectory as never}
      useProviderOrder={useProviderOrder as never}
      useInput={useInput as never}
      useSession={useSession as never}
      providerLockStore={providerLockStore as never}
      refreshProviderLock={() => {}}
      getDirectorySnapshot={() => directorySnapshot}
      load={() => {}}
      select={selectModel as never}
      catalogRoutes={() => ({})}
      available={true}
      matched={matched as never}
      goalRemote={() => undefined}
      planPreview={planPreview as never}
      loadGroups={loadGroups as never}
      loadLocalGroups={loadLocalGroups as never}
      switchGroup={switchGroup as never}
      {...(options.subscribe === true ? { subscribeGroups: subscribeGroups as never } : {})}
      t={t as never}
    />
  )
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  mounted.push({ container, root })
  const rerender = async (): Promise<void> => { await act(async () => { root.render(element()) }) }
  await rerender()
  const groupSelect = (): HTMLSelectElement => {
    const select = container.querySelector('select[aria-label="plan.groupAria"]')
    if (select === null) throw new Error('group select is not rendered')
    return select as HTMLSelectElement
  }
  const buttonOf = (label: string): HTMLButtonElement => {
    const button = [...container.querySelectorAll('button')].find(candidate => candidate.textContent === label)
    if (button === undefined) throw new Error(`button ${label} is not rendered`)
    return button as HTMLButtonElement
  }
  const draftOf = (): { provider: string, model: string, effort: string } => {
    const picker = container.querySelector('[data-picker]')
    if (picker === null) throw new Error('picker is not rendered')
    return {
      provider: picker.getAttribute('data-draft-provider') ?? '',
      model: picker.getAttribute('data-draft-model') ?? '',
      effort: picker.getAttribute('data-draft-effort') ?? '',
    }
  }
  const chooseGroup = async (value: string): Promise<void> => {
    await act(async () => {
      const select = groupSelect()
      select.value = value
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
  }
  const emitDraft = async (selection: Selection): Promise<void> => {
    await act(async () => { pickerEmit.current?.(selection) })
  }
  const click = async (label: string): Promise<void> => {
    await act(async () => { buttonOf(label).click() })
  }
  const fireSettings = async (): Promise<void> => {
    await act(async () => { for (const listener of [...settingsListeners]) listener() })
  }
  return {
    container, rerender, groupSelect, buttonOf, draftOf, chooseGroup, emitDraft, click, fireSettings,
    loadGroups, loadLocalGroups, switchGroup, selectModel, answer, subscribeGroups,
    setCurrent: (next: Selection | null) => { directorySnapshot = { ...directorySnapshot, current: next } },
    setLocal: (next: unknown) => { localValue = next },
    setHost: (next: unknown) => { hostValue = next },
  }
}

describe('followSessionSelection', () => {
  const untouched = { model: false, effort: false }
  const latest = { provider: 'codex', model: 'probe-main' }

  it('follows the session selection while nothing is drafted', () => {
    expect(followSessionSelection(undefined, latest, untouched)).toBe(latest)
    expect(followSessionSelection(undefined, null, untouched)).toBeUndefined()
  })

  it('keeps the draft when the directory has no selection', () => {
    const draft = { provider: 'codex', model: 'draft-model' }
    expect(followSessionSelection(draft, null, { model: true, effort: true })).toBe(draft)
  })

  it('merges per item: changed items keep the draft, untouched ones follow', () => {
    const draft = { provider: 'codex', model: 'draft-model', reasoningEffort: 'high' }
    const moved = { provider: 'openai', model: 'gpt-main', reasoningEffort: 'low' }
    expect(followSessionSelection(draft, moved, untouched)).toBe(moved)
    expect(followSessionSelection(draft, moved, { model: true, effort: false }))
      .toEqual({ provider: 'codex', model: 'draft-model', reasoningEffort: 'low' })
    expect(followSessionSelection(draft, moved, { model: false, effort: true }))
      .toEqual({ provider: 'openai', model: 'gpt-main', reasoningEffort: 'high' })
    expect(followSessionSelection(draft, moved, { model: true, effort: true })).toBe(draft)
  })
})

describe('markDraftTouched', () => {
  const untouched = { model: false, effort: false }
  const previous = { provider: 'codex', model: 'm', reasoningEffort: 'low' }

  it('marks both items when no selection was shown before', () => {
    expect(markDraftTouched(undefined, { provider: 'codex', model: 'm' }, untouched))
      .toEqual({ model: true, effort: true })
  })

  it('marks only what changed, provider and model together', () => {
    expect(markDraftTouched(previous, { ...previous }, untouched)).toEqual(untouched)
    expect(markDraftTouched(previous, { ...previous, model: 'm2' }, untouched)).toEqual({ model: true, effort: false })
    expect(markDraftTouched(previous, { ...previous, provider: 'openai' }, untouched)).toEqual({ model: true, effort: false })
    expect(markDraftTouched(previous, { ...previous, reasoningEffort: 'high' }, untouched)).toEqual({ model: false, effort: true })
  })

  it('never un-touches an item once changed', () => {
    expect(markDraftTouched(previous, previous, { model: true, effort: true }))
      .toEqual({ model: true, effort: true })
  })
})

describe('plan card group copy matches the composer switcher', () => {
  it('zh and en reuse the group-switch namespace text', () => {
    expect(pickerZh['plan.groupDefault']).toBe(groupZh['menu.default'])
    expect(pickerZh['plan.groupAuto']).toBe(groupZh['menu.autoGroup'])
    expect(pickerEn['plan.groupDefault']).toBe(groupEn['menu.default'])
    expect(pickerEn['plan.groupAuto']).toBe(groupEn['menu.autoGroup'])
  })
})

describe('PlanReviewCard group menu', () => {
  it('names the automatic row with the live default group before the Host answers', async () => {
    const card = await mountCard({ local: view(rows('alpha', 'beta'), { autoGroupLabel: 'Alpha' }) })
    const select = card.groupSelect()
    expect(select.value).toBe('')
    expect(optionOf(select, '')?.textContent).toBe('plan.groupAuto:Alpha')
    expect(card.draftOf().model).toBe('probe-main')
  })

  it('keeps the local rows and the automatic label when the Host answer lags a settings write', async () => {
    const card = await mountCard({
      local: view(rows('alpha', 'gamma'), { autoGroupLabel: 'Alpha' }),
      host: view([{ id: '', label: '', active: true }, { id: 'alpha', label: 'alpha', active: false }], { activeId: '' }),
    })
    const select = card.groupSelect()
    expect(optionOf(select, 'gamma')).toBeDefined()
    expect(optionOf(select, '')?.textContent).toBe('plan.groupAuto:Alpha')
  })

  it('falls back to the provider-default label only when no default group is live', async () => {
    const card = await mountCard({ local: view(rows('alpha', 'beta')) })
    expect(optionOf(card.groupSelect(), '')?.textContent).toBe('plan.groupDefault')
  })

  it('titles the group select with the full selected option label, including long names', async () => {
    const longLabel = 'free-01_1m-with-an-exceptionally-long-configuration-group-display-name'
    const groups = [{ id: '', label: '', active: false }, { id: 'long', label: longLabel, active: false }]
    const card = await mountCard({ local: view(groups, { activeId: 'long' }) })
    const select = card.groupSelect()
    expect(optionOf(select, 'long')?.textContent).toBe(longLabel)
    expect(select.getAttribute('title')).toBe(longLabel)
  })

  it('keeps the selected label in the title after switching rows', async () => {
    const card = await mountCard({ local: view(rows('alpha', 'beta'), { autoGroupLabel: 'free-01_1m' }) })
    const select = card.groupSelect()
    expect(select.value).toBe('')
    expect(select.getAttribute('title')).toBe('plan.groupAuto:free-01_1m')
    await card.chooseGroup('beta')
    expect(card.groupSelect().value).toBe('beta')
    expect(card.groupSelect().getAttribute('title')).toBe('beta')
  })

  it('approves without rewriting the model or pinning the automatic group', async () => {
    const card = await mountCard({
      local: view(rows('alpha', 'beta'), { autoGroupLabel: 'Alpha' }),
      host: view(rows('alpha', 'beta'), { autoGroupLabel: 'Alpha' }),
    })
    await card.click('plan.approve')
    expect(card.switchGroup).not.toHaveBeenCalled()
    expect(card.selectModel).not.toHaveBeenCalled()
    expect(card.answer).toHaveBeenCalledTimes(1)
    expect(card.answer.mock.calls[0]?.[0]).toEqual({ answers: [{ id: 'qid', selected: ['Approve'] }] })
  })

  it('follows the session selection until the picker changes it, then keeps the draft', async () => {
    const card = await mountCard()
    expect(card.draftOf().model).toBe('probe-main')
    card.setCurrent({ provider: 'codex', model: 'probe-main-2' })
    await card.rerender()
    expect(card.draftOf().model).toBe('probe-main-2')
    await card.emitDraft({ provider: 'codex', model: 'probe-main-3' })
    card.setCurrent({ provider: 'codex', model: 'probe-main-4' })
    await card.rerender()
    expect(card.draftOf().model).toBe('probe-main-3')
    await card.click('plan.approve')
    expect(card.selectModel).toHaveBeenCalledTimes(1)
    expect(card.selectModel.mock.calls[0]?.[0]).toEqual({ provider: 'codex', model: 'probe-main-3' })
    expect(card.answer).toHaveBeenCalledTimes(1)
  })

  it('keeps a changed effort while the untouched model follows the session', async () => {
    const card = await mountCard()
    await card.emitDraft({ provider: 'codex', model: 'probe-main', reasoningEffort: 'high' })
    card.setCurrent({ provider: 'codex', model: 'probe-main-2', reasoningEffort: 'low' })
    await card.rerender()
    expect(card.draftOf().model).toBe('probe-main-2')
    expect(card.draftOf().effort).toBe('high')
  })

  it('keeps a manual group across a same-supplier model change and returns to automatic across suppliers', async () => {
    const local = view(rows('alpha', 'beta'), { activeId: 'beta', autoGroupLabel: 'Alpha' })
    const card = await mountCard({ local, host: local })
    expect(card.groupSelect().value).toBe('beta')
    await card.emitDraft({ provider: 'codex', model: 'probe-other' })
    expect(card.groupSelect().value).toBe('beta')
    await card.emitDraft({ provider: 'openai', model: 'gpt-main' })
    expect(card.groupSelect().value).toBe('')
  })

  it('choosing a group keeps the model draft and commits the group with the model as home', async () => {
    const local = view(rows('alpha', 'beta'), { autoGroupLabel: 'Alpha' })
    const card = await mountCard({ local, host: local })
    await card.chooseGroup('alpha')
    expect(card.groupSelect().value).toBe('alpha')
    expect(card.draftOf().model).toBe('probe-main')
    expect(card.draftOf().provider).toBe('codex')
    await card.click('plan.approve')
    expect(card.switchGroup).toHaveBeenCalledTimes(1)
    expect(card.switchGroup).toHaveBeenCalledWith('s1', 'codex', 'alpha', { provider: 'codex', model: 'probe-main' })
    expect(card.selectModel).not.toHaveBeenCalled()
    expect(card.answer).toHaveBeenCalledTimes(1)
    const switchOrder = card.switchGroup.mock.invocationCallOrder[0] ?? 0
    const answerOrder = card.answer.mock.invocationCallOrder[0] ?? 0
    expect(switchOrder).toBeLessThan(answerOrder)
  })

  it('keeps the card open and restores the row when the group switch is refused', async () => {
    const local = view(rows('alpha', 'beta'), { autoGroupLabel: 'Alpha' })
    const card = await mountCard({ local, host: local })
    card.switchGroup.mockRejectedValueOnce(new Error('switch-blocked'))
    await card.chooseGroup('alpha')
    await card.click('plan.approve')
    expect(card.answer).not.toHaveBeenCalled()
    expect(card.container.textContent).toContain('plan.groupFailed')
    expect(card.groupSelect().value).toBe('')
    // The draft was restored: the human re-picks the refused group to retry.
    await card.chooseGroup('alpha')
    await card.click('plan.approve')
    expect(card.answer).toHaveBeenCalledTimes(1)
    expect(card.switchGroup).toHaveBeenCalledTimes(2)
  })

  it('refreshes the automatic label from settings writes and keeps a manual choice', async () => {
    const card = await mountCard({ local: view(rows('alpha', 'beta'), { autoGroupLabel: 'Alpha' }), subscribe: true })
    await card.chooseGroup('alpha')
    card.setLocal(view(rows('alpha', 'beta'), { autoGroupLabel: 'Beta' }))
    await card.fireSettings()
    expect(card.groupSelect().value).toBe('alpha')
    expect(optionOf(card.groupSelect(), '')?.textContent).toBe('plan.groupAuto:Beta')
  })

  it('follows a renamed default group when the group was never touched', async () => {
    const card = await mountCard({ local: view(rows('alpha', 'beta'), { autoGroupLabel: 'Alpha' }), subscribe: true })
    card.setLocal(view(rows('alpha', 'beta'), { autoGroupLabel: 'Beta' }))
    await card.fireSettings()
    expect(card.groupSelect().value).toBe('')
    expect(optionOf(card.groupSelect(), '')?.textContent).toBe('plan.groupAuto:Beta')
  })

  it('falls back to the live row when the chosen group disappears from the menu', async () => {
    const card = await mountCard({ local: view(rows('alpha', 'beta'), { autoGroupLabel: 'Alpha' }), subscribe: true })
    await card.chooseGroup('beta')
    expect(card.groupSelect().value).toBe('beta')
    card.setLocal(view(rows('alpha'), { autoGroupLabel: 'Alpha' }))
    await card.fireSettings()
    expect(card.groupSelect().value).toBe('')
    await card.click('plan.approve')
    expect(card.switchGroup).not.toHaveBeenCalled()
    expect(card.answer).toHaveBeenCalledTimes(1)
  })

  it('keeps planning without rewriting unchanged selections', async () => {
    const card = await mountCard({ local: view(rows('alpha', 'beta'), { autoGroupLabel: 'Alpha' }) })
    await card.click('plan.keep')
    expect(card.switchGroup).not.toHaveBeenCalled()
    expect(card.selectModel).not.toHaveBeenCalled()
    expect(card.answer).toHaveBeenCalledTimes(1)
    expect(card.answer.mock.calls[0]?.[0]).toEqual({ answers: [{ id: 'qid', selected: ['Keep planning'] }] })
  })

  it('drops a cached Host answer when a settings write makes it stale and the next request fails', async () => {
    const card = await mountCard({
      local: view(rows('alpha', 'beta'), { autoGroupLabel: 'Alpha' }),
      host: view(rows('alpha', 'beta'), { autoGroupLabel: 'Alpha' }),
      subscribe: true,
    })
    expect(optionOf(card.groupSelect(), '')?.textContent).toBe('plan.groupAuto:Alpha')
    // The Host now answers nothing for the refresh (transport failure).
    card.setHost(undefined)
    card.setLocal(view(rows('alpha', 'beta'), { autoGroupLabel: 'Beta' }))
    await card.fireSettings()
    expect(optionOf(card.groupSelect(), '')?.textContent).toBe('plan.groupAuto:Beta')
  })

  it('drops a deleted group after a settings write even when the next Host request fails', async () => {
    const card = await mountCard({
      local: view(rows('alpha', 'beta', 'gamma'), { autoGroupLabel: 'Alpha' }),
      host: view(rows('alpha', 'beta', 'gamma'), { autoGroupLabel: 'Alpha' }),
      subscribe: true,
    })
    expect(optionOf(card.groupSelect(), 'gamma')).toBeDefined()
    card.setHost(undefined)
    card.setLocal(view(rows('alpha', 'beta'), { autoGroupLabel: 'Alpha' }))
    await card.fireSettings()
    expect(optionOf(card.groupSelect(), 'gamma')).toBeUndefined()
    expect(optionOf(card.groupSelect(), '')?.textContent).toBe('plan.groupAuto:Alpha')
  })

  it('discards a Host answer that resolves after the route moved on', async () => {
    const resolvers: Array<(value: unknown) => void> = []
    const card = await mountCard({
      local: view(rows('alpha', 'beta'), { autoGroupLabel: 'Alpha' }),
      hostImpl: () => new Promise<unknown>(resolve => { resolvers.push(resolve) }),
    })
    expect(resolvers).toHaveLength(1)
    await card.emitDraft({ provider: 'codex', model: 'probe-main-2' })
    expect(resolvers).toHaveLength(2)
    await act(async () => {
      resolvers[0]!(view(rows('alpha', 'beta', 'stale'), { autoGroupLabel: 'Stale' }))
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(optionOf(card.groupSelect(), 'stale')).toBeUndefined()
    expect(optionOf(card.groupSelect(), '')?.textContent).toBe('plan.groupAuto:Alpha')
    await act(async () => {
      resolvers[1]!(view(rows('alpha', 'beta'), { autoGroupLabel: 'Moved' }))
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(optionOf(card.groupSelect(), '')?.textContent).toBe('plan.groupAuto:Moved')
  })
})