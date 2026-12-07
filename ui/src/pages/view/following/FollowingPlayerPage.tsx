import { useState } from 'react'
import { Alert, Box, Skeleton, ToggleButton, Typography } from '@mui/material'
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { CompactToggleGroup } from '../../../components/CompactToggleGroup'
import { useMyFollowing } from '../../../api/followingApi'
import { FollowingSourceProvider } from '../../../api/FollowingSourceProvider'
import { HubMyStats } from '../myPlayers/stats/HubMyStats'
import { HubStatsDrill } from '../myPlayers/stats/HubStatsDrill'
import { HubResults } from '../myPlayers/HubResults'
import { HubResult } from '../myPlayers/HubResult'
import { HUB } from '../myPlayers/hubStyle'
import { creamAlpha } from '../../../brandTokens'
import { FOLLOWING_HOME, safeReturnTo } from './followingPaths'

// docs/specs/171 (slice 2B), mockup 5: one followed player, two read only areas (Stats and Results). The Hub's own components are used as they
// are: inside FollowingSourceProvider they read /me/following/{linkId}/... for the chosen club and link under /account/following. The key the
// components are given is the follow's linkId. A player at more than one club has a club picker; the choice is kept while moving between
// the areas (this component stays mounted across them).
type Area = 'stats' | 'results'

function ResultRoute({ linkId }: { linkId: string }) {
  const { matchId } = useParams()
  return matchId ? <HubResult playerKey={linkId} matchId={matchId} /> : null
}

export default function FollowingPlayerPage() {
  const { linkId = '' } = useParams()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const returnTo = safeReturnTo(new URLSearchParams(search).get('returnTo'))
  const returnQuery = returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ''
  const following = useMyFollowing()
  const [chosenClub, setChosenClub] = useState<string | undefined>()

  if (following.isLoading) {
    return <Skeleton variant="rounded" height={160} aria-busy="true" sx={{ bgcolor: creamAlpha(0.12) }} />
  }
  if (following.isError) return <Alert severity="error">We could not load this player. Please try again later.</Alert>
  const player = (following.data ?? []).find((candidate) => candidate.linkId === linkId)
  if (!player) return <Navigate to={FOLLOWING_HOME} replace />

  const clubs = player.clubs
  const clubId = clubs.some((club) => club.clubId === chosenClub) ? chosenClub : clubs[0]?.clubId
  const base = `${FOLLOWING_HOME}/${linkId}`
  const area: Area = pathname.startsWith(`${base}/results`) ? 'results' : 'stats'
  // The switches show on the two list pages only; a match page or the drill is a step deeper and has the footer's Back.
  const deep = pathname.startsWith(`${base}/results/`) || pathname.startsWith(`${base}/stats/`)

  return (
    <FollowingSourceProvider firstName={player.firstName} clubId={clubId} returnTo={returnTo}>
      <Box data-testid="following-player-page" sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5, minWidth: 0 }}>
        {!deep && (
          <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1, minWidth: 0 }}>
            <Typography component="h2" sx={{ fontWeight: 700, fontSize: 20, overflowWrap: 'anywhere' }}>
              {player.firstName} {player.lastName}
              {clubs.length === 1 && <Typography component="span" sx={{ fontWeight: 400, fontSize: 15, color: HUB.muted }}>{` · ${clubs[0].name}`}</Typography>}
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
              <CompactToggleGroup<Area> value={area} onChange={(next) => navigate(`${base}/${next}${returnQuery}`)} ariaLabel="What to show" tone="dark">
                <ToggleButton value="stats" aria-label="Stats">Stats</ToggleButton>
                <ToggleButton value="results" aria-label="Results">Results</ToggleButton>
              </CompactToggleGroup>
              {clubs.length > 1 && clubId && (
                <CompactToggleGroup<string> value={clubId} onChange={setChosenClub} ariaLabel="Club" tone="dark">
                  {clubs.map((club) => (
                    <ToggleButton key={club.clubId} value={club.clubId} aria-label={club.name}>{club.name}</ToggleButton>
                  ))}
                </CompactToggleGroup>
              )}
            </Box>
          </Box>
        )}
        <Routes>
          <Route index element={<Navigate to={`stats${returnQuery}`} replace />} />
          <Route path="stats" element={<HubMyStats key={clubId} playerKey={linkId} />} />
          <Route path="stats/innings" element={<HubStatsDrill key={clubId} playerKey={linkId} />} />
          <Route path="results" element={<HubResults key={clubId} playerKey={linkId} />} />
          <Route path="results/:matchId" element={<ResultRoute linkId={linkId} />} />
          <Route path="*" element={<Navigate to={`${base}/stats${returnQuery}`} replace />} />
        </Routes>
      </Box>
    </FollowingSourceProvider>
  )
}
