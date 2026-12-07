import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { Alert, Box, Skeleton, Typography } from '@mui/material'
import { alpha } from '@mui/material/styles'
import { isAxiosError } from 'axios'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../../components/Button'
import { PageBackdrop } from '../../../components/PageBackdrop'
import { useAcceptFollowInvite, useDeclineFollowInvite, useFollowInvitePreview } from '../../../api/followingApi'
import { keycloak } from '../../../auth/keycloak'
import { useKeycloakSettled } from '../../../auth/sessionExpiry'
import { clearPendingFollowToken, storePendingFollowToken } from '../../../utils/pendingFollow'
import { HUB, hubGoldButton, hubOutlineButton, hubTouchMinHeight } from '../myPlayers/hubStyle'
import { blackAlpha } from '../../../brandTokens'
import { FOLLOWING_HOME } from './followingPaths'

// docs/specs/171 (slice 2B), mockup 4: /follow/:token, the page a share link opens. Following is invite-only: whoever opens a valid link signed in
// (with a verified email) and taps Follow follows the player, and the link stops working. A signed-out visitor's token is kept for this tab
// (sessionStorage) while they sign in or create an account, and /post-login brings them back here. A used, expired, cancelled or made-up
// link all look the same: one neutral line. Hub copy: first names; no player name beyond the first name is shown before accepting.
function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? 'their club'
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

const errorCodeOf = (error: unknown): string | undefined => (isAxiosError(error) ? (error.response?.data as { code?: string } | undefined)?.code : undefined)
const statusOf = (error: unknown): number | undefined => (isAxiosError(error) ? error.response?.status : undefined)

function Card({ children, testId }: { children: ReactNode; testId: string }) {
  return (
    <PageBackdrop>
      <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
        <Box data-testid={testId} sx={{ width: '100%', maxWidth: 480, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5, p: 2.5, color: HUB.cream, border: 1, borderColor: HUB.gold, borderRadius: '6px', bgcolor: alpha(HUB.ink, 0.86) }}>
          {children}
        </Box>
      </Box>
    </PageBackdrop>
  )
}

const headingSx = { fontFamily: HUB.display, fontWeight: 700, fontSize: 26, lineHeight: 1.15, letterSpacing: '.02em', overflowWrap: 'anywhere' } as const
const buttonSx = { ...hubTouchMinHeight(32), flex: { xs: 1, sm: 'none' } } as const

export default function FollowInvitePage() {
  const { token = '' } = useParams()
  const navigate = useNavigate()
  const settled = useKeycloakSettled()
  const signedIn = settled && Boolean(keycloak.authenticated)
  const preview = useFollowInvitePreview(token, signedIn)
  const accept = useAcceptFollowInvite()
  const decline = useDeclineFollowInvite()

  // Signed out: remember the link for this tab until sign in or account creation is done.
  useEffect(() => {
    if (settled && !signedIn && token) storePendingFollowToken(token)
  }, [settled, signedIn, token])

  const invalid = (preview.isError && statusOf(preview.error) === 404) || (accept.isError && statusOf(accept.error) === 404)
  useEffect(() => {
    if (invalid) clearPendingFollowToken()
  }, [invalid])

  if (!settled) return <Card testId="follow-invite-loading"><Skeleton variant="rounded" height={120} /></Card>

  if (!signedIn) {
    return (
      <Card testId="follow-invite-signed-out">
        <Typography component="h1" sx={headingSx}>Follow A Player</Typography>
        <Typography fontSize={15}>Someone has invited you to follow a player. Log in or create an account to see the invitation.</Typography>
        <Typography fontSize={14} sx={{ color: HUB.gold }}>Followers see stats and results only.</Typography>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button size="compact" sx={{ ...hubGoldButton, ...buttonSx }} onClick={() => navigate('/login')}>Log In</Button>
          <Button variant="secondary" size="compact" sx={{ ...hubOutlineButton, ...buttonSx }} onClick={() => navigate('/register')}>Create An Account</Button>
        </Box>
      </Card>
    )
  }

  if (invalid) {
    return (
      <Card testId="follow-invite-invalid">
        <Typography component="h1" sx={headingSx}>Follow A Player</Typography>
        <Typography fontSize={15}>This link is no longer valid. Ask the main contact for a new one.</Typography>
        <Box>
          <Button size="compact" sx={{ ...hubGoldButton, ...buttonSx }} onClick={() => navigate('/account')}>Continue</Button>
        </Box>
      </Card>
    )
  }

  if (preview.isError) {
    return (
      <Card testId="follow-invite-error">
        <Alert severity="error" action={<Button variant="secondary" size="compact" onClick={() => void preview.refetch()}>Retry</Button>}>
          We could not open this link. Please try again.
        </Alert>
      </Card>
    )
  }

  if (!preview.data) return <Card testId="follow-invite-loading"><Skeleton variant="rounded" height={120} /></Card>

  const { firstName, clubNames } = preview.data
  const busy = accept.isPending || decline.isPending
  const acceptCode = errorCodeOf(accept.error)
  const acceptStatus = statusOf(accept.error)
  let failure: string | null = null
  if (accept.isError && acceptStatus !== 404) {
    if (acceptCode === 'EMAIL_NOT_VERIFIED') failure = 'Please verify your email address first. Check your inbox for the verification email, then sign in again.'
    else if (acceptStatus === 400) failure = `This is ${firstName}'s own record, so there is nothing to follow.`
    else if (acceptStatus === 409) failure = `You are already connected to ${firstName}.`
    else failure = 'We could not do that. Please try again.'
  }
  if (decline.isError) failure = 'We could not do that. Please try again.'

  return (
    <Card testId="follow-invite">
      <Typography component="h1" sx={headingSx}>{`Follow ${firstName} at ${joinNames(clubNames)}?`}</Typography>
      <Typography fontSize={14} fontWeight={600} sx={{ color: HUB.gold }}>Followers see stats and results only.</Typography>
      {failure && <Alert severity={acceptStatus === 409 ? 'info' : 'error'}>{failure}</Alert>}
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button
          size="compact"
          sx={{ ...hubGoldButton, ...buttonSx }}
          disabled={busy}
          onClick={() =>
            accept.mutate(token, {
              onSuccess: (followed) => {
                clearPendingFollowToken()
                navigate(`${FOLLOWING_HOME}/${followed.linkId}`, { replace: true })
              },
            })
          }
        >
          {accept.isPending ? 'Following…' : 'Follow'}
        </Button>
        <Button
          variant="secondary"
          size="compact"
          sx={{ ...hubOutlineButton, ...buttonSx, bgcolor: blackAlpha(0.28) }}
          disabled={busy}
          onClick={() =>
            decline.mutate(token, {
              onSuccess: () => {
                clearPendingFollowToken()
                navigate('/account', { replace: true })
              },
            })
          }
        >
          No Thanks
        </Button>
      </Box>
    </Card>
  )
}
