import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import type { Context } from '@deepseek-ai/cordis'
import type { Entry, Loader } from '@deepseek-ai/cordis-plugin-loader'
import {
  PRESET_ROW_IDS,
  bridgeAgentPresets,
  bridgePresetConfig,
  bridgePresetEntry,
  bridgePresetPlugins,
  presetEntries,
  presetEntry,
} from '../src/preset-sync.js'

/**
 * The Web surface runs session compaction inside each agent preset's isolated
 * `compaction` group, and the Loader patch index cannot reach rows inside a
 * preset's `config.plugins` list. The Host therefore bridges the nested engine
 * at startup (`src/preset-sync.ts`) instead of shipping copies of the shipped
 * presets: the official (or deployment-edited) preset stays authoritative.
 *
 * The static copies this replaced broke every DSH 0.2.1 turn: the 0.2.0-era
 * persona suffix carried `{{cwd}}`, and 0.2.1's prompt-variable validation only
 * registers `provider` and `model`.
 */

/** A 0.2.0-era preset: persona suffix with the removed `{{cwd}}` variable. */
const PRESET_020 = {
  id: 'standard',
  order: 1,
  plugins: [
    { id: 'persona', name: '@deepseek-ai/dsh-persona', config: { suffix: 'Your working directory is {{cwd}}.', prefix: 'You are a coding agent powered by the {{model}} model.' } },
    { id: 'agent-instructions', name: '@deepseek-ai/dsh-agent-instructions', config: { maxBytes: 65536 } },
    {
      id: 'compaction',
      name: 'cordis:group',
      group: true,
      isolate: { compaction: true, toolResultPruner: true },
      config: [
        { id: 'compaction-basic', name: '@deepseek-ai/dsh-compaction-basic' },
        { id: 'command-compact', name: '@deepseek-ai/dsh-command-compact' },
      ],
    },
    { id: 'tool-todo', name: '@deepseek-ai/dsh-tool-todo' },
  ],
}

/** A 0.2.1-era preset: persona prefix only, plus the rows 0.2.1 moved into presets. */
const PRESET_021 = {
  id: 'standard',
  order: 1,
  plugins: [
    { id: 'persona', name: '@deepseek-ai/dsh-persona', config: { prefix: 'You are a coding agent powered by the {{model}} model.' } },
    { id: 'agent-instructions', name: '@deepseek-ai/dsh-agent-instructions', config: { maxBytes: 65536 } },
    { id: 'time-context', name: '@deepseek-ai/dsh-time-context' },
    { id: 'tool-schedule', name: '@deepseek-ai/dsh-tool-schedule' },
    {
      id: 'compaction',
      name: 'cordis:group',
      group: true,
      isolate: { compaction: true, toolResultPruner: true },
      config: [
        { id: 'compaction-basic', name: '@deepseek-ai/dsh-compaction-basic' },
        { id: 'command-compact', name: '@deepseek-ai/dsh-command-compact' },
      ],
    },
  ],
}

const BRIDGED = { id: 'model-switch-compaction', name: 'dsh-model-switch/compaction' }

function compactionGroup(config: { plugins: readonly unknown[] }): { config: readonly any[] } {
  return (config.plugins as readonly any[]).find(row => row.id === 'compaction')
}

function entryOf(options: {
  id?: string
  name?: string
  config?: unknown
  fiber?: unknown
  update?: (options: { config?: unknown }) => Promise<void>
}): Entry {
  return {
    options: { id: options.id ?? 'preset-standard', name: options.name ?? '@deepseek-ai/dsh-agent-preset', config: options.config },
    fiber: options.fiber,
    update: options.update,
  } as unknown as Entry
}

function loaderOf(entries: readonly Entry[]): Loader {
  return { entries: () => entries.values() } as unknown as Loader
}

/** One captured Loader listener. */
interface Listener {
  readonly handler: (...args: any[]) => unknown
  readonly options?: unknown
}

function ctxOf(loader: unknown, warns: string[], listeners = new Map<string, Listener>()): Context {
  return {
    get: (name: string, fallback?: unknown) => name === 'loader' ? loader : fallback,
    logger: { info: () => {}, warn: (line: string) => { warns.push(String(line)) }, error: () => {} },
    on: (name: string, handler: (...args: any[]) => unknown, options?: unknown) => {
      listeners.set(name, { handler, options })
      return () => {}
    },
  } as unknown as Context
}

