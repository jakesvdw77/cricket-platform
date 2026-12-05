import { Box, ToggleButton, Typography } from '@mui/material'
import { isAxiosError } from 'axios'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../../components/Button'
import { CompactToggleGroup } from '../../../components/CompactToggleGroup'
import { isScorerEnded, useScorerMatch } from '../../../api/scorerApi'
import { HubPageHeader } from '../myPlayers/HubPageHeader'
import { HUB, hubOutlineButton } from '../myPlayers/hubStyle'
import { ShowTeamRows } from '../teamManager/ShowTeamRows'
import { EndedState, LoadFailed, NotFoundState, PageSkeleton } from '../teamManager/TeamManagerStates'
import { whenText } from '../teamManager/utils/teamManagerFormat'
import { NOT_ANNOUNCED_TEXT, NO_LINEUP_TEXT } from './ScorerSideCard'
import { ENDED_TEXT, SCORER_HOME, matchTitle } from './scorerFormat'

// docs/specs/165 rule 13 (Show Team): /account/scorer/matches/:matchId/show with a simple Back and a two-option side switch (the club's own side
// first). The same large batting-order list as the Team Manager's (ShowTeamRows); an unannounced side says so and shows no names. It reads the
// same cached match as the match page.
export default function ScorerShowTeamPage() {
  const { matchId } = useParams<{ matchId: string }>()
  const navigate = useNavigate()
  const query = useScorerMatch(matchId)
  const match = query.data
  const [picked, setPicked] = useState('0')

  if (query.isError) {
    if (isScorerEnded(query.error)) return <EndedState title="Access To This Match Has Ended" text={ENDED_TEXT} home={SCORER_HOME} />
    if (isAxiosError(query.error) && query.error.response?.status === 404) return <NotFoundState what="This match" />
    return <LoadFailed what="this match" onRetry={() => void query.refetch()} />
  }
  if (!match) return <PageSkeleton />

  const side = match.sides[Number(picked)] ?? match.sides[0]
  const title = matchTitle(match)
  const rows = side?.lineup ?? []
  let emptyText = ''
  if (side && !side.lineupOnRecord) emptyText = NO_LINEUP_TEXT
  else if (side && !side.announced) emptyText = NOT_ANNOUNCED_TEXT
  else if (rows.length === 0) emptyText = 'No players in the line-up'

  return (
    <Box data-testid="show-team" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, minHeight: 0 }}>
      <HubPageHeader
        title={side?.teamName ?? title}
        actions={<Button variant="secondary" size="compact" onClick={() => navigate(`${SCORER_HOME}/matches/${match.matchId}`)} data-testid="show-team-back" sx={[hubOutlineButton, { minHeight: 44 }] as never}>Back</Button>}
      />
      {match.sides.length > 1 && (
        <Box sx={{ display: 'flex' }}>
          <CompactToggleGroup value={picked} onChange={setPicked} ariaLabel="Team" tone="dark">
            {match.sides.map((option, index) => (
              <ToggleButton key={`${option.teamName}-${index}`} value={String(index)} aria-label={option.teamName} data-testid="show-team-side">{option.teamName}</ToggleButton>
            ))}
          </CompactToggleGroup>
        </Box>
      )}
      <Typography sx={{ fontSize: 'clamp(14px, 2.6vmin, 17px)', color: HUB.muted }} aria-label={title}>{[title, whenText(match.date, match.time)].join(' · ')}</Typography>
      {emptyText ? (
        <Box data-testid="show-team-empty" sx={{ py: 6, textAlign: 'center' }}>
          <Typography sx={{ fontSize: 22, color: HUB.muted }}>{emptyText}</Typography>
        </Box>
      ) : (
        <ShowTeamRows rows={rows.map((player, index) => ({ position: player.twelfthMan ? '12' : (player.position ?? index + 1), name: player.name, shirtNumber: player.shirtNumber, captain: player.captain, keeper: player.wicketkeeper }))} />
      )}
    </Box>
  )
}
