/**
 * The plan document a reviewed Plan leaves in the project.
 *
 * A goal objective can point at the session log instead, but a log entry is not
 * an artifact: it cannot be opened, edited, diffed or handed to another session.
 * The document is written under the session workspace so the same relative path
 * resolves for the model (`read` resolves against its working directory), for the
 * user, and for any later session in that project.
 *
 * Every write is best-effort: a read-only workspace or a refused directory drops
 * the path and leaves the objective on its log pointer. Losing the file must
 * never lose the goal.
 *
 * @module
 */

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'

/** Directory the plan documents live in, relative to the session workspace. */
export const PLAN_DIR = '.dsh/plan'

/**
 * File that keeps the plan directory out of git.
 *
 * It names `plan/` and nothing else: `.dsh/` is a project directory the user may
 * also use for their own files, so a blanket `*` would hide them and would even
 * hide this file. Created once and never rewritten unless it still carries the
 * exact older content this plugin wrote (see {@link PLAN_IGNORE_LEGACY}).
 */
export const PLAN_IGNORE = '.dsh/.gitignore'

/** What {@link PLAN_IGNORE} contains: only the plan directory, relative to itself. */
export const PLAN_IGNORE_CONTENT = 'plan/\n'

/**
 * The blanket rule earlier versions wrote.
 *
 * Recognised byte for byte so an upgrade can narrow it, while a file the user
 * edited into anything else is left exactly as it is.
 */
export const PLAN_IGNORE_LEGACY = '*\n'

/** How many documents one project keeps; older ones are pruned on every write. */
export const PLAN_KEEP = 10

/** Longest plan body a document carries; a longer body is refused, not clipped. */
export const PLAN_DOCUMENT_LIMIT = 1024 * 1024

/** Absolute workspace root a document is written under, or undefined when unusable. */
function workspaceRoot(workspace: unknown): string | undefined {
  if (typeof workspace !== 'string') return undefined
  const trimmed = workspace.trim()
  if (trimmed === '' || !isAbsolute(trimmed)) return undefined
  return trimmed
}

/**
 * Local-time stamp of one write, precise to the second.
 *
 * Windows file names cannot carry `:`, so the time separator is `-`; the value
 * still sorts chronologically inside one directory.
 * @param at - the moment the plan was armed.
 * @returns `YYYYMMDD-HHmmss`.
 */
export function planStamp(at: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0')
  const date = String(at.getFullYear()) + pad(at.getMonth() + 1) + pad(at.getDate())
  return `${date}-${pad(at.getHours())}${pad(at.getMinutes())}${pad(at.getSeconds())}`
}

/**
 * Short, file-name-safe form of a session id.
 *
 * The full id lives in the document header; the name only has to say which
 * session armed the goal, so the first eight characters of the uuid are enough
 * and keep the name readable.
 * @param sessionId - the owning session.
 * @returns eight characters, or `anon` when nothing usable is left.
 */
export function shortSessionId(sessionId: string): string {
  const bare = sessionId.trim().replace(/^session-/, '').replace(/[^A-Za-z0-9]/g, '')
  return bare === '' ? 'anon' : bare.slice(0, 8)
}

/**
 * File name of one plan document.
 *
 * The timestamp comes first so a directory listing reads chronologically; the
 * session suffix says which session armed it.
 * @param input - write time and owning session.
 * @returns `plan_<YYYYMMDD-HHmmss>_<session>.md`.
 */
export function planFileName(input: { readonly at: Date; readonly sessionId: string }): string {
  return `plan_${planStamp(input.at)}_${shortSessionId(input.sessionId)}.md`
}

/** Everything one document states about itself. */
export interface PlanDocumentInput {
  readonly sessionId: string
  readonly seq: number
  readonly callId?: string | undefined
  readonly at: Date
  readonly plan: string
}

/**
 * Render one document: a provenance header, then the plan verbatim.
 *
 * The header is an HTML comment so markdown renderers ignore it, while the model
 * and a human can both tell which logged call this file came from and whether the
 * body still matches what was approved (the digest is over the body alone).
 * @param input - the plan and its provenance.
 * @returns the file contents.
 */
