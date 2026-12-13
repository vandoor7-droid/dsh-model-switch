// @vitest-environment happy-dom

/**
 * Plan transaction lock at both layers of the picker: the real two-pane UI
 * path through a stateful harness, and the lock/role/overlay rules that gate
 * a selection. Migrated from react-test-renderer to a real DOM root; the
 * original behavior assertions are unchanged. The portaled menu placement
 * assertions live in composer-picker-portal.spec.tsx.
 */

import { act, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactElement, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@deepseek-ai/dsh-client-ui-primitives', () => {
  const Icon = () => <span />
  return {
    Button: ({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) => <button {...props}>{children}</button>,
    Input: (props: InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
    Toast: () => null,
    IconCheckOutlineRegular: Icon, IconChevronDownOutlineRegular: Icon, IconChevronLeftOutlineRegular: Icon,
    IconChevronRightOutlineRegular: Icon, IconCloseOutlineRegular: Icon, IconSearchOutlineRegular: Icon, IconWarningOutlineRegular: Icon,
  }
})
vi.mock('../../src/client/picker/popup-dismissal.ts', () => ({ installPickerDismissal: () => () => undefined }))

import { ComposerPicker } from '../../src/client/picker/ComposerPicker.tsx'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const snapshot = { current: null, routable: null, groups: [], failures: [], status: 'ready', error: null }
function props(locked: boolean) {
  return {
    locked, available: true,
    directory: { snapshot, getDirectorySnapshot: () => snapshot, load: vi.fn(), select: vi.fn(async () => true) },
    draft: { provider: 'codex', model: 'gpt' }, onDraftChange: vi.fn(),
    t: (key: string) => key, embedded: true,
  }
}

const mounted: Array<{ container: HTMLDivElement, root: Root }> = []

afterEach(async () => {
  for (const entry of mounted.splice(0)) {
    await act(async () => { entry.root.unmount() })
    entry.container.remove()
  }
  document.body.replaceChildren()
})

async function mount(element: ReactElement): Promise<HTMLDivElement> {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  mounted.push({ container, root })
  await act(async () => { root.render(element) })
  return container
}

async function update(container: HTMLDivElement, element: ReactElement): Promise<void> {
  const entry = mounted.find(item => item.container === container)
  if (entry === undefined) throw new Error('unknown container')
  await act(async () => { entry.root.render(element) })
}

/** The picker trigger of one mounted picker. */
function trigger(container: HTMLElement): HTMLButtonElement {
  const element = container.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')
  if (element === null) throw new Error('picker trigger is not rendered')
  return element
}

/** Menu rows live in the portal root, outside the picker container. */
function menuItems(): HTMLButtonElement[] {
  return [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')]
}

function radios(): HTMLButtonElement[] {
  return [...document.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')]
}

function rowWithSpan(rows: readonly HTMLButtonElement[], label: string): HTMLButtonElement | undefined {
  return rows.find(row => [...row.querySelectorAll('span')].some(span => span.textContent === label))
}

function CombinedVariantHarness({ selected }: { selected: (model: string) => void }) {
  const reasoning = { defaultEffort: 'high', efforts: [{ id: 'high', name: 'High' }] }
  const [draft, setDraft] = useState({ provider: 'codex', model: 'gpt-5.6-sol' })
  const combinedSnapshot = {
    current: draft,
    routable: true,
    groups: [{
      id: 'codex',
      name: 'Codex',
      models: [
        { id: 'gpt-5.6-sol', name: 'GPT-5.6 Sol', reasoning },
        { id: 'gpt-5.6-sol-fast', name: 'GPT-5.6 Sol Fast', reasoning },
        { id: 'gpt-5.6-sol-1m', name: 'GPT-5.6 Sol 1M', reasoning },
        { id: 'gpt-5.6-sol-1m-fast', name: 'GPT-5.6 Sol 1M Fast', reasoning },
      ],
    }],
    failures: [],
    status: 'ready' as const,
    error: null,
  }
  return <ComposerPicker {...{
    locked: false,
    available: true,
    directory: {
      snapshot: combinedSnapshot,
      getDirectorySnapshot: () => combinedSnapshot,
      load: vi.fn(),
      select: vi.fn(async () => ({ committed: true })),
    },
    draft,
    onDraftChange: (next: typeof draft) => { setDraft(next); selected(next.model) },
    t: (key: string) => key,
    tone: 'capsule' as const,
  }} />
}

describe('ComposerPicker Plan transaction lock', () => {
  it('selects 1M and Fast together through the real two-pane UI path', async () => {
    const selected = vi.fn()
    const container = await mount(<CombinedVariantHarness selected={selected} />)
    const clickMenuItem = async (label: string) => {
      const row = rowWithSpan(menuItems(), label)
      expect(row).toBeDefined()
      await act(async () => { row!.click() })
    }
    const clickRadio = async (label: string) => {
      const row = rowWithSpan(radios(), label)
      expect(row).toBeDefined()
      await act(async () => { row!.click() })
    }

    await act(async () => { trigger(container).click() })
    await clickMenuItem('menu.context')
    await clickRadio('1M')
    await clickMenuItem('menu.fast')
    await clickRadio('fast.on')

    expect(selected).toHaveBeenLastCalledWith('gpt-5.6-sol-1m-fast')
  })

  it('keeps a routable current model visible when its catalog row is absent', async () => {
    const current = { provider: 'legacy', model: 'retained-route' }
    const retained = { ...snapshot, current, routable: true }
    const container = await mount(<ComposerPicker {...{
      locked: false,
      available: true,
      directory: {
        snapshot: retained,
        getDirectorySnapshot: () => retained,
        load: vi.fn(),
        select: vi.fn(async () => ({ committed: true })),
      },
      t: (key: string, params?: Record<string, string>) => params?.model ?? key,
    } as never} />)
    const pickerTrigger = trigger(container)
    expect(pickerTrigger.title).toBe('retained-route')
    expect(pickerTrigger.getAttribute('aria-label')).toBe('retained-route')
  })

  it('shows a Host-accepted selection while the directory projection catches up', async () => {
    const oldSelection = { provider: 'codex', model: 'old-model' }
    const delayedSnapshot = {
      current: oldSelection,
      routable: true,
      groups: [{
        id: 'codex',
        name: 'Codex',
        models: [
          { id: 'old-model', name: 'Old Model' },
          { id: 'new-model', name: 'New Model' },
        ],
      }],
      failures: [],
      status: 'ready' as const,
      error: null,
    }
    const select = vi.fn(async () => ({ committed: true }))
    const pickerProps = {
      locked: false,
      available: true,
      directory: {
        snapshot: delayedSnapshot,
        getDirectorySnapshot: () => delayedSnapshot,
        load: vi.fn(),
        select,
      },
      t: (key: string, params?: Record<string, string>) => params?.model ?? key,
      tone: 'capsule' as const,
    }
    const container = await mount(<ComposerPicker {...pickerProps as never} />)
    await act(async () => { trigger(container).click() })
    const modelPane = rowWithSpan(menuItems(), 'menu.model')
    await act(async () => { modelPane!.click() })
    const newModel = rowWithSpan(radios(), 'New Model')
    await act(async () => { newModel!.click() })

    expect(select).toHaveBeenCalledWith({ provider: 'codex', model: 'new-model' })
    expect(trigger(container).title).toBe('New Model')

    const projectedSnapshot = { ...delayedSnapshot, current: { provider: 'codex', model: 'new-model' } }
    await update(container, <ComposerPicker {...{
      ...pickerProps,
      directory: {
        ...pickerProps.directory,
        snapshot: projectedSnapshot,
        getDirectorySnapshot: () => projectedSnapshot,
      },
    } as never} />)
    await update(container, <ComposerPicker {...pickerProps as never} />)
    expect(trigger(container).title).toBe('Old Model')
  })

  it('drops a Host-accepted overlay when the picker locks', async () => {
    const oldSelection = { provider: 'codex', model: 'old-model' }
    const delayedSnapshot = {
      current: oldSelection,
      routable: true,
      groups: [{
        id: 'codex',
        name: 'Codex',
        models: [
          { id: 'old-model', name: 'Old Model' },
          { id: 'new-model', name: 'New Model' },
        ],
      }],
      failures: [],
      status: 'ready' as const,
      error: null,
    }
    const pickerProps = {
      locked: false,
      available: true,
      directory: {
        snapshot: delayedSnapshot,
        getDirectorySnapshot: () => delayedSnapshot,
        load: vi.fn(),
        select: vi.fn(async () => ({ committed: true })),
      },
      t: (key: string, params?: Record<string, string>) => params?.model ?? key,
      tone: 'capsule' as const,
    }
    const container = await mount(<ComposerPicker {...pickerProps as never} />)
    await act(async () => { trigger(container).click() })
    const modelPane = rowWithSpan(menuItems(), 'menu.model')
    await act(async () => { modelPane!.click() })
    const newModel = rowWithSpan(radios(), 'New Model')
    await act(async () => { newModel!.click() })
    expect(trigger(container).title).toBe('New Model')
    await update(container, <ComposerPicker {...{ ...pickerProps, locked: true } as never} />)
    expect(trigger(container).title).toBe('Old Model')
  })

  it('opens exactly once from a mobile pointerdown plus click activation', async () => {
    const container = await mount(<ComposerPicker {...props(false) as never} />)
    const pickerTrigger = trigger(container)
    await act(async () => { pickerTrigger.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })) })
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0)
    await act(async () => { pickerTrigger.click() })
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1)
  })

  it('closes the open menu when a lock arrives mid-review', async () => {
    const container = await mount(<ComposerPicker {...props(false) as never} />)
    await act(async () => { trigger(container).click() })
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1)
    await update(container, <ComposerPicker {...props(true) as never} />)
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0)
  })

  it('disables other provider rows while keeping Antigravity rows selectable', async () => {
    const current = { provider: 'antigravity', model: 'gemini' }
    const lockedSnapshot = {
      current, routable: true, failures: [], status: 'ready' as const, error: null,
      groups: [
        { id: 'antigravity', name: 'Antigravity', models: [{ id: 'gemini', name: 'Gemini' }] },
        { id: 'codex', name: 'Codex', models: [{ id: 'gpt', name: 'GPT' }] },
      ],
    }
    const onDraftChange = vi.fn()
    const container = await mount(<ComposerPicker {...{
      locked: false,
      providerLock: 'antigravity',
      available: true,
      directory: { snapshot: lockedSnapshot, getDirectorySnapshot: () => lockedSnapshot, load: vi.fn(), select: vi.fn() },
      draft: current,
      onDraftChange,
      t: (key: string) => key,
      embedded: true,
    } as never} />)
    await act(async () => { trigger(container).click() })
    const row = (label: string) => rowWithSpan(radios(), label)!

    expect(row('Gemini').disabled).toBe(false)
    expect(row('GPT').disabled).toBe(true)
    await act(async () => { row('GPT').click() })
    expect(onDraftChange).not.toHaveBeenCalled()
  })

  it('greys out Agent-role rows on existing DSH sessions and refuses their selection', async () => {
    const current = { provider: 'codex', model: 'gpt' }
    const snapshot = {
      current, routable: true, failures: [], status: 'ready' as const, error: null,
      groups: [
        { id: 'antigravity', name: 'Antigravity', models: [{ id: 'gemini', name: 'Gemini' }] },
        { id: 'codex', name: 'Codex', models: [{ id: 'gpt', name: 'GPT' }] },
      ],
    }
    const onDraftChange = vi.fn()
    const roleOf = (key: string) => key === 'antigravity' ? 'agent' : 'llm'
    const container = await mount(<ComposerPicker {...{
      locked: false,
      agentLocked: true,
      available: true,
      roleOf,
      directory: { snapshot, getDirectorySnapshot: () => snapshot, load: vi.fn(), select: vi.fn() },
      draft: current,
      onDraftChange,
      t: (key: string) => key,
      embedded: true,
    } as never} />)
    await act(async () => { trigger(container).click() })
    const row = (label: string) => rowWithSpan(radios(), label)!
    expect(row('GPT').disabled).toBe(false)
    expect(row('Gemini').disabled).toBe(true)
    await act(async () => { row('Gemini').click() })
    expect(onDraftChange).not.toHaveBeenCalled()
  })

  it('ignores a detail-zero mobile fallback reopen after one close gesture', async () => {
    const container = await mount(<ComposerPicker {...props(false) as never} />)
    const pointer = () => new PointerEvent('pointerdown', { bubbles: true })
    const press = (detail: number) => new MouseEvent('click', { bubbles: true, cancelable: true, detail })
    let pickerTrigger = trigger(container)
    await act(async () => { pickerTrigger.dispatchEvent(pointer()); pickerTrigger.dispatchEvent(press(1)) })
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1)

    pickerTrigger = trigger(container)
    await act(async () => { pickerTrigger.dispatchEvent(pointer()); pickerTrigger.dispatchEvent(press(1)) })
    pickerTrigger = trigger(container)
    await act(async () => { pickerTrigger.dispatchEvent(press(0)) })
    expect(document.querySelectorAll('[role="menu"]')).toHaveLength(0)
  })

  // The mobile safe-area and 320px preferred-width placement assertions moved
  // to composer-picker-portal.spec.tsx (real DOM, since placement is now an
  // imperative viewport write instead of a style prop).

  it('opens the Model/Effort root pane on a capsule trigger', async () => {
    const container = await mount(<ComposerPicker {...{ ...props(false), tone: 'capsule' } as never} />)
    await act(async () => { trigger(container).click() })
    const labels = [...document.querySelectorAll('span')].map(node => node.textContent)
    expect(labels).toContain('menu.model')
    expect(labels).not.toContain('menu.search')
  })
})

