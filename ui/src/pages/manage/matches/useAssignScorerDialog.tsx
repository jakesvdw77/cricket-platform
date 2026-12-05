import { useState } from 'react'
import type { ReactNode } from 'react'
import { AssignScorerDialog } from '../../../components/AssignScorerDialog'
import { usePermissions } from '../../../auth/permissions'
import type { Match } from '../../../api/matchApi'
import type { Team } from '../../../api/teamApi'
import { ownSides } from './matchCardHelpers'

// The sections of the match's club sides, for the permission reach (a Match Scorer is assigned per match, so either side's section counts).
export function matchSectionIds(match: Pick<Match, 'homeTeamId' | 'awayTeamId'>, teamsById: Map<string, Team>): (string | null)[] {
  return ownSides(match).map((own) => teamsById.get(own.teamId)?.sectionId ?? null)
}

// docs/specs/165 rule 19: Assign Scorer from a Matches row or card, a Team Selection card or row, the Select Team page and the match view.
// One entry per match (not per side): SELECTION_MANAGE or MATCHES_EDIT held through the section of either side (docs/specs/165 rule 8);
// with no section known the club-wide permission decides. Hidden, not disabled, without it; the server checks again. The dialog is
// mounted fresh on each open.
export function useAssignScorerDialog(clubId: string, matchId: string, matchLabel: string, sectionIds: (string | null | undefined)[]): {
  canAssign: boolean
  open: () => void
  dialog: ReactNode
} {
  const permissions = usePermissions()
  const [opened, setOpened] = useState(false)
  const may = (sectionId?: string | null) => permissions.can('SELECTION_MANAGE', sectionId) || permissions.can('MATCHES_EDIT', sectionId)
  const canAssign = sectionIds.length === 0 ? may() : sectionIds.some((sectionId) => may(sectionId))
  const dialog = opened && canAssign ? <AssignScorerDialog open onClose={() => setOpened(false)} clubId={clubId} matchId={matchId} matchLabel={matchLabel} /> : null
  return { canAssign, open: () => setOpened(true), dialog }
}
