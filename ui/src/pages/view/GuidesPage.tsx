import { Box, Container, Typography } from '@mui/material'
import { Button } from '../../components/Button'
import { GuideBrowser } from '../../components/GuideBrowser'
import { EmptyState } from '../../components/EmptyState'
import { useGuides } from '../../api/tutorialsApi'
import { BRAND, FONT_DISPLAY } from '../../brandTokens'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

// docs/specs/167-tutorial-guides.md "Role choices": the public listing of every guide at /guides (root domain and club addresses). The
// role choice is in the address (?for=scorer), so a link can point at one role.
export default function GuidesPage() {
  const { data: guides = [], isLoading } = useGuides()
  useDocumentTitle('Guides | Cricket Legend')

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
          Short videos that show how it works. Pick the one for your role.
        </Typography>
        {isLoading && <Typography color="text.secondary">Loading the guides</Typography>}
        {!isLoading && guides.length === 0 && <EmptyState title="No guides yet" description="Check back soon." />}
        {guides.length > 0 && <GuideBrowser guides={guides} />}
      </Container>
    </Box>
  )
}
