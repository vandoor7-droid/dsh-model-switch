import { describe, expect, it } from 'vitest'
import { decodeGroupSwitchView, providerGroupExtrasOf } from '../src/client-contract.js'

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

describe('decodeGroupSwitchView', () => {
  it('keeps the source model a group names', () => {
    const view = decodeGroupSwitchView({
      provider: 'ms-deep',
      activeId: 'deep',
      groups: [
        { id: '', label: '', active: false },
        { id: 'deep', label: 'Deep', active: true, blocked: 'already-active', windowTokens: 128_000, mainProvider: 'apigoto', mainModel: 'gpt-6.1-sol' },
      ],
    })
    expect(view?.groups[1]).toEqual({
      id: 'deep',
      label: 'Deep',
      active: true,
      windowTokens: 128_000,
      blocked: 'already-active',
      mainProvider: 'apigoto',
      mainModel: 'gpt-6.1-sol',
    })
  })

  it('drops a malformed source model instead of failing the view', () => {
    const view = decodeGroupSwitchView({
      provider: 'apigoto',
      activeId: '',
      groups: [
        { id: '', label: '', active: true },
        { id: 'deep', label: 'Deep', active: false, mainProvider: 7, mainModel: '' },
      ],
    })
    expect(view?.groups[1]?.mainProvider).toBeUndefined()
    expect(view?.groups[1]?.mainModel).toBeUndefined()
    expect(decodeGroupSwitchView({ provider: 'apigoto', activeId: '', groups: [] })).toBeUndefined()
    expect(decodeGroupSwitchView(null)).toBeUndefined()
  })
})
