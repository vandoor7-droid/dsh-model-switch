import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * The client bundle must not pull host-only modules.
 *
 * A client module that value-imports `host-settings.ts` drags
 * `@deepseek-ai/schemastery` into a code-split chunk. The DSH web module table
 * cannot resolve it, so the whole client entry fails to import with
 * `require("@deepseek-ai/schemastery") missed the module table` and every slot
 * this plugin registers silently disappears from the UI. Type-only imports are
 * fine: they erase at compile time.
 */
const CLIENT_ROOT = new URL('../src/client/', import.meta.url)

/** Host-only modules the browser half must not value-import. */
const HOST_ONLY = ['../host-settings.js', './host-settings.js', '../host-settings.ts', './host-settings.ts']

async function sourceFiles(dir: URL): Promise<URL[]> {
  const out: URL[] = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const child = new URL(entry.name + (entry.isDirectory() ? '/' : ''), dir)
    if (entry.isDirectory()) out.push(...await sourceFiles(child))
    else if (/^[^.]+\.tsx?$/.test(entry.name)) out.push(child)
  }
  return out
}

describe('client boundary', () => {
  it('never value-imports host-settings from src/client', async () => {
    const offenders: string[] = []
    for (const file of await sourceFiles(CLIENT_ROOT)) {
      const text = await readFile(file, 'utf8')
      for (const line of text.split(/\r?\n/)) {
        if (!line.startsWith('import ')) continue
        // `import type` erases, so only a value import is dangerous.
        if (line.startsWith('import type')) continue
        if (HOST_ONLY.some(spec => line.includes(spec))) offenders.push(join(file.pathname, line.trim()))
      }
    }
    expect(offenders).toEqual([])
  })
})
