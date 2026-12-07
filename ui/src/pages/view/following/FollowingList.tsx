import { useState } from 'react'
import { Alert, Avatar, Box, ButtonBase, IconButton, Menu, MenuItem, Skeleton, Typography } from '@mui/material'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import MoreVertIcon from '@mui/icons-material/MoreVert'
import { useNavigate } from 'react-router-dom'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import { useMyFollowing, useStopFollowing } from '../../../api/followingApi'
import type { FollowingPlayer } from '../../../api/followingApi'
import { HubPageHeader } from '../myPlayers/HubPageHeader'
import { HUB, darkMenuProps } from '../myPlayers/hubStyle'
import { blackAlpha, creamAlpha, GOLD_DISC_GRADIENT } from '../../../brandTokens'
import { followingPlayerPath } from './followingPaths'

// docs/specs/171 (slice 2B), mockup 5: the players this person follows, by name and club, each opening the read only Stats and Results. A
// follower's only action on a row is Stop Following (the kebab, with a confirm). Following a player gives access to nothing else about them.
const initialsOf = (player: FollowingPlayer) => `${player.firstName[0] ?? ''}${player.lastName[0] ?? ''}`.toUpperCase()

export function FollowingList({ returnTo }: { returnTo?: string }) {
  const navigate = useNavigate()
  const following = useMyFollowing()
  const stop = useStopFollowing()
  const [menu, setMenu] = useState<{ anchor: HTMLElement; player: FollowingPlayer } | null>(null)
  const [confirming, setConfirming] = useState<FollowingPlayer | null>(null)
  const list = following.data ?? []

  let body
  if (following.isLoading) {
    body = (
      <Box aria-busy="true" aria-label="Loading the players you follow" sx={{ display: 'grid', gap: 1, gridTemplateColumns: 'minmax(0, 1fr)' }}>
        <Skeleton variant="rounded" height={72} sx={{ bgcolor: creamAlpha(0.12) }} />
        <Skeleton variant="rounded" height={72} sx={{ bgcolor: creamAlpha(0.12) }} />
      </Box>
    )
  } else if (following.isError) {
    body = <Alert severity="error">We could not load the players you follow. Please try again later.</Alert>
  } else if (list.length === 0) {
    body = (
      <Box data-testid="following-empty" sx={{ border: 1, borderStyle: 'dashed', borderColor: HUB.line, borderRadius: '4px', p: 2.5, bgcolor: blackAlpha(0.22), color: HUB.muted }}>
        <Box component="b" sx={{ display: 'block', color: HUB.cream, fontFamily: HUB.display, fontSize: 22, letterSpacing: '.06em', textTransform: 'uppercase', fontWeight: 600, mb: 0.5 }}>
          Not following anyone yet
        </Box>
        You are not following anyone yet. Ask the main contact of a player to send you an invite link.
      </Box>
    )
  } else {
    body = (
      <Box role="list" aria-label="Following" data-testid="following-list" sx={{ display: 'grid', gap: 1, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' }, minWidth: 0 }}>
        {list.map((player) => (
          <Box key={player.linkId} role="listitem" sx={{ display: 'flex', alignItems: 'stretch', border: 1, borderColor: HUB.lineSoft, bgcolor: blackAlpha(0.3), borderRadius: '8px', minWidth: 0 }}>
            <ButtonBase
              onClick={() => navigate(followingPlayerPath(player.linkId, 'stats', returnTo))}
              aria-label={`Open ${player.firstName} ${player.lastName}`}
              sx={{ flex: 1, minWidth: 0, minHeight: 72, display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 1.5, p: '10px 6px 10px 14px', textAlign: 'left', color: HUB.cream, borderRadius: '8px', '&:hover': { bgcolor: creamAlpha(0.06) }, '&.Mui-focusVisible': { outline: `2px solid ${HUB.gold}`, outlineOffset: -2 } }}
            >
              <Avatar alt="" sx={{ width: 44, height: 44, flex: 'none', fontFamily: HUB.display, fontWeight: 700, fontSize: 18, color: HUB.ink, background: GOLD_DISC_GRADIENT }}>
                {initialsOf(player)}
              </Avatar>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography sx={{ fontWeight: 700, fontSize: 18, overflowWrap: 'anywhere' }}>
                  {player.firstName} {player.lastName}
                </Typography>
                <Typography sx={{ fontSize: 13.5, color: HUB.muted, overflowWrap: 'anywhere' }}>{player.clubs.map((club) => club.name).join(' · ')}</Typography>
              </Box>
              <ChevronRightIcon aria-hidden sx={{ color: HUB.muted, flex: 'none' }} />
            </ButtonBase>
            <IconButton
              aria-label={`More actions for ${player.firstName}`}
              aria-haspopup="menu"
              onClick={(event) => setMenu({ anchor: event.currentTarget, player })}
              sx={{ width: 44, height: 44, alignSelf: 'center', mr: 0.5, color: HUB.cream, '&.Mui-focusVisible': { outline: `2px solid ${HUB.gold}` } }}
            >
              <MoreVertIcon />
            </IconButton>
          </Box>
        ))}
      </Box>
    )
  }

  return (
    <Box data-testid="following-list-page" sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.75, minWidth: 0 }}>
      <HubPageHeader title="Following" />
      {body}
      {list.length > 0 && (
        <Typography fontSize={13.5} sx={{ color: HUB.muted }}>
          Following a player does not give access to anything else about them.
        </Typography>
      )}
      <Menu anchorEl={menu?.anchor} open={Boolean(menu)} onClose={() => setMenu(null)} {...darkMenuProps}>
        <MenuItem
          sx={{ minHeight: 44 }}
          onClick={() => {
            setConfirming(menu?.player ?? null)
            setMenu(null)
          }}
        >
          Stop Following
        </MenuItem>
      </Menu>
      <ConfirmDialog
        open={Boolean(confirming)}
        title="Stop Following?"
        description={confirming ? `${confirming.firstName} will no longer appear in your Following list. The main contact can send you a new link if you change your mind.` : ''}
        confirmLabel="Stop Following"
        pendingLabel="Stopping…"
        destructive
        pending={stop.isPending}
        onConfirm={() => confirming && stop.mutate(confirming.linkId, { onSuccess: () => setConfirming(null) })}
        onClose={() => setConfirming(null)}
      />
      {stop.isError && <Alert severity="error">We could not do that. Please try again.</Alert>}
    </Box>
  )
}
