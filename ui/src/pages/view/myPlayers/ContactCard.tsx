import { useState } from 'react'
import { Alert, Box, Chip, Collapse, IconButton, Menu, MenuItem, Snackbar, Switch, Typography } from '@mui/material'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import MoreVertIcon from '@mui/icons-material/MoreVert'
import { alpha } from '@mui/material/styles'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import { useRemoveContactAccess, useUpdateContactSwitches } from '../../../api/myPlayersApi'
import type { ContactSwitches, MyPlayerAgent } from '../../../api/myPlayersApi'
import { HUB, darkMenuProps, hubTouchMinHeight } from './hubStyle'

// docs/specs/171: one card per person on the main contact's Contacts page. The name, a level chip and, for everyone but the main contact,
// the five switches. A switch saves at once (all five are sent together) and reverts with an error line if the server refuses.
const SWITCHES: Array<[keyof ContactSwitches, string]> = [
  ['statsResults', 'Stats And Results'],
  ['schedule', 'Schedule'],
  ['availability', 'Availability'],
  ['updates', 'Club Updates'],
  ['editProfile', 'Edit Profile'],
]

function levelChip(agent: MyPlayerAgent) {
  if (agent.main) return <Chip size="small" label="Main Contact" sx={{ bgcolor: HUB.gold, color: HUB.ink, fontWeight: 700, height: 22 }} />
  if (agent.level === 'PLAYER') return <Chip size="small" variant="outlined" label="Player" sx={{ color: HUB.muted, borderColor: HUB.line, height: 22 }} />
  return <Chip size="small" variant="outlined" label="Contact" sx={{ color: HUB.gold, borderColor: HUB.gold, height: 22 }} />
}

const switchSx = {
  '& .MuiSwitch-switchBase.Mui-checked': { color: HUB.gold },
  '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: HUB.gold, opacity: 0.6 },
  '& .MuiSwitch-track': { bgcolor: alpha(HUB.cream, 0.4) },
  '& .Mui-focusVisible .MuiSwitch-thumb': { outline: `2px solid ${HUB.gold}` },
} as const

