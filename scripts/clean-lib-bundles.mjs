#!/usr/bin/env node
/**
 * Remove the previous bundle outputs before tsdown runs.
 *
 * tsdown is configured with `clean: false` on purpose: its entry points live in
 * `lib/types/**`, which is this package's tsc output, so a plain "clean the out
 * dir" would delete the very files tsdown is about to bundle. What must go is
 * only the PREVIOUS bundle layer at the top of `lib` — every emitted `*.js`
 * and its sibling `*.d.ts`. Without this, each build leaves its hashed chunks
 * behind (`auto-review-<hash>.js` × N) and the published tarball ships them all.
 */

import { readdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

// fileURLToPath, not url.pathname: pathname percent-encodes non-ASCII directory
// names, so a checkout under a localized folder would resolve to a path that
// does not exist.
const libPath = fileURLToPath(new URL('../lib/', import.meta.url))

let removed = 0
for (const name of readdirSync(libPath)) {
  const path = join(libPath, name)
  if (statSync(path).isDirectory()) continue
  if (!name.endsWith('.js') && !name.endsWith('.d.ts')) continue
  rmSync(path, { force: true })
  removed += 1
}
console.log(`clean-lib-bundles: removed ${removed} previous bundle files from lib`)
