import type { MyMatchListDto, MyPoll } from '../../../../api/myPlayersApi'
import type { MyMessageDto } from '../../../../api/myMessageApi'
import type { MyResultRow } from '../../../../api/meResultsApi'
import type { ScorerMatchSummaryDto } from '../../../../api/scorerApi'
import type { TeamManagerMatchSummaryDto } from '../../../../api/teamManagerApi'
import type { TickerTone } from '../tickerTypes'

// docs/specs/162: the view-model of one Hub Home card. The builders are pure; a card is added with one builder and one entry in the registry
// (buildHomeCards.ts).
export type HomeCardKind = 'polls' | 'notifications' | 'invitations' | 'nextMatch' | 'selected' | 'latestResult' | 'teamManager' | 'scorer' | 'following'
// The kind label of each card (also on a card that is loading or failed).
export const HOME_KICKERS: Record<HomeCardKind, string> = {
  polls: 'Polls',
  notifications: 'Notifications',
  invitations: 'Invitations',
  nextMatch: 'Next Match',
  selected: 'Selected',
  latestResult: 'Latest Result',
  teamManager: 'Team Manager',
  scorer: 'Match Scorer',
  following: 'Following',
}
export type HomeCardTone = 'attention' | 'quiet'

export interface HomeCardAction {
  label: string
  to: string
}

export interface HomeCardModel {
  id: HomeCardKind
  tone: HomeCardTone
  kind: HomeCardKind
  // The small uppercase kind label (the text is Title Case, the card uppercases it).
  kicker: string
  // The chip at the right: a count or a state.
  chip?: string
  headline: string
  detail?: string
  // A second small line (the availability answer), shown as a quiet tag.
  note?: string
  // The Hub token that tints the chip (win, live, next, message, gold, info).
  accent: TickerTone
  // The whole card links here, always with ?from=home.
  to: string
  // At most one button inside the card.
  action?: HomeCardAction
}

// One read as a card sees it: still loading, failed (and nothing cached), or ready.
export interface HomeSource<T> {
  state: 'pending' | 'error' | 'ready'
  data?: T
}

export interface NotificationsData {
  unreadCount: number
  // The Recent list (first page), read only when something is unread.
  recent: MyMessageDto[]
}

export interface AccountPendingData {
  invitations: number
  requests: number
}

export interface HomeInput {
  playerKey: string
  firstName: string
  now: Date
  // The last visit on this device (an ISO instant), or null.
  anchor: string | null
  polls: HomeSource<MyPoll[]>
  notifications: HomeSource<NotificationsData>
  account: HomeSource<AccountPendingData>
  matches: HomeSource<MyMatchListDto>
  results: HomeSource<MyResultRow[]>
  // docs/specs/164: the matches this person manages. Absent (or ready and empty) for everyone who is not a team manager: no card, no loading state.
  teamManager?: HomeSource<TeamManagerMatchSummaryDto[]>
  // docs/specs/165: the matches this person is Match Scorer of, the same rule.
  scorer?: HomeSource<ScorerMatchSummaryDto[]>
  // docs/specs/171: how many players this person follows. Absent (or zero, or a pending or failed read): no card, no loading state.
  follows?: HomeSource<number>
}

// A builder returns the card, or null when the card has nothing to say. It only runs on a ready source.
export type HomeBuilder<T> = (data: T, input: HomeInput) => HomeCardModel | null

export interface HomeSlot {
  id: HomeCardKind
  tone: HomeCardTone
  state: 'pending' | 'error' | 'ready'
  card?: HomeCardModel
}

export interface HomeCards {
  slots: HomeSlot[]
  // No attention card is showing (none ready, pending or failed) and something else is.
  caughtUp: boolean
  // Nothing at all to show.
  empty: boolean
}

// Every Home link carries ?from=home (before any #hash) so the page it opens says "Back to Home".
export function withFromHome(path: string): string {
  const hash = path.indexOf('#')
  const base = hash >= 0 ? path.slice(0, hash) : path
  const tail = hash >= 0 ? path.slice(hash) : ''
  return `${base}${base.includes('?') ? '&' : '?'}from=home${tail}`
}
