/**
 * Standalone repair process for an in-place dsh-model-switch update.
 *
 * DSH 0.2.2-rc.5 reloads package rows through the absolute package directory
 * captured before pluginManager.updateBundle removed the old package. This
 * file is copied out of the package before removal and run detached, so it can
 * re-point those old paths at the newly installed package after pnpm finishes.
 * It imports only Node built-ins and never deletes a real directory.
 *
 * @module
 */
import { lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

/** The only package this bridge may repair. */
export const BRIDGE_PACKAGE = 'dsh-model-switch'
/** Shared bounded audit file below `<profile>/.plugin-manager`. */
export const BRIDGE_STATUS_FILE = 'model-switch-hot-update-bridge.json'
/** Registry of paths this bridge created or adopted. */
export const BRIDGE_ALIAS_FILE = 'model-switch-hot-update-bridge-aliases.json'

export type BridgePhase = 'watching' | 'in-place' | 'alias-created' | 'rolled-back' | 'timeout' | 'failed' | 'old-directory-present' | 'foreign-alias'

/** Bounded facts written for the next Host start; never package contents. */
export interface BridgeStatus {
  readonly phase: BridgePhase
  readonly at: string
  readonly oldVersion: string
  readonly targetVersion?: string | undefined
  readonly aliases?: number | undefined
  readonly errorCode?: string | undefined
}

export interface BridgeChildOptions {
  readonly packageName: string
  readonly oldVersion: string
  readonly profileDir: string
  readonly oldPackageDirs: readonly string[]
  readonly statusPath: string
  readonly waitMs?: number | undefined
  readonly settleMs?: number | undefined
  readonly pollMs?: number | undefined
  readonly stableSamples?: number | undefined
}

interface InstalledPackage { readonly root: string; readonly version: string }
interface AliasRegistry { readonly managed: readonly string[] }

const DEFAULT_WAIT_MS = 120_000
const DEFAULT_SETTLE_MS = 10_000
const DEFAULT_POLL_MS = 100
const DEFAULT_STABLE_SAMPLES = 3

function sleep(ms: number): Promise<void> {
  return new Promise(resolveSleep => setTimeout(resolveSleep, ms))
}

function readJson(path: string): unknown {
  try { return JSON.parse(readFileSync(path, 'utf8')) } catch { return undefined }
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : undefined
}

/** Write one status through a same-directory temporary file. */
export function writeBridgeStatus(path: string, status: BridgeStatus): void {
  try {
    mkdirSync(dirname(path), { recursive: true })
    const temporary = path + '.tmp-' + process.pid
    writeFileSync(temporary, JSON.stringify(status) + '\n', 'utf8')
    renameSync(temporary, path)
  } catch {
    // Auditing must never block the Host update.
  }
}

/** Read the bounded status, tolerating a truncated or malformed file. */
export function readBridgeStatus(path: string): BridgeStatus | undefined {
  const value = asRecord(readJson(path))
  if (value === undefined) return undefined
  const phase = value.phase
  if (phase !== 'watching' && phase !== 'in-place' && phase !== 'alias-created' && phase !== 'rolled-back' && phase !== 'timeout'
    && phase !== 'failed' && phase !== 'old-directory-present' && phase !== 'foreign-alias') return undefined
  if (typeof value.at !== 'string' || typeof value.oldVersion !== 'string') return undefined
  return {
    phase, at: value.at, oldVersion: value.oldVersion,
    ...typeof value.targetVersion === 'string' ? { targetVersion: value.targetVersion } : {},
    ...typeof value.aliases === 'number' ? { aliases: value.aliases } : {},
    ...typeof value.errorCode === 'string' ? { errorCode: value.errorCode } : {},
  }
}

function statusOf(phase: BridgePhase, oldVersion: string, extra: { targetVersion?: string; aliases?: number; errorCode?: string } = {}): BridgeStatus {
  return {
    phase, at: new Date().toISOString(), oldVersion,
    ...extra.targetVersion === undefined ? {} : { targetVersion: extra.targetVersion },
    ...extra.aliases === undefined ? {} : { aliases: extra.aliases },
    ...extra.errorCode === undefined ? {} : { errorCode: extra.errorCode },
  }
}

function errorCode(cause: unknown): string {
  const raw = asRecord(cause)
  const code = typeof raw?.code === 'string' ? raw.code : cause instanceof Error ? cause.name : 'BRIDGE_ERROR'
  return /^[A-Za-z0-9_-]{1,40}$/u.test(code) ? code : 'BRIDGE_ERROR'
}

/** Read the package now linked from the profile's `node_modules`. */
export function readInstalledPackage(profileDir: string, packageName: string): InstalledPackage | undefined {
  const link = join(profileDir, 'node_modules', packageName)
  const manifest = asRecord(readJson(join(link, 'package.json')))
  if (manifest?.name !== packageName || typeof manifest.version !== 'string') return undefined
  try { return { root: realpathSync(link), version: manifest.version } } catch { return undefined }
}

/** Read the managed-alias registry; malformed input means none are owned. */
export const BRIDGE_ALIAS_LIMIT = 32

/** Read the managed-alias registry; malformed input means none are owned. */
export function readAliasRegistry(profileDir: string): Set<string> {
  const value = asRecord(readJson(join(profileDir, '.plugin-manager', BRIDGE_ALIAS_FILE)))
  const managed = Array.isArray(value?.managed) ? value.managed : []
  return new Set(managed.filter((entry): entry is string => typeof entry === 'string' && isAbsolute(entry)).slice(-BRIDGE_ALIAS_LIMIT))
}

function writeAliasRegistry(profileDir: string, managed: Set<string>): void {
  const path = join(profileDir, '.plugin-manager', BRIDGE_ALIAS_FILE)
  try {
    mkdirSync(dirname(path), { recursive: true })
    const temporary = path + '.tmp-' + process.pid
    const body: AliasRegistry = { managed: [...managed].slice(-BRIDGE_ALIAS_LIMIT) }
    writeFileSync(temporary, JSON.stringify(body) + '\n', 'utf8')
    renameSync(temporary, path)
  } catch {
    // A missing registry only makes a later run more conservative.
  }
}

function forgetAlias(profileDir: string, path: string, managed: Set<string>): void {
  managed.delete(path)
  writeAliasRegistry(profileDir, managed)
}

function rememberAlias(profileDir: string, path: string, managed: Set<string>): void {
  managed.add(resolve(path))
  writeAliasRegistry(profileDir, managed)
}

/** Whether this bridge, not merely a symlink shape, owns a path. */
export function isManagedAlias(profileDir: string, path: string, managed = readAliasRegistry(profileDir)): boolean {
  return managed.has(resolve(path))
}

/** Remove one managed alias only while it is a symlink; never traverse a real directory. */
export function removeManagedAlias(profileDir: string, path: string, managed: Set<string>): boolean {
  if (!managed.has(resolve(path))) return false
  try { if (lstatSync(path).isSymbolicLink()) unlinkSync(path) } catch { /* absent is the goal */ }
  forgetAlias(profileDir, path, managed)
  return true
}

/**
 * Create or retarget one old package path. A real directory is never removed,
 * and an unregistered symlink is treated as foreign and left untouched.
 */
export function ensureManagedAlias(
  profileDir: string, oldPath: string, targetRoot: string, managed: Set<string>,
): 'created' | 'retargeted' | 'present' {
  const previous = managed.has(resolve(oldPath))
  let existing: ReturnType<typeof lstatSync> | undefined
  try { existing = lstatSync(oldPath) } catch { existing = undefined }
  if (existing !== undefined) {
    if (!existing.isSymbolicLink()) throw Object.assign(new Error('old package path is a real directory'), { code: 'OLD_PATH_NOT_LINK' })
    if (!previous) throw Object.assign(new Error('old package path is a foreign symlink'), { code: 'FOREIGN_ALIAS' })
    let current: string | undefined
    try { current = realpathSync(oldPath) } catch { current = undefined }
    if (current === targetRoot) return 'present'
    unlinkSync(oldPath)
  }
  mkdirSync(dirname(oldPath), { recursive: true })
  symlinkSync(targetRoot, oldPath, process.platform === 'win32' ? 'junction' : 'dir')
  rememberAlias(profileDir, oldPath, managed)
  return existing === undefined ? 'created' : 'retargeted'
}

function validOptions(value: unknown): value is BridgeChildOptions {
  const record = asRecord(value)
  return record !== undefined
    && record.packageName === BRIDGE_PACKAGE
    && typeof record.oldVersion === 'string'
    && typeof record.profileDir === 'string' && isAbsolute(record.profileDir)
    && typeof record.statusPath === 'string' && isAbsolute(record.statusPath)
    && Array.isArray(record.oldPackageDirs)
    && record.oldPackageDirs.length > 0 && record.oldPackageDirs.length <= BRIDGE_ALIAS_LIMIT
    && record.oldPackageDirs.every(entry => typeof entry === 'string' && isAbsolute(entry))
}

function compareVersions(left: string, right: string): number {
  const parse = (value: string) => {
    const [core = '', pre = ''] = value.split('-', 2)
    return { numbers: core.split('.').map(part => Number.parseInt(part, 10) || 0), pre: pre === '' ? undefined : pre.split('.') }
  }
  const a = parse(left), b = parse(right)
  for (let index = 0; index < Math.max(a.numbers.length, b.numbers.length); index += 1) {
    const difference = (a.numbers[index] ?? 0) - (b.numbers[index] ?? 0)
    if (difference !== 0) return difference
  }
  if (a.pre === undefined && b.pre === undefined) return 0
  if (a.pre === undefined) return 1
  if (b.pre === undefined) return -1
  for (let index = 0; index < Math.max(a.pre.length, b.pre.length); index += 1) {
    const x = a.pre[index], y = b.pre[index]
    if (x === undefined) return -1
    if (y === undefined) return 1
    if (x === y) continue
    const xn = /^\d+$/u.test(x), yn = /^\d+$/u.test(y)
    if (xn && yn) return Number(x) - Number(y)
    if (xn) return -1
    if (yn) return 1
    return x.localeCompare(y)
  }
  return 0
}

function boundedInteger(value: unknown, fallback: number, minimum: number, maximum: number): number {
  return typeof value === 'number' && Number.isInteger(value) ? Math.min(Math.max(value, minimum), maximum) : fallback
}

/** Wait for a newer profile link, then keep every old Loader base importable. */
export async function runHotUpdateBridgeChild(options: BridgeChildOptions): Promise<BridgeStatus> {
  const waitMs = boundedInteger(options.waitMs, DEFAULT_WAIT_MS, 1_000, 300_000)
  const settleMs = boundedInteger(options.settleMs, DEFAULT_SETTLE_MS, 0, 60_000)
  const pollMs = boundedInteger(options.pollMs, DEFAULT_POLL_MS, 20, 1_000)
  const stableSamples = boundedInteger(options.stableSamples, DEFAULT_STABLE_SAMPLES, 1, 20)
  const deadline = Date.now() + waitMs
  const managed = readAliasRegistry(options.profileDir)
  let stable = 0
  let lastRoot: string | undefined
  let lastVersion: string | undefined
  let anyAlias = false
  writeBridgeStatus(options.statusPath, statusOf('watching', options.oldVersion))

  while (Date.now() < deadline) {
    const installed = readInstalledPackage(options.profileDir, options.packageName)
    if (installed === undefined) { stable = 0; await sleep(pollMs); continue }
    if (installed.version !== options.oldVersion && compareVersions(installed.version, options.oldVersion) < 0) {
      let removed = false
      for (const oldPath of [...managed]) removed = removeManagedAlias(options.profileDir, oldPath, managed) || removed
      const status = statusOf('rolled-back', options.oldVersion, { targetVersion: installed.version, aliases: 0, ...removed ? {} : { errorCode: 'ROLLED_BACK' } })
      writeBridgeStatus(options.statusPath, status)
      return status
    }
    if (installed.version === options.oldVersion) {
      let removed = false
      for (const oldPath of options.oldPackageDirs) removed = removeManagedAlias(options.profileDir, oldPath, managed) || removed
      if (anyAlias || removed) {
        const status = statusOf('rolled-back', options.oldVersion, { aliases: 0 })
        writeBridgeStatus(options.statusPath, status)
        return status
      }
      stable = 0
      await sleep(pollMs)
      continue
    }
    if (installed.root === lastRoot && installed.version === lastVersion) stable += 1
    else { stable = 1; lastRoot = installed.root; lastVersion = installed.version }
    if (stable < stableSamples) { await sleep(pollMs); continue }

    // Hoisted installs reuse the physical Loader path. Never alias a directory to itself.
    const aliasPaths = options.oldPackageDirs.filter(path => resolve(path) !== installed.root)
    const phase = aliasPaths.length === 0 ? 'in-place' : 'alias-created'
    const blocked = aliasPaths.some((oldPath) => {
      try { return !lstatSync(oldPath).isSymbolicLink() } catch { return false }
    })
    if (blocked) {
      writeBridgeStatus(options.statusPath, statusOf('old-directory-present', options.oldVersion, { targetVersion: installed.version }))
      await sleep(pollMs)
      continue
    }

    let changed = false
    let foreign = false
    for (const oldPath of aliasPaths) {
      try {
        changed = ensureManagedAlias(options.profileDir, oldPath, installed.root, managed) !== 'present' || changed
      } catch (cause) {
        const code = errorCode(cause)
        if (code === 'FOREIGN_ALIAS') { foreign = true; continue }
        const status = statusOf('failed', options.oldVersion, { targetVersion: installed.version, errorCode: code })
        writeBridgeStatus(options.statusPath, status)
        return status
      }
    }
    if (foreign) {
      const status = statusOf('foreign-alias', options.oldVersion, { targetVersion: installed.version, errorCode: 'FOREIGN_ALIAS' })
      writeBridgeStatus(options.statusPath, status)
      return status
    }
    if (changed || !anyAlias) {
      anyAlias = true
      writeBridgeStatus(options.statusPath, statusOf(phase, options.oldVersion, {
        targetVersion: installed.version, aliases: aliasPaths.length,
      }))
    }

    const settleUntil = Date.now() + settleMs
    while (Date.now() < settleUntil) {
      await sleep(pollMs)
      const current = readInstalledPackage(options.profileDir, options.packageName)
      if (current === undefined) continue
      if (current.version === options.oldVersion) {
        for (const oldPath of [...managed]) removeManagedAlias(options.profileDir, oldPath, managed)
        const status = statusOf('rolled-back', options.oldVersion, { aliases: 0 })
        writeBridgeStatus(options.statusPath, status)
        return status
      }
      if (current.root !== installed.root) { lastRoot = current.root; lastVersion = current.version; stable = 1; break }
    }
    if (Date.now() < deadline) {
      const status = statusOf(phase, options.oldVersion, {
        targetVersion: installed.version, aliases: aliasPaths.length,
      })
      writeBridgeStatus(options.statusPath, status)
      return status
    }
  }

  const status = statusOf('timeout', options.oldVersion, { errorCode: 'WAIT_TIMEOUT' })
  writeBridgeStatus(options.statusPath, status)
  return status
}

function decodeOptions(argument: string): BridgeChildOptions {
  const value: unknown = JSON.parse(Buffer.from(argument, 'base64url').toString('utf8'))
  if (!validOptions(value)) throw Object.assign(new Error('invalid bridge payload'), { code: 'INVALID_PAYLOAD' })
  return value
}

async function main(): Promise<void> {
  const argument = process.argv[2]
  if (argument === undefined) return
  let statusPath: string | undefined
  try {
    const decoded: unknown = JSON.parse(Buffer.from(argument, 'base64url').toString('utf8'))
    const candidate = asRecord(decoded)?.statusPath
    if (typeof candidate === 'string') statusPath = candidate
    await runHotUpdateBridgeChild(decodeOptions(argument))
  } catch (cause) {
    if (statusPath !== undefined) writeBridgeStatus(statusPath, statusOf('failed', 'unknown', { errorCode: errorCode(cause) }))
  }
}

const invoked = process.argv[1] !== undefined && pathToFileURL(resolve(process.argv[1])).href === import.meta.url
if (invoked) void main()
