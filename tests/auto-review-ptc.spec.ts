import { describe, expect, it, vi } from 'vitest'
import type { Context } from '@deepseek-ai/cordis'
import { autoReviewStatus, defensivePermissionPresets, installOfficialReadOnlyFilter, ptcExemptionStatus, skipsReadOnly } from '../src/auto-review.ts'
import { decodeReviewStatus } from '../src/client-contract.ts'

const session = { id: 'local-test-session' } as never
const root = { name: 'run_code', arguments: { code: '1 + 1' }, agent: { session } }

/** Structural registration bench: the genuine official callback decides the result. */
function officialBench(enabled: boolean) {
  let registration: ((this: unknown, ...args: unknown[]) => unknown) | undefined
  let gate: ((exec: unknown, next: () => unknown) => unknown) | undefined
  const skip = vi.fn(() => enabled)
  const host = {
    get(name: string) { return name === 'profileContext' ? { startedBundles: ['@deepseek-ai/dsh-web-app'] } : undefined },
    on(_name: string, callback: typeof registration) { registration = callback },
  }
  const owner = {
    fiber: { entry: { options: { name: '@deepseek-ai/dsh-experimental-auto-review' } } },
    get(name: string) {
      if (name === 'modelSwitch') return { skipOfficialReview: skip }
      if (name === 'permissionPresets') return { current: () => 'auto' }
      return undefined
    },
    on(name: string, callback: typeof gate) { if (name === 'tools/pre-execute') gate = callback; return vi.fn() },
  }
  const original = vi.fn(async (_exec: unknown, _next: () => unknown) => ({ kind: 'deny', reason: 'policy decision' }))
  installOfficialReadOnlyFilter(host as unknown as Context)
  registration!.call(owner, 'tools/pre-execute', original, { prepend: true })
  return { skip, gate: gate!, original }
}

describe('retired root PTC policy', () => {
  it('always reports official root review, without a host capability probe', () => {
    expect(ptcExemptionStatus).toEqual({ active: false, reason: 'official-root-review' })
    expect(Object.isFrozen(ptcExemptionStatus)).toBe(true)
    expect(autoReviewStatus.skippedPtc).toBe(0)
    expect(autoReviewStatus.ptcBlockedInner).toBe(0)
    expect(autoReviewStatus.ptcTrustResets).toBe(0)
  })

  it.each([false, true])('ordinary allowlist preference (%s) cannot authorize root code', enabled => {
    expect(skipsReadOnly({ autoReviewSkipReadOnly: enabled, autoReviewAllowlist: ['run_code'] }, 'run_code', root.arguments)).toBe(false)
  })

  it.each([false, true])('official registration preserves the root denial (%s read preference)', async enabled => {
    const { gate, original, skip } = officialBench(enabled)
    const execute = vi.fn()
    const result = await gate(root, execute)
    expect(result).toEqual({ kind: 'deny', reason: 'policy decision' })
    expect(original).toHaveBeenCalledOnce()
    expect(original).toHaveBeenCalledWith(root, execute)
    expect(skip).not.toHaveBeenCalled()
    expect(execute).not.toHaveBeenCalled()
  })

  it('successive normal root calls remain independently reviewed after a new registration', async () => {
    const first = officialBench(true)
    const second = officialBench(true)
    const execute = vi.fn()
    const results = await Promise.all([first.gate(root, execute), second.gate(root, execute)])
    expect(results).toEqual([{ kind: 'deny', reason: 'policy decision' }, { kind: 'deny', reason: 'policy decision' }])
    expect(first.original).toHaveBeenCalledOnce()
    expect(second.original).toHaveBeenCalledOnce()
    expect(execute).not.toHaveBeenCalled()
  })

  it('fallback permission wrapper never turns root code into a non-auto preset', () => {
    const legacyPreference = vi.fn(() => true)
    const face = defensivePermissionPresets(() => ({ current: () => 'auto', set: vi.fn(), registerAuto: vi.fn() }), { warn: vi.fn() }, () => '', {
      ambient: () => ({ session, tool: 'run_code', arguments: root.arguments }),
      allows: legacyPreference,
    })
    expect(face.current(session)).toBe('auto')
    expect(legacyPreference).not.toHaveBeenCalled()
  })

  it('keeps old status response decoding and the new retired diagnostic', () => {
    expect(decodeReviewStatus({ status: { held: true, allowedCalls: 1, skippedReadOnly: 2 } })).toEqual({ held: true, allowedCalls: 1, skippedReadOnly: 2 })
    const r = decodeReviewStatus({ status: { held: false, allowedCalls: 0, skippedReadOnly: 0, skippedPtc: 0, ptcBlockedInner: 0, ptcTrustResets: 0, ptcState: 'inactive', ptcReason: 'official-root-review' } })
    expect(r).toMatchObject({ skippedPtc: 0, ptcBlockedInner: 0, ptcTrustResets: 0, ptcState: 'inactive', ptcReason: 'official-root-review' })
  })
})
