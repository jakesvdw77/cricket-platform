import { Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { HubFooterButton, HubFrame } from '../myPlayers/HubFrame'
import ScorerMatchPage from './ScorerMatchPage'
import ScorerMatchesPage from './ScorerMatchesPage'
import ScorerShowTeamPage from './ScorerShowTeamPage'
import { SCORER_HOME } from './scorerFormat'

// docs/specs/165, "Hub: Scorer view": /account/scorer[/matches/:matchId[/show]]. A key-less Hub console (the person is a Match Scorer, not a held
// player). There is one section, My Matches, so no menu is drawn (owner, 2026-12-05); the pages draw their own header with HubPageHeader and the
// footer's Back returns to the list.

export default function ScorerPage() {
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const onMatch = pathname.startsWith(`${SCORER_HOME}/matches/`)
  const onShow = onMatch && pathname.endsWith('/show')
  const footer = onShow
    ? <HubFooterButton onClick={() => navigate(pathname.replace(/\/show$/, ''))}>Back to Match</HubFooterButton>
    : onMatch ? <HubFooterButton onClick={() => navigate(SCORER_HOME)}>Back to My Matches</HubFooterButton> : undefined

  return (
    <HubFrame
      fill
      title="Match Scorer"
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
