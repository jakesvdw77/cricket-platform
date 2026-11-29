import { Box, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'
import { Button } from '../../../../components/Button'
import { TICKER_TONES } from '../../../../brandTokens'
import { HUB, hubGoldButton } from '../hubStyle'
import { bigSx, kickerSx } from '../resultCardStyle'
import { homeCardSx } from './homeCardStyle'
import type { HomeCardModel } from './homeTypes'

// docs/specs/162: one Hub Home card (presentational). A small uppercase kind label with a chip at the right, a large display headline, one muted
// detail line, an optional availability line and at most one compact button. The whole card is one link (the headline link is stretched over it);
// the button sits above it. An attention card has a 4 px gold left edge and a lighter fill, the others are the quiet flat card.
export function HomeCardHeading({ kicker, chip, accent }: { kicker: string; chip?: string; accent?: HomeCardModel['accent'] }) {
  const colour = TICKER_TONES[accent ?? 'info']
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, minWidth: 0 }}>
      <Typography component="span" sx={{ ...kickerSx, fontSize: 14 }}>
        {kicker}
      </Typography>
      {chip && (
        <Box component="span" data-testid="home-card-chip" sx={{ flex: 'none', px: 1, py: '2px', borderRadius: 999, border: `1px solid ${colour}`, color: colour, fontSize: 12, fontWeight: 600, lineHeight: 1.4, whiteSpace: 'nowrap' }}>
          {chip}
        </Box>
      )}
    </Box>
  )
}

export function HomeCard({ card }: { card: HomeCardModel }) {
  const attention = card.tone === 'attention'
  return (
    <Box component="article" data-testid={`home-card-${card.id}`} data-tone={card.tone} sx={homeCardSx(attention)}>
      <HomeCardHeading kicker={card.kicker} chip={card.chip} accent={card.accent} />
      <Typography component="h2" sx={{ ...bigSx, fontSize: 26, lineHeight: 1.05, overflowWrap: 'anywhere', textTransform: 'uppercase', m: 0 }}>
        <Box
          component={RouterLink}
          to={card.to}
          sx={{
            color: HUB.cream,
            textDecoration: 'none',
            '&::after': { content: '""', position: 'absolute', inset: 0, borderRadius: 'inherit' },
            '&:focus-visible': { outline: 'none' },
            '&:focus-visible::after': { outline: `2px solid ${HUB.gold}`, outlineOffset: -2 },
          }}
        >
          {card.headline}
        </Box>
      </Typography>
      {card.detail && <Typography sx={{ fontSize: 14, color: HUB.muted, overflowWrap: 'anywhere' }}>{card.detail}</Typography>}
      {card.note && <Typography sx={{ fontSize: 14, fontWeight: 600, color: HUB.cream }}>{card.note}</Typography>}
      {card.action && (
        <Button size="compact" component={RouterLink} to={card.action.to} sx={{ ...hubGoldButton, alignSelf: 'flex-start', zIndex: 1, mt: 0.5 }}>
          {card.action.label}
        </Button>
      )}
    </Box>
  )
}
