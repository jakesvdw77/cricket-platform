import { followingCard } from './followingCard'
import { invitationsCard } from './invitationsCard'
import { latestResultCard } from './latestResultCard'
import { nextMatchCard } from './nextMatchCard'
import { notificationsCard } from './notificationsCard'
import { pollsCard } from './pollsCard'
import { selectedCard } from './selectedCard'
import { scorerCard } from './scorerCard'
import { teamManagerCard } from './teamManagerCard'
import type { ScorerMatchSummaryDto } from '../../../../api/scorerApi'
import type { TeamManagerMatchSummaryDto } from '../../../../api/teamManagerApi'
import type { HomeBuilder, HomeCardKind, HomeCardTone, HomeCards, HomeInput, HomeSlot, HomeSource } from './homeTypes'

// docs/specs/162 rules 3 and 10: the fixed card order (attention first), each card hidden when it has nothing to say, a failing or loading
// read affecting that card only. A later card (photos, profile, form) is one builder and one entry here.
interface Entry {
  id: HomeCardKind
  tone: HomeCardTone
  // Picks the read the card builds from, and builds it.
  run: (input: HomeInput) => { source: HomeSource<unknown>; build: (input: HomeInput) => ReturnType<HomeBuilder<never>> }
}

function entry<T>(id: HomeCardKind, tone: HomeCardTone, pick: (input: HomeInput) => HomeSource<T>, builder: HomeBuilder<T>): Entry {
  return { id, tone, run: (input) => ({ source: pick(input), build: (given) => builder(pick(given).data as T, given) }) }
}

const NO_MANAGED: HomeSource<TeamManagerMatchSummaryDto[]> = { state: 'ready', data: [] }
const NO_FOLLOWS: HomeSource<number> = { state: 'ready', data: 0 }
const NO_SCORED: HomeSource<ScorerMatchSummaryDto[]> = { state: 'ready', data: [] }

export const HOME_REGISTRY: Entry[] = [
  entry('polls', 'attention', (input) => input.polls, pollsCard),
  entry('notifications', 'attention', (input) => input.notifications, notificationsCard),
  entry('invitations', 'attention', (input) => input.account, invitationsCard),
  entry('nextMatch', 'quiet', (input) => input.matches, nextMatchCard),
  entry('selected', 'quiet', (input) => input.matches, selectedCard),
  entry('teamManager', 'quiet', (input) => input.teamManager ?? NO_MANAGED, teamManagerCard),
  entry('scorer', 'quiet', (input) => input.scorer ?? NO_SCORED, scorerCard),
  entry('latestResult', 'quiet', (input) => input.results, latestResultCard),
  entry('following', 'quiet', (input) => input.follows ?? NO_FOLLOWS, followingCard),
]

export function buildHomeCards(input: HomeInput): HomeCards {
  const slots: HomeSlot[] = []
  for (const item of HOME_REGISTRY) {
    const { source, build } = item.run(input)
    if (source.state === 'ready') {
      const card = build(input)
      if (card) slots.push({ id: item.id, tone: item.tone, state: 'ready', card })
    } else if (item.id !== 'selected') {
      // Selected shares the matches read with Next Match: that card shows the loading or failed state, so this one just waits.
      slots.push({ id: item.id, tone: item.tone, state: source.state })
    }
  }
  const empty = slots.length === 0
  return { slots, empty, caughtUp: !empty && !slots.some((slot) => slot.tone === 'attention') }
}
