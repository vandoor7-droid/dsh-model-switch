/** Whether a main-model pick on the ordinary seat must drop this session's group state. */
import type { ConfigGroup, SessionGroupState } from './config-group.js'

export function shouldReleaseGroupOnPick(state: SessionGroupState | undefined, group: ConfigGroup | undefined, nextProvider: string): boolean {
  if (state === undefined || state.groupId === '') return false
  // A main-pinned group owns its twin route: picking an ordinary model leaves it.
  if (group !== undefined && group.main !== undefined) return true
  // Routes-only groups stay selected across model changes of the same supplier.
  // Switching supplier (homeProvider is what the session ran before entering the group) returns to default.
  const home = state.home?.provider ?? ''
  return home !== '' && nextProvider !== home
}
