import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined'
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined'
import LiveTvOutlinedIcon from '@mui/icons-material/LiveTvOutlined'
import OpenInNewOutlinedIcon from '@mui/icons-material/OpenInNewOutlined'
import ScoreboardOutlinedIcon from '@mui/icons-material/ScoreboardOutlined'
import ShareOutlinedIcon from '@mui/icons-material/ShareOutlined'
import SportsScoreOutlinedIcon from '@mui/icons-material/SportsScoreOutlined'
import UploadFileOutlinedIcon from '@mui/icons-material/UploadFileOutlined'
import ManageAccountsOutlinedIcon from '@mui/icons-material/ManageAccountsOutlined'
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined'
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { TeamSheetDialog, sheetTeamOf } from '../../../components/TeamSheetDialog'
import { ManageMenu } from '../../../components/ManageMenu'
import type { ManageMenuItem } from '../../../components/ManageMenu'
import type { Match } from '../../../api/matchApi'
import type { Team } from '../../../api/teamApi'
import type { League } from '../../../api/leagueApi'
import type { Season } from '../../../api/seasonApi'
import { currentOrigin, withReturnTo } from '../../../utils/returnTo'
import { formatMatchDateTime } from '../../../utils/matchDateTime'
import { selectTeamPath } from '../teamSelection/selectionLinks'
import { resultActionFor, resultImportActionFor } from './matchResultHelpers'
import { NO_CLUB_TEAM_REASON, matchSideName, ownSides, pollDestination } from './matchCardHelpers'
import type { PollDestination } from './matchCardHelpers'
import { useTeamSheetShare } from './useTeamSheetShare'
import { useMatchLocationItems } from '../../../hooks/useMatchLocationItems'
import { useAssignManagerDialog } from './useAssignManagerDialog'
import { matchSectionIds, useAssignScorerDialog } from './useAssignScorerDialog'
import AssignmentIndOutlinedIcon from '@mui/icons-material/AssignmentIndOutlined'

export interface MatchRowMenuProps {
  clubId: string
  match: Match
  teamsById: Map<string, Team>
  leaguesById: Map<string, League>
  seasonsById: Map<string, Season>
  testId?: string
}

export const MATCHES_PATH = '/manage/fixtures/matches'

// "View result" to "View Result": the menu labels are Title Case, the shared result helpers keep their sentence form.
export function titleCase(text: string): string {
  return text.replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
}

// The Open Availability item(s): one when the match has no poll or one poll, one per poll (named) when it has several. A menu
// cannot anchor a second menu, so the poll choice is flattened into items, each a link.
export function availabilityMenuItems(
  destination: PollDestination,
  leaveTo: (destination: string) => string,
  disabledReason: string | null,
  description?: string,
): ManageMenuItem[] {
  const icon = <EventAvailableOutlinedIcon fontSize="small" />
  const blocked = { disabled: Boolean(disabledReason), reason: disabledReason ?? undefined }
  if (destination.kind === 'link') {
    return [{ id: 'availability', title: 'Open Availability', description, icon, to: leaveTo(destination.to), ...blocked }]
  }
  return destination.options.map((option, index) => ({
    id: `availability-${index}`,
    title: `Open Availability: ${option.label}`,
    description,
    icon,
    to: leaveTo(option.to),
    ...blocked,
  }))
}

