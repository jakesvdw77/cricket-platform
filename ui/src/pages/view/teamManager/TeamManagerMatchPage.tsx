import { Box, Typography } from '@mui/material'
import { isAxiosError } from 'axios'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../../components/Button'
import { useTeamManagerMatch, useUpdateTeamManagerLinks, isTeamManagerEnded } from '../../../api/teamManagerApi'
import type { TeamManagerMatchDto } from '../../../api/teamManagerApi'
import { Fact, FactsCard } from '../myPlayers/HubFacts'
import { HubDirectionsButton, HubWeatherPanel } from '../myPlayers/HubFixtureLocation'
import { emptyLine } from '../myPlayers/HubLeagueTabs'
import { HubPageHeader } from '../myPlayers/HubPageHeader'
import { HUB, hubGoldButton, hubOutlineButton } from '../myPlayers/hubStyle'
import { CaptainKeeperCard } from './CaptainKeeperCard'
import { LineupRow } from './LineupRow'
import { StatusChip, TeamManagerCard } from './TeamManagerCard'
import { TeamManagerBowlingPlanCard } from './TeamManagerBowlingPlanCard'
import { TeamManagerLinksCard } from './TeamManagerLinksCard'
import { TeamManagerNotesCard } from './TeamManagerNotesCard'
import { TeamManagerPlayingConditionsCard } from './TeamManagerPlayingConditionsCard'
import { TeamManagerSheetDialog } from './TeamManagerSheetDialog'
import { EndedState, LoadFailed, NotFoundState, PageSkeleton } from './TeamManagerStates'
import { accessEndsText, matchTitleText, whenText } from './utils/teamManagerFormat'

// docs/specs/164 rules 5 to 8 (the match page): on-the-day banner, forecast, Captain and Wicketkeeper, the playing conditions (placed straight
// under the captain card, above the line-up, because the captain needs them most), the line-up in batting order, and the club's notes.
// Phone: one column in that order. Wide: captain, conditions, line-up and bowling plan on the left; facts, the scoring and streaming links, weather and notes on the right.
const CONDITIONS_ID = 'team-manager-playing-conditions'

function Lineup({ match }: { match: TeamManagerMatchDto }) {
  const chip = <StatusChip label={match.announced ? 'Announced' : 'Not Announced Yet'} good={match.announced} testId="lineup-announced-chip" />
  if (!match.sideSaved) {
    return (
      <TeamManagerCard title="Line-up" chip={chip} testId="lineup-card">
        <Box data-testid="lineup-empty" sx={{ p: 2, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 0.5, textAlign: 'center' }}>
          <Typography component="h4" sx={{ fontSize: 18, fontWeight: 600, color: HUB.sand }}>No Team Selected Yet</Typography>
          <Typography sx={{ fontSize: 15, color: HUB.muted }}>The line-up and numbers appear once a side is saved.</Typography>
        </Box>
      </TeamManagerCard>
    )
  }
  return (
    <TeamManagerCard title="Line-up" chip={chip} testId="lineup-card">
      {match.lineup.length === 0 ? (
        <Box sx={{ p: 2 }}><Box sx={emptyLine}>No players in the line-up</Box></Box>
      ) : (
        <Box component="ul" sx={{ m: 0, p: 0 }}>
          {match.lineup.map((player, index) => (
            <LineupRow key={`${player.firstName}-${player.lastName}-${index}`} player={player} position={player.twelfth ? '12th' : (player.battingPosition ?? index + 1)} />
          ))}
        </Box>
      )}
    </TeamManagerCard>
  )
}

function MatchFacts({ match }: { match: TeamManagerMatchDto }) {
  const venue = match.playingAreaName || match.venue
  return (
    <FactsCard title="Match" single testId="match-facts-card">
      <Fact label="Our team" value={match.ourTeam.name} single />
      <Fact label="Opposition" value={match.opposition.name} single />
      <Fact label="Date and time" value={whenText(match.date, match.time)} single />
      <Fact label="Venue" value={venue || 'TBC'} single last={!match.league} />
      {match.league && <Fact label="League" value={[match.league.name, match.season?.name].filter(Boolean).join(' · ')} single last />}
    </FactsCard>
  )
}

