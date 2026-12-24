import { describe, expect, it, beforeEach } from 'vitest'
import {
  DELEGATED_TASKS,
  applyMigration,
  auxiliaryDelegationStatus,
  auxiliaryServiceOf,
  declaredTasksOf,
  delegationStateOf,
  migrationWritesOf,
  resetAuxiliaryDelegationStatus,
} from '../src/auxiliary-model-compat.js'

const serviceOf = (ids: string[]) => ({ list: () => ids.map(id => ({ id })) })
const allTasks = [...DELEGATED_TASKS]

describe('auxiliary-model delegation', () => {
  beforeEach(() => { resetAuxiliaryDelegationStatus() })

  it('reads the service only when it exposes list()', () => {
    expect(auxiliaryServiceOf(name => (name === 'auxiliaryModel' ? serviceOf(allTasks) : undefined))).toBeDefined()
    expect(auxiliaryServiceOf(() => undefined)).toBeUndefined()
    expect(auxiliaryServiceOf(() => ({ list: 'nope' }))).toBeUndefined()
  })

  it('reads declared task ids and treats an unreadable list as empty', () => {
    expect(declaredTasksOf(serviceOf(['session-title', 'translation']))).toEqual(['session-title', 'translation'])
    expect(declaredTasksOf({ list: () => { throw new Error('boom') } })).toEqual([])
    expect(declaredTasksOf({ list: () => null as never })).toEqual([])
  })

  it('withdraws whenever the service exists, whatever it declares', () => {
    // The shipped slot rows only register preferences, so an empty list proves
    // nothing about the official plane; the service itself is the signal.
    expect(delegationStateOf(serviceOf(allTasks)).state).toBe('official')
    expect(delegationStateOf(serviceOf([])).state).toBe('official')
    expect(delegationStateOf(serviceOf(['session-title'])).state).toBe('official')
    expect(delegationStateOf(serviceOf(['session-title'])).missing).toEqual(['auto-review', 'timeline-report'])
    expect(delegationStateOf(undefined).state).toBe('plugin')
  })

  it('honours the operator override in both directions', () => {
    expect(delegationStateOf(serviceOf(allTasks), 'plugin').state).toBe('plugin')
    expect(delegationStateOf(undefined, 'official').state).toBe('official')
    expect(delegationStateOf(serviceOf(allTasks), 'auto').state).toBe('official')
  })

  it('migrates only explicit pins, one official row per task', () => {
    const writes = migrationWritesOf({
      titleProvider: 'probe', titleModel: 'probe-title', titleReasoningEffort: 'low',
      autoReviewProvider: '', autoReviewModel: 'ignored',
      timelineReportProvider: 'probe', timelineReportModel: 'probe-timeline',
    })
    expect(writes).toEqual([
      { ns: 'auxiliary-model-session-title', value: { model: { provider: 'probe', model: 'probe-title' }, reasoningEffort: 'low' } },
      { ns: 'auxiliary-model-timeline-report', value: { model: { provider: 'probe', model: 'probe-timeline' } } },
    ])
  })

  it('migrates each task namespace once, never starving the later rows', async () => {
    // Each withdrawing row calls in on its own; a single global marker used to
    // let the first row (title) starve timeline and auto review.
    const seen: string[] = []
    const update = async (ns: string) => { seen.push(ns) }
    await applyMigration([{ ns: 'auxiliary-model-session-title', value: { model: { provider: 'p', model: 'm' } } }], update)
    await applyMigration([{ ns: 'auxiliary-model-timeline-report', value: { model: { provider: 'p', model: 'm' } } }], update)
    expect(seen).toEqual(['auxiliary-model-session-title', 'auxiliary-model-timeline-report'])
    await applyMigration([{ ns: 'auxiliary-model-timeline-report', value: { model: { provider: 'p', model: 'm' } } }], update)
    expect(seen).toHaveLength(2)
  })

  it('records a failed migration without throwing', async () => {
    const writes = [{ ns: 'auxiliary-model-session-title', value: { model: { provider: 'p', model: 'm' } } }]
    const failed = await applyMigration(writes, async () => { throw new Error('denied') })
    expect(failed).toBe(false)
    expect(auxiliaryDelegationStatus.migrationFailed).toContain('denied')
    const ok = await applyMigration(writes, async () => {})
    expect(ok).toBe(true)
    expect(auxiliaryDelegationStatus.migratedAt).not.toBeNull()
  })
})
