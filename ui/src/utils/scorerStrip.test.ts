import { describe, expect, it } from 'vitest'
import { scStrip } from '../test/scorerFixtures'
import { NO_SCORER, scorerStripLabel, scorerStripText } from './scorerStrip'

// docs/specs/165 rule 19: the one reading of the Scorer strip, shared by the Matches card, the Team Selection card, the Select Team page and the match view.
describe('scorerStripText', () => {
  it('is the dash when nobody is assigned, or the list is missing', () => {
    expect(scorerStripText([])).toBe(NO_SCORER)
    expect(scorerStripText(undefined)).toBe(NO_SCORER)
  })

  it('names one scorer plainly', () => {
    expect(scorerStripText([scStrip({ name: 'Sam Scorer' })])).toBe('Sam Scorer')
  })

  it('names every scorer, joined by commas, ended ones included', () => {
    expect(scorerStripText([scStrip({ name: 'Sam Scorer' }), scStrip({ name: 'Pat Past', activeUntil: '2020-01-01T00:00:00Z' }), scStrip({ name: 'Ann Lee' })])).toBe('Sam Scorer, Pat Past, Ann Lee')
  })
})

describe('scorerStripLabel', () => {
  it('says Scorer for none or one, and Scorers for several', () => {
    expect(scorerStripLabel(undefined)).toBe('Scorer')
    expect(scorerStripLabel([])).toBe('Scorer')
    expect(scorerStripLabel([scStrip()])).toBe('Scorer')
    expect(scorerStripLabel([scStrip(), scStrip({ name: 'Ann Lee' })])).toBe('Scorers')
  })
})
