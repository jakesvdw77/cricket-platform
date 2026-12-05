import { Box, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Typography } from '@mui/material'
import { useState } from 'react'
import { Button } from '../../../components/Button'
import PhoneIcon from '@mui/icons-material/Phone'
import { creamAlpha } from '../../../brandTokens'
import type { TeamManagerPlayerDto } from '../../../api/teamManagerApi'
import { phoneHref } from '../myPlayers/clubInfo/clubInfoFormat'
import { HUB, hubDialogPaperSx, hubGoldButton, hubOutlineButton } from '../myPlayers/hubStyle'
import { fullName } from './utils/teamManagerFormat'

// docs/specs/164: one player of the line-up or squad. The batting number (when given), the full name, the shirt number and the C, W/K and 12th
// markers; under it each contact as a name and number with a 44 px call button (a dialable tel: link). A player with no usable number says so.
const Marker = ({ text }: { text: string }) => (
  <Box component="span" sx={{ px: 0.75, borderRadius: '4px', bgcolor: HUB.gold, color: HUB.ink, fontSize: 12, fontWeight: 700, lineHeight: '20px' }}>{text}</Box>
)

// The number is never printed in the list. One phone button per player opens a small dialog with each contact (name and number) and a
// Call Number button, a dialable tel: link, so a number is only on screen when the manager asks for it.
export function ContactLines({ player }: { player: TeamManagerPlayerDto }) {
  const [open, setOpen] = useState(false)
  const usable = player.contacts.filter((contact) => phoneHref(contact.phone))
  const name = fullName(player)
  if (usable.length === 0) return <Typography sx={{ fontSize: 14, color: HUB.muted }}>No number on file</Typography>
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, minWidth: 0 }}>
      <Typography sx={{ fontSize: 14, color: HUB.muted }}>Contact number</Typography>
      <IconButton
        onClick={() => setOpen(true)}
        aria-label={`Show contact number for ${name}`}
        data-testid="call-button"
        sx={{ flex: 'none', width: 44, height: 44, color: HUB.ink, bgcolor: HUB.gold, borderRadius: '4px', '&:hover': { bgcolor: HUB.gold, filter: 'brightness(0.92)' }, '&:focus-visible': { outline: `2px solid ${HUB.cream}`, outlineOffset: 2 } }}
      >
        <PhoneIcon fontSize="small" />
      </IconButton>
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs" PaperProps={{ sx: hubDialogPaperSx }}>
        <DialogTitle sx={{ fontSize: 20, fontWeight: 700, overflowWrap: 'anywhere' }}>{name}</DialogTitle>
        <DialogContent sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2 }}>
          {usable.map((contact) => (
            <Box key={`${contact.label}-${contact.phone}`} data-testid="contact-option" sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 0.5 }}>
              <Typography sx={{ fontSize: 14, color: HUB.muted }}>{contact.label}</Typography>
              <Typography sx={{ fontSize: 22, fontWeight: 700, letterSpacing: 0.5 }}>{contact.phone}</Typography>
              <Button component="a" href={phoneHref(contact.phone) ?? undefined} size="compact" sx={[hubGoldButton, { minHeight: 44 }] as never}>Call Number</Button>
            </Box>
          ))}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="secondary" size="compact" onClick={() => setOpen(false)} sx={[hubOutlineButton, { minHeight: 44 }] as never}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

// docs/specs/165: `contacts={false}` omits the contact lines altogether (the Match Scorer's side cards); the default is unchanged.
export function LineupRow({ player, position, contacts = true }: { player: TeamManagerPlayerDto; position?: string | number | null; contacts?: boolean }) {
  const numbered = position !== undefined && position !== null
  return (
    <Box data-testid="lineup-row" component="li" sx={{ listStyle: 'none', display: 'grid', gridTemplateColumns: numbered ? '44px minmax(0, 1fr)' : 'minmax(0, 1fr)', columnGap: 1, alignItems: 'start', p: '10px 16px', borderTop: `1px solid ${HUB.lineSoft}`, '&:first-of-type': { borderTop: 0 }, '&:hover': { bgcolor: creamAlpha(0.04) } }}>
      {numbered && <Typography aria-label={`Position ${position}`} sx={{ fontFamily: HUB.display, fontWeight: 700, fontSize: 22, color: HUB.sand, lineHeight: '28px' }}>{position}</Typography>}
      <Box sx={{ minWidth: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 0.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.75 }}>
            <Typography component="span" sx={{ fontSize: 17, fontWeight: 700, color: HUB.cream, overflowWrap: 'anywhere' }}>{fullName(player)}</Typography>
            {player.captain && <Marker text="C" />}
            {player.keeper && <Marker text="W/K" />}
            {player.twelfth && <Marker text="12th" />}
          </Box>
          {player.shirtNumber != null && <Typography component="span" aria-label={`Shirt number ${player.shirtNumber}`} sx={{ flex: 'none', fontFamily: HUB.display, fontWeight: 700, fontSize: 18, lineHeight: '28px', color: HUB.cream, textAlign: 'right', minWidth: '2ch' }}>{player.shirtNumber}</Typography>}
        </Box>
        {contacts && <ContactLines player={player} />}
      </Box>
    </Box>
  )
}
