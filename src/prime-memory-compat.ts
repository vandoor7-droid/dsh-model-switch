/**
 * Adapt `dsh-prime-memory`'s distillation route to this plugin's route.
 *
 * The memory plugin resolves its distillation route from its own runtime
 * settings section (`live.distillChain`, legacy `live.distillProvider/Model`,
 * else the deployment default model), and it WRITES that section through the
 * host's settings-forms service:
 *
 *   await forms.update('dsh-memory', { live: next })
 *
 * Its row config is read once at plugin init, so patching
 * `entry.options.config.llm.*` afterwards has no effect (verified on 0.2.1-rc.3:
 * the model kept being the deployment default). This adapter therefore writes
 * the same section the plugin itself writes, and only that key:
 *
 * - a chain that is already set and is not the one this adapter wrote counts as
 *   user intent and is left alone (`user-set`);
 * - an empty Model Switch route means "leave it alone" (`no-route`);
 * - nothing is persisted by us beyond that section, and no other `live` key
 *   (capture, trace, embedding, memory mutation) is touched.
 *
 * The route itself is provider-group based: the group of the deployment default
 * provider (read from the `agent-default-model` row), falling back to the flat
 * memory pair.
 */

import type { Context } from '@deepseek-ai/cordis'
import type { Entry } from '@deepseek-ai/cordis-plugin-loader'
import { memoryRouteForGroup, memoryRouteOf, type CapabilityRoute, type MemoryRoute } from './session-route.js'
import { memoryRouteTargetOf, takeMemoryRouteDecision } from './memory-route-target.js'
import { deploymentDefaultProviderOf, isPrimeMemoryRow, memoryRouteLivePatch, type DistillChainEntry } from './prime-memory-route.js'

/** Row name and dependencies, mirroring the sibling adapter row. */
export const name = 'model-switch-prime-memory-compat'
export const inject = ['loader', 'settings']

/** The loader row id prime-memory is composed under (fixed by its bundle patch). */
const MEMORY_ENTRY_ID = 'dsh-memory'

/**
 * Why the adapter stayed out of the way.
 *
 * `no-route` means the route itself is unset; `live-unavailable` means the
 * memory plugin's live seam was unreachable (slow boot, retries exhausted).
 */
export type PrimeMemoryRouteSkip = 'user-set' | 'no-route' | 'live-unavailable' | 'live-unauthorized' | 'live-absent' | 'no-row' | 'no-service' | 'no-seam' | 'live-rejected' | 'reconcile-failed'

/** Live adapter state, surfaced next to the settings card. */
export interface PrimeMemoryCompatStatus {
  /** Whether at least one write reached the memory plugin's settings. */
  installed: boolean
  /** The `provider/model` written on the last pass. */
  route?: string | undefined
  /** Why the route was not written, when it was not. */
  routeSkipped?: PrimeMemoryRouteSkip | undefined
  /** How many settings-update replays this adapter has run (diagnostics). */
  replays: number
}

/** The state the settings page reads. */
export const primeMemoryCompatStatus: PrimeMemoryCompatStatus = { installed: false, replays: 0 }

/** The settings-forms seam the memory plugin itself writes through. */
interface SettingsForms {
  describe?(options?: { redactSecrets?: boolean }): readonly SettingsDescriptor[]
  get?(name: string): unknown
  update?(name: string, patch: unknown, expectedRevision?: number): Promise<void>
  /** The profile patch file the native configuration editor shows. */
  readonly documentPath?: string
}

/**
 * Write the memory row's static route into the profile patch itself.
 *
 * `settings.update` only accepts the entry's *live* schema fields, so the static
 * `llm` pin never survives that call. The pin is what `resolveModelRoute` returns
 * first, and it is the only key every distillation layer honours — so it has to be
 * written where the next start reads it: the row config in the profile document.
 * @param documentPath - the profile patch file.
 * @param provider - route provider to pin.
 * @param model - route model to pin.
 * @returns whether the document changed.
 */
/**
 * Remove this plugin's own static pin from the memory row.
 *
 * `effectiveCfg` (dsh-prime-memory `pipeline/runner.js`) treats a non-empty
 * `cfg.llm.provider + cfg.llm.model` pair as "pinned" and then ignores *both* the runtime
 * chain and the legacy `distillProvider`/`distillModel` pair. A pin written earlier — for a
 * host whose live RPC was not ready yet — is therefore not harmless: it keeps winning over
 * every later live push, which is exactly the "the card changed, the calls did not" report.
 * Once a live push is confirmed, the pin has to go.
 *
 * @param documentPath - the profile patch document that holds the memory row.
 * @returns what happened, so the caller can log it without guessing.
 */
/** One `llm.provider`/`llm.model` pair a static pin carries. */
export interface StaticPin {
  readonly provider: string
  readonly model: string
}

/**
 * Characters a pin value may contain.
 *
 * The pin is written as a plain YAML scalar, so a colon (a mapping), a `#` (a
 * comment) or a quote (an unbalanced document) would rewrite the row instead of
 * naming a route — and a row the loader cannot parse fails the whole profile's
 * composition. Values outside this set are refused rather than quoted: an id that
 * needs quoting is not one this adapter should be pinning.
 */
const PIN_VALUE_PATTERN = /^[A-Za-z0-9._/-]+$/

