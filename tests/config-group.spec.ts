import { describe, expect, it } from 'vitest'
import {
  CONFIG_GROUP_ID_MAX_LENGTH,
  configGroupEntryOf,
  configGroupIds,
  configGroupOf,
  dropSessionGroupState,
  normalizeConfigGroups,
  normalizeSessionGroupState,
  SESSION_GROUP_STATE_LIMIT,
  validateConfigGroupId,
  withConfigGroup,
  withSessionGroupState,
  type ConfigGroup,
} from '../src/config-group.js'

/** One complete stored entry, with every route field set. */
function stored(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    groupId: 'deep',
    label: 'Deep',
    mainProvider: 'apigoto',
    mainModel: 'gpt-6.1-sol',
    mainReasoningEffort: 'high',
    compactProvider: 'apigoto',
    compactModel: 'probe-memory',
    autoReviewProvider: 'apigoto',
    autoReviewModel: 'mimo-v2.6-pro',
    subagentProvider: 'apigoto',
    subagentModel: 'mimo-v2.6-pro',
    subagentReasoningEffort: 'max',
    titleProvider: 'apigoto',
    titleModel: 'mimo-v2.6-flash',
    memoryProvider: 'apigoto',
    memoryModel: 'deepseek-flash',
    memoryReasoningEffort: '',
    visionProvider: 'apigoto',
    visionModel: 'glm-5.3',
    contextWindow: 256_000,
    maxOutputTokens: 65_536,
    ...overrides,
  }
}

describe('normalizeConfigGroups', () => {
  it('reads one complete entry', () => {
    expect(normalizeConfigGroups([stored()])).toEqual([{
      groupId: 'deep',
      label: 'Deep',
      main: { provider: 'apigoto', model: 'gpt-6.1-sol', reasoningEffort: 'high' },
      routes: {
        compactProvider: 'apigoto',
        compactModel: 'probe-memory',
        autoReviewProvider: 'apigoto',
        autoReviewModel: 'mimo-v2.6-pro',
        subagentProvider: 'apigoto',
        subagentModel: 'mimo-v2.6-pro',
        subagentReasoningEffort: 'max',
        titleProvider: 'apigoto',
        titleModel: 'mimo-v2.6-flash',
        memoryProvider: 'apigoto',
        memoryModel: 'deepseek-flash',
        visionProvider: 'apigoto',
        visionModel: 'glm-5.3',
      },
      contextWindow: 256_000,
      maxOutputTokens: 65_536,
    }])
  })

  it('keeps stored order and lets the first entry win a repeated id', () => {
    const groups = normalizeConfigGroups([stored({ groupId: 'b' }), stored({ groupId: 'a' }), stored({ groupId: 'b', label: 'second' })])
    expect(configGroupIds(groups)).toEqual(['b', 'a'])
    expect(groups[0]?.label).toBe('Deep')
  })

  it('drops everything that is not a usable group', () => {
    expect(normalizeConfigGroups(undefined)).toEqual([])
    expect(normalizeConfigGroups({ deep: stored() })).toEqual([])
    expect(normalizeConfigGroups([null, 3, [], stored({ groupId: '' }), stored({ groupId: '   ' })])).toEqual([])
    expect(normalizeConfigGroups([stored({ groupId: 'a'.repeat(CONFIG_GROUP_ID_MAX_LENGTH + 1) })])).toEqual([])
    expect(normalizeConfigGroups([stored({ groupId: 'has space' }), stored({ groupId: 'has.dot' })])).toEqual([])
    // A group route is ms-<id> and vision twins append -vision, so that suffix is reserved.
    expect(normalizeConfigGroups([stored({ groupId: 'deep-vision' }), stored({ groupId: 'Deep-VISION' })])).toEqual([])
  })

  it('pins a main model only when both halves are present', () => {
    expect(normalizeConfigGroups([stored({ mainModel: '' })])[0]?.main).toBeUndefined()
    expect(normalizeConfigGroups([stored({ mainProvider: '' })])[0]?.main).toBeUndefined()
    expect(normalizeConfigGroups([stored({ mainReasoningEffort: '' })])[0]?.main)
      .toEqual({ provider: 'apigoto', model: 'gpt-6.1-sol' })
  })

  it('keeps only non-blank route fields and positive integer overrides', () => {
    const group = normalizeConfigGroups([stored({
      compactModel: '',
      titleProvider: 7,
      contextWindow: 0,
      maxOutputTokens: -1,
    })])[0]
    expect(group?.routes.compactModel).toBeUndefined()
    expect(group?.routes.titleProvider).toBeUndefined()
    expect(group?.routes.compactProvider).toBe('apigoto')
    expect(group?.contextWindow).toBeUndefined()
    expect(group?.maxOutputTokens).toBeUndefined()
    const odd = normalizeConfigGroups([stored({ contextWindow: 1.5, maxOutputTokens: '65536' })])[0]
    expect(odd?.contextWindow).toBeUndefined()
    expect(odd?.maxOutputTokens).toBeUndefined()
  })
})

