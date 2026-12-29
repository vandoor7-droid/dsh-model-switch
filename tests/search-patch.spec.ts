import { readFileSync } from 'node:fs'
import { applyEntryPatches, parseEntryYaml, type PatchOptions } from '@deepseek-ai/cordis-plugin-include'
import { expect, it } from 'vitest'

it('preserves existing global search and custom fetch pins through real patch composition', () => {
  // Include 1.2.0 replaced the js-yaml schema export with its own dialect parser.
  const patch = parseEntryYaml(readFileSync(new URL('../cordis.patch.yml', import.meta.url), 'utf8')) as PatchOptions[]
  const entries = [
    { id: 'web', name: '@deepseek-ai/dsh-web', config: { searchProvider: 'previous-search', fetchProvider: 'custom-fetch' } },
    { id: 'subagent', name: '@deepseek-ai/dsh-subagent' },
    { id: 'auto-review', name: '@deepseek-ai/dsh-experimental-auto-review' },
    { id: 'compaction-basic', name: '@deepseek-ai/dsh-compaction-basic' },
    { id: 'session-title-llm', name: '@deepseek-ai/dsh-session-title-first-prompt-llm' },
    // DSH 0.2.1's optional session-titles bundle mounts its own all-prompts row.
    { id: 'optional-session-title-all-prompts', name: '@deepseek-ai/dsh-session-title-all-prompts-llm' },
    // The shipped preset rows stay untouched by this patch: the Host bridges
    // their nested compaction engine at startup instead (src/preset-sync.ts).
    { id: 'preset-standard', name: '@deepseek-ai/dsh-agent-preset' },
    { id: 'preset-ptc', name: '@deepseek-ai/dsh-agent-preset' },
    { id: 'preset-cordis', name: '@deepseek-ai/dsh-agent-preset' },
  ]
  // Include 1.2.0 returns `{ data, index }` instead of the composed entry list.
  const { data: composed } = applyEntryPatches(entries, patch, message => { throw new Error(message) })
  expect(composed.find(entry => entry.id === 'web')?.config).toEqual({ searchProvider: 'previous-search', fetchProvider: 'custom-fetch' })
  expect(composed.find(entry => entry.id === 'compaction-basic')?.disabled).toBe(true)
  expect(composed.some(entry => entry.id === 'model-switch-compaction')).toBe(true)
  // The official title cadence stays the official composition's choice: the
  // patch must not touch either naming row (no enable/disable rewrite of the
  // first-prompt row, no blind disable of the bundle's all-prompts row).
  const namingRow = composed.find(entry => entry.id === 'session-title-llm')
  expect(namingRow?.disabled).toBeUndefined()
  expect(namingRow?.name).toBe('@deepseek-ai/dsh-session-title-first-prompt-llm')
  expect(composed.find(entry => entry.id === 'optional-session-title-all-prompts')?.disabled).toBeUndefined()
  expect(composed.some(entry => entry.id === 'model-switch-session-title')).toBe(true)
  // Disabling keeps the original row in the tree, so the replacement's own row
  // id is what carries the configurable route.
  expect(composed.find(entry => entry.id === 'model-switch-session-title')?.name).toBe('dsh-model-switch/session-title')
  // The third-party adapter rows ride along as plain inserts.
  expect(composed.find(entry => entry.id === 'model-switch-prime-memory-compat')?.name).toBe('dsh-model-switch/prime-memory-compat')
  expect(composed.find(entry => entry.id === 'model-switch-vision-router-compat')?.name).toBe('dsh-model-switch/vision-router-compat')
})

it('keeps the official all-prompts or first-prompt cadence intact across bundle composition', () => {
  const patch = parseEntryYaml(readFileSync(new URL('../cordis.patch.yml', import.meta.url), 'utf8')) as PatchOptions[]
  const rows = [
    { id: 'auto-review', name: '@deepseek-ai/dsh-experimental-auto-review' },
    { id: 'compaction-basic', name: '@deepseek-ai/dsh-compaction-basic' },
    { id: 'session-title-llm', name: '@deepseek-ai/dsh-session-title-first-prompt-llm' },
    { id: 'optional-session-title-all-prompts', name: '@deepseek-ai/dsh-session-title-all-prompts-llm' },
  ]
  // Experimental session-titles bundle on: its patch disabled the first-prompt
  // row and inserted the all-prompts row. Model Switch must leave both untouched.
  const bundleOn = rows.map(row => row.id === 'session-title-llm' ? { ...row, disabled: true } : row)
  const { data: composedOn } = applyEntryPatches(bundleOn, patch, message => { throw new Error(message) })
  expect(composedOn.find(entry => entry.id === 'session-title-llm')?.disabled).toBe(true)
  expect(composedOn.find(entry => entry.id === 'optional-session-title-all-prompts')?.disabled).toBeUndefined()
  // Bundle off: only the base first-prompt row exists, and the patch has no
  // dangling all-prompts target to warn about or rewrite.
  const bundleOff = rows.filter(row => row.id !== 'optional-session-title-all-prompts')
  const { data: composedOff } = applyEntryPatches(bundleOff, patch, message => { throw new Error(message) })
  expect(composedOff.find(entry => entry.id === 'session-title-llm')?.disabled).toBeUndefined()
  expect(composedOff.some(entry => entry.id === 'optional-session-title-all-prompts')).toBe(false)
})