/**
 * One value safe to write into the pin.
 * @param value - the untrusted id.
 * @returns the trimmed id, or undefined when it cannot be written safely.
 */
function pinValue(value: string): string | undefined {
  const trimmed = value.trim()
  return trimmed !== '' && PIN_VALUE_PATTERN.test(trimmed) ? trimmed : undefined
}

/** The document's own line ending, so a pin never mixes styles into the file. */
function documentEol(text: string): string {
  return text.includes('\r\n') ? '\r\n' : '\n'
}

/** One row split into lines that keep their own terminators. */
interface RowLine { text: string; sep: string }

/**
 * Split one loader row into lines, terminators included.
 * @param row - one `- id:` separated row.
 * @returns the lines, each with the terminator that followed it.
 */
function splitRow(row: string): RowLine[] {
  const parts = row.split(/(\r?\n)/)
  const lines: RowLine[] = []
  for (let index = 0; index < parts.length; index += 2) lines.push({ text: parts[index] ?? '', sep: parts[index + 1] ?? '' })
  return lines
}

/**
 * Re-join a row exactly as {@link splitRow} split it.
 * @param lines - the lines to join.
 * @returns the row text.
 */
function joinRow(lines: readonly RowLine[]): string {
  return lines.map(line => line.text + line.sep).join('')
}

/**
 * Locate one row's `llm:` pin block.
 *
 * A regular expression over the row cannot see the end of a file with no trailing
 * newline, and a greedy tail would swallow the next four-space key. Indentation
 * defines the block instead: `llm:` at four spaces, its values at six, and every
 * other line ends it.
 * @param lines - the row's lines.
 * @returns the block bounds and the pin it names, or undefined without a block.
 */
function pinBlockBounds(lines: readonly RowLine[]): { start: number; end: number; pin?: StaticPin } | undefined {
  const start = lines.findIndex(line => /^ {4}llm:\s*$/.test(line.text))
  if (start < 0) return undefined
  let end = start + 1
  while (end < lines.length && /^ {6}\S/.test(lines[end]!.text)) end += 1
  const field = (name: 'provider' | 'model'): string => {
    const prefix = new RegExp('^ {6}' + name + ': ')
    const line = lines.slice(start + 1, end).find(candidate => prefix.test(candidate.text))
    return line === undefined ? '' : line.text.replace(prefix, '').trim()
  }
  const provider = field('provider')
  const model = field('model')
  const pin: StaticPin | undefined = provider === '' || model === '' ? undefined : { provider, model }
  return pin === undefined ? { start, end } : { start, end, pin }
}

/**
 * Write the whole document atomically.
 *
 * The profile patch is a live composition input: a truncated write (a crash, a
 * concurrent editor) leaves the loader unable to parse the profile at all. The
 * rename is what makes the swap atomic.
 * @param documentPath - the profile patch document.
 * @param text - the complete new content.
 * @returns whether the swap landed.
 */
async function replaceDocument(documentPath: string, text: string): Promise<boolean> {
  const { rename, rm, writeFile } = await import('node:fs/promises')
  const temporary = `${documentPath}.tmp-${process.pid}-${String(Date.now())}`
  try {
    await writeFile(temporary, text, 'utf8')
    await rename(temporary, documentPath)
    return true
  } catch {
    try { await rm(temporary, { force: true }) } catch { /* best effort */ }
    return false
  }
}

/**
 * Drop one row's `llm:` block.
 * @param row - the row to edit.
 * @returns the row without the block, and the pin it carried.
 */
function takePinBlock(row: string): { row: string; pin?: StaticPin } {
  const lines = splitRow(row)
  const bounds = pinBlockBounds(lines)
  if (bounds === undefined) return { row }
  const kept = lines.filter((_, index) => index < bounds.start || index >= bounds.end)
  return bounds.pin === undefined ? { row: joinRow(kept) } : { row: joinRow(kept), pin: bounds.pin }
}

/**
 * Remove the static pin from the memory row.
 *
 * The adapter used to delete any `llm:` block on that row, so a pin the human wrote
 * by hand disappeared on the next confirmed live write. `expected` is what makes
 * this safe: only a block naming exactly that route is removed.
 * @param documentPath - the profile patch document that holds the memory row.
 * @param expected - the route this adapter wrote; omit to remove whatever is there.
 * @returns what happened, so the caller can log it without guessing.
 */
export async function clearStaticPin(documentPath: string, expected?: StaticPin): Promise<'cleared' | 'absent' | 'missing' | 'foreign'> {
  const { readFile } = await import('node:fs/promises')
  let text: string
  try {
    text = await readFile(documentPath, 'utf8')
  } catch {
    return 'missing'
  }
  const rows = text.split(/(?=^- id: )/m)
  const index = rows.findIndex(row => /^- id: dsh-memory\r?\n/.test(row))
  if (index < 0) return 'missing'
  const row = rows[index] as string
  const taken = takePinBlock(row)
  if (taken.row === row) return 'absent'
  // A block that names no route is still a block this adapter never wrote.
  if (taken.pin === undefined) return 'foreign'
  if (expected !== undefined && (taken.pin.provider !== expected.provider || taken.pin.model !== expected.model)) return 'foreign'
  rows[index] = taken.row
  if (!await replaceDocument(documentPath, rows.join(''))) return 'missing'
  return 'cleared'
}

