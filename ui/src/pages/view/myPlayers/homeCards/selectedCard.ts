import type { MyMatchListDto, MyMatchSelection } from '../../../../api/myPlayersApi'
import { dayLabel, matchPath } from '../matchFormat'
import { nextUpcomingMatch } from '../matchStart'
import { withFromHome } from './homeTypes'
import type { HomeBuilder } from './homeTypes'

// docs/specs/162 rule 8: only for the next match and only once its team is announced. Calm wording, no red for "not selected".
export function selectionHeadline(selection: MyMatchSelection, firstName: string): string | null {
  if (selection === 'SELECTED') return `${firstName} is in the XI`
  if (selection === 'SELECTED_TWELFTH') return `${firstName} is 12th man`
  if (selection === 'NOT_SELECTED') return `${firstName} is not in the team this time`
  return null
}

export const selectedCard: HomeBuilder<MyMatchListDto> = (matches, input) => {
  const next = nextUpcomingMatch(matches.upcoming, input.now)
  if (!next) return null
  const headline = selectionHeadline(next.row.selection, input.firstName)
  if (!headline) return null
  const picked = next.row.selection === 'SELECTED' || next.row.selection === 'SELECTED_TWELFTH'
  return {
    id: 'selected',
    kind: 'selected',
    tone: 'quiet',
    kicker: 'Selected',
    chip: 'Team announced',
    headline,
    detail: `${next.row.home.name} v ${next.row.away.name}, ${dayLabel(next.row.date)}`,
    accent: picked ? 'win' : 'info',
    to: withFromHome(matchPath(input.playerKey, next.row.matchId)),
  }
}
