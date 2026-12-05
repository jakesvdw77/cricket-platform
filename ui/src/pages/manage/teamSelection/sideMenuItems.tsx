import AssignmentIndOutlinedIcon from '@mui/icons-material/AssignmentIndOutlined'
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined'
import CampaignOutlinedIcon from '@mui/icons-material/CampaignOutlined'
import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined'
import IosShareOutlinedIcon from '@mui/icons-material/IosShareOutlined'
import FormatListNumberedOutlinedIcon from '@mui/icons-material/FormatListNumberedOutlined'
import SortByAlphaOutlinedIcon from '@mui/icons-material/SortByAlphaOutlined'
import ManageAccountsOutlinedIcon from '@mui/icons-material/ManageAccountsOutlined'
import UndoOutlinedIcon from '@mui/icons-material/UndoOutlined'
import type { ManageMenuItem } from '../../../components/ManageMenu'
import type { TeamSelectionSide } from '../../../api/teamSelectionApi'

export interface SideMenuOptions {
  side: Pick<TeamSelectionSide, 'status' | 'announced' | 'sideId'> & { showBattingOrder?: boolean }
  // Where Select Players leads (the Select Team page of this side), or what it does on that page itself.
  selectTo?: string
  onSelectPlayers?: () => void
  selectDisabled?: boolean
  onAnnounce?: () => void
  announcing?: boolean
  // The Select Team page only: Un-announce Team once announced.
  onUnannounce?: () => void
  // The Select Team page only (docs/specs/163): switch how the players see the announced team, without un-announcing it.
  onLineupOrder?: () => void
  onShare?: () => void
  sharing?: boolean
  // The Select Team page only: Availability opens the availability menu.
  onAvailability?: () => void
  availabilityDisabled?: boolean
  // The Select Team page's own blocked reason, used instead of the generic one while Announce Team is disabled.
  announceBlockedReason?: string
  // docs/specs/164: opens the Assign Team Manager dialog on This Match Only for this side's team and match.
  onAssignManager?: () => void
  // docs/specs/165: opens the Assign Scorer dialog for the match. Left undefined when the caller may not assign (the item is then hidden).
  onAssignScorer?: () => void
  // Get Directions and Show Weather Forecast (each already hidden when there is nothing to show), listed before Share Team.
  locationItems?: ManageMenuItem[]
}

const NOT_READY_REASON: Record<string, string> = {
  NOT_STARTED: 'Pick the team first.',
  IN_PROGRESS: 'Pick the whole team first.',
}

// docs/specs/137: the ordered actions of one club side, built in ONE place for the Matches row and card, the Time Slots card and the Select Team
// page's Manage Team menu, so they cannot drift (like usePollActions). Select Players first, Availability (the page only), Announce
// Team or Un-announce Team, and Share Team always last (page-anatomy section 8).
export function sideMenuItems({ side, selectTo, onSelectPlayers, selectDisabled, onAnnounce, announcing, onUnannounce, onLineupOrder, onShare, sharing, onAvailability, availabilityDisabled, announceBlockedReason, onAssignManager, onAssignScorer, locationItems }: SideMenuOptions): ManageMenuItem[] {
  const items: ManageMenuItem[] = [{ id: 'select-players', title: 'Select Players', description: 'Pick the players for this team.', icon: <GroupsOutlinedIcon fontSize="small" />, to: onSelectPlayers ? undefined : selectTo, onClick: onSelectPlayers, disabled: selectDisabled }]
  if (onAvailability) {
    items.push({ id: 'availability', title: 'Availability', description: "See and ask for this match's availability.", icon: <EventAvailableOutlinedIcon fontSize="small" />, onClick: onAvailability, disabled: availabilityDisabled })
  }
  if (side.announced) {
    if (onUnannounce) {
      items.push({ id: 'unannounce', requires: 'SELECTION_MANAGE', title: 'Un-announce Team', description: 'Take the team back to selection.', icon: <UndoOutlinedIcon fontSize="small" />, onClick: onUnannounce })
    }
    if (onLineupOrder) {
      const batting = side.showBattingOrder !== false
      items.push({
        id: 'lineup-order', requires: 'SELECTION_MANAGE',
        title: batting ? 'Show Alphabetical Order' : 'Show Batting Order',
        description: batting ? 'Players see the team A to Z, with no batting numbers.' : 'Players see the batting order again.',
        icon: batting ? <SortByAlphaOutlinedIcon fontSize="small" /> : <FormatListNumberedOutlinedIcon fontSize="small" />,
        onClick: onLineupOrder,
      })
    }
  } else if (onAnnounce || announceBlockedReason) {
    const ready = side.status === 'READY_TO_ANNOUNCE' && side.sideId !== null && !announceBlockedReason
    items.push({
      id: 'announce', requires: 'SELECTION_MANAGE',
      title: 'Announce Team',
      description: 'Tell the players the team.',
      icon: <CampaignOutlinedIcon fontSize="small" />,
      onClick: onAnnounce,
      disabled: !ready || Boolean(announcing),
      reason: ready ? undefined : (announceBlockedReason ?? NOT_READY_REASON[side.status] ?? 'Pick the whole team first.'),
    })
  }
  if (onAssignManager) {
    items.push({
      id: 'assign-manager',
      requires: 'SELECTION_MANAGE',
      title: 'Assign On The Day Manager',
      description: 'Someone to look after this team for this match only.',
      icon: <ManageAccountsOutlinedIcon fontSize="small" />,
      onClick: onAssignManager,
    })
  }
  if (onAssignScorer) {
    items.push({
      id: 'assign-scorer',
      title: 'Assign Scorer',
      description: 'Someone to read both teams for this match and key them into the scoring app.',
      icon: <AssignmentIndOutlinedIcon fontSize="small" />,
      onClick: onAssignScorer,
    })
  }
  if (locationItems?.length) items.push(...locationItems)
  if (onShare) {
    items.push({
      id: 'share',
      title: 'Share Team',
      description: 'Share the announced team sheet.',
      icon: <IosShareOutlinedIcon fontSize="small" />,
      onClick: onShare,
      disabled: !side.announced || Boolean(sharing),
      reason: side.announced ? undefined : 'Announce the team to share it.',
    })
  }
  return items
}