function liveVariantPicker(options: {
  provider: string
  model: string
  models: Array<{ id: string, name: string }>
  agentLocked?: boolean
  role?: string
}) {
  const current = { provider: options.provider, model: options.model }
  const snapshot = {
    current,
    routable: true,
    failures: [] as const,
    status: 'ready' as const,
    error: null,
    groups: [{ id: options.provider, name: options.provider, models: options.models }],
  }
  const select = vi.fn(async () => true)
  return {
    select,
    props: {
      locked: false,
      agentLocked: options.agentLocked ?? false,
      available: true,
      directory: { snapshot, getDirectorySnapshot: () => snapshot, load: vi.fn(), select },
      t: (key: string) => key,
      tone: 'capsule' as const,
      ...(options.role === undefined ? {} : { roleOf: (key: string) => key === options.provider ? options.role : 'llm' }),
    },
  }
}

async function openRadio(container: HTMLElement, menu: string, label: string): Promise<HTMLButtonElement> {
  await act(async () => { trigger(container).click() })
  const item = rowWithSpan(menuItems(), menu)
  expect(item).toBeDefined()
  await act(async () => { item!.click() })
  const radio = rowWithSpan(radios(), label)
  expect(radio).toBeDefined()
  return radio!
}

describe('ComposerPicker Fast/Context after a turn', () => {
  const cursorModels = [
    { id: 'composer-2.5', name: 'Composer 2.5' },
    { id: 'composer-2.5-fast', name: 'Composer 2.5 Fast' },
    { id: 'composer-2.5-1m', name: 'Composer 2.5 Max' },
    { id: 'composer-2.5-fast-1m', name: 'Composer 2.5 Fast Max' },
    { id: 'grok-4.6', name: 'Cursor Grok 4.6' },
  ]

  it('keeps Fast on the current Agent after a turn', async () => {
    const { select, props } = liveVariantPicker({
      provider: 'cursor-agent',
      model: 'composer-2.5-fast',
      models: cursorModels,
      agentLocked: true,
      role: 'agent',
    })
    const container = await mount(<ComposerPicker {...props as never} />)
    const off = await openRadio(container, 'menu.fast', 'fast.off')
    expect(off.disabled).toBe(false)
    await act(async () => { off.click() })
    expect(select).toHaveBeenCalledWith({ provider: 'cursor-agent', model: 'composer-2.5' })
  })

  it('keeps Context on the current Agent after a turn', async () => {
    const { select, props } = liveVariantPicker({
      provider: 'cursor-agent',
      model: 'composer-2.5',
      models: cursorModels,
      agentLocked: true,
      role: 'agent',
    })
    const container = await mount(<ComposerPicker {...props as never} />)
    const max = await openRadio(container, 'menu.context', '1M')
    expect(max.disabled).toBe(false)
    await act(async () => { max.click() })
    expect(select).toHaveBeenCalledWith({ provider: 'cursor-agent', model: 'composer-2.5-1m' })
  })

  it('still switches Fast on a current LLM while Agent conversion is locked', async () => {
    const { select, props } = liveVariantPicker({
      provider: 'codex',
      model: 'gpt-5.6-sol-fast',
      models: [
        { id: 'gpt-5.6-sol', name: 'GPT-5.6 Sol' },
        { id: 'gpt-5.6-sol-fast', name: 'GPT-5.6 Sol Fast' },
      ],
      agentLocked: true,
    })
    const container = await mount(<ComposerPicker {...props as never} />)
    const off = await openRadio(container, 'menu.fast', 'fast.off')
    expect(off.disabled).toBe(false)
    await act(async () => { off.click() })
    expect(select).toHaveBeenCalledWith({ provider: 'codex', model: 'gpt-5.6-sol' })
  })

  it('disables Fast Off when the non-Fast sibling is missing at the current Context tier', async () => {
    const { select, props } = liveVariantPicker({
      provider: 'codex',
      model: 'gpt-5.6-sol-1m-fast',
      models: [
        { id: 'gpt-5.6-sol', name: 'GPT-5.6 Sol' },
        { id: 'gpt-5.6-sol-fast', name: 'GPT-5.6 Sol Fast' },
        { id: 'gpt-5.6-sol-1m-fast', name: 'GPT-5.6 Sol 1M Fast' },
      ],
    })
    const container = await mount(<ComposerPicker {...props as never} />)
    const off = await openRadio(container, 'menu.fast', 'fast.off')
    expect(off.disabled).toBe(true)
    expect(off.title).toBe('choice.unavailable')
    await act(async () => { off.click() })
    expect(select).not.toHaveBeenCalled()
  })

  it('disables a Context tier that pickVariant cannot honor at the current Fast axis', async () => {
    const { select, props } = liveVariantPicker({
      provider: 'codex',
      model: 'gpt-5.6-sol',
      models: [
        { id: 'gpt-5.6-sol', name: 'GPT-5.6 Sol' },
        { id: 'gpt-5.6-sol-fast', name: 'GPT-5.6 Sol Fast' },
        { id: 'gpt-5.6-sol-1m-fast', name: 'GPT-5.6 Sol 1M Fast' },
      ],
    })
    const container = await mount(<ComposerPicker {...props as never} />)
    const max = await openRadio(container, 'menu.context', '1M')
    expect(max.disabled).toBe(true)
    expect(max.title).toBe('choice.unavailable')
    await act(async () => { max.click() })
    expect(select).not.toHaveBeenCalled()
  })
})
