import { describe, expect, it } from 'vitest'
import { emptyInput, fullInput, ready } from '../../../../test/homeFixtures'
import { scSummary } from '../../../../test/scorerFixtures'
import { buildHomeCards } from './buildHomeCards'
import { nextScorerMatch, scorerCard } from './scorerCard'

// docs/specs/165 (Hub Home): the next scored match, hidden for anyone who scores nothing. NOW is Saturday 7 November 2026.
const input = emptyInput()

describe('nextScorerMatch', () => {
  it('picks the soonest UPCOMING or LIVE match and ignores recent ones', () => {
    const rows = [
      scSummary({ matchId: 'later', date: '2026-11-21' }),
      scSummary({ matchId: 'recent', date: '2026-11-01', phase: 'RECENT' }),
      scSummary({ matchId: 'soon', date: '2026-11-08', time: '09:00' }),
    ]
    expect(nextScorerMatch(rows)?.matchId).toBe('soon')
  })

  it('is null for nothing, or only recent matches', () => {
    expect(nextScorerMatch(undefined)).toBeNull()
    expect(nextScorerMatch([scSummary({ phase: 'RECENT' })])).toBeNull()
  })
})

describe('scorerCard', () => {
  it('is hidden when nothing is scored', () => {
    expect(scorerCard([], input)).toBeNull()
  })

  it('names the match, when and where, and links to the scorer match page', () => {
    const card = scorerCard([scSummary({ matchId: 'm9', date: '2026-11-08', time: '09:00', home: { name: 'Villagers' }, away: { name: 'Eagles' } })], input)
    expect(card).toMatchObject({
      id: 'scorer',
      tone: 'quiet',
      kicker: 'Match Scorer',
      chip: 'tomorrow',
      headline: 'Villagers v Eagles',
      detail: 'Sun 8 Nov, 09:00 · Riverside Oval',
      to: '/account/scorer/matches/m9?from=home',
    })
  })

  it('shows Live as the chip for a live match', () => {
    expect(scorerCard([scSummary({ phase: 'LIVE', date: '2026-11-07' })], input)?.chip).toBe('Live')
  })
})

describe('buildHomeCards with the scorer card', () => {
  it('adds a scorer card only when there is a scored match', () => {
    const ids = buildHomeCards(fullInput({ scorer: ready([scSummary({ date: '2026-11-08' })]) })).slots.map((slot) => slot.id)
    expect(ids).toContain('scorer')
    expect(buildHomeCards(fullInput()).slots.map((slot) => slot.id)).not.toContain('scorer')
    expect(buildHomeCards(fullInput({ scorer: ready([]) })).slots.map((slot) => slot.id)).not.toContain('scorer')
  })
})
