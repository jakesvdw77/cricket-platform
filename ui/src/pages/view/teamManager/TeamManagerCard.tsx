import type { ReactNode } from 'react'
import { Box, Typography } from '@mui/material'
import { TICKER_TONES, creamAlpha } from '../../../brandTokens'
import { HUB } from '../myPlayers/hubStyle'

// docs/specs/164: the one card shell of the Team Manager pages (the Hub facts card look: a small display-face heading, an optional chip at its
// right, the body under it), and the small status chip. Shared by the captain, conditions, line-up and notes cards.
export function StatusChip({ label, good = false, testId }: { label: string; good?: boolean; testId?: string }) {
  const colour = good ? TICKER_TONES.win : HUB.sand
  return (
    <Box component="span" data-testid={testId} sx={{ flex: 'none', px: 1, py: '2px', borderRadius: '4px', border: `1px solid ${good ? colour : HUB.line}`, color: colour, fontSize: 12, fontWeight: 600, lineHeight: 1.4, whiteSpace: 'nowrap' }}>
      {label}
    </Box>
  )
}

export function TeamManagerCard({ title, chip, id, testId, children }: { title: string; chip?: ReactNode; id?: string; testId?: string; children: ReactNode }) {
  return (
    <Box component="section" id={id} data-testid={testId} aria-label={title} sx={{ border: 1, borderColor: HUB.lineSoft, bgcolor: creamAlpha(0.04), borderRadius: '8px', overflow: 'hidden', minWidth: 0, scrollMarginTop: 72 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', p: '10px 16px', borderBottom: `1px solid ${HUB.lineSoft}` }}>
        <Typography component="h3" sx={{ fontFamily: HUB.display, fontWeight: 600, fontSize: 13, letterSpacing: '0.18em', textTransform: 'uppercase', color: HUB.muted }}>{title}</Typography>
        {chip}
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)' }}>{children}</Box>
    </Box>
  )
}