/**
 * One DSH 0.3 declaration: `standard`, `chat`, `ptc`, `minimal`, and `cordis`
 * all name the same presentation package and carry their own compaction group.
 */
function preset(id: string, order: number): Record<string, unknown> {
  return {
    id,
    order,
    plugins: [
      { id: 'persona', name: '@deepseek-ai/dsh-persona', config: { prefix: '' } },
      {
        id: 'compaction',
        name: 'cordis:group',
        group: true,
        isolate: { compaction: true, toolResultPruner: true },
        config: [
          { id: 'compaction-basic', name: '@deepseek-ai/dsh-compaction-basic' },
          { id: 'command-compact', name: '@deepseek-ai/dsh-command-compact' },
        ],
      },
    ],
  }
}

describe('bridgePresetPlugins', () => {
  it('disables the official engine and inserts the routed row right after it', () => {
    const { rows, changed } = bridgePresetPlugins(PRESET_020.plugins)
    expect(changed).toBe(true)
    const ids = rows.map(row => row.id)
    expect(ids).toEqual(['persona', 'agent-instructions', 'compaction', 'tool-todo'])
    const group = rows.find(row => row.id === 'compaction') as { config: readonly any[] }
    expect(group.config.map(row => row.id)).toEqual(['compaction-basic', 'model-switch-compaction', 'command-compact'])
    expect(group.config[0]).toMatchObject({ disabled: true })
    expect(group.config[1]).toEqual(BRIDGED)
  })

  it('keeps every other preset row untouched, including official 0.2.1 rows', () => {
    const { rows } = bridgePresetPlugins(PRESET_021.plugins)
    const group = compactionGroup({ plugins: rows })
    expect(group.config.map(row => row.id)).toEqual(['compaction-basic', 'model-switch-compaction', 'command-compact'])
    // The four leading rows are the same objects: the bridge never rewrites prompts.
    expect(rows.slice(0, 4)).toEqual(PRESET_021.plugins.slice(0, 4))
    expect(rows.slice(0, 4)).not.toBe(PRESET_021.plugins.slice(0, 4))
  })

  it('is idempotent', () => {
    const once = bridgePresetPlugins(PRESET_020.plugins)
    const twice = bridgePresetPlugins(once.rows)
    expect(twice.changed).toBe(false)
    expect(twice.rows).toEqual(once.rows)
  })

  it('leaves a preset without a compaction group untouched', () => {
    const plugins = [{ id: 'persona', name: '@deepseek-ai/dsh-persona', config: { prefix: 'x' } }]
    const { rows, changed } = bridgePresetPlugins(plugins)
    expect(changed).toBe(false)
    expect(rows).toEqual(plugins)
  })
})

describe('bridgePresetConfig', () => {
  it('returns a new config with only the compaction group swapped', () => {
    const { config, changed } = bridgePresetConfig(PRESET_020)
    expect(changed).toBe(true)
    expect(config).toEqual({
      ...PRESET_020,
      plugins: expect.any(Array),
    })
    const bridged = config as { plugins: readonly any[] }
    const [persona] = bridged.plugins
    expect(persona.config.suffix).toBe('Your working directory is {{cwd}}.')
    expect(compactionGroup(bridged).config.map(row => row.id))
      .toEqual(['compaction-basic', 'model-switch-compaction', 'command-compact'])
  })

  it('ignores non-object configs', () => {
    expect(bridgePresetConfig(undefined)).toEqual({ config: undefined, changed: false })
    expect(bridgePresetConfig({ id: 'minimal' })).toEqual({ config: { id: 'minimal' }, changed: false })
  })
})

describe('presetEntry', () => {
  it('matches the agent-preset declaring row by package and preset id', () => {
    const standard = entryOf({ id: 'preset-standard', config: PRESET_020 })
    const other = entryOf({ id: 'preset-ptc', config: { ...PRESET_020, id: 'ptc' } })
    const unrelated = entryOf({ id: 'tool-todo', name: '@deepseek-ai/dsh-tool-todo', config: {} })
    const loader = loaderOf([other, unrelated, standard])
    expect(presetEntry(loader, 'standard')).toBe(standard)
    expect(presetEntry(loader, 'ptc')).toBe(other)
    expect(presetEntry(loader, 'cordis')).toBeUndefined()
    expect(presetEntry(undefined, 'standard')).toBeUndefined()
  })
})

