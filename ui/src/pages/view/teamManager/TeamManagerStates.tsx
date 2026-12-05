import { Alert, Box, Skeleton, Typography } from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../../components/Button'
import { creamAlpha } from '../../../brandTokens'
import { HubPageHeader } from '../myPlayers/HubPageHeader'
import { HUB, hubGoldButton } from '../myPlayers/hubStyle'
import { TEAM_MANAGER_HOME } from './utils/teamManagerFormat'

// docs/specs/164 rule 8: the answers the Team Manager pages give instead of a content error: the access window has closed, the record is not
// there, or the read failed. Shared by the match and squad pages.
// `home` is where the button goes (default: the Team Manager's My Matches; the Match Scorer view passes its own).
export function EndedState({ title, text, home = TEAM_MANAGER_HOME }: { title: string; text: string; home?: string }) {
  const navigate = useNavigate()
  return (
    <>
      <HubPageHeader title="Access Ended" />
      <Box data-testid="team-manager-ended" sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', justifyItems: 'center', gap: 1.5, py: 5, px: 2, textAlign: 'center', border: `1px dashed ${creamAlpha(0.25)}`, borderRadius: 2 }}>
        <Typography component="h2" sx={{ fontFamily: HUB.display, fontWeight: 700, fontSize: 24, color: HUB.sand }}>{title}</Typography>
        <Typography sx={{ fontSize: 15, color: HUB.muted, maxWidth: 420 }}>{text}</Typography>
        <Button size="compact" onClick={() => navigate(home)} sx={[hubGoldButton, { minHeight: 44 }] as never}>Back To My Matches</Button>
      </Box>
    </>
  )
}

export function NotFoundState({ what }: { what: string }) {
  return (
    <>
      <HubPageHeader title="Not Found" />
      <Alert severity="info" data-testid="team-manager-missing">{what} is not available</Alert>
    </>
  )
}

export function BlockedState({ text }: { text: string }) {
  return (
    <>
      <HubPageHeader title="Squad" />
      <Alert severity="info" data-testid="team-manager-blocked">{text}</Alert>
    </>
  )
}

export function LoadFailed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <Alert severity="error" action={<Button variant="secondary" size="compact" onClick={onRetry}>Retry</Button>}>
      We could not load {what}. Please try again.
    </Alert>
  )
}

export function PageSkeleton() {
  return (
    <Box aria-busy="true" sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
      {[104, 160, 240].map((height) => <Skeleton key={height} variant="rounded" height={height} sx={{ bgcolor: creamAlpha(0.12) }} />)}
    </Box>
  )
}
