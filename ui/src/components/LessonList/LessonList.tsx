import { Box, Typography } from '@mui/material'
import { alpha } from '@mui/material/styles'
import { CardProgressBar } from '../CardProgressBar'
import { formatGuideLength, guideUrl } from '../../api/tutorialsApi'
import type { Course, Guide } from '../../api/tutorialsApi'
import { isStepWatched } from '../../hooks/useGuideProgress'
import type { GuideProgress } from '../../hooks/useGuideProgress'
import { BRAND } from '../../brandTokens'

export interface LessonListProps {
  course: Course
  currentId: string
  progress: GuideProgress
  onSelect: (guide: Guide) => void
}

// The number shown before a title: the guide's own step (so it matches "Guide 1: Getting in"), else its place in the list. A step of 0 or less
// (the Welcome video) has none. An either-or pair is 1a and 1b.
function lessonNumber(step: number | null | undefined, index: number, alternative: number | null): string {
  const number = step ?? index + 1
  return number > 0 ? `${number}${alternative === null ? '' : String.fromCharCode(97 + alternative)}.` : ''
}

function Row({ guide, number, current, watched, onSelect }: { guide: Guide; number: string; current: boolean; watched: boolean; onSelect: (guide: Guide) => void }) {
  return (
    <Box
      component="button"
      type="button"
      onClick={() => onSelect(guide)}
      aria-current={current ? 'true' : undefined}
      data-testid={`lesson-${guide.id}`}
      sx={{
        display: 'grid',
        gridTemplateColumns: '22px 84px 1fr',
        gap: 1.25,
        alignItems: 'center',
        width: '100%',
        px: 2,
        py: 1.25,
        border: 0,
        borderBottom: `1px solid ${BRAND.cardLine}`,
        bgcolor: current ? alpha(BRAND.gold, 0.2) : 'transparent',
        boxShadow: current ? `inset 4px 0 0 ${BRAND.gold}` : 'none',
        font: 'inherit',
        textAlign: 'left',
        cursor: 'pointer',
        '&:hover': { bgcolor: current ? alpha(BRAND.gold, 0.2) : alpha(BRAND.green700, 0.05) },
        '&:focus-visible': { outline: `2px solid ${BRAND.gold}`, outlineOffset: -2 },
      }}
    >
      <Box component="span" aria-hidden sx={{ width: 18, height: 18, borderRadius: '50%', border: `2px solid ${watched ? BRAND.green700 : BRAND.sand}`, bgcolor: watched ? BRAND.green700 : 'transparent', color: 'common.white', fontSize: 11, lineHeight: '14px', textAlign: 'center' }}>
        {watched ? '✓' : ''}
      </Box>
      <Box sx={{ width: 84, height: 47, borderRadius: '4px', bgcolor: BRAND.menu, overflow: 'hidden' }}>
        {guide.poster && <Box component="img" src={guideUrl(guide.poster)} alt="" loading="lazy" sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: 14, fontWeight: 600, lineHeight: 1.25 }}>
          {number} {guide.title}
          {watched && <Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}> (watched)</Box>}
        </Typography>
        <Typography sx={{ fontSize: 12, color: 'text.secondary', mt: 0.25 }}>{guide.durationSeconds > 0 ? formatGuideLength(guide.durationSeconds) : ''}</Typography>
      </Box>
    </Box>
  )
}

// docs/specs/173-guides-as-courses.md rule 3: the steps in order (an either-or pair under one number with an "or" between), then Bonus.
export function LessonList({ course, currentId, progress, onSelect }: LessonListProps) {
  const numbered = course.steps.filter((step) => !step.bonus)
  const bonus = course.steps.filter((step) => step.bonus)
  const done = course.steps.filter((step) => isStepWatched(step, progress)).length

  return (
    <Box component="nav" aria-label={`${course.title} lessons`} sx={{ bgcolor: 'background.paper', borderRadius: '10px', boxShadow: 1, overflow: 'hidden' }}>
      <Box sx={{ px: 2, py: 1.75, borderBottom: `1px solid ${BRAND.cardLine}` }}>
        <Typography sx={{ fontWeight: 700, fontSize: 17 }}>{course.title}</Typography>
        <Typography variant="caption" color="text.secondary">
          {done} of {course.steps.length} watched
        </Typography>
        <Box sx={{ mt: 0.75 }}>
          <CardProgressBar value={done} max={course.steps.length} ariaLabel={`${course.title} progress`} valueText={`${done} of ${course.steps.length} watched`} />
        </Box>
      </Box>
      {numbered.map((step, index) => (
        <Box key={step.key}>
          {step.guides.map((guide, position) => (
            <Box key={guide.id}>
              {position > 0 && (
                <Typography sx={{ textAlign: 'center', fontSize: 12, fontWeight: 700, letterSpacing: '0.2em', color: BRAND.green700 }}>OR</Typography>
              )}
              <Row guide={guide} number={lessonNumber(step.guides[0].step, index, step.guides.length > 1 ? position : null)} current={guide.id === currentId} watched={Boolean(progress[guide.id]?.watched)} onSelect={onSelect} />
            </Box>
          ))}
        </Box>
      ))}
      {bonus.length > 0 && (
        <>
          <Typography sx={{ px: 2, py: 1, bgcolor: alpha(BRAND.sand, 0.4), fontSize: 12, letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: 700, color: BRAND.green900 }}>Bonus</Typography>
          {bonus.map((step) => (
            <Row key={step.key} guide={step.guides[0]} number="" current={step.guides[0].id === currentId} watched={Boolean(progress[step.guides[0].id]?.watched)} onSelect={onSelect} />
          ))}
        </>
      )}
    </Box>
  )
}
