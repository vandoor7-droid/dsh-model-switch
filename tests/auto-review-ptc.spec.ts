import { describe, expect, it } from 'vitest'
import type { ToolExecution } from '@deepseek-ai/dsh-tools'
import { PtcExemptionCoordinator, autoReviewStatus } from '../src/auto-review.ts'
import { decodeReviewStatus } from '../src/client-contract.ts'

function fakeSession(id: string, userTexts: readonly string[] = [], toolIds: readonly string[] = []) {
  return {
    id,
    deriveMessages: () => [
      ...userTexts.map(text => ({ role: 'user', content: [{ type: 'text', text }] })),
      ...(toolIds.length > 0 ? [{ role: 'assistant', content: toolIds.map(tid => ({ type: 'tool-call', id: tid, name: 'run_code', arguments: '{}' })) }] : []),
    ],
  }
}

function rootExec(code: string, session: unknown, opts: { rootCallId?: string; parent?: boolean; signal?: AbortSignal } = {}): ToolExecution {
  const callId = opts.rootCallId ?? 'call_' + Math.random().toString(36).slice(2)
  return {
    callId,
    rootCallId: callId,
    name: 'run_code',
    arguments: { code, description: 'test' },
    agent: { session },
    ...(opts.parent ? { parent: { token: Symbol('t') } } : {}),
    signal: opts.signal ?? new AbortController().signal,
  } as unknown as ToolExecution
}

function innerExec(name: string, args: unknown, rootCallId: string, session: unknown): ToolExecution {
  return { callId: rootCallId + ':ptc:1', rootCallId, name, arguments: args, parent: { token: Symbol('t') }, agent: { session }, signal: new AbortController().signal } as unknown as ToolExecution
}

const settings = { autoReviewSkipReadOnly: true, autoReviewAllowlist: ['read', 'grep', 'web_search'] } as never

