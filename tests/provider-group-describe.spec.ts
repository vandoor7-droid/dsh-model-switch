import { describe, expect, it } from 'vitest'
import { groupIdsOf, normalizeProviderGroupExtras, normalizeProviderGroups } from '../src/provider-group.js'

/**
 * The settings card derives its group list from the value `settings/describe` hands
 * the client, so this pins that derivation against a real describe payload.
 *
 * The payload below is the shape the Host actually returns: one entry per stored
 * group, where the default group carries a blank `groupId` and an extra group
 * carries its own id plus a label.
 */
const DESCRIBE_PROVIDER_GROUPS = [
  { provider: 'ark', groupId: '', label: '', compactProvider: 'ark', compactModel: 'ark-code-latest' },
  { provider: 'apigoto', groupId: '', label: '', compactProvider: 'apigoto', compactModel: 'mimo-v2.6-flash' },
  { provider: 'apigoto', groupId: 'deep', label: 'Deep', compactProvider: 'apigoto', compactModel: 'mimo-v2.6-pro' },
]

describe('settings card group derivation', () => {
  it('lists the default group plus the extras for the provider that owns them', () => {
    const groups = normalizeProviderGroups(DESCRIBE_PROVIDER_GROUPS)
    const extras = normalizeProviderGroupExtras(DESCRIBE_PROVIDER_GROUPS)
    expect(groupIdsOf(groups, extras, 'apigoto')).toEqual(['', 'deep'])
  })

  it('lists only the default group for a provider with no extra group', () => {
    const groups = normalizeProviderGroups(DESCRIBE_PROVIDER_GROUPS)
    const extras = normalizeProviderGroupExtras(DESCRIBE_PROVIDER_GROUPS)
    // This is the state the card was actually showing when the option list read
    // ['—', '默认组']: the selected provider was ark, which has no extras.
    expect(groupIdsOf(groups, extras, 'ark')).toEqual([''])
  })
})
