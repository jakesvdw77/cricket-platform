import { describe, expect, it } from 'vitest'
import { emptyInput, fullInput, ready } from '../../../../test/homeFixtures'
import { tmSummary } from '../../../../test/teamManagerFixtures'
import { buildHomeCards } from './buildHomeCards'
import { nextManagedMatch, teamManagerCard } from './teamManagerCard'

// docs/specs/164 (Hub Home): the next managed match, hidden for anyone who manages nothing. NOW is Saturday 7 November 2026.
const input = emptyInput()

describe('nextManagedMatch', () => {
  it('picks the soonest UPCOMING or LIVE match and ignores recent ones', () => {
    const rows = [
      tmSummary({ matchId: 'later', date: '2026-11-21' }),
      tmSummary({ matchId: 'recent', date: '2026-11-01', phase: 'RECENT' }),
      tmSummary({ matchId: 'soon', date: '2026-11-08', time: '09:00' }),
    ]
    expect(nextManagedMatch(rows)?.matchId).toBe('soon')
  })

  it('is null for nothing, or only recent matches', () => {
    expect(nextManagedMatch(undefined)).toBeNull()
    expect(nextManagedMatch([tmSummary({ phase: 'RECENT' })])).toBeNull()
  })
})

describe('teamManagerCard', () => {
  it('is hidden when nothing is managed', () => {
    expect(teamManagerCard([], input)).toBeNull()
  })

  it('names the match, when and where, links to the Team Manager match page and says whether the team is announced', () => {
    const card = teamManagerCard([tmSummary({ matchId: 'm9', date: '2026-11-08', time: '09:00', announced: true, home: { name: 'Villagers' }, away: { name: 'Eagles' } })], input)
    expect(card).toMatchObject({
      id: 'teamManager',
      tone: 'quiet',
      kicker: 'Team Manager',
      chip: 'tomorrow',
      headline: 'Villagers v Eagles',
      detail: 'Sun 8 Nov, 09:00 · Riverside Oval',
      note: 'Team announced',
      to: '/account/team-manager/matches/m9?from=home',
    })
    expect(teamManagerCard([tmSummary({ announced: false })], input)?.note).toBe('Team not announced yet')
  })

  it('shows Live as the chip for a live match', () => {
    expect(teamManagerCard([tmSummary({ phase: 'LIVE', date: '2026-11-07' })], input)?.chip).toBe('Live')
  })
})

describe('buildHomeCards with the Team Manager card', () => {
  it('puts it after Selected and before Latest Result, only when there is a managed match', () => {
    const withManager = buildHomeCards(fullInput({ teamManager: ready([tmSummary({ date: '2026-11-08' })]) }))
    expect(withManager.slots.map((slot) => slot.id)).toEqual(['polls', 'notifications', 'invitations', 'nextMatch', 'selected', 'teamManager', 'latestResult'])
  })

  it('adds nothing, not even a loading card, for everyone else', () => {
    expect(buildHomeCards(fullInput()).slots.map((slot) => slot.id)).not.toContain('teamManager')
    expect(buildHomeCards(fullInput({ teamManager: ready([]) })).slots.map((slot) => slot.id)).not.toContain('teamManager')
  })
})
