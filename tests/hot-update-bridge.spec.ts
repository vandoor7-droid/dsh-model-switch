import { existsSync, lstatSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { afterAll, describe, expect, it } from 'vitest'
import type { Context } from '@deepseek-ai/cordis'
import { armHotUpdateBridge, collectBridgeRoots, profileDirFromRoots, shouldArmBridge } from '../src/hot-update-bridge.js'
import { BRIDGE_STATUS_FILE, ensureManagedAlias, readBridgeStatus, runHotUpdateBridgeChild } from '../src/hot-update-bridge-child.js'

const work = mkdtempSync(join(tmpdir(), 'model-switch-bridge-'))
const linkType = process.platform === 'win32' ? 'junction' : 'dir'

function packageRoot(version: string): string {
  const root = join(work, 'store', 'dsh-model-switch@' + version, 'node_modules', 'dsh-model-switch')
  mkdirSync(join(root, 'lib'), { recursive: true })
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'dsh-model-switch', version }), 'utf8')
  writeFileSync(join(root, 'lib', 'index.js'), 'export const version = ' + JSON.stringify(version) + '\n', 'utf8')
  return root
}

function profileRoot(): string { const path = join(work, 'profile'); mkdirSync(join(path, 'node_modules'), { recursive: true }); return path }
function linkPackage(profile: string, target: string): void {
  const path = join(profile, 'node_modules', 'dsh-model-switch')
  try { unlinkSync(path) } catch { /* absent */ }
  symlinkSync(target, path, linkType)
}
const cleanup = (): void => rmSync(work, { recursive: true, force: true })

