/**
 * Model Switch-owned Auto reviewer row.
 *
 * The official `@deepseek-ai/dsh-experimental-auto-review` gate hardwires its
 * reviewer to the session's own request route (`header.config`). This row runs
 * the official `apply` under a scoped child context whose `llm` service is
 * shadowed by a wrapper that rewrites only `stream()`'s provider/model — and
 * only when the reviewing session's derived route (its provider group's
 * reviewer pair, else the deployment-wide reviewer card) pins one. With no
 * route pinned the wrapper passes options through by identity, so the reviewer
 * follows the session model exactly.
 *
 * Although the official gate omits `sessionId` and `purpose` from its frozen
 * `GenerateOptions`, its `tools/pre-execute` waterfall listener receives
 * `exec.agent` (`exec.agent.session`). After running `official.apply(scope)`,
 * this module registers a `{ prepend: true }` `tools/pre-execute` listener on
 * the same scope — which Cordis places ahead of the official gate's listener in
 * the waterfall — and binds `exec.agent?.session` in an `AsyncLocalStorage`
 * scope around `next()`. Every `scope.llm.stream()` call from `classifyRisk`
 * therefore resolves the exact session being reviewed, with zero cross-session
 * interference when multiple sessions review tool calls concurrently.
 *
 * The official gate stays an opt-in capability: the row mounts it only when
 * the profile actually started with the experimental-auto-review bundle. Two
 * rows cannot share the seam — `permissionPresets.registerAuto` is a single
 * registration and the official probe is unshielded — so this row also
 * **takes the seam over** (see `./auto-review-takeover.ts`): a composed or
 * re-enabled official row is displaced through the released loader seams, the
 * registration is handed over and reclaimed around that displacement, and the
 * gate this row mounts keeps the defensive `permissionPresets` shadow so a
 * degraded preset service can never fail a tool call again.
 *
 * @module dsh-model-switch/auto-review
 */

import { AsyncLocalStorage } from 'node:async_hooks'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import type { GenerateOptions, StreamChunk } from '@deepseek-ai/dsh-llm'
import type { Session } from '@deepseek-ai/dsh-session'
import type { PreToolDecision, ToolExecution } from '@deepseek-ai/dsh-tools'
import { auxiliaryDelegationStatus, delegationOf } from './auxiliary-model-compat.js'
import type { ModelSwitchSettings } from './host-settings.js'
import { resolveCapabilityRoute, sessionProviderOf } from './session-route.js'
import {
  decodeAutoSessionStatePayload,
  encodeAutoSessionState,
  mergeAutoSessionIds,
  planAutoSnapshotReplay,
} from './auto-sessions-state.js'
import {
  installAutoReviewTakeover,
  officialAutoReviewEntry,
  OFFICIAL_AUTO_REVIEW_PACKAGE,
  type AutoReviewSeam,
} from './auto-review-takeover.js'
import { isReleasedForCall } from './tool-allowlist.js'
import { evaluatePtcRootCandidate, isPtcInnerCallAllowed, PTC_STRIP_AVAILABLE } from './ptc-exemption.js'
import { PtcTrustStore } from './ptc-trust.js'

/** Cordis plugin name used by loader diagnostics. */
export const name = 'model-switch-auto-review'
/**
 * Only the services this row's own code touches.
 *
 * The official gate used to run inside this row's fiber, so this list had to
 * mirror every service the official `apply` reads. DSH 0.2.1 added
 * `workingDirectory` to the official gate and the mirror went stale, which made
 * every tool call fail with `cannot get property "workingDirectory" without
 * inject`. The gate is now mounted as its own plugin (see {@link autoReviewGate}),
 * so cordis resolves the official dependency list — including future additions —
 * and this row declares only what it reads itself (`loader` drives the
 * takeover).
 */
export const inject = ['llm', 'loader']

/** Optional bundle whose composition opts a profile into Auto review. */
const AUTO_REVIEW_BUNDLE = '@deepseek-ai/dsh-experimental-auto-review'

/** The Auto preset name; `registerAuto` is what publishes it. */
const AUTO_PRESET = 'auto'

/**
 * Live Auto-reviewer takeover status, read by the runtime-capability snapshot.
 *
 * `held: false` means the official row kept the single `registerAuto` slot (or
 * has not released it yet): the reviewer route is not configurable and the
 * tool-call safety net allows unreviewed calls instead of failing them.
 * `allowedCalls` counts the calls the net let through in that state, so the
 * settings card can tell the human how much review was skipped.
 * `skippedReadOnly` counts the calls the allowlist took off the reviewer, which
 * is the number the settings card shows next to the switch.
 */
export const autoReviewStatus = { held: false, allowedCalls: 0, skippedReadOnly: 0, skippedPtc: 0, ptcBlockedInner: 0, ptcTrustResets: 0 }

/** Live capability state for root `run_code` exemption on per-response review Hosts. */
export const ptcExemptionStatus: { active: boolean; reason: string } = { active: false, reason: 'probing' }

/** Read the opt-in at call time. A missing setting is never consent. */
export function skipsReadOnly(settings: ModelSwitchSettings | undefined, tool: string, args: unknown): boolean {
  const list = settings?.autoReviewAllowlist
  return settings?.autoReviewSkipReadOnly === true && tool !== 'run_code'
    && Array.isArray(list) && list.length > 0 && isReleasedForCall(tool, args, list)
}

/** Extract verbatim user-message texts used to confirm public network queries. */
export function userTextsOf(session: Session): string[] {
  const out: string[] = []
  const history = session.deriveMessages() as unknown as Array<{ role?: string; content?: unknown }>
  for (const m of history) {
    if (m?.role !== 'user') continue
    if (typeof m.content === 'string') { if (m.content) out.push(m.content); continue }
    if (Array.isArray(m.content)) {
      const text = (m.content as Array<{ type?: string; text?: unknown }>)
        .filter(b => b !== null && typeof b === 'object' && b.type === 'text' && typeof b.text === 'string')
        .map(b => String(b.text)).join('\n')
      if (text) out.push(text)
    }
  }
  return out
}

function earlierRootCallIds(session: Session, rootKey: string): string[] {
  const history = session.deriveMessages() as unknown as Array<{ role?: string; content?: unknown }>
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const m = history[i]
    if (m?.role !== 'assistant' || !Array.isArray(m.content)) continue
    const blocks = (m.content as Array<{ type?: string; id?: unknown }>).filter(b => b && typeof b === 'object' && b.type === 'tool-call')
    const ids = blocks.map(b => String(b.id))
    const idx = ids.indexOf(rootKey)
    if (idx !== -1) return idx > 0 ? ids.slice(0, idx) : []
  }
  return []
}

/**
 * Owns root `run_code` exemption decisions, inner-call defense-in-depth and
 * cross-turn trust bookkeeping. Pure over the `isPerResponse` capability probe so
 * unit tests can drive it without a Host.
 */
export class PtcExemptionCoordinator {
  private readonly exemptedRoots = new Set<string>()
  constructor(
    private readonly isPerResponse: () => boolean,
    readonly trust = new PtcTrustStore(),
  ) {}

