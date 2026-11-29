import { alpha } from '@mui/material/styles'
import { HUB } from '../hubStyle'
import { cardSx } from '../resultCardStyle'

// docs/specs/162: the look of a Hub Home card. An attention card has a 4 px gold left edge and a lighter fill, the others are the quiet flat card.
export const homeCardSx = (attention: boolean) =>
  ({
    ...cardSx('neutral'),
    position: 'relative',
    p: 2,
    gap: 1,
    borderRadius: '12px',
    ...(attention && { borderLeft: `4px solid ${HUB.gold}`, background: alpha(HUB.gold, 0.12) }),
    '&:hover': { bgcolor: alpha(HUB.cream, 0.05) },
    '@media (prefers-reduced-motion: no-preference)': { transition: 'background-color .15s' },
  }) as const

