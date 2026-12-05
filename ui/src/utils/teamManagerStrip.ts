import type { TeamManagerStrip } from '../api/teamManagerAssignmentApi'

// docs/specs/164: the ONE reading of a card's Team Manager strip, shared by the Matches card, the Team Selection card and the Select
// Team page so they cannot drift. 'Armand Joubert', 'Armand Joubert and 1 more', 'Armand Joubert (On The Day)'; an en dash when nobody.
export const NO_TEAM_MANAGER = '–'

// teamIds limits the list to those teams' managers (one side of a match); omit it to read every manager.
export function teamManagerStripText(managers: TeamManagerStrip[] | undefined, teamIds?: string | string[]): string {
  const wanted = teamIds === undefined ? null : Array.isArray(teamIds) ? teamIds : [teamIds]
  const list = (managers ?? []).filter((manager) => wanted === null || wanted.includes(manager.teamId))
  if (list.length === 0) return NO_TEAM_MANAGER
  const [first, ...rest] = list
  const name = first.kind === 'MATCH' ? `${first.name} (On The Day)` : first.name
  return rest.length === 0 ? name : `${name} and ${rest.length} more`
}
