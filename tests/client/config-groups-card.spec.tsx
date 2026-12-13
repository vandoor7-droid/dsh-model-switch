// @vitest-environment happy-dom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ConfigGroupsCard } from '../../src/client/ConfigGroupsCard.tsx'
import type { ConfigGroup } from '../../src/config-group.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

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

let mounted: { container: HTMLDivElement, root: Root } | undefined

afterEach(async () => {
  if (mounted !== undefined) await act(async () => { mounted?.root.unmount() })
  mounted?.container.remove()
  mounted = undefined
  document.body.replaceChildren()
})

/** Drive a controlled input the way a user does: native setter, then the input event React listens to. */
function typeInto(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

async function mount(groups: readonly ConfigGroup[] = [DEEP]) {
  const onSave = vi.fn(async () => undefined)
  const onToggleEnabled = vi.fn(async () => undefined)
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  mounted = { container, root }
  await act(async () => {
    root.render(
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
  const buttons = (): HTMLButtonElement[] => [...container.querySelectorAll<HTMLButtonElement>('button')]
  const findButton = (needle: string): HTMLButtonElement => {
    const hit = buttons().find(button => (button.textContent ?? '').includes(needle))
    if (hit === undefined) throw new Error('button not found: ' + needle + ' in ' + buttons().map(button => button.textContent).join(' | '))
    return hit
  }
  const field = (placeholder: string): HTMLInputElement => {
    const hit = container.querySelector<HTMLInputElement>(`input[placeholder="${placeholder}"]`)
    if (hit === null) throw new Error('input not found: ' + placeholder)
    return hit
  }
  return {
    container,
    root,
    onSave,
    onToggleEnabled,
    text: (): string => container.textContent ?? '',
    button: findButton,
    click: async (needle: string): Promise<void> => {
      const hit = findButton(needle)
      await act(async () => { hit.click() })
    },
    type: async (placeholder: string, value: string): Promise<void> => {
      const input = field(placeholder)
      await act(async () => { typeInto(input, value) })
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
    await card.type('deep', 'deep-vision')
    await card.click('configGroupsCreate')
    expect(card.text()).toContain('configGroupsIdReserved')
    expect(card.onSave).not.toHaveBeenCalled()
  })

  it('stages a new group and saves it with empty routes', async () => {
    const card = await mount()
    await card.click('configGroupsNew')
    await card.type('deep', 'wide')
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
