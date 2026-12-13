import OfficialSubagentRuntime, {
  type SubagentActivation,
  type SubagentActivationSpec,
  type SubagentRun,
  type SubagentStartRequest,
} from '@deepseek-ai/dsh-subagent'
import type { MessageId } from '@deepseek-ai/dsh-llm'
import {
  routeSubagentRequest,
  type ContinuableStartSpecLike,
  type SubagentActivationSpecLike,
} from './subagent-runtime.js'
import { sessionSubagentRouteOf } from './session-route.js'

/** Previously published startup error; retained for consumers of this module. */
export class StartupIncompatibilityError extends Error {
  override readonly name = 'StartupIncompatibilityError'
  readonly surface: string
  constructor(surfaceOrMessage: string, message?: string) {
    super(message ?? surfaceOrMessage)
    this.surface = message === undefined ? 'startup' : surfaceOrMessage
  }
}

export type StartupDisposer = () => void | PromiseLike<void>
export type StartupCleanupTracker = (dispose: StartupDisposer) => void
export interface MountedStartup<T> {
  readonly value: T
  readonly dispose: () => Promise<void>
}
export type SubagentSurfaceLine = 'activation' | 'start'

/** Classify the two published start API generations without version guessing. */
export function subagentSurfaceOf(value: unknown): SubagentSurfaceLine | undefined {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return undefined
  if (typeof Reflect.get(value, 'startActivation') === 'function') return 'activation'
  return typeof Reflect.get(value, 'start') === 'function' && typeof Reflect.get(value, 'startContinuable') === 'function' ? 'start' : undefined
}

function once(dispose: StartupDisposer): () => Promise<void> {
  let pending: Promise<void> | undefined
  return () => {
    pending ??= Promise.resolve().then(() => dispose()).then(() => undefined)
    return pending
  }
}

class CleanupLedger {
  private readonly attempts: Array<() => Promise<void>> = []
  add(dispose: StartupDisposer): void { this.attempts.push(once(dispose)) }
  async disposeAll(): Promise<unknown[]> {
    const failures: unknown[] = []
    for (const dispose of [...this.attempts].reverse()) {
      try { await dispose() } catch (error) { failures.push(error) }
    }
    return failures
  }
}

function startupFailure(error: unknown, failures: readonly unknown[]): never {
  if (failures.length === 0) throw error
  throw new AggregateError([error, ...failures], 'Subagent runtime startup and cleanup failed', { cause: error })
}

function cleanupDisposer(ledger: CleanupLedger): () => Promise<void> {
  return async () => {
    const failures = await ledger.disposeAll()
    if (failures.length > 0) throw new AggregateError(failures, 'Subagent runtime cleanup failed')
  }
}

/** Retain the typed-only startup fallback and reverse, idempotent cleanup contract. */
export async function mountWithStartupFallback<T>(
  candidate: (track: StartupCleanupTracker) => Promise<T>,
  fallback: (track: StartupCleanupTracker) => Promise<T>,
): Promise<MountedStartup<T>> {
  const ledger = new CleanupLedger()
  try {
    return { value: await candidate(dispose => ledger.add(dispose)), dispose: cleanupDisposer(ledger) }
  } catch (error) {
    const failures = await ledger.disposeAll()
    if (!(error instanceof StartupIncompatibilityError) || failures.length > 0) startupFailure(error, failures)
  }
  try {
    return { value: await fallback(dispose => ledger.add(dispose)), dispose: cleanupDisposer(ledger) }
  } catch (error) {
    startupFailure(error, await ledger.disposeAll())
  }
}

export function routedRuntimeUnavailableNotice(error: StartupIncompatibilityError): string {
  return `model-switch: the routed Subagent runtime is unavailable on this DSH Host (${error.message}); delegation follows the official route instead`
}

/** @deprecated Only the legacy subclass needs a mirrored dependency list. */
export function subagentRuntimeInject(officialInject: readonly string[] | undefined): string[] {
  return [...new Set([...(officialInject ?? []), 'modelSwitch'])]
}

function publicMethod(method: string): (this: unknown, ...args: unknown[]) => unknown {
  const value = Reflect.get(OfficialSubagentRuntime.prototype, method) as unknown
  if (typeof value !== 'function') throw new StartupIncompatibilityError('OfficialSubagentRuntime', `OfficialSubagentRuntime must expose public ${method}()`)
  return value as (this: unknown, ...args: unknown[]) => unknown
}

/**
 * Structural stand-ins for `ContinuableStart` and `ContinuableStartSpec`, which
 * 0.3.0's `@deepseek-ai/dsh-subagent` no longer exports. The deprecated subclass
 * only forwards the official result, so both shapes stay opaque here.
 */
type ContinuableStartSpec = ContinuableStartSpecLike
interface ContinuableStart { readonly [field: string]: unknown }

/**
 * @deprecated Kept importable for existing consumers, not mounted by the bundle.
 * Install profileSubagentRuntime around the official service instead: the
 * official Loader row must remain enabled to own its strict Typert definitions.
 */
export class ModelSwitchSubagentRuntime extends OfficialSubagentRuntime {
  static override inject = subagentRuntimeInject((OfficialSubagentRuntime as unknown as { inject?: readonly string[] }).inject)

  private routed<T extends Pick<SubagentStartRequest, 'parent' | 'agentOptions'>>(name: string, request: T): T {
    const provider = this.ctx.subagents.getProvider(name)
    if (provider !== undefined && provider.capabilities.agentOptions !== true) return request
    return routeSubagentRequest(request, sessionSubagentRouteOf(this.ctx, request.parent.session, this.ctx.modelSwitch.currentSettings()))
  }

  // `start` and `startContinuable` belong to the pre-0.3.0 official surface.
  // 0.3.0's class no longer declares them, so they stay plain methods whose
  // forwarded `publicMethod()` lookup feature-detects the installed host.
  start(name: string, request: SubagentStartRequest): Promise<SubagentRun> {
    return Reflect.apply(publicMethod('start'), this, [name, this.routed(name, request)]) as Promise<SubagentRun>
  }
  startContinuable(spec: ContinuableStartSpec): Promise<ContinuableStart> {
    return Reflect.apply(publicMethod('startContinuable'), this, [{ ...spec, request: this.routed(spec.provider, spec.request) }]) as Promise<ContinuableStart>
  }
  override startActivation(spec: SubagentActivationSpecLike | SubagentActivationSpec): Promise<SubagentActivation & { readonly messageId: MessageId }> {
    const routed = spec as SubagentActivationSpecLike
    const request = routed.request ?? routed
    return Reflect.apply(publicMethod('startActivation'), this, [{ ...spec, request: this.routed(routed.provider, request) }]) as Promise<SubagentActivation & { readonly messageId: MessageId }>
  }
}
