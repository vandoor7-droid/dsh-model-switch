// @vitest-environment happy-dom

import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

// The primitives package ships a loader-wrapped browser bundle this test
// environment cannot import, so the stand-in keeps exactly what the switcher
// depends on: the chevron glyph, and the shared Menu's dismissal contract —
// a portaled card that closes on an outside pointer press or Escape. The
// window-blur and hidden-document dismissals are the switcher's own and are
// exercised through the real component.
/** Props the switcher last handed the shared Menu; the mock records them so a test can read the wiring. */
const menuCalls: Array<{
  open: boolean
  side: string | undefined
  portal: boolean | undefined
  selectedId: string | undefined
  items: ReadonlyArray<{ id: string, label: unknown, disabled?: boolean | undefined }>
}> = []

vi.mock('@deepseek-ai/dsh-client-ui-primitives', async () => {
  const React = await import('react')
  const { createPortal } = await import('react-dom')

  function Menu({ open, anchor, items, selectedId, onSelect, onClose, side, portal }: {
    open: boolean
    anchor: unknown
    items: ReadonlyArray<{ id: string, label: unknown, disabled?: boolean | undefined }>
    selectedId?: string | undefined
    onSelect: (id: string) => void
    onClose: () => void
    side?: string | undefined
    portal?: boolean | undefined
  }) {
    menuCalls.push({ open, side, portal, selectedId, items })
    const rootRef = React.useRef<HTMLSpanElement>(null)
    const listRef = React.useRef<HTMLDivElement>(null)
    React.useEffect(() => {
      if (!open) return
      const onPointerDown = (event: Event): void => {
        if (!(event.target instanceof Node)) return
        if (rootRef.current?.contains(event.target) === true) return
        if (listRef.current?.contains(event.target) === true) return
        onClose()
      }
      const onKeyDown = (event: KeyboardEvent): void => {
        if (event.key !== 'Escape') return
        event.preventDefault()
        onClose()
      }
      document.addEventListener('pointerdown', onPointerDown)
      document.addEventListener('keydown', onKeyDown)
      return () => {
        document.removeEventListener('pointerdown', onPointerDown)
        document.removeEventListener('keydown', onKeyDown)
      }
    }, [open, onClose])
    const list = open
      ? (
        <div ref={listRef} role="menu" data-side={side} data-portal={portal === true ? 'true' : undefined}>
          {items.map(entry => (
            <button
              key={entry.id}
              type="button"
              role="menuitem"
              disabled={entry.disabled === true}
              aria-current={entry.id === selectedId ? 'true' : undefined}
              onClick={() => { if (entry.disabled !== true) onSelect(entry.id) }}
            >
              {entry.label as never}
            </button>
          ))}
        </div>
      )
      : null
    return (
      <span ref={rootRef}>
        {anchor as never}
        {portal === true && list !== null ? createPortal(list, document.body) : list}
      </span>
    )
  }

  return {
    IconChevronDownOutlineRegular: () => React.createElement('span', { 'data-icon-chevron': true }),
    Menu,
  }
})

import { GroupSwitcher, mergeHostRefresh } from '../../src/client/GroupSwitcher.tsx'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const t = (key: string, params?: Record<string, string>): string =>
  params?.group === undefined ? key : `${key}:${params.group}`
const formatWindow = (tokens: number): string => `${Math.round(tokens / 1000)}k`

