// @vitest-environment happy-dom

import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PickerSeatBoundary } from '../../src/client/picker/PickerSeatBoundary.tsx'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function Crash(): ReactNode { throw new Error('catalog exploded') }

let mounted: { container: HTMLDivElement, root: Root } | undefined

afterEach(async () => {
  if (mounted !== undefined) await act(async () => { mounted?.root.unmount() })
  mounted?.container.remove()
  mounted = undefined
  document.body.replaceChildren()
})

describe('PickerSeatBoundary', () => {
  it('keeps a custom-seat diagnostic mounted instead of abdicating to the official picker', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    mounted = { container, root }
    await act(async () => {
      root.render(
        <PickerSeatBoundary errorLabel={message => `选择器失败：${message}；点击重试`}>
          <Crash />
        </PickerSeatBoundary>,
      )
    })
    const diagnostic = container.querySelector<HTMLElement>('[data-dsh-ms-seat-error]')
    expect(diagnostic).not.toBeNull()
    expect(diagnostic?.textContent).toBe('选择器失败：catalog exploded；点击重试')
    expect(diagnostic?.textContent).not.toContain('Model picker error')
    expect(error).toHaveBeenCalled()
    error.mockRestore()
  })
})
