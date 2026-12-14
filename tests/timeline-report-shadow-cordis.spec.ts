import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import { installTimelineReportShadow, TIMELINE_PLUGIN_NAME, type TimelineLlmFace } from '../src/timeline-report-shadow.js'

/**
 * The one assumption `installTimelineReportShadow` makes about Cordis, tested
 * against the real implementation rather than a stand-in:
 *
 *   `Context.extend` returns a plain object whose prototype is the (proxied)
 *   parent, so an OWN property defined on a Loader entry's context is visible to
 *   every child context — and the Loader's `_patchContext`, which only calls
 *   `Object.setPrototypeOf`, cannot wash it away.
 *
 * If a future Cordis makes `extend` return a proxy that resolves services through
 * its own traps instead of the prototype chain, these assertions fail and the
 * shadow must move to a different seam.
 */

/** A named service object that is obviously not the shadow. */
function realLlm(tag: string): TimelineLlmFace {
  return { prepareCall: async () => { throw new Error(tag) } } as unknown as TimelineLlmFace
}

/** The shadow shape: a distinct object with its own prepareCall. */
function shadowLlm(): TimelineLlmFace {
  return { prepareCall: async () => { throw new Error('shadow') } } as unknown as TimelineLlmFace
}

describe('timeline report shadow against the real Cordis context', () => {
  it('is visible from a child context created after the shadow was set', () => {
    const root = new Context()
    const real = realLlm('real')
    // Mimic the Loader: a parent context that resolves `llm` to the service.
    Object.defineProperty(root, 'llm', { value: real, configurable: true, writable: true })
    const entryCtx = root.extend({ [TIMELINE_PLUGIN_NAME]: {} })
    expect((entryCtx as unknown as { llm: unknown }).llm).toBe(real)

    const shadow = shadowLlm()
    Object.defineProperty(entryCtx, 'llm', { value: shadow, configurable: true, writable: true, enumerable: true })

    // The plugin's apply() context is a child of the entry context.
    const fiberCtx = entryCtx.extend({})
    expect((fiberCtx as unknown as { llm: unknown }).llm).toBe(shadow)
  })

  it('survives the prototype rewrite the Loader performs on a config change', () => {
    const root = new Context()
    const real = realLlm('real')
    Object.defineProperty(root, 'llm', { value: real, configurable: true, writable: true })
    const entryCtx = root.extend({ [TIMELINE_PLUGIN_NAME]: {} })
    const shadow = shadowLlm()
    Object.defineProperty(entryCtx, 'llm', { value: shadow, configurable: true, writable: true, enumerable: true })

    // `_patchContext` re-points the entry context at a freshly extended parent.
    Object.setPrototypeOf(entryCtx, root.extend({}))
    expect((entryCtx.extend({}) as unknown as { llm: unknown }).llm).toBe(shadow)
    expect(Object.prototype.hasOwnProperty.call(entryCtx, 'llm')).toBe(true)
  })

  it('falls back to the untouched service once the shadow is removed', () => {
    const root = new Context()
    const real = realLlm('real')
    Object.defineProperty(root, 'llm', { value: real, configurable: true, writable: true })
    const entryCtx = root.extend({ [TIMELINE_PLUGIN_NAME]: {} })
    const child = entryCtx.extend({})
    expect((child as unknown as { llm: unknown }).llm).toBe(real)

    const previous = Object.getOwnPropertyDescriptor(entryCtx, 'llm')
    Object.defineProperty(entryCtx, 'llm', { value: shadowLlm(), configurable: true, writable: true, enumerable: true })
    expect((child as unknown as { llm: unknown }).llm).not.toBe(real)

    // The disposer path: no prior own descriptor, so the key is deleted.
    expect(previous).toBeUndefined()
    delete (entryCtx as unknown as { llm?: unknown }).llm
    expect((child as unknown as { llm: unknown }).llm).toBe(real)
  })

  it('never touches an entry whose context does not yet resolve llm', () => {
    // The rc.2 lab race: `loader/entry-init` fires from the Entry constructor,
    // long before any service exists on the context chain. Attaching anything
    // there broke the Timeline's OWN llm resolution (model reports crashed with
    // `Cannot read properties of undefined (reading 'prepareCall')`). The
    // install must leave the context byte-identical, so a later Loader
    // injection resolves exactly like an unshadowed host.
    const root = new Context()
    const entryCtx = root.extend({ [TIMELINE_PLUGIN_NAME]: {} })
    const ctx = {
      get: (name: string) => (name === 'loader' ? { entries: () => [{ options: { name: TIMELINE_PLUGIN_NAME }, ctx: entryCtx }] } : undefined),
      on: () => undefined,
      effect: (fn: () => () => void) => { fn() },
    } as unknown as Parameters<typeof installTimelineReportShadow>[0]
    const settings = { providerGroups: [], timelineReportProvider: 'pinned', timelineReportModel: 'report' }
    expect(installTimelineReportShadow(ctx, () => settings as never)).toBe(0)
    expect(Object.prototype.hasOwnProperty.call(entryCtx, 'llm')).toBe(false)

    // The Loader injects the service later; the untouched context resolves it
    // exactly as it would without this plugin.
    const real = realLlm('real-late')
    Object.defineProperty(root, 'llm', { value: real, configurable: true, writable: true })
    Object.setPrototypeOf(entryCtx, root.extend({}))
    expect((entryCtx as unknown as { llm: TimelineLlmFace }).llm).toBe(real)
  })

  it('shadows an entry whose context already resolves llm at attach time', () => {
    const real = realLlm('real-proxy')
    const proxyProto = new Proxy({}, { get: (t, prop) => (prop === 'llm' ? real : Reflect.get(t, prop)) })
    const entryCtx = Object.create(proxyProto) as { llm?: TimelineLlmFace }
    const ctx = {
      get: (name: string) => (name === 'loader' ? { entries: () => [{ options: { name: TIMELINE_PLUGIN_NAME }, ctx: entryCtx }] } : undefined),
      on: () => undefined,
      effect: (fn: () => () => void) => { fn() },
    } as unknown as Parameters<typeof installTimelineReportShadow>[0]
    const settings = { providerGroups: [], timelineReportProvider: 'pinned', timelineReportModel: 'report' }
    expect(installTimelineReportShadow(ctx, () => settings as never)).toBe(1)
    const calls: unknown[] = []
    const llm = real as unknown as { prepareCall: (config: unknown) => Promise<unknown> }
    llm.prepareCall = async (config: unknown) => { calls.push(config); return { config, stream: () => undefined } }
    const wrapper = entryCtx.llm
    expect(wrapper).toBeDefined()
    void wrapper?.prepareCall({ provider: 'apigoto', model: 'gpt-6.1-sol' })
    expect(calls).toEqual([{ provider: 'pinned', model: 'report' }])
  })

  it('does not leak the shadow onto the parent context', () => {
    const root = new Context()
    const real = realLlm('real')
    Object.defineProperty(root, 'llm', { value: real, configurable: true, writable: true })
    const entryCtx = root.extend({ [TIMELINE_PLUGIN_NAME]: {} })
    Object.defineProperty(entryCtx, 'llm', { value: shadowLlm(), configurable: true, writable: true, enumerable: true })
    expect((root as unknown as { llm: unknown }).llm).toBe(real)
  })
}) 