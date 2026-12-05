import { Box, Typography } from '@mui/material'
import type { TeamManagerBowler } from '../../../api/teamManagerApi'
import { HUB } from '../myPlayers/hubStyle'
import { StatusChip, TeamManagerCard } from './TeamManagerCard'
import { fullName } from './utils/teamManagerFormat'

// docs/specs/164 rule 16: the club's bowling plan as a read-only suggestion, numbered in order. Nothing at all when there is no plan.
export function TeamManagerBowlingPlanCard({ bowlingPlan }: { bowlingPlan?: TeamManagerBowler[] }) {
  if (!bowlingPlan || bowlingPlan.length === 0) return null
  return (
    <TeamManagerCard title="Bowling Plan" chip={<StatusChip label="Suggestion" />} testId="bowling-plan-card">
      <Box component="ul" sx={{ m: 0, p: 0 }}>
        {bowlingPlan.map((bowler) => (
          <Box
            key={bowler.position}
            component="li"
            data-testid="bowling-plan-row"
            sx={{ listStyle: 'none', display: 'grid', gridTemplateColumns: '44px minmax(0, 1fr)', columnGap: 1, alignItems: 'start', p: '10px 16px', borderTop: `1px solid ${HUB.lineSoft}`, '&:first-of-type': { borderTop: 0 } }}
          >
            <Typography aria-label={`Position ${bowler.position}`} sx={{ fontFamily: HUB.display, fontWeight: 700, fontSize: 22, color: HUB.sand, lineHeight: '28px' }}>{bowler.position}</Typography>
            <Box sx={{ minWidth: 0 }}>
              <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1 }}>
                <Typography component="span" sx={{ fontSize: 17, fontWeight: 700, color: HUB.cream, overflowWrap: 'anywhere' }}>{fullName(bowler)}</Typography>
                {bowler.plannedOvers != null && <Typography component="span" sx={{ flex: 'none', fontSize: 16, fontWeight: 600, color: HUB.sand }}>{bowler.plannedOvers} ov</Typography>}
              </Box>
              {bowler.note && <Typography sx={{ fontSize: 14, color: HUB.muted, overflowWrap: 'anywhere' }}>{bowler.note}</Typography>}
            </Box>
          </Box>
        ))}
        <Box component="li" sx={{ listStyle: 'none', p: '8px 16px', borderTop: `1px solid ${HUB.lineSoft}` }}>
          <Typography sx={{ fontSize: 14, color: HUB.muted }}>A suggestion from the club. The match decides.</Typography>
        </Box>
      </Box>
    </TeamManagerCard>
  )
}
