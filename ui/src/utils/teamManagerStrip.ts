import type { TeamManagerStrip } from '../api/teamManagerAssignmentApi'

// docs/specs/164: the ONE reading of a card's Team Manager strip, shared by the Matches card, the Team Selection card and the Select
// Team page so they cannot drift. 'Armand Joubert', 'Armand Joubert and 1 more', 'Armand Joubert (On The Day)'; '-' when nobody.
export const NO_TEAM_MANAGER = '–'

export function teamManagerStripText(managers: TeamManagerStrip[] | undefined): string {
  const list = managers ?? []
  if (list.length === 0) return NO_TEAM_MANAGER
  const [first, ...rest] = list
  const name = first.kind === 'MATCH' ? `${first.name} (On The Day)` : first.name
  return rest.length === 0 ? name : `${name} and ${rest.length} more`
}