describe('bridgeAgentPresets', () => {
  it('rewrites the raw config of a preset that has not started yet', async () => {
    const warns: string[] = []
    const standard = entryOf({ id: 'preset-standard', config: PRESET_020 })
    const bridged = await bridgeAgentPresets(ctxOf(loaderOf([standard]), warns))
    expect(bridged).toEqual(['standard'])
    expect(warns).toEqual([])
    const config = standard.options.config as { plugins: readonly any[] }
    expect(compactionGroup(config).config.map(row => row.id))
      .toEqual(['compaction-basic', 'model-switch-compaction', 'command-compact'])
  })

  it('reloads a started preset through the public loader update', async () => {
    const warns: string[] = []
    const calls: { config?: unknown }[] = []
    const ptc = entryOf({
      id: 'preset-ptc',
      config: { ...PRESET_020, id: 'ptc' },
      fiber: { uid: 'fiber' },
      update: async options => { calls.push(options) },
    })
    const bridged = await bridgeAgentPresets(ctxOf(loaderOf([ptc]), warns))
    expect(bridged).toEqual(['ptc'])
    expect(calls).toHaveLength(1)
    const bridgedConfig = calls[0]!.config as { plugins: readonly any[] }
    expect(compactionGroup(bridgedConfig).config.map(row => row.id))
      .toEqual(['compaction-basic', 'model-switch-compaction', 'command-compact'])
    expect(warns).toEqual([])
  })

  it('skips presets without a compaction group and reports nothing bridged', async () => {
    const warns: string[] = []
    const minimal = entryOf({ id: 'preset-minimal', config: { id: 'minimal', plugins: [{ id: 'persona', name: '@deepseek-ai/dsh-persona' }] } })
    expect(await bridgeAgentPresets(ctxOf(loaderOf([minimal]), warns))).toEqual([])
    expect(warns).toEqual([])
  })

  it('keeps the official preset when the reload fails, with one warning', async () => {
    const warns: string[] = []
    const ptc = entryOf({
      id: 'preset-ptc',
      config: { ...PRESET_020, id: 'ptc' },
      fiber: { uid: 'fiber' },
      update: async () => { throw new Error('reload refused') },
    })
    expect(await bridgeAgentPresets(ctxOf(loaderOf([ptc]), warns))).toEqual([])
    expect(warns).toHaveLength(1)
    expect(warns[0]).toContain('failed to bridge agent preset ptc')
    expect(warns[0]).toContain('reload refused')
  })

  it('returns nothing when the profile exposes no loader', async () => {
    const warns: string[] = []
    expect(await bridgeAgentPresets(ctxOf(undefined, warns))).toEqual([])
  })

  it('covers every shipped preset row id', () => {
    expect(PRESET_ROW_IDS).toEqual(['preset-standard', 'preset-ptc', 'preset-cordis'])
  })
})

