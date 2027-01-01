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
  // The video is a wide (desktop) recording: the player takes the tablet shape before it loads (spec 173 rule 4a).
  wide?: boolean
  // yyyy-mm-dd
  lastChecked: string | null
  // Position within its audience; the lowest is "Start here". Unset sorts after every numbered guide.
  order: number | null
  // A second-level group (used on the club manager page); null when the guide has none.
  topic: string | null
  // Other audiences the guide is also listed under (its primary audience is `audience`); empty when it is for one audience only.
  alsoFor?: GuideAudience[]
  // docs/specs/173-guides-as-courses.md: which course the guide belongs to and where. All optional; a guide without them falls back
  // to the course for its audience.
  course?: string | null
  step?: number | null
  // Another guide that shares this guide's step as an either-or choice ("1a OR 1b").
  alternativeTo?: string | null
  bonus?: boolean
  // A text or .vtt file, relative to /tutorials/; absent means the Transcript tab reads the captions file.
  transcript?: string | null
  resources?: GuideResource[]
  // Other courses that also show this guide, each with its own place there (a video shared between the Parent and Player courses).
  alsoIn?: GuideAlsoIn[]
  // A second recording for phone screens (spec 173 rule 4b).
  phone?: GuidePhoneVideo
}

export interface GuidePhoneVideo {
  video: string
  poster: string | null
  captions: string | null
}

export interface GuideAlsoIn {
  course: string
  step: number | null
  bonus: boolean
}

