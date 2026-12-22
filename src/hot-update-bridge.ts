/**
 * Preserve old package paths through an in-place self-update on DSH rc.5.
 *
 * The bridge listens only to the released `plugin-manager/operation` event.
 * When this package starts an install/update, it copies the standalone child
 * out of the soon-to-be-deleted package and starts it detached. The child then
 * aliases every old Loader base path to the newly installed version.
 *
 * @module
 */
import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Context } from '@deepseek-ai/cordis'
import { BRIDGE_PACKAGE, BRIDGE_STATUS_FILE, readBridgeStatus, writeBridgeStatus } from './hot-update-bridge-child.js'

export { BRIDGE_PACKAGE, BRIDGE_STATUS_FILE }

/** Cordis identity; matches the row inserted by `cordis.patch.yml`. */
export const name = 'model-switch-hot-update-bridge'
/** The Loader exposes the package-relative base URL each mounted row uses. */
export const inject = ['loader']

export interface BridgeOperation {
  readonly id?: string | undefined
  readonly phase?: string | undefined
  readonly reason?: string | undefined
  readonly target?: string | null | undefined
}

/** Only the start of a new install for this package is a self-update. */
export function shouldArmBridge(operation: unknown): operation is BridgeOperation & { id: string } {
  if (typeof operation !== 'object' || operation === null) return false
  const value = operation as Record<string, unknown>
  return value.phase === 'started' && (value.reason === 'remove' || value.reason === 'install') && value.target === BRIDGE_PACKAGE
    && typeof value.id === 'string' && value.id.length > 0
}

interface LoaderRowLike {
  readonly options?: { readonly name?: unknown } | undefined
  readonly parent?: { readonly tree?: { readonly ctx?: { readonly baseUrl?: unknown } } } | undefined
}
interface LoaderLike { entries(): Iterable<LoaderRowLike> }

/** Turn a Loader base URL into the literal package directory it imports from. */
export function packageRootFromBase(baseUrl: unknown): string | undefined {
  if (typeof baseUrl !== 'string' || !baseUrl.startsWith('file:')) return undefined
  try {
    const path = fileURLToPath(baseUrl)
    if (basename(path) === 'package.json') return dirname(path)
    return path.endsWith('/') || path.endsWith('\\') ? path.slice(0, -1) : path
  } catch { return undefined }
}

/** Whether a literal path is a package directory for this package. */
function isBridgePackageDir(path: string): boolean {
  try {
    const manifest = JSON.parse(readFileSync(join(path, 'package.json'), 'utf8')) as { name?: unknown }
    return manifest.name === BRIDGE_PACKAGE
  } catch {
    return false
  }
}

/** Resolve a literal path to the physical package directory Node imports. */
function physicalRoot(path: string): string | undefined {
  try {
    const root = realpathSync(path)
    return isBridgePackageDir(root) ? root : undefined
  } catch {
    return undefined
  }
}

/** Collect the physical package roots this Loader generation imports from. */
export function collectBridgeRoots(rows: Iterable<LoaderRowLike>): string[] {
  const roots = new Set<string>()
  for (const row of rows) {
    const moduleName = row.options?.name
    if (typeof moduleName !== 'string') continue
    if (moduleName !== BRIDGE_PACKAGE && !moduleName.startsWith(BRIDGE_PACKAGE + '/')) continue
    const base = packageRootFromBase(row.parent?.tree?.ctx?.baseUrl)
    if (base === undefined) continue
    // A Loader row's base URL is often the profile root, not the package root.
    const candidates = [base, join(base, 'node_modules', BRIDGE_PACKAGE)]
    for (const candidate of candidates) {
      const root = physicalRoot(candidate)
      if (root !== undefined) roots.add(root)
    }
  }
  return [...roots]
}

function ownPackageRoot(): string | undefined {
  let current = dirname(fileURLToPath(import.meta.url))
  for (let depth = 0; depth < 4; depth += 1) {
    try {
      const manifest = JSON.parse(readFileSync(join(current, 'package.json'), 'utf8')) as { name?: unknown }
      if (manifest.name === BRIDGE_PACKAGE) return realpathSync(current)
    } catch { /* the bundle lives in lib; keep walking */ }
    const parent = dirname(current)
    if (parent === current) break
    current = parent
  }
  return undefined
}

/** Derive `<profile>` from a literal `node_modules/.pnpm` path. */
export function profileDirFromRoots(roots: readonly string[]): string | undefined {
  const marker = join('node_modules', '.pnpm')
  for (const root of roots) {
    const comparable = process.platform === 'win32' ? root.toLowerCase() : root
    const needle = process.platform === 'win32' ? marker.toLowerCase() : marker
    const at = comparable.lastIndexOf(needle)
    if (at > 0) return root.slice(0, at).replace(/[\\/]$/u, '')
  }
  return undefined
}

function profileDirOf(ctx: Context, roots: readonly string[]): string | undefined {
  const profile = (ctx as unknown as { get(name: string): unknown }).get('profileContext')
  if (typeof profile === 'object' && profile !== null) {
    const dir = (profile as Record<string, unknown>).dir
    if (typeof dir === 'string' && isAbsolute(dir)) return dir
  }
  return profileDirFromRoots(roots)
}

function childBundlePath(): string | undefined {
  try { return fileURLToPath(new URL('./hot-update-bridge-child.js', import.meta.url)) } catch { return undefined }
}

