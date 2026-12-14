import { describe, expect, it } from 'vitest'
import {
  canonicalGroupProvider,
  entryOf,
  allGroupsOf,
  groupIdsOf,
  groupLabelOf,
  groupOf,
  groupOfCanonical,
  groupOfId,
  normalizeGroupId,
  normalizeProviderGroupExtras,
  normalizeProviderGroups,
  validateGroupId,
  withProviderGroup,
  withProviderGroupExtra,
} from '../src/provider-group.js'

describe('normalizeProviderGroups', () => {
  it('returns an empty map for every non-object input', () => {
    expect(normalizeProviderGroups(undefined)).toEqual({})
    expect(normalizeProviderGroups(null)).toEqual({})
    expect(normalizeProviderGroups('[]')).toEqual({})
    expect(normalizeProviderGroups(42)).toEqual({})
    expect(normalizeProviderGroups(true)).toEqual({})
    expect(normalizeProviderGroups([])).toEqual({})
    expect(normalizeProviderGroups([null, 42, 'x', []])).toEqual({})
  })
  it('reads stored entries, stripping blank fields, unknown fields, and blank providers', () => {
    expect(normalizeProviderGroups([
      { provider: 'codex', compactProvider: 'codex', compactModel: 'gpt', subagentModel: '   ', autoReviewProvider: 7, searchProvider: 'leak' },
      { provider: '   ' },
      { provider: 'deepseek' },
      'junk',
    ])).toEqual({
      codex: { compactProvider: 'codex', compactModel: 'gpt' },
      deepseek: {},
    })
  })
  it('keeps a later duplicate provider and rejects a record value that is not an object', () => {
    expect(normalizeProviderGroups([
      { provider: 'codex', compactProvider: 'old' },
      { provider: 'codex', compactProvider: 'new' },
    ])).toEqual({ codex: { compactProvider: 'new' } })
    expect(normalizeProviderGroups({ codex: 'junk', grok: { compactProvider: 'grok' } })).toEqual({ grok: { compactProvider: 'grok' } })
  })
  it('drops blank record keys and blank fields as if they were absent', () => {
    expect(normalizeProviderGroups({ '  ': { compactProvider: 'x' }, codex: { subagentModel: '   ' } })).toEqual({ codex: {} })
  })
  it('treats a literal __proto__ provider id as data, never as a prototype', () => {
    const raw: unknown = JSON.parse('{"__proto__": {"compactProvider": "x"}, "codex": {}}')
    const groups = normalizeProviderGroups(raw)
    expect(Object.getPrototypeOf(groups)).toBe(Object.prototype)
    expect(Object.prototype.hasOwnProperty.call(groups, '__proto__')).toBe(true)
    expect(groupOf(groups, '__proto__')).toEqual({ compactProvider: 'x' })
  })
})

describe('groupOf', () => {
  it('distinguishes no group from a group pinned to every default', () => {
    const groups = normalizeProviderGroups([{ provider: 'codex' }])
    expect(groupOf(undefined, 'codex')).toBeUndefined()
    expect(groupOf(groups, '')).toBeUndefined()
    expect(groupOf(groups, 'deepseek')).toBeUndefined()
    expect(groupOf(groups, 'codex')).toEqual({})
  })
})

