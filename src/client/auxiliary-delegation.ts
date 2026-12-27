/**
 * Which plane owns naming, auto review and timeline reports.
 *
 * On a Host that ships the official `ctx.auxiliaryModel` service those three
 * capabilities belong to the official plane, this plugin's own rows withdraw, and
 * their settings cards would offer a route nothing reads. The Host answers that
 * question on its `capabilities` endpoint (`auxiliaryDelegation`), which is
 * addressable over the same origin — the client has to ask even when its own RPC
 * connection is not wired yet. The `tools` answer used to carry a `status` block
 * too, so that shape stays readable for a Host that only reports it there.
 *
 * @module
 */

/** What the Host says about its auxiliary-model plane. */
export interface AuxiliaryDelegationStatus {
  /** `official` when the Host's own service owns the tasks; `plugin` when this row does. */
  readonly state?: 'official' | 'plugin'
  /** Set when the official plane exists but the migration did not settle. */
  readonly migrationFailed?: boolean
  readonly compactionWholeWindow?: boolean
}

/** Endpoint the Host serves the plugin's own RPC on. */
export const AUXILIARY_DELEGATION_PATH = '/api/plugin-rpc/model-switch'

/** How many reads one mount may spend before the baked-in default stands. */
export const AUXILIARY_DELEGATION_ATTEMPTS = 4

/** Delay between two reads; a Host torn down and rebuilt answers on a later attempt. */
export const AUXILIARY_DELEGATION_RETRY_MS = 1_500

/**
 * Read the plane owner out of one `tools` answer.
 * @param value - the RPC value, untrusted.
 * @returns the decoded status, or undefined when the answer carries none.
 */
export function decodeAuxiliaryDelegation(value: unknown): AuxiliaryDelegationStatus | undefined {
  const plane = planeOf(value)
  if (plane === undefined) return undefined
  const state = (plane as { state?: unknown }).state
  const migrationFailed = (plane as { migrationFailed?: unknown }).migrationFailed
  const wholeWindow = (value as { capabilities?: { compactionWholeWindow?: unknown } })?.capabilities?.compactionWholeWindow
  const decoded: AuxiliaryDelegationStatus = {
    ...(typeof wholeWindow === 'boolean' ? { compactionWholeWindow: wholeWindow } : {}),
    ...(state === 'official' || state === 'plugin' ? { state } : {}),
    ...(migrationFailed === true ? { migrationFailed: true } : {}),
  }
  return decoded.state === undefined && decoded.migrationFailed === undefined && decoded.compactionWholeWindow === undefined ? undefined : decoded
}

/**
 * Locate the plane report inside one RPC value.
 *
 * The authoritative place is `capabilities.auxiliaryDelegation`: that is what the
 * 0.24.6 Host serves under that endpoint. A Host that only reports it below
 * `status.auxiliaryModel` stays readable, so an older answer is not mistaken for
 * "no plane at all".
 * @param value - the RPC value, untrusted.
 * @returns the plane object, or undefined when the answer carries none.
 */
function planeOf(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return undefined
  const capabilities = (value as { capabilities?: unknown }).capabilities
  if (capabilities !== null && typeof capabilities === 'object') {
    const plane = (capabilities as { auxiliaryDelegation?: unknown }).auxiliaryDelegation
    if (plane !== null && typeof plane === 'object') return plane
  }
  const status = (value as { status?: unknown }).status
  if (status !== null && typeof status === 'object') {
    const plane = (status as { auxiliaryModel?: unknown }).auxiliaryModel
    if (plane !== null && typeof plane === 'object') return plane
  }
  return undefined
}

/** One read's dependencies, injected so a test never touches the network. */
export interface AuxiliaryDelegationRequest {
  readonly signal?: AbortSignal
  /** Fetch implementation; the browser default in production. */
  readonly fetch?: typeof fetch
}

/**
 * Read the plane owner once over the same-origin RPC.
 *
 * A refused or unparsable answer is `undefined`, never a thrown error: the caller
 * keeps its baked-in default, which is what an unreachable Host deserves.
 * @param request - the abort signal and fetch implementation to use.
 * @returns the decoded status, or undefined when the read produced none.
 */
/** One read's outcome, including whether the Host answered at all. */
export interface AuxiliaryDelegationRead {
  /** The decoded status, when the answer carried one. */
  readonly status?: AuxiliaryDelegationStatus
  /** False when the request itself never completed: nothing is listening there. */
  readonly reachable: boolean
}

export async function readAuxiliaryDelegationOnce(request: AuxiliaryDelegationRequest = {}): Promise<AuxiliaryDelegationRead> {
  const fetchImpl = request.fetch ?? (typeof fetch === 'function' ? fetch : undefined)
  if (fetchImpl === undefined) return { reachable: false }
  try {
    const response = await fetchImpl(AUXILIARY_DELEGATION_PATH, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ endpoint: 'capabilities', payload: {} }),
      ...(request.signal === undefined ? {} : { signal: request.signal }),
    })
    if (!response.ok) return { reachable: true }
    const body = await response.json() as { ok?: unknown; value?: unknown } | undefined
    if (body?.ok !== true) return { reachable: true }
    const status = decodeAuxiliaryDelegation(body.value)
    return status === undefined ? { reachable: true } : { reachable: true, status }
  } catch {
    return { reachable: false }
  }
}

/**
 * Read the plane owner, retrying a Host that is still coming up.
 *
 * The settings page can mount before the Host finished composing this plugin, and
 * a single read then answers nothing at all — which would leave the three
 * delegated cards visible on a Host where they offer a setting nothing reads.
 * @param options - attempts, delay, and the read's own dependencies.
 * @returns the first decoded status, or undefined when every attempt failed.
 */
export async function probeAuxiliaryDelegation(options: {
  readonly attempts?: number
  readonly delayMs?: number
  readonly signal?: AbortSignal
  readonly fetch?: typeof fetch
  /** Wait between attempts; injected so a test does not sleep. */
  readonly wait?: (ms: number, signal?: AbortSignal) => Promise<void>
} = {}): Promise<AuxiliaryDelegationStatus | undefined> {
  const attempts = options.attempts ?? AUXILIARY_DELEGATION_ATTEMPTS
  const delayMs = options.delayMs ?? AUXILIARY_DELEGATION_RETRY_MS
  const wait = options.wait ?? defaultWait
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (options.signal?.aborted === true) return undefined
    const read = await readAuxiliaryDelegationOnce({
      ...(options.signal === undefined ? {} : { signal: options.signal }),
      ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
    })
    if (read.status !== undefined) return read.status
    // Retrying is for a Host that is still composing, which ANSWERS (with a 404 or
    // an empty payload) rather than refusing the connection. Nothing listening is
    // final: retrying there only repeated the same failure, four times per mount.
    if (!read.reachable) return undefined
    if (attempt + 1 >= attempts) break
    await wait(delayMs, options.signal)
  }
  return undefined
}

/**
 * Sleep, but stop the moment the caller aborts.
 * @param ms - how long to wait.
 * @param signal - the caller's abort signal.
 * @returns a promise that settles either way.
 */
function defaultWait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise<void>(resolve => {
    if (signal?.aborted === true) { resolve(); return }
    const timer = setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve() }, ms)
    const onAbort = (): void => { clearTimeout(timer); resolve() }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}