import { describe, expect, it } from 'vitest'
import { matchList, summary } from '../../../../test/hubMatchFixtures'
import { emptyInput } from '../../../../test/homeFixtures'
import { selectedCard, selectionHeadline } from './selectedCard'

// docs/specs/162 rule 8: shown for the next match only once the team is announced; calm wording, no red for "not selected".
const build = (selection: Parameters<typeof selectionHeadline>[0], extra: ReturnType<typeof summary>[] = []) =>
  selectedCard(matchList({ upcoming: [summary({ matchId: 'n1', date: '2026-11-14', selection, home: { name: 'Villagers' }, away: { name: 'Eagles' } }), ...extra] }), emptyInput())

describe('selectedCard', () => {
  it('is hidden until the team is announced', () => {
    expect(build('NOT_ANNOUNCED')).toBeNull()
  })

  it('is hidden with no next match', () => {
    expect(selectedCard(matchList(), emptyInput())).toBeNull()
  })

  it('says who is in the XI, 12th man, or not in the team this time, with the first name', () => {
    expect(build('SELECTED')).toMatchObject({ id: 'selected', tone: 'quiet', chip: 'Team announced', headline: 'Sam is in the XI', accent: 'win' })
    expect(build('SELECTED_TWELFTH')?.headline).toBe('Sam is 12th man')
    expect(build('NOT_SELECTED')).toMatchObject({ headline: 'Sam is not in the team this time', accent: 'info' })
  })

  it('names the match and links to it with ?from=home', () => {
    const card = build('SELECTED')
    expect(card?.detail).toBe('Villagers v Eagles, Sat 14 Nov')
    expect(card?.to).toBe('/account/players/k1/schedule/matches/n1?from=home')
  })

  it('reads the next match only, not a later announced one', () => {
    const later = summary({ matchId: 'later', date: '2026-11-21', selection: 'SELECTED' })
    expect(build('NOT_ANNOUNCED', [later])).toBeNull()
  })
})
