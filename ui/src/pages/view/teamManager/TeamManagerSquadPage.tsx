import { Box } from '@mui/material'
import { isAxiosError } from 'axios'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Button } from '../../../components/Button'
import { useTeamManagerSquad, isTeamManagerEnded } from '../../../api/teamManagerApi'
import { emptyLine } from '../myPlayers/HubLeagueTabs'
import { HubPageHeader } from '../myPlayers/HubPageHeader'
import { hubGoldButton } from '../myPlayers/hubStyle'
import { LineupRow } from './LineupRow'
import { StatusChip, TeamManagerCard } from './TeamManagerCard'
import { TeamManagerNotesCard } from './TeamManagerNotesCard'
import { TeamManagerPlayingConditionsCard } from './TeamManagerPlayingConditionsCard'
import { TeamManagerSheetDialog } from './TeamManagerSheetDialog'
import { BlockedState, EndedState, LoadFailed, NotFoundState, PageSkeleton } from './TeamManagerStates'
import { KIND_LABELS } from './utils/teamManagerFormat'

// docs/specs/164 rules 16 to 19 (Squad): for a season or league team manager, the whole squad with contacts, the club's notes and one playing
// conditions card per league the team plays in. The same line rows as the match line-up, without batting numbers.
export default function TeamManagerSquadPage() {
  const { teamId } = useParams<{ teamId: string }>()
  const query = useTeamManagerSquad(teamId)
  const squad = query.data
  const [printing, setPrinting] = useState(false)

  if (query.isError) {
    if (isTeamManagerEnded(query.error)) return <EndedState title="Access To This Squad Has Ended" text="The team manager assignment for this team is no longer active." />
    if (isAxiosError(query.error)) {
      const status = query.error.response?.status
      if (status === 403) return <BlockedState text="Squad access is for season and league team managers" />
      if (status === 404) return <NotFoundState what="This squad" />
    }
    return <LoadFailed what="the squad" onRetry={() => void query.refetch()} />
  }
  if (!squad) return <PageSkeleton />

  return (
    <Box data-testid="team-manager-squad" sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
      <HubPageHeader
        title={`${squad.team.name} Squad`}
        actions={<Button size="compact" onClick={() => setPrinting(true)} sx={[hubGoldButton, { minHeight: 44 }] as never}>Print Team Sheet</Button>}
      />
      <TeamManagerSheetDialog open={printing} onClose={() => setPrinting(false)} squad={squad} allowSquadModes />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(0, 2fr)' }, gap: 1.5, alignItems: 'start' }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5, minWidth: 0 }}>
          <TeamManagerCard title="Squad" chip={<StatusChip label={[KIND_LABELS[squad.kind], squad.season?.name].filter(Boolean).join(' · ')} />} testId="squad-card">
            {squad.players.length === 0 ? (
              <Box sx={{ p: 2 }}><Box sx={emptyLine}>No players in the squad yet</Box></Box>
            ) : (
              <Box component="ul" sx={{ m: 0, p: 0 }}>
                {squad.players.map((player, index) => <LineupRow key={`${player.firstName}-${player.lastName}-${index}`} player={player} />)}
              </Box>
            )}
          </TeamManagerCard>
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5, minWidth: 0 }}>
          <TeamManagerNotesCard notes={squad.notes} />
          {squad.playingConditions.map((pc, index) => (
            <TeamManagerPlayingConditionsCard key={`${pc.leagueName ?? 'none'}-${index}`} playingConditions={pc} />
          ))}
        </Box>
      </Box>
    </Box>
  )
}
