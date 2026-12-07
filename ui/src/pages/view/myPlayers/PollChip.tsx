import { Box } from '@mui/material'
import { HUB } from './hubStyle'

// A small outlined state badge on the Hub poll cards (Not Answered, Open, Available, Selected and so on).
export function PollChip({ label, colour = HUB.muted, testId }: { label: string; colour?: string; testId?: string }) {
  return (
    <Box
      component="span"
      data-testid={testId}
      sx={{ display: 'inline-block', fontFamily: HUB.display, fontWeight: 700, fontSize: 12, letterSpacing: '0.14em', textTransform: 'uppercase', lineHeight: '18px', px: 0.875, border: 1, borderColor: 'currentColor', borderRadius: '3px', color: colour, whiteSpace: 'nowrap' }}
    >
      {label}
    </Box>
  )
}
