import { useState } from 'react'
import { Alert, Box, Chip, IconButton, Menu, MenuItem, Typography } from '@mui/material'
import { alpha } from '@mui/material/styles'
import MoreVertIcon from '@mui/icons-material/MoreVert'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import type { MyPlayerAgent } from '../../../api/myPlayersApi'
import { useRemoveMyLink } from '../../../api/meApi'
import { HUB, darkMenuProps, hubPageHeading } from './hubStyle'

// docs/specs/171 (slice 2B), mockup 1: the Followers heading under the contacts on the main contact's Contacts page. An active follower has a
// Follower chip and Remove; an unused invitation (a link or an email) has an Invited chip, its expiry and Cancel Invite. Both are one
// DELETE /me/links/{linkId} behind a confirm. Followers have no switches: what they see is fixed (stats and results).
const expiryText = (iso?: string | null): string | null => {
  if (!iso) return null
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

function FollowerRow({ agent, playerFirstName }: { agent: MyPlayerAgent; playerFirstName: string }) {
  const remove = useRemoveMyLink()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [confirming, setConfirming] = useState(false)
  const invited = agent.status === 'INVITED'
  const action = invited ? 'Cancel Invite' : 'Remove'
  const expires = expiryText(agent.expiresAt)
  const note = invited ? `Not used yet${expires ? `, expires ${expires}` : ''}` : `Sees ${playerFirstName}'s stats and results only.`

  return (
    <Box data-testid="follower-row" sx={{ border: 1, borderColor: HUB.lineSoft, bgcolor: alpha('#fff', 0.04), borderRadius: '8px', pl: 1.5, pr: 0.5, py: 0.5, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 44 }}>
        <Typography fontWeight={600} fontSize={19} sx={{ flex: '1 1 auto', minWidth: 0, overflowWrap: 'anywhere' }}>
          {agent.name}
        </Typography>
        <Chip size="small" variant="outlined" label={invited ? 'Invited' : 'Follower'} sx={{ color: HUB.muted, borderColor: HUB.line, height: 22 }} />
        <IconButton aria-label={`${action} for ${agent.name}`} aria-haspopup="menu" disabled={!agent.linkId} onClick={(event) => setAnchor(event.currentTarget)} sx={{ width: 44, height: 44, color: HUB.cream, '&.Mui-focusVisible': { outline: `2px solid ${HUB.gold}` } }}>
          <MoreVertIcon />
        </IconButton>
      </Box>
      <Typography fontSize={13.5} sx={{ color: HUB.muted, pb: 0.75 }}>
        {note}
      </Typography>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} {...darkMenuProps}>
        <MenuItem
          sx={{ minHeight: 44 }}
          onClick={() => {
            setAnchor(null)
            setConfirming(true)
          }}
        >
          {action}
        </MenuItem>
      </Menu>
      <ConfirmDialog
        open={confirming}
        title={invited ? 'Cancel Invite?' : 'Remove Follower?'}
        description={
          <>
            {invited ? 'The link or invitation stops working at once.' : `${agent.name} will no longer see ${playerFirstName}'s stats and results.`}
            {remove.isError && <Alert severity="error" sx={{ mt: 1.5 }}>We could not do that. Please try again.</Alert>}
          </>
        }
        confirmLabel={action}
        pendingLabel="Working…"
        destructive
        pending={remove.isPending}
        onConfirm={() => agent.linkId && remove.mutate(agent.linkId, { onSuccess: () => setConfirming(false) })}
        onClose={() => setConfirming(false)}
      />
    </Box>
  )
}

export function FollowerRows({ followers, playerFirstName }: { followers: MyPlayerAgent[]; playerFirstName: string }) {
  return (
    <Box data-testid="my-player-followers" sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.25 }}>
      <Typography component="h3" sx={{ ...hubPageHeading, fontSize: 22, color: HUB.sand, minHeight: 44, display: 'flex', alignItems: 'center' }}>
        Followers
      </Typography>
      {followers.length === 0 ? (
        <Typography fontSize={15} sx={{ color: HUB.muted }}>
          No followers yet. Choose Manage Contacts, then Invite A Follower.
        </Typography>
      ) : (
        <>
          {followers.map((agent, index) => (
            <FollowerRow key={agent.linkId ?? `${agent.name}-${index}`} agent={agent} playerFirstName={playerFirstName} />
          ))}
        </>
      )}
    </Box>
  )
}