/**
 * Write the static pin into the memory row.
 *
 * This is the fallback for a host whose live RPC never confirms: the pin is read
 * only at plugin start, so it must be written in a form the loader can parse, and
 * it must never be a value this adapter would not itself accept back.
 * @param documentPath - the profile patch document that holds the memory row.
 * @param provider - the provider id to pin.
 * @param model - the model id to pin.
 * @returns what happened, so the caller can log it without guessing.
 */
export async function writeStaticPin(
  documentPath: string,
  provider: string,
  model: string,
): Promise<'written' | 'unchanged' | 'missing' | 'invalid'> {
  const pinProvider = pinValue(provider)
  const pinModel = pinValue(model)
  if (pinProvider === undefined || pinModel === undefined) return 'invalid'
  const { readFile } = await import('node:fs/promises')
  let text: string
  try {
    text = await readFile(documentPath, 'utf8')
  } catch {
    return 'missing'
  }
  const rows = text.split(/(?=^- id: )/m)
  const index = rows.findIndex(row => /^- id: dsh-memory\r?\n/.test(row))
  if (index < 0) return 'missing'
  const row = rows[index] as string
  const eol = documentEol(text)
  const block = [`    llm:`, `      provider: ${pinProvider}`, `      model: ${pinModel}`]
  const lines = splitRow(row)
  const bounds = pinBlockBounds(lines)
  let next: string
  if (bounds !== undefined) {
    const last = lines[bounds.end - 1]
    const terminator = last === undefined ? eol : last.sep === '' ? eol : last.sep
    const inserted = block.map((line, position) => ({ text: line, sep: position === block.length - 1 ? terminator : eol }))
    const composed = [...lines.slice(0, bounds.start), ...inserted, ...lines.slice(bounds.end)]
    next = joinRow(composed)
  } else if (/^ {2}config:\s*$/m.test(row)) {
    const at = lines.findIndex(line => /^ {2}config:\s*$/.test(line.text))
    const header = lines[at] as RowLine
    const sep = header.sep === '' ? eol : header.sep
    const inserted = [{ text: header.text, sep }, ...block.map((line, position) => ({ text: line, sep: position === block.length - 1 ? (lines[at + 1] === undefined ? '' : eol) : eol }))]
    const composed = [...lines.slice(0, at), ...inserted, ...lines.slice(at + 1)]
    next = joinRow(composed)
  } else {
    const at = lines.findIndex(line => /^- id: dsh-memory\s*$/.test(line.text))
    if (at < 0) return 'missing'
    const header = lines[at] as RowLine
    const sep = header.sep === '' ? eol : header.sep
    const inserted = [
      { text: header.text, sep },
      { text: '  config:', sep: eol },
      ...block.map((line, position) => ({ text: line, sep: position === block.length - 1 ? (lines[at + 1] === undefined ? '' : eol) : eol })),
    ]
    const composed = [...lines.slice(0, at), ...inserted, ...lines.slice(at + 1)]
    next = joinRow(composed)
  }
  if (next === row) return 'unchanged'
  rows[index] = next
  if (!await replaceDocument(documentPath, rows.join(''))) return 'missing'
  return 'written'
}

/** One settings form descriptor, as the host reports it. */
interface SettingsDescriptor {
  ns: string
  value?: unknown
  revision?: number
}

/** A non-blank string. */
function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** Read a value as a plain record. */
function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined
}

/**
 * The live section inside a settings-form value.
 *
 * The host projects a row's volatile schema into a form-shaped object, so a
 * descriptor's `value` wraps the live section as `{ live: {...} }`; the plugin's
 * own RPC returns the bare section. Both shapes are accepted so the user-set
 * guard and the post-write read-back do not go blind when the seam is the form.
 * @param value - a bare live section or a whole form value.
 * @returns the live section, when one is present.
 */
export function liveSectionOf(value: unknown): Record<string, unknown> | undefined {
  const outer = asRecord(value)
  if (outer === undefined) return undefined
  const inner = asRecord(outer.live)
  return inner ?? outer
}

/**
 * The distillation chain a settings section currently carries.
 *
 * Accepts the chain form and the legacy provider/model pair, so a user who set
 * the old two fields is still recognised as user intent.
 * @param section - the `live` section (or a whole settings view) to read.
 * @returns The chain entries; empty when nothing is set.
 */
export function chainOf(section: unknown): readonly DistillChainEntry[] {
  const live = liveSectionOf(section)
  if (live === undefined) return []
  const chain = live.distillChain
  // An empty chain is the default placeholder carried alongside the legacy pair;
  // only a non-empty chain overrides the legacy provider/model fields.
  if (Array.isArray(chain) && chain.length > 0) {
    const entries: DistillChainEntry[] = []
    for (const item of chain) {
      const entry = asRecord(item)
      const provider = text(entry?.provider)
      const model = text(entry?.model)
      if (provider === '' || model === '') continue
      const effort = text(entry?.reasoningEffort)
      entries.push(effort === '' ? { provider, model } : { provider, model, reasoningEffort: effort })
    }
    return entries
  }
  const provider = text(live.distillProvider)
  const model = text(live.distillModel)
  return provider === '' || model === '' ? [] : [{ provider, model }]
}

