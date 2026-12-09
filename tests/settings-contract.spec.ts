import { describe, expect, it } from 'vitest'
import { providerGroupExtrasOf } from '../src/client-contract.js'

describe('providerGroupExtrasOf', () => {
  it('lists the extra groups and skips the default one', () => {
    const rows = providerGroupExtrasOf([
      { provider: 'codex', compactProvider: 'codex', compactModel: 'fast' },
      { provider: 'codex', groupId: 'deep', label: 'Deep', compactProvider: 'codex', compactModel: 'slow' },
      { provider: 'grok', groupId: 'cheap', label: '', compactProvider: 'grok', compactModel: 'mini' },
    ])
    expect(rows).toEqual([
      { provider: 'codex', groupId: 'deep', label: 'Deep' },
      { provider: 'grok', groupId: 'cheap', label: '' },
    ])
  })

  it('drops junk rows instead of throwing', () => {
    expect(providerGroupExtrasOf([
      null as never,
      { provider: '', groupId: 'deep' },
      { provider: 'codex', groupId: '   ' },
      { provider: 'codex', groupId: 'ok' },
    ])).toEqual([{ provider: 'codex', groupId: 'ok', label: '' }])
  })

  it('returns an empty list for absent or non-array storage', () => {
    expect(providerGroupExtrasOf(undefined)).toEqual([])
    expect(providerGroupExtrasOf('junk' as never)).toEqual([])
  })
})
