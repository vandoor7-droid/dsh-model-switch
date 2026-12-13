import { describe, expect, it, vi } from 'vitest'
import { CATALOG_LOAD_ATTEMPTS, CATALOG_MOUNT_DELAY_MS, CATALOG_MOUNT_RETRIES, CATALOG_UNMOUNTED, catalogReaderOf, deriveRouteChoices, groupProviderChoices, loadCatalogWithRetry, readCatalog, selectRouteModel, withCatalogFailures } from '../src/client/main-row-controller.js'

describe('groupProviderChoices vision-twin dedupe', () => {
  const groups = [
    { id: 'yijia925', name: 'Yijia', models: [] },
    { id: 'yijia925-vision', name: 'Yijia + auto vision', models: [] },
    { id: 'apigoto', name: 'Apigoto', models: [] },
  ]
  it('hides a twin whose base provider is listed', () => {
    expect(groupProviderChoices(groups, [], undefined).map(choice => choice.id)).toEqual(['yijia925', 'apigoto'])
  })
  it('keeps an orphan twin and the current selection reachable', () => {
    expect(groupProviderChoices([{ id: 'orphan-vision', name: 'Orphan', models: [] }], [], undefined).map(choice => choice.id)).toEqual(['orphan-vision'])
    expect(groupProviderChoices(groups, [], 'yijia925-vision').map(choice => choice.id)).toContain('yijia925-vision')
  })
  it('skips a stored twin key whose base is also configured', () => {
    expect(groupProviderChoices(groups, ['yijia925', 'yijia925-vision'], undefined).map(choice => choice.id)).toEqual(['yijia925', 'apigoto'])
  })
})

describe('deriveRouteChoices vision-twin dedupe', () => {
  const withTwins = [
    { id: 'yijia925', name: 'yijia925', models: [{ id: 'glm-5.3-flash', name: 'glm-5.3-flash' }] },
    { id: 'yijia925-vision', name: 'yijia925 + auto vision', models: [] },
    { id: 'apigoto', name: 'apigoto', models: [] },
  ]
  it('hides a twin whose base provider is listed', () => {
    expect(deriveRouteChoices(withTwins, undefined).providers.map(choice => choice.id)).toEqual(['yijia925', 'apigoto'])
  })
  it('keeps an orphan twin and the currently selected twin', () => {
    const orphan = [{ id: 'orphan-vision', name: 'Orphan', models: [] }]
    expect(deriveRouteChoices(orphan, undefined).providers.map(choice => choice.id)).toEqual(['orphan-vision'])
    // A route stored with a twin id stays visible at its catalog position
    // instead of rendering blank.
    const ids = deriveRouteChoices(withTwins, { provider: 'yijia925-vision', model: 'glm-5.3-flash' }).providers.map(choice => choice.id)
    expect(ids).toContain('yijia925-vision')
    expect(ids).toContain('yijia925')
  })
  it('still lists the twin models for a stored twin route and drops no models', () => {
    const choices = deriveRouteChoices(withTwins, { provider: 'yijia925-vision', model: 'glm-5.3-flash' })
    expect(choices.models.map(model => model.id)).toEqual(['glm-5.3-flash'])
  })
})

