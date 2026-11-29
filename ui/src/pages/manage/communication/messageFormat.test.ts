import { describe, expect, it } from 'vitest'
import { availableAudiences, isAudienceType, playersReachedText, sectionsForPicker, sentNotice } from './messageFormat'
import type { Section } from '../../../api/sectionApi'

const none = { club: false, sections: [], teams: [] }
const section = { id: 's1', name: 'U13' }
const team = { id: 't1', name: 'U13 A', sectionId: 's1' }

// docs/specs/161-communication.md: audience gating and wording
describe('messageFormat', () => {
  describe('availableAudiences', () => {
    it('offers nothing before the audiences load or when the caller covers nothing', () => {
      expect(availableAudiences(undefined)).toEqual([])
      expect(availableAudiences(none)).toEqual([])
    })

    it('offers Whole Club only with a club-wide grant', () => {
      expect(availableAudiences({ ...none, club: true })).toEqual(['CLUB', 'PLAYER'])
      expect(availableAudiences({ club: false, sections: [section], teams: [team] })).toEqual(['SECTION', 'TEAM', 'PLAYER'])
    })

    it('offers Section and Team only when there is one to choose', () => {
      expect(availableAudiences({ club: false, sections: [section], teams: [] })).toEqual(['SECTION', 'PLAYER'])
      expect(availableAudiences({ club: false, sections: [], teams: [team] })).toEqual(['TEAM', 'PLAYER'])
    })
  })

  it('recognises audience types only', () => {
    expect(isAudienceType('TEAM')).toBe(true)
    expect(isAudienceType('team')).toBe(false)
    expect(isAudienceType(null)).toBe(false)
  })

  it('words the reached count with a singular and plural', () => {
    expect(playersReachedText(1)).toBe('1 player')
    expect(playersReachedText(0)).toBe('0 players')
    expect(sentNotice(1)).toBe('Message sent to 1 player')
    expect(sentNotice(42)).toBe('Message sent to 42 players')
  })

  describe('sectionsForPicker', () => {
    const real = (id: string, name: string, parentSectionId: string | null): Section =>
      ({ id, clubId: 'c1', parentSectionId, name, minAge: null, maxAge: null, gender: null, active: true, createdAt: '', updatedAt: '', updatedBy: null }) as Section

    it('keeps the real hierarchy between allowed sections', () => {
      const result = sectionsForPicker('c1', [{ id: 'a', name: 'Boys' }, { id: 'b', name: 'U13' }], [real('a', 'Boys', null), real('b', 'U13', 'a'), real('x', 'Other', null)])
      expect(result.map((s) => [s.id, s.parentSectionId])).toEqual([['a', null], ['b', 'a']])
    })

    it('lifts a section whose parent is not allowed to the top', () => {
      const result = sectionsForPicker('c1', [{ id: 'b', name: 'U13' }], [real('a', 'Boys', null), real('b', 'U13', 'a')])
      expect(result[0].parentSectionId).toBeNull()
    })

    it('falls back to a flat list of the allowed names when the structure cannot be read', () => {
      const result = sectionsForPicker('c1', [{ id: 'b', name: 'U13' }], undefined)
      expect(result).toHaveLength(1)
      expect(result[0]).toMatchObject({ id: 'b', name: 'U13', clubId: 'c1', parentSectionId: null, active: true })
    })
  })
})