  private rememberRoot(rootKey: string): void {
    this.exemptedRoots.add(rootKey)
    while (this.exemptedRoots.size > 1024) {
      const oldest = this.exemptedRoots.values().next().value as string | undefined
      if (oldest === undefined) break
      this.exemptedRoots.delete(oldest)
    }
  }

  isExemptedInner(exec: ToolExecution): boolean {
    return exec.parent !== undefined && this.exemptedRoots.has(String(exec.rootCallId ?? ''))
  }

  decideRoot(exec: ToolExecution, settings: ModelSwitchSettings | undefined, currentPreset: string | undefined): boolean {
    if (!this.isPerResponse() || settings?.autoReviewSkipReadOnly !== true) return false
    const list = settings.autoReviewAllowlist
    if (!Array.isArray(list) || list.length === 0) return false
    if (exec.name !== 'run_code' || exec.parent !== undefined || exec.signal?.aborted === true || currentPreset !== AUTO_PRESET) return false
    const session = exec.agent?.session
    const sessionId = session ? String((session as unknown as { id?: unknown }).id ?? '') : ''
    const code = (exec.arguments as { code?: unknown } | undefined)?.code
    if (!session || sessionId === '' || typeof code !== 'string') return false

    try {
      const userTexts = userTextsOf(session)
      const rootKey = String(exec.rootCallId ?? exec.callId)
      const isUserSourced = (value: string): boolean => value.length > 0 && userTexts.some(t => t.includes(value))
      const view = this.trust.view(sessionId)
      const res = evaluatePtcRootCandidate(code, {
        allowlist: list,
        trustedNames: view.trustedNames,
        trustedFunctions: view.trustedFunctions,
        isUserSourced,
        earlierFailureOrPending: this.trust.hasIncompleteOrFailedEarlier(sessionId, earlierRootCallIds(session, rootKey)),
      })
      const pending = { rootKey, declared: res.declared, declaredKinds: res.declaredKinds, functions: res.functions, zeroOuterWrite: res.zeroOuterWrite }
      if (res.exempt) {
        this.rememberRoot(rootKey)
        this.trust.beginRoot(sessionId, rootKey, { ...pending, exempt: true })
        autoReviewStatus.skippedPtc += 1
        return true
      }
      // Non-exempt segments are tracked so their outcome downgrades trust on settle.
      this.trust.beginRoot(sessionId, rootKey, { ...pending, exempt: false })
      return false
    } catch {
      return false
    }
  }

  /** Inner-call guard decision for calls belonging to a plugin-exempted root; undefined = delegate unchanged. */
  innerDecision(exec: ToolExecution, settings: ModelSwitchSettings | undefined): { kind: 'deny'; reason: string } | undefined {
    if (!this.isExemptedInner(exec)) return undefined
    const session = exec.agent?.session
    const list = settings?.autoReviewAllowlist
    if (!session || settings?.autoReviewSkipReadOnly !== true || !Array.isArray(list)) {
      autoReviewStatus.ptcBlockedInner += 1
      return { kind: 'deny', reason: 'PTC inner call refused: exemption state no longer active' }
    }
    let userTexts: string[] = []
    try { userTexts = userTextsOf(session) } catch { return { kind: 'deny', reason: 'PTC inner call refused: cannot verify source context' } }
    const allowed = isPtcInnerCallAllowed(exec.name, exec.arguments, list, value => value.length > 0 && userTexts.some(t => t.includes(value)))
    if (allowed) return undefined
    autoReviewStatus.ptcBlockedInner += 1
    return { kind: 'deny', reason: 'PTC inner call not eligible for an exempted read-only program (tool: ' + exec.name + ')' }
  }

  settleResult(exec: ToolExecution, result: { isError?: unknown }): void {
    if (exec.name !== 'run_code' || exec.parent !== undefined) return
    const session = exec.agent?.session
    const sessionId = session ? String((session as unknown as { id?: unknown }).id ?? '') : ''
    if (sessionId === '') return
    this.trust.settle(sessionId, String(exec.rootCallId ?? exec.callId), result?.isError === true)
    autoReviewStatus.ptcTrustResets = this.trust.resets
  }

  stateLost(sessionId: string | undefined): void {
    if (sessionId === undefined || sessionId === '') this.trust.resetAll()
    else this.trust.stateLost(sessionId)
    autoReviewStatus.ptcTrustResets = this.trust.resets
  }

  disposeSession(sessionId: string | undefined): void {
    if (sessionId !== undefined && sessionId !== '') this.trust.resetSession(sessionId)
  }
}

let cachedPerResponse: boolean | undefined
function probePerResponseCapability(): void {
  if (cachedPerResponse !== undefined || !PTC_STRIP_AVAILABLE) {
    if (!PTC_STRIP_AVAILABLE) { ptcExemptionStatus.active = false; ptcExemptionStatus.reason = 'toolchain-unavailable' }
    return
  }
  import('@deepseek-ai/dsh-experimental-auto-review').then(m => {
    cachedPerResponse = typeof (m as unknown as { Config?: unknown }).Config !== 'undefined'
    ptcExemptionStatus.active = cachedPerResponse
    ptcExemptionStatus.reason = cachedPerResponse ? 'ready' : 'unsupported-review-generation'
  }).catch(() => {
    cachedPerResponse = false
    ptcExemptionStatus.active = false
    ptcExemptionStatus.reason = 'probe-failed'
  })
}

/** Shared coordinator for runtime listeners across path A (official gate) and path B (plugin gate). */
export const defaultPtcCoordinator = new PtcExemptionCoordinator(() => cachedPerResponse === true)

declare module '@deepseek-ai/cordis' {
  interface Events {
    'model-switch/official-auto-filter'(): boolean
    'ptc-runtime/state-lost'(payload: { runtime: unknown; owner: { id?: unknown; session?: { id?: unknown } } }): void
  }
}

/**
 * The auxiliary-model Host owns its single Auto contribution, slot, model
 * and verdict. Cordis exposes a registration extension on Context.on. Scope
 * it to the official row's prepended gate, preserving its owner and disposer.
 * Calling next() here still runs every other policy and the final tool guards.
 * Never catch a gate rejection, replace a permission service or re-mount Auto.
 */