describe('entryOf', () => {
  it('produces a complete storage entry with blanks for absent fields', () => {
    expect(entryOf('codex', { compactProvider: 'codex', compactModel: 'gpt' })).toEqual({
      provider: 'codex',
      compactProvider: 'codex',
      compactModel: 'gpt',
      autoReviewProvider: '',
      autoReviewModel: '',
      subagentProvider: '',
      subagentModel: '',
      subagentReasoningEffort: '',
      titleProvider: '',
      titleModel: '',
      memoryProvider: '',
      memoryModel: '',
      memoryReasoningEffort: '',
      visionProvider: '',
      visionModel: '',
      timelineReportProvider: '',
      timelineReportModel: '',
      timelineReportReasoningEffort: '',
    })
  })
  it('stores a pinned naming route alongside the other capabilities', () => {
    expect(entryOf('deepseek', { titleProvider: 'deepseek', titleModel: 'deep-mini' })).toEqual({
      provider: 'deepseek',
      compactProvider: '',
      compactModel: '',
      autoReviewProvider: '',
      autoReviewModel: '',
      subagentProvider: '',
      subagentModel: '',
      subagentReasoningEffort: '',
      titleProvider: 'deepseek',
      titleModel: 'deep-mini',
      memoryProvider: '',
      memoryModel: '',
      memoryReasoningEffort: '',
      visionProvider: '',
      visionModel: '',
      timelineReportProvider: '',
      timelineReportModel: '',
      timelineReportReasoningEffort: '',
    })
  })
  it('stores a pinned report route alongside the other capabilities', () => {
    expect(entryOf('deepseek', { timelineReportProvider: 'cheap', timelineReportModel: 'tiny' })).toMatchObject({
      timelineReportProvider: 'cheap',
      timelineReportModel: 'tiny',
      timelineReportReasoningEffort: '',
    })
  })
})

describe('withProviderGroup', () => {
  it('adds a group to an empty storage without mutating the input', () => {
    const storage: unknown = undefined
    expect(withProviderGroup(storage, 'codex', { compactProvider: 'codex', compactModel: 'gpt' })).toEqual([
      entryOf('codex', { compactProvider: 'codex', compactModel: 'gpt' }),
    ])
    expect(storage).toBeUndefined()
  })
  it('replaces one provider and re-normalizes every other entry', () => {
    const storage = [
      { provider: 'deepseek', compactProvider: 'deepseek', compactModel: 'deep-chat', subagentModel: '' },
      { provider: 'codex', compactProvider: 'old' },
      'junk' as never,
    ]
    const next = withProviderGroup(storage, 'codex', {})
    expect(next).toEqual([
      entryOf('deepseek', { compactProvider: 'deepseek', compactModel: 'deep-chat' }),
      entryOf('codex', {}),
    ])
    expect(storage[2]).toBe('junk')
  })
  it('removes only the requested provider', () => {
    const storage = [entryOf('codex', {}), entryOf('deepseek', { compactProvider: 'deepseek', compactModel: 'deep-chat' })]
    expect(withProviderGroup(storage, 'codex', undefined)).toEqual([
      entryOf('deepseek', { compactProvider: 'deepseek', compactModel: 'deep-chat' }),
    ])
  })
  it('only normalizes on a blank provider', () => {
    expect(withProviderGroup([{ provider: 'codex', compactProvider: 'codex' }], '  ', {})).toEqual([
      entryOf('codex', { compactProvider: 'codex' }),
    ])
  })
  it('accepts a hand-written record form when replacing', () => {
    expect(withProviderGroup({ codex: { compactProvider: 'codex' } }, 'grok', { compactProvider: 'grok', compactModel: 'fast' })).toEqual([
      entryOf('codex', { compactProvider: 'codex' }),
      entryOf('grok', { compactProvider: 'grok', compactModel: 'fast' }),
    ])
  })
})

describe('canonicalGroupProvider', () => {
  it('strips one trailing -vision when the base is non-empty', () => {
    expect(canonicalGroupProvider('yijia925-vision')).toBe('yijia925')
    expect(canonicalGroupProvider('a-b-vision')).toBe('a-b')
  })

  it('keeps ids without the twin suffix and a bare suffix', () => {
    expect(canonicalGroupProvider('apigoto')).toBe('apigoto')
    expect(canonicalGroupProvider('-vision')).toBe('-vision')
  })
})

describe('twin group folding', () => {
  it('folds a twin group into its base, base fields winning', () => {
    const groups = normalizeProviderGroups([
      { provider: 'yijia925', compactProvider: 'yijia925', compactModel: 'glm-5.3-flash' },
      { provider: 'yijia925-vision', compactProvider: 'other', titleProvider: 'yijia925', titleModel: 'glm-5.3' },
    ])
    expect(groups).toEqual({
      yijia925: { compactProvider: 'yijia925', compactModel: 'glm-5.3-flash', titleProvider: 'yijia925', titleModel: 'glm-5.3' },
    })
  })

  it('rekeys a twin group whose base has no entry', () => {
    expect(normalizeProviderGroups([{ provider: 'yijia925-vision', memoryProvider: 'yijia925', memoryModel: 'glm-5.3-flash' }])).toEqual({
      yijia925: { memoryProvider: 'yijia925', memoryModel: 'glm-5.3-flash' },
    })
  })

  it('leaves providers without the suffix untouched', () => {
    expect(normalizeProviderGroups([{ provider: 'codex' }, { provider: 'grok' }])).toEqual({ codex: {}, grok: {} })
  })
})

