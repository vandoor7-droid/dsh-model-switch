import { type ReactNode } from 'react';
import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client';
import type { InjectFace } from '@deepseek-ai/dsh-client-ui-slots';
import { type CapabilityRouteView, type CompactionThresholdView, type MemoryRouteView, type ModelSwitchSettingsView, type TimelineReportView, type ReviewStatusView, type SubagentSettingsView, type ToolCatalogRow } from '../client-contract.js';
import { type ProviderGroupConfig } from '../provider-group.js';
import { type ConfigGroup } from '../config-group.js';
import { type AuxiliaryDelegationStatus } from './auxiliary-delegation.js';
import type { RuntimeCapabilities } from '../runtime-capabilities.js';
import type { ModelSwitchLocaleKey } from './locales.js';
import { type SettingsCatalogPayload } from './main-row-controller.js';
import type { ConfigViewForm, ConfigViewOp } from './derived-config-form.js';
export interface ModelSwitchSettingsFace {
    t: (key: ModelSwitchLocaleKey) => string;
    hooks: {
        subagentSettings: ConfigViewForm<SubagentSettingsView>;
        autoReviewSettings: ConfigViewForm<CapabilityRouteView>;
        compactionSettings: ConfigViewForm<CapabilityRouteView>;
        titleSettings: ConfigViewForm<CapabilityRouteView>;
        memorySettings: ConfigViewForm<MemoryRouteView>;
        visionSettings: ConfigViewForm<CapabilityRouteView>;
        timelineReportSettings: ConfigViewForm<TimelineReportView>;
        compactionThresholdSettings: ConfigViewForm<CompactionThresholdView>;
        switchSettings: Pick<ConfigForm<ModelSwitchSettingsView>, 'getSnapshot' | 'subscribe'>;
    };
    capabilities: RuntimeCapabilities;
    /** Live plane owner read from the Host; absent when the tools endpoint is unreachable. */
    readAuxiliaryDelegation?: () => Promise<'official' | 'plugin' | AuxiliaryDelegationStatus | undefined>;
    /**
     * Apply one row's changes as a SINGLE revision-fenced write, so a refused
     * write can never leave a half-written provider/model pair behind.
     */
    saveSubagent: (ops: readonly ConfigViewOp<SubagentSettingsView>[]) => Promise<void>;
    saveCapability: (route: 'autoReview' | 'compaction' | 'title' | 'memory' | 'vision' | 'timelineReport', ops: readonly ConfigViewOp<CapabilityRouteView>[]) => Promise<void>;
    /** The memory row save; its ops carry the reasoning-effort field alongside the pair. */
    saveMemory: (ops: readonly ConfigViewOp<MemoryRouteView>[]) => Promise<void>;
    /** The Timeline report row save; its ops carry the reasoning-effort field and the output budget alongside the pair. */
    saveTimelineReport: (ops: readonly ConfigViewOp<TimelineReportView>[]) => Promise<void>;
    /** The compaction threshold save; headroom and summary budget land as one write. */
    saveCompactionThreshold: (ops: readonly ConfigViewOp<CompactionThresholdView>[]) => Promise<void>;
    /** Persist the read-only skip switch and its allowlist as one atomic write. */
    saveReviewAllowlist: (value: {
        enabled: boolean;
        tools: readonly string[];
    }) => Promise<void>;
    /** The Host's live tool catalog; absent on a Host without the `tools` RPC endpoint. */
    scanTools?: () => Promise<{
        rows: readonly ToolCatalogRow[];
        status?: ReviewStatusView;
        catalogView?: 'full' | 'program-only' | 'unavailable';
    }>;
    /** Reads the live reviewer counters/filter status on mount without scanning the catalog list. */
    readReviewStatus?: () => Promise<ReviewStatusView | undefined>;
    /** Replace or remove (undefined) one provider's default capability group. */
    saveProviderGroup: (provider: string, group: ProviderGroupConfig | undefined) => Promise<void>;
    /** Replace or remove (undefined) one global configuration group. */
    saveConfigGroup: (groupId: string, group: ConfigGroup | undefined) => Promise<void>;
    /** Flip the global-groups switch. */
    setDefaultConfigGroup: (groupId: string) => Promise<void>;
    setConfigGroupsEnabled: (enabled: boolean) => Promise<void>;
    /** Flip the effective-window narrowing switch. */
    setContextWindowSync: (enabled: boolean) => Promise<void>;
    loadCatalog: () => Promise<SettingsCatalogPayload>;
    /** Host capabilities long-poll; absent in legacy faces, which keep the static-capabilities path. */
    subscribeProviderOrder?: (listener: () => void) => () => void;
    /** ProviderDirectory-owned role lookup; absent when the owner seam is unavailable. */
    providerRoleOf?: (key: string) => string;
}
/**
 * The page's props: only the injected face.
 *
 * It reads nothing from the surface that renders it, so the Settings section and the
 * sidebar panel render the SAME component from the same face — a control can never
 * exist in one projection and not the other.
 */
export type ModelSwitchSettingsProps = InjectFace<ModelSwitchSettingsFace>;
export declare function ModelSwitchSettings(props: ModelSwitchSettingsProps): ReactNode;
