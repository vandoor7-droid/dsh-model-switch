/**
 * The model directory a session sees while it runs on a configuration group.
 *
 * The official model seat resolves a session's current selection through the
 * model catalog, so a group route has to advertise its main model for the seat
 * to show anything. This projection keeps that route out of the picker and
 * shows the source model instead:
 *
 * - twin groups are removed from the directory;
 * - the current and pending selections are rewritten to the group's source
 *   provider (the model id is the same on both sides);
 * - picking the group's source model again is mapped back to the route, so the
 *   session stays in its group.
 *
 * Everything else passes through untouched, and anything this module does not
 * recognise is left as it is: an unknown route stays visible, and a directory
 * whose snapshot is not shaped like the one the seat reads is never rewritten.
 * A deployment with no configured global group has nothing to project: its
 * directory's state, load and select are handed through without cloning or
 * mapping, so the official seat keeps its own snapshot identity and behaviour.
 *
 * @module
 */

import type { Context as ClientContext } from '@deepseek-ai/cordis'
import { normalizeConfigGroups, type ConfigGroup } from '../config-group.js'
import { groupIdOfTwinRoute, twinRouteOf } from '../twin-route.js'

/** One recorded model selection. */
interface Selection {
  readonly provider: string
  readonly model: string
  readonly reasoningEffort?: string
}

/** The directory state the seat, the picker and the command palette read. */
interface DirectoryState {
  readonly groups?: unknown
  readonly current?: unknown
  readonly pending?: unknown
}

/** The snapshot store one directory exposes. */
interface DirectoryStore {
  getSnapshot(): unknown
}

/** The slice of the official model directory this projection wraps. */
interface Directory {
  readonly store: DirectoryStore
  load(): Promise<unknown>
  select(selection: Selection): Promise<unknown>
}

/** The slice of the official `modelDirectories` service this projection wraps. */
interface DirectoryResolver {
  directoryFor(sessionId: string): Directory
}

/** Whether one value is a recorded selection. */
function isSelection(value: unknown): value is Selection {
  if (value === null || typeof value !== 'object') return false
  const candidate = value as { provider?: unknown; model?: unknown }
  return typeof candidate.provider === 'string' && typeof candidate.model === 'string'
}

/** The configured group one provider route belongs to, when this client knows it. */
function groupOfRoute(groups: readonly ConfigGroup[], provider: string): ConfigGroup | undefined {
  const id = groupIdOfTwinRoute(provider)
  if (id === undefined) return undefined
  const group = groups.find(candidate => candidate.groupId === id)
  return group === undefined || group.main === undefined ? undefined : group
}

/** What the settings form holds; never throws. */
function readSafely(read: () => unknown): unknown {
  try {
    return read()
  } catch {
    return undefined
  }
}

/** The configured groups this client knows; never throws. */
function groupsOf(read: () => unknown): readonly ConfigGroup[] {
  try {
    return normalizeConfigGroups(readSafely(read))
  } catch {
    return []
  }
}

/** A stable text for one stored value, so a change in the groups is noticed. */
function signatureOf(raw: unknown): string {
  try {
    return JSON.stringify(raw) ?? ''
  } catch {
    return ''
  }
}

/**
 * One state projector for one directory.
 *
 * Consumers compare snapshots by identity (React's `useSyncExternalStore` among
 * them), so one state object always yields the same projected object; a change
 * in the configured groups starts a new cache.
 */
function projectorOf(read: () => unknown): (state: unknown) => unknown {
  let signature: string | undefined
  let groups: readonly ConfigGroup[] = []
  let cache = new WeakMap<object, unknown>()
  return state => {
    const raw = readSafely(read)
    const next = signatureOf(raw)
    if (next !== signature) {
      signature = next
      groups = groupsOf(() => raw)
      cache = new WeakMap()
    }
    if (state === null || typeof state !== 'object') return state
    const cached = cache.get(state)
    if (cached !== undefined) return cached
    const projected = projectState(state, groups)
    cache.set(state, projected)
    return projected
  }
}

/** The provider one selection is shown under: the group's source, or its own. */
function shownProvider(selection: Selection, groups: readonly ConfigGroup[]): string {
  return groupOfRoute(groups, selection.provider)?.main?.provider ?? selection.provider
}

