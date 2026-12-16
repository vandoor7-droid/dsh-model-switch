/** Whether a main-model pick on the ordinary seat must drop this session's group state. */
import type { ConfigGroup, SessionGroupState } from './config-group.js';
export declare function shouldReleaseGroupOnPick(state: SessionGroupState | undefined, group: ConfigGroup | undefined, nextProvider: string): boolean;