describe('groupOfCanonical', () => {
  it('resolves a twin key to the base group first', () => {
    const groups = normalizeProviderGroups([{ provider: 'yijia925', compactProvider: 'yijia925', compactModel: 'glm-5.3-flash' }])
    expect(groupOfCanonical(groups, 'yijia925-vision')).toEqual({ compactProvider: 'yijia925', compactModel: 'glm-5.3-flash' })
    expect(groupOfCanonical(groups, 'yijia925')).toEqual({ compactProvider: 'yijia925', compactModel: 'glm-5.3-flash' })
  })

  it('falls back to the raw key for a twin-only stored group', () => {
    // Hand-written storage that normalization has not folded yet.
    const groups = { 'yijia925-vision': { compactProvider: 'yijia925' } } as never
    expect(groupOfCanonical(groups, 'yijia925-vision')).toEqual({ compactProvider: 'yijia925' })
  })

  it('returns undefined for blank or unknown providers', () => {
    const groups = normalizeProviderGroups([{ provider: 'codex' }])
    expect(groupOfCanonical(groups, '')).toBeUndefined()
    expect(groupOfCanonical(groups, 'deepseek')).toBeUndefined()
    expect(groupOfCanonical(undefined, 'codex')).toBeUndefined()
  })
})


/**
 * Multiple groups per provider (2026-12-09).
 *
 * The default group keeps living in the flat map so every pre-existing reader
 * and fixture is untouched; the extras ride the same stored array under a
 * non-blank `groupId`.
 */
describe('provider group extras', () => {
  const STORED = [
    { provider: 'codex', compactProvider: 'codex', compactModel: 'fast' },
    { provider: 'codex', groupId: 'deep', label: 'Deep', compactProvider: 'codex', compactModel: 'slow' },
  ]

  it('keeps the default group in the flat map and the extras out of it', () => {
    const groups = normalizeProviderGroups(STORED)
    expect(groups).toEqual({ codex: { compactProvider: 'codex', compactModel: 'fast' } })
    const extras = normalizeProviderGroupExtras(STORED)
    expect(extras).toEqual({
      codex: { deep: { group: { compactProvider: 'codex', compactModel: 'slow' }, label: 'Deep' } },
    })
  })

  it('resolves a pinned group, and falls back to the default for a blank or unknown id', () => {
    const groups = normalizeProviderGroups(STORED)
    const extras = normalizeProviderGroupExtras(STORED)
    expect(groupOfId(groups, extras, 'codex', 'deep')?.compactModel).toBe('slow')
    expect(groupOfId(groups, extras, 'codex', '')?.compactModel).toBe('fast')
    expect(groupOfId(groups, extras, 'codex', 'nope')?.compactModel).toBe('fast')
    // A vision twin resolves its base provider's groups.
    expect(groupOfId(groups, extras, 'codex-vision', 'deep')?.compactModel).toBe('slow')
    expect(groupOfId(groups, extras, 'other', 'deep')).toBeUndefined()
  })

  it('lists ids default-first and exposes no ids for a provider with no groups', () => {
    const groups = normalizeProviderGroups(STORED)
    const extras = normalizeProviderGroupExtras(STORED)
    expect(groupIdsOf(groups, extras, 'codex')).toEqual(['', 'deep'])
    expect(groupIdsOf(groups, extras, 'absent')).toEqual([])
    expect(groupLabelOf(extras, 'codex', 'deep')).toBe('Deep')
    expect(groupLabelOf(extras, 'codex', '')).toBe('')
  })

  it('collects every group for capability scans', () => {
    const groups = normalizeProviderGroups(STORED)
    const extras = normalizeProviderGroupExtras(STORED)
    expect(allGroupsOf(groups, extras, 'codex').map(item => item.compactModel)).toEqual(['fast', 'slow'])
    expect(allGroupsOf(groups, extras, 'absent')).toEqual([])
  })

  it('writes an extra group without dropping the default one, and removes it again', () => {
    const withDeep = withProviderGroupExtra(STORED, 'codex', 'cheap', { compactProvider: 'codex', compactModel: 'mini' }, 'Cheap')
    expect(normalizeProviderGroups(withDeep)).toEqual({ codex: { compactProvider: 'codex', compactModel: 'fast' } })
    expect(Object.keys(normalizeProviderGroupExtras(withDeep)['codex']!)).toEqual(['deep', 'cheap'])
    const removed = withProviderGroupExtra(withDeep, 'codex', 'cheap', undefined)
    expect(Object.keys(normalizeProviderGroupExtras(removed)['codex']!)).toEqual(['deep'])
  })

  it('keeps extras when the default group is rewritten', () => {
    const rewritten = withProviderGroup(STORED, 'codex', { compactProvider: 'codex', compactModel: 'turbo' })
    expect(normalizeProviderGroups(rewritten)).toEqual({ codex: { compactProvider: 'codex', compactModel: 'turbo' } })
    expect(normalizeProviderGroupExtras(rewritten)['codex']!['deep']!.label).toBe('Deep')
  })

  it('ignores a blank group id so the default group cannot be shadowed', () => {
    const rows = withProviderGroupExtra(STORED, 'codex', '', { compactModel: 'hijack' })
    expect(normalizeProviderGroups(rows)).toEqual({ codex: { compactProvider: 'codex', compactModel: 'fast' } })
    expect(normalizeProviderGroupExtras(rows)['codex']!['deep']!.label).toBe('Deep')
  })
})

