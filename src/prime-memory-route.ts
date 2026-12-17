/**
 * Model Switch's adapter to `dsh-prime-memory`'s distillation route.
 *
 * prime-memory owns its distillation route: a `distillChain` in the volatile
 * `live` settings section (`distillProvider`/`distillModel` before 0.x chains
 * existed), read through its own settings handle and committed with
 * `ctx.settings.update('dsh-memory', { live })` — a volatile-only commit that
 * does not remount the plugin. This module only builds the write Model Switch
 * offers; it never runs a distillation call, never rewrites the plugin, and
 * never changes a route the user did not ask to change.
 *
 * All functions here are pure.
 */

import { canonicalGroupProvider } from './provider-group.js'

/** One entry of prime-memory's distillation route chain. */
export interface DistillChainEntry {
  readonly provider: string
  readonly model: string
  readonly reasoningEffort?: string
}

/** The loader row id prime-memory is composed under (fixed by its bundle patch). */
export const PRIME_MEMORY_ENTRY_ID = 'dsh-memory'

/** The package name that identifies the row; the authoritative identity. */
export const PRIME_MEMORY_PACKAGE = 'dsh-prime-memory'

/** The subset of a loader entry this adapter reads. */
export interface RowLike {
  readonly options?: { readonly id?: unknown; readonly name?: unknown }
}

/** A non-blank string; blank values behave exactly like an absent field. */
function present(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

/**
 * Whether one loader entry is prime-memory.
 *
 * The package name wins over the row id: a profile layer may rename the row,
 * while an unrelated row could recycle the id.
 * @param entry - the loader entry to test.
 * @returns True for prime-memory's row.
 */
export function isPrimeMemoryRow(entry: RowLike | undefined): boolean {
  const name = entry?.options?.name
  if (present(name)) return name === PRIME_MEMORY_PACKAGE
  return entry?.options?.id === PRIME_MEMORY_ENTRY_ID
}

/**
 * The prime-memory rows present in one loader tree.
 * @param entries - the loader's entries.
 * @returns Matching rows, in loader order.
 */
export function primeMemoryRows<T extends RowLike>(entries: Iterable<T>): T[] {
  const rows: T[] = []
  for (const entry of entries) if (isPrimeMemoryRow(entry)) rows.push(entry)
  return rows
}

/**
 * The chain prime-memory should use, given the route Model Switch wants.
 *
 * The chosen route goes first; the entries prime-memory already had follow in
 * their own order, minus any route that duplicates the chosen one (a duplicate
 * is a guaranteed second failure, not a fallback). An empty chosen route leaves
 * the existing chain untouched.
 * @param primary - the route Model Switch wants first, if any.
 * @param existing - prime-memory's current chain, as read from its settings.
 * @returns The chain to write; empty when neither side has a complete route.
 */
export function planDistillChain(
  primary: { readonly provider?: string; readonly model?: string; readonly reasoningEffort?: string } | undefined,
  existing: readonly DistillChainEntry[] | undefined,
): readonly DistillChainEntry[] {
  const chain: DistillChainEntry[] = []
  const seen = new Set<string>()
  const push = (entry: DistillChainEntry): void => {
    const key = `${entry.provider}\u0000${entry.model}`
    if (seen.has(key)) return
    seen.add(key)
    chain.push(entry)
  }
  if (primary !== undefined && present(primary.provider) && present(primary.model)) {
    const effort = primary.reasoningEffort
    push(present(effort)
      ? { provider: primary.provider, model: primary.model, reasoningEffort: effort }
      : { provider: primary.provider, model: primary.model })
  }
  for (const entry of existing ?? []) {
    if (!present(entry.provider) || !present(entry.model)) continue
    push(present(entry.reasoningEffort)
      ? { provider: entry.provider, model: entry.model, reasoningEffort: entry.reasoningEffort }
      : { provider: entry.provider, model: entry.model })
  }
  return chain
}

/**
 * The settings patch that writes one distillation chain.
 *
 * Only the `distillChain` key is produced: prime-memory's `live` section carries
 * unrelated switches (capture, trace, embedding, memory mutation), and a patch
 * naming them would rewrite the user's choices.
 * @param chain - the chain to write.
 * @returns The `live` patch to pass to `ctx.settings.update`.
 */
export function distillChainPatch(chain: readonly DistillChainEntry[]): { readonly live: { readonly distillChain: readonly DistillChainEntry[] } } {
  return { live: { distillChain: chain } }
}

/**
 * The live-section fields that carry one distillation route.
 *
 * Both write seams send the same shape: the plugin RPC accepts these fields as
 * its sanitized patch, and the host settings form accepts them under `live`.
 * Keeping one builder prevents the runtime route and the settings fallback from
 * drifting apart. The legacy provider/model pair carries the primary route (so
 * `effectiveCfg` never sees a chain that its static-pin rule would ignore), and
 * every layer gets the same one-entry chain so layered pipelines resolve the
 * same model without a restart.
 * @param route - the distillation route to encode.
 * @returns the live-section patch.
 */
export function memoryRouteLivePatch(route: { readonly provider: string; readonly model: string; readonly reasoningEffort?: string }): {
  readonly distillChain: readonly []
  readonly distillLayerChains: { readonly l1: readonly DistillChainEntry[]; readonly l2: readonly DistillChainEntry[]; readonly l3: readonly DistillChainEntry[] }
  readonly distillProvider: string
  readonly distillModel: string
  readonly reasoningEffort: string
} {
  const effort = route.reasoningEffort ?? ''
  const entry: DistillChainEntry = effort === '' ? { provider: route.provider, model: route.model } : { provider: route.provider, model: route.model, reasoningEffort: effort }
  return {
    distillChain: [],
    distillLayerChains: { l1: [entry], l2: [entry], l3: [entry] },
    distillProvider: route.provider,
    distillModel: route.model,
    reasoningEffort: effort,
  }
}

/** The subset of a loader entry the deployment-default reader reads. */
export interface DefaultModelRowLike {
  readonly options?: { readonly id?: unknown; readonly config?: unknown }
}

/** A loader-like service whose entries can be scanned. */
export interface LoaderEntriesLike { entries?(): Iterable<DefaultModelRowLike> }

/** A non-blank string. */
function nonBlank(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

/**
 * The deployment default provider, canonicalized for group keying.
 *
 * The `agent-default-model` row names the provider new sessions start on; a
 * deployment whose default is a dsh-vision-router twin (`${provider}-vision`)
 * keys its deployment-wide groups under the base provider, so the twin suffix
 * is stripped here.
 * @param loader - the loader service, when present.
 * @returns The base provider id, or undefined when the row or its provider is absent.
 */
export function deploymentDefaultProviderOf(loader: LoaderEntriesLike | undefined): string | undefined {
  if (typeof loader?.entries !== 'function') return undefined
  for (const entry of loader.entries()) {
    if (entry?.options?.id !== 'agent-default-model') continue
    const config = entry.options.config
    const provider = config !== null && typeof config === 'object' && !Array.isArray(config)
      ? (config as Record<string, unknown>).provider
      : undefined
    if (nonBlank(provider)) return canonicalGroupProvider(provider)
  }
  return undefined
}
