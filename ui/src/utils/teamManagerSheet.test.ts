import { describe, expect, it } from 'vitest'
import { tmMatch, tmPlayer, tmSquad } from '../test/teamManagerFixtures'
import { selectedSideSheet, squadSheet, teamManagerSheetFileName, teamManagerSheetSpec } from './teamManagerSheet'

// docs/specs/164 rules 5 to 7 (Print Team Sheet): the sheet spec built from the DTOs the view already loaded.
describe('selectedSideSheet', () => {
  it('keeps the line-up exactly as sent (batting order, twelfth last) as a selected-side sheet', () => {
    const match = tmMatch({ playingConditions: { leagueName: 'TVL', conditions: { ...tmMatch().playingConditions!.conditions!, maxOversPerInnings: 40 } } })
    const spec = selectedSideSheet(match)
    expect(spec.selectedSide).toBe(true)
    expect(spec.teamName).toBe('Riverside U15 A')
    expect(spec.subtitle).toBe('2099/2100')
    expect(spec.players.map((p) => `${p.firstName} ${p.lastName}`)).toEqual(['Opener One', 'Keeper Two', 'Third Three', 'Twelfth Man'])
    expect(spec.players[0]).toMatchObject({ shirt: 7, isCaptain: true, isKeeper: false })
    expect(spec.players[1]).toMatchObject({ isKeeper: true })
    expect(spec.players[3].twelfth).toBe(true)
    expect(spec.players[0].twelfth).toBeUndefined()
    expect(spec.match).toMatchObject({ league: 'TVL Division 1', opposition: 'Coastal U15', time: '09:00', venue: 'Riverside Oval', overs: '40 overs' })
    expect(spec.match.date).toBe('Sun 8 Nov 2099')
  })

  it('has no time for a match with none, and prefers the venue text then the field name', () => {
    expect(selectedSideSheet(tmMatch({ time: null })).match.time).toBeNull()
    expect(selectedSideSheet(tmMatch({ venue: ' ', playingAreaName: 'The Oval' })).match.venue).toBe('The Oval')
  })
})

describe('squadSheet', () => {
  it('lists the squad by surname then first name and pre-marks nobody', () => {
    const spec = squadSheet(tmSquad(), 'squad')
    expect(spec.players.map((p) => p.lastName)).toEqual(['Adams', 'Zulu'])
    expect(spec.players.every((p) => !p.isCaptain && !p.isKeeper)).toBe(true)
    expect(spec.selectedSide).toBeUndefined()
  })

  it('carries the league when the team plays in exactly one, and none for blank', () => {
    expect(squadSheet(tmSquad(), 'squad').match.league).toBe('TVL Division 1')
    expect(squadSheet(tmSquad(), 'blank').match.league).toBeNull()
    const two = tmSquad({ playingConditions: [tmSquad().playingConditions[0], { leagueName: 'Other', conditions: null }] })
    expect(squadSheet(two, 'squad').match.league).toBeNull()
  })
})

describe('teamManagerSheetSpec and file names', () => {
  it('is null for a side with no saved line-up, or a squad mode with no squad', () => {
    expect(teamManagerSheetSpec('side', tmMatch({ lineup: [] }))).toBeNull()
    expect(teamManagerSheetSpec('side')).toBeNull()
    expect(teamManagerSheetSpec('squad')).toBeNull()
    expect(teamManagerSheetSpec('blank', undefined, tmSquad())).not.toBeNull()
  })

  it('names a side sheet with the opposition and date, and the squad sheets as blank', () => {
    const match = tmMatch()
    const spec = teamManagerSheetSpec('side', match)!
    expect(teamManagerSheetFileName('side', spec, match)).toBe('Team Sheet - Riverside U15 A - Coastal U15 - 2099-11-08.pdf')
    const squad = squadSheet(tmSquad({ players: [tmPlayer()] }), 'squad')
    expect(teamManagerSheetFileName('squad', squad)).toBe('Team Sheet - Riverside U15 A (blank).pdf')
  })
})