describe('validateGroupId', () => {
  it('trims a usable id and reports it as the canonical form', () => {
    expect(normalizeGroupId('  deep-2  ')).toBe('deep-2')
    expect(validateGroupId('  deep-2  ')).toEqual({ ok: true, id: 'deep-2' })
  })

  it('refuses blank input instead of treating it as the default group', () => {
    // A blank id would collide with the default group's own '' id, so creating
    // one is refused rather than silently shadowing the default.
    expect(validateGroupId('')).toEqual({ ok: false, reason: 'blank' })
    expect(validateGroupId('   ')).toEqual({ ok: false, reason: 'blank' })
    expect(validateGroupId(undefined)).toEqual({ ok: false, reason: 'blank' })
    expect(validateGroupId(42)).toEqual({ ok: false, reason: 'blank' })
  })

  it('refuses an id longer than the stored settings key allows', () => {
    expect(validateGroupId('a'.repeat(32))).toEqual({ ok: true, id: 'a'.repeat(32) })
    expect(validateGroupId('a'.repeat(33))).toEqual({ ok: false, reason: 'too-long' })
  })

  it('refuses characters that would not survive a settings path', () => {
    expect(validateGroupId('deep.group')).toEqual({ ok: false, reason: 'charset' })
    expect(validateGroupId('deep group')).toEqual({ ok: false, reason: 'charset' })
    expect(validateGroupId('深')).toEqual({ ok: false, reason: 'charset' })
    expect(validateGroupId('deep/2')).toEqual({ ok: false, reason: 'charset' })
    expect(validateGroupId('deep_2-3')).toEqual({ ok: true, id: 'deep_2-3' })
  })

  it('refuses an id the provider already exposes', () => {
    // '' is the default group's id and never competes with a typed name.
    expect(validateGroupId('deep', ['', 'deep'])).toEqual({ ok: false, reason: 'duplicate' })
    expect(validateGroupId('cheap', ['', 'deep'])).toEqual({ ok: true, id: 'cheap' })
  })

  it('keeps the staged id distinct from every stored id', () => {
    // The staged id is what the select lists before the first save, so it has to
    // pass the same check the save will apply.
    const stored = ['', 'deep']
    const check = validateGroupId('  cheap ', stored)
    expect(check).toEqual({ ok: true, id: 'cheap' })
    if (check.ok) expect(stored.includes(check.id)).toBe(false)
  })
})
