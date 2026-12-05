/** Provider integrations this plugin can route. Search and image adapters were
 * removed together with their settings cards on 2026-12-06 and stay frozen. */
export interface ModelSwitchProviderAdapters {
  readonly provider: string
  /** Optional runtime role declared by the provider integration. */
  readonly role?: 'llm' | 'agent'
}

function providerId(value: string, label: string): string {
  if (value.trim() === '') throw new Error(label + ' must be a non-empty string')
  return value
}

/** Lifecycle-owned registry for optional provider integrations. */
export class ModelSwitchAdapterRegistry {
  private readonly entries = new Map<string, ModelSwitchProviderAdapters>()
  private readonly listeners = new Set<() => void>()

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  private changed(): void {
    for (const listener of this.listeners) listener()
  }

  register(adapters: ModelSwitchProviderAdapters): () => void {
    const provider = providerId(adapters.provider, 'provider')
    if (this.entries.has(provider)) throw new Error('provider adapters already registered: ' + provider)
    this.entries.set(provider, adapters)
    this.changed()
    let active = true
    return () => {
      if (!active) return
      active = false
      if (this.entries.get(provider) === adapters) { this.entries.delete(provider); this.changed() }
    }
  }

  get(provider: string): ModelSwitchProviderAdapters | undefined { return this.entries.get(provider) }
  list(): readonly ModelSwitchProviderAdapters[] { return [...this.entries.values()] }
}
