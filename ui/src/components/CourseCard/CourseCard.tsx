import { Box, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'
import { Button } from '../Button'
import { courseHref } from '../../api/tutorialsApi'
import type { Course } from '../../api/tutorialsApi'
import { BRAND, FONT_DISPLAY } from '../../brandTokens'

export interface CourseCardProps {
  course: Course
  // Steps watched on this device.
  done?: number
  started?: boolean
  // Where Back on the course page returns to (docs/standards/page-anatomy.md return navigation).
  returnTo?: string
}

const minutes = (seconds: number): string => `${Math.max(1, Math.round(seconds / 60))} min`

// docs/specs/173-guides-as-courses.md rule 1: a course on the guides landing: cover, counts, a progress bar and one button.
export function CourseCard({ course, done = 0, started = false, returnTo }: CourseCardProps) {
  const soon = course.status === 'soon'
  const total = course.steps.length
  const complete = total > 0 && done >= total
  const label = complete ? 'Watch Again' : started ? 'Continue' : 'Start'
  const to = `${courseHref(course)}${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`

  return (
    <Box
      component="article"
      data-testid={`course-card-${course.id}`}
      sx={{ minWidth: 0, display: 'flex', flexDirection: 'column', bgcolor: 'background.paper', borderRadius: '10px', overflow: 'hidden', boxShadow: 1, opacity: soon ? 0.65 : 1 }}
    >
      <Box
        sx={{
          position: 'relative',
          minHeight: 150,
          p: 2.25,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          color: BRAND.cream,
          background: soon ? 'linear-gradient(135deg, #6b7a70, #3d4a42)' : `linear-gradient(135deg, ${BRAND.green700}, ${BRAND.menu})`,
        }}
      >
        <Box component="span" sx={{ position: 'absolute', top: 12, right: 12, px: 1.25, py: 0.25, borderRadius: '12px', bgcolor: 'rgba(0,0,0,0.55)', fontSize: 12 }}>
          {soon ? 'Coming soon' : `${course.guides.length} ${course.guides.length === 1 ? 'video' : 'videos'} · ${minutes(course.durationSeconds)}`}
        </Box>
        {course.tagline && (
          <Typography component="small" sx={{ color: BRAND.gold, letterSpacing: '0.2em', textTransform: 'uppercase', fontSize: 12, fontWeight: 700 }}>
            {course.tagline}
          </Typography>
        )}
        <Typography component="h3" sx={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 32, lineHeight: 1.05, textTransform: 'uppercase' }}>
          {course.title}
        </Typography>
      </Box>
      <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.25, flex: 1 }}>
        {course.summary && (
          <Typography variant="body2" color="text.secondary">
            {course.summary}
          </Typography>
        )}
        {!soon && total > 0 && (
          <Box sx={{ mt: 'auto' }}>
            <Typography variant="caption" color="text.secondary">
              {done} of {total} watched
            </Typography>
            <Box role="progressbar" aria-label={`${course.title} progress`} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} sx={{ height: 6, mt: 0.5, borderRadius: '3px', bgcolor: BRAND.cardLine, overflow: 'hidden' }}>
              <Box sx={{ width: `${(done / total) * 100}%`, height: '100%', bgcolor: BRAND.gold }} />
            </Box>
          </Box>
        )}
        {!soon && (
          <Box>
            <Button size="compact" component={RouterLink} to={to} aria-label={`${label} the ${course.title}`}>
              {label}
            </Button>
          </Box>
        )}
      </Box>
    </Box>
  )
}
