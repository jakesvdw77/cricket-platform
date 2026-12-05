import { Alert, Box, Skeleton, Typography } from '@mui/material'
import { BrandIcon } from '../../../components/BrandIcon'
import { Button } from '../../../components/Button'
import { creamAlpha } from '../../../brandTokens'
import { useScorerMatches } from '../../../api/scorerApi'
import type { ScorerMatchSummaryDto } from '../../../api/scorerApi'
import { HubPageHeader } from '../myPlayers/HubPageHeader'
import { HUB } from '../myPlayers/hubStyle'
import { useNow } from '../myPlayers/useNow'
import { groupMatches } from '../teamManager/utils/teamManagerFormat'
import { ScorerMatchCard } from './ScorerMatchCard'

// docs/specs/165 (My Matches): the matches this person is Match Scorer of, grouped Today, Upcoming and Recent (still inside the access window; the
// server drops a match once its window closes). One column, two on a wide screen. Read only.
const listSx = { display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' }, gap: 1 } as const

function Group({ title, rows, now }: { title: string; rows: ScorerMatchSummaryDto[]; now: Date }) {
  if (rows.length === 0) return null
  return (
    <Box component="section" aria-label={title} data-testid={`matches-group-${title.toLowerCase()}`} sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1 }}>
      <Typography component="h2" sx={{ fontFamily: HUB.display, fontWeight: 600, fontSize: 14, letterSpacing: '0.18em', textTransform: 'uppercase', color: HUB.muted, m: 0 }}>{title}</Typography>
      <Box sx={listSx}>
        {rows.map((row) => <ScorerMatchCard key={row.matchId} match={row} now={now} />)}
      </Box>
    </Box>
  )
}

export default function ScorerMatchesPage() {
  const matches = useScorerMatches()
  const now = useNow()
  const rows = matches.data

  let body
  if (matches.isLoading) {
    body = (
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }} aria-busy="true">
        {[0, 1, 2].map((n) => <Skeleton key={n} variant="rounded" height={104} sx={{ bgcolor: creamAlpha(0.12) }} />)}
      </Box>
    )
  } else if (matches.isError || !rows) {
    body = (
      <Alert severity="error" action={<Button variant="secondary" size="compact" onClick={() => matches.refetch()}>Retry</Button>}>
        We could not load the matches. Please try again.
      </Alert>
    )
  } else if (rows.length === 0) {
    body = (
      <Box data-testid="scorer-matches-empty" sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', justifyItems: 'center', gap: 1, py: 5, px: 2, textAlign: 'center', border: `1px dashed ${creamAlpha(0.25)}`, borderRadius: 2 }}>
        <BrandIcon name="nav/upcoming-matches" size={56} onDark />
        <Typography component="h2" sx={{ fontSize: 18, fontWeight: 600, color: HUB.sand }}>No matches to set up</Typography>
      </Box>
    )
  } else {
    const groups = groupMatches(rows, now)
    body = (
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2 }}>
        <Group title="Today" rows={groups.today} now={now} />
        <Group title="Upcoming" rows={groups.upcoming} now={now} />
        <Group title="Recent" rows={groups.recent} now={now} />
      </Box>
    )
  }

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
      <HubPageHeader title="My Matches" />
      {body}
    </Box>
  )
}