describe('hot-update bridge', () => {
  it('accepts only a started install operation for this package', () => {
    expect(shouldArmBridge({ id: 'a', phase: 'started', reason: 'install', target: 'dsh-model-switch' })).toBe(true)
    expect(shouldArmBridge({ id: 'a', phase: 'started', reason: 'remove', target: 'dsh-model-switch' })).toBe(true)
    expect(shouldArmBridge({ id: 'a', phase: 'settled', reason: 'install', target: 'dsh-model-switch' })).toBe(false)
    expect(shouldArmBridge({ id: 'a', phase: 'started', reason: 'install', target: 'other' })).toBe(false)
  })

  it('collects only this package from Loader base URLs', () => {
    const pkg = join(work, 'pkg')
    mkdirSync(pkg, { recursive: true })
    writeFileSync(join(pkg, 'package.json'), JSON.stringify({ name: 'dsh-model-switch', version: '0.24.0' }), 'utf8')
    const packageJson = pathToFileURL(join(pkg, 'package.json')).href
    const packageDir = pathToFileURL(pkg + '/').href
    const rows = [
      { options: { name: 'dsh-model-switch' }, parent: { tree: { ctx: { baseUrl: packageJson } } } },
      { options: { name: 'dsh-model-switch/subagent-runtime' }, parent: { tree: { ctx: { baseUrl: packageDir } } } },
      { options: { name: 'other' }, parent: { tree: { ctx: { baseUrl: packageDir } } } },
    ]
    expect(collectBridgeRoots(rows)).toEqual([pkg])
  })

  it('derives the profile from the pnpm virtual-store path', () => {
    const profile = join(work, 'profile')
    const root = join(profile, 'node_modules', '.pnpm', 'dsh-model-switch@0.23.0_x', 'node_modules', 'dsh-model-switch')
    expect(profileDirFromRoots([root])).toBe(profile)
  })

  it('copies the standalone child and starts it detached with bounded roots', () => {
    const oldRoot = packageRoot('0.23.0')
    const profile = profileRoot()
    linkPackage(profile, oldRoot)
    const childPath = join(work, 'input-child.js')
    writeFileSync(childPath, 'export const version = 1\n', 'utf8')
    let observed: readonly string[] = []
    const fakeContext = {
      get(name: string) { return name === 'profileContext' ? { dir: profile } : undefined },
      loader: { entries() { return [{ options: { name: 'dsh-model-switch' }, parent: { tree: { ctx: { baseUrl: pathToFileURL(join(oldRoot, 'package.json')).href } } } }] } },
    } as unknown as Context
    const result = armHotUpdateBridge(fakeContext, { id: 'operation/1' }, {
      childPath,
      copyFile: (from, to) => writeFileSync(to, readFileSync(from)),
      spawn: (_command, args) => {
        const payload = JSON.parse(Buffer.from(args[1] ?? '', 'base64url').toString('utf8'))
        observed = payload.oldPackageDirs
        return { on: () => undefined, unref: () => undefined }
      },
    })
    expect(result).toEqual({ status: 'armed', roots: 2 })
    expect(observed).toContain(oldRoot)
    expect(readBridgeStatus(join(profile, '.plugin-manager', BRIDGE_STATUS_FILE))?.phase).toBe('watching')
  })

  it('creates an alias from the deleted package path to the new version', async () => {
    const oldRoot = packageRoot('0.23.0')
    const newRoot = packageRoot('0.24.0')
    const profile = profileRoot()
    linkPackage(profile, oldRoot)
    const statusPath = join(profile, '.plugin-manager', BRIDGE_STATUS_FILE)
    setTimeout(() => {
      rmSync(oldRoot, { recursive: true, force: true })
      linkPackage(profile, newRoot)
    }, 40)
    const status = await runHotUpdateBridgeChild({
      packageName: 'dsh-model-switch', oldVersion: '0.23.0', profileDir: profile, oldPackageDirs: [oldRoot], statusPath,
      waitMs: 2000, settleMs: 20, pollMs: 20, stableSamples: 2,
    })
    expect(status.phase).toBe('alias-created')
    expect(status.targetVersion).toBe('0.24.0')
    expect(JSON.parse(readFileSync(join(oldRoot, 'package.json'), 'utf8')).version).toBe('0.24.0')
  })

  it('recognizes an upgrade in the same physical directory without creating a junction', async () => {
    const profile = mkdtempSync(join(work, 'hoisted-'))
    const root = join(profile, 'node_modules', 'dsh-model-switch')
    mkdirSync(root, { recursive: true })
    writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'dsh-model-switch', version: '0.24.6' }))
    const statusPath = join(profile, '.plugin-manager', BRIDGE_STATUS_FILE)
    const status = await runHotUpdateBridgeChild({
      packageName: 'dsh-model-switch', oldVersion: '0.24.5', profileDir: profile, oldPackageDirs: [root],
      statusPath, waitMs: 1000, settleMs: 20, pollMs: 50, stableSamples: 2,
    })
    expect(status).toMatchObject({ phase: 'in-place', targetVersion: '0.24.6', aliases: 0 })
    expect(readBridgeStatus(statusPath)).toEqual(status)
    expect(lstatSync(root).isSymbolicLink()).toBe(false)
  })

  it('reports timeout when the installed version never changes', async () => {
    const oldRoot = packageRoot('0.23.1')
    const profile = profileRoot()
    linkPackage(profile, oldRoot)
    const status = await runHotUpdateBridgeChild({
      packageName: 'dsh-model-switch', oldVersion: '0.23.1', profileDir: profile, oldPackageDirs: [oldRoot],
      statusPath: join(profile, '.plugin-manager', BRIDGE_STATUS_FILE), waitMs: 1000, settleMs: 20, pollMs: 50, stableSamples: 1,
    })
    expect(status.phase).toBe('timeout')
  })

  it('treats a lower installed version as a rollback and removes its alias', async () => {
    const target = packageRoot('0.23.4')
    const profile = profileRoot()
    linkPackage(profile, target)
    const oldPath = join(profile, 'node_modules', '.pnpm', 'dsh-model-switch@0.24.0_x', 'node_modules', 'dsh-model-switch')
    const managed = new Set<string>()
    ensureManagedAlias(profile, oldPath, target, managed)
    const status = await runHotUpdateBridgeChild({
      packageName: 'dsh-model-switch', oldVersion: '0.24.0', profileDir: profile, oldPackageDirs: [oldPath],
      statusPath: join(profile, '.plugin-manager', BRIDGE_STATUS_FILE), waitMs: 1000, settleMs: 20, pollMs: 20, stableSamples: 1,
    })
    expect(status.phase).toBe('rolled-back')
    expect(status.targetVersion).toBe('0.23.4')
    expect(existsSync(oldPath)).toBe(false)
  })

  it('refuses to replace a real directory or a foreign symlink', () => {
    const target = packageRoot('0.24.2')
    const oldRoot = packageRoot('0.23.2')
    const profile = profileRoot()
    expect(() => ensureManagedAlias(profile, oldRoot, target, new Set())).toThrowError(/real directory/)
    rmSync(oldRoot, { recursive: true, force: true })
    symlinkSync(target, oldRoot, linkType)
    expect(() => ensureManagedAlias(profile, oldRoot, target, new Set())).toThrowError(/foreign symlink/)
  })
})

afterAll(cleanup)
