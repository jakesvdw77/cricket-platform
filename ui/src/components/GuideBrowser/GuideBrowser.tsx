import { Box } from '@mui/material'
import { CourseCard } from '../CourseCard'
import { courseProgress, useGuideProgress } from '../../hooks/useGuideProgress'
import type { Course } from '../../api/tutorialsApi'

export interface GuideBrowserProps {
  courses: Course[]
  // Where Back on a course page returns to.
  returnTo?: string
}

// docs/specs/173-guides-as-courses.md rule 1: the guides landing is a grid of course cards (the role tabs of spec 167 are gone).
export function GuideBrowser({ courses, returnTo }: GuideBrowserProps) {
  const { progress } = useGuideProgress()
  return (
    <Box data-testid="guide-browser" sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' }, gap: 2.25 }}>
      {courses.map((course) => {
        const { done, started } = courseProgress(course, progress)
        return <CourseCard key={course.id} course={course} done={done} started={started} returnTo={returnTo} />
      })}
    </Box>
  )
}
