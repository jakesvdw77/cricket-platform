import type { MyPoll } from '../../../api/myPlayersApi'

// docs/specs/162: the open-poll helpers the scoreboard ticker (tickerSources/pollsSource.ts) and the Hub Home Polls card share.
// Pure; no React.

// The held player's own answer is the only answer read: a squad poll is answered by one answer, a group poll by one per open window.
function answered(poll: MyPoll): boolean {
  if (poll.kind === 'GROUP') return poll.answers.length >= Math.max(1, poll.windows.filter((window) => window.open).length)
  return poll.answers.length > 0
}

// Where a poll is answered: Polls, Availability, on that poll.
export const pollPath = (playerKey: string, pollId: string): string => `/account/players/${playerKey}/polls/availability#poll-${pollId}`

// The polls the player has not answered and that have not closed, the soonest to close first; a poll with no close time sorts last.
export function openPollsByClose(polls: MyPoll[] | undefined, now: Date): MyPoll[] {
  const entries = (polls ?? [])
    .filter((poll) => !answered(poll))
    .map((poll) => ({ poll, close: poll.scheduledCloseAt ? new Date(poll.scheduledCloseAt).getTime() : Number.NaN }))
    .filter(({ close }) => Number.isNaN(close) || close > now.getTime())
  return entries
    .sort((a, b) => (Number.isNaN(a.close) ? 1 : 0) - (Number.isNaN(b.close) ? 1 : 0) || (Number.isNaN(a.close) ? 0 : a.close - b.close))
    .map(({ poll }) => poll)
}