function view(groups: readonly unknown[], effectiveWindow?: number) {
  return {
    provider: 'codex',
    activeId: '',
    groups,
    ...(effectiveWindow === undefined ? {} : {
      effective: {
        nativeWindowTokens: effectiveWindow,
        effectiveWindowTokens: effectiveWindow,
        narrowed: false,
        reservedCompletionTokens: 0,
        thresholdRatio: 0.8,
        headroomTokens: 0,
        headroomSource: 'official',
        autoApplied: false,
        thresholdTokens: Math.floor(effectiveWindow * 0.8),
        thresholdPercent: 80,
        reachesRatio: true,
      },
    }),
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(done => { resolve = done })
  return { promise, resolve }
}

interface Selection {
  provider: string
  model: string
  reasoningEffort?: string
}

interface MountOptions {
  provider?: string
  local?: unknown
  /** The selection the next step uses; `undefined` means the Agent's initial options supply the route. */
  next?: Selection | undefined
  /** The selection the latest request used; `null` means none ran yet. */
  lastUsed?: Selection | null
  /** Settings subscription the host provides; omitted models a Host that offers none. */
  subscribe?: boolean
}

const mounted: Array<{ container: HTMLDivElement, root: Root }> = []

afterEach(async () => {
  for (const entry of mounted.splice(0)) {
    await act(async () => { entry.root.unmount() })
    entry.container.remove()
  }
  document.body.replaceChildren()
})

async function mount(load: ReturnType<typeof vi.fn>, options: MountOptions = {}) {
  const switchTo = vi.fn(async () => undefined)
  const releaseStale = vi.fn()
  const provider = options.provider ?? 'codex'
  const next = 'next' in options ? options.next : { provider, model: 'gpt-main' }
  const lastUsed = options.lastUsed === undefined ? { provider, model: 'gpt-main' } : options.lastUsed
  // The projection is the switcher's selection source; a stub satisfies the hook.
  const useProjection = () => ({ next, lastUsed })
  const loadLocal = vi.fn(() => options.local)
  const settingsListeners = new Set<() => void>()
  const subscribe = vi.fn((listener: () => void) => { settingsListeners.add(listener); return () => { settingsListeners.delete(listener) } })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  mounted.push({ container, root })
  const element = (): ReactElement => (
    <GroupSwitcher
      sessionId={'s1' as never}
      useProjection={useProjection as never}
      load={load as never}
      loadLocal={loadLocal as never}
      switchTo={switchTo as never}
      releaseStale={releaseStale}
      formatWindow={formatWindow}
      {...(options.subscribe === true ? { subscribe } : {})}
      t={t as never}
    />
  )
  await act(async () => { root.render(element()) })
  // The menu is portaled out of the composer, so rows live beside the
  // container rather than inside it.
  const buttons = (): HTMLButtonElement[] => [...document.body.querySelectorAll<HTMLButtonElement>('button')]
  return { container, root, element, buttons, switchTo, releaseStale, load, loadLocal, subscribe, settingsListeners }
}

/** The switcher trigger is always the first rendered button. */
function triggerOf(buttons: HTMLButtonElement[]): HTMLButtonElement {
  const trigger = buttons[0]
  if (trigger === undefined) throw new Error('switcher trigger is not rendered')
  return trigger
}

/** The trigger owns the open state, so its `aria-expanded` is the readable signal. */
function expanded(buttons: HTMLButtonElement[]): boolean {
  return triggerOf(buttons).getAttribute('aria-expanded') === 'true'
}

async function open(buttons: () => HTMLButtonElement[]): Promise<void> {
  const trigger = triggerOf(buttons())
  await act(async () => { trigger.click() })
}

describe('GroupSwitcher', () => {
  it('shows the default-only switcher when no global group is configured', async () => {
    const load = vi.fn(async () => view([{ id: '', label: '', active: true, blocked: 'already-active' }]))
    const { buttons } = await mount(load)
    const trigger = triggerOf(buttons())
    expect(trigger.getAttribute('aria-label')).toBe('trigger.aria:menu.default')
    expect(trigger.textContent).toContain('menu.default')
    await open(buttons)
    const rows = buttons().filter(button => button.getAttribute('role') === 'menuitem')
    expect(rows).toHaveLength(1)
    expect(rows[0]?.textContent).toContain('menu.default')
  })

  it('shows the default-only switcher from the local view when the Host has not answered', async () => {
    const load = vi.fn(async () => undefined)
    const { buttons } = await mount(load, { local: view([{ id: '', label: '', active: true }]) })
    const trigger = triggerOf(buttons())
    expect(trigger.textContent).toContain('menu.default')
  })

  it('renders nothing before the view arrives', async () => {
    const load = vi.fn(async () => undefined)
    const { container } = await mount(load)
    expect(container.innerHTML).toBe('')
  })

  it('shows the automatic label and its window', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: true, windowTokens: 128_000, blocked: 'already-active' },
      { id: 'deep', label: 'Deep', active: false },
    ]))
    const { container } = await mount(load)
    const rendered = container.innerHTML
    expect(rendered).toContain('menu.default')
    expect(rendered).toContain('128k')
  })

  it('shows the active group label and window without its legacy main model', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: false },
      { id: 'deep', label: 'Deep', active: true, blocked: 'already-active', windowTokens: 128_000, mainProvider: 'apigoto', mainModel: 'gpt-6.1-sol' },
    ]))
    const { buttons } = await mount(load)
    const trigger = triggerOf(buttons())
    expect(trigger.textContent).toContain('Deep')
    expect(trigger.textContent).toContain('128k')
    expect(trigger.textContent).not.toContain('gpt-6.1-sol')
    expect(trigger.title).toBe('trigger.title')
  })

  it('keeps the plain title for a default row that names no model', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: true, blocked: 'already-active' },
      { id: 'deep', label: 'Deep', active: false, mainModel: 'gpt-6.1-sol' },
    ]))
    const { buttons } = await mount(load)
    const trigger = triggerOf(buttons())
    expect(trigger.title).toBe('trigger.title')
    expect(trigger.textContent).not.toContain('gpt-6.1-sol')
  })

  it('lists every group in the menu without its legacy main model', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: true, blocked: 'already-active' },
      { id: 'deep', label: 'Deep', active: false, mainModel: 'gpt-6.1-sol' },
      { id: 'gate', label: 'Gate', active: false, mainModel: 'mimo-v2.6-pro', windowTokens: 64_000 },
    ]))
    const { buttons } = await mount(load)
    await open(buttons)
    const rows = buttons().map(row => row.textContent ?? '')
    expect(rows.some(row => row.includes('Deep'))).toBe(true)
    expect(rows.some(row => row.includes('Gate') && row.includes('64k'))).toBe(true)
    expect(rows.some(row => row.includes('gpt-6.1-sol') || row.includes('mimo-v2.6-pro'))).toBe(false)
  })

  it('labels the automatic row with the current default group name and distinguishes manual groups', async () => {
    const load = vi.fn(async () => ({ ...view([
      { id: '', label: '', active: false },
      { id: 'deep', label: 'Deep', active: true, blocked: 'already-active' },
    ]), autoGroupLabel: 'Night Shift' }))
    const { buttons } = await mount(load)
    await open(buttons)
    const rows = buttons().map(row => row.textContent ?? '')
    expect(rows.some(row => row.includes('menu.autoGroup:Night Shift'))).toBe(true)
    expect(rows.some(row => row.includes('Deep') && row.includes('menu.active'))).toBe(true)
  })

  it('records the model the Session leaves behind when it enters a group', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: true, blocked: 'already-active' },
      { id: 'deep', label: 'Deep', active: false, mainModel: 'gpt-6.1-sol' },
    ]))
    const { buttons, switchTo } = await mount(load, {
      next: { provider: 'apigoto', model: 'gpt-6.1-sol', reasoningEffort: 'high' },
      lastUsed: { provider: 'apigoto', model: 'gpt-6.1-sol', reasoningEffort: 'high' },
    })
    await open(buttons)
    const row = buttons().find(button => (button.textContent ?? '').includes('Deep'))
    if (row === undefined) throw new Error('group row not found')
    await act(async () => { row.click() })
    expect(switchTo).toHaveBeenCalledWith('s1', 'codex', 'deep', { provider: 'apigoto', model: 'gpt-6.1-sol', reasoningEffort: 'high' })
  })

  it('hands the shared menu the composer placement and the current row', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: false },
      { id: 'deep', label: 'Deep', active: true, blocked: 'already-active', mainModel: 'gpt-6.1-sol' },
      { id: 'gate', label: 'Gate', active: false, blocked: 'over-threshold', mainModel: 'mimo-v2.6-pro' },
    ]))
    const { buttons } = await mount(load)
    await open(buttons)
    const last = menuCalls[menuCalls.length - 1]
    if (last === undefined) throw new Error('the switcher never rendered the menu')
    expect(last.open).toBe(true)
    // The composer sits at the bottom of the page and clips its row: the card
    // must open upward and portal out of that clip.
    expect(last.side).toBe('top')
    expect(last.portal).toBe(true)
    expect(last.selectedId).toBe('deep')
    // The default row leads; the current row carries the menu's own check and
    // stays selectable, while the blocked row is listed but not choosable.
    expect(last.items.map(item => item.id)).toEqual(['', 'deep', 'gate'])
    expect(last.items.map(item => item.disabled === true)).toEqual([false, false, true])
  })

  it('does not switch again when the current group is re-picked', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: false },
      { id: 'deep', label: 'Deep', active: true, blocked: 'already-active', mainModel: 'gpt-6.1-sol' },
    ]))
    const { buttons, switchTo } = await mount(load)
    await open(buttons)
    const current = buttons().find(button => button.getAttribute('aria-current') === 'true')
    if (current === undefined) throw new Error('the current row is not marked')
    await act(async () => { current.click() })
    expect(switchTo).not.toHaveBeenCalled()
    expect(expanded(buttons())).toBe(false)
  })

  it('closes on an outside pointer press', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: true, blocked: 'already-active' },
      { id: 'deep', label: 'Deep', active: false },
    ]))
    const { buttons } = await mount(load)
    await open(buttons)
    expect(expanded(buttons())).toBe(true)
    const elsewhere = document.createElement('div')
    document.body.append(elsewhere)
    await act(async () => { elsewhere.dispatchEvent(new Event('pointerdown', { bubbles: true })) })
    expect(expanded(buttons())).toBe(false)
  })

  it('closes on Escape', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: true, blocked: 'already-active' },
      { id: 'deep', label: 'Deep', active: false },
    ]))
    const { buttons } = await mount(load)
    await open(buttons)
    expect(expanded(buttons())).toBe(true)
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(expanded(buttons())).toBe(false)
  })

  it('closes when the window loses focus', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: true, blocked: 'already-active' },
      { id: 'deep', label: 'Deep', active: false },
    ]))
    const { buttons } = await mount(load)
    await open(buttons)
    expect(expanded(buttons())).toBe(true)
    await act(async () => { window.dispatchEvent(new Event('blur')) })
    expect(expanded(buttons())).toBe(false)
  })

  it('re-prices the menu when the latest request settles the route', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: false },
      { id: 'deep', label: 'Deep', active: true, blocked: 'already-active', mainModel: 'gpt-6.1-sol' },
    ]))
    const switchTo = vi.fn(async () => undefined)
    const releaseStale = vi.fn()
    const element = (lastUsed: Selection): ReactElement => (
      <GroupSwitcher
        sessionId={'s1' as never}
        useProjection={(() => ({ next: { provider: 'ms-deep', model: 'gpt-6.1-sol' }, lastUsed })) as never}
        load={load as never}
        loadLocal={vi.fn(() => undefined) as never}
        switchTo={switchTo as never}
        releaseStale={releaseStale}
        formatWindow={formatWindow}
        t={t as never}
      />
    )
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    mounted.push({ container, root })
    await act(async () => { root.render(element({ provider: 'apigoto', model: 'gpt-6.1-sol' })) })
    expect(load).toHaveBeenCalledTimes(1)
    await act(async () => { root.render(element({ provider: 'ms-deep', model: 'gpt-6.1-sol' })) })
    expect(load).toHaveBeenCalledTimes(2)
    expect(releaseStale).not.toHaveBeenCalled()
  })

  it('releases stale state when the user picks an ordinary model', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: false },
      { id: 'deep', label: 'Deep', active: true, blocked: 'already-active', mainModel: 'gpt-6.1-sol' },
    ]))
    const { releaseStale } = await mount(load, {
      next: { provider: 'ark', model: 'ark-code-latest' },
      lastUsed: { provider: 'ms-deep', model: 'gpt-6.1-sol' },
    })
    expect(releaseStale).toHaveBeenCalledWith('s1', 'ark')
  })

  it('releases a pick on a session that has not run yet', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: false },
      { id: 'deep', label: 'Deep', active: true, blocked: 'already-active', mainModel: 'gpt-6.1-sol' },
    ]))
    const { releaseStale } = await mount(load, { next: { provider: 'ark', model: 'ark-code-latest' }, lastUsed: null })
    expect(releaseStale).toHaveBeenCalledWith('s1', 'ark')
  })

  it('keeps the state while the next selection is a group route or already consumed', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: false },
      { id: 'deep', label: 'Deep', active: true, blocked: 'already-active', mainModel: 'gpt-6.1-sol' },
    ]))
    const onRoute = await mount(load, {
      next: { provider: 'ms-deep', model: 'gpt-6.1-sol' },
      lastUsed: { provider: 'apigoto', model: 'gpt-6.1-sol' },
    })
    expect(onRoute.releaseStale).not.toHaveBeenCalled()
    const consumed = await mount(load, {
      next: { provider: 'apigoto', model: 'gpt-6.1-sol' },
      lastUsed: { provider: 'apigoto', model: 'gpt-6.1-sol' },
    })
    expect(consumed.releaseStale).not.toHaveBeenCalled()
    const undecided = await mount(load, { next: undefined, lastUsed: null })
    expect(undecided.releaseStale).not.toHaveBeenCalled()
  })

  it('shows a group saved in the settings card without a remount', async () => {
    // The Host answer still predates the write, so it lists only the default row;
    // the settings the card just saved already hold the new group.
    let hostGroups: unknown[] = [{ id: '', label: 'Default', active: true, blocked: 'already-active' }]
    const load = vi.fn(async () => view([...hostGroups]))
    const local = {
      provider: 'codex',
      activeId: '',
      groups: [{ id: '', label: '', active: true }, { id: 'free', label: 'Free', active: false }],
    }
    const { container, subscribe, settingsListeners } = await mount(load, { local, subscribe: true })
    // The merge keeps the local group visible before the Host answer catches up.
    expect(container.querySelector('button')).not.toBeNull()
    expect(subscribe).toHaveBeenCalledOnce()
    expect(settingsListeners.size).toBe(1)
    hostGroups = [{ id: '', label: 'Default', active: true, blocked: 'already-active' }, { id: 'free', label: 'Free', active: false, windowTokens: 960_000 }]
    await act(async () => { for (const listener of settingsListeners) listener() })
    // The settings write re-runs the Host read instead of waiting for a remount.
    expect(load).toHaveBeenCalledTimes(2)
    expect(container.innerHTML).toContain('menu.default')
    expect(subscribe).toHaveBeenCalledOnce()
  })

  it('drops a local group the settings no longer hold', async () => {
    const load = vi.fn(async () => view([{ id: '', label: 'Default', active: true, blocked: 'already-active' }]))
    let local: unknown = { provider: 'codex', activeId: '', groups: [{ id: '', label: '', active: true }, { id: 'free', label: 'Free', active: false }] }
    const loadLocal = vi.fn(() => local)
    const settingsListeners = new Set<() => void>()
    const subscribe = (listener: () => void) => { settingsListeners.add(listener); return () => { settingsListeners.delete(listener) } }
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    mounted.push({ container, root })
    const element = (): ReactElement => (
      <GroupSwitcher
        sessionId={'s1' as never}
        useProjection={(() => ({ next: { provider: 'codex', model: 'gpt-main' }, lastUsed: { provider: 'codex', model: 'gpt-main' } })) as never}
        load={load as never}
        loadLocal={loadLocal as never}
        switchTo={vi.fn(async () => undefined) as never}
        releaseStale={vi.fn()}
        formatWindow={formatWindow}
        subscribe={subscribe}
        t={t as never}
      />
    )
    await act(async () => { root.render(element()) })
    // The menu is where a non-active group is listed; open it before asserting.
    const trigger = (): HTMLButtonElement => container.querySelector('button') as HTMLButtonElement
    await act(async () => { trigger().click() })
    expect(document.body.textContent).toContain('Free')
    local = { provider: 'codex', activeId: '', groups: [{ id: '', label: '', active: true }] }
    // The card wrote the deletion: the same subscription the card uses must
    // rebuild the local view, or the control keeps advertising a dead group.
    await act(async () => { for (const listener of settingsListeners) listener() })
    expect(document.body.textContent).not.toContain('Free')
  })
})

