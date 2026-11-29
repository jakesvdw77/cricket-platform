import type { MyMatchListDto, MyMatchSummaryDto } from '../../../../api/myPlayersApi'
import { timeLabel } from '../leagueFormat'
import { countdownLabel, dayLabel, matchPath } from '../matchFormat'
import { nextUpcomingMatch } from '../matchStart'
import type { MatchStart } from '../matchStart'
import { TICKER_COUNTDOWN_HOURS } from '../tickerConfig'
import { HOUR_MS, spanText, weekday } from '../tickerSources/sourceUtils'
import { pollPath } from '../pollsFormat'
import { withFromHome } from './homeTypes'
import type { HomeBuilder, HomeCardModel, HomeInput } from './homeTypes'

// docs/specs/162 rule 7: the player's next upcoming match with a countdown (as the ticker words it), the teams, date, time, venue and the
// player's availability answer, with an Answer button while a poll is open and unanswered.
export function countdownText(row: MyMatchSummaryDto, when: MatchStart, now: Date): string {
  const ahead = when.start.getTime() - now.getTime()
  if (when.timed && ahead < TICKER_COUNTDOWN_HOURS * HOUR_MS) return `starts in ${spanText(ahead)}`
  return countdownLabel(row.date, now) || `on ${weekday(when.start)}`
}

export function availabilityNote(row: MyMatchSummaryDto, firstName: string): string | undefined {
  const availability = row.availability
  if (!availability) return undefined
  if (availability.answer === 'AVAILABLE') return `${firstName} is available`
  if (availability.answer === 'UNAVAILABLE') return `${firstName} is unavailable`
  if (availability.answer === 'UNSURE') return `${firstName} is unsure`
  return 'No answer yet'
}

export const nextMatchCard: HomeBuilder<MyMatchListDto> = (matches, input: HomeInput): HomeCardModel | null => {
  const next = nextUpcomingMatch(matches.upcoming, input.now)
  if (!next) return null
  const { row, when } = next
  const time = timeLabel(row.time)
  const availability = row.availability
  const unanswered = Boolean(availability && availability.pollOpen && !availability.answer)
  return {
    id: 'nextMatch',
    kind: 'nextMatch',
    tone: 'quiet',
    kicker: 'Next Match',
    chip: countdownText(row, when, input.now),
    headline: `${row.home.name} v ${row.away.name}`,
    detail: [[dayLabel(row.date), time].filter(Boolean).join(', '), row.venue].filter(Boolean).join(' · '),
    note: availabilityNote(row, input.firstName),
    accent: 'next',
    to: withFromHome(matchPath(input.playerKey, row.matchId)),
    action: unanswered && availability ? { label: 'Answer', to: withFromHome(pollPath(input.playerKey, availability.pollId)) } : undefined,
  }
}
