/**
 * Session → configuration-group pins, in a module the browser can import.
 *
 * These helpers used to live in `host-settings.ts`, whose top-level
 * `@deepseek-ai/schemastery` import is host-only. A client module importing that
 * file made the whole client bundle require schemastery, and the DSH web boot
 * then failed with `require("@deepseek-ai/schemastery") missed the module table`
 * — the plugin's client half never loaded, so no slot registered at all.
 *
 * Keep this module free of host-only dependencies: type imports are allowed,
 * value imports of `host-settings.ts` are not.
 *
 * @module
 */

/** How many session pins one settings file keeps. */
export const SESSION_GROUP_PIN_LIMIT = 256

/** Stored form of one session's pin. */
export interface SessionGroupPinEntry {
  session: string
  provider: string
  groupId: string
}

/** One session's pinned group, as the resolvers read it. */
export interface SessionGroupPin {
  readonly provider: string
  readonly groupId: string
}

/**
 * Strip raw session pins to well-formed entries; never throws.
 *
 * A blank session, provider or group id is dropped rather than stored: a pin
 * with no group is indistinguishable from 'no pin', and keeping it would leak
 * junk into the settings file on every switch.
 * @param raw - the volatile `sessionGroupPins` array.
 * @returns session id → pin; empty when nothing usable is stored.
 */
export function normalizeSessionGroupPins(raw: unknown): Readonly<Record<string, SessionGroupPin>> {
  const pins: Record<string, SessionGroupPin> = {}
  if (!Array.isArray(raw)) return pins
  for (const entry of raw) {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) continue
    const record = entry as Record<string, unknown>
    const session = typeof record['session'] === 'string' ? record['session'].trim() : ''
    const provider = typeof record['provider'] === 'string' ? record['provider'].trim() : ''
    const groupId = typeof record['groupId'] === 'string' ? record['groupId'].trim() : ''
    if (session === '' || provider === '' || groupId === '') continue
    Object.defineProperty(pins, session, { value: { provider, groupId }, enumerable: true, writable: true, configurable: true })
  }
  return pins
}

/**
 * One session's pin list with that session replaced, or cleared when the group is blank.
 *
 * A blank group id is the provider's default group, and pinning it explicitly
 * would be indistinguishable from having no pin — so clearing writes an absent
 * entry rather than a `groupId: ''` one.
 * @param raw - the volatile `sessionGroupPins` array.
 * @param session - the session being switched.
 * @param provider - the provider the session runs.
 * @param groupId - the selected group; blank removes the pin.
 * @returns the complete entry list, unrelated sessions untouched.
 */
export function withSessionGroupPin(
  raw: unknown,
  session: string,
  provider: string,
  groupId: string,
): readonly SessionGroupPinEntry[] {
  const kept: SessionGroupPinEntry[] = []
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) continue
      const record = entry as Record<string, unknown>
      const id = typeof record['session'] === 'string' ? record['session'].trim() : ''
      if (id === '' || id === session) continue
      const owner = typeof record['provider'] === 'string' ? record['provider'].trim() : ''
      const group = typeof record['groupId'] === 'string' ? record['groupId'].trim() : ''
      if (owner === '' || group === '') continue
      kept.push({ session: id, provider: owner, groupId: group })
    }
  }
  const trimmedProvider = provider.trim()
  const trimmedGroup = groupId.trim()
  if (session.trim() !== '' && trimmedProvider !== '' && trimmedGroup !== '') {
    kept.push({ session: session.trim(), provider: trimmedProvider, groupId: trimmedGroup })
  }
  // A pin outlives the session it names, so an unbounded list would grow with
  // every deleted session. The newest entries are the ones a switch can still
  // affect, so the oldest are the ones to drop.
  return kept.length > SESSION_GROUP_PIN_LIMIT ? kept.slice(-SESSION_GROUP_PIN_LIMIT) : kept
}
