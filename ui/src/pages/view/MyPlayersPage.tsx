import { Alert, Avatar, Box, ButtonBase, Chip, Skeleton, Typography } from '@mui/material'
import { alpha } from '@mui/material/styles'
import PersonAddAlt1OutlinedIcon from '@mui/icons-material/PersonAddAlt1Outlined'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useMyPlayers } from '../../api/myPlayersApi'
import { useMyFollowing } from '../../api/followingApi'
import { useMyInvitations, useMyLinkRequests } from '../../api/meApi'
import { InvitationTile } from './MyInvitationsPage'
import { MyLinkRequests } from './MyLinkRequests'
import { HubFooterButton, HubFrame } from './myPlayers/HubFrame'
import { Button } from '../../components/Button'
import { CLUB_APPROVES_COPY, HUB, hubGoldButton, hubHeading, hubTouchMinHeight } from './myPlayers/hubStyle'
import { useProfileSwitch } from '../../hooks/useProfileSwitch'
import { creamAlpha, blackAlpha, GOLD_DISC_GRADIENT } from '../../brandTokens'

// docs/specs/119 3C: /account is the picker, in the same dark console as the player hub. One tile per player (own record
// first); choosing one opens that player's hub. A person with exactly one player skips the picker.
const playerPath = (key: string) => `/account/players/${key}`

// The "Link more players" tile: the same size as a player tile, dashed gold, at the end of the grid.
function LinkMoreTile({ onClick }: { onClick: () => void }) {
  return (
    <ButtonBase
      onClick={onClick}
      data-testid="link-more-players"
      sx={{
        width: '100%',
        minHeight: 176,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 1,
        p: 2.5,
        textAlign: 'center',
        bgcolor: alpha(HUB.gold, 0.06),
        border: 2,
        borderStyle: 'dashed',
        borderColor: alpha(HUB.gold, 0.7),
        borderRadius: '4px',
        color: HUB.gold,
        '&:hover': { borderColor: HUB.gold, bgcolor: alpha(HUB.gold, 0.14) },
        '&.Mui-focusVisible': { outline: `2px solid ${HUB.gold}`, outlineOffset: 2 },
        '@media (prefers-reduced-motion: no-preference)': { transition: 'background-color .15s, border-color .15s' },
      }}
    >
      <PersonAddAlt1OutlinedIcon sx={{ fontSize: 44 }} />
      <Typography sx={{ fontFamily: HUB.display, fontWeight: 700, fontSize: 26, lineHeight: 1.05, letterSpacing: '.04em', textTransform: 'uppercase' }}>Link more players</Typography>
      <Typography sx={{ fontSize: 14, color: HUB.muted }}>Find players you manage</Typography>
    </ButtonBase>
  )
}

