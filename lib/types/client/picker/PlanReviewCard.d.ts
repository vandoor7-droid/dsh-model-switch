import type { ModelSelection } from '@deepseek-ai/dsh-api-session-controller/types';
import type { PendingQuestion } from '@deepseek-ai/dsh-client-ui-user-questions/client';
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots';
import { type CancelTurn } from '../../picker/discuss-plan.ts';
import { type GoalRemote } from '../../picker/plan-goal.ts';
import type { PlanEventPointer } from '../../plan-pointer.js';
import type { PlanPreviewBinding } from './plan-preview.ts';
import { type PickerDirectoryFace } from './PickerDirectory.ts';
import type { PickerInteractionOperations } from './popup-dismissal.ts';
import { type GroupSwitchView } from '../../config-group-view.ts';
import { type RuntimeProviderLock } from '../runtime-lock.ts';
export interface PlanReviewFace extends PickerDirectoryFace {
    available: boolean;
    resolveInteractionOperations?: () => PickerInteractionOperations | undefined;
    /** Resolve a provider key to its ProviderDirectory role for runtime icons. */
    roleOf?: (providerKey: string) => string | undefined;
    /** Shared native-binding lock state for the seat session. */
    providerLockStore: {
        subscribe: (listener: () => void) => () => void;
        getSnapshot: () => {
            provider: RuntimeProviderLock;
            failed: boolean;
        };
    };
    /** Re-read the native binding now (mount, turn transitions, pre-selection). */
    refreshProviderLock: () => void;
    /** Released goal remote; absent when this deployment mounts no goal service. */
    goalRemote: () => GoalRemote | undefined;
    /** Host lookup of the logged plan pointer; absent on a Host that exposes none. */
    planEvent?: (sessionId: string, persist?: boolean) => Promise<PlanEventPointer>;
    /** Writes the plan document from the text the card holds; independent of the pointer. */
    planWrite?: (sessionId: string, plan: string, callId?: string) => Promise<{
        path?: string;
        reason?: string;
    }>;
    /** Full-plan sidebar navigation (ui-plan's registered opener). */
    planPreview: PlanPreviewBinding;
    /** Live catalog-group-id → card-key map from ProviderDirectory. */
    catalogRoutes?: () => Readonly<Record<string, string>>;
    /**
     * Session-scoped turn cancellation (the official Stop path).
     *
     * Absent on a Host that exposes no conversation service; the discuss action
     * then falls back to withdrawing the pending question.
     */
    cancelTurn?: CancelTurn;
    /** Global config-group read/apply, shared with the composer group switcher. */
    loadGroups?: (sessionId: string, provider: string, signal?: AbortSignal, model?: string) => Promise<GroupSwitchView | undefined>;
    loadLocalGroups?: (sessionId: string, provider: string) => GroupSwitchView | undefined;
    switchGroup?: (sessionId: string, provider: string, groupId: string, home?: {
        provider: string;
        model: string;
        reasoningEffort?: string;
    }) => Promise<void>;
    /** Listen to the settings the group menu is built from; the card refreshes its rows on every write. */
    subscribeGroups?: (listener: () => void) => () => void;
}
export type PlanReviewCardProps = PropsRuntime<'conversation.composer'> & PropsLocale<'composer-picker'> & InjectFace<PlanReviewFace> & {
    matched: PendingQuestion;
};
/** Which of the card's draft items stopped following the session's live selection. */
export interface DraftTouched {
    /** The provider/model pair the picker changed; both follow the session until then. */
    readonly model: boolean;
    /** The reasoning effort the picker changed; it follows the session until then. */
    readonly effort: boolean;
}
/**
 * The execution selection the card shows and commits.
 *
 * Until the human changes an item it follows the session's latest committed
 * selection, so a card opened before a switch keeps naming what the next
 * request will actually run. Once an item is changed it keeps the draft, so a
 * concurrent session switch cannot silently overwrite the human's pick.
 * @param draft - the picker's latest emission; undefined until the picker emits.
 * @param latest - the session's committed selection, when the directory holds one.
 * @param touched - which items stopped following the session.
 * @returns the selection to display and commit.
 */
export declare function followSessionSelection(draft: ModelSelection | undefined, latest: ModelSelection | null, touched: DraftTouched): ModelSelection | undefined;
/**
 * Record which items one picker emission changed.
 *
 * The provider and the model move together: a different provider is a
 * different model even with the same model id, so both stop following together.
 * @param previous - the selection the card showed before this emission.
 * @param next - the picker's new selection.
 * @param touched - the flags before this emission.
 * @returns the flags after it.
 */
export declare function markDraftTouched(previous: ModelSelection | undefined, next: ModelSelection, touched: DraftTouched): DraftTouched;
/** Inline failed lock-read status; history and log reading stay unaffected. */
export declare function ProviderLockHint(props: {
    t: PlanReviewCardProps['t'];
}): import("react").JSX.Element;
export declare function PlanReviewCard(props: PlanReviewCardProps): import("react").JSX.Element;
