import { useEffect, useState } from 'react'
import { Link as RouterLink, useParams, useSearchParams } from 'react-router-dom'
import { Box, Container, Link, Tab, Tabs, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Button } from '../../components/Button'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { CoursePlayer } from '../../components/CoursePlayer'
import { VideoSizeSwitch } from '../../components/VideoSizeSwitch'
import { LessonList } from '../../components/LessonList'
import { getTranscript, nextStep, useCourses } from '../../api/tutorialsApi'
import type { Course, Guide } from '../../api/tutorialsApi'
import { isStepWatched, useAutoplayPreference, useGuideProgress } from '../../hooks/useGuideProgress'
import { BRAND, FONT_DISPLAY } from '../../brandTokens'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useScreenGuide } from '../../hooks/useScreenGuide'
import type { VideoSize } from '../../hooks/useScreenGuide'

// docs/specs/173-guides-as-courses.md rule 2: a course on its own public page: the player, the lessons in order, and the tabs.
type TabName = 'overview' | 'resources' | 'transcript'

function Transcript({ guide }: { guide: Guide }) {
  const file = guide.transcript ?? guide.captions
  const { data, isLoading } = useQuery({
    queryKey: ['tutorials', 'transcript', file],
    enabled: Boolean(file),
    retry: false,
    queryFn: () => getTranscript(file as string),
  })
  if (!file) return <Typography color="text.secondary">No transcript for this video yet.</Typography>
  if (isLoading) return <Typography color="text.secondary">Loading the transcript</Typography>
  if (!data || data.length === 0) return <Typography color="text.secondary">No transcript for this video yet.</Typography>
  return (
    <Box data-testid="guide-transcript">
      {data.map((line, index) => (
        <Typography key={index} sx={{ mb: 1, lineHeight: 1.55 }}>
          {line}
        </Typography>
      ))}
    </Box>
  )
}

