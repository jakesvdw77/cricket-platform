import { Link as RouterLink, useParams } from 'react-router-dom'
import { Box, Container, Link, Typography } from '@mui/material'
import { Button } from '../../components/Button'
import { GuideVideo } from '../../components/GuideCard'
import { courseForGuide, courseHref, formatGuideLength, guideAudienceLabel, paramForAudience, useCourses, useGuides } from '../../api/tutorialsApi'
import { BRAND, FONT_DISPLAY } from '../../brandTokens'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

// docs/specs/167-tutorial-guides.md rule 4: one guide on its own public page (the link to put in an email). It has no shell and
// needs no sign-in, so it works on the root domain and on every club address.
function formatChecked(value: string | null): string | null {
  if (!value) return null
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}

export default function GuidePage() {
  const { id } = useParams<{ id: string }>()
  const { data: guides, isLoading } = useGuides()
  const { data: courses = [] } = useCourses()
  const guide = guides?.find((entry) => entry.id === id)
  const course = guide ? courseForGuide(courses, guide.id) : undefined
  const others = (guides ?? []).filter((entry) => entry.id !== id)
  useDocumentTitle(guide ? `${guide.title} | Cricket Legend` : 'Guide | Cricket Legend')

  // The public guides listing (docs/specs/167 slice 2), on the root domain and on every club address; the guide's own role is preselected.
  const backHref = guide && paramForAudience(guide.audience) ? `/guides?for=${paramForAudience(guide.audience)}` : '/guides'
  const checked = guide ? formatChecked(guide.lastChecked) : null

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: BRAND.groundMid, color: BRAND.ink900, py: { xs: 3, md: 5 } }}>
      <Container maxWidth={false} sx={{ maxWidth: { xs: 840, lg: 960 } }}>
        <Box sx={{ mb: 2 }}>
          <Button variant="secondary" size="compact" component={RouterLink} to={backHref}>
            Back To Guides
          </Button>
        </Box>

        {isLoading && <Typography color="text.secondary">Loading the guide</Typography>}

        {!isLoading && !guide && (
          <Box data-testid="guide-not-found" sx={{ bgcolor: 'background.paper', border: `1px solid ${BRAND.cardLine}`, borderRadius: '6px', p: 3 }}>
            <Typography component="h1" variant="h5" sx={{ mb: 1 }}>
              We could not find that guide
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              It may have been moved or renamed. All our guides are on one page.
            </Typography>
            <Button size="compact" component={RouterLink} to={backHref}>
              See All Guides
            </Button>
          </Box>
        )}

        {guide && (
          <>
            <Typography component="h1" sx={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: { xs: 32, md: 44 }, lineHeight: 1.05, letterSpacing: '0.03em', textTransform: 'uppercase', color: BRAND.green900, mb: 1 }}>
              {guide.title}
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }} data-testid="guide-meta">
              {[guideAudienceLabel(guide.audience), guide.durationSeconds > 0 ? formatGuideLength(guide.durationSeconds) : null, checked ? `Last checked ${checked}` : null]
                .filter(Boolean)
                .join(' · ')}
            </Typography>
            <GuideVideo guide={guide} />
            {guide.summary && <Typography sx={{ mt: 2, fontSize: 17, lineHeight: 1.5 }}>{guide.summary}</Typography>}
            {course && (
              <Typography sx={{ mt: 2 }}>
                Part of the{' '}
                <Link component={RouterLink} to={`${courseHref(course)}?lesson=${guide.id}`} underline="always" sx={{ fontWeight: 600 }}>
                  {course.title}
                </Link>
              </Typography>
            )}
          </>
        )}

        {guide && others.length > 0 && (
          <Box component="section" aria-labelledby="more-guides" sx={{ mt: 5 }}>
            <Typography id="more-guides" component="h2" variant="h6" sx={{ mb: 1 }}>
              More guides
            </Typography>
            <Link component={RouterLink} to="/guides" underline="always" sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, fontWeight: 600, mb: 1 }}>
              See all guides
            </Link>
            <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1 }}>
              {others.map((other) => (
                <li key={other.id}>
                  <Link component={RouterLink} to={`/guides/${other.id}`} underline="hover" sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, fontWeight: 600 }}>
                    {other.title}
                  </Link>
                  <Typography component="span" color="text.secondary" sx={{ ml: 1, fontSize: 14 }}>
                    {guideAudienceLabel(other.audience)}
                    {other.durationSeconds > 0 ? ` · ${formatGuideLength(other.durationSeconds)}` : ''}
                  </Typography>
                </li>
              ))}
            </Box>
          </Box>
        )}
      </Container>
    </Box>
  )
}
