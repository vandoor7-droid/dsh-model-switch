/**
 * Version-adaptive delegation to the official auxiliary-model plane.
 *
 * DSH 0.4.0-alpha.1 added `ctx.auxiliaryModel`: plugins declare a task
 * (`session-title`, `auto-review`, `timeline-report`, `translation`) and the
 * official service resolves the route from the shared `auxiliary-model` row
 * plus one `auxiliary-model-<task>` preference row.
 *
 * The official plane already owns those three tasks we used to take over, so
 * ownership has to be single: on a host that exposes the service we withdraw
 * completely (no provider registration, no stream rewrite, no settings card)
 * and hand the legacy choices over to the official preference rows once. On an
 * older host the service is absent and nothing changes.
 */

import type { Context } from '@deepseek-ai/cordis'
import { delegationPlane } from './delegation-state.js'

/** Tasks we withdraw from once the official plane covers them. */
export const DELEGATED_TASKS = ['session-title', 'auto-review', 'timeline-report'] as const

/** One decision, recomputed whenever the settings or the host change. */
export type AuxiliaryDelegationState = 'official' | 'plugin'

/** The slice of the official service this module reads. */
export interface AuxiliaryTaskList {
  list(): readonly { readonly id?: string }[]
}

/** Operator override; `auto` is the default and the only normal setting. */
export type AuxiliaryDelegationOverride = 'auto' | 'official' | 'plugin'

/** Live status for diagnostics and the settings surface. */
export const auxiliaryDelegationStatus = {
  state: 'plugin' as AuxiliaryDelegationState,
  override: 'auto' as AuxiliaryDelegationOverride,
  tasks: [] as string[],
  missing: [] as string[],
  migratedAt: null as string | null,
  /** Set the first time the delegation hook sees the service, for diagnosis. */
  hookAt: null as string | null,
  /** Official settings namespaces already written, so each task migrates once. */
  migrated: [] as string[],
  migrationFailed: null as string | null,
  probe: null as null | { found: boolean; isObject: boolean; listType: string; taskCount: number | null; error: string | null },
}

/** Reset the module state; used by tests and by a settings reload. */
export function resetAuxiliaryDelegationStatus(): void {
  auxiliaryDelegationStatus.state = 'plugin'
  auxiliaryDelegationStatus.override = 'auto'
  auxiliaryDelegationStatus.tasks = []
  auxiliaryDelegationStatus.missing = []
  auxiliaryDelegationStatus.migratedAt = null
  auxiliaryDelegationStatus.hookAt = null
  auxiliaryDelegationStatus.migrated = []
  auxiliaryDelegationStatus.migrationFailed = null
}

/**
 * Read the official service when the host provides one.
 * @param get - the Cordis context lookup, called with `strict: false`.
 * @returns the service, or undefined on hosts without the seam.
 */
export function auxiliaryServiceOf(get: (name: string, strict: false) => unknown): AuxiliaryTaskList | undefined {
  const probe = { found: false, isObject: false, listType: 'absent', taskCount: null as number | null, error: null as string | null }
  auxiliaryDelegationStatus.probe = probe
  let candidate: unknown
  try {
    candidate = get('auxiliaryModel', false)
  } catch (error) {
    probe.error = String((error as { message?: unknown } | undefined)?.message ?? error).slice(0, 120)
    return undefined
  }
  probe.found = candidate !== undefined && candidate !== null
  if (!probe.found) return undefined
  probe.isObject = typeof candidate === 'object'
  const list = (candidate as { list?: unknown }).list
  probe.listType = typeof list
  if (typeof list !== 'function') return undefined
  try {
    const rows = (list as () => unknown).call(candidate)
    probe.taskCount = Array.isArray(rows) ? rows.length : null
  } catch (error) {
    probe.error = String((error as { message?: unknown } | undefined)?.message ?? error).slice(0, 120)
  }
  return candidate as AuxiliaryTaskList
}

/**
 * Read the declared task ids without contacting any provider.
 * @param service - the official service.
 * @returns declared ids; an unreadable list reads as empty.
 */
export function declaredTasksOf(service: AuxiliaryTaskList): string[] {
  try {
    const rows = service.list()
    if (!Array.isArray(rows)) return []
    return rows.map(row => (typeof row?.id === 'string' ? row.id : '')).filter(id => id !== '')
  } catch {
    return []
  }
}

/**
 * Decide who owns the three tasks.
 *
 * `auto` requires the service AND all three task declarations: a host that
 * `auto` withdraws as soon as the service exists. The task declarations are
 * NOT a usable condition: the shipped slot rows only register preferences
 * (`registerPreference(id.slice(16))`) and never declare a task themselves, so
 * on a base+web profile `list()` stays empty while the official naming chain
 * works. Requiring declarations would keep the plugin plane forever — and that
 * plane already fails on this host. Declarations are diagnostic only.
 * @param service - the official service, or undefined.
 * @param override - operator override from settings.
 * @returns the state plus what the official plane is missing.
 */
