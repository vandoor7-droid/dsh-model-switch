/** Provider integrations this plugin can route. Search and image adapters were
 * removed together with their settings cards on 2026-12-06 and stay frozen. */
export interface ModelSwitchProviderAdapters {
    readonly provider: string;
    /** Optional runtime role declared by the provider integration. */
    readonly role?: 'llm' | 'agent';
}
/** Lifecycle-owned registry for optional provider integrations. */
export declare class ModelSwitchAdapterRegistry {
    private readonly entries;
    private readonly listeners;
    subscribe(listener: () => void): () => void;
    private changed;
    register(adapters: ModelSwitchProviderAdapters): () => void;
    get(provider: string): ModelSwitchProviderAdapters | undefined;
    list(): readonly ModelSwitchProviderAdapters[];
}
