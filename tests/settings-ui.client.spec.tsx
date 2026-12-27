// @vitest-environment happy-dom

import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ModelSwitchSettings } from '../src/client/ModelSwitchSettings.js'
import { ModelSwitchPanel } from '../src/client/ModelSwitchPanel.tsx'
import { en, zh } from '../src/client/locales.js'
import { entryOf, type ProviderGroupConfig, type ProviderGroupsStorage } from '../src/provider-group.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

/**
 * The catalog state the settings page reads. A test that simulates the real
 * load race flips `emptyCatalog` on: the settings snapshot arrives before the
 * async model catalog, so catalog-seeded controls must stay disabled instead of
 * silently dropping the click. `failures` carries the host-reported providers
 * whose catalog lookup failed; the merged list must keep them selectable.
 */
const catalogState = {
  emptyCatalog: false,
  groups: [{ id: 'codex', name: 'Codex', models: [{ id: 'gpt-subagent', name: 'GPT Subagent' }] }],
  failures: [] as { id: string; name: string; message: string }[],
  status: undefined as 'loading' | 'ready' | 'failed' | undefined,
  catalogError: undefined as string | undefined,
}
const catalogReload = vi.fn()

vi.mock('../src/client/main-row-controller.js', () => ({
  // Two models so a row's model select offers a real second choice to edit to.
  deriveRouteChoices: () => ({ providers: [{ id: 'codex', name: 'Codex' }], models: [{ id: 'gpt-subagent', name: 'GPT Subagent' }, { id: 'gpt-main', name: 'GPT Main' }] }),
  groupProviderChoices: (groups: readonly { id: string; name: string }[], configured: readonly string[], current: string | undefined) => {
    const choices: { id: string; name: string; unavailable?: true }[] = groups.map(group => ({ id: group.id, name: group.name }))
    const seen = new Set(choices.map(choice => choice.id))
    for (const provider of [...(current === undefined || current === '' ? [] : [current]), ...configured]) {
      if (provider.trim() === '' || seen.has(provider)) continue
      seen.add(provider)
      choices.push({ id: provider, name: provider, unavailable: true })
    }
    return choices
  },
  selectRouteModel: () => ({ provider: 'codex', model: 'gpt-subagent' }),
  useSettingsCatalog: () => ({
    status: catalogState.status ?? (catalogState.emptyCatalog ? 'loading' : 'ready'),
    // The real hook merges host failures in as model-less groups; mirror that.
    groups: [
      ...(catalogState.emptyCatalog ? [] : catalogState.groups),
      ...catalogState.failures.map(failure => ({ id: failure.id, name: failure.name, models: [] as never[] })),
    ],
    failures: catalogState.failures,
    error: catalogState.catalogError,
    reload: catalogReload,
  }),
}))

function snapshot<T>(value: T) {
  return { status: 'ready' as const, value, base: {}, user: {}, revision: 1, writable: true, mode: 'host' as const }
}

function face(options?: {
  subagent?: { mode: 'follow-main' | 'fixed'; provider?: string; model?: string; reasoningEffort?: string }
  memoryOnly?: true
  autoReview?: { provider?: string; model?: string }
  compaction?: { provider?: string; model?: string }
  title?: { provider?: string; model?: string }
  memory?: { provider?: string; model?: string; reasoningEffort?: string }
  vision?: { provider?: string; model?: string }
  timelineReport?: { provider?: string; model?: string; reasoningEffort?: string; maxTokens?: number }
  compactionThreshold?: { headroomTokens?: number; maxTokens?: number }
  /** Declare the official auxiliary-model plane, as a Host that ships it does. */
  auxiliaryOfficial?: true
  compactionWholeWindow?: true
  readAuxiliaryDelegation?: () => Promise<{ compactionWholeWindow: boolean }>
  saveSubagent?: ReturnType<typeof vi.fn>
  saveCapability?: ReturnType<typeof vi.fn>
  saveProviderGroup?: ReturnType<typeof vi.fn>
  providerGroups?: ProviderGroupsStorage
  scanTools?: () => Promise<{ rows: readonly { name: string; description: string; sourceLabel: string; recommended: boolean }[]; status?: Record<string, unknown> }>
}) {
  const subagent = options?.subagent ?? { mode: 'fixed', provider: 'codex', model: 'gpt-subagent' }
  // Render-stable hook snapshot: a fresh object per render would reset drafts forever.
  const subagentSnapshot = snapshot(subagent)
  const switchSettings = options?.memoryOnly
    ? { status: 'unavailable' as const, value: undefined, base: undefined, user: {}, revision: undefined, writable: false, mode: 'memory' as const }
    : snapshot({
        ...(options?.providerGroups === undefined ? {} : { providerGroups: options.providerGroups }),
      })
  // Unset reviewer fields = the shipped default: reviews follow the session model.
  const autoReviewSettings = snapshot(options?.autoReview ?? {})
  // Unset compaction fields = the official default: compaction follows the conversation target.
  const compactionSettings = snapshot(options?.compaction ?? {})
  // Unset naming fields = the official default: naming follows the session model.
  const titleSettings = snapshot(options?.title ?? {})
  // The memory and vision rows have their own settings; unset = follow that plugin.
  const memorySettings = snapshot(options?.memory ?? {})
  const visionSettings = snapshot(options?.vision ?? {})
  // The Timeline report row: unset = the report follows the conversation model.
  const timelineReportSettings = snapshot(options?.timelineReport ?? {})
  // The compaction threshold row: unset = the official 65,536 headroom stays in charge.
  const compactionThresholdSettings = snapshot(options?.compactionThreshold ?? {})
  return {
    t: (key: string) => key,
    capabilities: {
      centralSubagentRouting: { available: true },
      ...(options?.compactionWholeWindow === true ? { compactionWholeWindow: true } : {}),
      ...(options?.auxiliaryOfficial === true
        ? { auxiliaryDelegation: { state: 'official' as const, tasks: ['session-title' as const] } }
        : {}),
    },
    ...(options?.readAuxiliaryDelegation === undefined ? {} : { readAuxiliaryDelegation: options.readAuxiliaryDelegation }),
    useAutoReviewSettings: () => autoReviewSettings,
    useCompactionSettings: () => compactionSettings,
    useTitleSettings: () => titleSettings,
    useMemorySettings: () => memorySettings,
    useVisionSettings: () => visionSettings,
    useTimelineReportSettings: () => timelineReportSettings,
    useCompactionThresholdSettings: () => compactionThresholdSettings,
    useSwitchSettings: () => switchSettings,
    useSubagentSettings: () => subagentSnapshot,
    saveSubagent: options?.saveSubagent ?? vi.fn(async () => undefined),
    saveCapability: options?.saveCapability ?? vi.fn(),
    saveMemory: vi.fn(async () => undefined),
    saveTimelineReport: vi.fn(async () => undefined),
    saveCompactionThreshold: vi.fn(async () => undefined),
    saveProviderGroup: options?.saveProviderGroup ?? vi.fn(async () => undefined),
    ...(options?.scanTools === undefined ? {} : { scanTools: options.scanTools }),
  } as never
}

