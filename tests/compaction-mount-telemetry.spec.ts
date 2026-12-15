/**
 * Mount telemetry: the counter a replay-driven remount has to be visible in.
 *
 * The row builds a fresh ledger per `apply()`, so a per-row counter restarts at 1 on
 * every profile-patch replay. These cases pin the process-wide behaviour the lab
 * evidence and the cooldown policy both depend on.
 */
import { describe, expect, it } from 'vitest'
import { recordMount, type CompactionMountTelemetry } from '../src/compaction.ts'

describe('recordMount', () => {
  it('counts mounts and labels the first one without a gap', () => {
    const ledger: CompactionMountTelemetry = { mounts: 0, lastMountAt: 0 }
    expect(recordMount(ledger, 1_000)).toBe('#1')
    expect(ledger).toEqual({ mounts: 1, lastMountAt: 1_000 })
  })

  it('reports the gap to the previous mount, which is the churn signature', () => {
    const ledger: CompactionMountTelemetry = { mounts: 0, lastMountAt: 0 }
    recordMount(ledger, 1_000)
    expect(recordMount(ledger, 3_500)).toBe('#2, 2500 ms after the previous one')
    // A replay lands seconds after its predecessor; a real change is minutes apart.
    expect(recordMount(ledger, 4_000)).toBe('#3, 500 ms after the previous one')
    expect(ledger.mounts).toBe(3)
  })

  it('keeps counting across a fresh row ledger, because it is process-wide', () => {
    const ledger: CompactionMountTelemetry = { mounts: 7, lastMountAt: 10_000 }
    expect(recordMount(ledger, 12_000)).toBe('#8, 2000 ms after the previous one')
  })
})