import { Box, IconButton, Typography } from '@mui/material'
import { useState } from 'react'
import PhoneIcon from '@mui/icons-material/Phone'
import { creamAlpha } from '../../../brandTokens'
import type { TeamManagerPlayerDto } from '../../../api/teamManagerApi'
import { phoneHref } from '../myPlayers/clubInfo/clubInfoFormat'
import { CallNumberDialog } from '../../../components/CallNumberDialog'
import { HUB } from '../myPlayers/hubStyle'
import { fullName } from './utils/teamManagerFormat'

// docs/specs/164: one player of the line-up or squad. The batting number (when given), the full name, the shirt number and the C, W/K and 12th
// markers; under it each contact as a name and number with a 44 px call button (a dialable tel: link). A player with no usable number says so.
const Marker = ({ text }: { text: string }) => (
  <Box component="span" sx={{ px: 0.75, borderRadius: '4px', bgcolor: HUB.gold, color: HUB.ink, fontSize: 12, fontWeight: 700, lineHeight: '20px' }}>{text}</Box>
)

// docs/specs/164 (owner, 2026-12-05): the right of a row is the phone button, not the shirt number (Show Team carries the shirt numbers).
// The number is never printed in the list. One phone button per player opens a small dialog with each contact (name and number) and a
// Call Number button, a dialable tel: link, so a number is only on screen when the manager asks for it.
export function ContactLines({ player }: { player: TeamManagerPlayerDto }) {
  const [open, setOpen] = useState(false)
  const usable = player.contacts.filter((contact) => phoneHref(contact.phone))
  const name = fullName(player)
  if (usable.length === 0) return <Typography sx={{ flex: 'none', fontSize: 13, color: HUB.muted }}>No number</Typography>
  return (
    <Box sx={{ flex: 'none', display: 'flex' }}>
      <IconButton
        onClick={() => setOpen(true)}
        aria-label={`Show contact number for ${name}`}
        data-testid="call-button"
        sx={{ flex: 'none', width: 34, height: 34, color: HUB.ink, bgcolor: HUB.gold, borderRadius: '4px', '&:hover': { bgcolor: HUB.gold, filter: 'brightness(0.92)' }, '&:focus-visible': { outline: `2px solid ${HUB.cream}`, outlineOffset: 2 } }}
      >
        <PhoneIcon fontSize="small" />
      </IconButton>
      {open && <CallNumberDialog title={name} lines={usable} onClose={() => setOpen(false)} />}
    </Box>
  )
}

// docs/specs/165: `contacts={false}` omits the contact lines altogether (the Match Scorer's side cards); the default is unchanged.
export function LineupRow({ player, position, contacts = true }: { player: TeamManagerPlayerDto; position?: string | number | null; contacts?: boolean }) {
  const numbered = position !== undefined && position !== null
  return (
    <Box data-testid="lineup-row" component="li" sx={{ listStyle: 'none', display: 'grid', gridTemplateColumns: numbered ? '44px minmax(0, 1fr)' : 'minmax(0, 1fr)', columnGap: 1, alignItems: 'start', p: '6px 16px', borderTop: `1px solid ${HUB.lineSoft}`, '&:first-of-type': { borderTop: 0 }, '&:hover': { bgcolor: creamAlpha(0.04) } }}>
      {numbered && <Typography aria-label={`Position ${position}`} sx={{ fontFamily: HUB.display, fontWeight: 700, fontSize: 22, color: HUB.sand, lineHeight: '28px' }}>{position}</Typography>}
      <Box sx={{ minWidth: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.75 }}>
            <Typography component="span" sx={{ fontSize: 17, fontWeight: 700, color: HUB.cream, overflowWrap: 'anywhere' }}>{fullName(player)}</Typography>
            {player.captain && <Marker text="C" />}
            {player.keeper && <Marker text="W/K" />}
            {player.twelfth && <Marker text="12th" />}
          </Box>
          {contacts ? <ContactLines player={player} /> : player.shirtNumber != null && <Typography component="span" aria-label={`Shirt number ${player.shirtNumber}`} sx={{ flex: 'none', fontFamily: HUB.display, fontWeight: 700, fontSize: 18, lineHeight: '28px', color: HUB.cream, textAlign: 'right', minWidth: '2ch' }}>{player.shirtNumber}</Typography>}
        </Box>
      </Box>
    </Box>
  )
}
