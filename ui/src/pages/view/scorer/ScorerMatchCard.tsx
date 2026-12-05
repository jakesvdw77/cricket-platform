import { Box, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'
import { creamAlpha } from '../../../brandTokens'
import { useScorerMatch } from '../../../api/scorerApi'
import type { ScorerMatchSummaryDto } from '../../../api/scorerApi'
import { HubWeatherBadge } from '../myPlayers/HubFixtureLocation'
import { HUB } from '../myPlayers/hubStyle'
import { withinForecastDays } from '../myPlayers/matchFormat'
import { accessEndsText, matchTitleText, whenText } from '../teamManager/utils/teamManagerFormat'
import { SCORER_HOME } from './scorerFormat'

// docs/specs/165: one match of My Matches. The whole card is one link to the match page. The weather badge sits top right (a phone drops it under
// the time) and exists only within six days; it needs the field position, which only the match read carries (the same cached read the match page
// makes), so that read is made only for a match inside the forecast window.
function CardWeather({ matchId, date, time, now }: { matchId: string; date: string; time?: string | null; now: Date }) {
  const inRange = withinForecastDays(date, now)
  const match = useScorerMatch(inRange ? matchId : undefined)
  if (!inRange || !match.data || match.data.phase === 'RECENT') return null
  return <HubWeatherBadge row={{ ...match.data, time: match.data.time ?? time }} />
}

export function ScorerMatchCard({ match, now }: { match: ScorerMatchSummaryDto; now: Date }) {
  const ends = accessEndsText(match.accessEndsAt)
  return (
    <Box
      component="article"
      data-testid="scorer-match-card"
      sx={{ position: 'relative', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 0.75, p: 1.5, minHeight: 44, border: 1, borderColor: HUB.line, borderLeft: `4px solid ${HUB.gold}`, borderRadius: '4px', bgcolor: creamAlpha(0.07), '&:hover': { bgcolor: creamAlpha(0.12) }, '&:focus-within': { outline: `2px solid ${HUB.gold}`, outlineOffset: 2 } }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography component="span" sx={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: HUB.muted, overflowWrap: 'anywhere' }}>{match.leagueName || 'Friendly'}</Typography>
        <Box sx={{ ml: 'auto', position: 'relative', zIndex: 1, pointerEvents: 'none' }}>
          <CardWeather matchId={match.matchId} date={match.date} time={match.time} now={now} />
        </Box>
      </Box>
      <Typography component="h3" sx={{ fontFamily: HUB.display, fontWeight: 700, fontSize: 22, lineHeight: 1.15, m: 0, overflowWrap: 'anywhere' }}>
        <Box component={RouterLink} to={`${SCORER_HOME}/matches/${match.matchId}`} sx={{ color: 'inherit', textDecoration: 'none', outline: 'none', '&::after': { content: '""', position: 'absolute', inset: 0 } }}>
          {matchTitleText(match.home.name, match.away.name)}
        </Box>
      </Typography>
      <Typography sx={{ fontSize: 15, color: HUB.cream }}>{[whenText(match.date, match.time), match.venue].filter(Boolean).join(' · ')}</Typography>
      {ends && <Typography data-testid="access-ends" sx={{ fontSize: 13, color: HUB.muted }}>Access ends {ends}</Typography>}
    </Box>
  )
}
