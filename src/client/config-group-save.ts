import type { SettingsPathOpView } from '@deepseek-ai/dsh-api-remotes/client'
import { withConfigGroup, normalizeConfigGroups, type ConfigGroup, type ConfigGroupEntry, type SessionGroupStateEntry } from '../config-group.js'

/** The revision-fenced settings form one global-group write goes through. */
export interface ConfigGroupForm {
  getSnapshot(): {
    readonly revision: number | undefined
    readonly value: { readonly configGroups?: readonly ConfigGroupEntry[]; readonly configGroupsEnabled?: boolean; readonly defaultConfigGroupId?: string; readonly sessionGroupState?: readonly SessionGroupStateEntry[] } | undefined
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

/** How many times one save re-reads and retries after a refused write. */
export const CONFIG_GROUP_SAVE_ATTEMPTS = 3

/**
 * Save one global group through the revision fence, retrying a refusal.
 *
 * Every attempt re-reads the snapshot: another card, another window, or the
 * runtime's own capture write can move the fence between the read and the
 * write, and a refused write must cost one retry instead of a lost save. The
 * whole list lands as one atomic `set`/`unset` op under the revision that was
 * actually read.
 * @param form - the settings form the groups live in.
 * @param groupId - the group being replaced or removed.
 * @param group - the replacement, or undefined to delete it.
 * @returns nothing; rejects with `settings-rejected` after every attempt is refused.
 */
export async function saveConfigGroupFenced(form: ConfigGroupForm, groupId: string, group: ConfigGroup | undefined): Promise<void> {
  for (let attempt = 0; attempt < CONFIG_GROUP_SAVE_ATTEMPTS; attempt += 1) {
    const snapshot = form.getSnapshot()
    const current = snapshot.value?.configGroups
    // No ANSWERED document means no base for a whole-list write: the form has not
    // answered yet (a broadcast read is in flight, or the first read never landed),
    // and writing here would replace every other group with this one. A namespace
    // that answered without a `configGroups` key is different: that is a genuinely
    // empty list, and the new group is the whole of it.
    if (snapshot.value === undefined || snapshot.revision === undefined) {
      if (await recover(form)) continue
      throw new Error('settings-rejected')
    }
    const next = withConfigGroup(current, groupId, group)
    const ops: SettingsPathOpView[] = [next.length === 0
      ? { op: 'unset', path: ['configGroups'] }
      : { op: 'set', path: ['configGroups'], value: next as unknown as SettingsPathOpValue }]
    if (group === undefined) {
      if (snapshot.value.defaultConfigGroupId?.trim() === groupId) ops.push({ op: 'unset', path: ['defaultConfigGroupId'] })
      // Do not resurrect old manual picks if the same id is created later.
      const states = snapshot.value.sessionGroupState
      const kept = states?.filter(entry => entry.groupId.trim() !== groupId)
      if (kept !== undefined && kept.length !== states?.length) ops.push(kept.length === 0
        ? { op: 'unset', path: ['sessionGroupState'] }
        : { op: 'set', path: ['sessionGroupState'], value: kept as unknown as SettingsPathOpValue })
    }
    if (await mutateFenced(form, ops, snapshot.revision)) return
  }
  throw new Error('settings-rejected')
}

/**
 * Ask the form to re-read the document, then let the caller retry.
 *
 * The official form recovers on a refused write, which is exactly the read that is
 * missing when the snapshot is still empty; an empty no-op mutation triggers it
 * without touching a field. A refusal here means the read itself failed.
 * @param form - the settings form the groups live in.
 * @returns whether a later attempt can read a stored list.
 */
async function recover(form: ConfigGroupForm): Promise<boolean> {
  await mutateFenced(form, [], undefined)
  const snapshot = form.getSnapshot()
  // An answered namespace with an empty list is a usable base: the caller writes the
  // new group as the whole of it, which is what an empty document means.
  return snapshot.value !== undefined && snapshot.revision !== undefined
}

/**
 * Flip the global-groups switch through the revision fence.
 * @param form - the settings form the switch lives in.
 * @param enabled - the value to store.
 * @returns nothing; rejects with `settings-rejected` when the write is refused.
 */
export async function saveConfigGroupsEnabledFenced(form: ConfigGroupForm, enabled: boolean): Promise<void> {
  const snapshot = form.getSnapshot()
  if (await form.mutate([{ op: 'set', path: ['configGroupsEnabled'], value: enabled }], snapshot.revision)) return
  throw new Error('settings-rejected')
}

/** Set or clear only the live default. Revalidate against each fresh revision. */
export async function saveDefaultConfigGroupFenced(form: ConfigGroupForm, groupId: string): Promise<void> {
  let expected: string | undefined
  for (let attempt = 0; attempt < CONFIG_GROUP_SAVE_ATTEMPTS; attempt += 1) {
    const { value, revision } = form.getSnapshot()
    if (value === undefined || revision === undefined) {
      if (await recover(form)) continue
      break
    }
    if (groupId !== '' && !normalizeConfigGroups(value.configGroups).some(group => group.groupId === groupId)) break
    const current = value.defaultConfigGroupId?.trim() ?? ''
    if (current === groupId) return
    if (expected !== undefined && current !== expected) break
    expected = current
    const op: SettingsPathOpView = groupId === ''
      ? { op: 'unset', path: ['defaultConfigGroupId'] }
      : { op: 'set', path: ['defaultConfigGroupId'], value: groupId }
    if (await mutateFenced(form, [op], revision)) return
  }
  throw new Error('settings-rejected')
}
