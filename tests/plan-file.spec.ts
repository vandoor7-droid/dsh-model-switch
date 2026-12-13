import { afterEach, describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { planFileName, planStamp, prunePlanFiles, renderPlanDocument, shortSessionId, uniquePlanName, writePlanDocument } from '../src/plan-file.ts'

/** A fresh workspace under the OS temp directory. */
function workspace(): string {
  return mkdtempSync(join(tmpdir(), 'dsh-plan-file-'))
}

const cleaned: string[] = []
afterEach(() => { for (const dir of cleaned.splice(0)) rmSync(dir, { recursive: true, force: true }) })

function scratch(): string {
  const dir = workspace()
  cleaned.push(dir)
  return dir
}

describe('planStamp', () => {
  it('renders the local time to the second, with no colon', () => {
    expect(planStamp(new Date(2026, 11, 13, 18, 55, 0))).toBe('20261213-185500')
    expect(planStamp(new Date(2026, 0, 2, 3, 4, 5))).toBe('20260102-030405')
  })
})

describe('shortSessionId', () => {
  it('keeps eight uuid characters and drops the session prefix', () => {
    expect(shortSessionId('session-10f08570-bf32-4d17-8325-82be7a7f6615')).toBe('10f08570')
  })

  it('falls back to anon when nothing usable is left', () => {
    expect(shortSessionId('')).toBe('anon')
    expect(shortSessionId('   ')).toBe('anon')
    expect(shortSessionId('session-')).toBe('anon')
  })
})

describe('planFileName', () => {
  it('puts the timestamp first and the session second', () => {
    expect(planFileName({ at: new Date(2026, 11, 13, 18, 55, 0), sessionId: 'session-10f08570-bf32' }))
      .toBe('plan_20261213-185500_10f08570.md')
  })
  it('never builds a name from raw input', () => {
    expect(planFileName({ at: new Date(2026, 11, 13, 18, 55, 0), sessionId: '../../etc/passwd' }))
      .toBe('plan_20261213-185500_etcpassw.md')
  })
})

describe('renderPlanDocument', () => {
  it('carries provenance in an html comment and the body verbatim', () => {
    const doc = renderPlanDocument({ sessionId: 'session-1', seq: 7, callId: 'call-1', at: new Date(0), plan: '# Plan\n\n1. step', })
    expect(doc.startsWith('<!-- dsh-model-switch plan')).toBe(true)
    expect(doc).toContain('session: session-1')
    expect(doc).toContain('seq: 7')
    expect(doc).toContain('call: call-1')
    expect(doc).toContain('created: 1970-01-01T00:00:00.000Z')
    expect(doc.endsWith('# Plan\n\n1. step')).toBe(true)
  })

  it('digests the body alone, so a CRLF plan hashes the same as its LF form', () => {
    const lf = renderPlanDocument({ sessionId: 's', seq: 1, at: new Date(0), plan: 'a\nb' })
    const crlf = renderPlanDocument({ sessionId: 's', seq: 1, at: new Date(0), plan: 'a\r\nb' })
    const digest = (text: string): string => /sha256: ([0-9a-f]+)/.exec(text)?.[1] ?? ''
    expect(digest(lf)).toBe(digest(crlf))
    expect(digest(lf)).toBe(createHash('sha256').update('a\nb', 'utf8').digest('hex'))
  })
})

describe('writePlanDocument', () => {
  it('writes under .dsh/plan and ignores only that directory', () => {
    const root = scratch()
    const written = writePlanDocument(root, { sessionId: 'session-10f08570', seq: 3, at: new Date(2026, 11, 13, 18, 55, 0), plan: '# Plan' })
    expect(written?.path).toBe('.dsh/plan/plan_20261213-185500_10f08570.md')
    // `plan/` alone: the rest of `.dsh/` is the user territory and stays visible.
    expect(readFileSync(join(root, '.dsh', '.gitignore'), 'utf8')).toBe('plan/\n')
    expect(readFileSync(written!.absolute, 'utf8')).toContain('# Plan')
  })

  it('narrows the blanket rule an older version wrote', () => {
    const root = scratch()
    mkdirSync(join(root, '.dsh'), { recursive: true })
    writeFileSync(join(root, '.dsh', '.gitignore'), '*\n', 'utf8')
    writePlanDocument(root, { sessionId: 's', seq: 1, at: new Date(0), plan: 'p' })
    expect(readFileSync(join(root, '.dsh', '.gitignore'), 'utf8')).toBe('plan/\n')
  })

  it('leaves any other rule set exactly as the user wrote it', () => {
    const root = scratch()
    mkdirSync(join(root, '.dsh'), { recursive: true })
    const mine = '*\n!keep.md\n'
    writeFileSync(join(root, '.dsh', '.gitignore'), mine, 'utf8')
    writePlanDocument(root, { sessionId: 's', seq: 1, at: new Date(0), plan: 'p' })
    expect(readFileSync(join(root, '.dsh', '.gitignore'), 'utf8')).toBe(mine)
  })

  it('numbers a second document of the same second instead of overwriting', () => {
    const root = scratch()
    const input = { sessionId: 'session-1', seq: 1, at: new Date(2026, 11, 13, 18, 55, 0), plan: 'one' }
    expect(writePlanDocument(root, input)?.path).toBe('.dsh/plan/plan_20261213-185500_1.md')
    expect(writePlanDocument(root, { ...input, seq: 2, plan: 'two' })?.path).toBe('.dsh/plan/plan_20261213-185500_1-2.md')
  })

  it('refuses what it cannot write instead of throwing', () => {
    expect(writePlanDocument(undefined, { sessionId: 's', seq: 1, at: new Date(0), plan: 'p' })).toBeUndefined()
    expect(writePlanDocument('relative/dir', { sessionId: 's', seq: 1, at: new Date(0), plan: 'p' })).toBeUndefined()
    expect(writePlanDocument(scratch(), { sessionId: 's', seq: 1, at: new Date(0), plan: '   ' })).toBeUndefined()
  })

  it('ignores plan/ while a sibling file in .dsh stays visible to git', () => {
    const root = scratch()
    execFileSync('git', ['init', '-q'], { cwd: root })
    writeFileSync(join(root, 'README.md'), 'x', 'utf8')
    mkdirSync(join(root, '.dsh'), { recursive: true })
    writeFileSync(join(root, '.dsh', 'mine.md'), 'y', 'utf8')
    writePlanDocument(root, { sessionId: 's', seq: 1, at: new Date(0), plan: '# P' })
    // `all` so an untracked directory is listed file by file instead of collapsed.
    const status = execFileSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: root, encoding: 'utf8' })
    // The plan directory is hidden; the rest of `.dsh/` is not.
    expect(status).not.toContain('.dsh/plan/')
    expect(status).toContain('.dsh/mine.md')
    expect(status).toContain('.dsh/.gitignore')
  })

  it('returns undefined when the plan directory cannot be created', () => {
    const root = scratch()
    // A file where the directory must go: mkdir fails and the write is dropped.
    writeFileSync(join(root, '.dsh'), 'not a directory', 'utf8')
    expect(writePlanDocument(root, { sessionId: 's', seq: 1, at: new Date(0), plan: 'p' })).toBeUndefined()
  })
})

