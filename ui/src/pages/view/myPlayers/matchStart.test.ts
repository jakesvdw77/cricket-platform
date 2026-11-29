import { describe, expect, it } from 'vitest'
import { NOW } from '../../../test/tickerFixtures'
import { summary } from '../../../test/hubMatchFixtures'
import { nextUpcomingMatch, startOf } from './matchStart'

// docs/specs/162: the start of a match and the player's next one, shared by the ticker and the Home Next Match card.
describe('startOf', () => {
  it('is the date and time for a timed match', () => {
    const when = startOf(summary({ date: '2026-11-14', time: '09:30' }))
    expect(when?.timed).toBe(true)
    expect(when?.start).toEqual(new Date(2026, 10, 14, 9, 30))
  })

  it('is the end of the day, untimed, when no time is set', () => {
    const when = startOf(summary({ date: '2026-11-14', time: null }))
    expect(when?.timed).toBe(false)
    expect(when?.start).toEqual(new Date(2026, 10, 14, 23, 59, 59))
  })

  it('is null for a date that cannot be read', () => {
    expect(startOf(summary({ date: 'soon' }))).toBeNull()
  })
})

describe('nextUpcomingMatch', () => {
  it('picks the earliest upcoming match of the player that has not started', () => {
    const rows = [summary({ matchId: 'b', date: '2026-11-21' }), summary({ matchId: 'a', date: '2026-11-14' })]
    expect(nextUpcomingMatch(rows, NOW)?.row.matchId).toBe('a')
  })

  it('skips a live match, a started or past one and a match that is not the player\'s', () => {
    const rows = [
      summary({ matchId: 'live', phase: 'LIVE', date: '2026-11-14' }),
      summary({ matchId: 'past', date: '2026-11-07', time: '09:00' }),
      summary({ matchId: 'other', date: '2026-11-08', mine: false }),
      summary({ matchId: 'ok', date: '2026-11-28' }),
    ]
    expect(nextUpcomingMatch(rows, NOW)?.row.matchId).toBe('ok')
  })

  it('has no seven day window', () => {
    expect(nextUpcomingMatch([summary({ matchId: 'far', date: '2027-03-01' })], NOW)?.row.matchId).toBe('far')
  })

  it('is null with nothing to pick', () => {
    expect(nextUpcomingMatch([], NOW)).toBeNull()
    expect(nextUpcomingMatch(undefined, NOW)).toBeNull()
  })
})
