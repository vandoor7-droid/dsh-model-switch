import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, create } from 'react-test-renderer'

// The primitives package pulls `clsx`, which this workspace does not install; the
// component only needs the chevron glyph, so stub the module like the other client
// specs do.
vi.mock('@deepseek-ai/dsh-client-ui-primitives', () => ({
  IconChevronDownOutlineRegular: () => <span data-icon-chevron />,
}))

import { GroupSwitcher } from '../../src/client/GroupSwitcher.tsx'

const t = (key: string, params?: Record<string, string>): string =>
  params?.group === undefined ? key : `${key}:${params.group}`
const formatWindow = (tokens: number): string => `${Math.round(tokens / 1000)}k`

function view(groups: readonly unknown[]) {
  return { provider: 'codex', activeId: '', groups }
}

const textOf = (node: unknown): string =>
  typeof node === 'string' ? node
    : Array.isArray(node) ? node.map(textOf).join('')
      : node !== null && typeof node === 'object' ? textOf((node as { children?: unknown[] }).children ?? [])
        : ''

function buttonsOf(tree: ReturnType<typeof create>): Array<{ props: Record<string, unknown>; children: unknown[] }> {
  // `toJSON()` is plain data; the fiber props object is circular, so a row is
  // located by its rendered text instead of by stringifying props.
  const buttons: Array<{ props: Record<string, unknown>; children: unknown[] }> = []
  const visit = (node: unknown): void => {
    if (node === null || typeof node !== 'object') return
    const item = node as { type?: unknown; props?: Record<string, unknown>; children?: unknown[] }
    if (item.type === 'button' && item.props !== undefined) buttons.push({ props: item.props, children: item.children ?? [] })
    for (const child of item.children ?? []) visit(child)
  }
  visit(tree.toJSON())
  return buttons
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
}

async function mount(load: ReturnType<typeof vi.fn>, options: MountOptions = {}) {
  const switchTo = vi.fn(async () => undefined)
  const releaseStale = vi.fn()
  const provider = options.provider ?? 'codex'
  const next = 'next' in options ? options.next : { provider, model: 'gpt-main' }
  const lastUsed = options.lastUsed === undefined ? { provider, model: 'gpt-main' } : options.lastUsed
  // The projection is the switcher's selection source; a stub satisfies the hook.
  const useProjection = () => ({ next, lastUsed })
  const loadLocal = vi.fn(() => options.local)
  let tree!: ReturnType<typeof create>
  await act(async () => {
    tree = create(
      <GroupSwitcher
        sessionId={'s1' as never}
        useProjection={useProjection as never}
        load={load as never}
        loadLocal={loadLocal as never}
        switchTo={switchTo as never}
        releaseStale={releaseStale}
        formatWindow={formatWindow}
        t={t as never}
      />,
    )
  })
  return { tree, switchTo, releaseStale, load, loadLocal }
}

describe('GroupSwitcher', () => {
  it('renders nothing while the provider has a single group', async () => {
    const load = vi.fn(async () => view([{ id: '', label: '', active: true, blocked: 'already-active' }]))
    const { tree } = await mount(load)
    expect(tree.toJSON()).toBeNull()
  })

  it('renders nothing before the view arrives', async () => {
    const load = vi.fn(async () => undefined)
    const { tree } = await mount(load)
    expect(tree.toJSON()).toBeNull()
  })

  it('shows the active group label and its window', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: true, windowTokens: 128_000, blocked: 'already-active' },
      { id: 'deep', label: 'Deep', active: false },
    ]))
    const { tree } = await mount(load)
    const rendered = JSON.stringify(tree.toJSON())
    expect(rendered).toContain('Default')
    expect(rendered).toContain('128k')
  })

  it('shows the source model of the active group next to its window', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: false },
      { id: 'deep', label: 'Deep', active: true, blocked: 'already-active', windowTokens: 128_000, mainProvider: 'apigoto', mainModel: 'gpt-6.1-sol' },
    ]))
    const { tree } = await mount(load)
    const trigger = buttonsOf(tree)[0]!
    expect(textOf(trigger.children)).toContain('Deep')
    expect(textOf(trigger.children)).toContain('128k')
    expect(textOf(trigger.children)).toContain('gpt-6.1-sol')
    expect(trigger.props.title).toBe('trigger.titleModel:Deep')
  })

  it('keeps the plain title for a default row that names no model', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: true, blocked: 'already-active' },
      { id: 'deep', label: 'Deep', active: false, mainModel: 'gpt-6.1-sol' },
    ]))
    const { tree } = await mount(load)
    const trigger = buttonsOf(tree)[0]!
    expect(trigger.props.title).toBe('trigger.title')
    expect(textOf(trigger.children)).not.toContain('gpt-6.1-sol')
  })

  it('lists the source model of every group in the menu', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: true, blocked: 'already-active' },
      { id: 'deep', label: 'Deep', active: false, mainModel: 'gpt-6.1-sol' },
      { id: 'gate', label: 'Gate', active: false, mainModel: 'mimo-v2.6-pro', windowTokens: 64_000 },
    ]))
    const { tree } = await mount(load)
    await act(async () => { buttonsOf(tree)[0]!.props.onClick() })
    const rows = buttonsOf(tree).map(row => textOf(row.children))
    expect(rows.some(row => row.includes('Deep') && row.includes('gpt-6.1-sol'))).toBe(true)
    expect(rows.some(row => row.includes('Gate') && row.includes('mimo-v2.6-pro') && row.includes('64k'))).toBe(true)
  })

  it('records the model the Session leaves behind when it enters a group', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: true, blocked: 'already-active' },
      { id: 'deep', label: 'Deep', active: false, mainModel: 'gpt-6.1-sol' },
    ]))
    const { tree, switchTo } = await mount(load, {
      next: { provider: 'apigoto', model: 'gpt-6.1-sol', reasoningEffort: 'high' },
      lastUsed: { provider: 'apigoto', model: 'gpt-6.1-sol', reasoningEffort: 'high' },
    })
    await act(async () => { buttonsOf(tree)[0]!.props.onClick() })
    const row = buttonsOf(tree).find(button => textOf(button.children).includes('Deep'))!
    await act(async () => { row.props.onClick() })
    expect(switchTo).toHaveBeenCalledWith('s1', 'codex', 'deep', { provider: 'apigoto', model: 'gpt-6.1-sol', reasoningEffort: 'high' })
  })

  it('re-prices the menu when the latest request settles the route', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: false },
      { id: 'deep', label: 'Deep', active: true, blocked: 'already-active', mainModel: 'gpt-6.1-sol' },
    ]))
    const switchTo = vi.fn(async () => undefined)
    const releaseStale = vi.fn()
    const element = (lastUsed: Selection): React.ReactElement => (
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
    let tree!: ReturnType<typeof create>
    await act(async () => { tree = create(element({ provider: 'apigoto', model: 'gpt-6.1-sol' })) })
    expect(load).toHaveBeenCalledTimes(1)
    await act(async () => { tree.update(element({ provider: 'ms-deep', model: 'gpt-6.1-sol' })) })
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
})