describe('context readout refresh stability', () => {
  const priced = (window: number): unknown => view([
    { id: '', label: 'Default', active: true, blocked: 'already-active' },
    { id: 'deep', label: 'Deep', active: false },
  ], window)

  it('keeps the readout when a refresh fails', async () => {
    const pending = deferred<unknown>()
    const load = vi.fn()
      .mockResolvedValueOnce(priced(128_000))
      .mockImplementationOnce(() => pending.promise)
    const { buttons } = await mount(load)
    expect(triggerOf(buttons()).textContent).toContain('128k')
    await open(buttons)
    await act(async () => { pending.resolve(undefined); await pending.promise })
    expect(triggerOf(buttons()).textContent).toContain('128k')
  })

  it('ignores an older response that arrives after a newer priced one', async () => {
    const older = deferred<unknown>()
    const newer = deferred<unknown>()
    const load = vi.fn()
      .mockResolvedValueOnce(priced(128_000))
      .mockImplementationOnce(() => older.promise)
      .mockImplementationOnce(() => newer.promise)
    const { buttons } = await mount(load)
    await open(buttons)
    await open(buttons)
    expect(expanded(buttons())).toBe(false)
    await open(buttons)
    expect(load).toHaveBeenCalledTimes(3)
    await act(async () => { newer.resolve(priced(256_000)); await newer.promise })
    expect(triggerOf(buttons()).textContent).toContain('256k')
    await act(async () => { older.resolve(priced(64_000)); await older.promise })
    const text = triggerOf(buttons()).textContent ?? ''
    expect(text).toContain('256k')
    expect(text).not.toContain('64k')
  })

  it('keeps the last price while an unpriced response is retried', async () => {
    const unpriced = view([
      { id: '', label: 'Default', active: true, blocked: 'already-active' },
      { id: 'deep', label: 'Deep', active: false },
    ])
    const load = vi.fn()
      .mockResolvedValueOnce(priced(128_000))
      .mockResolvedValueOnce(unpriced)
      .mockResolvedValueOnce(priced(256_000))
    const { buttons } = await mount(load)
    expect(triggerOf(buttons()).textContent).toContain('128k')
    await open(buttons)
    // The same-route response has no effective plan yet; the old price remains
    // visible while the bounded retry is scheduled.
    expect(triggerOf(buttons()).textContent).toContain('128k')
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 550)) })
    expect(load).toHaveBeenCalledTimes(3)
    expect(triggerOf(buttons()).textContent).toContain('256k')
  })

  it('does not carry an old price onto a different route', async () => {
    const load = vi.fn()
      .mockResolvedValueOnce(priced(128_000))
      .mockResolvedValueOnce(view([
        { id: '', label: 'Default', active: true, blocked: 'already-active' },
        { id: 'deep', label: 'Deep', active: false },
      ]))
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    mounted.push({ container, root })
    const element = (provider: string, model: string): ReactElement => (
      <GroupSwitcher
        sessionId={'s1' as never}
        useProjection={(() => ({ next: { provider, model }, lastUsed: { provider, model } })) as never}
        load={load as never}
        loadLocal={vi.fn(() => undefined) as never}
        switchTo={vi.fn(async () => undefined) as never}
        releaseStale={vi.fn()}
        formatWindow={formatWindow}
        t={t as never}
      />
    )
    await act(async () => { root.render(element('codex', 'gpt-main')) })
    expect((container.querySelector('button')?.textContent) ?? '').toContain('128k')
    await act(async () => { root.render(element('ark', 'ark-code-latest')) })
    expect(load).toHaveBeenCalledTimes(2)
    expect((container.querySelector('button')?.textContent) ?? '').not.toContain('128k')
  })

  it('preserves the plan only when the route matches', () => {
    const previous = priced(128_000)
    const unpriced = view([
      { id: '', label: 'Default', active: true, blocked: 'already-active' },
      { id: 'deep', label: 'Deep', active: false },
    ])
    const kept = mergeHostRefresh(previous as never, unpriced as never, true) as { effective?: { effectiveWindowTokens?: number } }
    expect(kept.effective?.effectiveWindowTokens).toBe(128_000)
    const dropped = mergeHostRefresh(previous as never, unpriced as never, false) as { effective?: unknown }
    expect(dropped.effective).toBeUndefined()
    expect(mergeHostRefresh(previous as never, undefined, true)).toBe(previous)
  })

  it('keeps the readout across repeated toggles while a pending pick differs from the Host header echo', async () => {
    const priced = view([
      { id: '', label: 'Default', active: true, blocked: 'already-active' },
      { id: 'deep', label: 'Deep', active: false },
    ], 512_000)
    const unpriced = view([
      { id: '', label: 'Default', active: true, blocked: 'already-active' },
      { id: 'deep', label: 'Deep', active: false },
    ])
    const providers: string[] = []
    const load = vi.fn(async (_sessionId: string, requestProvider: string) => {
      providers.push(requestProvider)
      // Exactly the failure the old refresh split produced: the click path sent
      // the Host's stale header (`codex`) with the pending model, an unpriced
      // pair; only the projection provider could price the coming route.
      return requestProvider === 'magpie' ? priced : unpriced
    })
    const { buttons } = await mount(load, {
      next: { provider: 'magpie', model: 'group/free-1m' },
      lastUsed: { provider: 'open-design', model: 'deepseek-v4.1-flash-1214' },
    })
    expect(triggerOf(buttons()).textContent).toContain('512k')
    for (let i = 0; i < 8; i++) {
      await open(buttons)
      await open(buttons)
      expect(triggerOf(buttons()).textContent).toContain('512k')
    }
    expect(providers.length).toBeGreaterThanOrEqual(9)
    expect(new Set(providers)).toEqual(new Set(['magpie']))
  })

  it('uses the last used pair when the pending selection is empty', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: true, blocked: 'already-active' },
    ], 256_000))
    const { buttons } = await mount(load, {
      next: undefined,
      lastUsed: { provider: 'magpie', model: 'group/free-1m' },
    })
    expect(load.mock.calls[0]?.[1]).toBe('magpie')
    expect(load.mock.calls[0]?.[3]).toBe('group/free-1m')
    expect(triggerOf(buttons()).textContent).toContain('256k')
  })

  it('records the last used ordinary model as home when pending is already consumed', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: true, blocked: 'already-active' },
      { id: 'deep', label: 'Deep', active: false, mainModel: 'gpt-6.1-sol' },
    ]))
    const { buttons, switchTo } = await mount(load, {
      next: undefined,
      lastUsed: { provider: 'apigoto', model: 'gpt-6.1-sol', reasoningEffort: 'high' },
    })
    await open(buttons)
    const row = buttons().find(button => (button.textContent ?? '').includes('Deep'))
    if (row === undefined) throw new Error('group row not found')
    await act(async () => { row.click() })
    expect(switchTo).toHaveBeenCalledWith('s1', 'codex', 'deep', { provider: 'apigoto', model: 'gpt-6.1-sol', reasoningEffort: 'high' })
  })

  it('shows the deployment-priced readout for a brand-new conversation before any message', async () => {
    const load = vi.fn(async () => priced(960_000))
    const { buttons } = await mount(load, { next: undefined, lastUsed: null })
    expect(load.mock.calls[0]?.[1]).toBe('')
    expect(load.mock.calls[0]?.[3]).toBeUndefined()
    expect(triggerOf(buttons()).textContent).toContain('960k')
  })

  it('retries an unpriced blank conversation even without a client model hint', async () => {
    const unpriced = view([
      { id: '', label: 'Default', active: true, blocked: 'already-active' },
      { id: 'deep', label: 'Deep', active: false },
    ])
    const load = vi.fn()
      .mockResolvedValueOnce(unpriced)
      .mockResolvedValueOnce(priced(960_000))
    const { buttons } = await mount(load, { next: undefined, lastUsed: null })
    expect(triggerOf(buttons()).textContent).not.toContain('960k')
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 550)) })
    expect(load).toHaveBeenCalledTimes(2)
    expect(triggerOf(buttons()).textContent).toContain('960k')
  })
})
