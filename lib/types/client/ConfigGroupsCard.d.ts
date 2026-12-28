/**
 * Settings card for global configuration groups.
 *
 * A group sets capability routes and optional limits. The session keeps
 * its model, so only explicit limits can be displayed outside a session.
 */
import { type ReactNode } from 'react';
import type { ModelProviderGroup } from '@deepseek-ai/dsh-api-settings-controller/types';
import { type ConfigGroup } from '../config-group.js';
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
    defaultGroupId: string;
    onDefault: (groupId: string) => Promise<void>;
}
/** Render the global-groups card. */
export declare function ConfigGroupsCard({ t, catalog, groups, enabled, disabled, busy, message, onSave, onToggleEnabled, onDraftDropped, defaultGroupId, onDefault, delegated }: ConfigGroupsCardProps): ReactNode;
