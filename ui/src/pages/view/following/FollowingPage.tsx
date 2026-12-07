import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { HubFooterButton, HubFrame } from '../myPlayers/HubFrame'
import FollowingListPage from './FollowingListPage'
import FollowingPlayerPage from './FollowingPlayerPage'
import { FOLLOWING_HOME, carriedQueryOf, safeReturnTo } from './followingPaths'

// docs/specs/171 (slice 2B): /account/following[/:linkId/(stats|results)...]. A key-less Hub console like the Match Scorer's: the person follows
// players, they do not hold one, so there is no player selector, no menu and no profile chooser card here. The pages draw their own header
// (HubPageHeader); this shell owns the footer's Back.
const PLAYER_PATH = /^\/account\/following\/([^/]+)(?:\/(stats|results)(?:\/([^/]+))?)?\/?$/

export default function FollowingPage() {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const match = PLAYER_PATH.exec(pathname)
  const linkId = match?.[1]
  const area = match?.[2]
  const leaf = match?.[3]
  const scope = carriedQueryOf(search)
  const returnTo = safeReturnTo(new URLSearchParams(search).get('returnTo'))
  const withScope = (path: string) => (scope ? `${path}?${scope}` : path)

  let footer
  if (!linkId) {
    footer = <HubFooterButton onClick={() => navigate('/account/options')}>Back to Account</HubFooterButton>
  } else if (area === 'stats' && leaf === 'innings') {
    footer = <HubFooterButton onClick={() => navigate(withScope(`${FOLLOWING_HOME}/${linkId}/stats`))}>Back to Player Stats</HubFooterButton>
  } else if (area === 'results' && leaf) {
    const fromStats = new URLSearchParams(search).get('origin') === 'stats'
    footer = fromStats ? (
      <HubFooterButton onClick={() => navigate(withScope(`${FOLLOWING_HOME}/${linkId}/stats`))}>Back to Player Stats</HubFooterButton>
    ) : (
      <HubFooterButton onClick={() => navigate(withScope(`${FOLLOWING_HOME}/${linkId}/results`))}>Back to Results</HubFooterButton>
    )
  } else {
    footer = <HubFooterButton onClick={() => navigate(returnTo ?? FOLLOWING_HOME)}>Back to Following</HubFooterButton>
  }

  return (
    <HubFrame title="Following" footer={footer} testId="following-page" maxWidth={1320}>
      <Routes>
        <Route index element={<FollowingListPage />} />
        <Route path=":linkId/*" element={<FollowingPlayerPage />} />
        <Route path="*" element={<Navigate to={FOLLOWING_HOME} replace />} />
      </Routes>
    </HubFrame>
  )
}