export interface GuideResource {
  label: string
  href: string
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

function parsePhone(raw: unknown): GuidePhoneVideo | null {
  if (!raw || typeof raw !== 'object') return null
  const entry = raw as Record<string, unknown>
  const video = text(entry.video)
  return video ? { video, poster: text(entry.poster), captions: text(entry.captions) } : null
}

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
  const resources: GuideResource[] = []
  if (Array.isArray(entry.resources)) {
    for (const value of entry.resources) {
      if (!value || typeof value !== 'object') continue
      const item = value as Record<string, unknown>
      const label = text(item.label)
      const href = text(item.href)
      if (label && href) resources.push({ label, href })
    }
  }
  const alsoIn: GuideAlsoIn[] = []
  if (Array.isArray(entry.alsoIn)) {
    for (const value of entry.alsoIn) {
      if (!value || typeof value !== 'object') continue
      const item = value as Record<string, unknown>
      const courseId = text(item.course)
      if (courseId && !alsoIn.some((other) => other.course === courseId)) {
        alsoIn.push({ course: courseId, step: typeof item.step === 'number' && Number.isFinite(item.step) ? item.step : null, bonus: item.bonus === true })
      }
    }
  }
  const course = text(entry.course)
  const alternativeTo = text(entry.alternativeTo)
  const transcript = text(entry.transcript)
  const phone = parsePhone(entry.phone)
  return {
    id,
    title,
    summary: text(entry.summary) ?? '',
    audience,
    durationSeconds: seconds,
    video,
    poster: text(entry.poster),
    captions: text(entry.captions),
    ...(entry.wide === true ? { wide: true } : {}),
    lastChecked: text(entry.lastChecked),
    order: typeof entry.order === 'number' && Number.isFinite(entry.order) ? entry.order : null,
    topic: text(entry.topic),
    ...(alsoFor.length > 0 ? { alsoFor } : {}),
    ...(course ? { course } : {}),
    ...(typeof entry.step === 'number' && Number.isFinite(entry.step) ? { step: entry.step } : {}),
    ...(alternativeTo ? { alternativeTo } : {}),
    ...(entry.bonus === true ? { bonus: true } : {}),
    ...(transcript ? { transcript } : {}),
    ...(resources.length > 0 ? { resources } : {}),
    ...(alsoIn.length > 0 ? { alsoIn } : {}),
    ...(phone ? { phone } : {}),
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

export interface GuideIndex {
  guides: Guide[]
  courses: CourseDefinition[]
}

// A missing, unreachable or invalid list is an empty list, never an error (spec rule 2).
export async function getGuideIndex(): Promise<GuideIndex> {
  try {
    const response = await fetch(GUIDES_INDEX_URL, { credentials: 'omit', headers: { Accept: 'application/json' } })
    if (!response.ok) return { guides: [], courses: [] }
    const json: unknown = await response.json()
    return { guides: parseGuides(json), courses: parseCourseDefinitions(json) }
  } catch {
    return { guides: [], courses: [] }
  }
}

export async function getGuides(): Promise<Guide[]> {
  return (await getGuideIndex()).guides
}

// ---- Courses (docs/specs/173-guides-as-courses.md) ----

export type CourseStatus = 'live' | 'soon'

export interface CourseDefinition {
  id: string
  title: string
  audience: GuideAudience
  // The small line above the title on the card ("For parents and guardians").
  tagline: string | null
  summary: string
  order: number | null
  status: CourseStatus
  // Other audiences whose guides belong here (the Team manager and scorer course lists SCORER), so a link for that role finds it.
  alsoAudiences: GuideAudience[]
}

// One position in a course: one guide, or two that are an either-or choice (1a OR 1b). A bonus step is one guide after the numbered ones.
export interface CourseStep {
  key: string
  guides: Guide[]
  bonus: boolean
}

export interface Course extends CourseDefinition {
  steps: CourseStep[]
  guides: Guide[]
  // Seconds of video to watch to finish the course (one of an either-or pair).
  durationSeconds: number
}

export function parseCourseDefinitions(json: unknown): CourseDefinition[] {
  const list = json && typeof json === 'object' ? (json as { courses?: unknown }).courses : null
  if (!Array.isArray(list)) return []
  const seen = new Set<string>()
  const courses: CourseDefinition[] = []
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue
    const entry = raw as Record<string, unknown>
    const id = text(entry.id)
    const title = text(entry.title)
    if (!id || !title || seen.has(id)) continue
    seen.add(id)
    courses.push({
      id,
      title,
      audience: GUIDE_AUDIENCES.some((item) => item.audience === entry.audience) ? (entry.audience as GuideAudience) : 'GENERAL',
      tagline: text(entry.tagline),
      summary: text(entry.summary) ?? '',
      order: typeof entry.order === 'number' && Number.isFinite(entry.order) ? entry.order : null,
      status: entry.status === 'soon' ? 'soon' : 'live',
      alsoAudiences: Array.isArray(entry.alsoAudiences) ? GUIDE_AUDIENCES.map((item) => item.audience).filter((audience) => audience !== entry.audience && (entry.alsoAudiences as unknown[]).includes(audience)) : [],
    })
  }
  return courses
}

// With no courses list, every audience that has guides is a course of its own.
function defaultDefinitions(guides: Guide[]): CourseDefinition[] {
  return GUIDE_AUDIENCES.filter(({ audience }) => guidesByPrimary(guides, audience).length > 0).map(({ audience, label }, index) => ({
    id: paramForAudience(audience) ?? audience.toLowerCase(),
    title: `${label} course`,
    audience,
    tagline: `For ${label.toLowerCase()}`,
    summary: '',
    order: index + 1,
    status: 'live',
    alsoAudiences: [],
  }))
}

const orderOf = (value: number | null | undefined): number => value ?? Number.POSITIVE_INFINITY

function compareLessons(a: Guide, b: Guide): number {
  const left = orderOf(a.step)
  const right = orderOf(b.step)
  if (left !== right) return left < right ? -1 : 1
  return compareGuides(a, b)
}

export function buildCourses(guides: Guide[], definitions: CourseDefinition[]): Course[] {
  const defs = [...(definitions.length > 0 ? definitions : defaultDefinitions(guides))].sort((a, b) => {
    const left = orderOf(a.order)
    const right = orderOf(b.order)
    return left !== right ? (left < right ? -1 : 1) : a.title.localeCompare(b.title)
  })
  const ids = new Set(defs.map((def) => def.id))
  // A guide names its course; without a (known) one it joins the first course for its audience.
  const ownerOf = (guide: Guide): string | undefined =>
    guide.course && ids.has(guide.course) ? guide.course : defs.find((def) => def.audience === guide.audience || def.alsoAudiences.includes(guide.audience))?.id

  return defs.map((def) => {
    // The guides that belong here, plus those another course shares in through alsoIn (with this course's own step and Bonus).
    const own: Guide[] = guides.flatMap((guide) => {
      if (ownerOf(guide) === def.id) return [guide]
      const shared = guide.alsoIn?.find((entry) => entry.course === def.id)
      return shared ? [{ ...guide, course: def.id, step: shared.step, bonus: shared.bonus, alternativeTo: null }] : []
    })
    const steps: CourseStep[] = []
    for (const guide of own.filter((entry) => !entry.bonus).sort(compareLessons)) {
      const partner = steps.find((step) => step.guides.some((other) => other.id === guide.alternativeTo || other.alternativeTo === guide.id))
      if (partner) partner.guides.push(guide)
      else steps.push({ key: guide.id, guides: [guide], bonus: false })
    }
    for (const guide of own.filter((entry) => entry.bonus).sort(compareLessons)) steps.push({ key: guide.id, guides: [guide], bonus: true })
    return {
      ...def,
      status: def.status === 'soon' || own.length === 0 ? 'soon' : 'live',
      steps,
      guides: steps.flatMap((step) => step.guides),
      durationSeconds: steps.reduce((total, step) => total + (step.guides[0]?.durationSeconds ?? 0), 0),
    }
  })
}

export const courseForGuide = (courses: Course[], guideId: string): Course | undefined => courses.find((course) => course.guides.some((guide) => guide.id === guideId))

// The step after the one holding this guide; null on the last (an either-or pair counts as one step).
export function nextStep(course: Course, guideId: string): CourseStep | null {
  const index = course.steps.findIndex((step) => step.guides.some((guide) => guide.id === guideId))
  return index >= 0 ? (course.steps[index + 1] ?? null) : null
}

// The text of a video's transcript (a .vtt or text file under /tutorials/); empty when it cannot be read, never an error.
export async function getTranscript(file: string): Promise<string[]> {
  try {
    const response = await fetch(guideUrl(file), { credentials: 'omit' })
    return response.ok ? parseTranscript(await response.text()) : []
  } catch {
    return []
  }
}

// The course a role's link should open: the one for that audience, or one that lists it in alsoAudiences. A coming soon course is skipped.
export const courseForAudience = (courses: Course[], audience: GuideAudience): Course | undefined =>
  courses.find((course) => course.status === 'live' && (course.audience === audience || course.alsoAudiences.includes(audience)))

export const courseHref = (course: Course): string => `/guides/course/${course.id}`

// Plain text of a WebVTT or text transcript: the header, cue numbers and time lines dropped, one entry per cue.
export function parseTranscript(raw: string): string[] {
  const lines: string[] = []
  for (const line of raw.replace(/\r/g, '').split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('WEBVTT') || trimmed.includes('-->') || /^\d+$/.test(trimmed) || trimmed.startsWith('NOTE')) continue
    lines.push(trimmed)
  }
  return lines
}

// Lowest order first (a guide with no order last), then title.
export function compareGuides(a: Guide, b: Guide): number {
  const left = a.order ?? Number.POSITIVE_INFINITY
  const right = b.order ?? Number.POSITIVE_INFINITY
  if (left !== right) return left < right ? -1 : 1
  return a.title.localeCompare(b.title)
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

const selectGuides = (index: GuideIndex): Guide[] => index.guides
const selectCourses = (index: GuideIndex): Course[] => buildCourses(index.guides, index.courses)

export function useGuides() {
  return useQuery({ queryKey: guidesKey, queryFn: getGuideIndex, select: selectGuides, retry: false, staleTime: 5 * 60 * 1000 })
}

export function useCourses() {
  return useQuery({ queryKey: guidesKey, queryFn: getGuideIndex, select: selectCourses, retry: false, staleTime: 5 * 60 * 1000 })
}
