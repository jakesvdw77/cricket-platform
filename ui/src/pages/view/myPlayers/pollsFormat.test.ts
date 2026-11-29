import { describe, expect, it } from 'vitest'
import { NOW, pollRow } from '../../../test/tickerFixtures'
import { openPollsByClose, pollPath } from './pollsFormat'

// docs/specs/162: the open-poll helper the ticker and the Home Polls card share. NOW is Saturday 7 November 2026, 12:00 local.
const at = (day: number, hour: number) => new Date(2026, 10, day, hour).toISOString()
const ids = (polls: ReturnType<typeof openPollsByClose>) => polls.map((poll) => poll.pollId)

describe('pollPath', () => {
  it('opens Polls, Availability, on that poll', () => {
    expect(pollPath('k1', 'p9')).toBe('/account/players/k1/polls/availability#poll-p9')
  })
})

describe('openPollsByClose', () => {
  it('sorts the soonest close first and a poll with no close time last', () => {
    const polls = [pollRow({ pollId: 'none', scheduledCloseAt: null }), pollRow({ pollId: 'late', scheduledCloseAt: at(9, 10) }), pollRow({ pollId: 'soon', scheduledCloseAt: at(7, 18) })]
    expect(ids(openPollsByClose(polls, NOW))).toEqual(['soon', 'late', 'none'])
  })

  it('drops a poll that is answered and one that has closed', () => {
    const polls = [
      pollRow({ pollId: 'answered', answers: [{ windowId: null, status: 'AVAILABLE' }] }),
      pollRow({ pollId: 'closed', scheduledCloseAt: at(7, 11) }),
      pollRow({ pollId: 'open' }),
    ]
    expect(ids(openPollsByClose(polls, NOW))).toEqual(['open'])
  })

  it('counts a group poll as answered only when every open window has an answer', () => {
    const windows = [
      { windowId: 'w1', windowDate: '2026-11-14', dayPart: 'AM', open: true, matches: [] },
      { windowId: 'w2', windowDate: '2026-11-15', dayPart: 'AM', open: true, matches: [] },
    ] as never
    const partly = pollRow({ pollId: 'g1', kind: 'GROUP', windows, answers: [{ windowId: 'w1', status: 'AVAILABLE' }] })
    const fully = pollRow({ pollId: 'g2', kind: 'GROUP', windows, answers: [{ windowId: 'w1', status: 'AVAILABLE' }, { windowId: 'w2', status: 'UNAVAILABLE' }] })
    expect(ids(openPollsByClose([partly, fully], NOW))).toEqual(['g1'])
  })

  it('has no 48 hour window and tolerates no list at all', () => {
    expect(ids(openPollsByClose([pollRow({ pollId: 'far', scheduledCloseAt: at(30, 10) })], NOW))).toEqual(['far'])
    expect(openPollsByClose(undefined, NOW)).toEqual([])
  })
})
