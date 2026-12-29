import type { Context } from '@deepseek-ai/cordis'
import { clientRequestSchema, type ConnectionRpcHandler, type ConnectionRpcHandlerResult } from '@deepseek-ai/dsh-client-connection'
import type { ModelSwitchAdapterRegistry } from './adapter-registry.js'
import type { RuntimeCapabilities } from './runtime-capabilities.js'
import { readToolCatalogResult, type ToolCatalogSnapshot } from './tool-catalog.js'
import { DEFAULT_READ_ONLY_TOOLS } from './tool-allowlist.js'
import { autoReviewStatus, ptcExemptionStatus, readOnlyFilterStatus } from './auto-review.js'
import { automodeCompatView } from './automode-compat.js'
import { subagentDiscoveryHintStatus } from './subagent-runtime.js'
import { reviewTimeoutStatus } from './review-timeout.js'
import { primeMemoryCompatStatus } from './prime-memory-compat.js'
import { auxiliaryDelegationStatus } from './auxiliary-model-compat.js'
import { memoryRouteTargetOf } from './memory-route-target.js'
import { visionRouterCompatStatus } from './vision-router-compat.js'
import { timelineReportConfigStatus } from './timeline-report-config.js'
import { compactionDiagnostics, compactionMountTelemetry } from './compaction.js'
import { presetBridgeDiagnostics } from './preset-sync.js'
import { timelineReportRoutingStatus } from './timeline-report-stream.js'
import { titleRoutingStatus } from './title-routing-diagnostics.js'
import { planReviewRetentionStatus } from './plan-review-retention.js'
import { answerConfigGroupView } from './config-group-view.js'
import { effectiveContextForSession } from './context-budget.js'
import { answerSwitchGroup, releaseStoredGroup, type GroupApplyResult, type GroupReleaseResult } from './session-group-apply.js'
import type { GroupProviderRuntime } from './twin-adapter.js'
import { resolvePlanEvent, writePlanFromClient } from './plan-doc.js'
import type { PlanDocumentWrite, PlanEventPointer } from './plan-pointer.js'
import type { ModelSwitchSettings } from './host-settings.js'
import type { GroupSwitchView } from './config-group-view.js'

/** Live reviewer counters surfaced next to the allowlist editor. */
export interface ReviewStatus {
  readonly held: boolean
  readonly allowedCalls: number
  readonly skippedReadOnly: number
  readonly skippedPtc?: number
  readonly ptcBlockedInner?: number
  readonly ptcTrustResets?: number
  readonly ptcState?: string
  readonly ptcReason?: string
  readonly readOnlyFilter?: 'official' | 'plugin' | 'unavailable'
  /** Third-party `@log.li/dsh-automode` row, when this Host mounts one. */
  readonly automode?: {
    readonly installed: boolean
    readonly route?: string | undefined
    readonly routeSkipped?: string | undefined
    readonly added: number
    readonly skipped: number
    readonly hot?: 'applied' | 'restart-required' | undefined
    readonly hotReason?: string | undefined
    /** Whether the composed `permission` config still lists the `auto-mode` preset. */
    readonly preset?: 'present' | 'missing' | 'unknown' | undefined
  } | undefined
  /** Memory-plugin adapter state: whether our distillation route reached the plugin. */
  readonly primeMemory?: {
    readonly installed: boolean
    readonly route?: string | undefined
    readonly routeSkipped?: string | undefined
    readonly replays?: number | undefined
  } | undefined
  /** Vision-plugin adapter state: whether our backend-chain head reached dsh-vision-router. */
  readonly visionRouter?: {
    readonly installed: boolean
    readonly route?: string | undefined
    readonly routeSkipped?: string | undefined
    readonly replays?: number | undefined
  } | undefined
  /** Timeline report budget adapter: what the official row actually carries. */
  /**
   * Compaction engine mounts, counted process-wide.
   *
   * A profile-patch replay reloads this row, which builds a fresh per-row ledger; only
   * a module-level count can show a writer that remounts the engine for a config that
   * did not change.
   */
  readonly compaction?: {
    readonly mounts: number
    readonly lastMountAt?: number | undefined
  } | undefined
  readonly timelineReport?: {
    readonly installed: boolean
    readonly maxTokens?: number | undefined
    readonly wanted?: number | undefined
    readonly routeSkipped?: string | undefined
    readonly replays?: number | undefined
  } | undefined
  /** Review-timeout adapter state: the write and the runtime reload behind it. */
  readonly reviewTimeout?: {
    readonly configuredMs?: number | undefined
    readonly applied: readonly string[]
    readonly hotApplied: readonly string[]
    readonly hot?: 'applied' | 'restart-required' | undefined
    readonly hotReason?: string | undefined
  } | undefined
}

