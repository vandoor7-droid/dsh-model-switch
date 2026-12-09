import type { SettingsPathOpView } from '@deepseek-ai/dsh-api-remotes/client';
import { type SessionGroupPinEntry } from '../host-settings.js';
/** The revision-fenced settings form one pin write goes through. */
export interface SessionGroupPinForm {
    getSnapshot(): {
        readonly revision: number | undefined;
        readonly value: {
            readonly sessionGroupPins?: readonly SessionGroupPinEntry[];
        } | undefined;
    };
    mutate(ops: readonly SettingsPathOpView[], expectedRevision?: number): Promise<boolean>;
}
/** How many times one pin write re-reads and retries after a refused write. */
export declare const SESSION_GROUP_PIN_ATTEMPTS = 3;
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
export declare function saveSessionGroupPinFenced(form: SessionGroupPinForm, session: string, provider: string, groupId: string): Promise<void>;