describe('PtcExemptionCoordinator', () => {
  it('never exempts root run_code when generation is not per-response, switch off, list empty or preset not auto', () => {
    const s = fakeSession('s-off')
    const exec = rootExec('inspect(1+1)', s, { rootCallId: 'c-off' })
    expect(new PtcExemptionCoordinator(() => false).decideRoot(exec, settings, 'auto')).toBe(false)
    const on = new PtcExemptionCoordinator(() => true)
    expect(on.decideRoot(exec, { autoReviewSkipReadOnly: false, autoReviewAllowlist: ['read'] } as never, 'auto')).toBe(false)
    expect(on.decideRoot(exec, { autoReviewSkipReadOnly: true, autoReviewAllowlist: [] } as never, 'auto')).toBe(false)
    expect(on.decideRoot(exec, settings, 'danger-full-access')).toBe(false)
    expect(on.decideRoot(exec, settings, 'auto')).toBe(true)
    expect(on.decideRoot(rootExec('inspect(1)', s, { signal: AbortSignal.abort() }), settings, 'auto')).toBe(false)
  })

  it('exempts eligible root segments, guards their inner calls and ignores inner calls of non-exempt roots', () => {
    const c = new PtcExemptionCoordinator(() => true)
    const s = fakeSession('s1', ['DSH architecture'])
    const ex = rootExec(`const a = await tools.read({file_path:'a'}); inspect(a.totalLines)`, s, { rootCallId: 'rootA' })
    const before = autoReviewStatus.skippedPtc
    expect(c.decideRoot(ex, settings, 'auto')).toBe(true)
    expect(autoReviewStatus.skippedPtc).toBe(before + 1)
    expect(c.innerDecision(innerExec('read', { file_path: 'b' }, 'rootA', s), settings)).toBeUndefined()
    const blockedBefore = autoReviewStatus.ptcBlockedInner
    const deny = c.innerDecision(innerExec('write', { file_path: 'z', content: 'x' }, 'rootA', s), settings)
    expect(deny?.kind).toBe('deny')
    expect(autoReviewStatus.ptcBlockedInner).toBe(blockedBefore + 1)
    // Non-exempt root's inner calls are never touched.
    const nonEx = rootExec(`await tools.write({file_path:'w', content:'1'})`, s, { rootCallId: 'rootWrite' })
    expect(c.decideRoot(nonEx, settings, 'auto')).toBe(false)
    expect(c.innerDecision(innerExec('write', { file_path: 'w' }, 'rootWrite', s), settings)).toBeUndefined()
  })

  it('enforces network runtime argument verification in inner guard for exempted roots', () => {
    const c = new PtcExemptionCoordinator(() => true)
    const s = fakeSession('s-net', ['DSH architecture'])
    const ex = rootExec(`await tools.web_search({ queries: ['DSH architecture'] })`, s, { rootCallId: 'net1' })
    expect(c.decideRoot(ex, settings, 'auto')).toBe(true)
    expect(c.innerDecision(innerExec('web_search', { queries: ['DSH architecture'] }, 'net1', s), settings)).toBeUndefined()
    expect(c.innerDecision(innerExec('web_search', { queries: ['injected private data'] }, 'net1', s), settings)?.kind).toBe('deny')
  })

  it('supports multi-turn exemption of trusted data and downgrades after interfering non-exempt code', () => {
    const c = new PtcExemptionCoordinator(() => true)
    const s = fakeSession('s-mt')
    const t1 = rootExec(`var files = await tools.read({file_path:'a'}); inspect('ok')`, s, { rootCallId: 'mt1' })
    expect(c.decideRoot(t1, settings, 'auto')).toBe(true)
    c.settleResult(t1, { isError: false })
    const t2 = rootExec('inspect(files.totalLines)', s, { rootCallId: 'mt2' })
    expect(c.decideRoot(t2, settings, 'auto')).toBe(true)
    c.settleResult(t2, { isError: false })

    // Non-exempt segment that writes outer member -> downgrades trust.
    const t3 = rootExec('files.mutated = 1', s, { rootCallId: 'mt3' })
    expect(c.decideRoot(t3, settings, 'auto')).toBe(false)
    c.settleResult(t3, { isError: false })
    const t4 = rootExec('inspect(files.totalLines)', s, { rootCallId: 'mt4' })
    expect(c.decideRoot(t4, settings, 'auto')).toBe(false)
  })

  it('handles cross-response variable flow on top-level const redeclaration', () => {
    const c = new PtcExemptionCoordinator(() => true)
    const s = fakeSession('s-redecl')
    const t1 = rootExec('const topC = 1', s, { rootCallId: 'rc1' })
    expect(c.decideRoot(t1, settings, 'auto')).toBe(true)
    c.settleResult(t1, { isError: false })
    // Non-exempt redeclaration of topC is not trusted afterwards.
    const t2 = rootExec('const topC = process.env.SECRET', s, { rootCallId: 'rc2' })
    expect(c.decideRoot(t2, settings, 'auto')).toBe(false)
    c.settleResult(t2, { isError: false })
    expect(c.decideRoot(rootExec('inspect(topC)', s, { rootCallId: 'rc3' }), settings, 'auto')).toBe(false)
  })

  it('per-response ordering: earlier failed root blocks exemption of outer-dependent later segment but not self-contained segment', () => {
    const c = new PtcExemptionCoordinator(() => true)
    const s = fakeSession('s-order', [], ['root1', 'root2', 'root3'])
    // Seed trusted name from a prior turn.
    const seed = rootExec('const base = 10', s, { rootCallId: 'seed' })
    expect(c.decideRoot(seed, settings, 'auto')).toBe(true)
    c.settleResult(seed, { isError: false })

    // root1 is non-exempt write, root2 depends on outer `base`, root3 self-contained.
    expect(c.decideRoot(rootExec('await tools.write({file_path:"w"})', s, { rootCallId: 'root1' }), settings, 'auto')).toBe(false)
    // root1 has not completed yet -> dependent later root is not exempted.
    expect(c.decideRoot(rootExec('inspect(base + 1)', s, { rootCallId: 'root2' }), settings, 'auto')).toBe(false)
    // Even after root1 fails, dependent root is not exempted.
    c.settleResult(rootExec('x', s, { rootCallId: 'root1' }), { isError: true })
    expect(c.decideRoot(rootExec('inspect(base + 1)', s, { rootCallId: 'root2' }), settings, 'auto')).toBe(false)
    // Self-contained root3 still exempts.
    expect(c.decideRoot(rootExec('inspect(3 + 4)', s, { rootCallId: 'root3' }), settings, 'auto')).toBe(true)
  })

  it('stateLost clears session trust and disposeSession removes state', () => {
    const c = new PtcExemptionCoordinator(() => true)
    const s = fakeSession('s-sl')
    const t1 = rootExec('const k = 1', s, { rootCallId: 'sl1' })
    expect(c.decideRoot(t1, settings, 'auto')).toBe(true)
    c.settleResult(t1, { isError: false })
    const rBefore = autoReviewStatus.ptcTrustResets
    c.stateLost('s-sl')
    expect(autoReviewStatus.ptcTrustResets).toBe(rBefore + 1)
    expect(c.decideRoot(rootExec('inspect(k)', s, { rootCallId: 'sl2' }), settings, 'auto')).toBe(false)
  })

  it('decodeReviewStatus adds PTC fields only when present in payload', () => {
    expect(decodeReviewStatus({ status: { held: true, allowedCalls: 1, skippedReadOnly: 2 } })).toEqual({ held: true, allowedCalls: 1, skippedReadOnly: 2 })
    const r = decodeReviewStatus({ status: { held: false, allowedCalls: 0, skippedReadOnly: 0, skippedPtc: 5, ptcBlockedInner: 2, ptcTrustResets: 1, ptcState: 'active', ptcReason: 'ready' } })
    expect(r?.skippedPtc).toBe(5)
    expect(r?.ptcBlockedInner).toBe(2)
    expect(r?.ptcTrustResets).toBe(1)
    expect(r?.ptcState).toBe('active')
  })
})