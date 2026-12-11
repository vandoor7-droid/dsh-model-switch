import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { act, create } from 'react-test-renderer'
import { ConfigGroupsCard } from '../../src/client/ConfigGroupsCard.tsx'
import type { ConfigGroup } from '../../src/config-group.js'

const t = (key: string): string => key

const CATALOG = [{
  id: 'apigoto',
  name: 'Apigoto',
  models: [
    { id: 'gpt-6.1-sol', name: 'GPT 6.1', reasoning: { efforts: [{ id: 'high', name: 'High' }], defaultEffort: 'high' } },
    { id: 'probe-memory', name: 'Probe memory' },
  ],
}] as never

const DEEP: ConfigGroup = {
  groupId: 'deep',
  label: 'Deep',
  main: { provider: 'apigoto', model: 'gpt-6.1-sol', reasoningEffort: 'high' },
  routes: { compactProvider: 'apigoto', compactModel: 'probe-memory' },
}

interface Mounted {
  readonly tree: ReturnType<typeof create>
  readonly onSave: ReturnType<typeof vi.fn>
  readonly onToggleEnabled: ReturnType<typeof vi.fn>
  text(): string
  button(needle: string): { props: Record<string, unknown> }
  click(needle: string): Promise<void>
}

async function mount(groups: readonly ConfigGroup[] = [DEEP]): Promise<Mounted> {
  const onSave = vi.fn(async () => undefined)
  const onToggleEnabled = vi.fn(async () => undefined)
  let tree!: ReturnType<typeof create>
  await act(async () => {
    tree = create(
      <ConfigGroupsCard
        t={t as never}
        catalog={CATALOG}
        groups={groups}
        enabled={true}
        disabled={false}
        busy={false}
        onSave={onSave}
        onToggleEnabled={onToggleEnabled}
      />,
    )
  })
  const textOf = (node: unknown): string =>
    typeof node === 'string' ? node
      : Array.isArray(node) ? node.map(textOf).join(' ')
        : node !== null && typeof node === 'object' ? textOf((node as { children?: unknown[] }).children ?? [])
          : ''
  const buttons = (): Array<{ props: Record<string, unknown>; children: unknown[] }> => {
    const out: Array<{ props: Record<string, unknown>; children: unknown[] }> = []
    const visit = (node: unknown): void => {
      if (node === null || typeof node !== 'object') return
      const item = node as { type?: unknown; props?: Record<string, unknown>; children?: unknown[] }
      if (item.type === 'button' && item.props !== undefined) out.push({ props: item.props, children: item.children ?? [] })
      for (const child of item.children ?? []) visit(child)
    }
    visit(tree.toJSON())
    return out
  }
  return {
    tree,
    onSave,
    onToggleEnabled,
    text: () => textOf(tree.toJSON()),
    button: needle => {
      const hit = buttons().find(row => textOf(row.children).includes(needle))
      if (hit === undefined) throw new Error('button not found: ' + needle + ' in ' + buttons().map(row => textOf(row.children)).join(' | '))
      return hit
    },
    click: async needle => {
      const hit = buttons().find(row => textOf(row.children).includes(needle))
      if (hit === undefined) throw new Error('button not found: ' + needle)
      await act(async () => { (hit.props.onClick as () => void)() })
    },
  }
}

describe('ConfigGroupsCard', () => {
  it('lists every stored group with its main model', async () => {
    const card = await mount()
    expect(card.text()).toContain('Deep')
    expect(card.text()).toContain('apigoto/gpt-6.1-sol')
    expect(card.text()).toContain('configGroupsEmpty'.slice(0, 0) + 'configGroupsCard')
  })

  it('says so when no group is configured', async () => {
    const card = await mount([])
    expect(card.text()).toContain('configGroupsEmpty')
  })

  it('refuses a reserved group id before anything is staged', async () => {
    const card = await mount()
    await card.click('configGroupsNew')
    const input = card.tree.root.findAllByProps({ placeholder: 'deep' })[0]!
    await act(async () => { (input.props.onChange as (event: { target: { value: string } }) => void)({ target: { value: 'deep-vision' } }) })
    await card.click('configGroupsCreate')
    expect(card.text()).toContain('configGroupsIdReserved')
    expect(card.onSave).not.toHaveBeenCalled()
  })

  it('stages a new group and saves it with empty routes', async () => {
    const card = await mount()
    await card.click('configGroupsNew')
    const input = card.tree.root.findAllByProps({ placeholder: 'deep' })[0]!
    await act(async () => { (input.props.onChange as (event: { target: { value: string } }) => void)({ target: { value: 'wide' } }) })
    await card.click('configGroupsCreate')
    expect(card.text()).toContain('configGroupsMain')
    await card.click('save')
    expect(card.onSave).toHaveBeenCalledWith('wide', { groupId: 'wide', label: '', main: undefined, routes: {} })
  })

  it('opens a stored group and deletes it', async () => {
    const card = await mount()
    await card.click('Deep')
    expect(card.text()).toContain('configGroupsPreview')
    await card.click('configGroupsDelete')
    expect(card.onSave).toHaveBeenCalledWith('deep', undefined)
  })

  it('flips the enable switch', async () => {
    const card = await mount()
    await card.click('configGroupsEnabled')
    expect(card.onToggleEnabled).toHaveBeenCalledWith(false)
  })
})