describe('Model Switch Settings route helpers', () => {
  const groups = [{ id: 'codex', name: 'Codex', models: [
    { id: 'gpt-a', name: 'GPT A', reasoning: { efforts: [{ id: 'low', name: 'Low' }], defaultEffort: 'low' } },
    { id: 'gpt-b', name: 'GPT B' },
  ] }]
  it('appends configured providers missing from the catalog, so their groups stay reachable', () => {
    expect(groupProviderChoices(groups, ['codex', 'retired'], 'codex')).toEqual([
      { id: 'codex', name: 'Codex' },
      { id: 'retired', name: 'retired', unavailable: true },
    ])
  })
  it('lists the edited provider even before it has a group, without duplicating it', () => {
    expect(groupProviderChoices(groups, [], 'gone')).toEqual([
      { id: 'codex', name: 'Codex' },
      { id: 'gone', name: 'gone', unavailable: true },
    ])
    expect(groupProviderChoices(groups, ['gone'], 'gone')).toEqual([
      { id: 'codex', name: 'Codex' },
      { id: 'gone', name: 'gone', unavailable: true },
    ])
  })
  it('ignores blank provider ids and keeps catalog order first', () => {
    const catalog = [{ id: 'b', name: 'B', models: [] }, { id: 'a', name: 'A', models: [] }]
    expect(groupProviderChoices(catalog, ['', '  ', 'z', 'b'], undefined)).toEqual([
      { id: 'b', name: 'B' },
      { id: 'a', name: 'A' },
      { id: 'z', name: 'z', unavailable: true },
    ])
  })
  it('keeps an unavailable stored route visible while deriving choices', () => {
    expect(deriveRouteChoices(groups, { provider: 'missing', model: 'remember' }, ['codex'])).toEqual({
      providers: [{ id: 'codex', name: 'Codex' }, { id: 'missing', name: 'missing', unavailable: true }],
      models: [{ id: 'remember', name: 'remember', unavailable: true }],
    })
  })
  it('drops providers outside the allowed set', () => {
    expect(deriveRouteChoices(groups, undefined, ['nope']).providers).toEqual([])
    // The stored route stays visible even while its provider is not allowed.
    expect(deriveRouteChoices(groups, { provider: 'codex' }, ['nope']).providers).toEqual([
      { id: 'codex', name: 'codex', unavailable: true },
    ])
  })
  it('replaces the previous model effort with the selected model default', () => {
    const providerGroups = [
      { id: 'codex', name: 'Codex', models: [{ id: 'gpt-5.6-luna', name: 'GPT-5.6 Luna', reasoning: { efforts: [{ id: 'max', name: 'Max' }], defaultEffort: 'max' } }] },
      { id: 'opencode-go', name: 'OpenCode Go', models: [
        { id: 'muse-spark', name: 'Muse Spark 1.2 Contributor' },
        { id: 'reasoning-model', name: 'Reasoning Model', reasoning: { efforts: [{ id: 'xhigh', name: 'Xhigh' }], defaultEffort: 'xhigh' } },
      ] },
    ]

    expect(selectRouteModel(providerGroups, 'opencode-go', 'muse-spark')).toEqual({
      provider: 'opencode-go',
      model: 'muse-spark',
    })
    expect(selectRouteModel(providerGroups, 'opencode-go', 'reasoning-model')).toEqual({
      provider: 'opencode-go',
      model: 'reasoning-model',
      reasoningEffort: 'xhigh',
    })
  })
})

describe('settings catalog resilience', () => {
  it('merges host failures as model-less providers without duplicating live ids', () => {
    const live = [{ id: 'codex', name: 'Codex', models: [{ id: 'gpt-a', name: 'GPT A' }] }]
    expect(withCatalogFailures(live, [
      { id: 'codex', name: 'Codex', message: 'duplicate' },
      { id: 'apigoto', name: 'Apigoto', message: 'boom' },
      { id: ' ', name: 'Blank', message: 'ignored' },
    ])).toEqual([
      { id: 'codex', name: 'Codex', models: [{ id: 'gpt-a', name: 'GPT A' }] },
      { id: 'apigoto', name: 'Apigoto', models: [] },
    ])
  })
  it('falls back to the provider id when the failure carries no name', () => {
    expect(withCatalogFailures([], [{ id: 'p', name: '  ', message: 'x' }])).toEqual([{ id: 'p', name: 'p', models: [] }])
  })
  it('keeps a failed provider selectable in the group editor instead of marking it deleted', () => {
    // A provider the Host still knows must not degrade to an all-⚠ list: the
    // transient failure would otherwise lock every stored group away.
    const merged = withCatalogFailures([], [{ id: 'apigoto', name: 'Apigoto', message: 'boom' }])
    expect(groupProviderChoices(merged, ['apigoto'], 'apigoto')).toEqual([{ id: 'apigoto', name: 'Apigoto' }])
    expect(groupProviderChoices(merged, ['retired'], undefined)).toEqual([
      { id: 'apigoto', name: 'Apigoto' },
      { id: 'retired', name: 'retired', unavailable: true },
    ])
  })
})

describe('catalog load retry', () => {
  const payload = { groups: [{ id: 'codex', name: 'Codex', models: [] }], failures: [] }
  it('resolves on the first successful attempt without waiting', async () => {
    const load = vi.fn(async () => payload)
    const sleeps: number[] = []
    await expect(loadCatalogWithRetry(load, { sleep: async ms => { sleeps.push(ms) } })).resolves.toBe(payload)
    expect(load).toHaveBeenCalledTimes(1)
    expect(sleeps).toEqual([])
  })
  it('retries with the documented backoff and recovers from a transient failure', async () => {
    let calls = 0
    const load = vi.fn(async () => { calls += 1; if (calls < 3) throw new Error('busy'); return payload })
    const sleeps: number[] = []
    await expect(loadCatalogWithRetry(load, { sleep: async ms => { sleeps.push(ms) } })).resolves.toBe(payload)
    expect(load).toHaveBeenCalledTimes(3)
    expect(sleeps).toEqual([400, 1200])
  })
  it('gives up after the attempt budget and rethrows the last error', async () => {
    const load = vi.fn(async () => { throw new Error('down') })
    await expect(loadCatalogWithRetry(load, { sleep: async () => {} })).rejects.toThrow('down')
    expect(load).toHaveBeenCalledTimes(CATALOG_LOAD_ATTEMPTS)
  })
  it('stops retrying a cancelled load', async () => {
    const load = vi.fn(async () => { throw new Error('down') })
    let cancelled = false
    await expect(loadCatalogWithRetry(load, { attempts: 5, sleep: async () => { cancelled = true }, cancelled: () => cancelled })).rejects.toThrow('down')
    expect(load).toHaveBeenCalledTimes(1)
  })
})

