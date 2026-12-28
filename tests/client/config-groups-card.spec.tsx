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

async function mount(groups: readonly ConfigGroup[] = [DEEP], catalog: unknown = CATALOG) {
  const onSave = vi.fn(async () => undefined)
  const onToggleEnabled = vi.fn(async () => undefined)
  const onDraftDropped = vi.fn()
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  mounted = { container, root }
  /**
   * Render the card with a given stored list.
   *
   * Re-rendering is the point: the settings page re-renders on every document
   * broadcast, and the bug this covers is a draft that did not survive it.
   */
  const render = async (next: readonly ConfigGroup[]): Promise<void> => {
    await act(async () => {
      root.render(
        <ConfigGroupsCard
          t={t as never}
          catalog={catalog as never}
          groups={next}
          enabled={true}
          disabled={false}
          busy={false}
          onSave={onSave}
          onToggleEnabled={onToggleEnabled}
          onDraftDropped={onDraftDropped}
        />,
      )
    })
  }
  await render(groups)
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
    onDraftDropped,
    render,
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
    /**
     * The switch of one capability row.
     *
     * A route row is a title line with a switch on it, so the control is found by
     * its accessible name rather than by a checkbox input.
     */
    checkbox: (label: string): HTMLButtonElement => {
      const hit = container.querySelector<HTMLButtonElement>(`button[role="switch"][aria-label="${label}"]`)
      if (hit === null) throw new Error('switch not found: ' + label)
      return hit
    },
  }
}

