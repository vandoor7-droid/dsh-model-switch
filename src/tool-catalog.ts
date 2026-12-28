/**
 * The Host's live tool catalog, annotated with where each tool comes from.
 *
 * The settings editor shows what this deployment currently exposes alongside
 * the shipped defaults. Modern hosts removed `tools.schemas()` and expose
 * `tools.getAll(scope?)` (model-facing entries of the selected root — a PTC
 * root lists only `run_code`) plus `tools.getRegistration(name, scope?)` (the
 * registration behind a name, including tools bound inside a PTC root). This
 * module uses only those public methods, distinguishes full / program-only /
 * unavailable reads, and NEVER mutates the user's saved allowlist.
 *
 * @module dsh-model-switch/tool-catalog
 */
import type { Context } from '@deepseek-ai/cordis'
import { DEFAULT_READ_ONLY_TOOLS, resolveToolSource, type ToolSource } from './tool-allowlist.js'

/** One tool the running Host currently exposes. */
export interface ToolCatalogEntry {
  readonly name: string
  /** First line of the tool description, for the settings list. */
  readonly description: string
  readonly source: ToolSource
}

/** How much of the tool registry the public query methods could observe. */
export type ToolCatalogViewKind = 'full' | 'program-only' | 'unavailable'

/** The wire shape of the `tools` RPC endpoint. */
export interface ToolCatalogSnapshot {
  readonly tools: readonly ToolCatalogEntry[]
  /** Names that matched the shipped defaults, for the "已放行" mark. */
  readonly recommended: readonly string[]
  readonly catalogView?: ToolCatalogViewKind
}

/** Result of one catalog read plus its visibility classification. */
export interface ToolCatalogResult {
  readonly tools: ToolCatalogEntry[]
  readonly view: ToolCatalogViewKind
}

interface ToolDefLike { readonly name?: unknown; readonly description?: unknown }
interface ToolsFace {
  getAll?: (scope?: object) => unknown
  getRegistration?: (name: string, scope?: object) => unknown
  schemas?: () => unknown
}

function descriptionOf(entry: unknown): string {
  const raw = (entry as ToolDefLike | undefined)?.description
  if (typeof raw !== 'string') return ''
  return (raw.split('\n', 1)[0] ?? '').trim()
}

function pushEntry(map: Map<string, ToolCatalogEntry>, entry: unknown): void {
  const name = (entry as ToolDefLike | undefined)?.name
  if (typeof name !== 'string' || name.trim() === '') return
  const trimmed = name.trim()
  if (map.has(trimmed)) return
  map.set(trimmed, { name: trimmed, description: descriptionOf(entry), source: resolveToolSource(trimmed) })
}

/** Plain candidate tool names from allowlist entries (patterns excluded). */
function literalNames(entries: readonly string[] | undefined): string[] {
  const out = new Set<string>()
  for (const entry of [...DEFAULT_READ_ONLY_TOOLS, ...(entries ?? [])]) {
    const trimmed = typeof entry === 'string' ? entry.trim() : ''
    if (trimmed !== '' && !trimmed.includes('*')) out.add(trimmed)
  }
  return [...out]
}

/** Live agents on this Host, used as public viewing scopes for getAll/getRegistration. */
function liveAgents(ctx: Context): object[] {
  try {
    const agents = (ctx as unknown as { get(name: string, strict: boolean): unknown }).get('agents', false) as { list?: () => unknown } | undefined
    if (typeof agents?.list !== 'function') return []
    const listed = agents.list()
    if (!Array.isArray(listed)) return []
    const out: object[] = []
    for (const item of listed) {
      if (item === null || typeof item !== 'object') continue
      out.push(item as object)
      const inner = (item as { agent?: unknown }).agent
      if (inner !== null && typeof inner === 'object') out.push(inner as object)
    }
    return out
  } catch {
    return []
  }
}

/**
 * Read the Host's current tool set through public registry methods.
 *
 * Every call is defensive: a scope whose root is missing/unloaded throws, which
 * skips only that scope. When no query path succeeds at all the result is
 * classified `'unavailable'` (empty catalog for display) so the UI never treats
 * a failed query as an empty deployment. A PTC-only scope lists only `run_code`
 * through `getAll`; in that case `'program-only'` is reported and inner tools
 * are resolved via `getRegistration` for the known allowlist/recommended names.
 */
export function readToolCatalogResult(ctx: Context, extraNames?: readonly string[]): ToolCatalogResult {
  let tools: ToolsFace | undefined
  try {
    tools = (ctx as unknown as { get(name: string, strict: boolean): unknown }).get('tools', false) as ToolsFace | undefined
  } catch {
    return { tools: [], view: 'unavailable' }
  }
  if (tools === undefined || tools === null) return { tools: [], view: 'unavailable' }

  const scopes: Array<object | undefined> = [undefined, ...liveAgents(ctx)]
  const map = new Map<string, ToolCatalogEntry>()
  let listedAny = false
  let maxNonProgramInScope = 0

  if (typeof tools.getAll === 'function') {
    for (const scope of scopes) {
      try {
        const listed = tools.getAll(scope)
        if (!Array.isArray(listed)) continue
        listedAny = true
        let nonProgramInScope = 0
        for (const entry of listed) {
          pushEntry(map, entry)
          const n = (entry as ToolDefLike | undefined)?.name
          if (typeof n === 'string' && n !== 'run_code') nonProgramInScope += 1
        }
        if (scope === undefined && scopes.length > 1) {
          // Unscoped root listings can expose a few host-internal tools (e.g. team
          // tools) while a PTC agent scope sees only run_code: never let that mark
          // a program-only PTC root as a full catalog.
          continue
        }
        if (nonProgramInScope > maxNonProgramInScope) maxNonProgramInScope = nonProgramInScope
      } catch { /* one scope's root unavailable is not a catalog failure */ }
    }
  } else if (typeof tools.schemas === 'function') {
    try {
      const legacy = tools.schemas()
      if (Array.isArray(legacy)) {
        listedAny = true
        let nonProgram = 0
        for (const entry of legacy) {
          pushEntry(map, entry)
          const n = (entry as ToolDefLike | undefined)?.name
          if (typeof n === 'string' && n !== 'run_code') nonProgram += 1
        }
        maxNonProgramInScope = nonProgram
      }
    } catch { /* legacy schemas failed */ }
  }

  if (!listedAny) {
    if (map.size > 0) return { tools: [...map.values()].sort(byName), view: 'full' }
    return { tools: [], view: 'unavailable' }
  }

  const programOnly = maxNonProgramInScope === 0
  if (programOnly && typeof tools.getRegistration === 'function') {
    for (const name of literalNames(extraNames)) {
      if (name === 'run_code') continue
      for (const scope of scopes) {
        try {
          const def = tools.getRegistration(name, scope)
          if (def !== undefined && def !== null) {
            pushEntry(map, def)
            break
          }
        } catch { /* name ambiguous or scope unavailable: skip */ }
      }
    }
  }

  const rows = [...map.values()].sort(byName)
  return { tools: rows, view: programOnly ? 'program-only' : 'full' }
}

function byName(left: ToolCatalogEntry, right: ToolCatalogEntry): number {
  return left.name.localeCompare(right.name)
}

/** Backwards-compatible list form of {@link readToolCatalogResult}. */
export function readToolCatalog(ctx: Context): ToolCatalogEntry[] {
  return readToolCatalogResult(ctx).tools
}