describe('shipped cordis.patch.yml after the preset bridge', () => {
  it('no longer replaces preset rows wholesale', async () => {
    const patch = await readFile(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
    for (const id of PRESET_ROW_IDS) {
      expect(patch, `${id} stays the official preset row`).not.toContain(`- id: ${id}`)
    }
    expect(patch).toContain('src/preset-sync.ts')
  })

  it('keeps the top-level official engine disabled and one routed row for agent planes without presets', async () => {
    const patch = await readFile(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
    expect(patch.match(/- id: model-switch-compaction/g) ?? []).toHaveLength(1)
    expect(patch).toMatch(/- id: compaction-basic\r?\n {2}name: '@deepseek-ai\/dsh-compaction-basic'\r?\n {2}disabled: true/)
  })
})

describe('presetEntries across the 0.3 roster', () => {
  it('matches every agent-preset declaration, not just the three historical ids', () => {
    const ids = ['standard', 'chat', 'ptc', 'minimal', 'cordis']
    const declarations = ids.map((id, index) => entryOf({ id: `preset-${id}`, config: preset(id, index + 1) }))
    const unrelated = entryOf({ id: 'tool-todo', name: '@deepseek-ai/dsh-tool-todo', config: {} })
    expect(presetEntries(loaderOf([...declarations, unrelated]))).toEqual(declarations)
    expect(presetEntries(undefined)).toEqual([])
  })

  it('finds one declaration by preset id across the wider roster', () => {
    const chat = entryOf({ id: 'preset-chat', config: preset('chat', 2) })
    expect(presetEntry(loaderOf([chat]), 'chat')).toBe(chat)
    expect(presetEntry(loaderOf([chat]), 'standard')).toBeUndefined()
  })
})

describe('bridgeAgentPresets across the 0.3 roster', () => {
  it('bridges every shipped preset, including the ids this plugin never names', async () => {
    const ids = ['standard', 'chat', 'ptc', 'minimal', 'cordis']
    const declarations = ids.map((id, index) => entryOf({ id: `preset-${id}`, config: preset(id, index + 1) }))
    const warns: string[] = []
    expect(await bridgeAgentPresets(ctxOf(loaderOf(declarations), warns))).toEqual(ids)
    for (const entry of declarations) {
      const config = entry.options.config as { plugins: readonly any[] }
      expect(compactionGroup(config).config.map(row => row.id))
        .toEqual(['compaction-basic', 'model-switch-compaction', 'command-compact'])
    }
    expect(warns).toEqual([])
  })
})

describe('bridgePresetEntry', () => {
  it('bridges one declaration in place and is idempotent', () => {
    const chat = entryOf({ id: 'preset-chat', config: preset('chat', 2) })
    expect(bridgePresetEntry(chat)).toBe(true)
    expect(compactionGroup(chat.options.config as { plugins: readonly any[] }).config.map(row => row.id))
      .toEqual(['compaction-basic', 'model-switch-compaction', 'command-compact'])
    expect(bridgePresetEntry(chat)).toBe(false)
  })

  it('ignores rows that are not agent-preset declarations', () => {
    const tool = entryOf({ id: 'tool-todo', name: '@deepseek-ai/dsh-tool-todo', config: {} })
    expect(bridgePresetEntry(tool)).toBe(false)
  })
})

describe('installPresetBridge', () => {
  /** Bridge an empty tree, which installs the listeners without bridging anything. */
  async function listenersOf(): Promise<{ listeners: Map<string, Listener>; warns: string[] }> {
    const warns: string[] = []
    const listeners = new Map<string, Listener>()
    expect(await bridgeAgentPresets(ctxOf(loaderOf([]), warns, listeners))).toEqual([])
    return { listeners, warns }
  }

  it('rewrites a declaration on loader/patch-context before the Loader reads it', async () => {
    const { listeners } = await listenersOf()
    const patchContext = listeners.get('loader/patch-context')
    expect(patchContext?.options).toEqual({ prepend: true })
    const chat = entryOf({ id: 'preset-chat', config: preset('chat', 2) })
    let seenAtNext: unknown
    await patchContext!.handler(chat, async () => { seenAtNext = chat.options.config })
    expect(compactionGroup(seenAtNext as { plugins: readonly any[] }).config.map(row => row.id))
      .toEqual(['compaction-basic', 'model-switch-compaction', 'command-compact'])
  })

  it('rewrites a declaration on loader/entry-init before its import', async () => {
    const { listeners } = await listenersOf()
    const chat = entryOf({ id: 'preset-chat', config: preset('chat', 2) })
    // The constructor fires before the Loader assigns the options; the bridge
    // runs on the next microtask, still ahead of the entry's own import.
    listeners.get('loader/entry-init')!.handler(chat)
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(compactionGroup(chat.options.config as { plugins: readonly any[] }).config.map(row => row.id))
      .toEqual(['compaction-basic', 'model-switch-compaction', 'command-compact'])
  })

  it('keeps a broken declaration from failing the Loader', async () => {
    const { listeners, warns } = await listenersOf()
    const broken = { options: { id: 'preset-broken', name: '@deepseek-ai/dsh-agent-preset', config: { plugins: [null] } } }
    let reached = false
    await listeners.get('loader/patch-context')!.handler(broken, async () => { reached = true })
    expect(reached).toBe(true)
    expect(warns.join('\n')).toContain('failed to bridge agent preset preset-broken')
  })

  it('installs its listeners once per context', async () => {
    let registrations = 0
    const ctx = {
      get: () => loaderOf([]),
      logger: { info: () => {}, warn: () => {}, error: () => {} },
      on: () => { registrations += 1; return () => {} },
    } as unknown as Context
    await bridgeAgentPresets(ctx)
    await bridgeAgentPresets(ctx)
    expect(registrations).toBe(2)
  })
})
