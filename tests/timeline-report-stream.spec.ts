import { afterEach, describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import { timelineReportRouteOf, type RouteBearingSettings } from '../src/session-route.js'
import {
  createTimelineReportStreamHandler, installTimelineReportStreamRouting,
  resetTimelineReportRoutingStatus, TIMELINE_REPORT_ROUTING_HISTORY_LIMIT, timelineReportRoutingStatus,
} from '../src/timeline-report-stream.js'
import { TIMELINE_REPORT_PURPOSE, TIMELINE_REPORT_REDIRECT_MARKER } from '../src/timeline-report.js'

/** Live settings with every layer left empty unless a case fills it. */
function settings(extra: Partial<RouteBearingSettings> = {}): RouteBearingSettings { return { ...extra } }

const MAGPIE_DEFAULT: Partial<RouteBearingSettings> = {
  providerGroups: {
    magpie: { timelineReportProvider: 'magpie', timelineReportModel: 'group/free-1m' },
    'open-design': { timelineReportProvider: 'open-design', timelineReportModel: 'deepseek-v4.1-flash-eco' },
  },
}

/** The production shape that failed on rc.4: main pair plus a routes-only group. */
function realMachineShape(homeProvider = ''): RouteBearingSettings {
  return settings({
    ...MAGPIE_DEFAULT,
    configGroups: [{
      groupId: 'free-01_1m', label: 'Free', main: undefined,
      routes: { timelineReportProvider: 'ark', timelineReportModel: 'ark-code-latest' },
    }],
    sessionGroupState: { 'session-A': { groupId: 'free-01_1m', ...(homeProvider === '' ? {} : { home: { provider: homeProvider, model: 'old-main' } }) } },
  })
}

describe('timelineReportRouteOf', () => {
  it('follows the conversation route when no layer pins a report', () => {
    expect(timelineReportRouteOf(settings(), 'apigoto', 'session-1')).toBeUndefined()
    expect(timelineReportRouteOf(undefined, 'apigoto', 'session-1')).toBeUndefined()
  })

  it('prefers the global group the session runs, and answers only the pair', () => {
    const route = timelineReportRouteOf(settings({
      configGroups: [{ groupId: 'deep', label: 'Deep', main: { provider: 'apigoto', model: 'gpt-big' }, routes: { timelineReportProvider: 'cheap', timelineReportModel: 'tiny', timelineReportReasoningEffort: 'low' } }],
      providerGroups: { apigoto: { timelineReportProvider: 'other', timelineReportModel: 'other-model' } },
      timelineReportProvider: 'flat', timelineReportModel: 'flat-model',
    }), 'ms-deep', 'session-1')
    expect(route).toEqual({ provider: 'cheap', model: 'tiny' })
  })

  it('falls to the provider default group when the group pins no report model', () => {
    const route = timelineReportRouteOf(settings({
      configGroups: [{ groupId: 'deep', label: 'Deep', main: { provider: 'apigoto', model: 'gpt-big' }, routes: {} }],
      providerGroups: { apigoto: { timelineReportProvider: 'cheap', timelineReportModel: 'tiny' } },
      timelineReportProvider: 'flat', timelineReportModel: 'flat-model',
    }), 'ms-deep', 'session-1')
    expect(route).toEqual({ provider: 'cheap', model: 'tiny' })
  })

  it('reaches a provider default group from a session outside every group', () => {
    expect(timelineReportRouteOf(settings({ providerGroups: { deepseek: { timelineReportProvider: 'cheap', timelineReportModel: 'tiny', timelineReportReasoningEffort: 'medium' } } }), 'deepseek', 'session-1')).toEqual({ provider: 'cheap', model: 'tiny' })
  })

  it('folds a -vision twin onto its base provider group', () => {
    expect(timelineReportRouteOf(settings({ providerGroups: { deepseek: { timelineReportProvider: 'cheap', timelineReportModel: 'tiny' } } }), 'deepseek-vision', 'session-1')).toEqual({ provider: 'cheap', model: 'tiny' })
  })

  it('falls back to the deployment pair when neither group pins one', () => {
    expect(timelineReportRouteOf(settings({ providerGroups: { deepseek: {} }, timelineReportProvider: 'flat', timelineReportModel: 'flat-model', timelineReportReasoningEffort: 'high' }), 'deepseek', 'session-1')).toEqual({ provider: 'flat', model: 'flat-model' })
  })

  it('ignores a half-written layer instead of running a model with no provider', () => {
    expect(timelineReportRouteOf(settings({ providerGroups: { deepseek: { timelineReportProvider: 'cheap' } }, timelineReportProvider: 'flat', timelineReportModel: 'flat-model' }), 'deepseek', 'session-1')).toEqual({ provider: 'flat', model: 'flat-model' })
  })

  it('reads a stored routes-only group for its session and outranks the provider default', () => {
    expect(timelineReportRouteOf(realMachineShape(), 'magpie', 'session-A')).toEqual({ provider: 'ark', model: 'ark-code-latest' })
  })

  it('gives a plain session only its provider default, never another session group', () => {
    expect(timelineReportRouteOf(realMachineShape(), 'magpie', 'session-B')).toEqual({ provider: 'magpie', model: 'group/free-1m' })
  })

  it('does not authorize a routes-only group owned by another supplier', () => {
    const value = realMachineShape('open-design')
    expect(timelineReportRouteOf(value, 'magpie', 'session-A')).toEqual({ provider: 'magpie', model: 'group/free-1m' })
    // Same supplier and an unknown cold home both keep the selected group.
    expect(timelineReportRouteOf(value, 'open-design', 'session-A')).toEqual({ provider: 'ark', model: 'ark-code-latest' })
    expect(timelineReportRouteOf(realMachineShape(), 'magpie', 'session-A')).toEqual({ provider: 'ark', model: 'ark-code-latest' })
  })

  it('applies a manual group on its home supplier and ignores it on another supplier', () => {
    const value = settings({
      configGroups: [{ groupId: 'deep', label: 'Deep', main: { provider: 'apigoto', model: 'gpt-big' }, routes: { timelineReportProvider: 'cheap', timelineReportModel: 'tiny' } }],
      sessionGroupState: { 'session-1': { groupId: 'deep', home: { provider: 'apigoto', model: 'gpt-big' } } },
    })
    expect(timelineReportRouteOf(value, 'apigoto', 'session-1')).toEqual({ provider: 'cheap', model: 'tiny' })
    expect(timelineReportRouteOf(value, 'deepseek', 'session-1')).toBeUndefined()
  })
})

/** Drain one async iterable. */
async function drain(source: AsyncIterable<unknown>): Promise<unknown[]> { const seen: unknown[] = []; for await (const item of source) seen.push(item); return seen }

/**
 * A fake LLM runtime whose prepared handles re-enter the real Cordis waterfall.
 * This models the official public contract: prepareCall knows only the pair; the
 * dispatch options carry purpose/sessionId; controls are chosen through configure.
 */
function runtimeOn(ctx: Context) {
  const prepared: Array<Record<string, unknown>> = []
  const dispatched: Array<Record<string, unknown>> = []
  const runtime = {
    async prepareCall(config: Record<string, unknown>, _signal?: AbortSignal, configure?: (controls: object, model: object) => Record<string, unknown>) {
      if (config.provider === 'broken' || config.effortHostile === true) throw new Error('target cannot be prepared')
      const model = config.provider === 'broken' ? {} : { defaultMaxTokens: 16_384, reasoning: { efforts: [{ id: 'low' }, { id: 'max' }] } }
      const controls = configure?.({}, model) ?? {}
      const resolved = { ...config, ...controls }
      prepared.push(resolved)
      return {
        config: resolved,
        stream: (options: Record<string, unknown>) => (ctx as any).waterfall(runtime, 'llm/stream', options, () => (async function* () {
          dispatched.push(options)
          yield `from:${String(resolved.provider)}/${String(resolved.model)}`
        })()),
      }
    },
  }
  return { runtime, prepared, dispatched }
}

function report(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return { provider: 'magpie', model: 'group/deepseek-flash', purpose: TIMELINE_REPORT_PURPOSE, sessionId: 'session-A', maxTokens: 8192, reasoningEffort: 'max', messages: [], ...extra }
}

async function dispatch(ctx: Context, runtime: unknown, options: Record<string, unknown>) {
  const main: string[] = []
  const chunks = await drain((ctx as any).waterfall(runtime, 'llm/stream', options, () => (async function* () { main.push('main'); yield 'main' })()))
  return { chunks, main }
}

let dispose: (() => void) | undefined
afterEach(() => { dispose?.(); dispose = undefined; resetTimelineReportRoutingStatus() })

describe('timeline report llm/stream routing on real Cordis', () => {
  it('sends the selected routes-only session report to its group target, not the main model', async () => {
    resetTimelineReportRoutingStatus()
    const ctx = new Context()
    const { runtime, prepared, dispatched } = runtimeOn(ctx)
    dispose = installTimelineReportStreamRouting(ctx, () => realMachineShape())
    const result = await dispatch(ctx, runtime, report())
    expect(result).toEqual({ chunks: ['from:ark/ark-code-latest'], main: [] })
    expect(prepared).toEqual([{ provider: 'ark', model: 'ark-code-latest', maxTokens: 8192, reasoningEffort: 'max' }])
    expect(dispatched[0]).toMatchObject({ provider: 'ark', model: 'ark-code-latest', maxTokens: 8192, reasoningEffort: 'max', [TIMELINE_REPORT_REDIRECT_MARKER]: true })
    expect(timelineReportRoutingStatus).toMatchObject({ active: true, observedReports: 1, routed: 1, skipped: 0 })
    expect(timelineReportRoutingStatus.last[0]).toMatchObject({ outcome: 'routed', sessionId: 'session-A', from: { provider: 'magpie', model: 'group/deepseek-flash' }, to: { provider: 'ark', model: 'ark-code-latest' } })
  })

  it('routes a session outside every group to its provider default report model', async () => {
    resetTimelineReportRoutingStatus()
    const ctx = new Context()
    const { runtime, prepared, dispatched } = runtimeOn(ctx)
    dispose = installTimelineReportStreamRouting(ctx, () => realMachineShape())
    const result = await dispatch(ctx, runtime, report({ sessionId: 'session-B' }))
    expect(result).toEqual({ chunks: ['from:magpie/group/free-1m'], main: [] })
    expect(prepared).toEqual([{ provider: 'magpie', model: 'group/free-1m', maxTokens: 8192, reasoningEffort: 'max' }])
    expect(dispatched).toHaveLength(1)
    expect(timelineReportRoutingStatus.last[0]).toMatchObject({ outcome: 'routed', sessionId: 'session-B', to: { provider: 'magpie', model: 'group/free-1m' } })
  })

  it('leaves ordinary conversation traffic untouched before reading settings', async () => {
    resetTimelineReportRoutingStatus()
    const ctx = new Context()
    const { runtime, prepared, dispatched } = runtimeOn(ctx)
    let reads = 0
    dispose = installTimelineReportStreamRouting(ctx, () => { reads += 1; return realMachineShape() })
    const result = await dispatch(ctx, runtime, { provider: 'magpie', model: 'group/deepseek-flash', sessionId: 'session-A', messages: [] })
    expect(result).toEqual({ chunks: ['main'], main: ['main'] })
    expect(reads).toBe(0); expect(prepared).toEqual([]); expect(dispatched).toEqual([])
    expect(timelineReportRoutingStatus).toMatchObject({ observedReports: 0, routed: 0, skipped: 0 })
  })

  it('does not prepare or rewrite a report already redirected', async () => {
    resetTimelineReportRoutingStatus(); const ctx = new Context(); const { runtime, prepared } = runtimeOn(ctx)
    dispose = installTimelineReportStreamRouting(ctx, () => realMachineShape())
    const result = await dispatch(ctx, runtime, report({ [TIMELINE_REPORT_REDIRECT_MARKER]: true }))
    expect(result).toEqual({ chunks: ['main'], main: ['main'] }); expect(prepared).toEqual([]); expect(timelineReportRoutingStatus.observedReports).toBe(0)
  })

  it('does not invent controls when the report carried none', async () => {
    resetTimelineReportRoutingStatus(); const ctx = new Context(); const { runtime, prepared } = runtimeOn(ctx)
    dispose = installTimelineReportStreamRouting(ctx, () => realMachineShape())
    const options = report(); delete options.maxTokens; delete options.reasoningEffort
    await dispatch(ctx, runtime, options)
    expect(prepared).toEqual([{ provider: 'ark', model: 'ark-code-latest' }])
  })

  it('falls back to the original dispatch when target preparation fails', async () => {
    resetTimelineReportRoutingStatus(); const ctx = new Context(); const { runtime, prepared } = runtimeOn(ctx)
    const bad = realMachineShape(); bad.configGroups![0]!.routes = { timelineReportProvider: 'broken', timelineReportModel: 'nope' }
    dispose = installTimelineReportStreamRouting(ctx, () => bad)
    const result = await dispatch(ctx, runtime, report())
    expect(result).toEqual({ chunks: ['main'], main: ['main'] }); expect(prepared).toEqual([])
    expect(timelineReportRoutingStatus).toMatchObject({ observedReports: 1, routed: 0, skipped: 1 })
    expect(timelineReportRoutingStatus.last[0]).toMatchObject({ outcome: 'prepare-failed', from: { provider: 'magpie', model: 'group/deepseek-flash' }, to: { provider: 'broken', model: 'nope' }, detail: 'target cannot be prepared' })
  })

  it('records same-route, no-route, missing settings and unreadable settings without redirecting', async () => {
    resetTimelineReportRoutingStatus(); const ctx = new Context(); const { runtime, prepared } = runtimeOn(ctx)
    dispose = installTimelineReportStreamRouting(ctx, () => realMachineShape())
    await dispatch(ctx, runtime, report({ provider: 'ark', model: 'ark-code-latest' }))
    await dispatch(ctx, runtime, report({ provider: 'unknown', model: 'free', sessionId: 'session-B' }))
    expect(prepared).toEqual([])
    expect(timelineReportRoutingStatus.last.map(e => e.outcome)).toEqual(['same-route', 'no-route'])
    dispose(); const unreadable = new Context(); dispose = installTimelineReportStreamRouting(unreadable, () => { throw new Error('row disposed') })
    const second = runtimeOn(unreadable); const result = await dispatch(unreadable, second.runtime, report())
    expect(result.chunks).toEqual(['main']); expect(second.prepared).toEqual([])
    expect(timelineReportRoutingStatus.last.at(-1)?.outcome).toBe('settings-unavailable')
  })

  it('keeps diagnostics bounded and reports only route metadata', async () => {
    resetTimelineReportRoutingStatus(); const ctx = new Context(); const { runtime } = runtimeOn(ctx)
    dispose = installTimelineReportStreamRouting(ctx, () => realMachineShape())
    for (let i = 0; i < TIMELINE_REPORT_ROUTING_HISTORY_LIMIT + 5; i++) await dispatch(ctx, runtime, report({ messages: [{ role: 'user', content: 'PRIVATE-PROMPT' }] }))
    expect(timelineReportRoutingStatus.last).toHaveLength(TIMELINE_REPORT_ROUTING_HISTORY_LIMIT)
    expect(timelineReportRoutingStatus.observedReports).toBe(21); expect(timelineReportRoutingStatus.routed).toBe(21)
    expect(JSON.stringify(timelineReportRoutingStatus)).not.toContain('PRIVATE-PROMPT')
    dispose(); dispose = undefined; expect(timelineReportRoutingStatus.active).toBe(false)
  })
})

describe('createTimelineReportStreamHandler structural boundary', () => {
  it('is a pass-through when next reroutes an ordinary request inside another hook', async () => {
    resetTimelineReportRoutingStatus()
    const handler = createTimelineReportStreamHandler(() => { throw new Error('must not read') })
    const runtime = { prepareCall: async () => { throw new Error('must not prepare') } }
    const seen = await drain(handler.call(runtime as never, { purpose: 'title' }, () => (async function* () { yield 'untouched' })()))
    expect(seen).toEqual(['untouched']); expect(timelineReportRoutingStatus.observedReports).toBe(0)
  })
})
