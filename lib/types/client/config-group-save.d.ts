import type { SettingsPathOpView } from '@deepseek-ai/dsh-api-remotes/client';
import { type ConfigGroup, type ConfigGroupEntry, type SessionGroupStateEntry } from '../config-group.js';
/** The revision-fenced settings form one global-group write goes through. */
export interface ConfigGroupForm {
    getSnapshot(): {
        readonly revision: number | undefined;
        readonly value: {
            readonly configGroups?: readonly ConfigGroupEntry[];
            readonly configGroupsEnabled?: boolean;
            readonly defaultConfigGroupId?: string;
            readonly sessionGroupState?: readonly SessionGroupStateEntry[];
        } | undefined;
    };
    mutate(ops: readonly SettingsPathOpView[], expectedRevision?: number): Promise<boolean>;
}
/** How many times one save re-reads and retries after a refused write. */
export declare const CONFIG_GROUP_SAVE_ATTEMPTS = 3;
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
export declare function saveConfigGroupFenced(form: ConfigGroupForm, groupId: string, group: ConfigGroup | undefined): Promise<void>;
/**
 * Flip the global-groups switch through the revision fence.
 * @param form - the settings form the switch lives in.
 * @param enabled - the value to store.
 * @returns nothing; rejects with `settings-rejected` when the write is refused.
 */
export declare function saveConfigGroupsEnabledFenced(form: ConfigGroupForm, enabled: boolean): Promise<void>;
/** Set or clear only the live default. Revalidate against each fresh revision. */
export declare function saveDefaultConfigGroupFenced(form: ConfigGroupForm, groupId: string): Promise<void>;
