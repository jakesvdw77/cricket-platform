import { useMemo } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useMediaQuery, useTheme } from '@mui/material'
import { useTeamManagerMatches } from '../../../api/teamManagerApi'
import { HubFooterButton, HubFrame } from '../myPlayers/HubFrame'
import { HubMenu } from '../myPlayers/HubMenu'
import { HubPillStrip } from '../myPlayers/HubPillStrip'
import type { HubNavItem, HubPillCounts } from '../myPlayers/hubNav'
import TeamManagerMatchesPage from './TeamManagerMatchesPage'
import TeamManagerMatchPage from './TeamManagerMatchPage'
import TeamManagerShowTeamPage from './TeamManagerShowTeamPage'
import TeamManagerSquadPage from './TeamManagerSquadPage'

// docs/specs/164-team-manager.md, "Hub: Team Manager view": /account/team-manager[/matches/:matchId | /squad/:teamId]. A key-less Hub console
// (no player key: the person is a Team Manager, not a held player) with its own small menu, My Matches always and Squad only while the
// person holds a standing (season or league) assignment. The pages draw their own header with HubPageHeader. The phone top bar's Home and
// Menu buttons (HubPhoneBarButtons) are player-key based and are left out here: a phone gets the pill row and the footer's Back instead.
export const TEAM_MANAGER_PATH = '/account/team-manager'
const NO_COUNTS: HubPillCounts = { openPolls: 0, invitations: 0, linkRequests: 0, unreadMessages: 0 }

export default function TeamManagerPage() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const theme = useTheme()
  const phone = useMediaQuery(theme.breakpoints.down('sm'), { noSsr: true })
  const matches = useTeamManagerMatches()
  // Squad is for a standing assignment only (the server enforces it again): the team comes from the first such row.
  const standing = useMemo(() => matches.data?.find((match) => match.kind === 'SEASON' || match.kind === 'LEAGUE'), [matches.data])

  const items = useMemo<HubNavItem[]>(() => [{ id: 'matches', label: 'My Matches' }, ...(standing ? [{ id: 'squad', label: 'Squad' }] : [])], [standing])
  const selectedId = pathname.startsWith(`${TEAM_MANAGER_PATH}/squad`) ? 'squad' : 'matches'
  const select = (item: HubNavItem) => navigate(item.id === 'squad' && standing ? `${TEAM_MANAGER_PATH}/squad/${standing.teamId}` : TEAM_MANAGER_PATH)

  const onMatch = pathname.startsWith(`${TEAM_MANAGER_PATH}/matches/`)
  const onShow = onMatch && pathname.endsWith('/show')
  const footer = onShow
    ? <HubFooterButton onClick={() => navigate(pathname.replace(/\/show$/, ''))}>Back to Match</HubFooterButton>
    : onMatch ? <HubFooterButton onClick={() => navigate(TEAM_MANAGER_PATH)}>Back to My Matches</HubFooterButton> : undefined

  return (
    <HubFrame
      fill
      menuCollapsedByDefault
      title="Team Manager"
      menu={phone || items.length < 2 ? undefined : <HubMenu items={items} selectedId={selectedId} counts={NO_COUNTS} onSelect={select} levelKey="root" ariaLabel="Team Manager sections" />}
      stickyTop={phone && items.length > 1 ? <HubPillStrip label="Team Manager sections" items={items} selectedId={selectedId} onSelect={select} /> : undefined}
      footer={footer}
      testId="team-manager-page"
    >
      <Routes>
        <Route index element={<TeamManagerMatchesPage />} />
        <Route path="matches/:matchId/show" element={<TeamManagerShowTeamPage />} />
        <Route path="matches/:matchId" element={<TeamManagerMatchPage />} />
        <Route path="squad/:teamId" element={<TeamManagerSquadPage />} />
        <Route path="*" element={<TeamManagerMatchesPage />} />
      </Routes>
    </HubFrame>
  )
}