/** What one memory row's config decides, kept pure for the unit tests. */
export interface PrimeMemoryPlan {
  /** The config to install (unchanged when `changed` is false). */
  readonly config: Record<string, unknown>
  /** Whether the config differs from the input. */
  readonly changed: boolean
  /** The `provider/model` written on this pass. */
  readonly route?: string | undefined
  /** Why nothing was written. */
  readonly skipped?: PrimeMemoryRouteSkip | undefined
}

/**
 * Decide the route config one memory row would run with from its config alone.
 *
 * Kept for the settings-free path (a profile that pins `config.llm.*`): the
 * runtime path writes the settings section instead, because the plugin reads its
 * config only at init.
 * @param config - the row's current config (any JSON-ish value).
 * @param route - this plugin's distillation route; an incomplete pair counts as unset.
 * @param adoptedRoute - a `provider/model` this adapter wrote on an earlier pass.
 * @returns The config to install, whether it changed, and what was applied.
 */
export function planPrimeMemoryRoute(
  config: unknown,
  route: CapabilityRoute | undefined,
  adoptedRoute?: string,
): PrimeMemoryPlan {
  const base = asRecord(config)
  if (base === undefined) return { config: {}, changed: false, skipped: 'no-route' }
  const llm = asRecord(base.llm) ?? {}
  const declaredProvider = text(llm.provider)
  const declaredModel = text(llm.model)
  const declaredRoute = declaredProvider !== '' && declaredModel !== '' ? `${declaredProvider}/${declaredModel}` : undefined
  const ours = declaredRoute !== undefined && adoptedRoute !== undefined && declaredRoute === adoptedRoute
  if (!ours && (declaredProvider !== '' || declaredModel !== '')) {
    return { config: base, changed: false, skipped: 'user-set' }
  }
  const provider = text(route?.provider)
  const model = text(route?.model)
  if (provider === '' || model === '') return { config: base, changed: false, skipped: 'no-route' }
  return { config: { ...base, llm: { ...llm, provider, model } }, changed: true, route: `${provider}/${model}` }
}

/** What the adapter needs from the loader. */
interface Loader {
  entries?(): Iterable<Entry>
}

/** What this adapter needs from the host web server, to reach the plugin's own RPC. */
interface WebServerLike {
  port?: number
  address?: { port?: number }
}

/** The endpoint the memory plugin registers for its own runtime settings writes. */
const MEMORY_RPC_PATH = '/dsh-memory/rpc/settings-set'

/**
 * Whether the memory row's live section already carries exactly our route.
 *
 * The RPC write path persists the live section to the profile document on every
 * call, and a document change reloads the composition — so pushing an unchanged
 * route re-triggers this adapter forever (a ~6 s recompose loop, observed with
 * `dsh-prime-memory@0.26.10`). Comparing first is what makes the push idempotent
 * across reloads. The reasoning effort compares on both the global field and
 * every layer entry; the plugin's schema defaults both to `''` (auto).
 *
 * @param value - the memory row's live settings object, as the forms describe it.
 * @param provider - route provider to compare against.
 * @param model - route model to compare against.
 * @param effort - route reasoning effort to compare against; undefined means auto.
 * @returns true when a push would change nothing.
 */
export function memoryLiveMatchesRoute(value: unknown, provider: string, model: string, effort?: string): boolean {
  const outer = value === null || typeof value !== 'object' ? undefined : (value as Record<string, unknown>)
  if (outer === undefined) return false
  // The forms descriptor hands back either the live section itself or the whole
  // row config (`{ llm, live }`); accept both, or the idempotence guard never
  // matches and every activation re-pushes (a rewrite/reload loop).
  const inner = outer.live
  const live = (inner !== null && typeof inner === 'object' ? inner : outer) as Record<string, unknown>
  if (live.distillProvider !== provider || live.distillModel !== model) return false
  const wanted = effort ?? ''
  const liveEffort = typeof live.reasoningEffort === 'string' ? live.reasoningEffort : ''
  if (liveEffort !== wanted) return false
  const chain = live.distillChain
  if (Array.isArray(chain) && chain.length !== 0) return false
  const layers = live.distillLayerChains
  if (layers === null || typeof layers !== 'object') return false
  for (const key of ['l1', 'l2', 'l3']) {
    const layer = (layers as Record<string, unknown>)[key]
    if (!Array.isArray(layer) || layer.length !== 1) return false
    const first = layer[0] as Record<string, unknown> | undefined
    if (first === undefined || first.provider !== provider || first.model !== model) return false
    const firstEffort = typeof first.reasoningEffort === 'string' ? first.reasoningEffort : ''
    if (firstEffort !== wanted) return false
  }
  return true
}

/**
 * Hand the route to the memory plugin through the RPC it registers for its own
 * settings page.
 *
 * This endpoint is the plugin's own documented runtime write path. A host may
 * reject cookie-less loopback calls (401/403), so the outcome distinguishes an
 * authentication refusal from an absent endpoint; the caller then falls back to
 * the host settings form instead of treating both as "plugin not installed".
 */
/**
 * Deadline for one loopback RPC.
 *
 * The whole retry budget is built on "a failed call returns": a loopback
 * handler that accepts the socket and never answers would otherwise hang the
 * pump forever, and with it every later replay and the static-pin fallback.
 */
export const MEMORY_RPC_TIMEOUT_MS = 4_000