describe('catalog namespace resolution', () => {
  const payload = { groups: [{ id: 'codex', name: 'Codex', models: [] }], failures: [] }
  const ok = async () => ({ ok: true as const, value: payload })
  const noSleep = async () => {}
  it('prefers the models namespace when the Host mounts both', async () => {
    const catalog = vi.fn(ok)
    const modelCatalog = vi.fn(ok)
    await expect(readCatalog({ models: { catalog }, session: { modelCatalog } }, { sleep: noSleep })).resolves.toEqual({ ok: true, value: payload })
    expect(catalog).toHaveBeenCalledTimes(1)
    expect(modelCatalog).not.toHaveBeenCalled()
  })
  it('falls back to the session namespace on a Host without models', async () => {
    const modelCatalog = vi.fn(ok)
    await expect(readCatalog({ session: { modelCatalog } }, { sleep: noSleep })).resolves.toEqual({ ok: true, value: payload })
    expect(modelCatalog).toHaveBeenCalledTimes(1)
  })
  it('falls back when the models namespace exposes no catalog read', async () => {
    const modelCatalog = vi.fn(ok)
    await expect(readCatalog({ models: {}, session: { modelCatalog } }, { sleep: noSleep })).resolves.toEqual({ ok: true, value: payload })
    expect(modelCatalog).toHaveBeenCalledTimes(1)
  })
  it('calls each read on its own namespace', async () => {
    const remote = {
      models: {
        name: 'models',
        catalog(this: { name: string }) {
          return Promise.resolve({ ok: true, value: { groups: [{ id: this.name, name: this.name, models: [] }], failures: [] } })
        },
      },
    }
    await expect(readCatalog(remote, { sleep: noSleep })).resolves.toEqual({ ok: true, value: { groups: [{ id: 'models', name: 'models', models: [] }], failures: [] } })
  })
  it('returns a Host refusal unchanged', async () => {
    const response = { ok: false, error: { code: 'denied' } }
    await expect(readCatalog({ models: { catalog: async () => response } }, { sleep: noSleep })).resolves.toBe(response)
  })
  it('waits for a namespace that mounts late and stops waiting once it is there', async () => {
    const catalog = vi.fn(ok)
    const remote: Record<string, unknown> = {}
    const sleeps: number[] = []
    const pending = readCatalog(remote, { sleep: async ms => { sleeps.push(ms); remote['models'] = { catalog } } })
    await expect(pending).resolves.toEqual({ ok: true, value: payload })
    expect(sleeps).toEqual([CATALOG_MOUNT_DELAY_MS])
    expect(catalog).toHaveBeenCalledTimes(1)
  })
  it('gives up with the unmounted error after the documented budget', async () => {
    const sleeps: number[] = []
    await expect(readCatalog({}, { sleep: async ms => { sleeps.push(ms) } })).rejects.toThrow(CATALOG_UNMOUNTED)
    expect(sleeps).toHaveLength(CATALOG_MOUNT_RETRIES)
    expect(sleeps.every(ms => ms === CATALOG_MOUNT_DELAY_MS)).toBe(true)
  })
  it('honours a custom retry budget', async () => {
    const sleeps: number[] = []
    await expect(readCatalog({}, { retries: 2, delayMs: 5, sleep: async ms => { sleeps.push(ms) } })).rejects.toThrow(CATALOG_UNMOUNTED)
    expect(sleeps).toEqual([5, 5])
  })
  it('propagates a read that throws instead of waiting for another namespace', async () => {
    const catalog = vi.fn(async () => { throw new Error('offline') })
    await expect(readCatalog({ models: { catalog } }, { sleep: noSleep })).rejects.toThrow('offline')
    expect(catalog).toHaveBeenCalledTimes(1)
  })
  it('reports no reader for a remote without either namespace', () => {
    expect(catalogReaderOf(undefined)).toBeUndefined()
    expect(catalogReaderOf(null)).toBeUndefined()
    expect(catalogReaderOf({})).toBeUndefined()
    expect(catalogReaderOf({ models: { catalog: 1 }, session: { modelCatalog: 'x' } })).toBeUndefined()
  })
})
