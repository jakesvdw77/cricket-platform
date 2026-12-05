import { useEffect, useState } from 'react'
import { Alert, MenuItem, Stack, TextField, ToggleButton, Typography } from '@mui/material'
import { BrandIcon } from '../../../components/BrandIcon'
import { CompactToggleGroup } from '../../../components/CompactToggleGroup'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import type { AnnounceRoleChoices } from './announceWithRoles'

export interface AnnounceCandidate {
  playerId: string
  name: string
}

export interface AnnounceTeamDialogProps {
  open: boolean
  // The picked players who can take a role (the 12th man is left out by the caller).
  candidates: AnnounceCandidate[]
  captainMissing: boolean
  keeperMissing: boolean
  // docs/specs/163: how the side's XI is listed for the players now; the dialog starts on it (true when the side has no setting yet).
  showBattingOrder?: boolean
  pending: boolean
  errorMessage?: string | null
  onConfirm: (choices: AnnounceRoleChoices) => void
  onClose: () => void
}

// docs/specs/076-team-selection.md section 8, extended: the one announce confirmation of every Team selection page. It is
// non-blocking: a side with no captain or no wicketkeeper can still be announced, but the dialog says so and offers a
// select for each missing one. The caller saves a chosen role (keeping the others) and then announces.
export function AnnounceTeamDialog({ open, candidates, captainMissing, keeperMissing, showBattingOrder = true, pending, errorMessage, onConfirm, onClose }: AnnounceTeamDialogProps) {
  const [captainId, setCaptainId] = useState('')
  const [keeperId, setKeeperId] = useState('')
  const [battingOrder, setBattingOrder] = useState(showBattingOrder)

  useEffect(() => {
    if (open) {
      setCaptainId('')
      setKeeperId('')
      setBattingOrder(showBattingOrder)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const unchosen = (captainMissing && !captainId) || (keeperMissing && !keeperId)
  const choices: AnnounceRoleChoices = {
    ...(captainMissing && captainId ? { captainPlayerId: captainId } : {}),
    ...(keeperMissing && keeperId ? { wicketKeeperPlayerId: keeperId } : {}),
    showBattingOrder: battingOrder,
  }

  const roleSelect = (label: string, value: string, onChange: (next: string) => void) => (
    <TextField
      select
      size="small"
      fullWidth
      label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={pending}
      SelectProps={{ displayEmpty: true }}
      InputLabelProps={{ shrink: true }}
    >
      <MenuItem value="">
        <em>None</em>
      </MenuItem>
      {candidates.map((candidate) => (
        <MenuItem key={candidate.playerId} value={candidate.playerId}>
          {candidate.name}
        </MenuItem>
      ))}
    </TextField>
  )

  return (
    <ConfirmDialog
      open={open}
      title="Announce this team?"
      icon={<BrandIcon name="actions/announce-team" size={40} />}
      description={
        <Stack spacing={2}>
          <span>
            Announcing marks this team as final: it shows as announced on the match and team sheet, and the team sheet can be
            shared. Nobody is notified automatically. If you change the selection afterwards, you will need to announce it again.
          </span>
          {captainMissing && (
            <Alert severity="warning" icon={false} sx={{ '& .MuiAlert-message': { width: '100%' } }}>
              <Stack spacing={1.5}>
                <span>No captain selected.</span>
                {roleSelect('Captain', captainId, setCaptainId)}
              </Stack>
            </Alert>
          )}
          {keeperMissing && (
            <Alert severity="warning" icon={false} sx={{ '& .MuiAlert-message': { width: '100%' } }}>
              <Stack spacing={1.5}>
                <span>No wicketkeeper selected.</span>
                {roleSelect('Wicketkeeper', keeperId, setKeeperId)}
              </Stack>
            </Alert>
          )}
          {/* docs/specs/163: parents can read the batting order as a ranking; the manager decides what the players see. */}
          <Stack spacing={0.75}>
            <Typography component="span" sx={{ fontSize: 13, fontWeight: 600 }}>Shown To Players</Typography>
            <CompactToggleGroup value={battingOrder ? 'BATTING' : 'ALPHABETICAL'} ariaLabel="Shown to players" fullWidthOnPhone onChange={(next: 'BATTING' | 'ALPHABETICAL') => setBattingOrder(next === 'BATTING')}>
              <ToggleButton value="BATTING" disabled={pending}>Batting Order</ToggleButton>
              <ToggleButton value="ALPHABETICAL" disabled={pending}>Alphabetical</ToggleButton>
            </CompactToggleGroup>
          </Stack>
          {errorMessage && <Alert severity="error">{errorMessage}</Alert>}
        </Stack>
      }
      confirmLabel={unchosen ? 'Announce anyway' : 'Announce team'}
      pendingLabel="Announcing…"
      pending={pending}
      onConfirm={() => onConfirm(choices)}
      onClose={onClose}
    />
  )
}
