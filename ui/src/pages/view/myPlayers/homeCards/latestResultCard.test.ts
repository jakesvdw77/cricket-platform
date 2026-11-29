import { describe, expect, it } from 'vitest'
import { resultRow } from '../../../../test/tickerFixtures'
import { emptyInput } from '../../../../test/homeFixtures'
import { latestResultCard } from './latestResultCard'

// docs/specs/162 rule 9: the newest result, its one-line result and both scores, "N new" after the last visit by match date.
const day = (d: number) => `2026-11-${String(d).padStart(2, '0')}`
const anchor = new Date(2026, 10, 3, 20, 0).toISOString()

describe('latestResultCard', () => {
  it('is hidden with no results', () => {
    expect(latestResultCard([], emptyInput())).toBeNull()
  })

  it('shows the newest result by match date, however the list is ordered, linking to the Hub result with ?from=home', () => {
    const card = latestResultCard([resultRow({ matchId: 'old', matchDate: day(1) }), resultRow({ matchId: 'new', matchDate: day(5), resultLine: 'Villagers beat Rovers by 24 runs' })], emptyInput())
    expect(card).toMatchObject({ id: 'latestResult', tone: 'quiet', headline: 'Villagers beat Rovers by 24 runs', detail: 'Villagers 180/4 v Rovers 156/9' })
    expect(card?.to).toBe('/account/players/k1/results/new?from=home')
  })

  it('falls back to the result word when there is no result line', () => {
    expect(latestResultCard([resultRow({ resultLine: '', result: 'WON' })], emptyInput())?.headline).toBeTruthy()
  })

  it('has an "N new" chip counting results after the last visit day', () => {
    const rows = [resultRow({ matchId: 'a', matchDate: day(1) }), resultRow({ matchId: 'b', matchDate: day(4) }), resultRow({ matchId: 'c', matchDate: day(5) })]
    expect(latestResultCard(rows, emptyInput({ anchor }))?.chip).toBe('2 new')
  })

  it('has no chip with no anchor or nothing new', () => {
    const rows = [resultRow({ matchDate: day(5) })]
    expect(latestResultCard(rows, emptyInput({ anchor: null }))?.chip).toBeUndefined()
    expect(latestResultCard(rows, emptyInput({ anchor: new Date(2026, 10, 6).toISOString() }))?.chip).toBeUndefined()
  })
})
