/** Bounded metadata-only observations for session-title routing. */

export type TitleRoutingOutcome = 'routed' | 'same-route' | 'followed-session' | 'failed' | 'no-route'

export interface TitleRoutingEntry {
  readonly at: string
  readonly sessionId: string | null
  readonly main: { readonly provider: string; readonly model: string }
  readonly source: 'group' | 'deployment' | 'policy' | 'session' | 'none'
  readonly groupId?: string
  readonly to?: { readonly provider: string; readonly model: string }
  readonly outcome: TitleRoutingOutcome
  readonly detail?: string
}

export const TITLE_ROUTING_HISTORY_LIMIT = 16

export const titleRoutingStatus = {
  active: false,
  observed: 0,
  routed: 0,
  failed: 0,
  last: [] as TitleRoutingEntry[],
}

export function resetTitleRoutingStatus(): void {
  titleRoutingStatus.active = false
  titleRoutingStatus.observed = 0
  titleRoutingStatus.routed = 0
  titleRoutingStatus.failed = 0
  titleRoutingStatus.last = []
}

export function recordTitleRoute(entry: Omit<TitleRoutingEntry, 'at'>): void {
  titleRoutingStatus.observed += 1
  if (entry.outcome === 'routed') titleRoutingStatus.routed += 1
  if (entry.outcome === 'failed' || entry.outcome === 'no-route') titleRoutingStatus.failed += 1
  titleRoutingStatus.last.push({
    at: new Date().toISOString(),
    ...entry,
    ...(entry.detail === undefined ? {} : { detail: entry.detail.slice(0, 240) }),
  })
  if (titleRoutingStatus.last.length > TITLE_ROUTING_HISTORY_LIMIT) {
    titleRoutingStatus.last.splice(0, titleRoutingStatus.last.length - TITLE_ROUTING_HISTORY_LIMIT)
  }
}