function renderSettings(options?: Parameters<typeof face>[0]) {
  return renderToStaticMarkup(<ModelSwitchSettings {...face(options)} />)
}

const mounted: Array<{ container: HTMLDivElement, root: Root }> = []

afterEach(async () => {
  for (const entry of mounted.splice(0)) {
    await act(async () => { entry.root.unmount() })
    entry.container.remove()
  }
  document.body.replaceChildren()
})

function buttonsOf(container: HTMLElement): HTMLButtonElement[] {
  return [...container.querySelectorAll<HTMLButtonElement>('button')]
}
function spansOf(container: HTMLElement): HTMLSpanElement[] {
  return [...container.querySelectorAll<HTMLSpanElement>('span')]
}
function selectsOf(container: HTMLElement): HTMLSelectElement[] {
  return [...container.querySelectorAll<HTMLSelectElement>('select')]
}
function paragraphsOf(container: HTMLElement): HTMLParagraphElement[] {
  return [...container.querySelectorAll<HTMLParagraphElement>('p')]
}
/** The card switch with this aria-label (role=switch is rendered as a button). */
function switchByLabel(container: HTMLElement, label: string): HTMLButtonElement | undefined {
  return container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`) ?? undefined
}
/** The collapsible card header whose summary text names `label`. */
function headerOf(container: HTMLElement, label: string): HTMLButtonElement | undefined {
  return buttonsOf(container).find(button => button.getAttribute('aria-expanded') === 'false' && (button.textContent ?? '').includes(label))
}
function buttonByText(container: HTMLElement, label: string): HTMLButtonElement | undefined {
  return buttonsOf(container).find(button => button.textContent === label)
}
/** Drive a controlled input the way a user does: native setter, then the input event React listens to. */
function typeInto(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}
/** Drive a controlled select the way a user does. */
function pickOption(select: HTMLSelectElement, value: string): void {
  select.value = value
  select.dispatchEvent(new Event('change', { bubbles: true }))
}

interface Bench {
  container: HTMLDivElement
  rerender: (next?: Parameters<typeof face>[0]) => Promise<void>
  saveSubagent: ReturnType<typeof vi.fn>
  saveCapability: ReturnType<typeof vi.fn>
  saveProviderGroup: ReturnType<typeof vi.fn>
}

async function mountSettings(options?: Parameters<typeof face>[0]): Promise<Bench> {
  const saveSubagent = options?.saveSubagent ?? vi.fn(async () => undefined)
  const saveCapability = options?.saveCapability ?? vi.fn()
  const saveProviderGroup = options?.saveProviderGroup ?? vi.fn(async () => undefined)
  const props = face({ ...options, saveSubagent, saveCapability, saveProviderGroup })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  mounted.push({ container, root })
  await act(async () => { root.render(<ModelSwitchSettings {...props} />) })
  /**
   * Render again with a fresh face, the way an accepted snapshot from the Host
   * (or another tab) reaches the mounted component.
   */
  const rerender = async (next: Parameters<typeof face>[0] = {}): Promise<void> => {
    const nextProps = face({ ...options, saveSubagent, saveCapability, saveProviderGroup, ...next })
    await act(async () => { root.render(<ModelSwitchSettings {...nextProps} />) })
  }
  return { container, rerender, saveSubagent, saveCapability, saveProviderGroup }
}

/**
 * The op list of the last Subagent row save, which keeps it in argument 0.
 *
 * One row save is one atomic write, so the op list IS the whole change: a test
 * can assert that both halves of a pinned pair travel together, which is what
 * stops a refused write from leaving a half-written route behind.
 */
function subagentOps(mock: ReturnType<typeof vi.fn>): readonly { field: string; value?: unknown }[] {
  return (mock.mock.calls.at(-1)?.[0] ?? []) as readonly { field: string; value?: unknown }[]
}

/** The op list of the last capability save, which keeps it in argument 1 after the row id. */
function capabilityOps(mock: ReturnType<typeof vi.fn>): readonly { field: string; value?: unknown }[] {
  return (mock.mock.calls.at(-1)?.[1] ?? []) as readonly { field: string; value?: unknown }[]
}
describe('official auxiliary plane', () => {
  it('hides the three delegated capability cards and says why', () => {
    const markup = renderSettings({ auxiliaryOfficial: true })
    expect(markup).toContain('auxiliaryDelegatedNote')
    // Each card renders its title as a plain text node; a route nothing reads must
    // not be offered at all.
    for (const label of ['autoReview', 'sessionTitle', 'timelineReport']) {
      expect(markup).not.toMatch(new RegExp('<span[^>]*>' + label + '</span>'))
    }
  })

  it('uses the RC1 pressure help and default headroom in the settings UI', async () => {
    const { container } = await mountSettings({ compactionWholeWindow: true })
    expect(container.innerHTML).toContain('compactionThresholdHelpRC1')
    await act(async () => { headerOf(container, 'compactionThreshold')?.click() })
    expect([...container.querySelectorAll('select')].some(select => select.value === '32768')).toBe(true)
    expect(zh.compactionThresholdHelpRC1).toContain('90%')
    expect(en.compactionThresholdHelpRC1).toContain('32768')
  })
  it('uses the authenticated host pressure RPC even if static capabilities are legacy', async () => {
    const read = vi.fn(async () => ({ compactionWholeWindow: true }))
    const { container } = await mountSettings({ readAuxiliaryDelegation: read })
    await act(async () => { await Promise.resolve() })
    expect(read).toHaveBeenCalledOnce()
    expect(container.innerHTML).toContain('compactionThresholdHelpRC1')
  })
  it('also hides delegated controls in the expanded provider group editor', async () => {
    const { container } = await mountSettings({
      auxiliaryOfficial: true,
      providerGroups: [entryOf('codex', {
        autoReviewProvider: 'codex', autoReviewModel: 'gpt-review',
        titleProvider: 'codex', titleModel: 'gpt-title',
        timelineReportProvider: 'codex', timelineReportModel: 'gpt-main',
        compactProvider: 'codex', compactModel: 'gpt-compact',
      })],
    })
    await act(async () => { headerOf(container, 'providerGroupsCard')?.click() })
    expect(container.innerHTML).toContain('providerGroupsBodyHelp')
    for (const label of ['autoReview', 'sessionTitle', 'timelineReport']) {
      expect(switchByLabel(container, label)).toBeUndefined()
    }
    expect(buttonsOf(container).filter(button => button.getAttribute('aria-label') === 'compaction')).toHaveLength(2)
    expect(buttonsOf(container).filter(button => button.getAttribute('aria-label') === 'subagent')).toHaveLength(2)
  })

  it('keeps them when this plugin still owns the plane', () => {
    const markup = renderSettings()
    expect(markup).not.toContain('auxiliaryDelegatedNote')
    expect(markup).toMatch(/<span[^>]*>autoReview</)
  })
})

describe('Model Switch settings menu', () => {
  it('no longer renders the removed Web search and image generation cards', () => {
    const markup = renderSettings({ providerGroups: [entryOf('codex', {})] })
    expect(markup).not.toContain('>search<')
    expect(markup).not.toContain('>image<')
    expect(markup).not.toContain('searchHelp')
    expect(markup).not.toContain('imageHelp')
  })

  // Structural assertion: the rows only render once a provider is picked, which an
  // SSR snapshot cannot do, so the order is pinned on the component source instead.
  it('orders provider-group rows like the capability cards, both three-column rows last', async () => {
    // happy-dom serves modules under its own origin, so `import.meta.url` is not a file:// URL here.
    const source = await readFile(resolve(process.cwd(), 'src/client/ModelSwitchSettings.tsx'), 'utf8')
    const start = source.indexOf("props.t('providerGroupsCard')")
    expect(start).toBeGreaterThanOrEqual(0)
    const section = source.slice(start)
    const order = ['autoReview', 'compaction', 'sessionTitle', 'vision', 'memory', 'subagent']
      .map(key => ({ key, at: section.indexOf("<span className={css.rowTitle}>{props.t('" + key + "')}") }))
    for (const item of order) expect(item.at, item.key).toBeGreaterThanOrEqual(0)
    for (let i = 1; i < order.length; i++) expect(order[i].at, order[i].key).toBeGreaterThan(order[i - 1].at)
  })


  it('shows Subagent and Capability RouteCards without Send protection or a follow-main select', () => {
    const markup = renderSettings()

    expect(markup).not.toContain('>main<')
    expect(markup).toContain('>subagent<')
    expect(markup).toContain('>vision<')
    expect(markup).not.toContain('sendProtection')
    expect(markup).not.toContain('compactOnSwitch')
    expect(markup).toContain('role="switch"')
    expect(markup).toContain('aria-label="subagent"')
    expect(markup).not.toContain('type="checkbox"')
    expect(markup).not.toContain('>save<')
    expect(markup).not.toContain('aria-expanded="true"')
    expect(markup).not.toContain('subagentMode')
    expect(markup).not.toContain('follow-main')
    expect(markup).not.toContain('subagentFollowMain')
  })
  it('shows a final unavailable state instead of controls or endless loading under the official remote memory policy', () => {
    const markup = renderSettings({ memoryOnly: true })
    expect(markup).toContain('role="status"')
    expect(markup).toContain('>remoteSettingsUnavailable<')
    expect(markup).not.toContain('>loading<')
    expect(markup).not.toContain('settingsSynced')
    expect(markup).not.toContain('role="switch"')
    expect(markup).not.toContain('<select')
    expect(zh.remoteSettingsUnavailable).toContain('非本机')
    expect(en.remoteSettingsUnavailable).toContain('non-loopback')
  })

  it('shows the vision card following the Vision Router default when unset', () => {
    const markup = renderSettings()
    expect(markup).toContain('>vision<')
    expect(markup).toContain('>visionFollow<')
    expect(markup).toContain('>visionHelp<')
    expect(zh.visionHelp).toContain('dsh-vision-router')
    expect(en.visionHelp).toContain('dsh-vision-router')
  })

  it('shows the Timeline report card following the conversation model when unset', () => {
    const markup = renderSettings()
    expect(markup).toContain('>timelineReport<')
    // The summary names the follow state AND the output budget, so the budget is
    // readable while the card stays collapsed (the shipped 4096 is the failure).
    expect(markup).toContain('timelineReportFollow')
    expect(markup).toContain('timelineReportBudgetSummary')
    expect(markup).toContain('>timelineReportHelp<')
    expect(zh.timelineReportFollow).toContain('跟随会话当前模型')
    expect(en.timelineReportFollow).toContain('conversation model')
    expect(zh.timelineReportBudgetSummary).toContain('{tokens}')
    // The card says the report is a separate background call that still costs quota.
    expect(zh.timelineReportHelp).toContain('额度')
    expect(en.timelineReportHelp).toContain('quota')
  })

  it('shows the Timeline report card expanded with the pinned route', async () => {
    const { container } = await mountSettings({ timelineReport: { provider: 'codex', model: 'gpt-report' } })
    // The card is identified by its own title; the summary names the pinned route.
    const header = headerOf(container, 'timelineReport')
    await act(async () => { header?.click() })
    expect(container.innerHTML).toContain('timelineReportRouteHelp')
    // The output budget is a card field: the shipped 4096 is the failure this
    // release fixes, so the control and its explanation are always offered.
    expect(container.innerHTML).toContain('timelineReportBudget')
    expect(container.innerHTML).toContain('timelineReportBudgetHelp')
    expect(zh.timelineReportBudgetHelp).toContain('4096')
  })

it('shows the plugin target, not a literal 0, when the stored budget is 0', () => {
    // 0 means "use the target" on the host side (reportMaxTokensOf), so the card must
    // not render it as a budget of zero -- the lab acceptance caught exactly that.
    // The rendered copy comes from the zh dictionary here, so the substitution is visible.
    const props = { ...face({ timelineReport: { maxTokens: 0 } }), t: (key: string) => (zh as Record<string, string>)[key] ?? key }
    const markup = renderToStaticMarkup(<ModelSwitchSettings {...props} />)
    expect(markup).toContain('报告上限 8192 tokens')
    expect(markup).not.toContain('报告上限 0 tokens')
  })
  it('names the budget the official Timeline row currently carries', async () => {
    const { container } = await mountSettings({
      timelineReport: { provider: 'codex', model: 'gpt-report' },
      scanTools: async () => ({ rows: [], status: { held: false, allowedCalls: 0, skippedReadOnly: 0, timelineReport: { installed: true, maxTokens: 8192 } } }),
    })
    const allowlistHeader = headerOf(container, 'reviewAllowlist')
    await act(async () => { allowlistHeader?.click() })
    const scan = buttonByText(container, 'reviewAllowlistScan')
    await act(async () => {
      scan?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    const header = headerOf(container, 'timelineReport')
    await act(async () => { header?.click() })
    expect(container.innerHTML).toContain('timelineReportBudgetArmed')
    expect(container.innerHTML).toContain('8192')
  })

  it('shows the memory adapter status line after a tool scan', async () => {
    const { container } = await mountSettings({ scanTools: async () => ({ rows: [], status: { held: false, allowedCalls: 0, skippedReadOnly: 0, primeMemory: { installed: false, routeSkipped: 'live-unavailable' } } }) })
    const allowlistHeader = headerOf(container, 'reviewAllowlist')
    await act(async () => { allowlistHeader?.click() })
    const scan = buttonByText(container, 'reviewAllowlistScan')
    await act(async () => {
      scan?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    // The scan result survives the card switch; the memory card names the state.
    const memoryHeader = headerOf(container, 'memoryFollow')
    await act(async () => { memoryHeader?.click() })
    expect(container.innerHTML).toContain('memoryLinkedUnavailable')
  })

  it('offers a reasoning-effort field on the memory card', async () => {
    const { container } = await mountSettings({})
    const header = headerOf(container, 'memoryFollow')
    await act(async () => { header?.click() })
    expect(container.innerHTML).toContain('memoryEffort')
    expect(container.innerHTML).toContain('effortAuto')
  })

  it('lists the vision row in the provider-group editor', async () => {
    const { container } = await mountSettings({ providerGroups: [entryOf('codex', {})] })
    const header = headerOf(container, 'providerGroupsCard')
    await act(async () => { header?.click() })
    expect(container.innerHTML).toContain('visionFollow')
    expect(container.innerHTML).toContain('subagentOff')
  })


  it('keeps the Subagent card collapsed, labelled Official inherit, and shows the Allowlist hint when the default is off', () => {
    const markup = renderSettings({ subagent: { mode: 'follow-main', provider: 'codex', model: 'gpt-subagent' } })
    expect(markup).toContain('>subagentOff<')
    expect(markup).toContain('>subagentHelp<')
    expect(markup).not.toContain('aria-expanded="true"')
    expect(markup).not.toContain('>provider<')
    expect(markup).toContain('role="switch"')
  })

  it('keeps zh/en copy for the Subagent Allowlist hint and omits removed Send protection keys', () => {
    expect(zh).not.toHaveProperty('sendProtection')
    expect(en).not.toHaveProperty('sendProtection')
    expect(zh).not.toHaveProperty('compactOnSwitch')
    expect(en).not.toHaveProperty('compactOnSwitch')
    expect(zh.subagentHelp).toContain('白名单')
    expect(en.subagentHelp).toContain('Allowlist')
    expect(zh.subagentHelp).not.toMatch(/href=|settings\./)
    expect(en.subagentHelp).not.toMatch(/href=|settings\./)
    expect(zh).not.toHaveProperty('subagentFollowMain')
    expect(en).not.toHaveProperty('subagentFollowMain')
  })

  it('writes follow-main on Subagent off without clearing the stored route', async () => {
    const { container, saveSubagent } = await mountSettings({ subagent: { mode: 'fixed', provider: 'codex', model: 'gpt-subagent' } })
    const toggle = switchByLabel(container, 'subagent')
    expect(toggle?.getAttribute('aria-checked')).toBe('true')
    await act(async () => {
      toggle?.click()
    })
    // Turning the capability off writes the mode alone: the stored pair stays
    // as the row left it, ready for the next switch-on.
    expect(subagentOps(saveSubagent)).toEqual([{ field: 'mode', value: 'follow-main' }])
  })

  it('writes fixed on Subagent on and keeps last provider/model', async () => {
    const { container, saveSubagent } = await mountSettings({ subagent: { mode: 'follow-main', provider: 'codex', model: 'gpt-subagent' } })
    const toggle = switchByLabel(container, 'subagent')
    expect(toggle?.getAttribute('aria-checked')).toBe('false')
    await act(async () => {
      toggle?.click()
    })
    expect(subagentOps(saveSubagent)).toEqual([{ field: 'mode', value: 'fixed' }])
  })

  it('expands provider, model, and effort when the Default Subagent route is on', async () => {
    const { container } = await mountSettings({ subagent: { mode: 'fixed', provider: 'codex', model: 'gpt-subagent' } })
    const header = headerOf(container, 'subagent')
    await act(async () => {
      header?.click()
    })
    const labels = spansOf(container).map(node => node.textContent)
    expect(labels).toContain('provider')
    expect(labels).toContain('model')
    expect(labels).toContain('effort')
    expect(selectsOf(container).length).toBeGreaterThanOrEqual(3)
    expect(container.innerHTML).not.toContain('follow-main')
  })

  it('shows the Auto review card collapsed and following the session model by default', () => {
    const markup = renderSettings()
    expect(markup).toContain('>autoReview<')
    expect(markup).toContain('>autoReviewFollow<')
    expect(markup).toContain('>autoReviewHelp<')
    const toggle = markup.match(/<button[^>]*aria-label="autoReview"[^>]*>/)?.[0]
    expect(toggle).toContain('aria-checked="false"')
    // No route fields while following the session model.
    expect(markup).not.toContain('aria-expanded="true"')
  })

  it('expands the pinned reviewer route when the Auto review route is set', async () => {
    const { container } = await mountSettings({ autoReview: { provider: 'codex', model: 'gpt-main' } })
    const toggle = switchByLabel(container, 'autoReview')
    expect(toggle?.getAttribute('aria-checked')).toBe('true')
    const header = headerOf(container, 'autoReview')
    await act(async () => {
      header?.click()
    })
    const labels = spansOf(container).map(node => node.textContent)
    expect(labels).toContain('provider')
    expect(labels).toContain('model')
    // The expanded body carries the takeover note (official component replaced
    // and re-disabled when toggled).
    expect(container.innerHTML).toContain('autoReviewTakeoverNote')
    const selects = selectsOf(container)
    expect(selects.some(select => select.value === 'codex')).toBe(true)
  })

  it('unsets both reviewer fields on Auto review off', async () => {
    const { container, saveCapability } = await mountSettings({ autoReview: { provider: 'codex', model: 'gpt-main' } })
    const toggle = switchByLabel(container, 'autoReview')
    await act(async () => {
      toggle?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    expect(saveCapability.mock.calls.at(-1)?.[0]).toBe('autoReview')
    expect(capabilityOps(saveCapability)).toEqual([{ field: 'provider', value: undefined }, { field: 'model', value: undefined }])
  })

  it('seeds the reviewer route to the catalog head when Auto review is switched on', async () => {
    const { container, saveCapability } = await mountSettings()
    const toggle = switchByLabel(container, 'autoReview')
    expect(toggle?.getAttribute('aria-checked')).toBe('false')
    await act(async () => {
      toggle?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    expect(saveCapability.mock.calls.at(-1)?.[0]).toBe('autoReview')
    expect(capabilityOps(saveCapability)).toEqual([{ field: 'provider', value: 'codex' }, { field: 'model', value: 'gpt-subagent' }])
    // Both fields are pinned as one decision; partial writes never ship.
    expect(saveCapability).toHaveBeenCalledTimes(1)
  })

  it('keeps zh/en copy for the Auto review card', () => {
    expect(zh.autoReview).toBe('自动审查模型')
    expect(en.autoReview).toBe('Auto review model')
    expect(zh.autoReviewFollow).toContain('跟随会话模型')
    expect(en.autoReviewFollow).toContain('session model')
    expect(zh.autoReviewHelp).toContain('auto-review')
    expect(en.autoReviewHelp).toContain('Auto permission preset')
    // The card says the official component is taken over, both in the always
    // visible hint and in the expanded body note about the re-disable.
    expect(zh.autoReviewHelp).toContain('接管')
    expect(en.autoReviewHelp).toContain('taken over')
    expect(zh.autoReviewTakeoverNote).toContain('插件管理')
    expect(en.autoReviewTakeoverNote).toContain('plugin manager')
  })
  it('shows the Compaction card collapsed and following the conversation model by default', () => {
    const markup = renderSettings()
    expect(markup).toContain('>compaction<')
    expect(markup).toContain('>compactionFollow<')
    expect(markup).toContain('>compactionHelp<')
    const toggle = markup.match(/<button[^>]*aria-label="compaction"[^>]*>/)?.[0]
    expect(toggle).toContain('aria-checked="false"')
    // No route fields while compaction follows the conversation target.
    expect(markup).not.toContain('aria-expanded="true"')
  })

  it('expands the pinned compaction route when the Compaction route is set', async () => {
    const { container } = await mountSettings({ compaction: { provider: 'codex', model: 'gpt-main' } })
    const toggle = switchByLabel(container, 'compaction')
    expect(toggle?.getAttribute('aria-checked')).toBe('true')
    const header = headerOf(container, 'compaction')
    await act(async () => {
      header?.click()
    })
    const labels = spansOf(container).map(node => node.textContent)
    expect(labels).toContain('provider')
    expect(labels).toContain('model')
    const selects = selectsOf(container)
    expect(selects.some(select => select.value === 'codex')).toBe(true)
  })

  it('unsets both compaction fields on Compaction off', async () => {
    const { container, saveCapability } = await mountSettings({ compaction: { provider: 'codex', model: 'gpt-main' } })
    const toggle = switchByLabel(container, 'compaction')
    await act(async () => {
      toggle?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    expect(saveCapability.mock.calls.at(-1)?.[0]).toBe('compaction')
    expect(capabilityOps(saveCapability)).toEqual([{ field: 'provider', value: undefined }, { field: 'model', value: undefined }])
  })

  it('seeds the compaction route to the catalog head when Compaction is switched on', async () => {
    const { container, saveCapability } = await mountSettings()
    const toggle = switchByLabel(container, 'compaction')
    expect(toggle?.getAttribute('aria-checked')).toBe('false')
    await act(async () => {
      toggle?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    expect(saveCapability.mock.calls.at(-1)?.[0]).toBe('compaction')
    expect(capabilityOps(saveCapability)).toEqual([{ field: 'provider', value: 'codex' }, { field: 'model', value: 'gpt-subagent' }])
    // Both fields are pinned as one decision; partial writes never ship.
    expect(saveCapability).toHaveBeenCalledTimes(1)
  })

  it('gates Compaction save on a complete route', async () => {
    const { container } = await mountSettings({ compaction: { provider: 'codex', model: 'gpt-main' } })
    const header = headerOf(container, 'compaction')
    await act(async () => {
      header?.click()
    })
    const save = () => buttonByText(container, 'save')
    expect(save()?.disabled).toBe(false)
    const providerSelect = selectsOf(container)[0]
    if (providerSelect === undefined) throw new Error('provider select is not rendered')
    await act(async () => {
      pickOption(providerSelect, '')
    })
    // An incomplete pair cannot save; the pin stays as stored until a full route exists.
    expect(save()?.disabled).toBe(true)
  })

  it('keeps zh/en copy for the Compaction card', () => {
    expect(zh.compaction).toBe('压缩模型')
    expect(en.compaction).toBe('Compaction model')
    expect(zh.compactionFollow).toContain('跟随会话模型')
    expect(en.compactionFollow).toContain('conversation model')
    expect(zh.compactionHelp).toContain('/compact')
    expect(en.compactionHelp).toContain('/compact')
    expect(zh.compactionRouteHelp).toContain('Provider')
  })

  it('offers the compaction threshold row with the official headroom as its default', async () => {
    const { container } = await mountSettings({ compactionThreshold: { headroomTokens: 8192, maxTokens: 16384 } })
    const header = headerOf(container, 'compactionThreshold')
    expect(header).toBeDefined()
    await act(async () => { header?.click() })
    expect(container.innerHTML).toContain('compactionThresholdHeadroom')
    expect(container.innerHTML).toContain('compactionThresholdBudget')
    expect(container.innerHTML).toContain('compactionThresholdEffective')
    expect(zh.compactionThresholdSummary).toContain('{headroom}')
    expect(en.compactionThresholdSummary).toContain('{budget}')
  })

  it('renders the same page in the sidebar panel', () => {
    // One implementation, two projections: the panel adds only a scrolling wrapper,
    // so no control can exist in one entry point and not the other.
    const props = face()
    const page = renderToStaticMarkup(<ModelSwitchSettings {...props} />)
    const panel = renderToStaticMarkup(<ModelSwitchPanel {...props} />)
    expect(panel).toContain(page)
    expect(panel).toContain('_panel_')
  })

  it('offers the window-narrowing switch as a card of its own', () => {
    // It used to live in the sidebar panel as a bare button whose label still carried
    // the unsubstituted placeholder; it is a card on the page now.
    const markup = renderSettings()
    expect(markup).toContain('>windowSync<')
    // Absent in the stored document means enabled, matching the host's own read.
    expect(markup).toContain('windowSyncOn')
    expect(markup).not.toContain('{window}')
    expect(zh.windowSyncHelp).toContain('压缩模型')
  })

  it('shows the switch off when the deployment opted out of narrowing', () => {
    const props = { ...face(), useSwitchSettings: () => snapshot({ contextWindowSync: false }) }
    expect(renderToStaticMarkup(<ModelSwitchSettings {...props} />)).toContain('windowSyncOff')
  })
  it('says the official headroom is in charge until one is written', () => {
    // Unset is the shipped state: the engine keeps the official 65,536 headroom.
    expect(renderSettings()).toContain('compactionThresholdOff')
    expect(zh.compactionThresholdHelp).toContain('65536')
  })

  it('keeps raw code operators out of the user-facing copy', () => {
    for (const value of Object.values(zh)) { expect(value).not.toContain('??') }
    for (const value of Object.values(en)) { expect(value).not.toContain('??') }
    // The threshold help explains the blank-budget rule in words, not in syntax.
    expect(zh.compactionThresholdHelp).toContain('16384')
    expect(en.compactionThresholdHelp).toContain('16384')
  })

  it('shows the Session title card collapsed and following the session model by default', () => {
    const markup = renderSettings()
    expect(markup).toContain('>sessionTitle<')
    expect(markup).toContain('>titleFollow<')
    expect(markup).toContain('>titleHelp<')
    const toggle = markup.match(/<button[^>]*aria-label="sessionTitle"[^>]*>/)?.[0]
    expect(toggle).toContain('aria-checked="false"')
    // No route fields while naming follows the session model.
    expect(markup).not.toContain('aria-expanded="true"')
  })

  it('expands the pinned naming route when the Session title route is set', async () => {
    const { container } = await mountSettings({ title: { provider: 'codex', model: 'gpt-main' } })
    const toggle = switchByLabel(container, 'sessionTitle')
    expect(toggle?.getAttribute('aria-checked')).toBe('true')
    const header = headerOf(container, 'sessionTitle')
    await act(async () => {
      header?.click()
    })
    const labels = spansOf(container).map(node => node.textContent)
    expect(labels).toContain('provider')
    expect(labels).toContain('model')
    // Naming carries no reasoning effort field.
    expect(labels).not.toContain('effort')
    const selects = selectsOf(container)
    expect(selects.some(select => select.value === 'codex')).toBe(true)
  })

  it('unsets both naming fields on Session title off', async () => {
    const { container, saveCapability } = await mountSettings({ title: { provider: 'codex', model: 'gpt-main' } })
    const toggle = switchByLabel(container, 'sessionTitle')
    await act(async () => {
      toggle?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    expect(saveCapability.mock.calls.at(-1)?.[0]).toBe('title')
    expect(capabilityOps(saveCapability)).toEqual([{ field: 'provider', value: undefined }, { field: 'model', value: undefined }])
  })

  it('seeds the naming route to the catalog head when Session title is switched on', async () => {
    const { container, saveCapability } = await mountSettings()
    const toggle = switchByLabel(container, 'sessionTitle')
    expect(toggle?.getAttribute('aria-checked')).toBe('false')
    await act(async () => {
      toggle?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    expect(saveCapability.mock.calls.at(-1)?.[0]).toBe('title')
    expect(capabilityOps(saveCapability)).toEqual([{ field: 'provider', value: 'codex' }, { field: 'model', value: 'gpt-subagent' }])
    // Both fields are pinned as one decision; partial writes never ship.
    expect(saveCapability).toHaveBeenCalledTimes(1)
  })

  it('keeps zh/en copy for the Session title card', () => {
    expect(zh.sessionTitle).toBe('会话命名模型')
    expect(en.sessionTitle).toBe('Session title model')
    expect(zh.titleFollow).toBe('跟随会话模型')
    expect(en.titleFollow).toContain('session model')
    expect(zh.titleHelp).toContain('新会话')
    expect(en.titleHelp).toContain('first prompt')
    expect(zh.titleRouteHelp).toContain('Provider')
    expect(en.titleRouteHelp).toContain('no reasoning effort')
  })
  it('renders the provider groups section with a configured-count badge', () => {
    const markup = renderSettings({ providerGroups: [entryOf('codex', { compactProvider: 'codex', compactModel: 'gpt' })] })
    expect(markup).toContain('>providerGroups<')
    expect(markup).toContain('>providerGroupsCard<')
    expect(markup).toContain('>providerGroupsSummary<')
    expect(markup).toContain('>providerGroupsHelp<')
    expect(markup).toContain('>1<')
    // A badge appears only once a provider actually has a saved group.
    expect(renderSettings()).not.toContain('>1<')
  })

  it('opens the group editor on the first configured provider and saves the draft as one storage write', async () => {
    const { container, saveProviderGroup } = await mountSettings()
    const header = headerOf(container, 'providerGroupsCard')
    expect(header).toBeDefined()
    await act(async () => {
      header?.click()
    })
    // The editor opens pre-filled: first saved group, else the catalog head.
    const providerSelect = selectsOf(container).find(select => select.value === 'codex')
    expect(providerSelect).toBeDefined()
    expect(container.innerHTML).toContain('providerGroupsBodyHelp')
    const save = () => buttonByText(container, 'save')
    expect(save()?.disabled).toBe(false)
    await act(async () => {
      save()?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    expect(saveProviderGroup).toHaveBeenCalledTimes(1)
    const [provider, group] = (saveProviderGroup as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(provider).toBe('codex')
    // Seed: the active Subagent route only; compaction and review stay at their defaults.
    expect(group).toEqual<ProviderGroupConfig>({ subagentProvider: 'codex', subagentModel: 'gpt-subagent' })
  })

  it('toggles a capability row off to the default and back on with the live route', async () => {
    const { container, saveProviderGroup } = await mountSettings({ title: { provider: 'codex', model: 'gpt-main' } })
    const header = headerOf(container, 'providerGroupsCard')
    await act(async () => {
      header?.click()
    })
    const rowToggles = () => buttonsOf(container).filter(button => button.getAttribute('aria-label') === 'sessionTitle')
    // First is the Session title card switch, second is the group row switch.
    // The row opens seeded from the active naming route.
    expect(rowToggles()).toHaveLength(2)
    expect(rowToggles()[1]?.getAttribute('aria-checked')).toBe('true')
    const save = () => buttonByText(container, 'save')

    // Switch the row off: both halves clear to the capability default.
    await act(async () => {
      rowToggles()[1]?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    await act(async () => {
      save()?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    let [provider, group] = (saveProviderGroup as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(provider).toBe('codex')
    expect(group).toMatchObject<ProviderGroupConfig>({ titleProvider: '', titleModel: '' })

    // Switch it back on: the row re-seeds from the live naming route.
    await act(async () => {
      rowToggles()[1]?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    await act(async () => {
      save()?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    ;[, group] = (saveProviderGroup as ReturnType<typeof vi.fn>).mock.calls[1]
    expect(group).toMatchObject<ProviderGroupConfig>({ titleProvider: 'codex', titleModel: 'gpt-main' })
  })

  it('gates the delete button on a saved group and removes it on click', async () => {
    const { container, saveProviderGroup } = await mountSettings({ providerGroups: [entryOf('codex', { compactProvider: 'codex', compactModel: 'gpt' })] })
    const header = headerOf(container, 'providerGroupsCard')
    await act(async () => {
      header?.click()
    })
    const remove = () => buttonByText(container, 'providerGroupDelete')
    expect(remove()?.disabled).toBe(false)
    await act(async () => {
      remove()?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    // The card now names the group it deletes; blank means the provider's default.
    expect(saveProviderGroup).toHaveBeenCalledWith('codex', undefined)
  })

  it('disables the delete button when the selected provider has no group', async () => {
    const { container } = await mountSettings()
    const header = headerOf(container, 'providerGroupsCard')
    await act(async () => {
      header?.click()
    })
    const remove = buttonByText(container, 'providerGroupDelete')
    expect(remove?.disabled).toBe(true)
  })

  it('shows the loading hint while the catalog has never loaded', () => {
    catalogState.emptyCatalog = true
    try {
      const markup = renderSettings()
      expect(markup).toContain('catalogLoading')
      expect(markup).not.toContain('catalogRetry')
    } finally {
      catalogState.emptyCatalog = false
    }
  })

  it('offers a retry next to the failure when the catalog has never loaded', async () => {
    catalogState.emptyCatalog = true
    catalogState.catalogError = 'catalogFailed'
    catalogReload.mockClear()
    try {
      const { container } = await mountSettings()
      expect(container.innerHTML).toContain('catalogFailed')
      const retry = buttonsOf(container).find(button => (button.textContent ?? '').includes('catalogRetry'))
      expect(retry).toBeDefined()
      expect(retry?.disabled ?? false).toBe(false)
      await act(async () => {
        retry?.click()
      })
      expect(catalogReload).toHaveBeenCalledTimes(1)
    } finally {
      catalogState.emptyCatalog = false
      catalogState.catalogError = undefined
    }
  })

  it('keeps stale groups editable with the unavailable hint instead of the raw failure', async () => {
    catalogState.catalogError = 'catalogFailed'
    try {
      const markup = renderSettings({ providerGroups: [entryOf('codex', { compactProvider: 'codex', compactModel: 'gpt' })] })
      // Last good groups survive the failure, so the hint replaces the raw error…
      expect(markup).toContain('catalogUnavailableHint')
      expect(markup).toContain('catalogRetry')
      expect(markup).not.toContain('catalogFailed')
      // …and the configured group stays reachable for edits and deletion.
      const { container } = await mountSettings({ providerGroups: [entryOf('codex', { compactProvider: 'codex', compactModel: 'gpt' })] })
      const header = headerOf(container, 'providerGroupsCard')
      await act(async () => {
        header?.click()
      })
      const remove = buttonByText(container, 'providerGroupDelete')
      expect(remove?.disabled).toBe(false)
    } finally {
      catalogState.catalogError = undefined
    }
  })

  it('keeps a host-reported failed provider selectable instead of marking it deleted', async () => {
    catalogState.failures = [{ id: 'apigoto', name: 'Apigoto', message: 'boom' }]
    try {
      const { container } = await mountSettings({ providerGroups: [entryOf('apigoto', { titleProvider: 'apigoto', titleModel: 'm-title' })] })
      const header = headerOf(container, 'providerGroupsCard')
      await act(async () => {
        header?.click()
      })
      // The editor opens on the configured (failed) provider, listed without ⚠.
      const providerSelect = selectsOf(container).find(select => select.value === 'apigoto')
      expect(providerSelect).toBeDefined()
      const options = providerSelect?.querySelectorAll('option') ?? []
      // "—" placeholder + live groups in catalog order, then the failed provider
      // (✓ = it has a stored group) — and, decisively, no "⚠" anywhere.
      expect([...options].map(option => option.textContent)).toEqual(['—', 'Codex', 'Apigoto ✓'])
      expect([...options].some(option => (option.textContent ?? '').includes('⚠'))).toBe(false)
      const remove = buttonByText(container, 'providerGroupDelete')
      expect(remove?.disabled).toBe(false)
    } finally {
      catalogState.failures = []
    }
  })
  it('follows an accepted snapshot only while the row draft is pristine', async () => {
    const { container, rerender } = await mountSettings({ title: { provider: 'codex', model: 'gpt-main' } })
    const header = () => headerOf(container, 'sessionTitle')
    await act(async () => {
      header()?.click()
    })
    const selectWith = (value: string) => selectsOf(container).find(select => select.value === value)

    // A pristine draft adopts whatever the Host accepted.
    await rerender({ title: { provider: 'codex', model: 'gpt-subagent' } })
    expect(selectWith('gpt-subagent')).toBeDefined()

    // Once the user has edited the row, an incoming snapshot must not discard it.
    await act(async () => {
      const modelSelect = selectWith('gpt-subagent')
      if (modelSelect === undefined) throw new Error('model select is not rendered')
      pickOption(modelSelect, 'gpt-main')
    })
    await rerender({ title: { provider: 'codex', model: 'gpt-subagent' } })
    expect(selectWith('gpt-main')).toBeDefined()
    expect(selectWith('gpt-subagent')).toBeUndefined()
  })

  it('clears the busy latch and reports a refused row save', async () => {
    const refused = vi.fn(async () => { throw new Error('requestFailed') })
    const { container } = await mountSettings({ compaction: { provider: 'codex', model: 'gpt-main' }, saveCapability: refused })
    const header = headerOf(container, 'compaction')
    await act(async () => {
      header?.click()
    })
    const save = () => buttonByText(container, 'save')
    await act(async () => {
      save()?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    expect(refused).toHaveBeenCalledTimes(1)
    // The page is not latched on "保存中…", and the failure is visible.
    expect(buttonsOf(container).some(button => button.textContent === 'saving')).toBe(false)
    expect(paragraphsOf(container).some(node => node.textContent === 'requestFailed')).toBe(true)
  })

  it('keeps zh/en copy for the provider groups card across all four capabilities', () => {
    expect(zh.providerGroups).toBe('供应商配置组')
    expect(en.providerGroups).toBe('Provider groups')
    expect(zh.providerGroupsSummary).toContain('使用该供应商')
    expect(en.providerGroupsSummary).toContain('using that provider')
    expect(zh.providerGroupsBodyHelp).toContain('互不影响')
    expect(en.providerGroupsBodyHelp).toContain('never affect each other')
    expect(zh.providerGroupDelete).toBe('删除该组')
    // A group covers all four per-session capabilities.
    expect(zh.providerGroupsHelp).toContain('压缩')
    expect(zh.providerGroupsHelp).toContain('自动审查')
    expect(zh.providerGroupsHelp).toContain('命名')
    expect(zh.providerGroupsHelp).toContain('子代理')
    expect(en.providerGroupsHelp).toContain('compaction')
    expect(en.providerGroupsHelp).toContain('auto-review')
    expect(en.providerGroupsHelp).toContain('session-naming')
    expect(en.providerGroupsHelp).toContain('subagent')
    // The stalled-save report the row shows has copy in both languages.
    expect(zh.saveTimeout).toBe('保存超时，请重试')
    expect(en.saveTimeout).toBe('The save timed out; try again')
  })

  it('edits all four capability rows (compaction, autoReview, sessionTitle, subagent) inside a provider group and seeds from active cards', async () => {
    const { container, saveProviderGroup } = await mountSettings({
      compaction: { provider: 'codex', model: 'gpt-compact' },
      autoReview: { provider: 'codex', model: 'gpt-review' },
      title: { provider: 'codex', model: 'gpt-title' },
      subagent: { mode: 'fixed', provider: 'codex', model: 'gpt-subagent', reasoningEffort: 'high' },
    })
    const header = headerOf(container, 'providerGroupsCard')
    await act(async () => {
      header?.click()
    })
    const togglesFor = (label: string) => buttonsOf(container).filter(button => button.getAttribute('aria-label') === label)
    expect(togglesFor('compaction')).toHaveLength(2)
    expect(togglesFor('autoReview')).toHaveLength(2)
    expect(togglesFor('sessionTitle')).toHaveLength(2)
    expect(togglesFor('subagent')).toHaveLength(2)
    expect(togglesFor('compaction')[1]?.getAttribute('aria-checked')).toBe('true')
    expect(togglesFor('autoReview')[1]?.getAttribute('aria-checked')).toBe('true')
    expect(togglesFor('sessionTitle')[1]?.getAttribute('aria-checked')).toBe('true')
    expect(togglesFor('subagent')[1]?.getAttribute('aria-checked')).toBe('true')

    const save = () => buttonByText(container, 'save')
    await act(async () => {
      save()?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    expect((saveProviderGroup as ReturnType<typeof vi.fn>).mock.calls[0]?.[1]).toEqual<ProviderGroupConfig>({
      compactProvider: 'codex',
      compactModel: 'gpt-compact',
      autoReviewProvider: 'codex',
      autoReviewModel: 'gpt-review',
      titleProvider: 'codex',
      titleModel: 'gpt-title',
      subagentProvider: 'codex',
      subagentModel: 'gpt-subagent',
      subagentReasoningEffort: 'high',
    })

    // Toggle compaction and autoReview off, then save.
    await act(async () => {
      togglesFor('compaction')[1]?.click()
      togglesFor('autoReview')[1]?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    await act(async () => {
      save()?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    expect((saveProviderGroup as ReturnType<typeof vi.fn>).mock.calls[1]?.[1]).toMatchObject<ProviderGroupConfig>({
      compactProvider: '',
      compactModel: '',
      autoReviewProvider: '',
      autoReviewModel: '',
      titleProvider: 'codex',
      titleModel: 'gpt-title',
    })
  })

  it('disables off capability switches while the model catalog is still loading and enables them once loaded', async () => {
    catalogState.emptyCatalog = true
    try {
      const { container, rerender, saveCapability } = await mountSettings()
      const findSwitch = (label: string) => switchByLabel(container, label)
      expect(findSwitch('sessionTitle')?.disabled).toBe(true)
      expect(findSwitch('autoReview')?.disabled).toBe(true)
      expect(findSwitch('compaction')?.disabled).toBe(true)

      await act(async () => {
        findSwitch('sessionTitle')?.click()
        await new Promise(resolve => setTimeout(resolve, 0))
      })
      expect(saveCapability).not.toHaveBeenCalled()

      catalogState.emptyCatalog = false
      await rerender()
      expect(findSwitch('sessionTitle')?.disabled).toBe(false)
      expect(findSwitch('autoReview')?.disabled).toBe(false)
      expect(findSwitch('compaction')?.disabled).toBe(false)

      await act(async () => {
        findSwitch('sessionTitle')?.click()
        await new Promise(resolve => setTimeout(resolve, 0))
      })
      expect(saveCapability).toHaveBeenCalledWith('title', [
        { field: 'provider', value: 'codex' },
        { field: 'model', value: 'gpt-subagent' },
      ])
    } finally {
      catalogState.emptyCatalog = false
    }
  })

  it('disables other card switches while any save is in flight', async () => {
    let resolveSave!: () => void
    const pendingSave = vi.fn(() => new Promise<void>(resolve => { resolveSave = resolve }))
    const { container } = await mountSettings({ saveCapability: pendingSave })
    const findSwitch = (label: string) => switchByLabel(container, label)

    await act(async () => {
      findSwitch('autoReview')?.click()
    })
    expect(findSwitch('sessionTitle')?.disabled).toBe(true)
    expect(findSwitch('compaction')?.disabled).toBe(true)
    expect(findSwitch('subagent')?.disabled).toBe(true)

    await act(async () => {
      resolveSave()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    expect(findSwitch('sessionTitle')?.disabled).toBe(false)
    expect(findSwitch('compaction')?.disabled).toBe(false)
    expect(findSwitch('subagent')?.disabled).toBe(false)
  })

  it('edits the naming row inside a provider group and clears it back to the default', async () => {
    const { container, saveProviderGroup } = await mountSettings()
    const header = headerOf(container, 'providerGroupsCard')
    await act(async () => {
      header?.click()
    })
    const rows = () => buttonsOf(container).filter(button => button.getAttribute('aria-label') === 'sessionTitle')
    // First is the Session title card switch, second is the group row switch.
    expect(rows()).toHaveLength(2)
    expect(rows()[1]?.getAttribute('aria-checked')).toBe('false')
    const save = () => buttonByText(container, 'save')

    // Switch the row on: it seeds to the catalog head because no naming route is pinned.
    await act(async () => {
      rows()[1]?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    await act(async () => {
      save()?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    let [, group] = (saveProviderGroup as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(group).toMatchObject<ProviderGroupConfig>({ titleProvider: 'codex', titleModel: 'gpt-subagent' })

    // Switch the row off: both halves clear so naming falls back to the session model.
    await act(async () => {
      rows()[1]?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    await act(async () => {
      save()?.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    ;[, group] = (saveProviderGroup as ReturnType<typeof vi.fn>).mock.calls[1]
    expect(group).toMatchObject<ProviderGroupConfig>({ titleProvider: '', titleModel: '' })
  })

  it('labels the subagent effort as pinned only when one is stored', () => {
    expect(renderSettings({ subagent: { mode: 'fixed', provider: 'codex', model: 'gpt-subagent', reasoningEffort: 'high' } }))
      .toContain('effortPinned · high')
    expect(renderSettings()).toContain('providerDefaultShort')
  })
})