export async function pushMemoryRoute(
  ctx: Context,
  route: { provider: string; model: string; reasoningEffort?: string },
): Promise<'pushed' | 'absent' | 'unauthorized' | 'rejected'> {
  const server = ctx.get('webServer', false) as WebServerLike | undefined
  const port = server?.port ?? server?.address?.port
  if (typeof port !== 'number' || port <= 0) return 'absent'
  try {
    const response = await fetch(`http://127.0.0.1:${port}${MEMORY_RPC_PATH}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(memoryRouteLivePatch(route)),
      signal: AbortSignal.timeout(MEMORY_RPC_TIMEOUT_MS),
    })
    if (response.status === 401 || response.status === 403) return 'unauthorized'
    if (response.status === 404 || response.status === 405) return 'absent'
    return response.ok ? 'pushed' : 'rejected'
  } catch {
    return 'absent'
  }
}

/** The endpoint the memory plugin registers for its own runtime settings reads. */
const MEMORY_RPC_GET_PATH = '/dsh-memory/rpc/settings-get'

/** Why one read of the memory plugin's live settings failed. */
export type MemoryLiveFailure = 'unauthorized' | 'absent' | 'unreachable'

/** The result of probing the memory plugin's runtime settings RPC. */
export type MemoryLiveProbe =
  | { readonly ok: true; readonly settings: unknown }
  | { readonly ok: false; readonly failure: MemoryLiveFailure }

/**
 * Read the memory plugin's live settings through the RPC its panel posts to.
 *
 * The probe separates auth refusal from absence/unavailability so the caller can
 * keep a precise status and try the host settings form. A 200 with no settings
 * payload is not a successful read.
 * @param ctx - this row's context; the host web server supplies the port.
 * @returns The live settings, or the classified failure.
 */
export async function readMemoryLive(ctx: Context): Promise<MemoryLiveProbe> {
  const server = ctx.get('webServer', false) as WebServerLike | undefined
  const port = server?.port ?? server?.address?.port
  if (typeof port !== 'number' || port <= 0) return { ok: false, failure: 'absent' }
  try {
    const response = await fetch(`http://127.0.0.1:${port}${MEMORY_RPC_GET_PATH}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ method: 'settings-get' }),
      signal: AbortSignal.timeout(MEMORY_RPC_TIMEOUT_MS),
    })
    if (response.status === 401 || response.status === 403) return { ok: false, failure: 'unauthorized' }
    if (response.status === 404 || response.status === 405) return { ok: false, failure: 'absent' }
    if (!response.ok) return { ok: false, failure: 'unreachable' }
    const body = await response.json() as { ok?: unknown; value?: { settings?: unknown }; error?: { code?: unknown } } | undefined
    if (body?.ok === false) {
      const code = typeof body.error?.code === 'string' ? body.error.code : ''
      return { ok: false, failure: code === 'forbidden' || code === 'unauthorized' ? 'unauthorized' : 'unreachable' }
    }
    if (body?.value?.settings === undefined) return { ok: false, failure: 'unreachable' }
    return { ok: true, settings: body.value.settings }
  } catch {
    return { ok: false, failure: 'unreachable' }
  }
}

/** The `settings` service the memory plugin itself writes through. */
function formsOf(ctx: Context): SettingsForms | undefined {
  try {
    return ctx.get('settings', false) as SettingsForms | undefined
  } catch {
    return undefined
  }
}

/**
 * Live attempts to spend before falling back to the static pin.
 *
 * Kept at half the retry budget: the pin suppresses every live form, so it must
 * not fire while the extended live window still has a realistic chance.
 */
const PIN_AFTER_ATTEMPTS = 8

/**
 * Install the adapter for the whole profile.
 *
 * Writes the memory plugin's own `live` section on activation, on every
 * `loader/patch-context`, on `loader/entry-init`, once more after a short delay
 * (a bundle-inserted row is often composed after this one), and again whenever
 * this plugin's settings change.
 * @param ctx - this row's context.
 * @param loader - the loader service, when present.
 * @param routeOf - resolves this plugin's distillation route for one settings snapshot.
 * @returns The disposer and a replay hook.
 */
export interface PrimeMemoryCompatOptions {
  /**
   * Consume one explicit user decision (a dialog group switch that named a memory
   * route). While it is pending, a chain the user set earlier may be replaced:
   * the new decision outranks the previous one. Background passes keep the
   * original "user-set stays" guard, so a plugin restart never rewrites a route
   * the user pinned by hand.
   */
  takeUserDirected?: () => boolean
}

