import { describe, expect, it } from 'vitest'
import { effectiveContextForSession } from '../src/context-budget.js'
import type { ModelSwitchSettings } from '../src/host-settings.js'

const group = { groupId: 'free-01_1m', label: '', main: undefined, routes: { compactProvider: 'magpie', compactModel: 'group/free-1m' } }
const settings = {
  configGroups: [group],
  sessionGroupState: { s1: { groupId: 'free-01_1m' } },
  contextWindowSync: true,
  compactionHeadroomTokens: 32_768,
} as unknown as ModelSwitchSettings

function ctx() {
  return {
    get(name: string) {
      if (name === 'sessions') return { get: (id: string) => id === 's1' ? { requestHeader: () => ({ config: { provider: 'open-design', model: 'deepseek-v4.1-flash-1214' } }) } : undefined }
      if (name === 'llm') return { resolveModelInfo: async (provider: string) => provider === 'open-design'
        ? { context: { contextWindow: 1_048_000 }, defaultMaxTokens: 8_192 }
        : { context: { contextWindow: 960_000 }, defaultMaxTokens: 65_536 } }
      return undefined
    },
  }
}

describe('effectiveContextForSession', () => {
  it('narrows a routes-only group to the compaction model window and prices the manual headroom', async () => {
    const plan = await effectiveContextForSession(ctx() as never, settings, { sessionId: 's1' })
    expect(plan).toMatchObject({
      nativeWindowTokens: 1_048_000, effectiveWindowTokens: 960_000, narrowed: true,
      reservedCompletionTokens: 8_192, thresholdRatio: 0.8,
      headroomTokens: 32_768, headroomSource: 'manual', autoApplied: false,
      thresholdTokens: 768_000, thresholdPercent: 80,
    })
  })
  it('uses the automatic headroom when the live setting is on, without touching the summary budget input', async () => {
    const auto = await effectiveContextForSession(ctx() as never, { ...settings, compactionAutoHeadroom: true } as ModelSwitchSettings, { sessionId: 's1' })
    expect(auto).toMatchObject({ headroomTokens: 65_536, headroomSource: 'auto', autoApplied: true, thresholdTokens: 768_000 })
    const off = await effectiveContextForSession(ctx() as never, { ...settings, contextWindowSync: false } as ModelSwitchSettings, { sessionId: 's1' })
    expect(off).toMatchObject({ effectiveWindowTokens: 1_048_000, narrowed: false, thresholdTokens: 838_400 })
  })
  it('returns undefined rather than inventing a plan for a session without a routed header', async () => {
    await expect(effectiveContextForSession(ctx() as never, settings, { sessionId: 'missing' })).resolves.toBeUndefined()
  })
})

describe('effectiveContextForSession from a dormant projection', () => {
  it('prices from the request provider/model without any live session header', async () => {
    const dormant = { get(name: string) { return name === 'llm' ? { resolveModelInfo: async (provider: string) => provider === 'open-design'
      ? { context: { contextWindow: 1_048_000 }, defaultMaxTokens: 8_192 } : { context: { contextWindow: 960_000 }, defaultMaxTokens: 65_536 } } : undefined } }
    const plan = await effectiveContextForSession(dormant as never, { ...settings, compactionAutoHeadroom: true } as ModelSwitchSettings, { sessionId: 's1', provider: 'open-design', model: 'deepseek-v4.1-flash-1214' })
    expect(plan).toMatchObject({ nativeWindowTokens: 1_048_000, effectiveWindowTokens: 960_000, narrowed: true, headroomSource: 'auto', thresholdTokens: 768_000 })
  })
})
