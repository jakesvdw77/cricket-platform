import { useLocation } from 'react-router-dom'
import { Box, CircularProgress, Typography } from '@mui/material'
import { CourseCard } from '../../components/CourseCard'
import { EmptyState } from '../../components/EmptyState'
import { GuideCard } from '../../components/GuideCard'
import { ManageScreenHeader } from '../../components/ManageScreenHeader'
import { courseHref, guidesByPrimary, useCourses, useGuides } from '../../api/tutorialsApi'
import { courseProgress, useGuideProgress } from '../../hooks/useGuideProgress'
import { currentOrigin, withReturnTo } from '../../utils/returnTo'
import type { Guide } from '../../api/tutorialsApi'

// docs/specs/167-tutorial-guides.md rule 5: the club manager's Tutorials page (Help menu). "For You" is what a club manager needs first:
// the club manager guides, then the team manager and scorer guides they hand to the people they assign. "Courses" lists the course cards (spec 173 rule 7); opening one carries a returnTo so Back returns here.

const gridSx = { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' }, gap: 2 } as const

export function forYouGuides(guides: Guide[]): Guide[] {
  return [...guidesByPrimary(guides, 'CLUB_MANAGER'), ...guidesByPrimary(guides, 'TEAM_MANAGER'), ...guidesByPrimary(guides, 'SCORER')]
}

function Cards({ guides }: { guides: Guide[] }) {
  return (
    <Box sx={gridSx}>
      {guides.map((guide) => (
        <GuideCard key={guide.id} guide={guide} pageHref={`/guides/${guide.id}`} />
      ))}
    </Box>
  )
}

export default function TutorialsPage() {
  const { data: guides = [], isLoading } = useGuides()
  const { data: courses = [] } = useCourses()
  const { progress } = useGuideProgress()
  const location = useLocation()
  const forYou = forYouGuides(guides)

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, md: 2 } }}>
      <ManageScreenHeader title="Tutorials" />

      {isLoading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress aria-label="Loading tutorials" />
        </Box>
      )}

      {!isLoading && guides.length === 0 && <EmptyState title="No tutorials yet" description="Short how-to videos will appear here." />}

      {forYou.length > 0 && (
        <Box component="section" aria-labelledby="tutorials-for-you" data-testid="tutorials-for-you">
          <Typography id="tutorials-for-you" component="h2" variant="h6" sx={{ mb: 1.5 }}>
            For You
          </Typography>
          <Cards guides={forYou} />
        </Box>
      )}

      {courses.length > 0 && (
        <Box component="section" aria-labelledby="tutorials-courses" data-testid="tutorials-courses">
          <Typography id="tutorials-courses" component="h2" variant="h6" sx={{ mb: 1.5 }}>
            Courses
          </Typography>
          <Box sx={gridSx}>
            {courses.map((course) => {
              const { done, started } = courseProgress(course, progress)
              return <CourseCard key={course.id} course={course} done={done} started={started} href={withReturnTo(courseHref(course), currentOrigin(location), 'Tutorials')} />
            })}
          </Box>
        </Box>
      )}
    </Box>
  )
}