export const CAPABILITIES_RPC_METHOD = 'plugin-rpc/model-switch'
export interface CapabilitiesSnapshot { readonly revision: number; readonly capabilities: RuntimeCapabilities }

/** Dispatch identity a Fetch-route RPC runs as; the Host passes it to handlers. */
type ConnectionPeer = Parameters<ConnectionRpcHandler>[3]

/**
 * Resolve the Peer a Fetch-route RPC dispatches as.
 *
 * The 0.2/0.3 `HostConnectionHandle` exposes the owner Peer as `browserPeer`;
 * Hosts built against the older connection API named the same dispatch
 * identity `operator`. Both are read structurally so either Host works, and
 * neither being present is tolerated: the endpoints below never read the
 * argument, so the route still registers instead of failing the row.
 *
 * @param connection - the Host `connection` service, whatever shape it has.
 * @returns the Host dispatch Peer, or undefined when the Host exposes none.
 */
function connectionPeerOf(connection: unknown): ConnectionPeer | undefined {
  if (connection === null || typeof connection !== 'object') return undefined
  const handle = connection as { readonly browserPeer?: ConnectionPeer; readonly operator?: ConnectionPeer }
  return handle.browserPeer ?? handle.operator
}

function statusResponse(status: 400 | 415 | 500): Response {
  return new Response(status === 415 ? 'Unsupported Media Type' : status === 500 ? 'Internal Server Error' : 'Bad Request', { status })
}

function binaryResponse(rpcId: string, result: ConnectionRpcHandlerResult): Response {
  const response = { type: 'server-response', rpcId, result }
  if (!result.ok) return Response.json(response)
  const { attachments, ...value } = result
  const envelope = { ...response, result: value }
  if (attachments === undefined || attachments.length === 0) return Response.json(envelope)
  const parts = new FormData()
  const attachmentMetadata = attachments.map((attachment, index) => {
    const part = `bytes-${index}`
    parts.set(part, new Blob([new Uint8Array(attachment.bytes)]))
    return { path: [...attachment.path], codec: 'bytes', part }
  })
  parts.set('metadata', JSON.stringify({ ...envelope, attachments: attachmentMetadata }))
  return new Response(parts)
}

async function handleFetchRpc(
  request: Request,
  handler: ConnectionRpcHandler,
  peer: ConnectionPeer | undefined,
): Promise<Response> {
  if (request.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase() !== 'application/json') return statusResponse(415)
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return statusResponse(400)
  }
  const parsed = clientRequestSchema.safeParse(body)
  if (!parsed.success || parsed.data.method !== CAPABILITIES_RPC_METHOD) return statusResponse(400)
  const wrapped = parsed.data.payload
  if (typeof wrapped !== 'object' || wrapped === null || Array.isArray(wrapped)) return statusResponse(400)
  if (Object.keys(wrapped).some(key => key !== 'endpoint' && key !== 'payload')) return statusResponse(400)
  const { endpoint, payload } = wrapped as { endpoint?: unknown; payload?: unknown }
  if (typeof endpoint !== 'string') return statusResponse(400)
  try {
    // The Host dispatch Peer is unread here; the assertion only carries its own
    // type through a 0.1.x Host that exposes neither `browserPeer` nor `operator`.
    const result = await handler(endpoint, payload, request.signal, peer as ConnectionPeer)
    return binaryResponse(parsed.data.rpcId, result)
  } catch {
    return statusResponse(500)
  }
}

