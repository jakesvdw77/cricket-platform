import { useState } from 'react'
import { Box, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material'
import { Button } from '../../../components/Button'
import { useMatchDayContact } from '../../../api/myPlayersApi'
import type { MatchDayContactDto } from '../../../api/myPlayersApi'
import { blackAlpha } from '../../../brandTokens'
import { phoneHref } from './clubInfo/clubInfoFormat'
import { HUB, hubDialogPaperSx, hubGoldButton, hubOutlineButton } from './hubStyle'

// docs/specs/172: the team manager's number for a selected player, only in the match window. The list never carries a number; it is read
// only while this dialog is open (never prefetched, never kept). The dialog mirrors the team manager's own number dialog (Call, Close).
function NumberDialog({ playerKey, matchId, contact, onClose }: { playerKey: string; matchId: string; contact: MatchDayContactDto; onClose: () => void }) {
  const query = useMatchDayContact(playerKey, matchId, contact.managerId, true)
  const href = phoneHref(query.data?.phone)
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" PaperProps={{ sx: hubDialogPaperSx }}>
      <DialogTitle sx={{ fontSize: 20, fontWeight: 700, overflowWrap: 'anywhere' }}>{`${contact.firstName}, ${contact.role}`}</DialogTitle>
      <DialogContent sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1 }}>
        {query.isError ? (
          <Typography role="status" sx={{ fontSize: 15, color: HUB.muted }}>The number is not available now.</Typography>
        ) : query.data ? (
          <>
            <Typography data-testid="match-day-number" sx={{ fontSize: 22, fontWeight: 700, letterSpacing: 0.5 }}>{query.data.phone}</Typography>
            {href && <Button component="a" href={href} size="compact" sx={[hubGoldButton, { minHeight: 44 }] as never}>Call Number</Button>}
          </>
        ) : (
          <Typography sx={{ fontSize: 15, color: HUB.muted }}>Loading</Typography>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button variant="secondary" size="compact" onClick={onClose} sx={[hubOutlineButton, { minHeight: 44 }] as never}>Close</Button>
      </DialogActions>
    </Dialog>
  )
}

export function MatchDayContactCard({ playerKey, matchId, contacts }: { playerKey: string; matchId: string; contacts?: MatchDayContactDto[] | null }) {
  const [shown, setShown] = useState<MatchDayContactDto | null>(null)
  if (!contacts || contacts.length === 0) return null
  return (
    <Box data-testid="match-day-contact" component="section" aria-label="Match-Day Contact" sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 0.5, border: 1, borderColor: HUB.line, borderRadius: '4px', p: 1.5, bgcolor: blackAlpha(0.22) }}>
      <Typography component="h3" sx={{ fontFamily: HUB.display, fontWeight: 600, fontSize: 17, letterSpacing: '0.04em', textTransform: 'uppercase', color: HUB.sand }}>Match-Day Contact</Typography>
      {contacts.map((contact) => (
        <Box key={contact.managerId} data-testid="match-day-contact-row" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, minHeight: 44 }}>
          <Typography sx={{ fontSize: 16, minWidth: 0, overflowWrap: 'anywhere' }}>{`${contact.firstName}, ${contact.role}`}</Typography>
          <Button variant="secondary" size="compact" onClick={() => setShown(contact)} aria-label={`Show Number for ${contact.firstName}`} sx={[hubOutlineButton, { flex: 'none', minHeight: 44 }] as never}>Show Number</Button>
        </Box>
      ))}
      {shown && <NumberDialog playerKey={playerKey} matchId={matchId} contact={shown} onClose={() => setShown(null)} />}
    </Box>
  )
}
