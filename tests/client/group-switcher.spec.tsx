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

async function mount(load: ReturnType<typeof vi.fn>, options: { provider?: string, local?: unknown } = {}) {
  const switchTo = vi.fn(async () => undefined)
  const provider = options.provider ?? 'codex'
  // The projection is the switcher's provider source; a stub satisfies the hook.
  const useProjection = () => ({ pending: { provider }, lastUsed: { provider } })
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
        formatWindow={formatWindow}
        t={t as never}
      />,
    )
  })
  return { tree, switchTo, load, loadLocal }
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

  it('disables a group whose threshold the session already exceeds', async () => {
    const load = vi.fn(async () => view([
      { id: '', label: 'Default', active: true, blocked: 'already-active' },
      { id: 'tight', label: 'Tight', active: false, windowTokens: 64_000, blocked: 'over-threshold' },
    ]))
    const { tree } = await mount(load)
    const trigger = tree.root.findAllByType('button')[0]!
    await act(async () => { trigger.props.onClick() })
    // `toJSON()` is plain data; the fiber props object is circular, so a row is
    // located by its rendered text instead of by stringifying props.
    const buttons: { props: Record<string, unknown>; children: unknown[] }[] = []
    const visit = (node: unknown): void => {
      if (node === null || typeof node !== 'object') return
      const item = node as { type?: unknown; props?: Record<string, unknown>; children?: unknown[] }
      if (item.type === 'button' && item.props !== undefined) buttons.push({ props: item.props, children: item.children ?? [] })
      for (const child of item.children ?? []) visit(child)
    }
    visit(tree.toJSON())
    const textOf = (node: unknown): string =>
      typeof node === 'string' ? node
        : Array.isArray(node) ? node.map(textOf).join('')
          : node !== null && typeof node === 'object' ? textOf((node as { children?: unknown[] }).children ?? [])
            : ''
    const tight = buttons.find(row => textOf(row.children).includes('Tight') && !textOf(row.children).includes('menu.title'))
    expect(tight).toBeDefined()
    expect(tight!.props.disabled).toBe(true)
    expect(textOf(tight!.children)).toContain('menu.overThreshold')
  })
})