/** Bounded long-poll on the existing registry; each caller owns and disposes its subscription. */
export function capabilitiesRpc(
  registry: ModelSwitchAdapterRegistry,
  snapshot: () => RuntimeCapabilities,
  lifetime: AbortSignal,
  catalog: () => ToolCatalogSnapshot = () => ({ tools: [], recommended: [...DEFAULT_READ_ONLY_TOOLS] }),
  /** Live Auto-reviewer counters (see `autoReviewStatus`), shown next to the allowlist. */
  status: () => ReviewStatus = () => ({ held: false, allowedCalls: 0, skippedReadOnly: 0 }),
  /** Group-switcher reads; absent leaves the endpoint unavailable. */
  groups?: (payload: unknown) => Promise<GroupSwitchView>,
  /** Applies a session's stored group to its live agent; absent leaves the endpoint unavailable. */
  switchGroup?: (payload: unknown) => Promise<GroupApplyResult>,
  /** Forgets a session's stored group; absent leaves the endpoint unavailable. */
  releaseGroup?: (payload: unknown) => Promise<GroupReleaseResult>,
  /** Plan-document pointer lookups; absent leaves the endpoint unavailable. */
  planEvent?: (payload: unknown) => Promise<PlanEventPointer>,
  /** Plan-document writes; absent leaves the endpoint unavailable. */
  planWrite?: (payload: unknown) => Promise<PlanDocumentWrite>,
): ConnectionRpcHandler {
  let revision = 0
  let previous: string | undefined
  const read = (): CapabilitiesSnapshot => {
    const capabilities = snapshot()
    // The registry is the only live input left on this payload, so its provider
    // set takes part in the signature: a registration or disposal must advance the
    // wire revision even when the frozen capabilities object is unchanged.
    const signature = JSON.stringify({ capabilities, providers: registry.list().map(entry => entry.provider) })
    if (previous !== undefined && signature !== previous) revision++
    previous = signature
    return { revision, capabilities }
  }
  return async (endpoint, payload, signal) => {
    if (endpoint === 'tools') {
      if (payload === null || typeof payload !== 'object' || Array.isArray(payload) || Object.keys(payload).length !== 0) {
        return { ok: false, error: { details: {}, code: 'invalid-request', message: 'Expected an empty payload' } }
      }
      return { ok: true, value: { ...catalog(), status: status() } }
    }
    if (endpoint === 'groups') {
      if (groups === undefined) return { ok: false, error: { details: {}, code: 'unsupported', message: 'Group switching is unavailable in this Host' } }
      return { ok: true, value: await groups(payload) }
    }
    if (endpoint === 'switch-group') {
      if (switchGroup === undefined) return { ok: false, error: { details: {}, code: 'unsupported', message: 'Group switching is unavailable in this Host' } }
      return { ok: true, value: await switchGroup(payload) }
    }
    if (endpoint === 'release-group') {
      if (releaseGroup === undefined) return { ok: false, error: { details: {}, code: 'unsupported', message: 'Group switching is unavailable in this Host' } }
      return { ok: true, value: await releaseGroup(payload) }
    }
    if (endpoint === 'plan-event') {
      if (planEvent === undefined) return { ok: false, error: { details: {}, code: 'unsupported', message: 'Plan documents are unavailable in this Host' } }
      return { ok: true, value: await planEvent(payload) }
    }
    if (endpoint === 'plan-write') {
      if (planWrite === undefined) return { ok: false, error: { details: {}, code: 'unsupported', message: 'Plan documents are unavailable in this Host' } }
      return { ok: true, value: await planWrite(payload) }
    }
    if (endpoint === 'diagnostics') return { ok: true, value: { compaction: compactionDiagnostics, presetBridge: presetBridgeDiagnostics, timelineReportRouting: timelineReportRoutingStatus, titleRouting: titleRoutingStatus, planReviewRetention: planReviewRetentionStatus } }
    if (endpoint !== 'capabilities') return { ok: false, error: { details: {}, code: 'unknown-endpoint', message: 'Unknown Model Switch endpoint' } }
    if (payload === null || typeof payload !== 'object' || Array.isArray(payload) || Object.keys(payload).some(key => key !== 'revision')) return { ok: false, error: { details: {}, code: 'invalid-request', message: 'Expected optional revision' } }
    const requested = (payload as { revision?: unknown }).revision
    if (requested !== undefined && (typeof requested !== 'number' || !Number.isSafeInteger(requested) || requested < 0)) return { ok: false, error: { details: {}, code: 'invalid-request', message: 'Invalid capabilities revision' } }
    if (requested === read().revision && !lifetime.aborted && !signal.aborted) await new Promise<void>(resolve => {
      const finish = (): void => { clearTimeout(timer); unsubscribe(); signal.removeEventListener('abort', finish); lifetime.removeEventListener('abort', finish); resolve() }
      const unsubscribe = registry.subscribe(finish)
      // Connection calls are unary, so bounded long-poll carries capability updates.
      const timer = setTimeout(finish, 20_000)
      signal.addEventListener('abort', finish, { once: true })
      lifetime.addEventListener('abort', finish, { once: true })
    })
    if (lifetime.aborted || signal.aborted) return { ok: false, error: { details: {}, code: 'cancelled', message: 'Capabilities subscription closed' } }
    return { ok: true, value: read() }
  }
}