describe('configGroupOf', () => {
  const groups = normalizeConfigGroups([stored({ groupId: 'deep' }), stored({ groupId: 'wide' })])

  it('resolves one id and trims the lookup', () => {
    expect(configGroupOf(groups, 'wide')?.groupId).toBe('wide')
    expect(configGroupOf(groups, '  deep  ')?.groupId).toBe('deep')
  })

  it('has no default group to fall back to', () => {
    expect(configGroupOf(groups, '')).toBeUndefined()
    expect(configGroupOf(groups, 'missing')).toBeUndefined()
    expect(configGroupOf(undefined, 'deep')).toBeUndefined()
  })
})

describe('configGroupEntryOf', () => {
  it('writes every field, with blanks and zeros for what the group leaves unset', () => {
    const group: ConfigGroup = { groupId: 'bare', label: '', main: undefined, routes: { compactModel: 'probe-memory' } }
    expect(configGroupEntryOf(group)).toEqual({
      groupId: 'bare',
      label: '',
      mainProvider: '',
      mainModel: '',
      mainReasoningEffort: '',
      compactProvider: '',
      compactModel: 'probe-memory',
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
      contextWindow: 0,
      maxOutputTokens: 0,
    })
  })

  it('round-trips through storage', () => {
    const groups = normalizeConfigGroups([stored()])
    expect(normalizeConfigGroups([configGroupEntryOf(groups[0]!)])).toEqual(groups)
  })
})

describe('withConfigGroup', () => {
  const storage = [stored({ groupId: 'a' }), stored({ groupId: 'b' }), stored({ groupId: 'c' })]
  const renamed = (id: string): ConfigGroup => ({ groupId: id, label: 'Renamed', main: undefined, routes: {} })

  it('replaces one group in place and leaves the others untouched', () => {
    const rows = withConfigGroup(storage, 'b', renamed('b'))
    expect(rows.map(row => row.groupId)).toEqual(['a', 'b', 'c'])
    expect(rows[1]?.label).toBe('Renamed')
    expect(rows[0]?.label).toBe('Deep')
  })

  it('appends a new group and removes a deleted one', () => {
    expect(withConfigGroup(storage, 'd', renamed('d')).map(row => row.groupId)).toEqual(['a', 'b', 'c', 'd'])
    expect(withConfigGroup(storage, 'b', undefined).map(row => row.groupId)).toEqual(['a', 'c'])
  })

  it('never mutates the input and re-emits only well-formed rows', () => {
    const input = [stored({ groupId: 'a' }), { groupId: '' }, stored({ groupId: 'b' })]
    const snapshot = JSON.stringify(input)
    const rows = withConfigGroup(input, 'a', renamed('a'))
    expect(JSON.stringify(input)).toBe(snapshot)
    expect(rows.map(row => row.groupId)).toEqual(['a', 'b'])
    expect(withConfigGroup(input, 'a', { groupId: 'bad id', label: '', main: undefined, routes: {} }).map(row => row.groupId)).toEqual(['b'])
  })
})

describe('validateConfigGroupId', () => {
  it('applies the frozen id rules', () => {
    expect(validateConfigGroupId('deep')).toEqual({ ok: true, id: 'deep' })
    expect(validateConfigGroupId('  deep  ')).toEqual({ ok: true, id: 'deep' })
    expect(validateConfigGroupId('')).toEqual({ ok: false, reason: 'blank' })
    expect(validateConfigGroupId('a'.repeat(CONFIG_GROUP_ID_MAX_LENGTH + 1))).toEqual({ ok: false, reason: 'too-long' })
    expect(validateConfigGroupId('has space')).toEqual({ ok: false, reason: 'charset' })
    expect(validateConfigGroupId('deep', ['deep'])).toEqual({ ok: false, reason: 'duplicate' })
  })

  it('refuses the reserved vision suffix in any case', () => {
    expect(validateConfigGroupId('deep-vision')).toEqual({ ok: false, reason: 'reserved' })
    expect(validateConfigGroupId('Deep-Vision')).toEqual({ ok: false, reason: 'reserved' })
    expect(validateConfigGroupId('vision')).toEqual({ ok: true, id: 'vision' })
  })
})

