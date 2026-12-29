import { describe, expect, it } from 'vitest'
import { PtcTrustStore } from '../src/ptc-trust.ts'

const seg = (over: Record<string, unknown> = {}) => ({ rootKey: 'r1', exempt: true, declared: ['files'], declaredKinds: { files: 'const' }, functions: [] as string[], zeroOuterWrite: true, ...over })

describe('PtcTrustStore', () => {
  it('promotes only successful exempt top-level declarations into trusted', () => {
    const st = new PtcTrustStore()
    st.beginRoot('s1', 'r1', seg() as never)
    st.settle('s1', 'r1', false)
    expect([...st.view('s1').trustedNames]).toEqual(['files'])

    st.beginRoot('s1', 'r2', seg({ rootKey: 'r2', declared: ['fn'], functions: ['fn'], declaredKinds: { fn: 'func' } }) as never)
    st.settle('s1', 'r2', false)
    expect(st.view('s1').trustedFunctions.has('fn')).toBe(true)
    expect(st.view('s1').trustedFunctions.has('files')).toBe(false)
  })

  it('marks failed exempt segment declarations untrusted while keeping other trusted bindings', () => {
    const st = new PtcTrustStore()
    st.beginRoot('s1', 'r1', seg() as never)
    st.settle('s1', 'r1', false)
    st.beginRoot('s1', 'r2', seg({ rootKey: 'r2', declared: ['bad'], declaredKinds: { bad: 'const' } }) as never)
    st.settle('s1', 'r2', true)
    expect([...st.view('s1').trustedNames]).toEqual(['files'])
    expect(st.hasIncompleteOrFailedEarlier('s1', ['r2'])).toBe(true)
    expect(st.hasIncompleteOrFailedEarlier('s1', ['r1'])).toBe(false)
  })

  it('preserves trusted across provably zero-outer-write fresh const programs and downgrades otherwise', () => {
    const st = new PtcTrustStore()
    st.beginRoot('s1', 'r1', seg() as never)
    st.settle('s1', 'r1', false)
    // Non-exempt pure const addition keeps files trusted.
    st.beginRoot('s1', 'r2', seg({ rootKey: 'r2', exempt: false, declared: ['n'], declaredKinds: { n: 'const' } }) as never)
    st.settle('s1', 'r2', false)
    expect(st.view('s1').trustedNames.has('files')).toBe(true)
    expect(st.view('s1').trustedNames.has('n')).toBe(false)
    // Non-exempt segment using `let` fails onlyFreshConst -> clears trust.
    st.beginRoot('s1', 'r3', seg({ rootKey: 'r3', exempt: false, declared: ['m'], declaredKinds: { m: 'let' } }) as never)
    st.settle('s1', 'r3', false)
    expect(st.view('s1').trustedNames.size).toBe(0)
    expect(st.resets).toBeGreaterThanOrEqual(1)
  })

  it('clears trust on redeclaration of an already trusted name by non-exempt code', () => {
    const st = new PtcTrustStore()
    st.beginRoot('s1', 'r1', seg() as never)
    st.settle('s1', 'r1', false)
    st.beginRoot('s1', 'r2', seg({ rootKey: 'r2', exempt: false, declared: ['files'], declaredKinds: { files: 'const' } }) as never)
    st.settle('s1', 'r2', false)
    expect(st.view('s1').trustedNames.size).toBe(0)
  })

  it('stateLost clears one session only and counts resets; resetAll clears everything', () => {
    const st = new PtcTrustStore()
    st.beginRoot('s1', 'r1', seg() as never); st.settle('s1', 'r1', false)
    st.beginRoot('s2', 'r1', seg() as never); st.settle('s2', 'r1', false)
    st.stateLost('s1')
    expect(st.view('s1').trustedNames.size).toBe(0)
    expect(st.view('s2').trustedNames.size).toBe(1)
    st.resetAll()
    expect(st.view('s2').trustedNames.size).toBe(0)
  })

  it('treats unknown and still-pending earlier roots as incomplete', () => {
    const st = new PtcTrustStore()
    expect(st.hasIncompleteOrFailedEarlier('s1', ['x'])).toBe(true)
    st.beginRoot('s1', 'x', seg({ rootKey: 'x' }) as never)
    expect(st.hasIncompleteOrFailedEarlier('s1', ['x'])).toBe(true)
    st.settle('s1', 'x', false)
    expect(st.hasIncompleteOrFailedEarlier('s1', ['x'])).toBe(false)
  })
})