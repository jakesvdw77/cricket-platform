import { Box, IconButton, Typography } from '@mui/material'
import PhoneIcon from '@mui/icons-material/Phone'
import { creamAlpha } from '../../../brandTokens'
import type { TeamManagerContactDto, TeamManagerPlayerDto } from '../../../api/teamManagerApi'
import { phoneHref } from '../myPlayers/clubInfo/clubInfoFormat'
import { HUB } from '../myPlayers/hubStyle'
import { fullName } from './utils/teamManagerFormat'

// docs/specs/164: one player of the line-up or squad. The batting number (when given), the full name, the shirt number and the C, W/K and 12th
// markers; under it each contact as a name and number with a 44 px call button (a dialable tel: link). A player with no usable number says so.
const Marker = ({ text }: { text: string }) => (
  <Box component="span" sx={{ px: 0.75, borderRadius: '4px', bgcolor: HUB.gold, color: HUB.ink, fontSize: 12, fontWeight: 700, lineHeight: '20px' }}>{text}</Box>
)

export function CallButton({ contact, player }: { contact: TeamManagerContactDto; player: string }) {
  const href = phoneHref(contact.phone)
  if (!href) return null
  return (
    <IconButton
      component="a"
      href={href}
      aria-label={`Call ${contact.label} about ${player}`}
      data-testid="call-button"
      sx={{ flex: 'none', width: 44, height: 44, color: HUB.ink, bgcolor: HUB.gold, borderRadius: '4px', '&:hover': { bgcolor: HUB.gold, filter: 'brightness(0.92)' }, '&:focus-visible': { outline: `2px solid ${HUB.cream}`, outlineOffset: 2 } }}
    >
      <PhoneIcon fontSize="small" />
    </IconButton>
  )
}

// The contact lines of one player (or of the captain card): name and number with the call button at the right.
export function ContactLines({ player }: { player: TeamManagerPlayerDto }) {
  const usable = player.contacts.filter((contact) => phoneHref(contact.phone))
  if (usable.length === 0) return <Typography sx={{ fontSize: 14, color: HUB.muted }}>No number on file</Typography>
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 0.5 }}>
      {usable.map((contact) => (
        <Box key={`${contact.label}-${contact.phone}`} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: 14, color: HUB.muted, overflowWrap: 'anywhere' }}>{[contact.label, contact.phone].filter(Boolean).join(' · ')}</Typography>
          <CallButton contact={contact} player={fullName(player)} />
        </Box>
      ))}
    </Box>
  )
}

export function LineupRow({ player, position }: { player: TeamManagerPlayerDto; position?: string | number | null }) {
  const numbered = position !== undefined && position !== null
  return (
    <Box data-testid="lineup-row" component="li" sx={{ listStyle: 'none', display: 'grid', gridTemplateColumns: numbered ? '44px minmax(0, 1fr)' : 'minmax(0, 1fr)', columnGap: 1, alignItems: 'start', p: '10px 16px', borderTop: `1px solid ${HUB.lineSoft}`, '&:first-of-type': { borderTop: 0 }, '&:hover': { bgcolor: creamAlpha(0.04) } }}>
      {numbered && <Typography aria-label={`Position ${position}`} sx={{ fontFamily: HUB.display, fontWeight: 700, fontSize: 22, color: HUB.sand, lineHeight: '28px' }}>{position}</Typography>}
      <Box sx={{ minWidth: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 0.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.75 }}>
          <Typography component="span" sx={{ fontSize: 17, fontWeight: 700, color: HUB.cream, overflowWrap: 'anywhere' }}>{fullName(player)}</Typography>
          {player.shirtNumber != null && <Typography component="span" sx={{ fontSize: 14, color: HUB.muted }}>#{player.shirtNumber}</Typography>}
          {player.captain && <Marker text="C" />}
          {player.keeper && <Marker text="W/K" />}
          {player.twelfth && <Marker text="12th" />}
        </Box>
        <ContactLines player={player} />
      </Box>
    </Box>
  )
}