describe('prunePlanFiles', () => {
  it('keeps the newest documents and drops the rest', () => {
    const dir = scratch()
    for (let index = 0; index < 12; index += 1) {
      const file = join(dir, 'plan_2026010' + String(index).padStart(2, '0') + '-000000_s.md')
      writeFileSync(file, 'x', 'utf8')
      // mtime orders them, so the assertion does not depend on name parsing.
      utimesSync(file, new Date(2026, 0, index + 1), new Date(2026, 0, index + 1))
    }
    prunePlanFiles(dir, 10)
    const left = readdirSync(dir).filter(name => name.endsWith('.md')).sort()
    expect(left).toHaveLength(10)
    expect(left).not.toContain('plan_202601000-000000_s.md')
    expect(left).not.toContain('plan_202601001-000000_s.md')
  })

  it('does nothing when the directory cannot be read', () => {
    expect(() => { prunePlanFiles(join(tmpdir(), 'dsh-plan-missing-' + String(Date.now())), 3) }).not.toThrow()
  })
})

describe('uniquePlanName', () => {
  it('returns the plain name while it is free', () => {
    const dir = scratch()
    expect(uniquePlanName(dir, 'plan_a.md')).toBe('plan_a.md')
    writeFileSync(join(dir, 'plan_a.md'), 'x', 'utf8')
    expect(uniquePlanName(dir, 'plan_a.md')).toBe('plan_a-2.md')
    expect(statSync(join(dir, 'plan_a.md')).isFile()).toBe(true)
  })
})
