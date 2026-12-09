import { useState } from 'react'
import { Alert, Box, Skeleton, Typography } from '@mui/material'
import { alpha } from '@mui/material/styles'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { PhoneInput } from '../../components/PhoneInput'
import { useInvitationAction, useMyInvitations } from '../../api/meApi'
import type { MyInvitation } from '../../api/meApi'
import { formatDateTime } from '../../utils/publicAvailabilityFormat'
import { HubFooterButton, HubFrame } from './myPlayers/HubFrame'
import { HUB, darkFieldSx, hubGoldButton, hubOutlineButton, hubTouchMinHeight } from './myPlayers/hubStyle'
import { creamAlpha, blackAlpha } from '../../brandTokens'

// docs/specs/119 slice 4: invitations to manage a player, in the dark console. Accepting an invitation that makes you the
// main agent asks for a confirm first, inside the tile (nothing opens over the console).
export function InvitationTile({ invitation, prominent = false }: { invitation: MyInvitation; prominent?: boolean }) {
  const accept = useInvitationAction('accept')
  const decline = useInvitationAction('decline')
  const [confirming, setConfirming] = useState(false)
  // docs/specs/164 rule 8: a contact may give their phone now, so the junior's team manager can reach them on match day.
  const [phone, setPhone] = useState('')
  const [nudging, setNudging] = useState(false)
  const [nudged, setNudged] = useState(false)
  const busy = accept.isPending || decline.isPending
  const failed = accept.isError || decline.isError
  // docs/specs/169: on the Hub's first screen the card is a sentence with 44 px buttons on a phone.
  // docs/specs/171: a contact manages the player; the player's own login is the player's own access.
  const ownLogin = invitation.level === 'PLAYER'
  // docs/specs/171: a follower sees statistics and results only.
  const follower = invitation.level === 'FOLLOWER'
  const askPhone = invitation.level === 'CONTACT'
  const acceptNow = () => accept.mutate({ linkId: invitation.linkId, phone })
  // docs/specs/164 rule 8 (owner, 2026-12-08): a soft nudge, not a block. Accepting a junior's main-contact invitation with no phone asks once.
  const proceed = () => (invitation.makeMain ? setConfirming(true) : acceptNow())
  const onAccept = () => {
    if (invitation.phoneWanted && phone.trim() === '' && !nudged) {
      setNudging(true)
      return
    }
    proceed()
  }
  const addNumber = () => {
    setNudging(false)
    setTimeout(() => document.querySelector<HTMLInputElement>('[data-testid="invitation-phone"] input')?.focus(), 0)
  }
  const acceptAnyway = () => {
    setNudging(false)
    setNudged(true)
    proceed()
  }
  const buttonSx = prominent ? { ...hubTouchMinHeight(32), flex: { xs: 1, sm: 'none' } } : {}

  return (
    <Box data-testid="invitation-tile" sx={{ border: 1, borderColor: prominent ? HUB.gold : HUB.line, bgcolor: prominent ? alpha(HUB.gold, 0.12) : HUB.panelDark, borderRadius: '4px', p: 2, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.25 }}>
      <Box>
        {prominent ? (
          <Typography component="h2" sx={{ fontFamily: HUB.display, fontWeight: 700, fontSize: 24, letterSpacing: '.02em', lineHeight: 1.15, overflowWrap: 'anywhere' }}>
            {follower
              ? `${invitation.invitedByName} invited you to follow ${invitation.playerName}`
              : ownLogin
              ? `${invitation.invitedByName} invited you to use ${invitation.playerName}'s own login at ${invitation.clubName}`
              : `${invitation.invitedByName} invited you to manage ${invitation.playerName} at ${invitation.clubName}`}
          </Typography>
        ) : (
          <>
            <Typography sx={{ fontFamily: HUB.display, fontWeight: 700, fontSize: 26, letterSpacing: '.02em', textTransform: 'uppercase', lineHeight: 1.1, overflowWrap: 'anywhere' }}>
              {invitation.playerName}
            </Typography>
            <Typography fontSize={14} sx={{ color: HUB.muted }}>
              {invitation.clubName} · Invited by {invitation.invitedByName}
            </Typography>
          </>
        )}
        <Typography fontSize={13} sx={{ color: HUB.muted }}>
          Expires {formatDateTime(invitation.expiresAt)}
        </Typography>
        {follower && (
          <Typography fontSize={14} fontWeight={600} sx={{ color: HUB.gold, mt: 0.5 }}>
            Followers see stats and results only.
          </Typography>
        )}
        {ownLogin && (
          <Typography fontSize={14} fontWeight={600} sx={{ color: HUB.gold, mt: 0.5 }}>
            This is {invitation.playerName.split(' ')[0]}'s own login, not a contact
          </Typography>
        )}
        {invitation.makeMain && (
          <Typography fontSize={14} fontWeight={600} sx={{ color: HUB.gold, mt: 0.5 }}>
            You would be the main contact for {invitation.playerName.split(' ')[0]} (parent, guardian or cricket agent)
          </Typography>
        )}
      </Box>
      {askPhone && !confirming && !nudging && (
        <Box data-testid="invitation-phone" sx={{ display: 'grid', gap: 0.5, maxWidth: 360, ...darkFieldSx }}>
          <PhoneInput label="Your phone (optional)" value={phone} onChange={setPhone} />
          <Typography fontSize={13} sx={{ color: HUB.muted }}>
            So the team manager can reach {invitation.playerName.split(' ')[0]}'s family on match day. It is never shown to other families.
          </Typography>
        </Box>
      )}
      {nudging && (
        <Box role="alert" data-testid="invitation-phone-nudge" sx={{ border: 1, borderColor: HUB.gold, borderRadius: '4px', p: 1.5, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1 }}>
          <Typography fontSize={14}>
            Without a number, the team manager cannot reach {invitation.playerName.split(' ')[0]}'s family on match day. Accept without a number?
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Button size="compact" sx={{ ...hubGoldButton, ...buttonSx }} onClick={addNumber}>
              Add Number
            </Button>
            <Button variant="secondary" size="compact" sx={{ ...hubOutlineButton, ...buttonSx }} onClick={acceptAnyway}>
              Accept Anyway
            </Button>
          </Box>
        </Box>
      )}
      {confirming ? (
        <Box role="alert" sx={{ border: 1, borderColor: HUB.gold, borderRadius: '4px', p: 1.5, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1 }}>
          <Typography fontSize={14}>
            Accept and become the main contact for {invitation.playerName}?
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Button size="compact" sx={{ ...hubGoldButton, ...buttonSx }} disabled={busy} onClick={acceptNow}>
              {accept.isPending ? 'Accepting…' : 'Yes, accept'}
            </Button>
            <Button variant="secondary" size="compact" sx={{ ...hubOutlineButton, ...buttonSx }} disabled={busy} onClick={() => setConfirming(false)}>
              Not now
            </Button>
          </Box>
        </Box>
      ) : !nudging && (
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button size="compact" sx={{ ...hubGoldButton, ...buttonSx }} disabled={busy} onClick={onAccept}>
            Accept
          </Button>
          <Button variant="secondary" size="compact" sx={{ ...hubOutlineButton, ...buttonSx }} disabled={busy} onClick={() => decline.mutate(invitation.linkId)}>
            Decline
          </Button>
        </Box>
      )}
      {failed && <Alert severity="error">We could not do that. The invitation may have expired or been cancelled.</Alert>}
    </Box>
  )
}

// The list, shared by the standalone page below and the Player Hub's Account, Invitations panel (docs/specs/121).
export function InvitationsList() {
  const invitations = useMyInvitations()
  const list = invitations.data ?? []
  return (
    <>
      {invitations.isLoading && <Skeleton variant="rounded" height={120} sx={{ bgcolor: creamAlpha(.12) }} />}
      {invitations.isError && <Alert severity="error">We could not load your invitations. Please try again later.</Alert>}
      {invitations.data && list.length === 0 && (
        <Box sx={{ border: 1, borderStyle: 'dashed', borderColor: HUB.line, borderRadius: '4px', p: 2.5, bgcolor: blackAlpha(.22), color: HUB.muted }}>No invitations waiting.</Box>
      )}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
        {list.map((invitation) => (
          <InvitationTile key={invitation.linkId} invitation={invitation} />
        ))}
      </Box>
    </>
  )
}

export default function MyInvitationsPage() {
  const navigate = useNavigate()
  return (
    <HubFrame title="Invitations" maxWidth={720} testId="my-invitations-page" footer={<HubFooterButton onClick={() => navigate('/account/options')}>Back to account</HubFooterButton>}>
      <InvitationsList />
    </HubFrame>
  )
}