export function delegationStateOf(
  service: AuxiliaryTaskList | undefined,
  override: AuxiliaryDelegationOverride = 'auto',
): { state: AuxiliaryDelegationState; tasks: string[]; missing: string[] } {
  const tasks = service === undefined ? [] : declaredTasksOf(service)
  const missing = DELEGATED_TASKS.filter(task => !tasks.includes(task))
  if (override === 'plugin') return { state: 'plugin', tasks, missing }
  if (override === 'official') return { state: 'official', tasks, missing }
  return { state: service !== undefined ? 'official' : 'plugin', tasks, missing }
}

/** One official preference row to write during the one-time migration. */
export interface AuxiliaryMigrationWrite {
  /** Settings namespace, i.e. the official `auxiliary-model-<task>` row id. */
  readonly ns: string
  /** The live value: a pinned pair plus an optional effort, or another official field. */
  readonly value: Record<string, unknown>
}

/** The legacy plugin settings the migration reads. */
export interface LegacyAuxiliaryValues {
  readonly titleProvider?: string | undefined
  readonly titleModel?: string | undefined
  readonly titleReasoningEffort?: string | undefined
  readonly autoReviewProvider?: string | undefined
  readonly autoReviewModel?: string | undefined
  readonly autoReviewReasoningEffort?: string | undefined
  readonly timelineReportProvider?: string | undefined
  readonly timelineReportModel?: string | undefined
  readonly timelineReportReasoningEffort?: string | undefined
}

const pairOf = (provider: string | undefined, model: string | undefined) => {
  const p = typeof provider === 'string' ? provider.trim() : ''
  const m = typeof model === 'string' ? model.trim() : ''
  return p === '' || m === '' ? undefined : { provider: p, model: m }
}

const effortOf = (effort: string | undefined) => {
  const value = typeof effort === 'string' ? effort.trim() : ''
  return value === '' ? undefined : value
}

/**
 * Turn the legacy per-task choices into official preference writes.
 *
 * Only explicit plugin-level pins migrate: a task that followed the deployment
 * default keeps following the official default, which is the same idea in the
 * official vocabulary.
 * @param settings - current Model Switch settings.
 * @returns one write per task that had an explicit pin.
 */
export function migrationWritesOf(settings: LegacyAuxiliaryValues): AuxiliaryMigrationWrite[] {
  const writes: AuxiliaryMigrationWrite[] = []
  const add = (task: string, provider?: string, model?: string, effort?: string) => {
    const pair = pairOf(provider, model)
    if (pair === undefined) return
    const reasoningEffort = effortOf(effort)
    writes.push({ ns: 'auxiliary-model-' + task, value: reasoningEffort === undefined ? { model: pair } : { model: pair, reasoningEffort } })
  }
  add('session-title', settings.titleProvider, settings.titleModel, settings.titleReasoningEffort)
  add('auto-review', settings.autoReviewProvider, settings.autoReviewModel, settings.autoReviewReasoningEffort)
  add('timeline-report', settings.timelineReportProvider, settings.timelineReportModel, settings.timelineReportReasoningEffort)
  return writes
}

/** The write function the host exposes for one settings namespace. */
export type AuxiliarySettingsUpdate = (ns: string, value: unknown) => Promise<void>

/**
 * Write the migrated choices once and record the outcome.
 *
 * A failure never blocks the host: the tasks simply keep the official defaults
 * and the status carries the reason so the surface can say so once.
 * @param writes - the rows to write.
 * @param update - the host settings writer.
 * @returns true when every write succeeded.
 */
export async function applyMigration(
  writes: readonly AuxiliaryMigrationWrite[],
  update: AuxiliarySettingsUpdate,
): Promise<boolean> {
  if (writes.length === 0) return true
  try {
    for (const write of writes) {
      // Per namespace, not per run: each withdrawing row migrates its own task, and
      // a single global marker would let the first row starve the other two.
      if (auxiliaryDelegationStatus.migrated.includes(write.ns)) continue
      await update(write.ns, write.value)
      auxiliaryDelegationStatus.migrated.push(write.ns)
    }
    auxiliaryDelegationStatus.migratedAt = new Date().toISOString()
    auxiliaryDelegationStatus.migrationFailed = null
    return true
  } catch (error) {
    auxiliaryDelegationStatus.migrationFailed = String((error as { message?: unknown } | undefined)?.message ?? error).slice(0, 200)
    return false
  }
}

