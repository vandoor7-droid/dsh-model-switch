import { describe, expect, it, vi } from 'vitest'
import type { Context } from '@deepseek-ai/cordis'
import { timelineReportRouteOf, type RouteBearingSettings } from '../src/session-route.js'
import { createTimelineReportLlm, installTimelineReportShadow, TIMELINE_PLUGIN_NAME, type TimelineLlmFace } from '../src/timeline-report-shadow.js'
import { TIMELINE_REPORT_REDIRECT_MARKER } from '../src/timeline-report.js'

/** Live settings with every layer left empty unless a case fills it. */
function settings(extra: Partial<RouteBearingSettings> = {}): RouteBearingSettings {
  return { ...extra }
}

describe('timelineReportRouteOf', () => {
  it('follows the conversation route when no layer pins a report', () => {
    expect(timelineReportRouteOf(settings(), 'apigoto', 'session-1')).toBeUndefined()
    expect(timelineReportRouteOf(undefined, 'apigoto', 'session-1')).toBeUndefined()
  })

  it('prefers the global group the session runs, and answers only the pair', () => {
    const route = timelineReportRouteOf(settings({
      configGroups: [{
        groupId: 'deep',
        label: 'Deep',
        main: { provider: 'apigoto', model: 'gpt-big' },
        routes: { timelineReportProvider: 'cheap', timelineReportModel: 'tiny', timelineReportReasoningEffort: 'low' },
      }],
      providerGroups: { apigoto: { timelineReportProvider: 'other', timelineReportModel: 'other-model' } },
      timelineReportProvider: 'flat',
      timelineReportModel: 'flat-model',
    }), 'ms-deep', 'session-1')
    // The stored effort is ignored: report controls belong to the official row.
    expect(route).toEqual({ provider: 'cheap', model: 'tiny' })
  })

  it('falls to the provider default group when the group pins no report model', () => {
    const route = timelineReportRouteOf(settings({
      configGroups: [{ groupId: 'deep', label: 'Deep', main: { provider: 'apigoto', model: 'gpt-big' }, routes: {} }],
      providerGroups: { apigoto: { timelineReportProvider: 'cheap', timelineReportModel: 'tiny' } },
      timelineReportProvider: 'flat',
      timelineReportModel: 'flat-model',
    }), 'ms-deep', 'session-1')
    expect(route).toEqual({ provider: 'cheap', model: 'tiny' })
  })

  it('reaches a provider default group from a session outside every group', () => {
    const route = timelineReportRouteOf(settings({
      providerGroups: { deepseek: { timelineReportProvider: 'cheap', timelineReportModel: 'tiny', timelineReportReasoningEffort: 'medium' } },
    }), 'deepseek', 'session-1')
    expect(route).toEqual({ provider: 'cheap', model: 'tiny' })
  })

  it('folds a -vision twin onto its base provider group', () => {
    const route = timelineReportRouteOf(settings({
      providerGroups: { deepseek: { timelineReportProvider: 'cheap', timelineReportModel: 'tiny' } },
    }), 'deepseek-vision', 'session-1')
    expect(route).toEqual({ provider: 'cheap', model: 'tiny' })
  })

  it('falls back to the deployment pair when neither group pins one', () => {
    const route = timelineReportRouteOf(settings({
      providerGroups: { deepseek: {} },
      timelineReportProvider: 'flat',
      timelineReportModel: 'flat-model',
      timelineReportReasoningEffort: 'high',
    }), 'deepseek', 'session-1')
    expect(route).toEqual({ provider: 'flat', model: 'flat-model' })
  })

  it('ignores a half-written layer instead of running a model with no provider', () => {
    const route = timelineReportRouteOf(settings({
      providerGroups: { deepseek: { timelineReportProvider: 'cheap' } },
      timelineReportProvider: 'flat',
      timelineReportModel: 'flat-model',
    }), 'deepseek', 'session-1')
    expect(route).toEqual({ provider: 'flat', model: 'flat-model' })
  })

  it('reads a stored group state for a group that pins no main model', () => {
    const route = timelineReportRouteOf(settings({
      configGroups: [{
        groupId: 'routes-only',
        label: 'Routes only',
        main: undefined,
        routes: { timelineReportProvider: 'cheap', timelineReportModel: 'tiny' },
      }],
      sessionGroupState: { 'session-1': { groupId: 'routes-only' } },
    }), 'apigoto', 'session-1')
    expect(route).toEqual({ provider: 'cheap', model: 'tiny' })
  })

  it('lets a real provider outrank a stale group state that pins a main model', () => {
    const route = timelineReportRouteOf(settings({
      configGroups: [{
        groupId: 'deep',
        label: 'Deep',
        main: { provider: 'apigoto', model: 'gpt-big' },
        routes: { timelineReportProvider: 'cheap', timelineReportModel: 'tiny' },
      }],
      sessionGroupState: { 'session-1': { groupId: 'deep' } },
    }), 'deepseek', 'session-1')
    expect(route).toBeUndefined()
  })
})

/** One prepared call the fake service recorded. */
interface Recorded { provider: string; model: string; maxTokens?: number; reasoningEffort?: string }