function CourseView({ course }: { course: Course }) {
  const [params, setParams] = useSearchParams()
  const { progress, saveSeconds, markWatched, reset } = useGuideProgress()
  const [autoplayNext, setAutoplayNext] = useAutoplayPreference()
  const [tab, setTab] = useState<TabName>('overview')
  const [confirmReset, setConfirmReset] = useState(false)
  // The page opens without playing (no sound before a tap); a tap on a lesson or an Up next starts the video.
  const [autoStart, setAutoStart] = useState(false)
  // The lesson reached with Next Lesson, Play Now or the Up next countdown starts at the beginning; one picked from the list, or the lesson
  // the page opens on, resumes where it was left (spec 173 rule 5).
  const [fromStartId, setFromStartId] = useState<string | null>(null)

  const requested = course.guides.find((guide) => guide.id === params.get('lesson'))
  // Where the page opens (the first lesson not yet watched) is worked out ONCE. If it followed progress, marking a lesson watched at 90%
  // would move the page on to the next lesson in the middle of the video; from then on the lesson is the one chosen in ?lesson=.
  const [openingId] = useState(() => {
    const resume = course.steps.find((step) => !isStepWatched(step, progress)) ?? course.steps[0]
    return (resume?.guides.find((guide) => progress[guide.id]?.seconds) ?? resume?.guides[0])?.id
  })
  const current = requested ?? course.guides.find((guide) => guide.id === openingId)
  const next = current ? nextStep(course, current.id) : null
  // The recording that suits this screen (rule 4b); the player and the transcript both use it.
  const { guide: playing, size, setSize, hasBothSizes } = useScreenGuide(current)
  // The two recordings are not the same length, so a saved position means nothing in the other one: it starts from the beginning.
  const switchSize = (next: VideoSize) => {
    setSize(next)
    setFromStartId(current?.id ?? null)
  }

  useDocumentTitle(`${course.title} | Cricket Legend`)
  // Opening a course starts at the top, so the video is in view (the page otherwise keeps the scroll position of the page it came from).
  useEffect(() => { window.scrollTo?.({ top: 0 }) }, [course.id])

  const select = (guide: Guide, play = true, fromStart = false) => {
    setAutoStart(play)
    setFromStartId(fromStart ? guide.id : null)
    const nextParams = new URLSearchParams(params)
    nextParams.set('lesson', guide.id)
    setParams(nextParams, { replace: true, preventScrollReset: true })
    window.scrollTo?.({ top: 0 })
  }

  return (
    <>
      <Box sx={{ mb: 2, display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
        <Button variant="secondary" size="compact" component={RouterLink} to="/guides">
          Back
        </Button>
        <Typography variant="body2" color="text.secondary">
          <Link component={RouterLink} to="/guides" underline="hover">
            Guides
          </Link>{' '}
          / {course.title}
        </Typography>
        <Box sx={{ flex: 1 }} />
        <Button variant="secondary" size="compact" onClick={() => setConfirmReset(true)}>
          Reset Progress
        </Button>
      </Box>
      <Typography component="h1" sx={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: { xs: 32, md: 44 }, lineHeight: 1.05, letterSpacing: '0.03em', textTransform: 'uppercase', color: BRAND.green900, mb: 0.5 }}>
        {course.title}
      </Typography>
      {course.summary && (
        <Typography color="text.secondary" sx={{ mb: 2.5 }}>
          {course.summary}
        </Typography>
      )}

      {current && playing && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.7fr) minmax(300px, 1fr)', lg: 'minmax(0, 1fr) 360px' }, gap: 3, alignItems: 'start' }}>
          <Box sx={{ minWidth: 0 }}>
            <CoursePlayer
              guide={playing}
              autoPlay={autoStart}
              startAt={fromStartId === current.id || progress[current.id]?.watched ? 0 : (progress[current.id]?.seconds ?? 0)}
              nextGuide={next?.guides[0] ?? null}
              autoplayNext={autoplayNext}
              onAutoplayNextChange={setAutoplayNext}
              onProgress={(seconds) => saveSeconds(current.id, seconds)}
              onWatched={() => markWatched(current.id)}
              onPlayNext={(guide) => select(guide, true, true)}
              aboveVideo={hasBothSizes && <VideoSizeSwitch value={size} onChange={switchSize} />}
            />
            <Typography component="h2" sx={{ mt: 2, fontWeight: 700, fontSize: 20 }}>
              {current.title}
            </Typography>
            <Tabs value={tab} onChange={(_event, value: TabName) => setTab(value)} sx={{ mt: 1, mb: 1.5, borderBottom: `1px solid ${BRAND.cardLine}` }}>
              <Tab value="overview" label="Overview" />
              <Tab value="resources" label="Resources" />
              <Tab value="transcript" label="Transcript" />
            </Tabs>
            {tab === 'overview' && <Typography sx={{ fontSize: 16, lineHeight: 1.55 }}>{current.summary || 'No overview for this video yet.'}</Typography>}
            {tab === 'resources' &&
              (current.resources && current.resources.length > 0 ? (
                <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                  {current.resources.map((resource) => (
                    <li key={resource.href}>
                      <Link href={resource.href} target="_blank" rel="noopener">
                        {resource.label}
                      </Link>
                    </li>
                  ))}
                </Box>
              ) : (
                <Typography color="text.secondary">No resources yet.</Typography>
              ))}
            {tab === 'transcript' && <Transcript guide={playing} />}
          </Box>
          <LessonList course={course} currentId={current.id} progress={progress} onSelect={(guide) => select(guide)} />
        </Box>
      )}

      <ConfirmDialog
        open={confirmReset}
        title="Reset progress?"
        description="This clears the watched ticks and where you stopped, on this device only."
        confirmLabel="Reset Progress"
        onConfirm={() => {
          reset(course.guides.map((guide) => guide.id))
          setConfirmReset(false)
        }}
        onClose={() => setConfirmReset(false)}
      />
    </>
  )
}

export default function CoursePage() {
  const { course: courseId } = useParams<{ course: string }>()
  const { data: courses = [], isLoading } = useCourses()
  const course = courses.find((entry) => entry.id === courseId && entry.status === 'live')
  useDocumentTitle('Guides | Cricket Legend')

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: BRAND.groundMid, color: BRAND.ink900, py: { xs: 3, md: 5 } }}>
      <Container maxWidth={false} sx={{ maxWidth: { xs: 1120, lg: 1320 } }}>
        {isLoading && <Typography color="text.secondary">Loading the course</Typography>}
        {!isLoading && !course && (
          <Box data-testid="course-not-found" sx={{ bgcolor: 'background.paper', border: `1px solid ${BRAND.cardLine}`, borderRadius: '6px', p: 3 }}>
            <Typography component="h1" variant="h5" sx={{ mb: 1 }}>
              We could not find that course
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              It may not be ready yet. All our guides are on one page.
            </Typography>
            <Button size="compact" component={RouterLink} to="/guides">
              See All Guides
            </Button>
          </Box>
        )}
        {course && <CourseView key={course.id} course={course} />}
      </Container>
    </Box>
  )
}
