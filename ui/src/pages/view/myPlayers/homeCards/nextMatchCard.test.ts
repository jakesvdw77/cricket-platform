import { describe, expect, it } from 'vitest'
import { summary, matchList } from '../../../../test/hubMatchFixtures'
import { emptyInput } from '../../../../test/homeFixtures'
import { availabilityNote, countdownText, nextMatchCard } from './nextMatchCard'
import { startOf } from '../matchStart'
import { NOW } from '../../../../test/tickerFixtures'

// docs/specs/162 rule 7: the next upcoming match of the player, with the availability answer worded with the first name.
const next = (over = {}) => summary({ matchId: 'n1', date: '2026-11-14', time: '09:00', home: { name: 'Villagers' }, away: { name: 'Eagles' }, venue: 'Main Oval', ...over })
const build = (rows: ReturnType<typeof summary>[]) => nextMatchCard(matchList({ upcoming: rows }), emptyInput())

describe('nextMatchCard', () => {
  it('is hidden when there is no future match of the player', () => {
    expect(build([])).toBeNull()
    expect(build([next({ mine: false }), next({ phase: 'LIVE' }), next({ date: '2026-11-07', time: '09:00' })])).toBeNull()
  })

  it('shows the countdown, the teams, the date, time and venue, and links to the match with ?from=home', () => {
    const card = build([next()])
    expect(card).toMatchObject({ id: 'nextMatch', tone: 'quiet', chip: 'in 7 days', headline: 'Villagers v Eagles' })
    expect(card?.detail).toContain('Sat 14 Nov')
    expect(card?.detail).toContain('09:00')
    expect(card?.detail).toContain('Main Oval')
    expect(card?.to).toBe('/account/players/k1/schedule/matches/n1?from=home')
  })

  it('takes the earliest match, not the first in the list', () => {
    expect(build([next({ matchId: 'later', date: '2026-11-21' }), next({ matchId: 'sooner', date: '2026-11-10' })])?.to).toContain('/matches/sooner')
  })

  it('counts down in hours inside the ticker window', () => {
    const card = build([next({ date: '2026-11-07', time: '15:10' })])
    expect(card?.chip).toBe('starts in 3h 10m')
    const row = next({ date: '2026-11-07', time: '15:10' })
    expect(countdownText(row, startOf(row)!, NOW)).toBe('starts in 3h 10m')
  })

  it('shows "No answer yet" with an Answer button to the open poll when unanswered', () => {
    const card = build([next({ availability: { answer: null, pollId: 'p7', pollOpen: true } })])
    expect(card?.note).toBe('No answer yet')
    expect(card?.action).toEqual({ label: 'Answer', to: '/account/players/k1/polls/availability?from=home#poll-p7' })
  })

  it('has no Answer button when the poll is closed or the answer is in', () => {
    expect(build([next({ availability: { answer: null, pollId: 'p7', pollOpen: false } })])?.action).toBeUndefined()
    expect(build([next({ availability: { answer: 'AVAILABLE', pollId: 'p7', pollOpen: true } })])?.action).toBeUndefined()
    expect(build([next({ availability: null })])?.note).toBeUndefined()
  })
})

describe('availabilityNote', () => {
  it('says each answer with the first name and never "you"', () => {
    const row = (answer: 'AVAILABLE' | 'UNAVAILABLE' | 'UNSURE' | null) => next({ availability: { answer, pollId: 'p1', pollOpen: false } })
    expect(availabilityNote(row('AVAILABLE'), 'Sam')).toBe('Sam is available')
    expect(availabilityNote(row('UNAVAILABLE'), 'Sam')).toBe('Sam is unavailable')
    expect(availabilityNote(row('UNSURE'), 'Sam')).toBe('Sam is unsure')
    expect(availabilityNote(row(null), 'Sam')).toBe('No answer yet')
  })
})
