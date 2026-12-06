import { useQuery } from '@tanstack/react-query'

// docs/specs/167-tutorial-guides.md: the tutorial videos are static files on our own server under /tutorials/, named by a list
// file (index.json) so a guide is added by copying files, not by a release. The files are public, so this read sends no
// credentials and does not go through the shared axios client (which adds the sign-in token).

export type GuideAudience = 'TEAM_MANAGER' | 'SCORER' | 'PARENT' | 'PLAYER' | 'CLUB_MANAGER' | 'GENERAL'

export interface Guide {
  id: string
  title: string
  summary: string
  audience: GuideAudience
  durationSeconds: number
  // File names, relative to /tutorials/.
  video: string
  poster: string | null
  captions: string | null
  // yyyy-mm-dd
  lastChecked: string | null
  // Position within its audience; the lowest is "Start here". Unset sorts after every numbered guide.
  order: number | null
  // A second-level group (used on the club manager page); null when the guide has none.
  topic: string | null
  // Other audiences the guide is also listed under (its primary audience is `audience`); empty when it is for one audience only.
  alsoFor?: GuideAudience[]
}

export interface GuideGroup {
  audience: GuideAudience
  label: string
  guides: Guide[]
}

export const TUTORIALS_BASE = '/tutorials'
export const GUIDES_INDEX_URL = `${TUTORIALS_BASE}/index.json`

// Display order of the groups (spec rule 2).
export const GUIDE_AUDIENCES: { audience: GuideAudience; label: string }[] = [
  { audience: 'TEAM_MANAGER', label: 'Team Manager' },
  { audience: 'SCORER', label: 'Scorer' },
  { audience: 'PARENT', label: 'Parent' },
  { audience: 'PLAYER', label: 'Player' },
  { audience: 'CLUB_MANAGER', label: 'Club Manager' },
  { audience: 'GENERAL', label: 'General' },
]

export const guideAudienceLabel = (audience: GuideAudience): string => GUIDE_AUDIENCES.find((entry) => entry.audience === audience)?.label ?? 'General'

export const guideUrl = (file: string): string => `${TUTORIALS_BASE}/${file}`

const text = (value: unknown): string | null => (typeof value === 'string' && value.trim() ? value.trim() : null)

function parseGuide(raw: unknown): Guide | null {
  if (!raw || typeof raw !== 'object') return null
  const entry = raw as Record<string, unknown>
  const id = text(entry.id)
  const title = text(entry.title)
  const video = text(entry.video)
  if (!id || !title || !video) return null
  const known = GUIDE_AUDIENCES.some((item) => item.audience === entry.audience)
  const seconds = typeof entry.durationSeconds === 'number' && Number.isFinite(entry.durationSeconds) && entry.durationSeconds > 0 ? Math.round(entry.durationSeconds) : 0
  const audience = known ? (entry.audience as GuideAudience) : 'GENERAL'
  const alsoFor: GuideAudience[] = []
  if (Array.isArray(entry.alsoFor)) {
    for (const value of entry.alsoFor) {
      const match = GUIDE_AUDIENCES.find((item) => item.audience === value)
      if (match && match.audience !== audience && !alsoFor.includes(match.audience)) alsoFor.push(match.audience)
    }
  }
  return {
    id,
    title,
    summary: text(entry.summary) ?? '',
    audience,
    durationSeconds: seconds,
    video,
    poster: text(entry.poster),
    captions: text(entry.captions),
    lastChecked: text(entry.lastChecked),
    order: typeof entry.order === 'number' && Number.isFinite(entry.order) ? entry.order : null,
    topic: text(entry.topic),
    ...(alsoFor.length > 0 ? { alsoFor } : {}),
  }
}

// Unknown fields are ignored; an entry without an id, a title or a video, or a repeated id, is dropped.
export function parseGuides(json: unknown): Guide[] {
  const list = json && typeof json === 'object' ? (json as { guides?: unknown }).guides : null
  if (!Array.isArray(list)) return []
  const seen = new Set<string>()
  const guides: Guide[] = []
  for (const raw of list) {
    const guide = parseGuide(raw)
    if (guide && !seen.has(guide.id)) {
      seen.add(guide.id)
      guides.push(guide)
    }
  }
  return guides
}

// A missing, unreachable or invalid list is an empty list, never an error (spec rule 2).
export async function getGuides(): Promise<Guide[]> {
  try {
    const response = await fetch(GUIDES_INDEX_URL, { credentials: 'omit', headers: { Accept: 'application/json' } })
    if (!response.ok) return []
    return parseGuides(await response.json())
  } catch {
    return []
  }
}

// Lowest order first (a guide with no order last), then title.
export function compareGuides(a: Guide, b: Guide): number {
  const left = a.order ?? Number.POSITIVE_INFINITY
  const right = b.order ?? Number.POSITIVE_INFINITY
  if (left !== right) return left < right ? -1 : 1
  return a.title.localeCompare(b.title)
}

// The guides shown for one role, in order: those whose primary audience it is, plus those that list it in alsoFor.
export function guidesFor(guides: Guide[], audience: GuideAudience): Guide[] {
  return guides.filter((guide) => guide.audience === audience || guide.alsoFor?.includes(audience)).sort(compareGuides)
}

// The guides whose primary audience is this one, in order (a shared guide is not repeated under its other audiences).
export function guidesByPrimary(guides: Guide[], audience: GuideAudience): Guide[] {
  return guides.filter((guide) => guide.audience === audience).sort(compareGuides)
}

// Grouped by primary audience only, so a guide never appears twice.
export function groupGuides(guides: Guide[]): GuideGroup[] {
  return GUIDE_AUDIENCES.map(({ audience, label }) => ({ audience, label, guides: guidesByPrimary(guides, audience) })).filter((group) => group.guides.length > 0)
}

// The role choices above the cards (spec 167 "Role choices"): the URL value for each audience that has a choice (General has none).
export const GUIDE_ROLE_PARAMS: { audience: GuideAudience; param: string }[] = [
  { audience: 'TEAM_MANAGER', param: 'team-manager' },
  { audience: 'SCORER', param: 'scorer' },
  { audience: 'PARENT', param: 'parent' },
  { audience: 'PLAYER', param: 'player' },
  { audience: 'CLUB_MANAGER', param: 'club-manager' },
]

// An unknown or missing ?for= value means All (null).
export function audienceFromParam(param: string | null): GuideAudience | null {
  return GUIDE_ROLE_PARAMS.find((entry) => entry.param === param)?.audience ?? null
}

export const paramForAudience = (audience: GuideAudience): string | undefined => GUIDE_ROLE_PARAMS.find((entry) => entry.audience === audience)?.param

// m:ss, for example 138 seconds is 2:18.
export function formatGuideLength(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

export const guidesKey = ['tutorials', 'guides'] as const

export function useGuides() {
  return useQuery({ queryKey: guidesKey, queryFn: getGuides, retry: false, staleTime: 5 * 60 * 1000 })
}
