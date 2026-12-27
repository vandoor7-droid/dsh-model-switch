import { describe, expect, it } from 'vitest'
import { DELEGATED_ROUTE_LABELS, configGroupRoutes } from '../src/client/ConfigGroupsCard.js'

describe('configGroupRoutes', () => {
  it('offers every capability row while this plugin owns the plane', () => {
    const labels = configGroupRoutes(false).map(route => route.label)
    expect(labels).toEqual(['compaction', 'autoReview', 'sessionTitle', 'memory', 'vision', 'subagent', 'timelineReport'])
  })

  it('drops the three the official auxiliary plane owns', () => {
    const labels = configGroupRoutes(true).map(route => route.label)
    expect(labels).toEqual(['compaction', 'memory', 'vision', 'subagent'])
    for (const delegated of DELEGATED_ROUTE_LABELS) expect(labels).not.toContain(delegated)
  })

  it('never mutates the shared row list', () => {
    const first = configGroupRoutes(true)
    expect(configGroupRoutes(false)).toHaveLength(7)
    expect(first).toHaveLength(4)
  })
})