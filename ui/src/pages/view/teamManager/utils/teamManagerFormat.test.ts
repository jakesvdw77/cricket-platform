import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { tmPlayer, tmSummary } from '../../../../test/teamManagerFixtures'
import {
  accessEndsText,
  conditionsFileName,
  downloadRemoteFile,
  fullName,
  groupMatches,
  matchTitleText,
  samePlayer,
  whenText,
} from './teamManagerFormat'

const triggerDownload = vi.fn()
vi.mock('../../../../utils/triggerDownload', () => ({ triggerDownload: (...args: unknown[]) => triggerDownload(...args) }))

// docs/specs/164 rules 4 to 7: the pure helpers behind My Matches grouping, the on-the-day banner and the conditions downloads.
const NOW = new Date(2026, 10, 7, 12, 0, 0)

describe('teamManagerFormat', () => {
  it('writes the title and the full name', () => {
    expect(matchTitleText('Riverside', 'Coastal')).toBe('Riverside v Coastal')
    expect(fullName({ firstName: 'Sam', lastName: 'Jones' })).toBe('Sam Jones')
    expect(fullName({ firstName: 'Sam', lastName: '' })).toBe('Sam')
  })

  it('writes when a match is, leaving the time off when there is none', () => {
    expect(whenText('2026-11-14', '09:00:00')).toBe('Sat 14 Nov · 09:00')
    expect(whenText('2026-11-14', null)).toBe('Sat 14 Nov')
  })

  it('writes when access ends, or nothing for a missing or bad instant', () => {
    expect(accessEndsText(null)).toBe('')
    expect(accessEndsText('not a date')).toBe('')
    expect(accessEndsText(new Date(2026, 10, 15, 9, 30).toISOString())).toMatch(/^Sun,? 15 Nov, 09:30$/)
  })

  it('treats the same name and shirt as the same player, and nobody as nobody', () => {
    const a = tmPlayer({ firstName: 'A', lastName: 'B', shirtNumber: 5 })
    expect(samePlayer(a, tmPlayer({ firstName: 'A', lastName: 'B', shirtNumber: 5 }))).toBe(true)
    expect(samePlayer(a, tmPlayer({ firstName: 'A', lastName: 'B', shirtNumber: 6 }))).toBe(false)
    expect(samePlayer(a, null)).toBe(false)
    expect(samePlayer(undefined, undefined)).toBe(false)
  })

  it('groups into Today, Upcoming (soonest first) and Recent (newest first)', () => {
    const rows = [
      tmSummary({ matchId: 'late', date: '2026-11-21' }),
      tmSummary({ matchId: 'soon', date: '2026-11-14' }),
      tmSummary({ matchId: 'today-pm', date: '2026-11-07', time: '14:00' }),
      tmSummary({ matchId: 'today-am', date: '2026-11-07', time: '08:00' }),
      tmSummary({ matchId: 'old', date: '2026-11-01', phase: 'RECENT' }),
      tmSummary({ matchId: 'yesterday', date: '2026-11-06', phase: 'RECENT' }),
    ]
    const groups = groupMatches(rows, NOW)
    expect(groups.today.map((r) => r.matchId)).toEqual(['today-am', 'today-pm'])
    expect(groups.upcoming.map((r) => r.matchId)).toEqual(['soon', 'late'])
    expect(groups.recent.map((r) => r.matchId)).toEqual(['yesterday', 'old'])
  })

  it('builds a safe conditions file name', () => {
    expect(conditionsFileName('TVL: Division 1', '2099/2100')).toBe('Playing Conditions - TVL Division 1 - 2099 2100.pdf')
    expect(conditionsFileName('Friendly League')).toBe('Playing Conditions - Friendly League.pdf')
  })
})

describe('downloadRemoteFile', () => {
  beforeEach(() => {
    triggerDownload.mockClear()
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x') }))
  })
  afterEach(() => vi.unstubAllGlobals())

  it('hands the browser a download and returns true on a good answer', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, blob: async () => new Blob(['pdf']) })))
    await expect(downloadRemoteFile('https://files.example/a.pdf', 'a.pdf')).resolves.toBe(true)
    expect(triggerDownload).toHaveBeenCalledWith('blob:x', 'a.pdf')
  })

  it('returns false on a bad answer or a blocked fetch, so the caller can open it in a tab', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })))
    await expect(downloadRemoteFile('https://files.example/a.pdf', 'a.pdf')).resolves.toBe(false)
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('CORS') }))
    await expect(downloadRemoteFile('https://files.example/a.pdf', 'a.pdf')).resolves.toBe(false)
    expect(triggerDownload).not.toHaveBeenCalled()
  })
})
