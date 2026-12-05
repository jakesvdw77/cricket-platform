import { Box, Typography } from '@mui/material'
import { alpha } from '@mui/material/styles'
import { Link as RouterLink } from 'react-router-dom'
import { creamAlpha } from '../../../brandTokens'
import type { TeamManagerMatchSummaryDto } from '../../../api/teamManagerApi'
import { useTeamManagerMatch } from '../../../api/teamManagerApi'
import { HubWeatherBadge } from '../myPlayers/HubFixtureLocation'
import { HUB } from '../myPlayers/hubStyle'
import { withinForecastDays } from '../myPlayers/matchFormat'
import { StatusChip } from './TeamManagerCard'
import { KIND_LABELS, TEAM_MANAGER_HOME, accessEndsText, matchTitleText, whenText } from './utils/teamManagerFormat'

// docs/specs/164: one match of My Matches. The whole card is one link to the match page. The weather badge sits top right (a phone drops it
// under the time) and exists only within six days; it needs the field position, which only the match read carries (the same cached read the
// match page makes), so that read is made only for a match inside the forecast window.
function CardWeather({ matchId, date, time, now }: { matchId: string; date: string; time?: string | null; now: Date }) {
  const inRange = withinForecastDays(date, now)
  const match = useTeamManagerMatch(inRange ? matchId : undefined)
  if (!inRange || !match.data || match.data.phase === 'RECENT') return null
  return <HubWeatherBadge row={{ ...match.data, time: match.data.time ?? time }} />
}

export function TeamManagerMatchCard({ match, now }: { match: TeamManagerMatchSummaryDto; now: Date }) {
  const ends = match.kind === 'MATCH' ? accessEndsText(match.accessEndsAt) : ''
  const league = match.leagueName
  return (
    <Box
      component="article"
      data-testid="team-manager-match-card"
      sx={{ position: 'relative', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 0.75, p: 1.5, minHeight: 44, border: 1, borderColor: HUB.line, borderLeft: `4px solid ${match.kind === 'MATCH' ? HUB.gold : HUB.line}`, borderRadius: '4px', bgcolor: creamAlpha(0.07), '&:hover': { bgcolor: creamAlpha(0.12) }, '&:focus-within': { outline: `2px solid ${HUB.gold}`, outlineOffset: 2 } }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography component="span" sx={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: HUB.muted, overflowWrap: 'anywhere' }}>{league || match.home.name}</Typography>
        <StatusChip label={KIND_LABELS[match.kind]} testId="match-kind-chip" />
        <Box sx={{ ml: 'auto', position: 'relative', zIndex: 1, pointerEvents: 'none' }}>
          <CardWeather matchId={match.matchId} date={match.date} time={match.time} now={now} />
        </Box>
      </Box>
      <Typography component="h3" sx={{ fontFamily: HUB.display, fontWeight: 700, fontSize: 22, lineHeight: 1.15, m: 0, overflowWrap: 'anywhere' }}>
        <Box component={RouterLink} to={`${TEAM_MANAGER_HOME}/matches/${match.matchId}`} sx={{ color: 'inherit', textDecoration: 'none', outline: 'none', '&::after': { content: '""', position: 'absolute', inset: 0 } }}>
          {matchTitleText(match.home.name, match.away.name)}
        </Box>
      </Typography>
      <Typography sx={{ fontSize: 15, color: HUB.cream }}>{[whenText(match.date, match.time), match.venue].filter(Boolean).join(' · ')}</Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Box
          component="span"
          data-testid="announced-chip"
          sx={{ px: 1, py: '2px', borderRadius: '4px', fontSize: 12, fontWeight: 600, lineHeight: 1.4, color: match.announced ? HUB.ink : HUB.sand, bgcolor: match.announced ? HUB.gold : 'transparent', border: `1px solid ${match.announced ? HUB.gold : alpha(HUB.cream, 0.28)}` }}
        >
          {match.announced ? 'Team Announced' : 'Not Announced Yet'}
        </Box>
        {ends && <Typography data-testid="access-ends" sx={{ fontSize: 13, color: HUB.muted }}>Access ends {ends}</Typography>}
      </Box>
    </Box>
  )
}
