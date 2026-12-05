import { describe, expect, it } from 'vitest'
import { tmStrip } from '../test/teamManagerFixtures'
import { NO_TEAM_MANAGER, teamManagerStripText } from './teamManagerStrip'

// docs/specs/164 acceptance 10: the one reading of the Team Manager strip, shared by the Matches and Team Selection cards.
describe('teamManagerStripText', () => {
  it('is the dash when nobody is assigned, or the list is missing', () => {
    expect(teamManagerStripText([])).toBe(NO_TEAM_MANAGER)
    expect(teamManagerStripText(undefined)).toBe(NO_TEAM_MANAGER)
  })

  it('names a single standing manager plainly', () => {
    expect(teamManagerStripText([tmStrip({ name: 'Armand Joubert', kind: 'LEAGUE' })])).toBe('Armand Joubert')
  })

  it('adds (On The Day) for a match-only manager', () => {
    expect(teamManagerStripText([tmStrip({ name: 'Sam Stand-In', kind: 'MATCH' })])).toBe('Sam Stand-In (On The Day)')
  })

  it('says "and N more" for several, naming the first', () => {
    const list = [tmStrip({ name: 'A One' }), tmStrip({ name: 'B Two' }), tmStrip({ name: 'C Three', kind: 'MATCH' })]
    expect(teamManagerStripText(list)).toBe('A One and 2 more')
  })

  it('filters to one team (a derby side) or several teams', () => {
    const list = [tmStrip({ teamId: 't1', name: 'Home Boss' }), tmStrip({ teamId: 't2', name: 'Away Boss', kind: 'MATCH' })]
    expect(teamManagerStripText(list, 't1')).toBe('Home Boss')
    expect(teamManagerStripText(list, 't2')).toBe('Away Boss (On The Day)')
    expect(teamManagerStripText(list, 't3')).toBe(NO_TEAM_MANAGER)
    expect(teamManagerStripText(list, ['t1', 't2'])).toBe('Home Boss and 1 more')
    expect(teamManagerStripText(list, [])).toBe(NO_TEAM_MANAGER)
  })
})