export function installPrimeMemoryCompat(
  ctx: Context,
  loader: Loader | undefined,
  routeOf: () => MemoryRoute | undefined,
  options: PrimeMemoryCompatOptions = {},
): { dispose: () => void; replay: () => boolean } {
  /** The route this adapter wrote last, so it may replace its own value only. */
  let adoptedRoute: string | undefined
  let pending: Promise<void> | undefined
  let running: Promise<void> | undefined
  let rerunRequested = false
  let disposed = false
  let attempt = 0
  // The pump is created in the install context, outside any HMR transaction.
  // Timers created from event handlers inherit the host's AsyncLocalStorage
  // transaction marker, so even a delayed `forms.update` from there would still
  // be rejected as nested. Replays and retries therefore only raise flags and
  // let this root-context interval do the work.
  let replayRequested = false
  let retryAt = 0
  let pump: ReturnType<typeof setInterval> | undefined

  const primeMemoryEntry = (): Entry | undefined => {
    for (const entry of loader?.entries?.() ?? []) if (isPrimeMemoryRow(entry)) return entry
    return undefined
  }
  const memoryRowPresent = (): boolean => primeMemoryEntry() !== undefined

  /** The live section the memory plugin registered, read back through the host. */
  const sectionOf = (forms: SettingsForms): SettingsDescriptor | undefined => {
    try {
      return (forms.describe?.({ redactSecrets: true }) ?? []).find((item) => item.ns === MEMORY_ENTRY_ID)
    } catch {
      return undefined
    }
  }

  const scheduleRetry = (): void => {
    // The budget covers slow boots: a heavy composition (plugins with network
    // probes, worker startup) can register the memory plugin's RPC minutes
    // after this row activates. Each attempt is one cheap failed request on an
    // unref'd pump tick, and the compare-before-write invariant keeps retries
    // from amplifying writes.
    if (attempt >= 16) return
    const delay = Math.min(10_000, 200 * 2 ** attempt)
    attempt += 1
    retryAt = Date.now() + delay
  }

  /**
   * Last resort for a host whose live seams never accept the route.
   *
   * Writing the static pin disables every live form (`pinned` in `effectiveCfg`), so it must
   * not happen while the live attempts still have a chance: a pin written on a slow start is
   * what kept overriding later pushes. It therefore waits for the retry budget to run out.
   *
   * @param forms - the settings service describing the memory row.
   * @param provider - route provider to pin.
   * @param model - route model to pin.
   * @param wanted - `provider/model`, for the log line.
   */
  const pinAsFallback = async (
    forms: SettingsForms,
    provider: string,
    model: string,
    wanted: string,
  ): Promise<void> => {
    if (attempt < PIN_AFTER_ATTEMPTS) {
      scheduleRetry()
      return
    }
    const documentPath = forms.documentPath
    if (typeof documentPath !== 'string' || documentPath === '') return
    try {
      if ((await writeStaticPin(documentPath, provider, model)) === 'written')
        ctx.logger.info(`model-switch: pinned the dsh-prime-memory distillation route to ${wanted} after ${attempt} live attempts (applies from the next start)`)
    } catch (cause: unknown) {
      ctx.logger.warn(`model-switch: could not pin the dsh-prime-memory route (${String(cause)})`)
    }
  }

  /**
   * Drop a pin left over from an earlier release.
   *
   * A static `llm.provider/model` pin sets `pinned`, which makes the plugin's
   * `effectiveCfg` ignore the chain *and* the live pair, so the live route decides
   * nothing on that host until the pin is gone.
   *
   * Only the pin naming this adapter's own route is removed: a `llm:` block the
   * human wrote on the same row must survive a release that never owned it.
   * @param forms - the settings seam, when this host exposes it.
   * @param provider - the confirmed provider.
   * @param model - the confirmed model.
   */
  const clearStalePin = async (forms: SettingsForms | undefined, provider: string, model: string): Promise<void> => {
    const pinnedDocument = forms?.documentPath
    if (typeof pinnedDocument !== 'string' || pinnedDocument === '') return
    try {
      const outcome = await clearStaticPin(pinnedDocument, { provider, model })
      if (outcome === 'cleared')
        ctx.logger.info('model-switch: removed the stale dsh-prime-memory static pin; the live route decides now')
      else if (outcome === 'foreign')
        ctx.logger.info('model-switch: the dsh-prime-memory row carries an `llm:` pin this adapter did not write; leaving it in place')
    } catch (cause: unknown) {
      ctx.logger.warn(`model-switch: could not clear the dsh-prime-memory static pin (${String(cause)})`)
    }
  }

  /**
   * Accept one confirmed route write and drop any leftover static pin.
   * @param forms - the settings service, when present (it knows the profile document path).
   * @param provider - the confirmed provider.
   * @param model - the confirmed model.
   */
  const markInstalled = async (forms: SettingsForms | undefined, provider: string, model: string): Promise<void> => {
    const wanted = `${provider}/${model}`
    adoptedRoute = wanted
    attempt = 0
    primeMemoryCompatStatus.installed = true
    primeMemoryCompatStatus.route = wanted
    delete primeMemoryCompatStatus.routeSkipped
    await clearStalePin(forms, provider, model)
  }

  /**
   * Whether a section names a route the user set, rather than one this adapter
   * wrote earlier. A chain this adapter adopted in an earlier pass looks identical
   * after a reload, so the comparison includes our adopted route.
   * @param section - a bare live section or the form value carrying it.
   * @param wanted - the route this pass wants to install.
   * @returns true when the section belongs to the user and must be left alone.
   */
  const userSetIn = (section: unknown, wanted: string): boolean => {
    const declared = chainOf(section)
    const declaredRoute = declared.length > 0 ? `${text(declared[0]?.provider)}/${text(declared[0]?.model)}` : ''
    return declaredRoute !== '' && declaredRoute !== wanted && declaredRoute !== adoptedRoute
  }

  /**
   * One reconciliation pass.
   *
   * Primary seam: the memory plugin's own runtime RPC (`settings-get` / `settings-set`).
   * A cookie-less loopback call may be refused with 401/403 on authenticated hosts;
   * that is not proof the plugin is absent. When the RPC cannot read or write, the
   * host settings form is the second live seam: `live` is a volatile section, so
   * `forms.update` commits into the running reference (loader/volatile-update)
   * without a restart. Only when both live seams fail do we fall back to a static pin.
   */
  const reconcile = async (): Promise<void> => {
    // One pass per explicit decision: a decision that is not consumed here would
    // otherwise let a later background pass rewrite the same route again.
    const userDirected = options.takeUserDirected?.() === true
    if (!memoryRowPresent()) {
      primeMemoryCompatStatus.routeSkipped = 'no-row'
      return
    }
    const route = routeOf()
    const provider = text(route?.provider)
    const model = text(route?.model)
    const effort = text(route?.reasoningEffort)
    if (provider === '' || model === '') {
      primeMemoryCompatStatus.routeSkipped = 'no-route'
      return
    }
    const wanted = `${provider}/${model}`
    const forms = formsOf(ctx)
    const nextRoute = { provider, model, ...(effort === '' ? {} : { reasoningEffort: effort }) }
    // Why the RPC probe/push did not confirm a write; kept so a failed form
    // fallback reports the most concrete reason instead of a generic error.
    let failure: PrimeMemoryRouteSkip | undefined
    const probe = await readMemoryLive(ctx)
    if (probe.ok) {
      const live = probe.settings
      if (memoryLiveMatchesRoute(live, provider, model, effort)) {
        await markInstalled(forms, provider, model)
        return
      }
      // A chain the user set themselves stays; a chain this adapter wrote on an
      // earlier pass does not.
      if (!userDirected && userSetIn(live, wanted)) {
        primeMemoryCompatStatus.routeSkipped = 'user-set'
        primeMemoryCompatStatus.route = undefined
        return
      }
      const pushed = await pushMemoryRoute(ctx, nextRoute)
      if (pushed === 'pushed') {
        // A 200 is not proof of a write: read back through the same seam.
        const after = await readMemoryLive(ctx)
        if (after.ok && memoryLiveMatchesRoute(after.settings, provider, model, effort)) {
          await markInstalled(forms, provider, model)
          return
        }
        failure = !after.ok && after.failure === 'unauthorized'
          ? 'live-unauthorized'
          : !after.ok && after.failure === 'absent' ? 'live-absent' : 'live-rejected'
      } else if (pushed === 'unauthorized') {
        failure = 'live-unauthorized'
      } else if (pushed === 'absent') {
        failure = 'live-absent'
      } else {
        failure = 'live-rejected'
      }
    } else {
      failure = probe.failure === 'unauthorized'
        ? 'live-unauthorized'
        : probe.failure === 'absent' ? 'live-absent' : 'live-unavailable'
    }
    // Live RPC was unavailable/refused or did not persist. The host `settings`
    // form is still a live seam: `live` is volatile, so update commits into the
    // running plugin's reference and broadcasts loader/volatile-update.
    if (forms === undefined || forms.update === undefined || forms.describe === undefined) {
      primeMemoryCompatStatus.routeSkipped = failure ?? 'live-unavailable'
      scheduleRetry()
      return
    }
    const section = sectionOf(forms)
    const sectionLive = section === undefined ? undefined : liveSectionOf(section.value)
    if (section === undefined || sectionLive === undefined) {
      primeMemoryCompatStatus.routeSkipped = failure ?? 'live-unavailable'
      await pinAsFallback(forms, provider, model, wanted)
      return
    }
    // When the RPC never gave us a readable live section, the form value is the
    // only live state we can see: enforce the user-intent guard and keep the
    // write idempotent if it already carries our route.
    if (!probe.ok) {
      if (!userDirected && userSetIn(sectionLive, wanted)) {
        primeMemoryCompatStatus.routeSkipped = 'user-set'
        primeMemoryCompatStatus.route = undefined
        return
      }
      if (memoryLiveMatchesRoute(section.value, provider, model, effort)) {
        await markInstalled(forms, provider, model)
        return
      }
    }
    pending = forms.update(MEMORY_ENTRY_ID, { live: memoryRouteLivePatch(nextRoute) }, section.revision)
      .then(async () => {
        const applied = sectionOf(forms)
        if (applied !== undefined && memoryLiveMatchesRoute(applied.value, provider, model, effort)) {
          ctx.logger.info(`model-switch: wrote the dsh-prime-memory distillation route to ${wanted} through the settings form (live RPC: ${failure ?? 'unused'})`)
          await markInstalled(forms, provider, model)
          return
        }
        primeMemoryCompatStatus.routeSkipped = 'live-rejected'
        await pinAsFallback(forms, provider, model, wanted)
      })
      .catch(async (cause: unknown) => {
        // A settings-triggered replay can begin inside the host's HMR/config
        // transaction; writing the settings form from there is rejected with
        // "HMR transactions cannot be nested". Treat it as transient: retry on
        // the normal backoff instead of surfacing a false rejection or pinning.
        if (cause instanceof Error && /HMR transactions cannot be nested/.test(cause.message)) {
          scheduleRetry()
          return
        }
        primeMemoryCompatStatus.routeSkipped = failure ?? 'live-rejected'
        ctx.logger.warn(`model-switch: could not write the dsh-prime-memory distillation route (${String(cause)})`)
        await pinAsFallback(forms, provider, model, wanted)
      })
      .finally(() => { pending = undefined })
    return pending
  }

  /**
   * Serialize reconciliation: boot emits several loader events in quick
   * succession, and two overlapping form writes race on the same revision.
   * A request that arrives while one pass is running sets a single rerun flag,
   * so the final settings snapshot is applied after the current pass settles.
   */
  const run = (): Promise<void> => {
    if (disposed) return Promise.resolve()
    if (running !== undefined) { rerunRequested = true; return running }
    // `reconcile` reaches the loader and the settings service, and either can throw.
    // The pump below is its only caller, so an unhandled rejection here would surface
    // at host level instead of leaving a recorded skip for this adapter.
    const handle: { current?: Promise<void> } = {}
    handle.current = reconcile()
      .catch((cause: unknown) => {
        primeMemoryCompatStatus.routeSkipped = primeMemoryCompatStatus.routeSkipped ?? 'reconcile-failed'
        ctx.logger.warn(`model-switch: could not reconcile the dsh-prime-memory route (${String(cause)})`)
      })
      .finally(() => {
        if (running !== handle.current) return
        running = undefined
        if (!disposed && rerunRequested) { rerunRequested = false; void run() }
      })
    running = handle.current
    return handle.current
  }

  const replay = (): boolean => {
    primeMemoryCompatStatus.replays += 1
    replayRequested = true
    return true
  }

  pump = setInterval(() => {
    if (disposed) return
    if (replayRequested) { replayRequested = false; retryAt = 0; void run(); return }
    if (retryAt !== 0 && Date.now() >= retryAt) { retryAt = 0; void run() }
  }, 20)
  pump.unref?.()

  void run()

  // `loader/patch-context` is a waterfall. Loaders 1.1+ call `(entry, next)`
  // with `this` unset; the older `this`-bound entry shape is still accepted so
  // a 1.0.x Host keeps working. Returning `next()` is what lets the loader
  // refresh this entry's context and apply its config.
  const offPatch = ctx.on('loader/patch-context', function (this: unknown, first: unknown, second?: unknown): void | Promise<void> {
    const nextFn = (typeof first === 'function' ? first : second) as (() => void | Promise<void>) | undefined
    const candidate = typeof first === 'function' ? this : first
    if (isPrimeMemoryRow(candidate as Entry | undefined)) void run()
    return nextFn === undefined ? undefined : nextFn()
  })
  // `loader/entry-init` is an emit: the entry is the argument (older loaders
  // bound it to `this` instead), so prefer the argument and keep that fallback.
  const offInit = ctx.on('loader/entry-init', function (this: unknown, first?: unknown) {
    const candidate = (first ?? this) as Entry | undefined
    if (candidate !== undefined && isPrimeMemoryRow(candidate)) void run()
  })
  const offService = ctx.on('internal/service', (name: unknown) => {
    if (name === 'settings') void run()
  })
  const lateSweep = setTimeout(() => { void run() }, 1_500)
  return {
    dispose: () => {
      disposed = true
      offPatch()
      offInit()
      offService()
      clearTimeout(lateSweep)
      if (pump !== undefined) clearInterval(pump)
    },
    replay,
  }
}

