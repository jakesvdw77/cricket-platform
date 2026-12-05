import { Box, Typography } from '@mui/material'
import type { TeamManagerPlayerDto } from '../../../api/teamManagerApi'
import { HUB } from '../myPlayers/hubStyle'
import { ContactLines } from './LineupRow'
import { TeamManagerCard } from './TeamManagerCard'
import { fullName, samePlayer } from './utils/teamManagerFormat'

// docs/specs/164 rule 5: Captain and Wicketkeeper at the top of the match page, each with shirt, contact and a call button. One row when the
// same person holds both, "Not chosen yet" for a role with nobody.
function Row({ label, player }: { label: string; player?: TeamManagerPlayerDto | null }) {
  return (
    <Box data-testid="captain-keeper-row" sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: '150px minmax(0, 1fr)' }, columnGap: 1, rowGap: 0.25, p: '10px 16px', borderTop: `1px solid ${HUB.lineSoft}`, '&:first-of-type': { borderTop: 0 } }}>
      <Typography sx={{ fontFamily: HUB.display, fontWeight: 600, fontSize: 14, letterSpacing: '0.1em', textTransform: 'uppercase', color: HUB.sand, lineHeight: '28px' }}>{label}</Typography>
      {player ? (
        <Box sx={{ minWidth: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 0.5 }}>
          <Typography sx={{ fontSize: 17, fontWeight: 700, color: HUB.cream, overflowWrap: 'anywhere' }}>
            {fullName(player)}
            {player.shirtNumber != null && <Typography component="span" sx={{ fontSize: 14, fontWeight: 400, color: HUB.muted }}>{` #${player.shirtNumber}`}</Typography>}
          </Typography>
          <ContactLines player={player} />
        </Box>
      ) : (
        <Typography sx={{ fontSize: 15, color: HUB.muted, lineHeight: '28px' }}>Not chosen yet</Typography>
      )}
    </Box>
  )
}

export function CaptainKeeperCard({ captain, keeper }: { captain?: TeamManagerPlayerDto | null; keeper?: TeamManagerPlayerDto | null }) {
  const both = samePlayer(captain, keeper)
  return (
    <TeamManagerCard title="Captain And Wicketkeeper" testId="captain-keeper-card">
      {both ? (
        <Row label="Captain and Wicketkeeper" player={captain} />
      ) : (
        <>
          <Row label="Captain" player={captain} />
          <Row label="Wicketkeeper" player={keeper} />
        </>
      )}
    </TeamManagerCard>
  )
}
