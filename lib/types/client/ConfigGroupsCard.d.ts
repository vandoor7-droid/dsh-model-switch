/**
 * Settings card for global configuration groups.
 *
 * A group is a complete route set no provider owns: the main model a session
 * runs on plus the capability routes it resolves while it runs on that group.
 * Each provider keeps exactly one group of its own (the per-provider card
 * below), and a session that names no group runs on that one.
 *
 * The card edits the stored list only; what a group's route actually declares
 * is derived by the Host from the live capacities, and the preview here shows
 * the same derivation from the catalog so the user sees the window before
 * saving.
 */
import { type ReactNode } from 'react';
import type { ModelProviderGroup } from '@deepseek-ai/dsh-api-settings-controller/types';
import { type ConfigGroup } from '../config-group.js';
import { type EnginePressurePolicy } from '../context-window-sync.js';
import type { ModelSwitchLocaleKey } from './locales.js';
/** One editable capability route pair. */
export interface RouteSpec {
    readonly provider: string;
    readonly model: string;
    readonly label: ModelSwitchLocaleKey;
    readonly effort?: string;
}
/** Route labels the official auxiliary-model plane owns. */
export declare const DELEGATED_ROUTE_LABELS: readonly ModelSwitchLocaleKey[];
/**
 * The capability rows one group editor shows.
 *
 * A delegated host owns naming, auto review and timeline reports outright, so a
 * group route for them would look like a setting that took effect and would not.
 * @param delegated - whether the official auxiliary-model plane owns those three.
 * @returns the rows to render.
 */
export declare function configGroupRoutes(delegated: boolean): readonly RouteSpec[];
/** What the card reads and writes. */
export interface ConfigGroupsCardProps {
    t: (key: ModelSwitchLocaleKey) => string;
    /** Live catalog (with load failures merged) for the provider/model choices. */
    catalog: readonly ModelProviderGroup[];
    groups: readonly ConfigGroup[];
    enabled: boolean;
    disabled: boolean;
    busy: boolean;
    message?: string | undefined;
    /** Replace or remove (undefined) one group. */
    onSave: (groupId: string, group: ConfigGroup | undefined) => Promise<void>;
    onToggleEnabled: (enabled: boolean) => Promise<void>;
    /** The open group vanished from storage, so the editor closed. */
    onDraftDropped?: (groupId: string) => void;
    /**
     * The official auxiliary-model plane owns naming, auto review and timeline
     * reports on this Host.
     *
     * Their rows disappear here too: a group route nothing reads is worse than an
     * absent row, because it looks like a setting that took effect.
     */
    delegated?: boolean;
    /**
     * The engine policy this deployment prices with, so a preview's threshold matches
     * the engine. Absent prices the official defaults.
     */
    policy?: EnginePressurePolicy;
    autoHeadroom?: boolean;
}
/** Render the global-groups card. */
export declare function ConfigGroupsCard({ t, catalog, groups, enabled, disabled, busy, message, onSave, onToggleEnabled, onDraftDropped, policy, autoHeadroom, delegated }: ConfigGroupsCardProps): ReactNode;
