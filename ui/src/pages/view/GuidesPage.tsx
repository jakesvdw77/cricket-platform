import { Navigate, useSearchParams } from 'react-router-dom'
import { Box, Container, Typography } from '@mui/material'
import { Button } from '../../components/Button'
import { GuideBrowser } from '../../components/GuideBrowser'
import { EmptyState } from '../../components/EmptyState'
import { audienceFromParam, courseHref, useCourses } from '../../api/tutorialsApi'
import { BRAND, FONT_DISPLAY } from '../../brandTokens'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

// docs/specs/173-guides-as-courses.md rule 1: the public landing of course cards at /guides (root domain and club addresses). An old
// ?for=parent link goes to that role's course.
export default function GuidesPage() {
  const { data: courses = [], isLoading } = useCourses()
  const [params] = useSearchParams()
  useDocumentTitle('Guides | Cricket Legend')

  const audience = audienceFromParam(params.get('for'))
  const target = audience ? courses.find((course) => course.audience === audience && course.status === 'live') : undefined
  if (target) return <Navigate to={courseHref(target)} replace />

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: BRAND.groundMid, color: BRAND.ink900, py: { xs: 3, md: 5 } }}>
      <Container maxWidth={false} sx={{ maxWidth: 1120 }}>
        <Box sx={{ mb: 2 }}>
          <Button variant="secondary" size="compact" component="a" href="/">
            Back
          </Button>
        </Box>
        <Typography component="h1" sx={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: { xs: 32, md: 44 }, lineHeight: 1.05, letterSpacing: '0.03em', textTransform: 'uppercase', color: BRAND.green900, mb: 1 }}>
          Guides
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          Short video courses for everyone at the club. Choose yours and watch in order, or jump to what you need.
        </Typography>
        {isLoading && <Typography color="text.secondary">Loading the guides</Typography>}
        {!isLoading && courses.length === 0 && <EmptyState title="No guides yet" description="Check back soon." />}
        {courses.length > 0 && <GuideBrowser courses={courses} returnTo="/guides" />}
      </Container>
    </Box>
  )
}
