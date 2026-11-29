import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { countNewResults, readLastVisit, writeLastVisit } from './homeLastVisit'

// docs/specs/162 rule 11: the last visit is per player and per device, an ISO instant in localStorage; a missing or corrupt value is no anchor.
const KEY = 'hub:home:lastVisit:k1'

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('readLastVisit and writeLastVisit', () => {
  it('reads nothing before a visit was written', () => {
    expect(readLastVisit('k1')).toBeNull()
  })

  it('writes the instant under the player\'s own key and reads it back', () => {
    writeLastVisit('k1', new Date('2026-11-07T10:00:00Z'))
    expect(localStorage.getItem(KEY)).toBe('2026-11-07T10:00:00.000Z')
    expect(readLastVisit('k1')).toBe('2026-11-07T10:00:00.000Z')
    expect(readLastVisit('k2')).toBeNull()
  })

  it('treats a corrupt value as no anchor', () => {
    localStorage.setItem(KEY, 'last tuesday')
    expect(readLastVisit('k1')).toBeNull()
  })

  it('does not throw when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied')
    })
    expect(readLastVisit('k1')).toBeNull()
    expect(() => writeLastVisit('k1')).not.toThrow()
  })
})

describe('countNewResults', () => {
  const rows = [{ matchDate: '2026-11-01' }, { matchDate: '2026-11-05' }, { matchDate: '2026-11-06' }, { matchDate: '2026-11-07' }]

  it('counts the results whose match day is after the anchor day', () => {
    expect(countNewResults(rows, new Date(2026, 10, 5, 18, 0).toISOString())).toBe(2)
  })

  it('does not count a match on the anchor day itself, whatever the hour', () => {
    expect(countNewResults(rows, new Date(2026, 10, 7, 0, 5).toISOString())).toBe(0)
  })

  it('is 0 with no anchor, a corrupt anchor or no rows', () => {
    expect(countNewResults(rows, null)).toBe(0)
    expect(countNewResults(rows, undefined)).toBe(0)
    expect(countNewResults(rows, 'nonsense')).toBe(0)
    expect(countNewResults(undefined, new Date().toISOString())).toBe(0)
  })
})