export function installOfficialReadOnlyFilter(ctx: Context): void {
  void probePerResponseCapability()
  ctx.on('tools/pre-execute', (exec, next) => {
    try {
      const session = exec.agent?.session
      const settings = ctx.get('modelSwitch', false)?.currentSettings()
      if (session !== undefined && !exec.signal?.aborted) {
        const deny = defaultPtcCoordinator.innerDecision(exec, settings)
        if (deny) return Promise.resolve(deny)
      }
    } catch { /* fall through unchanged */ }
    return next()
  }, { prepend: true })
  ctx.on('tools/result', (exec, result) => {
    try { defaultPtcCoordinator.settleResult(exec, result as { isError?: unknown }) } catch { /* best-effort */ }
  })
  ctx.on('ptc-runtime/state-lost', (payload: unknown) => {
    try {
      const owner = (payload as { owner?: { id?: unknown; session?: { id?: unknown } } } | undefined)?.owner
      const id = owner?.session?.id ?? owner?.id
      defaultPtcCoordinator.stateLost(typeof id === 'string' ? id : undefined)
    } catch { /* best-effort */ }
  })
  ctx.on('session/disposed', (session: Session) => {
    try { defaultPtcCoordinator.disposeSession(String((session as unknown as { id?: unknown }).id ?? '')) } catch { /* best-effort */ }
  })

  let registering = false
  ctx.on('internal/listener', function (this: Context, name, listener, options: unknown) {
    if (registering || name !== 'tools/pre-execute' || typeof listener !== 'function') return
    const row = this.fiber.entry?.options
    if (row?.name !== OFFICIAL_AUTO_REVIEW_PACKAGE || row.disabled === true) return
    // The published event type used a boolean before EventOptions.
    const flags = typeof options === 'boolean' ? { prepend: options } : options as { prepend?: boolean } | undefined
    if (flags?.prepend !== true) return
    const owner = this
    registering = true
    try {
      const dispose = owner.on('tools/pre-execute', function (exec, next) {
        let skip = false
        try {
          // Resolve the current service, even after Model Switch is reloaded.
          // If it is absent or unreadable, the original gate stays intact.
          const session = exec.agent?.session
          const preset = session !== undefined && !exec.signal?.aborted ? permissionPresetsOf(owner)?.current(session) : undefined
          if (session !== undefined && preset === AUTO_PRESET) {
            if (exec.name === 'run_code' && exec.parent === undefined) {
              skip = defaultPtcCoordinator.decideRoot(exec, owner.get('modelSwitch', false)?.currentSettings(), preset)
            } else if (exec.name !== 'run_code') {
              if (exec.parent !== undefined && defaultPtcCoordinator.isExemptedInner(exec)) {
                // Inner call under an exempted root: inner guard + official inner policy apply;
                // never double-count it as a standalone skipped read.
                return next()
              }
              skip = owner.get('modelSwitch', false)?.skipOfficialReview(exec.name, exec.arguments) === true
            }
          }
        } catch { /* delegate unchanged */ }
        return skip ? next() : listener.call(this, exec, next)
      }, flags)
      const report = owner.on('model-switch/official-auto-filter', () => true)
      return () => { report(); return dispose() }
    } finally {
      registering = false
    }
  })
}

export function readOnlyFilterStatus(ctx: Context): 'official' | 'plugin' | 'unavailable' {
  if (autoReviewStatus.held) return 'plugin'
  try {
    if (ctx.bail('model-switch/official-auto-filter') === true) return 'official'
  } catch { /* older Host with no registration extension */ }
  return 'unavailable'
}

/**
 * What one `tools/pre-execute` call carries into the reviewer's async context.
 *
 * The official gate reads `permissionPresets.current(session)` at the top of its
 * listener; this store is what lets that read answer "no review needed" for one
 * call without touching the rest of the pipeline (see
 * {@link defensivePermissionPresets}).
 */
export interface AutoCallContext {
  readonly session: Session | undefined
  /** `exec.name` — the tool under review. */
  readonly tool: string
  /** Lossless JSON arguments of this call, when the Host exposes them. */
  readonly arguments?: unknown
  /** Full execution object when bypass needs `exec.parent` / `exec.agent` (PTC root exemption). */
  readonly exec?: ToolExecution
}

/** The read-only skip: which tools, and whether the switch is on. */
export interface ReadOnlyBypass {
  /** The call currently executing in this async context, if any. */
  ambient(): AutoCallContext | undefined
  /** Whether this tool name is on the allowlist. */
  allows(tool: string, args?: unknown, exec?: ToolExecution): boolean
}

/** Pinned reviewer route; both identifiers are non-empty. */
export interface AutoReviewRoute {
  readonly provider: string
  readonly model: string
}

/** Minimal public llm face the official gate uses (it calls exactly `stream`). */
export interface ReviewLlm {
  stream(options: GenerateOptions): AsyncIterable<StreamChunk>
}

/**
 * Resolve the pinned reviewer route from live settings.
 * @param settings - Model Switch settings carrying the optional reviewer pair.
 * @returns Both identifiers trimmed and non-empty, or undefined (follow session).
 */
export function autoReviewRouteOf(settings: {
  readonly autoReviewProvider?: string
  readonly autoReviewModel?: string
} | undefined): AutoReviewRoute | undefined {
  const provider = settings?.autoReviewProvider?.trim()
  const model = settings?.autoReviewModel?.trim()
  if (provider === undefined || provider === '' || model === undefined || model === '') return undefined
  return { provider, model }
}

/**
 * Wrap the real llm service so only `stream()` route fields are rewritten.
 *
 * Non-`stream` members pass through bound to the real service (Proxy reads
 * would otherwise hand methods the proxy as `this`). The route is re-read per
 * call so a settings change applies to the very next review without a reload.
 *
 * @param real - the host's `ctx.llm`.
 * @param route - live route resolver; undefined means "do not rewrite".
 * @returns A structurally compatible llm face for the scoped context.
 */