export function installCapabilitiesRpc(
  ctx: Context,
  registry: ModelSwitchAdapterRegistry,
  snapshot: () => RuntimeCapabilities,
  groupProviders: GroupProviderRuntime,
): void {
  ctx.inject(['connection'], scope => scope.effect(() => {
    const lifetime = new AbortController()
    const handler = capabilitiesRpc(
      registry,
      snapshot,
      lifetime.signal,
      () => {
        const result = readToolCatalogResult(ctx, currentSettings(ctx)?.autoReviewAllowlist)
        return { tools: result.tools, recommended: [...DEFAULT_READ_ONLY_TOOLS], catalogView: result.view }
      },
      () => ({
        held: autoReviewStatus.held,
        allowedCalls: autoReviewStatus.allowedCalls,
        skippedReadOnly: autoReviewStatus.skippedReadOnly,
        skippedPtc: autoReviewStatus.skippedPtc,
        ptcBlockedInner: autoReviewStatus.ptcBlockedInner,
        ptcTrustResets: autoReviewStatus.ptcTrustResets,
        ptcState: ptcExemptionStatus.active ? 'active' : 'inactive',
        ptcReason: ptcExemptionStatus.reason,
        readOnlyFilter: readOnlyFilterStatus(ctx),
        automode: automodeCompatView(),
        primeMemory: {
          installed: primeMemoryCompatStatus.installed,
          route: primeMemoryCompatStatus.route,
          routeSkipped: primeMemoryCompatStatus.routeSkipped,
          replays: primeMemoryCompatStatus.replays,
          // Which session's group the one deployment-wide memory route follows;
          // absent until a dialog group switch named one.
          target: memoryRouteTargetOf() ?? null,
        },
        visionRouter: {
          installed: visionRouterCompatStatus.installed,
          route: visionRouterCompatStatus.route,
          routeSkipped: visionRouterCompatStatus.routeSkipped,
          replays: visionRouterCompatStatus.replays,
        },
        timelineReport: {
          installed: timelineReportConfigStatus.installed,
          maxTokens: timelineReportConfigStatus.maxTokens,
          wanted: timelineReportConfigStatus.wanted,
          routeSkipped: timelineReportConfigStatus.skipped,
          replays: timelineReportConfigStatus.replays,
        },
        // Which plane owns naming, auto review and timeline reports right now.
        // `missing` names the official tasks we could not see, which is how a
        // half-shipped auxiliary-model bundle shows up instead of a silent loss.
        auxiliaryModel: {
          state: auxiliaryDelegationStatus.state,
          override: auxiliaryDelegationStatus.override,
          tasks: auxiliaryDelegationStatus.tasks,
          missing: auxiliaryDelegationStatus.missing,
          migratedAt: auxiliaryDelegationStatus.migratedAt,
    hookAt: auxiliaryDelegationStatus.hookAt,
          migrationFailed: auxiliaryDelegationStatus.migrationFailed,
          probe: auxiliaryDelegationStatus.probe,
        },
        compaction: {
          wholeWindowPressure: snapshot().compactionWholeWindow === true,
          mounts: compactionMountTelemetry.mounts,
          ...(compactionMountTelemetry.lastMountAt === 0 ? {} : { lastMountAt: compactionMountTelemetry.lastMountAt }),
        },
        reviewTimeout: {
          configuredMs: reviewTimeoutStatus.configuredMs,
          applied: reviewTimeoutStatus.applied,
          hotApplied: reviewTimeoutStatus.hotApplied,
          hot: reviewTimeoutStatus.hot,
          hotReason: reviewTimeoutStatus.hotReason,
        },
        subagentDiscoveryHint: {
          installed: subagentDiscoveryHintStatus.installed,
          toolWrapped: subagentDiscoveryHintStatus.toolWrapped,
        },
      }),
      // Read-only: the client writes the session's group state through its own
      // revision-fenced settings form, so this side never mutates settings.
      async payload => {
        const settings = currentSettings(ctx)
        const view = await answerConfigGroupView(ctx, settings, groupProviders, payload)
        const effective = await effectiveContextForSession(ctx, settings, payload)
        return effective === undefined ? view : { ...view, effective }
      },
      // Applies that stored state to the live agent; settings stay client-owned.
      payload => answerSwitchGroup(ctx, currentSettings(ctx), groupProviders, payload),
      // The one settings write this side makes: a session that left its group
      // through the official model seat, where the client's snapshot can be older.
      payload => releaseStoredGroup(ctx, currentSettings(ctx), payload),
      // Read-only: it asks the session log where the reviewed plan was logged,
      // so the goal objective can point at a read the model can perform.
      payload => resolvePlanEvent(ctx, payload),
      // The write takes the text the card already holds, so arming a goal never
      // depends on locating that call in the log first.
      payload => writePlanFromClient(ctx, payload),
    )

/** Live Model Switch settings, when the host service is reachable. */
function currentSettings(ctx: Context): ModelSwitchSettings | undefined {
  try {
    return ctx.get('modelSwitch', false)?.currentSettings()
  } catch {
    return undefined
  }
}
    const dispose = scope.connection.fetch.register({
      path: '/api/plugin-rpc/model-switch',
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: request => handleFetchRpc(request, handler, connectionPeerOf(scope.connection)),
    })
    return async () => { lifetime.abort(); await dispose() }
  }, 'Model Switch: lifecycle-owned capability metadata'))
}