/** One directory state with the group routes hidden and the selections shown as their source. */
function projectState(state: unknown, groups: readonly ConfigGroup[]): unknown {
  if (state === null || typeof state !== 'object') return state
  const record = state as DirectoryState
  if (!Array.isArray(record.groups)) return state
  const visible = record.groups.filter(group => {
    if (group === null || typeof group !== 'object') return true
    const id = (group as { id?: unknown }).id
    return typeof id !== 'string' || groupOfRoute(groups, id) === undefined
  })
  const project = (selection: unknown): unknown =>
    isSelection(selection) ? { ...selection, provider: shownProvider(selection, groups) } : selection
  return { ...record, groups: visible, current: project(record.current), pending: project(record.pending) }
}

/** The selection the directory's own state currently records, or undefined. */
function currentOf(store: DirectoryStore): unknown {
  const state: unknown = store.getSnapshot()
  return state !== null && typeof state === 'object' ? (state as DirectoryState).current : undefined
}

/**
 * The selection to hand the official directory.
 *
 * A session that runs on a group route and picks that group's source model
 * stays on the route: the source provider and model are rewritten to the
 * route. Any other pick, and any pick while the session is not on a route, is
 * passed through.
 */
function mapSelection(selection: Selection, current: unknown, groups: readonly ConfigGroup[]): Selection {
  if (!isSelection(current)) return selection
  const group = groupOfRoute(groups, current.provider)
  const main = group?.main
  if (group === undefined || main === undefined) return selection
  if (selection.provider !== main.provider || selection.model !== main.model) return selection
  return { ...selection, provider: twinRouteOf(group.groupId) }
}

/** One directory with its state projected and its picks mapped while groups exist. */
function wrapDirectory(directory: Directory, read: () => unknown): Directory {
  const store = directory.store
  const project = projectorOf(read)
  /** Whether a configured global group gives this projection something to do. */
  const projecting = (): boolean => groupsOf(read).length > 0
  const projectedStore = new Proxy(store, {
    get(target, property) {
      if (property === 'getSnapshot') {
        return () => {
          const state = target.getSnapshot()
          return projecting() ? project(state) : state
        }
      }
      const value = Reflect.get(target, property, target) as unknown
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
  return new Proxy(directory, {
    get(target, property) {
      if (property === 'store') return projectedStore
      if (property === 'load') {
        return () => projecting() ? target.load().then(project) : target.load()
      }
      if (property === 'select') {
        return (selection: Selection) => {
          const groups = groupsOf(read)
          if (groups.length === 0) return target.select(selection)
          return target.select(mapSelection(selection, currentOf(store), groups))
        }
      }
      const value = Reflect.get(target, property, target) as unknown
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
}

/** Whether one value is a directory this projection can wrap. */
function isDirectory(value: unknown): value is Directory {
  if (value === null || typeof value !== 'object') return false
  const store = (value as { store?: unknown }).store
  return store !== null && typeof store === 'object' && typeof (store as { getSnapshot?: unknown }).getSnapshot === 'function'
}

/**
 * Project every model directory the official `modelDirectories` service hands out.
 *
 * The service's `directoryFor` is decorated on the instance for the lifetime of
 * the effect and restored when it ends; the same directory always yields the
 * same wrapper, so consumers that memoize by identity keep working. A Host
 * without the service, or one whose directories are not shaped like the
 * official ones, is left alone.
 * @param ctx - the client context.
 * @param read - the stored global groups, as the settings form holds them.
 */
export function installModelDirectoryProjection(ctx: ClientContext, read: () => unknown): void {
  ctx.effect(() => {
    const resolver = (ctx as unknown as { get(name: string, strict?: boolean): unknown }).get('modelDirectories', false) as DirectoryResolver | undefined
    if (resolver === null || typeof resolver !== 'object' || typeof resolver.directoryFor !== 'function') return () => undefined
    const original = resolver.directoryFor
    const wrapped = new WeakMap<object, Directory>()
    resolver.directoryFor = function directoryFor(this: DirectoryResolver, sessionId: string): Directory {
      const directory: unknown = original.call(this, sessionId)
      if (!isDirectory(directory)) return directory as Directory
      const cached = wrapped.get(directory)
      if (cached !== undefined) return cached
      const next = wrapDirectory(directory, read)
      wrapped.set(directory, next)
      return next
    }
    return () => { resolver.directoryFor = original }
  }, 'dsh-model-switch: model directory projection')
}
