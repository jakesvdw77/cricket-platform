import type { ScorerMatchSummaryDto } from '../../../../api/scorerApi'
import { timeLabel } from '../leagueFormat'
import { countdownLabel, dayLabel } from '../matchFormat'
import { matchTitleText } from '../../teamManager/utils/teamManagerFormat'
import { withFromHome } from './homeTypes'
import type { HomeBuilder, HomeCardModel, HomeInput } from './homeTypes'

// docs/specs/165: for a person who is also a Match Scorer, the next match they set up (today's counts, a recent one does not), linking to the
// Scorer match page. A person who scores nothing has no data and so no card.
const stamp = (row: ScorerMatchSummaryDto) => `${row.date.slice(0, 10)}T${timeLabel(row.time) || '00:00'}`

export function nextScorerMatch(rows: ScorerMatchSummaryDto[] | undefined): ScorerMatchSummaryDto | null {
  const open = (rows ?? []).filter((row) => row.phase === 'UPCOMING' || row.phase === 'LIVE')
  return open.sort((a, b) => stamp(a).localeCompare(stamp(b)))[0] ?? null
}

export const scorerCard: HomeBuilder<ScorerMatchSummaryDto[]> = (rows, input: HomeInput): HomeCardModel | null => {
  const next = nextScorerMatch(rows)
  if (!next) return null
  return {
    id: 'scorer',
    kind: 'scorer',
    tone: 'quiet',
    kicker: 'Match Scorer',
    chip: next.phase === 'LIVE' ? 'Live' : countdownLabel(next.date, input.now) || undefined,
    headline: matchTitleText(next.home.name, next.away.name),
    detail: [[dayLabel(next.date), timeLabel(next.time)].filter(Boolean).join(', '), next.venue].filter(Boolean).join(' · '),
    accent: 'info',
    to: withFromHome(`/account/scorer/matches/${next.matchId}`),
  }
}