export default function MyPlayersPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const players = useMyPlayers()
  const requests = useMyLinkRequests()
  // The footer's way out is Switch profile (the chooser); Back to club is the link in the page corner (AccountShell). Owner, 2026-11-06.
  const canSwitchProfile = Boolean(useProfileSwitch())
  const invitations = useMyInvitations()
  const following = useMyFollowing()
  const invitationCount = invitations.data?.length ?? 0
  const list = players.data ?? []

  const legacy = params.get('player')
  if (legacy && list.some((p) => p.key === legacy)) return <Navigate to={playerPath(legacy)} replace />
  // docs/specs/171: a person who holds no player but follows some has the Following list as their Hub home (a waiting invitation still shows first).
  if (!players.isLoading && !players.isError && list.length === 0 && !invitations.isLoading && invitationCount === 0 && (following.data?.length ?? 0) > 0) {
    return <Navigate to="/account/following" replace />
  }
  // A single player skips the picker, unless an invitation is waiting (it is only reachable from here and the hub menu).
  if (list.length === 1 && !invitations.isLoading && invitationCount === 0) return <Navigate to={playerPath(list[0].key)} replace />

  const open = (requests.data ?? []).some((r) => r.status === 'PENDING' || r.status === 'DECLINED')
  const grid = { display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' } }

  let body
  if (players.isLoading) {
    body = (
      <Box aria-busy="true" aria-label="Loading your players" sx={grid}>
        <Skeleton variant="rounded" height={176} sx={{ bgcolor: creamAlpha(.12) }} />
        <Skeleton variant="rounded" height={176} sx={{ bgcolor: creamAlpha(.12) }} />
      </Box>
    )
  } else if (players.isError) {
    body = <Alert severity="error">Something went wrong loading your players. Please try again later.</Alert>
  } else if (list.length === 0 && (invitations.isLoading || invitationCount > 0 || following.isLoading)) {
    // A waiting invitation is the next step: only its card is shown. Accepting or declining refreshes this, and the choices return if nothing is linked.
    body = null
  } else if (list.length === 0) {
    body = (
      <Box sx={{ border: 1, borderStyle: 'dashed', borderColor: HUB.line, borderRadius: '4px', p: 2.75, bgcolor: blackAlpha(.22), color: HUB.muted }}>
        <Box component="b" sx={{ display: 'block', color: HUB.cream, fontFamily: HUB.display, fontSize: 24, letterSpacing: '.06em', textTransform: 'uppercase', fontWeight: 600, mb: 0.5 }}>
          No players yet
        </Box>
        Once a club links you to a player, they appear here.
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
          <Button size="compact" sx={{ ...hubGoldButton, ...hubTouchMinHeight(32) }} onClick={() => navigate('/welcome?as=player')}>
            I Am A Player
          </Button>
          <Button size="compact" sx={{ ...hubGoldButton, ...hubTouchMinHeight(32) }} onClick={() => navigate('/welcome?as=parent')}>
            I Am A Parent, Guardian Or Cricket Agent
          </Button>
        </Box>
        <Typography fontSize={13} sx={{ mt: 1.25, color: HUB.muted }}>
          {CLUB_APPROVES_COPY}
        </Typography>
      </Box>
    )
  } else {
    body = (
      <Box role="list" aria-label="Player Hub" sx={grid}>
        {list.map((p) => (
          <Box key={p.key} role="listitem" sx={{ display: 'flex' }}>
            <ButtonBase
              onClick={() => navigate(playerPath(p.key))}
              aria-label={`${p.firstName} ${p.lastName}`}
              sx={{
                width: '100%',
                minHeight: 176,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 1.5,
                p: 2.5,
                textAlign: 'center',
                bgcolor: blackAlpha(.30),
                border: 1,
                borderColor: HUB.line,
                borderRadius: '4px',
                color: HUB.cream,
                '&:hover': { borderColor: HUB.gold, bgcolor: alpha(HUB.gold, 0.1) },
                '&.Mui-focusVisible': { borderColor: HUB.gold, outline: `2px solid ${HUB.gold}`, outlineOffset: 2 },
                '@media (prefers-reduced-motion: no-preference)': { transition: 'background-color .15s, border-color .15s' },
              }}
            >
              <Avatar
                src={p.photoUrl ?? undefined}
                alt=""
                sx={{ width: 92, height: 92, border: `3px solid ${HUB.cream}`, fontFamily: HUB.display, fontWeight: 700, fontSize: 34, color: HUB.ink, background: GOLD_DISC_GRADIENT }}
              >
                {`${p.firstName[0] ?? ''}${p.lastName[0] ?? ''}`.toUpperCase()}
              </Avatar>
              <Box sx={{ minWidth: 0, width: '100%' }}>
                <Typography sx={{ fontFamily: HUB.display, fontWeight: 700, fontSize: 26, lineHeight: 1.05, letterSpacing: '.02em', textTransform: 'uppercase', overflowWrap: 'anywhere' }}>
                  {p.firstName} {p.lastName}
                </Typography>
                {p.self && <Chip size="small" label="You" sx={{ mt: 0.75, height: 20, bgcolor: HUB.gold, color: HUB.ink, fontWeight: 700 }} />}
              </Box>
            </ButtonBase>
          </Box>
        ))}
        <Box role="listitem" sx={{ display: 'flex' }}>
          <LinkMoreTile onClick={() => navigate('/welcome')} />
        </Box>
      </Box>
    )
  }

  return (
    <HubFrame
      title="Player Hub"
      panel="clear"
      glass={0.4}
      maxWidth={1320}
      testId="my-players-page"
      footer={canSwitchProfile ? <HubFooterButton onClick={() => navigate('/choose-profile')}>Switch profile</HubFooterButton> : undefined}
    >
      {(invitations.data ?? []).map((invitation) => (
        <InvitationTile key={invitation.linkId} invitation={invitation} prominent />
      ))}
      {body}
      {open && (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }} data-testid="my-requests">
          <Typography component="h2" sx={hubHeading}>
            My requests
          </Typography>
          <MyLinkRequests statuses={['PENDING', 'DECLINED']} dark />
        </Box>
      )}
    </HubFrame>
  )
}
