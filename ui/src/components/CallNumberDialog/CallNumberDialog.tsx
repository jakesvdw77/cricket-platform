import type { ReactNode } from 'react'
import { Box, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material'
import { Button } from '../Button'
import { phoneHref } from '../../pages/view/myPlayers/clubInfo/clubInfoFormat'
import { HUB, hubDialogPaperSx, hubGoldButton, hubOutlineButton, hubTouchMinHeight } from '../../pages/view/myPlayers/hubStyle'

export interface CallNumberLine {
  label?: string
  testId?: string
  phone: string
}

export interface CallNumberDialogProps {
  open?: boolean
  title: string
  // One or more numbers; a line without a dialable number is left out.
  lines?: CallNumberLine[]
  // Shown instead of the lines (loading or "not available" messages).
  status?: ReactNode
  onClose: () => void
}

// The one dialog that shows a phone number only once asked for, with a dialable Call Number button and Close (docs/specs/164, 172).
export function CallNumberDialog({ open = true, title, lines = [], status, onClose }: CallNumberDialogProps) {
  const usable = lines.filter((line) => phoneHref(line.phone))
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" PaperProps={{ sx: hubDialogPaperSx }}>
      <DialogTitle sx={{ fontSize: 20, fontWeight: 700, overflowWrap: 'anywhere' }}>{title}</DialogTitle>
      <DialogContent sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: lines.length > 1 ? 2 : 1 }}>
        {status ?? usable.map((line) => (
          <Box key={`${line.label ?? ''}-${line.phone}`} data-testid="contact-option" sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 0.5 }}>
            {line.label && <Typography sx={{ fontSize: 14, color: HUB.muted }}>{line.label}</Typography>}
            <Typography data-testid={line.testId} sx={{ fontSize: 22, fontWeight: 700, letterSpacing: 0.5 }}>{line.phone}</Typography>
            <Button component="a" href={phoneHref(line.phone) ?? undefined} size="compact" sx={[hubGoldButton, hubTouchMinHeight(32)] as never}>Call Number</Button>
          </Box>
        ))}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button variant="secondary" size="compact" onClick={onClose} sx={[hubOutlineButton, hubTouchMinHeight(32)] as never}>Close</Button>
      </DialogActions>
    </Dialog>
  )
}
