import type { MyMessageDto } from '../api/myMessageApi'
import type { HomeInput, HomeSource } from '../pages/view/myPlayers/homeCards/homeTypes'
import { NOW, pollRow, resultRow } from './tickerFixtures'
import { matchList, summary } from './hubMatchFixtures'

// docs/specs/162: fixtures for the Home card builder tests. NOW is Saturday 7 November 2026, 12:00 local.
export const ready = <T,>(data: T): HomeSource<T> => ({ state: 'ready', data })
export const PENDING: HomeSource<never> = { state: 'pending' }
export const FAILED: HomeSource<never> = { state: 'error' }

export const message = (overrides: Partial<MyMessageDto> = {}): MyMessageDto => ({
  id: 'm1',
  subject: 'Nets moved to Thursday',
  body: 'See you there.',
  audienceLabel: 'Under 14',
  sentAt: '2026-11-05T09:00:00.000Z',
  read: false,
  ...overrides,
})

// A player who has nothing at all: every source ready and empty.
export const emptyInput = (overrides: Partial<HomeInput> = {}): HomeInput => ({
  playerKey: 'k1',
  firstName: 'Sam',
  now: NOW,
  anchor: null,
  polls: ready([]),
  notifications: ready({ unreadCount: 0, recent: [] }),
  account: ready({ invitations: 0, requests: 0 }),
  matches: ready(matchList()),
  results: ready([]),
  ...overrides,
})

// Every card has something to say.
export const fullInput = (overrides: Partial<HomeInput> = {}): HomeInput =>
  emptyInput({
    polls: ready([pollRow()]),
    notifications: ready({ unreadCount: 2, recent: [message()] }),
    account: ready({ invitations: 1, requests: 0 }),
    matches: ready(
      matchList({
        upcoming: [
          summary({ matchId: 'n1', date: '2026-11-14', time: '09:00', home: { name: 'Villagers' }, away: { name: 'Eagles' }, venue: 'Main Oval', selection: 'SELECTED', availability: { answer: 'AVAILABLE', pollId: 'p1', pollOpen: true } }),
        ],
      }),
    ),
    results: ready([resultRow()]),
    ...overrides,
  })
