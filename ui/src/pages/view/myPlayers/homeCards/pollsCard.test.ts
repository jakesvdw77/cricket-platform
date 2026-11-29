import { describe, expect, it } from 'vitest'
import { pollRow } from '../../../../test/tickerFixtures'
import { emptyInput } from '../../../../test/homeFixtures'
import { pollsCard } from './pollsCard'

// docs/specs/162 rule 4: the poll that closes soonest, "N to answer", "N more", and Answer Now to that poll.
const at = (day: number, hour: number) => new Date(2026, 10, day, hour).toISOString()

describe('pollsCard', () => {
  it('is hidden when there is no open poll', () => {
    expect(pollsCard([], emptyInput())).toBeNull()
    expect(pollsCard([pollRow({ answers: [{ windowId: null, status: 'AVAILABLE' }] })], emptyInput())).toBeNull()
  })

  it('names the poll closing soonest, with its close time, and links with ?from=home keeping the poll hash', () => {
    const card = pollsCard([pollRow({ pollId: 'late', scheduledCloseAt: at(12, 10) }), pollRow({ pollId: 'soon', scheduledCloseAt: at(10, 17), homeName: 'Villagers', awayName: 'Eagles' })], emptyInput())
    expect(card).toMatchObject({ id: 'polls', tone: 'attention', chip: '2 to answer', headline: 'Villagers v Eagles', detail: 'Closes Tue 17:00 · 1 more' })
    expect(card?.to).toBe('/account/players/k1/polls/availability?from=home#poll-soon')
    expect(card?.action).toEqual({ label: 'Answer Now', to: card?.to })
  })

  it('has no "N more" for one poll, none of the close text without a close time, and falls back to the team then the title', () => {
    expect(pollsCard([pollRow({ scheduledCloseAt: null })], emptyInput())?.detail).toBeUndefined()
    expect(pollsCard([pollRow({ homeName: null, awayName: null })], emptyInput())?.headline).toBe('Villagers')
    expect(pollsCard([pollRow({ homeName: null, awayName: null, teamName: null })], emptyInput())?.headline).toBe('Saturday squad')
  })

  it('puts a poll with no close time after one that has one', () => {
    const card = pollsCard([pollRow({ pollId: 'none', scheduledCloseAt: null }), pollRow({ pollId: 'dated', scheduledCloseAt: at(9, 9) })], emptyInput())
    expect(card?.to).toContain('#poll-dated')
  })
})