export function ContactCard({ playerKey, playerFirstName, agent, onRemoved }: { playerKey: string; playerFirstName: string; agent: MyPlayerAgent; onRemoved?: (text: string) => void }) {
  const update = useUpdateContactSwitches(playerKey)
  const remove = useRemoveContactAccess(playerKey)
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const [confirming, setConfirming] = useState(false)
  // What the screen shows while a save is in flight or just done; dropped as soon as the server's own list differs from what it was based on.
  const [shown, setShown] = useState<{ base: string; value: ContactSwitches } | null>(null)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const server = agent.switches ?? null
  const current = server && shown && shown.base === JSON.stringify(server) ? shown.value : server
  const first = agent.name.split(' ')[0]
  // Owner, 2026-12-07: the five switches sit in a section that starts closed; it stays as the person left it while the page is open.
  const [open, setOpen] = useState(false)
  const onCount = current ? SWITCHES.filter(([key]) => current[key]).length : 0
  const summary = onCount === SWITCHES.length ? 'All on' : `${onCount} of ${SWITCHES.length} on`

  const toggle = (key: keyof ContactSwitches, on: boolean) => {
    if (!server || !current || !agent.linkId) return
    const next = { ...current, [key]: on }
    setShown({ base: JSON.stringify(server), value: next })
    update.mutate(
      { linkId: agent.linkId, switches: next },
      {
        onSuccess: () => setMessage({ tone: 'success', text: `Saved for ${first}.` }),
        onError: () => {
          setShown(null)
          setMessage({ tone: 'error', text: `We could not save the change for ${first}. ${playerFirstName}'s access is unchanged.` })
        },
      },
    )
  }

  // The card is gone once the server's list refreshes, so the success toast is shown by the page (onRemoved); the error toast stays here.
  const confirmRemove = async () => {
    if (!agent.linkId) return
    setConfirming(false)
    try {
      // mutateAsync, not mutate with callbacks: the card unmounts when the refreshed list drops it, which would skip mutate's callbacks.
      await remove.mutateAsync(agent.linkId)
      onRemoved?.(`Access removed for ${first}.`)
    } catch {
      setMessage({ tone: 'error', text: `We could not remove ${first}. Nothing has changed.` })
    }
  }

  return (
    <Box data-testid="contact-card" sx={{ border: 1, borderColor: HUB.lineSoft, bgcolor: alpha('#fff', 0.04), borderRadius: '8px', px: 1.5, pt: 0.5, pb: 0.5, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 44, flexWrap: 'wrap' }}>
        <Typography fontWeight={600} fontSize={19} sx={{ flex: '1 1 auto', minWidth: 0, overflowWrap: 'anywhere' }}>
          {agent.name}
        </Typography>
        {agent.you && <Chip size="small" variant="outlined" label="You" sx={{ color: HUB.cream, borderColor: HUB.cream, height: 22 }} />}
        {levelChip(agent)}
        {!agent.main && agent.linkId && (
          <IconButton aria-label={`Actions for ${agent.name}`} aria-haspopup="menu" onClick={(event) => setMenuAnchor(event.currentTarget)} sx={{ width: 44, height: 44, mr: -1, color: HUB.cream, '&.Mui-focusVisible': { outline: `2px solid ${HUB.gold}` } }}>
            <MoreVertIcon />
          </IconButton>
        )}
      </Box>
      <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)} {...darkMenuProps}>
        <MenuItem
          sx={hubTouchMinHeight(44)}
          onClick={() => {
            setMenuAnchor(null)
            setConfirming(true)
          }}
        >
          Remove Access
        </MenuItem>
      </Menu>
      <ConfirmDialog
        open={confirming}
        title="Remove Access?"
        description={`${first} will lose access to ${playerFirstName} straight away.`}
        confirmLabel="Remove Access"
        pendingLabel="Working…"
        destructive
        pending={remove.isPending}
        onConfirm={confirmRemove}
        onClose={() => setConfirming(false)}
      />
      {agent.maskedEmail && (
        <Typography fontSize={14} sx={{ color: HUB.muted, pb: 0.5 }}>
          {agent.maskedEmail}
        </Typography>
      )}
      {agent.main && (
        <Typography fontSize={13.5} sx={{ color: HUB.muted, py: 0.75, pb: 1 }}>
          The main contact can always do everything. Switches apply to everyone else.
        </Typography>
      )}
      {!agent.main && current && (
        <>
          <Box
            component="button"
            type="button"
            aria-expanded={open}
            aria-controls={`${agent.linkId}-access`}
            onClick={() => setOpen((value) => !value)}
            sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minHeight: 44, width: '100%', p: 0, m: 0, border: 0, borderTop: 1, borderColor: HUB.lineSoft, bgcolor: 'transparent', color: HUB.cream, font: 'inherit', textAlign: 'left', cursor: 'pointer', '&:focus-visible': { outline: `2px solid ${HUB.gold}`, outlineOffset: -2 } }}
          >
            <Typography component="span" fontSize={15} fontWeight={600} sx={{ flex: 1 }}>
              Access
            </Typography>
            {!open && (
              <Typography component="span" fontSize={13.5} sx={{ color: HUB.muted }}>
                {summary}
              </Typography>
            )}
            <ExpandMoreIcon aria-hidden sx={{ transition: 'transform 150ms', transform: open ? 'rotate(180deg)' : 'none' }} />
          </Box>
          <Collapse in={open} unmountOnExit id={`${agent.linkId}-access`}>
            {SWITCHES.map(([key, label]) => (
              <Box key={key} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minHeight: 44, borderTop: 1, borderColor: HUB.lineSoft }}>
                <Typography component="span" fontSize={15} sx={{ flex: 1 }} id={`${agent.linkId}-${key}`}>
                  {label}
                </Typography>
                <Switch size="small" checked={current[key]} disabled={update.isPending} onChange={(event) => toggle(key, event.target.checked)} inputProps={{ 'aria-labelledby': `${agent.linkId}-${key}` }} sx={switchSx} />
              </Box>
            ))}
          </Collapse>
        </>
      )}
      {/* A plain toast that closes by itself; lifted above the Hub's bottom ticker so it is never covered. */}
      <Snackbar open={Boolean(message)} autoHideDuration={2500} onClose={() => setMessage(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} sx={{ bottom: { xs: 76, sm: 76 } }}>
        <Alert severity={message?.tone ?? 'success'} variant="filled" sx={{ py: 0, alignItems: 'center' }}>
          {message?.text}
        </Alert>
      </Snackbar>
    </Box>
  )
}