export function reviewLlm(real: ReviewLlm, route: (sessionId?: string) => AutoReviewRoute | undefined): ReviewLlm {
  return new Proxy(real, {
    get(target, property, _receiver) {
      if (property === 'stream') {
        return (options: GenerateOptions): AsyncIterable<StreamChunk> => {
          // The official gate sets `sessionId` on the review request (verified in its
          // classifyRisk), so the route can be resolved from the request alone.
          const pinned = route(options.sessionId)
          return pinned === undefined
            ? target.stream(options)
            : target.stream({ ...options, provider: pinned.provider, model: pinned.model })
        }
      }
      const value = Reflect.get(target, property, target)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
}

/**
 * Resolve the reviewer route for one session (or deployment-wide when no session is bound).
 *
 * @param ctx - host context whose modelSwitch settings and sessionProjections derive the route.
 * @param session - the session whose tool call is being reviewed, when known.
 * @returns The derived reviewer route, or undefined to follow the session model.
 */
export function resolveSessionAutoReviewRoute(ctx: Context, session?: Session): AutoReviewRoute | undefined {
  let settings: ModelSwitchSettings | undefined
  try {
    settings = ctx.get('modelSwitch', false)?.currentSettings()
  } catch {
    settings = undefined
  }
  const provider = sessionProviderOf(ctx, session)
  // Same reason as compaction: the pin lives on the session, so the resolver needs it.
  return resolveCapabilityRoute(settings, provider, 'autoReview', session?.id)
}

/**
 * Install the outer `tools/pre-execute` correlation listener ahead of the official gate.
 *
 * Because Cordis `on(..., { prepend: true })` unshifts onto the event hook list,
 * registering this listener AFTER `official.apply(scope)` places it at index 0
 * — directly ahead of the official gate's own prepended listener — so
 * `activeSession.run({ session, tool }, next)` wraps the entire official review
 * execution. The stored tool name is what lets the reviewer be skipped for an
 * allowlisted read without the gate ever seeing a fake preset.
 *
 * @param scope - the review scope context where the gate is mounted.
 * @param activeSession - AsyncLocalStorage holding the call under review.
 */
export function bindAutoReviewSessionCorrelation(
  scope: Context,
  activeSession: AsyncLocalStorage<AutoCallContext | undefined>,
): void {
  scope.effect(function* () {
    yield scope.on(
      'tools/pre-execute',
      // `agent.session` is the documented access path, but the exec shape reaching a
      // plugin hook is not guaranteed to carry `agent`; without a session here the
      // reviewer resolver loses the per-session group pin and silently falls back to
      // the provider default. Accept a directly attached session as a fallback.
      (exec, next) => activeSession.run({
        session: exec.agent?.session ?? (exec as { session?: Session }).session,
        tool: exec.name,
        arguments: exec.arguments,
        exec,
      }, next),
      { prepend: true },
    )
  }, 'model-switch: auto-review session correlation')
}

/**
 * Signatures of a broken reviewer seam, never of a real denial.
 *
 * The official gate's `tools/pre-execute` probe resolves its own
 * `sessionProjections` injection before anything can catch it; when that fiber
 * chain breaks it throws `cannot get required service ... in inactive context`
 * (or, on older lines, `cannot get property ... without inject`) straight into
 * the tool call. A denial is a *return* (`{ kind: 'deny' }`), so it never matches.
 *
 * A reviewer that cannot reach its route is NOT one of these: its transport
 * failure must keep failing closed, and matching a generic `TRANSPORT` substring
 * also swallowed every unrelated listener's error on this waterfall — including
 * one that refused on purpose.
 */
const REVIEWER_INFRA_FAILURE_SIGNATURES = [
  'inactive context',
  'cannot get required service',
  'cannot get property',
  'without inject',
] as const

/**
 * Whether a reviewer-path throw is a broken seam rather than a real decision.
 * @param cause - whatever the waterfall threw.
 * @returns true when the reviewer itself could not run.
 */
export function isReviewerInfrastructureFailure(cause: unknown): boolean {
  const text = cause instanceof Error ? `${cause.name}: ${cause.message}` : String(cause)
  return REVIEWER_INFRA_FAILURE_SIGNATURES.some(signature => text.includes(signature))
}

/**
 * Keep a broken reviewer seam from failing tool calls.
 *
 * Registered on this row's own context through `{ prepend: true }`, so it sits
 * ahead of the official gate's listener and stays live even when the gate could
 * not be mounted (the takeover lost `registerAuto`, or the displaced row has
 * not released it yet). That is the one window the defensive
 * `permissionPresets` shadow cannot cover: the shadow lives in this row's review
 * scope, while the serving gate resolves the real service from the profile.
 *
 * The waterfall only decides whether the body runs; the body dispatches after
 * it returns, so allowing here never masks a tool failure. Reviewer transport
 * and quota errors keep failing closed — only seam breakage is allowed through.
 *
 * @param ctx - this row's context (the listener lives and dies with the plugin).
 * @param options - diagnostics plus the degraded-state predicate.
 */
export function installToolCallSafetyNet(
  ctx: Context,
  options: {
    /** Diagnostic fiber dump appended to the first report. */
    fiberChain?: (() => string) | undefined
    /**
     * Whether this row currently knows the reviewer route is not held.
     *
     * The net only fails open in that state: another plugin's broken listener
     * must keep failing closed, and a held route already has the defensive
     * shadow in front of it. Defaults to always degraded (direct callers).
     */
    isDegraded?: (() => boolean) | undefined
  } = {},
): void {
  let reported = false
  const handler = async (_exec: ToolExecution, next: () => Promise<PreToolDecision>): Promise<PreToolDecision> => {
    try {
      return await next()
    } catch (cause) {
      if (!isReviewerInfrastructureFailure(cause)) throw cause
      if (options.isDegraded !== undefined && !options.isDegraded()) throw cause
      if (!reported) {
        reported = true
        const detail = options.fiberChain === undefined ? '' : `; fiber chain: ${options.fiberChain()}`
        ctx.logger.warn(`model-switch: the Auto reviewer path is broken (${String(cause)}); tool calls run unreviewed instead of failing${detail}`)
      }
      autoReviewStatus.allowedCalls += 1
      return { kind: 'allow' }
    }
  }
  ctx.effect(function* () {
    yield ctx.on('tools/pre-execute', handler, { prepend: true })
  }, 'model-switch: reviewer-path safety net')
}

/** The preset name the service reports when no configured preset matches. */
const CUSTOM_PRESET = 'custom'

/** The permission-preset face the official gate reads; structural so a missing package never breaks a build. */
export interface PermissionPresetsFace {
  current(session: Session): string
  set(session: Session, preset: string): unknown
  registerAuto(admit: () => void): unknown
}

/**
 * The managed face: what the gate sees, plus the registration handle the
 * takeover drives.
 */
export interface ManagedPermissionPresetsFace extends PermissionPresetsFace {
  /** Synchronously release the live Auto registration, keeping the admit callback. */
  releaseForTakeover(): void
  /** Take the Auto registration back; true once it is live. */
  reclaimRegistration(): boolean
  /** Whether this face currently holds the Auto registration. */
  readonly registered: boolean
}

/** Read the live permission-preset service without requiring an injection. */
function permissionPresetsOf(ctx: Context): PermissionPresetsFace | undefined {
  try {
    const face = (ctx as unknown as { get(name: string, strict: boolean): unknown }).get('permissionPresets', false)
    return face !== null && typeof face === 'object' ? face as PermissionPresetsFace : undefined
  } catch {
    return undefined
  }
}

/** The fiber facts a diagnostic chain dump reads. */
interface FiberFacts {
  readonly uid?: number | null
  readonly state?: number
  readonly name?: string
  readonly inject?: Record<string, unknown>
  readonly parent?: unknown
}

/**
 * A compact dump of the fiber chain a service resolution walks.
 *
 * `cannot get required service "sessionProjections" in inactive context` is
 * thrown by the first fiber in the caller's chain that declares the service
 * without a resolved snapshot; the chain names that fiber directly.
 * @param ctx - the context whose chain is walked.
 * @returns One `uid/state/name/inject` segment per fiber, outermost last.
 */
function fiberChainOf(ctx: Context): string {
  const parts: string[] = []
  let node: unknown = ctx
  for (let step = 0; step < 8; step += 1) {
    const fiber = (node as { fiber?: FiberFacts } | undefined)?.fiber
    if (fiber === undefined) break
    const injects = Object.keys(fiber.inject ?? {}).join('|')
    parts.push(`uid=${String(fiber.uid)} state=${String(fiber.state)} name=${String(fiber.name)} inject=[${injects}]`)
    node = fiber.parent
  }
  return parts.length === 0 ? 'no fiber chain' : parts.join(' -> ')
}

/**
 * Wrap the permission-preset service so the official gate's per-call probe can
 * never fail a tool call, and broker its single Auto registration.
 *
 * DSH's Auto gate starts every `tools/pre-execute` with
 * `permissionPresets.current(session)`, and that method resolves the presets
 * service's own `sessionProjections` injection. When the presets fiber has
 * turned inactive the probe throws `cannot get required service
 * "sessionProjections" in inactive context` outside the gate's reviewer error
 * wrapper, so every tool call dies. This wrapper resolves the service lazily
 * (so the shadow is in place even while the service is still activating),
 * degrades the probe to `custom` (the gate then skips review and calls
 * `next()`), and reports the lost capability once — with the fiber chain that
 * failed resolution, so the next occurrence names the inactive fiber.
 *
 * `registerAuto` is **brokered**: the gate yields the disposer into its own
 * effect, but the takeover must be able to hand the single registration to a
 * displacing row and take it back without unmounting the gate (the gate's
 * disposal would move live `auto` sessions to `danger-full-access`).
 *
 * `current()` also answers the read-only skip. The official gate's first line is
 * `if (permissionPresets.current(session) !== 'auto') return next()`, so a call
 * whose tool is allowlisted can be taken off the reviewer by answering with
 * anything else — the gate itself then runs the normal `next()` path, leaving
 * every later listener and guard in place. The answer is scoped to the call in
 * flight through the async store, so outside a tool call this method reports the
 * truth (`rememberAuto()` and the settings card read it for accounting).
 *
 * @param resolve - resolves the host's permission-preset service per call.
 * @param log - the row logger used for the single degradation report.
 * @param chain - diagnostic dump of the resolution chain; defaults to empty.
 * @param bypass - optional read-only skip; absent when the feature is off.
 * @returns A managed preset face.
 */
export function defensivePermissionPresets(
  resolve: () => PermissionPresetsFace | undefined,
  log: { warn(line: string): void },
  chain: () => string = () => '',
  bypass?: ReadOnlyBypass,
): ManagedPermissionPresetsFace {
  let reported = false
  let admit: (() => void) | undefined
  let release: (() => unknown) | undefined
  const degrade = (operation: string, error: unknown): void => {
    if (reported) return
    reported = true
    log.warn(`model-switch: the permission-preset service refused ${operation} (${String(error)}); the Auto reviewer passes tool calls through instead of blocking them [chain: ${chain()}]`)
  }
  const requireService = (): PermissionPresetsFace => {
    const face = resolve()
    if (face === undefined) throw new Error('permission: the permission-preset service is unavailable')
    return face
  }
  return {
    current(session) {
      let preset: string
      try {
        preset = requireService().current(session)
      } catch (error) {
        degrade('current()', error)
        return CUSTOM_PRESET
      }
      if (preset !== AUTO_PRESET || bypass === undefined) return preset
      const ambient = bypass.ambient()
      if (ambient === undefined || !bypass.allows(ambient.tool, ambient.arguments, ambient.exec)) return preset
      if (ambient.tool !== 'run_code') autoReviewStatus.skippedReadOnly += 1
      return CUSTOM_PRESET
    },
    set(session, preset) {
      try {
        return requireService().set(session, preset)
      } catch (error) {
        degrade('set()', error)
        return undefined
      }
    },
    registerAuto(next) {
      admit = next
      release = requireService().registerAuto(next) as (() => unknown) | undefined
      return () => {
        admit = undefined
        const dispose = release
        release = undefined
        return dispose?.()
      }
    },
    releaseForTakeover() {
      const dispose = release
      release = undefined
      dispose?.()
    },
    reclaimRegistration() {
      if (release !== undefined) return true
      if (admit === undefined) return false
      try {
        release = requireService().registerAuto(admit) as (() => unknown) | undefined
        return true
      } catch {
        // Still held by the displaced row; the takeover loop retries until its
        // fiber unloads. A broken service reads the same way and is reported by
        // the takeover's final error line.
        return false
      }
    },
    get registered() { return release !== undefined },
  }
}

/**
 * Build the scoped context the official gate runs under.
 * @param ctx - host context whose modelSwitch settings pin the reviewer route.
 * @param activeSession - optional AsyncLocalStorage correlating each `tools/pre-execute` call to its session.
 * @param presets - optional managed preset face shared with the row's takeover.
 * @returns A child context shadowing the llm service and the permission-preset
 * service (always: a gate that sees the raw service can fail a tool call).
 */
export function reviewScope(
  ctx: Context,
  activeSession: AsyncLocalStorage<AutoCallContext | undefined> = new AsyncLocalStorage<AutoCallContext | undefined>(),
  presets: ManagedPermissionPresetsFace = defensivePermissionPresets(() => permissionPresetsOf(ctx), ctx.logger, () => fiberChainOf(ctx)),
): Context {
  return ctx.extend({
    llm: reviewLlm(ctx.llm, (requestSessionId?: string) => {
        const correlated = activeSession.getStore()?.session
        if (correlated !== undefined) return resolveSessionAutoReviewRoute(ctx, correlated)
        // No correlated Session, but the review request carries the id: resolve straight
        // from the pin (sessionGroupOf reads the provider off the pin itself).
        let settings: ModelSwitchSettings | undefined
        try {
          settings = ctx.get('modelSwitch', false)?.currentSettings()
        } catch {
          settings = undefined
        }
        return resolveCapabilityRoute(settings, undefined, 'autoReview', requestSessionId)
      }),
    permissionPresets: presets,
  } as never)
}

/** Structural read of launcher-provided profile facts (the app-boot seam). */
function autoReviewBundleActive(ctx: Context): boolean {
  let profile: unknown
  try {
    profile = (ctx as unknown as { get(name: string, strict: boolean): unknown }).get('profileContext', false)
  } catch {
    return false
  }
  if (profile === null || typeof profile !== 'object') return false
  const bundles = (profile as { readonly startedBundles?: unknown }).startedBundles
  return Array.isArray(bundles) && bundles.includes(AUTO_REVIEW_BUNDLE)
}

/** Structural read of the loader service the takeover drives. */
function loaderOf(ctx: Context): Parameters<typeof officialAutoReviewEntry>[0] {
  try {
    const loader = (ctx as unknown as { get(name: string, strict: boolean): unknown }).get('loader', false)
    return loader !== null && typeof loader === 'object' ? loader as Parameters<typeof officialAutoReviewEntry>[0] : undefined
  } catch {
    return undefined
  }
}

/** The RC.1 loader can declare its official service before the service is live. */
export function hasOfficialAuxiliaryDeclaration(loader: ReturnType<typeof loaderOf>): boolean {
  if (loader === undefined || typeof loader.entries !== 'function') return false
  for (const entry of loader.entries()) {
    if (entry.options?.name === '@deepseek-ai/dsh-auxiliary-model' &&
      (entry as { readonly disabled?: boolean }).disabled !== true && entry.options?.disabled !== true) return true
  }
  return false
}

/**
 * Structural view of the official gate's plugin face.
 *
 * `name` and `inject` are part of the module's released plugin contract; the
 * gate is mounted through cordis rather than called directly so its own
 * dependency list is what the fiber resolves.
 */
export interface OfficialAutoReviewGate {
  readonly apply: (ctx: Context) => void
  readonly inject?: readonly string[]
  readonly name?: string
}

/** The plugin face handed to cordis, with the official dependency list kept. */
export interface MountedAutoReviewGate {
  readonly name: string
  readonly inject?: string[]
  readonly apply: (gateCtx: Context) => void
}

/**
 * Wrap the official gate as a plugin that declares its own dependencies.
 *
 * Directly calling `official.apply(scope)` ran the gate's code on this row's
 * fiber, so every service the gate reads had to be mirrored in this row's
 * `inject`. Mounting it instead lets cordis resolve the official list, which is
 * what keeps a released Host's new dependency (0.2.1's `workingDirectory`) from
 * breaking every tool call. The hooks let the caller observe whether the gate
 * actually ran before it binds the session-correlation listener.
 *
 * @param gate - the official module (or an equivalent structural gate).
 * @param hooks - applied/failure observers; the failure is rethrown.
 * @returns A cordis plugin mounting the official gate unchanged.
 */
export function autoReviewGate(
  gate: OfficialAutoReviewGate,
  hooks: { readonly onApplied?: () => void; readonly onFailure?: (error: unknown) => void } = {},
): MountedAutoReviewGate {
  return {
    name: gate.name ?? 'experimental-auto-review',
    ...(gate.inject === undefined ? {} : { inject: [...gate.inject] }),
    apply(gateCtx: Context): void {
      try {
        gate.apply(gateCtx)
      } catch (error) {
        hooks.onFailure?.(error)
        throw error
      }
      hooks.onApplied?.()
    },
  }
}

/** The fiber face this row keeps so a re-applied row can unload its gate first. */
interface GateFiber {
  readonly dispose: () => Promise<void>
}

/**
 * The gate fiber mounted by the current row instance.
 *
 * `registerAuto` is a single live registration owned by the gate's effect
 * lifetime, and its disposer is what clears the Auto preset. A re-applied row
 * must await the previous gate's unloading before the next registration runs,
 * otherwise the new `registerAuto` throws `already registered` and its effect
 * cleanup leaves the catalog without Auto.
 */
let lastGateFiber: GateFiber | undefined

/**
 * Mount the official gate under the reviewer-route scope and own the seam.
 *
 * A profile that never enabled the optional bundle keeps no Auto preset and no
 * reviewer; a deployment missing the official package reports the lost
 * capability explicitly instead of guessing another path. A composed (or
 * plugin-manager re-enabled) official row is displaced first — see
 * `./auto-review-takeover.ts` for the choreography and why the yield is
 * synchronous.
 */
export async function apply(outer: Context): Promise<void> {
  // The official reviewer owns `auto-review` once the auxiliary-model plane
  // declares it. Mounting our gate as well would mount two reviewers on one
  // context, so this row withdraws before it touches the seam.
  if (delegationOf(outer, 'auto').state === 'official' || hasOfficialAuxiliaryDeclaration(loaderOf(outer))) {
    outer.logger.info('model-switch: the official auxiliary-model plane owns auto review; this row withdraws')
    return
  }
  // Optional dependency on purpose: declaring it in `inject` strands the whole
  // host in `pending (waiting for service: modelSwitch)`, and that state also
  // blocks every later row — but a bare `ctx.get` never resolves outside a
  // dependent scope, which silently unmounted this reviewer. The scoped inject
  // waits without blocking composition and gives the reviewer a context that can
  // read the service.
  let mounted = false
  const ready = new Promise<void>((resolve) => {
    outer.inject(['modelSwitch'], (ctx: Context) => {
      mounted = true
      void mountReviewer(ctx).finally(resolve)
    })
  })
  // Bounded on purpose: a host that never provides the service must not leave
  // this row activating forever — that is exactly the pending state this change
  // removes. Long enough for a slow composition, short enough to stay harmless.
  const timeout = new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, 10_000)
    timer.unref?.()
  })
  await Promise.race([ready, timeout])
  if (!mounted) outer.logger.warn('model-switch: the auto-review row is mounted without the modelSwitch service; the reviewer route override stays unmounted and the official gate keeps the seam')
}