export function renderPlanDocument(input: PlanDocumentInput): string {
  const body = input.plan.replace(/\r\n/g, '\n')
  const digest = createHash('sha256').update(body, 'utf8').digest('hex')
  const header = [
    '<!-- dsh-model-switch plan',
    `session: ${input.sessionId}`,
    `seq: ${input.seq}`,
    ...(input.callId === undefined ? [] : [`call: ${input.callId}`]),
    `created: ${input.at.toISOString()}`,
    `sha256: ${digest}`,
    '-->',
    '',
  ]
  return [...header, body].join('\n')
}

/**
 * Keep only the newest documents of one directory.
 *
 * Best-effort by design: a lock or a permission error leaves the extra files in
 * place, because losing an old plan is worse than keeping one too many.
 * @param dir - the plan directory.
 * @param keep - how many documents to keep.
 */
export function prunePlanFiles(dir: string, keep: number = PLAN_KEEP): void {
  try {
    const documents = readdirSync(dir)
      .filter(name => name.startsWith('plan_') && name.endsWith('.md'))
      .map(name => ({ name, at: statSync(join(dir, name)).mtimeMs }))
      .sort((left, right) => right.at - left.at)
    for (const stale of documents.slice(keep)) rmSync(join(dir, stale.name), { force: true })
  } catch {
    // A directory that cannot be listed keeps every document it has.
  }
}

/** One written document: the relative path the objective names, and its home. */
export interface PlanDocumentRef {
  readonly path: string
  readonly absolute: string
}

/**
 * Create the plan-directory ignore, or narrow the one an older version wrote.
 *
 * Three cases, and only the first two write: a missing file gets the current
 * content; a file byte-identical to PLAN_IGNORE_LEGACY is narrowed to
 * PLAN_IGNORE_CONTENT; anything else is the user own rule set and is left alone,
 * so a hand-written ignore survives an upgrade.
 * @param file - absolute path of the `.dsh/.gitignore` to settle.
 */
function ensurePlanIgnore(file: string): void {
  try {
    if (!existsSync(file)) {
      writeFileSync(file, PLAN_IGNORE_CONTENT, 'utf8')
      return
    }
    if (readFileSync(file, 'utf8') === PLAN_IGNORE_LEGACY) writeFileSync(file, PLAN_IGNORE_CONTENT, 'utf8')
  } catch {
    // An unreadable or read-only ignore file costs the ignore, never the plan.
  }
}

/**
 * Write one plan document under a workspace.
 *
 * @param workspace - the session workspace root (absolute).
 * @param input - the plan and its provenance.
 * @returns the relative and absolute paths, or undefined when nothing was written.
 */
export function writePlanDocument(workspace: unknown, input: PlanDocumentInput): PlanDocumentRef | undefined {
  const root = workspaceRoot(workspace)
  if (root === undefined) return undefined
  const plan = input.plan.trim()
  if (plan === '' || plan.length > PLAN_DOCUMENT_LIMIT) return undefined
  try {
    const dotDsh = join(root, '.dsh')
    const dir = join(dotDsh, 'plan')
    mkdirSync(dir, { recursive: true })
    // Only `plan/` is ignored, and only through a file this plugin owns: the
    // rest of `.dsh/` stays visible to git, and an edited file is never touched.
    const ignore = join(dotDsh, '.gitignore')
    ensurePlanIgnore(ignore)
    const name = uniquePlanName(dir, planFileName(input))
    const absolute = join(dir, name)
    writeFileSync(absolute, renderPlanDocument({ ...input, plan }), 'utf8')
    prunePlanFiles(dir)
    return { path: `${PLAN_DIR}/${name}`, absolute }
  } catch {
    return undefined
  }
}

/**
 * One free file name in a directory: the plain name, else `-2`, `-3`…
 * @param dir - the plan directory.
 * @param name - the preferred name.
 * @returns a name no file in `dir` uses.
 */
export function uniquePlanName(dir: string, name: string): string {
  if (!existsSync(join(dir, name))) return name
  const stem = name.endsWith('.md') ? name.slice(0, -3) : name
  for (let index = 2; index < 10; index += 1) {
    const candidate = `${stem}-${index}.md`
    if (!existsSync(join(dir, candidate))) return candidate
  }
  // Every short suffix is taken (the name has second precision, so ten plans
  // written inside one second land here). Returning the preferred name would
  // silently overwrite the first document, so the fallback stays unique too.
  const stamp = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  return `${stem}-${stamp}.md`
}