/**
 * Row entry point: adapt the memory plugin on activation and on remount.
 * @param ctx - this row's context.
 */
export function apply(ctx: Context): void {
  // Optional dependencies on purpose: a hard inject on this row leaves it pending
  // whenever a provider row is absent, and a pending row blocks every row composed
  // after it. A scoped ctx.inject waits without blocking the row — and unlike a
  // bare ctx.get it resolves: a service is visible only inside a scope that
  // depends on it. Both services are needed: the provider supplies the route, and
  // the web server is how the plugin's own runtime write path is reached (with a
  // plain ctx.get the push silently fell back to a document write that the running
  // plugin only reads on the next start).
  ctx.inject(['modelSwitch'], (withProvider: Context) => {
    withProvider.inject(['webServer'], (scope: Context) => scope.effect(() => {
      const runtime = scope.modelSwitch
      const loader = scope.get('loader', false) as Loader | undefined
      const routeOf = (): MemoryRoute | undefined => {
        // The dialog group switch records the session it happened in; without one
        // the deployment default provider keys the route, exactly as before.
        const target = memoryRouteTargetOf()
        const fallback = deploymentDefaultProviderOf(loader)
        const provider = target === undefined || target.provider === '' ? fallback : target.provider
        const settings = runtime.currentSettings()
        // An explicit switch names its group: that outranks the stored session
        // state, which the client writes separately and may not have reached here
        // yet. Without a target the deployment default keys the route, as before.
        if (target !== undefined) return memoryRouteForGroup(settings, target.groupId, provider)
        return memoryRouteOf(settings, provider)
      }
      const adapter = installPrimeMemoryCompat(scope, loader, routeOf, { takeUserDirected: () => takeMemoryRouteDecision() })
      const off = scope.on('model-switch/settings-update', () => {
        if (adapter.replay()) scope.logger.info('model-switch: re-applied the dsh-prime-memory distillation route after a settings change')
      })
      // A group switch in a dialog is not a settings change of this plugin: it
      // writes the session's group through its own RPC, so the adapter has to be
      // told separately or the route would only move on the next restart.
      const offTarget = scope.on('model-switch/memory-route-target', () => {
        if (adapter.replay()) scope.logger.info('model-switch: re-applied the dsh-prime-memory distillation route after a session group switch')
      })
      return () => { off(); offTarget(); adapter.dispose() }
    }, 'model-switch: keep the dsh-prime-memory route aligned with the settings'))
  })
}