/** The settings-form face the migration writes through. */
interface SettingsFace {
  update?(name: string, patch: unknown): Promise<void>
}

/**
 * Hand one task's legacy pin over to the official preference row, at most once.
 *
 * Called from the withdrawing row itself, so each row only migrates its own
 * task. A host without the settings face, or a read that yields no pin, simply
 * leaves the official default in place: withdrawal must never fail because the
 * migration could not run.
 * @param ctx - the withdrawing row's context.
 * @param values - that row's legacy pin.
 */
/**
 * Hand the timeline report output budget to the official row.
 *
 * The official \`@deepseek-ai/dsh-timeline\` row owns \`reportMaxTokens\` in its own
 * settings namespace, so a budget the operator set here would otherwise be lost
 * and reports would silently shrink to the official default.
 * @param ctx - the withdrawing row's context.
 * @param maxTokens - the budget this plugin was applying.
 */
export function migrateTimelineBudget(ctx: Context, maxTokens: number): void {
  if (!Number.isFinite(maxTokens) || maxTokens <= 0) return
  const face = settingsFaceOf(ctx)
  if (face === undefined) return
  void applyMigration([{ ns: 'timeline', value: { reportMaxTokens: Math.trunc(maxTokens) } }], (ns, value) => face.update!(ns, value))
}

/** The settings face, or undefined when this host does not expose it. */
function settingsFaceOf(ctx: Context): SettingsFace | undefined {
  let face: SettingsFace | undefined
  try {
    face = (ctx as unknown as { get: (name: string, strict: false) => unknown }).get('settings', false) as SettingsFace | undefined
  } catch {
    return undefined
  }
  return typeof face?.update === 'function' ? face : undefined
}

export function migratePinFor(ctx: Context, values: LegacyAuxiliaryValues): void {
  const writes = migrationWritesOf(values)
  if (writes.length === 0) return
  let face: SettingsFace | undefined
  try {
    face = (ctx as unknown as { get: (name: string, strict: false) => unknown }).get('settings', false) as SettingsFace | undefined
  } catch {
    return
  }
  const update = face?.update
  if (typeof update !== 'function') return
  void applyMigration(writes, (ns, value) => update.call(face, ns, value))
}

/**
 * Record one decision for diagnostics and for the settings surface.
 * @param decision - the state plus what is missing.
 */
export function noteDelegation(decision: { state: AuxiliaryDelegationState; tasks: string[]; missing: string[] }): void {
  auxiliaryDelegationStatus.state = decision.state
  delegationPlane.current = decision.state
  auxiliaryDelegationStatus.tasks = decision.tasks
  auxiliaryDelegationStatus.missing = decision.missing
}

/**
 * Whether the official auxiliary-model row is declared and enabled in the loader tree.
 *
 * The row can be declared before its service is live (the RC.1 loader may finish
 * service registration after plugin rows run, and a hot bundle enable/disable
 * rewrites the tree). A row that delegates to the official plane must check both
 * the live service and this declaration so it never claims a naming slot the
 * official plane already owns or is about to own.
 * @param ctx - host context exposing the optional loader service.
 * @returns true when the official auxiliary-model row is present and enabled.
 */
export function hasOfficialAuxiliaryRow(ctx: Context): boolean {
  let loader: unknown
  try {
    loader = (ctx as unknown as { get(name: string, strict: false): unknown }).get('loader', false)
  } catch {
    return false
  }
  if (loader === null || typeof loader !== 'object') return false
  const entries = (loader as { entries?: unknown }).entries
  if (typeof entries !== 'function') return false
  try {
    for (const entry of (entries as () => Iterable<unknown>).call(loader)) {
      if (entry === null || typeof entry !== 'object') continue
      const options = (entry as { options?: unknown }).options
      if (options === null || typeof options !== 'object') continue
      if ((options as { name?: unknown }).name !== '@deepseek-ai/dsh-auxiliary-model') continue
      if ((entry as { disabled?: unknown }).disabled === true) continue
      if ((options as { disabled?: unknown }).disabled === true) continue
      return true
    }
  } catch {
    return false
  }
  return false
}

/**
 * Convenience wrapper: read the service off a live context and decide.
 * @param ctx - host context.
 * @param override - operator override.
 */
export function delegationOf(ctx: Context, override: AuxiliaryDelegationOverride = 'auto') {
  const service = auxiliaryServiceOf(name => (ctx as unknown as { get: (n: string, s: false) => unknown }).get(name, false))
  const decision = delegationStateOf(service, override)
  noteDelegation(decision)
  auxiliaryDelegationStatus.override = override
  return { service, ...decision }
}
