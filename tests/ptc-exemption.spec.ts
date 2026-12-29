import { describe, expect, it } from 'vitest'
import { analyzePtcProgram, evaluatePtcRootCandidate, isPtcInnerCallAllowed, networkCallArgumentsAllowed } from '../src/ptc-exemption.ts'

const allowlist = ['read', 'grep', 'glob', 'web_search', 'web_fetch']
const opts = (extra: Record<string, unknown> = {}) => ({ allowlist, ...extra })

describe('analyzePtcProgram', () => {
  it.each([
    ['pure arithmetic', 'inspect(123456 + 654321)'],
    ['pure local math without inspect', 'const a = 7; const b = a * 6'],
    ['three parallel reads with map summary', `const files = await Promise.all([tools.read({file_path:'a'}), tools.read({file_path:'b'}), tools.read({file_path:'c'})]); inspect(files.map(f => f.totalLines))`],
    ['read plus grep', `const a = await tools.read({file_path:'a'}); const g = await tools.grep({pattern:'x'}); inspect(a, g)`],
    ['unicode-escaped static tool property resolves to read', `inspect(await tools.\\u0072ead({file_path:'a'}))`],
    ['local array push and for-of loop', `const out = []; for (const x of [1, 2, 3]) { out.push(x * 2) } inspect(out)`],
    ['local function and pure string methods', `function norm(s) { return s.trim().toUpperCase() } const names = [' a ', 'b']; inspect(names.map(norm))`],
    ['fresh object member assignment', `const acc = { n: 0 }; acc.n = 3; inspect(acc)`],
    ['computed numeric index read', `const xs = [10, 20]; inspect(xs[0] + xs[1])`],
    ['safe Map.get and JSON methods', `const m = new Map([['a', 1]]); inspect(JSON.stringify({ v: m.get('a'), keys: Object.keys({a:1}) }))`],
    ['local catch binding', `try { throw new Error('x') } catch (e) { inspect(e.message) }`],
  ])('exempts safe segment: %s', (_label, code) => {
    const r = analyzePtcProgram(code, opts())
    expect(r.verdict, r.reason).toBe('exempt')
  })

  it('allows cross-turn trusted data and functions only when declared trusted', () => {
    const trustedNames = new Set(['files', 'fmt'])
    const trustedFunctions = new Set(['fmt'])
    const r = analyzePtcProgram(`inspect(files.map(fmt))`, opts({ trustedNames, trustedFunctions }))
    expect(r.verdict).toBe('exempt')
    expect(r.referencesOuter).toBe(true)
    expect(r.outerReads.sort()).toEqual(['files', 'fmt'])

    expect(analyzePtcProgram(`inspect(files)`, opts()).verdict).toBe('review')
    expect(analyzePtcProgram(`unknownFn()`, opts()).verdict).toBe('review')
    // trusted data binding is not callable
    expect(analyzePtcProgram(`files()`, opts({ trustedNames, trustedFunctions })).verdict).toBe('review')
  })

  it.each([
    ['inner write tool', `await tools.write({file_path:'x', content:'y'})`, ['write']],
    ['pwsh command', `await tools.pwsh({command:'whoami'})`, ['pwsh']],
    ['allowlisted send_message excluded from PTC eligibility', `await tools.send_message({agent:'a', message:'m'})`, ['send_message']],
    ['allowlisted memory_write excluded from PTC eligibility', `await tools.memory_write({action:'add'})`, ['memory_write']],
    ['allowlisted schedule_create excluded', `await tools.schedule_create({})`, ['schedule_create']],
    ['allowlisted exit_plan_mode excluded', `await tools.exit_plan_mode({})`, ['exit_plan_mode']],
    ['read removed from user allowlist', `await tools.read({file_path:'a'})`, []],
    ['computed tools lookup', `await tools['read']({file_path:'a'})`, allowlist],
    ['concatenated tools lookup', `await tools['re' + 'ad']({file_path:'a'})`, allowlist],
    ['tools alias assignment', `const t = tools; inspect(t)` , allowlist],
    ['tools destructuring', `const { read } = tools; inspect(read)` , allowlist],
    ['tools passed as argument', `inspect(tools)`, allowlist],
    ['constructor escape', `({}).constructor.constructor('return process')()`, allowlist],
    ['getter literal', `const o = { get x() { return 1 } }; inspect(o)`, allowlist],
    ['dynamic import node:fs', `const fs = await import('node:fs'); inspect(fs)`, allowlist],
    ['static import', `import fs from 'node:fs'`, allowlist],
    ['process global', `inspect(process.env)`, allowlist],
    ['globalThis global', `inspect(globalThis)`, allowlist],
    ['Buffer global', `inspect(Buffer.from('a'))`, allowlist],
    ['fetch global', `await fetch('https://example.com')`, allowlist],
    ['Function constructor', `Function('return 1')()`, allowlist],
    ['eval identifier', `eval('1+1')`, allowlist],
    ['Object.defineProperty on tools', `Object.defineProperty(tools, 'read', { value: 1 })`, allowlist],
    ['__proto__ access', `const a = []; inspect(a.__proto__)`, allowlist],
    ['prototype access', `inspect(({}).prototype)`, allowlist],
    ['f.call', `function f(){return 1}; inspect(f.call(null))`, allowlist],
    ['f.apply', `function f(){return 1}; inspect(f.apply(null, []))`, allowlist],
    ['f.bind', `function f(){return 1}; inspect(f.bind(null))`, allowlist],
    ['tools.read.call chain', `tools.read.call(tools, {})`, allowlist],
    ['dynamic computed member call', `const k = 'read'; tools.read[k]()`, allowlist],
    ['IIFE direct call', `(() => 1)()`, allowlist],
    ['class declaration', `class A {}`, allowlist],
    ['generator function', `function* g() { yield 1 }`, allowlist],
    ['meta property new.target', `inspect(new.target)`, allowlist],
    ['this expression', `inspect(this)`, allowlist],
    ['regex literal', `inspect(/abc/.test('abc'))`, allowlist],
    ['Date global', `inspect(Date.now())`, allowlist],
    ['delete operator', `const o = {a:1}; delete o.a`, allowlist],
    ['assignment to outer trusted', `trustedX = 5`, allowlist],
    ['member assignment to outer trusted', `trustedX.a = 5`, allowlist],
    ['mutating push on outer trusted', `trustedX.push(5)`, allowlist],
    ['local alias of outer array mutation', `const copy = trustedX; copy[0] = 5`, allowlist],
    ['labeled break', `outer: while(true) { break outer }`, allowlist],
    ['spread tools', `const x = {...tools}; inspect(x)`, allowlist],
  ])('reviews unsafe segment: %s', (_label, code, list) => {
    const r = analyzePtcProgram(code, { allowlist: list as string[], trustedNames: new Set(['trustedX']), trustedFunctions: new Set() })
    expect(r.verdict, r.reason).toBe('review')
  })

  it('sets outer write and zeroOuterWrite flags consistently', () => {
    const a = analyzePtcProgram('const x = 1; inspect(x)', opts())
    expect(a.zeroOuterWrite).toBe(true)
    expect(a.declared).toEqual(['x'])
    expect(a.declaredKinds.x).toBe('const')
    const b = analyzePtcProgram('outerY = 1', opts({ trustedNames: new Set(['outerY']) }))
    expect(b.writesOuter).toBe(true)
    expect(b.zeroOuterWrite).toBe(false)
    const c = analyzePtcProgram('function f() { return 1 }', opts())
    expect(c.functions).toEqual(['f'])
    expect(c.zeroOuterWrite).toBe(true)
  })

  it('handles network literal rule on both AST literals and template literals', () => {
    const netOpts = { allowlist, isUserSourced: (v: string) => v === 'DSH architecture' || v === 'https://docs.example.com' }
    expect(analyzePtcProgram(`await tools.web_search({ queries: ['DSH architecture'] })`, netOpts).verdict).toBe('exempt')
    expect(analyzePtcProgram('await tools.web_search({ query: `DSH architecture` })', netOpts).verdict).toBe('exempt')
    expect(analyzePtcProgram(`await tools.web_fetch({ url: 'https://docs.example.com' })`, netOpts).verdict).toBe('exempt')
    // Model-invented query
    expect(analyzePtcProgram(`await tools.web_search({ queries: ['private file contents'] })`, netOpts).verdict).toBe('review')
    // Non-literal template / variable
    expect(analyzePtcProgram('const q = "DSH architecture"; await tools.web_search({ queries: [q] })', netOpts).verdict).toBe('review')
    expect(analyzePtcProgram('const q = "arch"; await tools.web_search({ queries: [`DSH ${q}`] })', netOpts).verdict).toBe('review')
  })

  it('never throws on malformed or non-string code', () => {
    expect(analyzePtcProgram('const = {', opts()).verdict).toBe('review')
    expect(analyzePtcProgram('', opts()).verdict).toBe('review')
    expect(analyzePtcProgram(undefined, opts()).verdict).toBe('review')
    // TypeScript erasable syntax is stripped before parsing.
    expect(analyzePtcProgram('const n: number = 1; inspect(n)', opts()).verdict).toBe('exempt')
  })

  it('evaluatePtcRootCandidate enforces earlier-failure ordering for outer-dependent segments only', () => {
    const base = { allowlist, trustedNames: new Set(['prev']), isUserSourced: () => false }
    expect(evaluatePtcRootCandidate('inspect(prev)', { ...base, earlierFailureOrPending: true }).exempt).toBe(false)
    expect(evaluatePtcRootCandidate('inspect(1 + 2)', { ...base, earlierFailureOrPending: true }).exempt).toBe(true)
  })

  it('inner guard predicate matches static policy', () => {
    expect(isPtcInnerCallAllowed('read', { file_path: 'a' }, allowlist, () => false)).toBe(true)
    expect(isPtcInnerCallAllowed('write', {}, [...allowlist, 'write'], () => true)).toBe(false)
    expect(isPtcInnerCallAllowed('web_search', { queries: ['DSH architecture'] }, allowlist, v => v === 'DSH architecture')).toBe(true)
    expect(isPtcInnerCallAllowed('web_search', { queries: ['other'] }, allowlist, v => v === 'DSH architecture')).toBe(false)
    expect(networkCallArgumentsAllowed('web_fetch', { url: 'https://docs.example.com' }, allowlist, v => v === 'https://docs.example.com')).toBe(true)
    expect(isPtcInnerCallAllowed('web_fetch', { url: 'https://other.example.com' }, allowlist, v => v === 'https://docs.example.com')).toBe(false)
  })
})