/** Mounts the reviewer override on a context that owns the provider service. */
async function mountReviewer(ctx: Context): Promise<void> {
  // Recheck after the optional provider dependency resolves. Never displace a declared official plane.
  if (delegationOf(ctx, 'auto').state === 'official' || hasOfficialAuxiliaryDeclaration(loaderOf(ctx))) return
  if (!autoReviewBundleActive(ctx)) {
    ctx.logger.info('model-switch: auto-review bundle is not active in this profile; the reviewer route override stays unmounted')
    return
  }
  let official: typeof import('@deepseek-ai/dsh-experimental-auto-review')
  try {
    official = await import('@deepseek-ai/dsh-experimental-auto-review')
  } catch (cause) {
    ctx.logger.error('model-switch: @deepseek-ai/dsh-experimental-auto-review is unavailable; the Auto reviewer cannot run at all')
    ctx.logger.error(cause)
    return
  }

  const activeSession = new AsyncLocalStorage<AutoCallContext | undefined>()
  /**
   * The read-only skip, read live so a settings change applies to the next call.
   *
   * Fails closed: an unreadable setting, a disabled switch, or an empty list all
   * mean "review it". The allowlist is the user's explicit opt-in, so a broken
   * read must never widen what runs unreviewed.
   */
  const skipReadOnly = (tool: string, args?: unknown): boolean => {
    let settings: ModelSwitchSettings | undefined
    try {
      settings = ctx.get('modelSwitch', false)?.currentSettings()
    } catch {
      return false
    }
    return skipsReadOnly(settings, tool, args)
  }
  const presets = defensivePermissionPresets(
    () => permissionPresetsOf(ctx),
    ctx.logger,
    () => fiberChainOf(ctx),
    {
      ambient: () => activeSession.getStore(),
      allows: (tool, args, exec) => {
        if (tool === 'run_code') {
          if (exec === undefined) return false
          let settings: ModelSwitchSettings | undefined
          try { settings = ctx.get('modelSwitch', false)?.currentSettings() } catch { return false }
          const session = exec.agent?.session
          const preset = session ? permissionPresetsOf(ctx)?.current(session) : undefined
          return defaultPtcCoordinator.decideRoot(exec, settings, preset)
        }
        return skipReadOnly(tool, args)
      },
    },
  )
  const scope = reviewScope(ctx, activeSession, presets)
  // Live from the first tool call, before the takeover runs: a lost
  // `registerAuto` leaves the official (unshielded) gate serving, and its probe
  // must not be able to fail the tool body.
  installToolCallSafetyNet(ctx, {
    fiberChain: () => fiberChainOf(ctx),
    isDegraded: () => !presets.registered,
  })
  let gateReady = false
  let mountInFlight: Promise<'applied' | 'waiting' | 'failed'> | undefined

  /** The live session service, or `undefined` while it is not reachable. */
  const sessionsOf = (): { list?(): Iterable<Session> } | undefined => {
    try {
      return (ctx as unknown as { get(name: string, strict: boolean): unknown }).get('sessions', false) as { list?(): Iterable<Session> } | undefined
    } catch {
      return undefined
    }
  }
  const sessionIdOf = (session: Session): string => {
    const id = (session as unknown as { id?: unknown }).id
    return typeof id === 'string' ? id : ''
  }
  /**
   * Sessions currently on the Auto preset (best-effort).
   *
   * Returns `undefined` when the session service cannot be read at all, which
   * callers must treat as "unknown", never as "nothing is on Auto": an empty
   * result from an unreadable store is exactly how the pre-release snapshot
   * used to be destroyed (and the selection with it).
   */
  const rememberAuto = (): Session[] | undefined => {
    const sessions = sessionsOf()
    if (sessions?.list === undefined) return undefined
    const remembered: Session[] = []
    try {
      for (const session of sessions.list()) {
        if (presets.current(session) === AUTO_PRESET) remembered.push(session)
      }
    } catch {
      return undefined
    }
    subscribePresetTracking()
    return remembered
  }
  const restoreAuto = (remembered: readonly Session[]): void => {
    for (const session of remembered) {
      try {
        presets.set(session, AUTO_PRESET)
      } catch { /* best-effort */ }
    }
  }
  /**
   * Run one displacement step without losing the sessions' Auto selection.
   *
   * Disposing a gate moves live `auto` sessions to `danger-full-access` by
   * design (the official teardown runs on both the displaced row and this
   * row's own re-mounts); the remembered selection is restored afterwards.
   */
  const preserveAuto = async (action: () => Promise<void>): Promise<void> => {
    const remembered = rememberAuto()
    await action()
    restoreAuto(remembered ?? [])
  }

  /** Where the pre-release Auto snapshot lives (host-wide, not per profile). */
  const autoStatePath = (): string =>
    join(process.env.DSH_HOME ?? join(homedir(), '.dsh'), 'model-switch', 'auto-sessions.json')

  /** Read the recorded Auto ids; an absent, malformed or stale file is empty. */
  const readAutoState = (): { savedAt: number; ids: string[] } => {
    let raw: string | undefined
    try {
      raw = readFileSync(autoStatePath(), 'utf8')
    } catch {
      raw = undefined
    }
    return decodeAutoSessionStatePayload(raw, Date.now()) ?? { savedAt: Date.now(), ids: [] }
  }
  /** Write the recorded Auto ids; an empty list removes the file. */
  const writeAutoState = (ids: readonly string[], savedAt: number): void => {
    try {
      const file = autoStatePath()
      if (ids.length === 0) {
        rmSync(file, { force: true })
        return
      }
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, encodeAutoSessionState(ids, savedAt), 'utf8')
    } catch {
      /* best-effort: a read-only DSH_HOME must never block the release */
    }
  }

  /** Sessions whose preset feed has already been wired to the record. */
  const tracked = new WeakSet<object>()
  /**
   * Record one preset change in the file.
   *
   * A change that lands while this row has released the Auto registration is
   * the official teardown flip — the gate moves `auto` sessions to the fallback
   * preset by design — and is not a user choice, so those ids must stay
   * recorded for the next claim. Anything else is the user's decision and wins:
   * the id leaves the record. This is what makes the record independent of the
   * teardown ordering that a plugin install's recompose reorders.
   */
  const trackAutoSelection = (id: string, on: boolean): void => {
    if (id === '') return
    const state = readAutoState()
    const ids = on
      ? mergeAutoSessionIds(state.ids, [id])
      : presets.registered
        ? state.ids.filter(existing => existing !== id)
        : state.ids
    writeAutoState(ids, Date.now())
  }
  /** Wire every live session's preset feed to {@link trackAutoSelection}. */
  const subscribePresetTracking = (): void => {
    const sessions = sessionsOf()
    if (sessions?.list === undefined) return
    let list: Iterable<Session>
    try {
      list = sessions.list()
    } catch {
      return
    }
    const pending = readAutoState()
    for (const session of list) {
      replayPendingFor(session, pending)
      const key = session as unknown as object
      if (tracked.has(key)) continue
      const emitter = session as unknown as { on?: (event: string, listener: (data: { preset?: unknown }) => void) => unknown }
      if (typeof emitter.on !== 'function') continue
      tracked.add(key)
      try {
        emitter.on('permission/preset', data => {
          if (typeof data?.preset !== 'string') return
          trackAutoSelection(sessionIdOf(session), data.preset === AUTO_PRESET)
        })
      } catch {
        tracked.delete(key)
      }
    }
  }

  /**
   * Move a newly observed session back onto Auto while its id is recorded.
   *
   * A claim can run before the session service has loaded the session (the
   * web Host loads them lazily), which is exactly why a replay may leave ids
   * behind. Whenever a session then shows up — through the same observation
   * pass that wires its preset feed — its recorded selection is applied and
   * the id is consumed. A failed `set` keeps the id for a later pass.
   */
  const replayPendingFor = (session: Session, pending: { savedAt: number; ids: string[] }): void => {
    if (!presets.registered) return
    const id = sessionIdOf(session)
    if (id === '' || !pending.ids.includes(id)) return
    try {
      if (presets.current(session) !== AUTO_PRESET) presets.set(session, AUTO_PRESET)
    } catch {
      return
    }
    writeAutoState(pending.ids.filter(existing => existing !== id), pending.savedAt)
  }

  /**
   * Snapshot the Auto selection to disk *before* the registration is released.
   *
   * A release can dispose the gate during a hot recompose — exactly when this
   * row is torn down and can no longer restore anything in memory. The next
   * mount replays the file (see `flushAutoSnapshot`), so the user does not have
   * to re-select 「自动审查」 after every reload.
   *
   * The live read merges into the continuous record instead of replacing it:
   * by the time a teardown runs, the official flip may already have moved the
   * sessions off Auto — or the session service may be unreadable from a fiber
   * that is going away — and an empty read must never destroy the recorded
   * selection (that deletion is what left `auto-sessions.json` absent and the
   * preset stuck on 完全权限 after a plugin install).
   */
  const persistAutoSnapshot = (): void => {
    const remembered = rememberAuto()
    const ids = mergeAutoSessionIds(
      (remembered ?? []).map(sessionIdOf).filter(id => id !== ''),
      readAutoState().ids,
    )
    writeAutoState(ids, Date.now())
  }

  /**
   * Replay (and consume) the snapshot written by a previous release.
   *
   * Only the ids a live session actually claims are consumed; anything else
   * stays in the file, with its original expiry, so an early claim cannot eat
   * the selection of sessions that load later (or that are still archived).
   */
  const flushAutoSnapshot = (): void => {
    try {
      const state = readAutoState()
      if (state.ids.length === 0) {
        writeAutoState([], state.savedAt)
        return
      }
      const sessions = sessionsOf()
      // An early claim can run before the session service exists: keep the file
      // so a later claim (or the next start) can still replay it.
      if (sessions?.list === undefined) return
      subscribePresetTracking()
      const live: Session[] = []
      try {
        for (const session of sessions.list()) live.push(session)
      } catch {
        return
      }
      const { restore, remaining } = planAutoSnapshotReplay(
        state.ids,
        live.map(session => ({ id: sessionIdOf(session) })),
      )
      const wanted = new Set(restore)
      for (const session of live) {
        if (!wanted.has(sessionIdOf(session))) continue
        try {
          if (presets.current(session) !== AUTO_PRESET) presets.set(session, AUTO_PRESET)
        } catch {
          /* best-effort */
        }
      }
      writeAutoState(remaining, state.savedAt)
    } catch {
      /* no snapshot, or a session raced away */
    }
  }

  /** Mount this row's shielded gate exactly once; failures dispose and report. */
  const mountGate = (): Promise<'applied' | 'waiting' | 'failed'> => {
    mountInFlight ??= (async () => {
      let outcome: 'applied' | 'waiting' | 'failed' = 'failed'
      await preserveAuto(async () => {
        const previous = lastGateFiber
        lastGateFiber = undefined
        gateReady = false
        if (previous !== undefined) {
          try {
            await previous.dispose()
          } catch (cause) {
            ctx.logger.info('model-switch: the previous auto-review gate had already unloaded; continuing with the new one')
            ctx.logger.info(String(cause))
          }
        }
        let failure: unknown
        let applied = false
        const fiber = scope.plugin(autoReviewGate(official, {
          onApplied: () => {
            applied = true
            // Bound from inside the gate's own apply, which has just registered
            // the review probe: the prepend order keeps this correlation ahead
            // of it even when the gate activates late.
            bindAutoReviewSessionCorrelation(scope, activeSession)
          },
          onFailure: error => { failure = error },
        }))
        try {
          await fiber
        } catch (cause) {
          failure ??= cause
        }
        if (failure !== undefined) {
          try {
            await (fiber as unknown as GateFiber).dispose()
          } catch { /* the failed fiber is already gone */ }
          ctx.logger.warn(`model-switch: the Auto reviewer gate did not mount (${String(failure)}); the displaced registration may still be releasing`)
          outcome = 'failed'
          return
        }
        if (!applied) {
          // The fiber waits for the official dependency list; the correlation
          // binds whenever the gate's apply actually runs.
          ctx.logger.info('model-switch: the official auto-review gate is waiting for its host services; the reviewer route override is not bound yet')
          outcome = 'waiting'
          return
        }
        const gate = fiber as unknown as GateFiber
        // Disposing the gate must release the Auto registration in its first
        // synchronous step: the loader does not await fiber disposal, and the
        // official row's re-activation during the same recompose must find the
        // slot free — otherwise its `registerAuto` fails with
        // `preset "auto" is already registered` and the plugin manager reports
        // the whole operation as 「停用失败」.
        const disposeGate = gate.dispose.bind(gate)
        ;(gate as unknown as { dispose: () => Promise<void> }).dispose = () => {
          presets.releaseForTakeover()
          return disposeGate()
        }
        lastGateFiber = gate
        gateReady = true
        outcome = 'applied'
      })
      return outcome
    })().finally(() => { mountInFlight = undefined })
    return mountInFlight
  }

  /** Make this row's Auto registration live; true once it is held. */
  const claim = async (): Promise<boolean> => {
    let held: boolean
    if (presets.registered) held = true
    else if (gateReady) held = presets.reclaimRegistration()
    // `waiting` means the fiber has not applied yet, so nothing is held and no
    // override is bound. Counting it as held also stopped the retry loop, and the
    // capability snapshot then reported a reviewer that could not run.
    else held = await mountGate() === 'applied'
    autoReviewStatus.held = held
    // Keep the continuous record in step with the user's own preset changes
    // from here on, then replay the selection a previous release had to give up
    // (hot recompose, row unload). The replay runs only once the registration
    // is held again, so the preset is actually resolvable when the sessions are
    // moved back.
    subscribePresetTracking()
    if (held) flushAutoSnapshot()
    return held
  }

  const seam: AutoReviewSeam = {
    yieldRegistration: () => {
      // Snapshot before releasing: the release itself is what moves the
      // sessions off Auto, and the reclaim that follows is asynchronous.
      persistAutoSnapshot()
      presets.releaseForTakeover()
    },
    claim,
    preserveAuto,
  }

  // Listeners first (a mid-flight official row is caught), then the startup
  // takeover: an instantiated official row is displaced and this row claims the
  // registration; without one the seam is claimed directly.
  const reclaim = installAutoReviewTakeover(ctx, seam)
  const entry = officialAutoReviewEntry(loaderOf(ctx))
  if (entry !== undefined && (entry as { readonly disabled?: boolean }).disabled !== true) {
    await reclaim(entry)
  } else {
    await claim()
  }
  // The verdict above is taken at apply time, which on hosts that load this row
  // before the auxiliary service registers resolves to "plugin plane" - the row
  // then keeps the Auto slot even though the official reviewer declares the very
  // same task. Watch the service itself and hand the slot back once the official
  // plane really owns review. `releaseForTakeover` only drops the registration
  // (the admit callback is kept), so a user's Auto selection is not disturbed.
  ctx.inject(['auxiliaryModel'], () => {
    auxiliaryDelegationStatus.hookAt ??= new Date().toISOString()
    if (delegationOf(ctx, 'auto').state !== 'official') return
    const gate = lastGateFiber as { dispose?: () => Promise<void> } | undefined
    if (typeof gate?.dispose === 'function') void gate.dispose()
    presets.releaseForTakeover()
    autoReviewStatus.held = false
  })

  if (!presets.registered) {
    autoReviewStatus.held = false
    ctx.logger.error('model-switch: the Auto registration is not held by this row, so Auto review runs without the configurable reviewer route; the reviewer path is shielded instead of failing tool calls. Restart DSH to converge the reviewer row — a hot install cannot always displace the official row in time')
  }
  // Belt-and-braces for the release. Registered last, so the reverse-order
  // teardown runs it first; the registration can also outlive the gate fiber
  // (a direct `reclaimRegistration()` claim), and its release must still land
  // in the synchronous prefix of this row's disposal — the official row's
  // re-activation in the same recompose must find the slot free, or its
  // `registerAuto` fails and the plugin manager reports 「停用失败」.
  // The web Host loads sessions lazily, so a claim-time replay can miss a
  // session that has not been opened yet. Retry the observation pass while
  // this row is alive: every tool call is proof that both the registration and
  // the session service are up, and a late-loading session gets its recorded
  // selection applied then (and its id consumed).
  ctx.effect(function* () {
    yield ctx.on('tools/pre-execute', async (_exec, next) => {
      subscribePresetTracking()
      return next()
    })
  }, 'model-switch: replay pending Auto selections as sessions appear')

  // No session-load event exists on the public `sessions` face, so a web-Host
  // session that is opened lazily (and never runs a tool) would keep its
  // recorded selection un-replayed. A bounded sweep closes that gap: while the
  // record still holds ids it retries the observation pass every 10 seconds,
  // and once the record is consumed the sweep is a single file read per tick.
  const sweep = setInterval(() => {
    if (readAutoState().ids.length === 0) return
    subscribePresetTracking()
  }, 10_000)
  ctx.effect(function* () {
    yield () => clearInterval(sweep)
  }, 'model-switch: sweep pending Auto selections until the record is empty')

  ctx.effect(function* () {
    yield () => {
      // This row is being torn down (hot recompose, disable). Snapshot the Auto
      // selection first: the release below moves those sessions to the fallback
      // preset, and nothing of ours is left mounted to restore them in memory.
      persistAutoSnapshot()
      presets.releaseForTakeover()
    }
  }, 'model-switch: release the Auto registration before anything else')
}
