import type { SettingsPathOpView } from '@deepseek-ai/dsh-api-remotes/client'
import { withConfigGroup, type ConfigGroup, type ConfigGroupEntry } from '../config-group.js'

/** The revision-fenced settings form one global-group write goes through. */
export interface ConfigGroupForm {
  getSnapshot(): {
    readonly revision: number | undefined
    readonly value: { readonly configGroups?: readonly ConfigGroupEntry[]; readonly configGroupsEnabled?: boolean } | undefined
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
    const next = withConfigGroup(current, groupId, group)
    if (next.length === 0) {
      if (current === undefined) return
      if (await mutateFenced(form, [{ op: 'unset', path: ['configGroups'] }], snapshot.revision)) return
      continue
    }
    if (await mutateFenced(form, [{ op: 'set', path: ['configGroups'], value: next as unknown as SettingsPathOpValue }], snapshot.revision)) return
  }
  throw new Error('settings-rejected')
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
