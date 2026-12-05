import { describe, expect, it, vi } from 'vitest'
import { ModelSwitchAdapterRegistry } from '../src/adapter-registry.js'

describe('ModelSwitchAdapterRegistry', () => {
  it('registers one provider generation and disposes only its own generation', () => {
    const registry = new ModelSwitchAdapterRegistry()
    const first = { provider: 'codex' }
    const disposeFirst = registry.register(first)
    expect(registry.get('codex')).toBe(first)
    expect(() => registry.register({ provider: 'codex' })).toThrow('already registered')
    disposeFirst()
    expect(registry.get('codex')).toBeUndefined()
    disposeFirst()
  })

  it('notifies every registration generation', () => {
    const registry = new ModelSwitchAdapterRegistry()
    const changed = vi.fn()
    const stop = registry.subscribe(changed)
    const dispose = registry.register({ provider: 'example' })
    expect(changed).toHaveBeenCalledTimes(1)
    dispose()
    expect(registry.list()).toEqual([])
    const next = registry.register({ provider: 'example' })
    dispose()
    expect(registry.list()).toHaveLength(1)
    expect(changed).toHaveBeenCalledTimes(3)
    stop()
    next()
    expect(changed).toHaveBeenCalledTimes(3)
  })

  it('rejects an empty provider id', () => {
    const registry = new ModelSwitchAdapterRegistry()
    expect(() => registry.register({ provider: '' })).toThrow('non-empty')
  })
})