describe('session group state', () => {
  it('reads one state with and without a home model', () => {
    expect(normalizeSessionGroupState([
      { session: ' session-1 ', groupId: 'deep', homeProvider: 'apigoto', homeModel: 'gpt-6.1-sol', homeReasoningEffort: 'high' },
      { session: 'session-2', groupId: 'wide' },
    ])).toEqual({
      'session-1': { groupId: 'deep', home: { provider: 'apigoto', model: 'gpt-6.1-sol', reasoningEffort: 'high' } },
      'session-2': { groupId: 'wide' },
    })
  })

  it('drops states that say nothing and lets the last entry win', () => {
    expect(normalizeSessionGroupState(undefined)).toEqual({})
    expect(normalizeSessionGroupState([
      null,
      { session: '', groupId: 'deep' },
      { session: 'session-1', groupId: '' },
      { session: 'session-1', groupId: 'deep', homeProvider: 'apigoto', homeModel: '' },
      { session: 'session-1', groupId: 'a' },
      { session: 'session-1', groupId: 'b' },
    ])).toEqual({ 'session-1': { groupId: 'b' } })
  })

  it('replaces one session, keeps the others in order, and never mutates the input', () => {
    const storage = [
      { session: 'session-1', groupId: 'deep' },
      { session: 'session-2', groupId: 'wide' },
    ]
    const snapshot = JSON.stringify(storage)
    const rows = withSessionGroupState(storage, 'session-1', 'other', { provider: 'apigoto', model: 'gpt-6.1-sol' })
    expect(JSON.stringify(storage)).toBe(snapshot)
    expect(rows).toEqual([
      { session: 'session-2', groupId: 'wide', homeProvider: '', homeModel: '', homeReasoningEffort: '' },
      { session: 'session-1', groupId: 'other', homeProvider: 'apigoto', homeModel: 'gpt-6.1-sol', homeReasoningEffort: '' },
    ])
  })

  it('removes a session that would say nothing', () => {
    const storage = [{ session: 'session-1', groupId: 'deep' }, { session: 'session-2', groupId: 'wide' }]
    expect(withSessionGroupState(storage, 'session-1', '').map(row => row.session)).toEqual(['session-2'])
    expect(withSessionGroupState(storage, 'session-1', '', { provider: 'apigoto', model: 'gpt-6.1-sol' }))
      .toEqual([
        { session: 'session-2', groupId: 'wide', homeProvider: '', homeModel: '', homeReasoningEffort: '' },
        { session: 'session-1', groupId: '', homeProvider: 'apigoto', homeModel: 'gpt-6.1-sol', homeReasoningEffort: '' },
      ])
  })

  it('keeps the stored home when the caller omits one, and drops it only on request', () => {
    const storage = [
      { session: 'session-1', groupId: 'deep', homeProvider: 'ark', homeModel: 'ark-code-latest', homeReasoningEffort: 'low' },
      { session: 'session-2', groupId: 'wide' },
    ]
    const home = { session: 'session-1', homeProvider: 'ark', homeModel: 'ark-code-latest', homeReasoningEffort: 'low' }
    // Leaving keeps the model the session had before it entered.
    expect(withSessionGroupState(storage, 'session-1', '')).toEqual([
      { session: 'session-2', groupId: 'wide', homeProvider: '', homeModel: '', homeReasoningEffort: '' },
      { ...home, groupId: '' },
    ])
    // Moving to another group keeps it too.
    expect(withSessionGroupState(storage, 'session-1', 'gate')).toEqual([
      { session: 'session-2', groupId: 'wide', homeProvider: '', homeModel: '', homeReasoningEffort: '' },
      { ...home, groupId: 'gate' },
    ])
    // A given home replaces it, effort included.
    expect(withSessionGroupState(storage, 'session-1', 'deep', { provider: 'apigoto', model: 'gpt-6.1-sol' })).toEqual([
      { session: 'session-2', groupId: 'wide', homeProvider: '', homeModel: '', homeReasoningEffort: '' },
      { session: 'session-1', groupId: 'deep', homeProvider: 'apigoto', homeModel: 'gpt-6.1-sol', homeReasoningEffort: '' },
    ])
    // Releasing removes the entry, home included; every other session stays.
    expect(dropSessionGroupState(storage, 'session-1')).toEqual([{ session: 'session-2', groupId: 'wide', homeProvider: '', homeModel: '', homeReasoningEffort: '' }])
    expect(dropSessionGroupState(storage, 'session-3')).toEqual([
      { ...home, groupId: 'deep' },
      { session: 'session-2', groupId: 'wide', homeProvider: '', homeModel: '', homeReasoningEffort: '' },
    ])
  })

  it('drops the oldest states past the limit', () => {
    const storage = Array.from({ length: SESSION_GROUP_STATE_LIMIT + 4 }, (_, index) => ({ session: 'session-' + index, groupId: 'deep' }))
    const rows = withSessionGroupState(storage, 'session-new', 'wide')
    expect(rows).toHaveLength(SESSION_GROUP_STATE_LIMIT)
    expect(rows[0]?.session).toBe('session-5')
    expect(rows[rows.length - 1]?.session).toBe('session-new')
  })
})
