import type { SettingsPathOpView } from '@deepseek-ai/dsh-api-remotes/client'
// Imported from the schemastery-free module on purpose: a value import of
// host-settings here would put `@deepseek-ai/schemastery` into the client bundle.
import { dropSessionGroupState, normalizeSessionGroupState, withSessionGroupState, type SessionGroupHome, type SessionGroupState, type SessionGroupStateEntry } from '../config-group.js'

/** The revision-fenced settings form one session-state write goes through. */
export interface SessionGroupStateForm {
  getSnapshot(): {
    readonly revision: number | undefined
    readonly value: { readonly sessionGroupState?: readonly SessionGroupStateEntry[] } | undefined
  }
  mutate(ops: readonly SettingsPathOpView[], expectedRevision?: number): Promise<boolean>
}

/** The JSON value one `set` path op carries. */
type SettingsPathOpValue = Extract<SettingsPathOpView, { op: 'set' }>['value']

/** One fenced write; a thrown transport error counts as a refusal so the caller retries. */
async function mutateFenced(form: { mutate(ops: readonly SettingsPathOpView[], expectedRevision?: number): Promise<boolean> }, ops: readonly SettingsPathOpView[], revision: number | undefined): Promise<boolean> {
  try {
    return await form.mutate(ops, revision)
  } catch {
    return false
  }
}

/** How one write treats the session's stored home. */
export interface SessionGroupStateWrite {
  /** Remove the session's entry, home included, instead of replacing it. */
  readonly drop?: boolean
}

/** How many times one write re-reads and retries after a refused write. */
export const SESSION_GROUP_STATE_ATTEMPTS = 3

/**
 * Record the group one session should run, or clear it with a blank group id.
 *
 * The write is session-local by construction: only this session's entry
 * changes, so two sessions keep independent groups and no deployment-wide
 * default is touched. Every attempt re-reads the snapshot, because another
 * window or the runtime's own capture can move the revision fence between the
 * read and the write; a refused write costs one retry instead of a lost switch.
 * @param form - the settings form the states live in.
 * @param session - the session id being switched.
 * @param groupId - the group to enter; blank leaves the group.
 * @param home - the main model to restore when leaving; omit to keep the stored one.
 * @param write - `drop` removes the session's entry instead of replacing it.
 * @returns nothing; rejects with `settings-rejected` after every attempt is refused.
 */
export async function saveSessionGroupStateFenced(
  form: SessionGroupStateForm,
  session: string,
  groupId: string,
  home?: SessionGroupHome,
  write?: SessionGroupStateWrite,
): Promise<void> {
  for (let attempt = 0; attempt < SESSION_GROUP_STATE_ATTEMPTS; attempt += 1) {
    const snapshot = form.getSnapshot()
    // No ANSWERED document means no base for a whole-table write: writing here
    // would drop every other session's stored group.
    if (snapshot.value === undefined || snapshot.revision === undefined) {
      if (await recoverSessionGroupState(form)) continue
      throw new Error('settings-rejected')
    }
    const current = snapshot.value?.sessionGroupState
    const next = write?.drop === true ? dropSessionGroupState(current, session) : withSessionGroupState(current, session, groupId, home)
    if (next.length === 0) {
      if (current === undefined) return
      if (await mutateFenced(form, [{ op: 'unset', path: ['sessionGroupState'] }], snapshot.revision)) return
      continue
    }
    if (await mutateFenced(form, [{ op: 'set', path: ['sessionGroupState'], value: next as unknown as SettingsPathOpValue }], snapshot.revision)) return
  }
  throw new Error('settings-rejected')
}

/** Whether one conditional write may still change this session's stored state. */
export type SessionGroupStateGuard = (current: SessionGroupState | undefined) => boolean

/**
 * Record one session's group only while its stored state still matches the guard.
 *
 * Every attempt re-reads the snapshot and re-applies the guard, so a retry
 * after a fence refusal (another write moved the revision) never overwrites a
 * newer write to this session: a changed value makes the guard refuse and the
 * call returns false without writing. A missing answered document still
 * recovers first, exactly like the unconditional write.
 * @param form - the settings form the states live in.
 * @param session - the session id being switched.
 * @param groupId - the group to enter; blank leaves the group.
 * @param home - the main model to restore when leaving; omit to keep the stored one.
 * @param guard - admits the session's current state after each re-read.
 * @param write - `drop` removes the session's entry instead of replacing it.
 * @returns whether the stored state is now the requested one (written, or already there).
 */
export async function saveSessionGroupStateGuarded(
  form: SessionGroupStateForm,
  session: string,
  groupId: string,
  home: SessionGroupHome | undefined,
  guard: SessionGroupStateGuard,
  write?: SessionGroupStateWrite,
): Promise<boolean> {
  for (let attempt = 0; attempt < SESSION_GROUP_STATE_ATTEMPTS; attempt += 1) {
    const snapshot = form.getSnapshot()
    if (snapshot.value === undefined || snapshot.revision === undefined) {
      if (await recoverSessionGroupState(form)) continue
      throw new Error('settings-rejected')
    }
    const current = snapshot.value?.sessionGroupState
    if (!guard(normalizeSessionGroupState(current)[session])) return false
    const next = write?.drop === true ? dropSessionGroupState(current, session) : withSessionGroupState(current, session, groupId, home)
    if (next.length === 0) {
      if (current === undefined) return true
      if (await mutateFenced(form, [{ op: 'unset', path: ['sessionGroupState'] }], snapshot.revision)) return true
      continue
    }
    if (await mutateFenced(form, [{ op: 'set', path: ['sessionGroupState'], value: next as unknown as SettingsPathOpValue }], snapshot.revision)) return true
  }
  throw new Error('settings-rejected')
}
/**
 * Ask the form to re-read the document, then let the caller retry.
 * @param form - the settings form the session states live in.
 * @returns whether a later attempt can read a stored table.
 */
async function recoverSessionGroupState(form: SessionGroupStateForm): Promise<boolean> {
  try {
    await mutateFenced(form, [], undefined)
  } catch {
    return false
  }
  const snapshot = form.getSnapshot()
  return snapshot.value !== undefined && snapshot.revision !== undefined
}
