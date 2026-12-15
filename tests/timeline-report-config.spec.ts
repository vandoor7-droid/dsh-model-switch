import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  REPORT_MAX_TOKENS_TARGET,
  REPORT_MAX_TOKENS_WRITE_CEILING,
  installTimelineReportConfig,
  isTimelineRow,
  planTimelineReportConfig,
  reportMaxTokensOf,
  timelineReportConfigStatus,
} from '../src/timeline-report-config.js'
import { TIMELINE_PLUGIN_NAME } from '../src/timeline-report-shadow.js'

describe('reportMaxTokensOf', () => {
  it('uses the plugin target when the deployment set nothing', () => {
    expect(reportMaxTokensOf(undefined)).toBe(REPORT_MAX_TOKENS_TARGET)
    expect(reportMaxTokensOf(0)).toBe(REPORT_MAX_TOKENS_TARGET)
    expect(reportMaxTokensOf(-8)).toBe(REPORT_MAX_TOKENS_TARGET)
    expect(reportMaxTokensOf('4096')).toBe(REPORT_MAX_TOKENS_TARGET)
  })

  it('honours an explicit value inside the official bounds', () => {
    expect(reportMaxTokensOf(4096)).toBe(4096)
    expect(reportMaxTokensOf(1)).toBe(1)
    expect(reportMaxTokensOf(12345.9)).toBe(12345)
  })

  it('never exceeds the write ceiling the byte cap allows', () => {
    expect(reportMaxTokensOf(32768)).toBe(REPORT_MAX_TOKENS_WRITE_CEILING)
    expect(reportMaxTokensOf(1_000_000)).toBe(REPORT_MAX_TOKENS_WRITE_CEILING)
  })
})

describe('isTimelineRow', () => {
  it('matches by package name first, then by row id', () => {
    expect(isTimelineRow({ options: { id: 'anything', name: TIMELINE_PLUGIN_NAME } })).toBe(true)
    expect(isTimelineRow({ options: { id: 'timeline-experimental' } })).toBe(true)
    expect(isTimelineRow({ id: 'timeline-experimental', options: {} })).toBe(true)
    expect(isTimelineRow({ id: 'other', options: { name: 'some-package' } })).toBe(false)
    expect(isTimelineRow(undefined)).toBe(false)
  })

  it('never throws on an entry that is still being constructed', () => {
    // The real Loader entry reads its `id` through the tree it is attached to, and
    // `loader/entry-init` fires from the constructor — before that tree exists. A
    // throwing predicate there aborts the row being built.
    const midConstruction = Object.defineProperty({ options: { name: 'some-other-package' } }, 'id', {
      get() { throw new TypeError("Cannot read properties of undefined (reading 'tree')") },
    })
    expect(() => isTimelineRow(midConstruction as never)).not.toThrow()
    expect(isTimelineRow(midConstruction as never)).toBe(false)
    // The name is still readable from `options`, so the real row is still matched.
    const timelineMid = Object.defineProperty({ options: { name: TIMELINE_PLUGIN_NAME } }, 'id', {
      get() { throw new TypeError('boom') },
    })
    expect(isTimelineRow(timelineMid as never)).toBe(true)
  })
})

describe('planTimelineReportConfig', () => {
  it('leaves a row that already carries the budget untouched', () => {
    const current = { intervalMs: 60000, reportMaxTokens: 8192 }
    const plan = planTimelineReportConfig(current, 8192)
    expect(plan.changed).toBe(false)
    expect(plan.config).toBe(current)
  })

  it('writes only reportMaxTokens and keeps every other key', () => {
    const current = { intervalMs: 60000, summaryPrompt: 'keep me', reportReasoningEffort: 'high', reportMaxTokens: 4096 }
    const plan = planTimelineReportConfig(current, 8192)
    expect(plan.changed).toBe(true)
    expect(plan.config).toEqual({
      intervalMs: 60000,
      summaryPrompt: 'keep me',
      reportReasoningEffort: 'high',
      reportMaxTokens: 8192,
    })
    // The user's own document is never mutated in place.
    expect(current.reportMaxTokens).toBe(4096)
  })

  it('creates the key on a row that has no config yet', () => {
    const plan = planTimelineReportConfig(undefined, 8192)
    expect(plan).toEqual({ changed: true, config: { reportMaxTokens: 8192 } })
  })
})

