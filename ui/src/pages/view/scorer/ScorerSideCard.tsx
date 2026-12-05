import { Box, Typography } from '@mui/material'
import type { ScorerPlayerDto, ScorerSideDto } from '../../../api/scorerApi'
import type { TeamManagerPlayerDto } from '../../../api/teamManagerApi'
import { emptyLine } from '../myPlayers/HubLeagueTabs'
import { HUB } from '../myPlayers/hubStyle'
import { LineupRow } from '../teamManager/LineupRow'
import { StatusChip, TeamManagerCard } from '../teamManager/TeamManagerCard'

// docs/specs/165 rules 5, 14 and 15: one side of the match. An announced side lists its line-up in batting order (order number, full name, shirt
// number, C, W/K and 12th markers, and no contact lines of any kind); an unannounced side says so and shows no names; a team the club holds no
// line-up for shows its name only.
export const NOT_ANNOUNCED_TEXT = 'Team not announced yet'
export const NO_LINEUP_TEXT = 'No line-up held for this team'

// LineupRow draws a TeamManagerPlayerDto; the scorer's player has one full name, so it sits in firstName and the contacts stay empty.
export function asRowPlayer(player: ScorerPlayerDto): TeamManagerPlayerDto {
  return { firstName: player.name, lastName: '', shirtNumber: player.shirtNumber, battingPosition: player.position, captain: player.captain, keeper: player.wicketkeeper, twelfth: player.twelfthMan, contacts: [] }
}

export function ScorerSideCard({ side }: { side: ScorerSideDto }) {
  const title = side.teamName
  const sideChip = <StatusChip label={side.home ? 'Home' : 'Away'} testId="side-home-chip" />

  if (!side.lineupOnRecord) {
    return (
      <TeamManagerCard title={title} chip={sideChip} testId="scorer-side-card">
        <Box sx={{ p: 2 }}><Box sx={emptyLine} data-testid="side-no-lineup">{NO_LINEUP_TEXT}</Box></Box>
      </TeamManagerCard>
    )
  }
  if (!side.announced) {
    return (
      <TeamManagerCard title={title} chip={<StatusChip label={NOT_ANNOUNCED_TEXT} testId="side-announced-chip" />} testId="scorer-side-card">
        <Box data-testid="side-not-announced" sx={{ p: 2, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 0.5, textAlign: 'center' }}>
          <Typography component="h4" sx={{ fontSize: 18, fontWeight: 600, color: HUB.sand }}>{NOT_ANNOUNCED_TEXT}</Typography>
          <Typography sx={{ fontSize: 15, color: HUB.muted }}>The line-up and shirt numbers appear once the team is announced.</Typography>
        </Box>
      </TeamManagerCard>
    )
  }
  return (
    <TeamManagerCard title={title} chip={<StatusChip label="Announced" good testId="side-announced-chip" />} testId="scorer-side-card">
      {side.lineup.length === 0 ? (
        <Box sx={{ p: 2 }}><Box sx={emptyLine}>No players in the line-up</Box></Box>
      ) : (
        <Box component="ul" sx={{ m: 0, p: 0 }}>
          {side.lineup.map((player, index) => (
            <LineupRow key={`${player.name}-${index}`} player={asRowPlayer(player)} position={player.twelfthMan ? '12th' : (player.position ?? index + 1)} contacts={false} />
          ))}
        </Box>
      )}
    </TeamManagerCard>
  )
}
