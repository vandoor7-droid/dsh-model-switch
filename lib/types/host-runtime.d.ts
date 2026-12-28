import { Context, Service } from '@deepseek-ai/cordis';
import { Config, type Config as ModelSwitchSettingsConfig, type ModelSwitchSettings } from './host-settings.js';
import { ModelSwitchAdapterRegistry } from './adapter-registry.js';
declare module '@deepseek-ai/cordis' {
    interface Context {
        modelSwitch: ModelSwitchRuntime;
    }
    interface Events {
        /** Model Switch settings changed; reread via `modelSwitch.currentSettings()`. */
        'model-switch/settings-update'(): void;
        /**
         * A dialog group switch changed which session's group the deployment-wide
         * memory route follows (`memory-route-target`). Emitted after the switch
         * applied, so adapters holding a process-global route re-read it.
         */
        'model-switch/memory-route-target'(): void;
    }
}
/** Host owner for Model Switch settings. */
export declare class ModelSwitchRuntime extends Service {
    static Config: import("@deepseek-ai/schemastery").default<any, Config, "plain">;
    get capabilities(): {
        compactionWholeWindow: boolean;
        autoReview: {
            available: boolean;
            reason?: never;
        } | {
            available: boolean;
            reason: "auto-review-takeover";
        };
        auxiliaryDelegation: {
            state: import("./auxiliary-model-compat.js").AuxiliaryDelegationState;
            tasks: string[];
        };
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
    };
    readonly adapters: ModelSwitchAdapterRegistry;
    private presetReady?;
    private source;
    constructor(ctx: Context, entry: ModelSwitchSettingsConfig);
    [Service.init](): Promise<void>;
    /** Count only an actual Auto gate skip. Never modify session permissions. */
    skipOfficialReview(tool: string, args: unknown): boolean;
    currentSettings(): ModelSwitchSettings;
}