describe('installTimelineReportConfig', () => {
  afterEach(() => {
    timelineReportConfigStatus.installed = false
    timelineReportConfigStatus.replays = 0
    delete timelineReportConfigStatus.maxTokens
    delete timelineReportConfigStatus.wanted
    delete timelineReportConfigStatus.skipped
  })

  /** A host that exposes only the ConfigEditor seam and one Timeline row. */
  function host(config: { value: Record<string, unknown> }, options?: { failing?: boolean; ignoreEdits?: boolean }) {
    const edits: Array<Record<string, unknown>> = []
    const entry = { options: { id: 'timeline-experimental', name: TIMELINE_PLUGIN_NAME, config: config.value } }
    const editor = {
      receiver: 'configEditor',
      entries: () => [entry],
      edit: async function (this: { receiver: string }, _target: unknown, change: (current: Record<string, unknown>) => Record<string, unknown>) {
        if (this?.receiver !== 'configEditor') throw new Error('edit called without its ConfigEditor receiver')
        if (options?.failing === true) throw new Error('schema rejected')
        if (options?.ignoreEdits === true) return
        const next = change(structuredClone(config.value))
        edits.push(next)
        config.value = next
        ;(entry.options as { config: unknown }).config = next
      },
    }
    const ctx = {
      get: (name: string): unknown => (name === 'configEditor' ? editor : undefined),
      logger: { info: vi.fn(), warn: vi.fn() },
      on: (): (() => void) => () => {},
    }
    return { ctx, edits }
  }

  it('raises the shipped 4096 through the released seam and keeps other keys', async () => {
    const shared = host({ value: { intervalMs: 60000, reportMaxTokens: 4096 } })
    installTimelineReportConfig(shared.ctx as never, () => REPORT_MAX_TOKENS_TARGET)
    await vi.waitFor(() => expect(shared.edits).toHaveLength(1))
    expect(shared.edits[0]).toEqual({ intervalMs: 60000, reportMaxTokens: REPORT_MAX_TOKENS_TARGET })
    expect(timelineReportConfigStatus.installed).toBe(true)
    expect(timelineReportConfigStatus.maxTokens).toBe(REPORT_MAX_TOKENS_TARGET)
  })

  it('does not rewrite a row that already carries the budget', async () => {
    const shared = host({ value: { reportMaxTokens: REPORT_MAX_TOKENS_TARGET } })
    installTimelineReportConfig(shared.ctx as never, () => REPORT_MAX_TOKENS_TARGET)
    await new Promise(resolve => setTimeout(resolve, 60))
    expect(shared.edits).toHaveLength(0)
    expect(timelineReportConfigStatus.installed).toBe(true)
    expect(timelineReportConfigStatus.skipped).toBeUndefined()
  })

  it('replays after a settings change and writes the new budget once', async () => {
    const shared = host({ value: { reportMaxTokens: 4096 } })
    let budget = REPORT_MAX_TOKENS_TARGET
    const adapter = installTimelineReportConfig(shared.ctx as never, () => budget)
    await vi.waitFor(() => expect(shared.edits).toHaveLength(1))
    budget = 12288
    expect(adapter.replay()).toBe(true)
    await vi.waitFor(() => expect(shared.edits).toHaveLength(2))
    expect(shared.edits[1]).toEqual({ reportMaxTokens: 12288 })
    expect(timelineReportConfigStatus.replays).toBe(1)
  })

  it('reports no-row when the optional timeline bundle is absent', async () => {
    const ctx = {
      get: (name: string): unknown => (name === 'configEditor' ? { entries: () => [{ options: { id: 'web' } }], edit: vi.fn() } : undefined),
      logger: { info: vi.fn(), warn: vi.fn() },
      on: (): (() => void) => () => {},
    }
    const adapter = installTimelineReportConfig(ctx as never, () => REPORT_MAX_TOKENS_TARGET)
    await new Promise(resolve => setTimeout(resolve, 30))
    expect(timelineReportConfigStatus.skipped).toBe('no-row')
    expect(timelineReportConfigStatus.installed).toBe(false)
    // This row stays absent, so its bounded retry would otherwise keep reporting
    // into the module-global status while a later case is examining it.
    adapter.dispose()
  })

  it('reports no-seam without the configEditor service', async () => {
    const ctx = {
      get: (): undefined => undefined,
      logger: { info: vi.fn(), warn: vi.fn() },
      on: (): (() => void) => () => {},
    }
    installTimelineReportConfig(ctx as never, () => REPORT_MAX_TOKENS_TARGET)
    await new Promise(resolve => setTimeout(resolve, 30))
    expect(timelineReportConfigStatus.skipped).toBe('no-seam')
  })

  it('reports rejected and logs when the edit fails, without throwing', async () => {
    const shared = host({ value: { reportMaxTokens: 4096 } }, { failing: true })
    installTimelineReportConfig(shared.ctx as never, () => REPORT_MAX_TOKENS_TARGET)
    await vi.waitFor(() => expect(shared.ctx.logger.warn).toHaveBeenCalled())
    expect(timelineReportConfigStatus.skipped).toBe('rejected')
    expect(timelineReportConfigStatus.installed).toBe(false)
  })

  it('reports rejected when the row refuses to hold the value', async () => {
    const shared = host({ value: { reportMaxTokens: 4096 } }, { ignoreEdits: true })
    installTimelineReportConfig(shared.ctx as never, () => REPORT_MAX_TOKENS_TARGET)
    await new Promise(resolve => setTimeout(resolve, 60))
    expect(timelineReportConfigStatus.skipped).toBe('rejected')
  })
})
