import type { TeamManagerMatchSummaryDto } from '../../../../api/teamManagerApi'
import { timeLabel } from '../leagueFormat'
import { countdownLabel, dayLabel } from '../matchFormat'
import { matchTitleText } from '../../teamManager/utils/teamManagerFormat'
import { withFromHome } from './homeTypes'
import type { HomeBuilder, HomeCardModel, HomeInput } from './homeTypes'

// docs/specs/164: for a person who also manages a team, the next match they manage (today's counts, a recent one does not), linking to the Team
// Manager match page. A person who manages nothing has no data and so no card.
const stamp = (row: TeamManagerMatchSummaryDto) => `${row.date.slice(0, 10)}T${timeLabel(row.time) || '00:00'}`

export function nextManagedMatch(rows: TeamManagerMatchSummaryDto[] | undefined): TeamManagerMatchSummaryDto | null {
  const open = (rows ?? []).filter((row) => row.phase === 'UPCOMING' || row.phase === 'LIVE')
  return open.sort((a, b) => stamp(a).localeCompare(stamp(b)))[0] ?? null
}

export const teamManagerCard: HomeBuilder<TeamManagerMatchSummaryDto[]> = (rows, input: HomeInput): HomeCardModel | null => {
  const next = nextManagedMatch(rows)
  if (!next) return null
  return {
    id: 'teamManager',
    kind: 'teamManager',
    tone: 'quiet',
    kicker: 'Team Manager',
    chip: next.phase === 'LIVE' ? 'Live' : countdownLabel(next.date, input.now) || undefined,
    headline: matchTitleText(next.home.name, next.away.name),
    detail: [[dayLabel(next.date), timeLabel(next.time)].filter(Boolean).join(', '), next.venue].filter(Boolean).join(' · '),
    note: next.announced ? 'Team announced' : 'Team not announced yet',
    accent: 'info',
    to: withFromHome(`/account/team-manager/matches/${next.matchId}`),
  }
}
