import { useState } from 'react'
import type { ReactNode } from 'react'
import { AssignTeamManagerDialog } from '../../../components/AssignTeamManagerDialog'
import { usePermissions } from '../../../auth/permissions'
import type { Match } from '../../../api/matchApi'
import type { Team } from '../../../api/teamApi'
import { formatMatchDateTime } from '../../../utils/matchDateTime'
import { matchSideName, ownSides } from './matchCardHelpers'

export interface AssignManagerTarget {
  teamId: string
  teamName: string
  sectionId: string | null
}

// docs/specs/164: Assign On The Day Manager from a Matches row or card. One target per club side of the match (a derby has two, each
// its own menu item), only those the caller may assign for (SELECTION_MANAGE in the team's section). The dialog opens preset to This
// Match Only and is mounted fresh on each open.
export function useAssignManagerDialog(clubId: string, match: Match, teamsById: Map<string, Team>): {
  targets: AssignManagerTarget[]
  open: (teamId: string) => void
  dialog: ReactNode
} {
  const permissions = usePermissions()
  const [teamId, setTeamId] = useState<string | null>(null)
  const targets = ownSides(match).flatMap((own): AssignManagerTarget[] => {
    const team = teamsById.get(own.teamId)
    const sectionId = team?.sectionId ?? null
    if (!permissions.can('SELECTION_MANAGE', sectionId)) return []
    return [{ teamId: own.teamId, teamName: team?.name ?? matchSideName(match, own.side, teamsById), sectionId }]
  })
  const target = targets.find((candidate) => candidate.teamId === teamId)
  const label = `${matchSideName(match, 'home', teamsById)} v ${matchSideName(match, 'away', teamsById)}, ${formatMatchDateTime(match.matchDate)}`
  const dialog = target ? (
    <AssignTeamManagerDialog
      open
      onClose={() => setTeamId(null)}
      clubId={clubId}
      teamId={target.teamId}
      teamName={target.teamName}
      sectionId={target.sectionId}
      initialKind="MATCH"
      matchId={match.id}
      matchLabel={label}
    />
  ) : null
  return { targets, open: setTeamId, dialog }
}
