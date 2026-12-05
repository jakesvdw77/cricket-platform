import type { ScorerStrip } from '../api/scorerAssignmentApi'

// docs/specs/165 rule 19: the ONE reading of a card's Scorer strip, shared by the Matches card, the Team Selection card, the Select Team page
// and the match view so they cannot drift. 'Sam Scorer', 'Sam Scorer, Pat Scorer' (every scorer is named); an en dash when nobody. Ended assignments are included by
// the server, so a past match keeps its scorer.
export const NO_SCORER = '–'

export function scorerStripText(scorers: ScorerStrip[] | undefined): string {
  const list = scorers ?? []
  if (list.length === 0) return NO_SCORER
  return list.map((scorer) => scorer.name).join(', ')
}

// The strip's label says Scorers when the match has more than one, so a second assignment is never hidden behind one name.
export function scorerStripLabel(scorers: ScorerStrip[] | undefined): string {
  return (scorers?.length ?? 0) > 1 ? 'Scorers' : 'Scorer'
}