export default function TeamManagerMatchPage() {
  const { matchId } = useParams<{ matchId: string }>()
  const navigate = useNavigate()
  const query = useTeamManagerMatch(matchId)
  const match = query.data
  const [printing, setPrinting] = useState(false)
  const saveLinks = useUpdateTeamManagerLinks(matchId ?? '')

  if (query.isError) {
    if (isTeamManagerEnded(query.error)) return <EndedState title="Access To This Match Has Ended" text="Access closes a set number of hours after the match starts, or when the match is cancelled." />
    if (isAxiosError(query.error) && query.error.response?.status === 404) return <NotFoundState what="This match" />
    return <LoadFailed what="this match" onRetry={() => void query.refetch()} />
  }
  if (!match) return <PageSkeleton />

  const title = match.ourSideHome ? matchTitleText(match.ourTeam.name, match.opposition.name) : matchTitleText(match.opposition.name, match.ourTeam.name)
  const ends = match.kind === 'MATCH' ? accessEndsText(match.accessEndsAt) : ''
  const jump = () => document.getElementById(CONDITIONS_ID)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  // An empty grid item (a card that renders nothing) must not leave a gap.
  const slot = { '&:empty': { display: 'none' } } as const

  return (
    <Box data-testid="team-manager-match" sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
      <HubPageHeader
        title={title}
        actions={
          <>
            <Button size="compact" onClick={() => setPrinting(true)} sx={[hubGoldButton, { minHeight: 44 }] as never}>Print Team Sheet</Button>
            <Button variant="secondary" size="compact" onClick={() => navigate(`/account/team-manager/matches/${match.matchId}/show`)} sx={[hubOutlineButton, { minHeight: 44 }] as never}>Show Team</Button>
            <Button variant="secondary" size="compact" onClick={jump} sx={[hubOutlineButton, { minHeight: 44 }] as never}>Playing Conditions</Button>
          </>
        }
      />
      <TeamManagerSheetDialog open={printing} onClose={() => setPrinting(false)} match={match} allowSquadModes={false} />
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
        <Box sx={{ display: { xs: 'contents', lg: 'grid' }, gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
          <Box sx={{ order: 1, minWidth: 0 }}><CaptainKeeperCard captain={match.captain} keeper={match.keeper} /></Box>
          <Box sx={{ order: 2, minWidth: 0 }}><TeamManagerPlayingConditionsCard playingConditions={match.playingConditions} id={CONDITIONS_ID} /></Box>
          <Box sx={{ order: 3, minWidth: 0 }}><Lineup match={match} /></Box>
          <Box sx={{ order: 4, minWidth: 0, ...slot }}><TeamManagerBowlingPlanCard bowlingPlan={match.bowlingPlan} /></Box>
        </Box>
        <Box sx={{ display: { xs: 'contents', lg: 'grid' }, gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
          <Box sx={{ order: { xs: 0, lg: 2 }, minWidth: 0, ...slot }}><HubWeatherPanel match={match} /></Box>
          <Box sx={{ order: { xs: 5, lg: 0 }, minWidth: 0 }}><MatchFacts match={match} /></Box>
          {/* Owner, 2026-12-05: on a wide screen the links sit under the Match card on the right, where there is room; a phone keeps them after the bowling plan. */}
          <Box sx={{ order: { xs: 4, lg: 1 }, minWidth: 0 }}><TeamManagerLinksCard key={`${match.scoringUrl}|${match.streamingUrl}`} match={match} save={saveLinks} /></Box>
          <Box sx={{ order: 6, minWidth: 0, ...slot }}><TeamManagerNotesCard notes={match.notes} /></Box>
        </Box>
      </Box>
    </Box>
  )
}
