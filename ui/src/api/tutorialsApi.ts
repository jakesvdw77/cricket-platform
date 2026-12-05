import { useQuery } from '@tanstack/react-query'

// docs/specs/167-tutorial-guides.md: the tutorial videos are static files on our own server under /tutorials/, named by a list
// file (index.json) so a guide is added by copying files, not by a release. The files are public, so this read sends no
// credentials and does not go through the shared axios client (which adds the sign-in token).

export type GuideAudience = 'TEAM_MANAGER' | 'SCORER' | 'PARENT' | 'CLUB_MANAGER' | 'GENERAL'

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
  return {
    id,
    title,
    summary: text(entry.summary) ?? '',
    audience: known ? (entry.audience as GuideAudience) : 'GENERAL',
    durationSeconds: seconds,
    video,
    poster: text(entry.poster),
    captions: text(entry.captions),
    lastChecked: text(entry.lastChecked),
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

export function groupGuides(guides: Guide[]): GuideGroup[] {
  return GUIDE_AUDIENCES.map(({ audience, label }) => ({ audience, label, guides: guides.filter((guide) => guide.audience === audience) })).filter(
    (group) => group.guides.length > 0,
  )
}

// m:ss, for example 138 seconds is 2:18.
export function formatGuideLength(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

export const guidesKey = ['tutorials', 'guides'] as const

export function useGuides() {
  return useQuery({ queryKey: guidesKey, queryFn: getGuides, retry: false, staleTime: 5 * 60 * 1000 })
}
