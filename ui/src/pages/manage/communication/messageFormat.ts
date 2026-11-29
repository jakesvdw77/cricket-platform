import type { RecordCardBadgeTone } from '../../../components/RecordCard'
import type { MessageAudienceType, MessageAudiences } from '../../../api/messageApi'
import type { Section } from '../../../api/sectionApi'

// docs/specs/161-communication.md: wording and small pure helpers for the Communication screens. Title Case labels, no em dashes.

export const AUDIENCE_TYPES: MessageAudienceType[] = ['CLUB', 'SECTION', 'TEAM', 'PLAYER']

export const AUDIENCE_LABELS: Record<MessageAudienceType, string> = {
  CLUB: 'Whole Club',
  SECTION: 'Section',
  TEAM: 'Team',
  PLAYER: 'Player',
}

// The audience chip's colour by type (always paired with its text).
export const AUDIENCE_TONES: Record<MessageAudienceType, RecordCardBadgeTone> = {
  CLUB: 'format',
  SECTION: 'season',
  TEAM: 'active',
  PLAYER: 'neutral',
}

export function isAudienceType(value: string | null): value is MessageAudienceType {
  return value !== null && (AUDIENCE_TYPES as string[]).includes(value)
}

// The audiences the caller may send to, in display order. Player is offered with any access at all (the server re-checks the chosen player).
export function availableAudiences(audiences: MessageAudiences | undefined): MessageAudienceType[] {
  if (!audiences) return []
  const available: MessageAudienceType[] = []
  if (audiences.club) available.push('CLUB')
  if (audiences.sections.length > 0) available.push('SECTION')
  if (audiences.teams.length > 0) available.push('TEAM')
  if (audiences.club || audiences.sections.length > 0 || audiences.teams.length > 0) available.push('PLAYER')
  return available
}

export function playersReachedText(count: number): string {
  return `${count} ${count === 1 ? 'player' : 'players'}`
}

// "Message sent to 42 players", from the recipient count the send returns.
export function sentNotice(recipientCount: number): string {
  return `Message sent to ${playersReachedText(recipientCount)}`
}

// A sections list the SectionTreeSelect can draw: only the sections the caller may message, with the real hierarchy where the full list can be
// read and a section whose parent is not allowed shown at the top. Without the full list (a section manager who cannot read the structure) it
// falls back to a flat list of the allowed names.
export function sectionsForPicker(clubId: string, allowed: { id: string; name: string }[], full: Section[] | undefined): Section[] {
  const allowedIds = new Set(allowed.map((section) => section.id))
  const byId = new Map((full ?? []).map((section) => [section.id, section]))
  return allowed.map((entry) => {
    const real = byId.get(entry.id)
    if (real) {
      return { ...real, parentSectionId: real.parentSectionId && allowedIds.has(real.parentSectionId) ? real.parentSectionId : null }
    }
    return {
      id: entry.id,
      clubId,
      parentSectionId: null,
      name: entry.name,
      minAge: null,
      maxAge: null,
      gender: null,
      active: true,
      createdAt: '',
      updatedAt: '',
      updatedBy: null,
    }
  })
}
