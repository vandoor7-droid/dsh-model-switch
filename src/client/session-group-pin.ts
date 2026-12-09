import type { SettingsPathOpView } from '@deepseek-ai/dsh-api-remotes/client'
// Imported from the schemastery-free module on purpose: a value import of
// host-settings here put `@deepseek-ai/schemastery` into the client bundle, which
// the DSH web module table cannot satisfy, and the whole client entry failed to
// import (so no slot of this plugin registered at all).
import { withSessionGroupPin, type SessionGroupPinEntry } from '../session-pin.js'

/** The revision-fenced settings form one pin write goes through. */
export interface SessionGroupPinForm {
  getSnapshot(): {
    readonly revision: number | undefined
    readonly value: { readonly sessionGroupPins?: readonly SessionGroupPinEntry[] } | undefined
  }
  mutate(ops: readonly SettingsPathOpView[], expectedRevision?: number): Promise<boolean>
}

/** The JSON value one `set` path op carries. */
type SettingsPathOpValue = Extract<SettingsPathOpView, { op: 'set' }>['value']

/** How many times one pin write re-reads and retries after a refused write. */
export const SESSION_GROUP_PIN_ATTEMPTS = 3

/**
 * Pin one session to a group, or clear the pin with a blank group id.
 *
 * The write is session-local by construction: only the `sessionGroupPins` entry
 * for this session changes, so two sessions on one provider keep independent
 * groups and the deployment-wide default that new sessions start from is
 * never touched.
 *
 * Every attempt re-reads the snapshot: another window or the runtime's own
 * capture can move the revision fence between the read and the write, and a
 * refused write must cost one retry instead of a lost switch.
 * @param form - the settings form the pins live in.
 * @param session - the session id being switched.
 * @param provider - the provider the session runs.
 * @param groupId - the group to select; blank clears the pin (back to default).
 * @returns nothing; rejects with `settings-rejected` after every attempt is refused.
 */
export async function saveSessionGroupPinFenced(
  form: SessionGroupPinForm,
  session: string,
  provider: string,
  groupId: string,
): Promise<void> {
  for (let attempt = 0; attempt < SESSION_GROUP_PIN_ATTEMPTS; attempt += 1) {
    const snapshot = form.getSnapshot()
    const current = snapshot.value?.sessionGroupPins
    const next = withSessionGroupPin(current, session, provider, groupId)
    if (next.length === 0) {
      if (current === undefined) return
      if (await form.mutate([{ op: 'unset', path: ['sessionGroupPins'] }], snapshot.revision)) return
      continue
    }
    if (await form.mutate([{ op: 'set', path: ['sessionGroupPins'], value: next as unknown as SettingsPathOpValue }], snapshot.revision)) return
  }
  throw new Error('settings-rejected')
}
