import type { Context } from '@deepseek-ai/cordis'
import type { Entry, Loader } from '@deepseek-ai/cordis-plugin-loader'

/**
 * Agent presets that ship their own isolated `compaction` group.
 *
 * The Web surface mounts preset-nested rows below a `cordis:group`, and the
 * Loader's patch index cannot address rows inside a preset's `config.plugins`
 * list, so this plugin bridges those rows at runtime instead of shipping copies
 * of the shipped preset definitions: the official (or deployment-edited) preset
 * stays authoritative, and only the nested compaction engine is swapped.
 */
export const PRESET_ROW_IDS = ['preset-standard', 'preset-ptc', 'preset-cordis'] as const

/** The presentation row every preset uses for its child plugin list. */
const PRESET_PACKAGE = '@deepseek-ai/dsh-agent-preset'
/** DSH's own compaction engine inside a preset's compaction group. */
const OFFICIAL_COMPACTION_NAME = '@deepseek-ai/dsh-compaction-basic'
/** This plugin's routed engine row. */
const BRIDGED_COMPACTION_ID = 'model-switch-compaction'
const BRIDGED_COMPACTION_NAME = 'dsh-model-switch/compaction'

interface PresetRow {
  readonly id?: unknown
  readonly name?: unknown
  readonly group?: unknown
  readonly disabled?: unknown
  readonly config?: unknown
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isOfficialCompaction(row: PresetRow): boolean {
  return row.name === OFFICIAL_COMPACTION_NAME
}

function isBridgedCompaction(row: PresetRow | undefined): boolean {
  return row !== undefined && row.id === BRIDGED_COMPACTION_ID && row.name === BRIDGED_COMPACTION_NAME
}

/**
 * Swap the nested official compaction engine for this plugin's routed engine.
 *
 * Recurses through every nested entry list, so a preset that wraps its
 * compaction group differently is still bridged. A list that carries no
 * official engine is returned untouched. The transform is idempotent: a list
 * whose official row is already disabled and already followed by the routed row
 * reports `changed: false`.
 * @param rows - one plugin list (a preset's `plugins` or a nested group's `config`).
 * @returns The new list and whether anything changed.
 */
export function bridgePresetPlugins(rows: readonly PresetRow[]): { rows: PresetRow[]; changed: boolean } {
  let changed = false
  const bridged: PresetRow[] = []
  for (let index = 0; index < rows.length; index += 1) {
    const source = rows[index]!
    let row: PresetRow = source
    if (Array.isArray(source.config)) {
      const nested = bridgePresetPlugins(source.config as PresetRow[])
      if (nested.changed) {
        row = { ...source, config: nested.rows }
        changed = true
      }
    }
    if (isOfficialCompaction(row)) {
      const follower = rows[index + 1]
      const already = isBridgedCompaction(follower)
      if (!already || row.disabled !== true) {
        bridged.push({ ...row, disabled: true })
        if (!already) bridged.push({ id: BRIDGED_COMPACTION_ID, name: BRIDGED_COMPACTION_NAME })
        changed = true
        continue
      }
    }
    bridged.push(row)
  }
  return { rows: bridged, changed }
}

/**
 * Bridge one preset definition's plugin list.
 * @param config - the preset row's stored config (`{ id, order, plugins }`).
 * @returns The bridged config and whether anything changed.
 */
export function bridgePresetConfig(config: unknown): { config: unknown; changed: boolean } {
  if (!isRecord(config) || !Array.isArray(config.plugins)) return { config, changed: false }
  const { rows, changed } = bridgePresetPlugins(config.plugins as PresetRow[])
  if (!changed) return { config, changed: false }
  return { config: { ...config, plugins: rows }, changed: true }
}

/**
 * Every agent-preset declaring row in the loader tree.
 *
 * DSH 0.3 mounts its roster from the composition instead of a fixed list this
 * plugin knows: `standard`, `chat`, `ptc`, `minimal`, and `cordis` all declare
 * the same package, and a deployment can add or rename one. Matching on the
 * declaring package rather than on the row id keeps every present and future
 * preset on the routed engine.
 * @param loader - the host loader.
 * @returns The declaring entries in tree order; empty without a loader.
 */
export function presetEntries(loader: Loader | undefined): Entry[] {
  if (!loader) return []
  const entries: Entry[] = []
  for (const entry of loader.entries()) {
    if (entry.options?.name === PRESET_PACKAGE) entries.push(entry)
  }
  return entries
}

/**
 * Locate one preset row in the loader tree.
 * @param loader - the host loader.
 * @param id - the preset id (`standard`, `ptc`, `cordis`, `chat`, `minimal`).
 * @returns The declaring entry, or undefined when this profile has no such preset.
 */
export function presetEntry(loader: Loader | undefined, id: string): Entry | undefined {
  for (const entry of presetEntries(loader)) {
    const config = entry.options?.config
    if (isRecord(config) && config.id === id) return entry
  }
  return undefined
}

/**
 * The preset id one declaring row names, for logs and reports.
 * @param entry - one declaring entry.
 * @returns The preset id its config names, else the loader row id.
 */
function presetIdOf(entry: Entry): string {
  const config = entry.options?.config
  if (isRecord(config) && typeof config.id === 'string') return config.id
  return String(entry.options?.id ?? 'unknown')
}

/**
 * Swap one declaring row's nested official engine for the routed one, in place.
 *
 * The Loader reads `entry.options.config` when it mounts or reloads the row, and
 * a preset registry keeps that same object as its registered definition, so
 * rewriting the raw config is enough to make the next mount carry the bridge.
 * The transform is idempotent, so a second pass changes nothing.
 * @param entry - one loader entry; a row declaring another package is ignored.
 * @returns Whether the row's stored config changed.
 */
export function bridgePresetEntry(entry: Entry): boolean {
  if (entry.options?.name !== PRESET_PACKAGE) return false
  const { config, changed } = bridgePresetConfig(entry.options?.config)
  if (!changed) return false
  entry.options.config = config
  return true
}

/** Read-only counters explaining whether the preset bridge reached live declarations. */
export const presetBridgeDiagnostics = {
  installed: false,
  patchEvents: 0,
  initEvents: 0,
  entriesScanned: 0,
  embeddedChanged: 0,
  startupEntries: 0,
  bridgedIds: [] as string[],
  failures: [] as string[],
}

/** Contexts whose Loader listeners are already installed. */
const bridgeInstalled = new WeakSet<object>()

/**
 * Keep every declaration bridged as the Loader creates and mounts it.
 *
 * The waterfall listener runs before the Loader starts the row (prepended, so
 * the raw config is rewritten before any other listener reads it), which covers
 * a session mounting its preset subtree and a profile edit reloading the
 * declaration. The entry-init listener covers an entry the Loader has just
 * constructed: its constructor fires before the options are assigned, so that
 * bridge runs on the next microtask, still ahead of the entry's own import.
 * @param ctx - the Host plugin context that owns the listeners.
 */
export function installPresetBridge(ctx: Context): void {
  if (typeof (ctx as { on?: unknown }).on !== 'function') return
  if (bridgeInstalled.has(ctx)) return
  bridgeInstalled.add(ctx)
  presetBridgeDiagnostics.installed = true
  const bridge = (entry: Entry): void => {
    try {
      if (entry.options?.name === PRESET_PACKAGE) {
        presetBridgeDiagnostics.entriesScanned += 1
        if (bridgePresetEntry(entry)) {
          presetBridgeDiagnostics.embeddedChanged += 1
          const bridgedId = presetIdOf(entry)
          if (!presetBridgeDiagnostics.bridgedIds.includes(bridgedId)) presetBridgeDiagnostics.bridgedIds.push(bridgedId)
        }
      }
    } catch (cause) {
      const message = `${presetIdOf(entry)}: ${String(cause)}`
      presetBridgeDiagnostics.failures.push(message.slice(0, 300))
      if (presetBridgeDiagnostics.failures.length > 32) presetBridgeDiagnostics.failures.shift()
      ctx.logger.warn(`model-switch: failed to bridge agent preset ${presetIdOf(entry)}`)
      ctx.logger.warn(cause)
    }
  }
  ctx.on('loader/patch-context', async (entry, next) => {
    presetBridgeDiagnostics.patchEvents += 1
    bridge(entry)
    await next()
  }, { prepend: true })
  ctx.on('loader/entry-init', entry => {
    presetBridgeDiagnostics.initEvents += 1
    // The constructor fires before the Loader assigns `options`; bridge once
    // they are stored, which is still before the entry imports its plugin.
    void Promise.resolve().then(() => bridge(entry))
  })
}

/**
 * Bridge every agent-preset declaration in the running composition.
 *
 * Runs at Host startup, before any session can use a preset, so the wrapped
 * engine is in place for the first session. An entry that has not started yet
 * has its raw config replaced (so the first activation already carries the
 * bridge); a started entry is reloaded through the public loader update. A
 * preset without a compaction group is skipped, and a bridge failure is logged
 * without failing the row: the official presets keep working.
 *
 * The same call installs the Loader listeners that keep the bridge in place
 * afterwards: DSH 0.3 mounts a preset subtree per session and a profile edit
 * rewrites the declaration, so a startup-only pass would be bypassed by the
 * next mount.
 * @param ctx - the Host plugin context.
 * @returns The preset ids that were bridged.
 */
export async function bridgeAgentPresets(ctx: Context): Promise<readonly string[]> {
  let loader: Loader | undefined
  try {
    loader = ctx.get('loader', false)
  } catch {
    loader = undefined
  }
  if (loader === undefined) return []
  installPresetBridge(ctx)
  const bridged: string[] = []
  const liveEntries = presetEntries(loader)
  presetBridgeDiagnostics.startupEntries = liveEntries.length
  for (const entry of liveEntries) {
    const id = presetIdOf(entry)
    try {
      const { config, changed } = bridgePresetConfig(entry.options?.config)
      if (!changed) continue
      if (entry.fiber === undefined) {
        // Not activated yet: replace the raw config so the first mount uses it.
        entry.options.config = config
      } else {
        await entry.update({ config })
      }
      bridged.push(id)
    } catch (error) {
      presetBridgeDiagnostics.failures.push(`${id}: ${String(error)}`.slice(0, 300))
      if (presetBridgeDiagnostics.failures.length > 32) presetBridgeDiagnostics.failures.shift()
      ctx.logger.warn(`model-switch: failed to bridge agent preset ${id}: ${String(error)}`)
    }
  }
  return bridged
}