/** A service that records what it prepared and what it dispatched. */
function fakeLlm(info: { defaultMaxTokens?: number; efforts?: readonly string[] } = {}) {
  const prepared: Recorded[] = []
  const dispatched: Record<string, unknown>[] = []
  const model = {
    ...(info.defaultMaxTokens === undefined ? {} : { defaultMaxTokens: info.defaultMaxTokens }),
    ...(info.efforts === undefined ? {} : { reasoning: { efforts: info.efforts.map(id => ({ id })) } }),
  }
  const face: TimelineLlmFace = {
    prepareCall: async (config, _signal, configure) => {
      const controls = configure?.({}, model) ?? {}
      const resolved = { ...config, ...controls }
      prepared.push(resolved as Recorded)
      return {
        config: resolved as Record<string, unknown>,
        stream: (options: Record<string, unknown>) => {
          dispatched.push(options)
          return (async function* () { yield 'ok' })()
        },
      }
    },
  }
  return { face, prepared, dispatched }
}

/** Drain one async iterable. */
async function drain(source: AsyncIterable<unknown>): Promise<unknown[]> {
  const seen: unknown[] = []
  for await (const item of source) seen.push(item)
  return seen
}

describe('createTimelineReportLlm', () => {
  it('prepares a report on the configured route and marks the dispatch', async () => {
    const real = fakeLlm({ defaultMaxTokens: 2048, efforts: ['low'] })
    const shadow = createTimelineReportLlm(real.face, () => settings({
      providerGroups: { deepseek: { timelineReportProvider: 'cheap', timelineReportModel: 'tiny' } },
    }))
    const prepared = await shadow.prepareCall({ provider: 'deepseek', model: 'big', maxTokens: 4096 })
    // Only the pair moves: the shadow adds no controls of its own, so a caller that
    // passed no configurator prepares with none.
    expect(real.prepared).toEqual([{ provider: 'cheap', model: 'tiny' }])
    await drain(prepared.stream({ provider: 'cheap', model: 'tiny' }))
    expect(real.dispatched[0]).toMatchObject({ provider: 'cheap', model: 'tiny', [TIMELINE_REPORT_REDIRECT_MARKER]: true })
  })

  it('passes the caller own configurator straight through', async () => {
    // Timeline resolves a report's controls inside this callback: its row's effort,
    // and min(model.defaultMaxTokens, reportMaxTokens) for the output budget. The
    // shadow must let that decision, not one of its own, reach the prepared call.
    const real = fakeLlm({ defaultMaxTokens: 2048, efforts: ['low'] })
    const shadow = createTimelineReportLlm(real.face, () => settings({
      providerGroups: { deepseek: { timelineReportProvider: 'cheap', timelineReportModel: 'tiny' } },
    }))
    await shadow.prepareCall({ provider: 'deepseek', model: 'big' }, undefined, (_controls, model) => ({
      reasoningEffort: 'low',
      maxTokens: Math.min(model.defaultMaxTokens ?? 8192, 8192),
    }))
    expect(real.prepared[0]).toEqual({ provider: 'cheap', model: 'tiny', reasoningEffort: 'low', maxTokens: 2048 })
  })

  it('leaves the controls out when the caller asked for none', async () => {
    // The official row's own defaults, not the pinned model's: nothing is invented.
    const real = fakeLlm({ defaultMaxTokens: 16_384 })
    const shadow = createTimelineReportLlm(real.face, () => settings({
      providerGroups: { deepseek: { timelineReportProvider: 'cheap', timelineReportModel: 'tiny' } },
    }))
    await shadow.prepareCall({ provider: 'deepseek', model: 'big' })
    expect(real.prepared[0]).toEqual({ provider: 'cheap', model: 'tiny' })
  })

  it('leaves the request alone when the resolved route is the one asked for', async () => {
    const real = fakeLlm()
    const skipped: string[] = []
    const shadow = createTimelineReportLlm(real.face, () => settings({
      providerGroups: { deepseek: { timelineReportProvider: 'deepseek', timelineReportModel: 'big' } },
    }), { onSkip: reason => { skipped.push(reason) } })
    await shadow.prepareCall({ provider: 'deepseek', model: 'big' })
    expect(skipped).toEqual(['same-route'])
    expect(real.prepared[0]).toEqual({ provider: 'deepseek', model: 'big' })
  })

  it('falls back to the untouched service when nothing is configured', async () => {
    const real = fakeLlm()
    const skipped: string[] = []
    const shadow = createTimelineReportLlm(real.face, () => settings(), { onSkip: reason => { skipped.push(reason) } })
    await shadow.prepareCall({ provider: 'deepseek', model: 'big' })
    expect(skipped).toEqual(['no-route'])
    expect(real.prepared[0]).toEqual({ provider: 'deepseek', model: 'big' })
  })

  it('falls back when the pinned route cannot be prepared', async () => {
    const prepared: Recorded[] = []
    const real: TimelineLlmFace = {
      prepareCall: async config => {
        if (config.provider === 'cheap') throw new Error('no adapter')
        prepared.push(config as Recorded)
        return { config: { ...config }, stream: () => (async function* () { yield 'ok' })() }
      },
    }
    const skipped: string[] = []
    const shadow = createTimelineReportLlm(real, () => settings({
      providerGroups: { deepseek: { timelineReportProvider: 'cheap', timelineReportModel: 'tiny' } },
    }), { onSkip: reason => { skipped.push(reason) } })
    await shadow.prepareCall({ provider: 'deepseek', model: 'big' })
    expect(skipped).toEqual(['prepare-failed'])
    expect(prepared).toEqual([{ provider: 'deepseek', model: 'big' }])
  })

  it('falls back when settings cannot be read', async () => {
    const real = fakeLlm()
    const shadow = createTimelineReportLlm(real.face, () => { throw new Error('row disposed') })
    await shadow.prepareCall({ provider: 'deepseek', model: 'big' })
    expect(real.prepared[0]).toEqual({ provider: 'deepseek', model: 'big' })
  })

  it('keeps every other service member reachable through the shadow', async () => {
    const real = fakeLlm()
    const face = { ...real.face, resolveModelInfo: async () => ({ context: { contextWindow: 1 } }) }
    const shadow = createTimelineReportLlm(face, () => settings())
    expect(await (shadow as unknown as { resolveModelInfo(): Promise<unknown> }).resolveModelInfo()).toEqual({ context: { contextWindow: 1 } })
  })
})

