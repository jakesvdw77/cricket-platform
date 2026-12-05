import type { ScorerMatchDto, ScorerSideDto } from '../../../api/scorerApi'
import { matchTitleText } from '../teamManager/utils/teamManagerFormat'

// docs/specs/165 (Match Scorer Hub view): small pure helpers for the scorer pages. No React.

// The Match Scorer console's base route (ScorerPage lives under it; kept here so pages need not import the shell).
export const SCORER_HOME = '/account/scorer'

export const ENDED_TEXT = 'Access closes a set number of hours after the match starts, or when the match is cancelled.'

// "Home v Away", from the sides' own home flag (the list carries the club's own side first, which is not always the home side).
export function sidesTitle(sides: ScorerSideDto[]): string {
  const home = sides.find((side) => side.home) ?? sides[0]
  const away = sides.find((side) => side !== home)
  return home && away ? matchTitleText(home.teamName, away.teamName) : (home?.teamName ?? '')
}

export const matchTitle = (match: Pick<ScorerMatchDto, 'sides'>): string => sidesTitle(match.sides)
