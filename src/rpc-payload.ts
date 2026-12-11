/**
 * Small readers for the untrusted JSON payloads that arrive on this plugin's own
 * RPC endpoints.
 *
 * An endpoint handler must never throw on a malformed body and never read an
 * unknown field as a value: every helper answers a neutral default for anything
 * that is not the expected shape, so a bad request becomes an empty answer
 * instead of a 500.
 *
 * @module
 */

/** A trimmed string, or '' for anything else. */
export function textOf(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** A plain record view of an untrusted payload, or undefined for arrays, null and primitives. */
export function recordOf(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined
}

/**
 * Read one optional service without throwing on a context that lacks it.
 *
 * Callers pass the service name as a plain string and get the live service back,
 * which keeps every optional read a one-liner instead of a try around ctx.get.
 * @param ctx - the row's context.
 * @param name - the service name.
 * @returns the service, or undefined when it is absent or unreadable.
 */
export function optionalService<T>(ctx: unknown, name: string): T | undefined {
  if (ctx === null || typeof ctx !== 'object') return undefined
  try {
    const get = (ctx as { get?: (key: string, strict: boolean) => unknown }).get
    if (typeof get !== 'function') return undefined
    return get.call(ctx, name, false) as T | undefined
  } catch {
    return undefined
  }
}
