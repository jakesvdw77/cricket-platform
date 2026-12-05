import { Box, Typography } from '@mui/material'
import { isAxiosError } from 'axios'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../../components/Button'
import { isScorerEnded, useScorerMatch, useUpdateScorerLinks } from '../../../api/scorerApi'
import { HubDirectionsButton, HubWeatherPanel } from '../myPlayers/HubFixtureLocation'
import { HubPageHeader } from '../myPlayers/HubPageHeader'
import { HUB, hubOutlineButton } from '../myPlayers/hubStyle'
import { TeamManagerLinksCard } from '../teamManager/TeamManagerLinksCard'
import { TeamManagerPlayingConditionsCard } from '../teamManager/TeamManagerPlayingConditionsCard'
import { EndedState, LoadFailed, NotFoundState, PageSkeleton } from '../teamManager/TeamManagerStates'
import { accessEndsText, whenText } from '../teamManager/utils/teamManagerFormat'
import { ScorerSideCard } from './ScorerSideCard'
import { ENDED_TEXT, SCORER_HOME, matchTitle } from './scorerFormat'

// docs/specs/165 (the match page): header with Show Team and Playing Conditions (both outlined: the page has no primary action), Get Directions
// on the date row, an on-the-day banner, the forecast, the playing conditions, a card per side and the scoring and streaming links. Phone: one
// column in that order. Wide: the playing conditions and the sides on the left, the weather and links on the right.
const CONDITIONS_ID = 'scorer-playing-conditions'

export default function ScorerMatchPage() {
  const { matchId } = useParams<{ matchId: string }>()
  const navigate = useNavigate()
  const query = useScorerMatch(matchId)
  const saveLinks = useUpdateScorerLinks(matchId ?? '')
  const match = query.data

  if (query.isError) {
    if (isScorerEnded(query.error)) return <EndedState title="Access To This Match Has Ended" text={ENDED_TEXT} home={SCORER_HOME} />
    if (isAxiosError(query.error) && query.error.response?.status === 404) return <NotFoundState what="This match" />
    return <LoadFailed what="this match" onRetry={() => void query.refetch()} />
  }
  if (!match) return <PageSkeleton />

  const ends = accessEndsText(match.accessEndsAt)
  const jump = () => document.getElementById(CONDITIONS_ID)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  // An empty grid item (a card that renders nothing) must not leave a gap.
  const slot = { '&:empty': { display: 'none' } } as const

  return (
    <Box data-testid="scorer-match" sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
      <HubPageHeader
        title={matchTitle(match)}
        actions={
          <>
            <Button variant="secondary" size="compact" onClick={() => navigate(`${SCORER_HOME}/matches/${match.matchId}/show`)} sx={[hubOutlineButton, { minHeight: 44 }] as never}>Show Team</Button>
            <Button variant="secondary" size="compact" onClick={jump} sx={[hubOutlineButton, { minHeight: 44 }] as never}>Playing Conditions</Button>
          </>
        }
      />
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
        <Typography data-testid="match-when" sx={{ fontSize: 16, color: HUB.muted, minWidth: 0 }}>{[whenText(match.date, match.time), match.playingAreaName || match.venue].filter(Boolean).join(' · ')}</Typography>
        <HubDirectionsButton row={match} venue={match.venue} />
      </Box>
      {ends && (
        <Box data-testid="on-the-day-banner" role="note" sx={{ border: 1, borderColor: HUB.gold, borderLeft: `4px solid ${HUB.gold}`, borderRadius: '4px', p: 1.5, fontSize: 16 }}>
          <Box component="b">On the day.</Box> Access to this match ends {ends}.
        </Box>
      )}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(0, 2fr)' }, gap: 1.5, alignItems: 'start' }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5, minWidth: 0 }}>
          <Box sx={{ display: { lg: 'none' }, minWidth: 0, ...slot }}><HubWeatherPanel match={match} /></Box>
          <TeamManagerPlayingConditionsCard playingConditions={match.playingConditions} id={CONDITIONS_ID} />
          <Box component="section" aria-label="Teams" data-testid="scorer-teams" sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
            <Typography component="h2" sx={{ fontFamily: HUB.display, fontWeight: 600, fontSize: 14, letterSpacing: '0.18em', textTransform: 'uppercase', color: HUB.muted, m: 0 }}>Teams</Typography>
            {match.sides.map((side, index) => <ScorerSideCard key={`${side.teamName}-${index}`} side={side} />)}
          </Box>
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5, minWidth: 0 }}>
          <Box sx={{ display: { xs: 'none', lg: 'block' }, minWidth: 0, ...slot }}><HubWeatherPanel match={match} /></Box>
          <TeamManagerLinksCard key={`${match.scoringUrl}|${match.streamingUrl}`} match={match} save={saveLinks} />
        </Box>
      </Box>
    </Box>
  )
}
