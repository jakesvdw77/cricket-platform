import type { ScorerStrip } from '../api/scorerAssignmentApi'

// docs/specs/165 rule 19: the ONE reading of a card's Scorer strip, shared by the Matches card, the Team Selection card, the Select Team page
// and the match view so they cannot drift. 'Sam Scorer', 'Sam Scorer and 1 more'; an en dash when nobody. Ended assignments are included by
// the server, so a past match keeps its scorer.
export const NO_SCORER = '–'

export function scorerStripText(scorers: ScorerStrip[] | undefined): string {
  const list = scorers ?? []
  if (list.length === 0) return NO_SCORER
  const [first, ...rest] = list
  return rest.length === 0 ? first.name : `${first.name} and ${rest.length} more`
}
