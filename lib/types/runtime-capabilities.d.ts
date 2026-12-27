/** Who owns naming, auto review and timeline reports on this host. */
export interface AuxiliaryDelegationCapability {
    readonly state: 'official' | 'plugin';
    /** Official task ids the auxiliary-model service declared; diagnostic only. */
    readonly tasks: readonly string[];
}
export type RuntimeCapabilityReason = 'central-subagent-routing' | 'packaged-preset-roots' | 'tool-owner-suppression' | 'vision-provider-adapters' | 'auto-review-takeover';
export interface RuntimeCapability {
    readonly available: boolean;
    readonly reason?: RuntimeCapabilityReason;
    readonly providers?: readonly string[];
}
export interface RuntimeCapabilities {
    readonly mainDefaults: RuntimeCapability;
    readonly settings: RuntimeCapability;
    readonly centralSubagentRouting: RuntimeCapability;
    readonly packagedPresetRoots: RuntimeCapability;
    readonly toolOwnerSuppression: RuntimeCapability;
    readonly visionProviderAdapters: RuntimeCapability;
    /**
     * `official` means the host ships the auxiliary-model service: naming, auto
     * review and timeline reports belong to the official plane, this plugin's own
     * rows withdraw, and their settings cards must not be shown.
     */
    readonly auxiliaryDelegation?: AuxiliaryDelegationCapability;
    /** RC1's pressure threshold prices the whole window, not W minus output. */
    readonly compactionWholeWindow?: boolean;
    /**
     * Whether this row currently holds the official Auto reviewer route.
     *
     * `false` means the official row kept the single `registerAuto` slot (or has
     * not released it yet): the reviewer route is not configurable, and the
     * tool-call safety net allows unreviewed calls instead of failing them.
     */
    readonly autoReview: RuntimeCapability;
}
export declare const RUNTIME_CAPABILITIES: Readonly<{
    mainDefaults: Readonly<{
        available: true;
    }>;
    settings: Readonly<{
        available: true;
    }>;
    centralSubagentRouting: Readonly<{
        available: true;
    }>;
    packagedPresetRoots: Readonly<{
        available: false;
        reason: "packaged-preset-roots";
    }>;
    toolOwnerSuppression: Readonly<{
        available: false;
        reason: "tool-owner-suppression";
    }>;
    visionProviderAdapters: Readonly<{
        available: false;
        reason: "vision-provider-adapters";
    }>;
    autoReview: Readonly<{
        available: true;
    }>;
    auxiliaryDelegation: Readonly<{
        state: "plugin";
        tasks: readonly string[];
    }>;
}>;
