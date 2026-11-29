import type { MyPoll } from '../../../../api/myPlayersApi'
import { openPollsByClose, pollPath } from '../pollsFormat'
import { clock, weekday } from '../tickerSources/sourceUtils'
import { withFromHome } from './homeTypes'
import type { HomeBuilder } from './homeTypes'

// docs/specs/162 rule 4: shown when the player has an open poll to answer; the poll that closes soonest is the headline.
const subject = (poll: MyPoll): string => (poll.homeName && poll.awayName ? `${poll.homeName} v ${poll.awayName}` : poll.teamName || poll.title)

export const pollsCard: HomeBuilder<MyPoll[]> = (polls, input) => {
  const open = openPollsByClose(polls, input.now)
  if (open.length === 0) return null
  const first = open[0]
  const close = first.scheduledCloseAt ? new Date(first.scheduledCloseAt) : null
  const closes = close && !Number.isNaN(close.getTime()) ? `Closes ${weekday(close)} ${clock(close)}` : null
  const more = open.length > 1 ? `${open.length - 1} more` : null
  const to = withFromHome(pollPath(input.playerKey, first.pollId))
  return {
    id: 'polls',
    kind: 'polls',
    tone: 'attention',
    kicker: 'Polls',
    chip: `${open.length} to answer`,
    headline: subject(first),
    detail: [closes, more].filter(Boolean).join(' · ') || undefined,
    accent: 'next',
    to,
    action: { label: 'Answer Now', to },
  }
}