/** The bounded subset a Host-side arming attempt reports. */
export interface BridgeArmResult {
  readonly status: 'armed' | 'no-profile' | 'no-child' | 'no-roots' | 'failed'
  readonly roots?: number | undefined
  readonly errorCode?: string | undefined
}

interface BridgeChildProcess {
  on(event: 'error', listener: () => void): unknown
  unref(): void
}

/** Injectable process operations keep the arming path unit-testable. */
export interface BridgeArmDeps {
  readonly spawn?: ((command: string, args: readonly string[], options: Record<string, unknown>) => BridgeChildProcess) | undefined
  readonly copyFile?: typeof copyFileSync | undefined
  readonly childPath?: string | undefined
}

function errorCode(cause: unknown): string {
  const code = typeof cause === 'object' && cause !== null ? (cause as { code?: unknown }).code : undefined
  return typeof code === 'string' && /^[A-Za-z0-9_-]{1,40}$/u.test(code) ? code : 'BRIDGE_ERROR'
}

function safeOperationId(id: string): string {
  return id.replace(/[^A-Za-z0-9_-]/gu, '').slice(0, 80) || 'operation'
}

/**
 * Copy the child out before pnpm removes this package and start it detached.
 * Everything through `spawn` is synchronous, so the public event callback does
 * not depend on the old plugin remaining mounted.
 */
export function armHotUpdateBridge(
  ctx: Context, operation: BridgeOperation & { id: string }, dependencies: BridgeArmDeps = {},
): BridgeArmResult {
  const loader = (ctx as unknown as { loader?: LoaderLike }).loader
  const roots = collectBridgeRoots(loader?.entries() ?? [])
  const own = ownPackageRoot()
  if (own !== undefined && existsSync(own) && !roots.some(root => resolve(root) === resolve(own))) roots.push(own)
  const profileDir = profileDirOf(ctx, roots)
  if (profileDir === undefined) return { status: 'no-profile' }
  const statusPath = join(profileDir, '.plugin-manager', BRIDGE_STATUS_FILE)
  if (roots.length === 0) {
    writeBridgeStatus(statusPath, { phase: 'failed', at: new Date().toISOString(), oldVersion: 'unknown', errorCode: 'NO_LOADER_ROOTS' })
    return { status: 'no-roots' }
  }
  const childPath = dependencies.childPath ?? childBundlePath()
  if (childPath === undefined || !existsSync(childPath)) return { status: 'no-child' }
  const oldVersion = (() => {
    for (const root of roots) {
      try {
        const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version?: unknown }
        if (typeof manifest.version === 'string') return manifest.version
      } catch { /* try the next literal root */ }
    }
    return 'unknown'
  })()
  try {
    const managerDir = join(profileDir, '.plugin-manager')
    mkdirSync(managerDir, { recursive: true })
    const scriptPath = join(managerDir, 'model-switch-hot-update-bridge-' + safeOperationId(operation.id) + '.mjs')
    ;(dependencies.copyFile ?? copyFileSync)(childPath, scriptPath)
    const payload = { packageName: BRIDGE_PACKAGE, oldVersion, profileDir, oldPackageDirs: roots, statusPath }
    writeBridgeStatus(statusPath, { phase: 'watching', at: new Date().toISOString(), oldVersion })
    const spawnBridge = dependencies.spawn ?? (spawn as unknown as NonNullable<BridgeArmDeps['spawn']>)
    const child = spawnBridge(process.execPath, [scriptPath, Buffer.from(JSON.stringify(payload)).toString('base64url')], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    })
    child.on('error', () => {
      writeBridgeStatus(statusPath, { phase: 'failed', at: new Date().toISOString(), oldVersion, errorCode: 'BRIDGE_SPAWN_FAILED' })
    })
    child.unref()
    return { status: 'armed', roots: roots.length }
  } catch (cause) {
    const code = errorCode(cause)
    writeBridgeStatus(statusPath, { phase: 'failed', at: new Date().toISOString(), oldVersion, errorCode: code })
    return { status: 'failed', errorCode: code }
  }
}

/** Mount the bridge row; the copied child, not this listener, owns the repair. */
export function apply(ctx: Context): void {
  const profileDir = profileDirOf(ctx, [])
  if (profileDir !== undefined) {
    const previous = readBridgeStatus(join(profileDir, '.plugin-manager', BRIDGE_STATUS_FILE))
    if (previous?.phase === 'failed' || previous?.phase === 'timeout' || previous?.phase === 'old-directory-present') {
      ctx.logger.warn('model-switch hot-update bridge: previous repair ended %s (%s)', previous.phase, previous.errorCode ?? 'no-code')
    }
  }
  const seen = new Set<string>()
  const eventContext = ctx as unknown as { on(event: string, listener: (operation: unknown) => void): () => void }
  ctx.effect(() => eventContext.on('plugin-manager/operation', (operation) => {
    if (!shouldArmBridge(operation) || seen.has(operation.id)) return
    seen.add(operation.id)
    while (seen.size > 64) {
      const oldest = seen.values().next().value
      if (typeof oldest !== 'string') break
      seen.delete(oldest)
    }
    const result = armHotUpdateBridge(ctx, operation)
    if (result.status === 'armed') ctx.logger.info('model-switch hot-update bridge: armed for %d Loader paths', result.roots ?? 0)
    else if (result.status !== 'no-profile') ctx.logger.warn('model-switch hot-update bridge: not armed (%s)', result.errorCode ?? result.status)
  }))
}