// docs/specs/130 and docs/standards/page-anatomy.md section 6: the ONE actions button of a match row or card, a dense kebab menu.
// Deactivate, Reactivate and Delete stay on the edit page (038, 109). Scoring and Watch Live open the match's own links in a new
// tab. Share Match is last (docs/specs/131). The button never navigates the row it sits in.
export function MatchRowMenu({ clubId, match, teamsById, leaguesById, seasonsById, testId = 'match-actions' }: MatchRowMenuProps) {
  const location = useLocation()
  const base = `${MATCHES_PATH}/${match.id}`
  const home = matchSideName(match, 'home', teamsById)
  const away = matchSideName(match, 'away', teamsById)
  // docs/specs/127: every destination returns to the list the menu is on.
  const leaveTo = (destination: string) => withReturnTo(destination, currentOrigin(location), 'Matches')
  const { openShare, shareDialog } = useTeamSheetShare({ clubId, match, teamsById, leaguesById, seasonsById })
  // docs/specs/137: Get Directions and Show Weather Forecast (each hidden when there is nothing to show).
  const location_ = useMatchLocationItems(clubId, match, { title: `${home} v ${away}`, leagueFormat: match.leagueId ? leaguesById.get(match.leagueId)?.format : null })

  const [printOpen, setPrintOpen] = useState(false)
  // docs/specs/164: Assign On The Day Manager (one item per club side the caller may assign for).
  const assign = useAssignManagerDialog(clubId, match, teamsById)
  // docs/specs/165: Assign Scorer (one item per match, hidden without SELECTION_MANAGE or MATCHES_EDIT).
  const assignScorer = useAssignScorerDialog(clubId, match.id, `${home} v ${away}, ${formatMatchDateTime(match.matchDate)}`, matchSectionIds(match, teamsById))
  const hasOwnTeam = ownSides(match).length > 0
  // docs/specs/153: the sheet is printed for our side(s) of this match.
  const sheetTeams = ownSides(match).flatMap((own) => {
    const team = teamsById.get(own.teamId)
    return team ? [sheetTeamOf(team)] : []
  })
  const noTeamReason = hasOwnTeam ? null : NO_CLUB_TEAM_REASON
  const resultAction = resultActionFor(match)
  const importAction = resultImportActionFor(match)

  const items: ManageMenuItem[] = [
    { id: 'open', title: 'Open Match', icon: <OpenInNewOutlinedIcon fontSize="small" />, to: leaveTo(base) },
    { id: 'edit', requires: 'MATCHES_EDIT' as const, title: 'Edit Match', icon: <EditOutlinedIcon fontSize="small" />, to: leaveTo(`${base}/edit`) },
    {
      id: 'select-team', requires: 'SELECTION_VIEW' as const,
      title: 'Select Team',
      icon: <GroupsOutlinedIcon fontSize="small" />,
      to: hasOwnTeam ? leaveTo(selectTeamPath(match.id, null, Boolean(match.homeTeamId))) : undefined,
      disabled: !hasOwnTeam,
      reason: NO_CLUB_TEAM_REASON,
    },
    ...availabilityMenuItems(pollDestination(match, teamsById), leaveTo, noTeamReason),
    ...assign.targets.map((target) => ({
      id: `assign-manager-${target.teamId}`,
      requires: 'SELECTION_MANAGE' as const,
      title: assign.targets.length > 1 ? `Assign On The Day Manager: ${target.teamName}` : 'Assign On The Day Manager',
      icon: <ManageAccountsOutlinedIcon fontSize="small" />,
      onClick: () => assign.open(target.teamId),
    })),
    ...(assignScorer.canAssign ? [{ id: 'assign-scorer', title: 'Assign Scorer', icon: <AssignmentIndOutlinedIcon fontSize="small" />, onClick: assignScorer.open }] : []),
    ...(resultAction ? [{ id: 'result', title: titleCase(resultAction.label), icon: <SportsScoreOutlinedIcon fontSize="small" />, to: leaveTo(resultAction.to) }] : []),
    ...(importAction ? [{ id: 'import-result', requires: 'RESULTS_EDIT' as const, title: titleCase(importAction.label), icon: <UploadFileOutlinedIcon fontSize="small" />, to: leaveTo(importAction.to) }] : []),
    ...(match.scoringUrl
      ? [{ id: 'scoring', title: 'Scoring', icon: <ScoreboardOutlinedIcon fontSize="small" />, onClick: () => window.open(match.scoringUrl as string, '_blank', 'noopener,noreferrer') }]
      : []),
    ...(match.streamingUrl
      ? [{ id: 'watch-live', title: 'Watch Live', icon: <LiveTvOutlinedIcon fontSize="small" />, onClick: () => window.open(match.streamingUrl as string, '_blank', 'noopener,noreferrer') }]
      : []),
    ...location_.items,
    ...(sheetTeams.length > 0
      ? [{ id: 'print-team-sheet', requires: 'TEAMS_VIEW' as const, title: 'Print Team Sheet', icon: <PrintOutlinedIcon fontSize="small" />, onClick: () => setPrintOpen(true) }]
      : []),
    // docs/specs/131: Share Match is last (page-anatomy section 6b); a played match hands over to the result share.
    { id: 'share-match', title: 'Share Match', icon: <ShareOutlinedIcon fontSize="small" />, onClick: openShare },
  ]
  return (
    <>
      <ManageMenu
        trigger="kebab"
        dense
        label={`Actions for ${home} v ${away}`}
        testId={`${testId}-${match.id}`}
        groups={[{ id: 'actions', heading: 'Actions', items }]}
      />
      {shareDialog}
      {assign.dialog}
      {assignScorer.dialog}
      {printOpen && (
        <TeamSheetDialog
          open
          onClose={() => setPrintOpen(false)}
          clubId={clubId}
          teams={sheetTeams}
          seasonId={match.seasonId}
          seasonLabel={seasonsById.get(match.seasonId)?.label ?? null}
          matches={[match]}
          initialMode="one"
          initialMatchId={match.id}
        />
      )}
      {location_.dialogs}
    </>
  )
}
