import { useMemo } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useMediaQuery, useTheme } from '@mui/material'
import { HubFooterButton, HubFrame } from '../myPlayers/HubFrame'
import { HubMenu } from '../myPlayers/HubMenu'
import type { HubNavItem, HubPillCounts } from '../myPlayers/hubNav'
import ScorerMatchPage from './ScorerMatchPage'
import ScorerMatchesPage from './ScorerMatchesPage'
import ScorerShowTeamPage from './ScorerShowTeamPage'
import { SCORER_HOME } from './scorerFormat'

// docs/specs/165, "Hub: Scorer view": /account/scorer[/matches/:matchId[/show]]. A key-less Hub console (the person is a Match Scorer, not a held
// player) with a one-entry menu, My Matches. The pages draw their own header with HubPageHeader. A phone has no pill row (one entry) and
// gets the footer's Back instead.
const NO_COUNTS: HubPillCounts = { openPolls: 0, invitations: 0, linkRequests: 0, unreadMessages: 0 }
const ITEMS: HubNavItem[] = [{ id: 'matches', label: 'My Matches' }]

export default function ScorerPage() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const theme = useTheme()
  const phone = useMediaQuery(theme.breakpoints.down('sm'), { noSsr: true })
  const items = useMemo(() => ITEMS, [])

  const onMatch = pathname.startsWith(`${SCORER_HOME}/matches/`)
  const onShow = onMatch && pathname.endsWith('/show')
  const footer = onShow
    ? <HubFooterButton onClick={() => navigate(pathname.replace(/\/show$/, ''))}>Back to Match</HubFooterButton>
    : onMatch ? <HubFooterButton onClick={() => navigate(SCORER_HOME)}>Back to My Matches</HubFooterButton> : undefined

  return (
    <HubFrame
      fill
      menuCollapsedByDefault
      title="Match Scorer"
      menu={phone ? undefined : <HubMenu items={items} selectedId="matches" counts={NO_COUNTS} onSelect={() => navigate(SCORER_HOME)} levelKey="root" ariaLabel="Match Scorer sections" />}
      footer={footer}
      testId="scorer-page"
    >
      <Routes>
        <Route index element={<ScorerMatchesPage />} />
        <Route path="matches/:matchId/show" element={<ScorerShowTeamPage />} />
        <Route path="matches/:matchId" element={<ScorerMatchPage />} />
        <Route path="*" element={<ScorerMatchesPage />} />
      </Routes>
    </HubFrame>
  )
}