describe('ConfigGroupsCard', () => {
  it('lists every stored group by label and id without its legacy main model', async () => {
    const card = await mount()
    expect(card.text()).toContain('Deep')
    expect(card.text()).not.toContain('gpt-6.1-sol')
    expect(card.text()).toContain('configGroupsEmpty'.slice(0, 0) + 'configGroupsCard')
  })

  it('shows the declared window of a group that has one', async () => {
    // Only an explicit group contextWindow override renders a window badge; the
    // retired main-model catalog window no longer drives a badge.
    const catalog = [{ id: 'apigoto', name: 'Apigoto', models: [{ id: 'gpt-6.1-sol', name: 'GPT 6.1', contextWindow: 128000 }] }] as never
    const card = await mount([{ ...DEEP, contextWindow: 128000 }], catalog)
    expect(card.text()).toContain('128k')
    const catalogOnly = await mount([DEEP], catalog)
    expect(catalogOnly.text()).not.toContain('128k')
    const bare = await mount([{ groupId: 'bare', label: 'Bare', main: undefined, routes: {} }], catalog)
    expect(bare.text()).not.toContain('128k')
  })

  it('says so when no group is configured', async () => {
    const card = await mount([])
    expect(card.text()).toContain('configGroupsEmpty')
  })

  it('keeps the id hint inside the create panel and closes it on cancel', async () => {
    const card = await mount()
    expect(card.text()).not.toContain('providerGroupIdHint')
    await card.click('configGroupsNew')
    expect(card.text()).toContain('providerGroupIdHint')
    expect(card.text()).toContain('configGroupsCreate')
    expect(card.text()).toContain('cancel')
    await card.type('deep', 'wide')
    await card.click('cancel')
    expect(card.text()).not.toContain('providerGroupIdHint')
    expect(card.text()).not.toContain('configGroupsCreate')
    expect(card.text()).toContain('configGroupsNew')
    await card.click('configGroupsNew')
    expect(card.container.querySelector<HTMLInputElement>('input[placeholder="deep"]')?.value).toBe('')
  })

  it('offers the add entry in the empty state too', async () => {
    const card = await mount([])
    expect(card.text()).toContain('configGroupsEmpty')
    expect(card.button('configGroupsNew')).toBeDefined()
  })

  it('renders the add entry after the stored rows, inside the same list', async () => {
    const card = await mount()
    const add = card.container.querySelector<HTMLButtonElement>('button[data-action="new-group"]')
    expect(add).not.toBeNull()
    // The add entry is the last child of the group list (each group row now
    // carries its open button plus a set/unset-default button).
    expect(add?.parentElement?.textContent).toContain('Deep')
    expect(add?.parentElement?.lastElementChild).toBe(add)
    expect(add?.parentElement?.querySelectorAll('button')).toHaveLength(3)
    const text = card.text()
    expect(text.indexOf('Deep')).toBeLessThan(text.indexOf('configGroupsNew'))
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
    expect(card.text()).toContain('configGroupsRoutes')
    expect(card.text()).not.toContain('configGroupsMain')
    await card.click('save')
    expect(card.onSave).toHaveBeenCalledWith('wide', { groupId: 'wide', label: '', main: undefined, routes: {} })
  })

  it('offers set/unset default per group row and a default badge on the default group', async () => {
    const onDefault = vi.fn(async () => undefined)
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    mounted = { container, root }
    await act(async () => {
      root.render(<ConfigGroupsCard t={t as never} catalog={CATALOG as never} groups={[DEEP]} enabled={true} disabled={false} busy={false} onSave={async () => undefined} onToggleEnabled={async () => undefined} defaultGroupId="deep" onDefault={onDefault} />)
    })
    expect(container.textContent).toContain('configGroupDefault')
    const toggle = container.querySelector<HTMLButtonElement>('button[data-action="default-group"]')!
    expect(toggle.textContent).toContain('configGroupUnsetDefault')
    await act(async () => { toggle.click() })
    expect(onDefault).toHaveBeenCalledWith('')
  })


  it('keeps an edited draft when an unrelated re-render delivers an equal list', async () => {
    const card = await mount()
    await card.click('Deep')
    await card.type('min(主模型, 压缩模型)', '8192')
    // The settings page rebuilds the list on every broadcast, so the same stored
    // value arrives as a fresh array: identity changes, content does not.
    await card.render([JSON.parse(JSON.stringify(DEEP)) as ConfigGroup])
    const windowInput = card.container.querySelector('input[inputmode="numeric"]')
    // The edit survived: a re-render is not a reason to drop it.
    expect(windowInput?.value).toBe('8192')
  })

  it('adopts the stored version when it really changed', async () => {
    const card = await mount()
    await card.click('Deep')
    await card.type('min(主模型, 压缩模型)', '8192')
    await card.render([{ ...DEEP, label: 'Renamed' }])
    expect(card.container.querySelector('input[inputmode="numeric"]')?.value).toBe('')
  })

  it('closes the editor and reports it when the open group disappears', async () => {
    const card = await mount()
    await card.click('Deep')
    await card.render([])
    expect(card.onDraftDropped).toHaveBeenCalledWith('deep')
    // The editor is gone: its context-window field is not rendered any more.
    expect(card.container.querySelector('input[inputmode="numeric"]')).toBeNull()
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

  it('seeds a route from the catalog when its checkbox is ticked', async () => {
    // The reported defect: the checkbox flipped on and straight back off because
    // the seed came from a catalog the card never had.
    const card = await mount([{ groupId: 'wide', label: 'Wide', main: undefined, routes: {} }])
    await card.click('Wide')
    const box = card.checkbox('compaction')
    expect(box.disabled).toBe(false)
    expect(box.getAttribute('aria-checked')).toBe('false')
    await act(async () => { box.click() })
    expect(card.checkbox('compaction').getAttribute('aria-checked')).toBe('true')
    await card.click('save')
    expect(card.onSave).toHaveBeenCalledWith('wide', {
      groupId: 'wide',
      label: 'Wide',
      main: undefined,
      routes: { compactProvider: 'apigoto', compactModel: 'gpt-6.1-sol' },
    })
  })

  it('disables the seed-bearing controls and says why when the catalog is missing', async () => {
    // A Host whose directory cannot be read leaves nothing to seed a route from;
    // a live-looking checkbox there is a control that can never succeed.
    const card = await mount([DEEP], [])
    await card.click('Deep')
    expect(card.checkbox('compaction').disabled).toBe(true)
    expect(card.text()).toContain('catalogUnavailableHint')
    expect(card.text()).toContain('configGroupsPreview')
  })
})