describe('installTimelineReportShadow', () => {
  /** A context whose loader lists the given entries. */
  function contextWith(entries: { options: { name: string }; ctx: Record<string, unknown> }[]) {
    const listeners: ((entry: unknown) => void)[] = []
    const ctx = {
      get: (name: string) => name === 'loader' ? { entries: () => entries } : undefined,
      on: (event: string, listener: (entry: unknown) => void) => { if (event === 'loader/entry-init') listeners.push(listener) },
      effect: (body: () => () => void) => { (ctx as { cleanup?: () => void }).cleanup = body() },
    }
    return { ctx: ctx as unknown as Context, raw: ctx, listeners }
  }

  it('shadows the llm of the timeline entry only', () => {
    const timelineLlm = fakeLlm().face
    const otherLlm = fakeLlm().face
    const timeline = { options: { name: TIMELINE_PLUGIN_NAME }, ctx: { llm: timelineLlm } }
    const other = { options: { name: 'some-other-plugin' }, ctx: { llm: otherLlm } }
    const { ctx } = contextWith([timeline, other])
    const count = installTimelineReportShadow(ctx, () => settings({
      providerGroups: { deepseek: { timelineReportProvider: 'cheap', timelineReportModel: 'tiny' } },
    }))
    expect(count).toBe(1)
    expect(timeline.ctx.llm).not.toBe(timelineLlm)
    expect(other.ctx.llm).toBe(otherLlm)
  })

  it('installs on a timeline row that appears after this plugin loaded', () => {
    const { ctx, listeners } = contextWith([])
    installTimelineReportShadow(ctx, () => settings())
    const late = { options: { name: TIMELINE_PLUGIN_NAME }, ctx: { llm: fakeLlm().face } }
    const original = late.ctx.llm
    for (const listener of listeners) listener(late)
    expect(late.ctx.llm).not.toBe(original)
  })

  it('restores the untouched context when the effect is disposed', () => {
    const original = fakeLlm().face
    const timeline = { options: { name: TIMELINE_PLUGIN_NAME }, ctx: { llm: original } }
    const { ctx, raw } = contextWith([timeline])
    installTimelineReportShadow(ctx, () => settings())
    expect(timeline.ctx.llm).not.toBe(original)
    raw.cleanup?.()
    expect(timeline.ctx.llm).toBe(original)
  })

  it('leaves an entry whose llm is not a usable service completely untouched', () => {
    // rc.2 lesson: writing anything over an unresolved or broken slot breaks
    // the Timeline's own resolution. No attach, no own descriptor, no crash.
    const broken = { nope: true }
    const timeline = { options: { name: TIMELINE_PLUGIN_NAME }, ctx: { llm: broken } }
    const { ctx } = contextWith([timeline])
    expect(installTimelineReportShadow(ctx, () => settings())).toBe(0)
    expect(timeline.ctx.llm).toBe(broken)
    expect(Object.getOwnPropertyDescriptor(timeline.ctx, 'llm')?.value).toBe(broken)

    const early = { options: { name: TIMELINE_PLUGIN_NAME, id: 'no-service' }, ctx: {} as { llm?: unknown } }
    const { ctx: ctx2 } = contextWith([early])
    expect(installTimelineReportShadow(ctx2, () => settings())).toBe(0)
    expect(Object.prototype.hasOwnProperty.call(early.ctx, 'llm')).toBe(false)
  })

  it('survives a loader that cannot enumerate entries', () => {
    const ctx = {
      get: () => { throw new Error('no loader') },
      on: () => undefined,
      effect: (body: () => () => void) => { body() },
    } as unknown as Context
    expect(installTimelineReportShadow(ctx, () => settings())).toBe(0)
  })
})
