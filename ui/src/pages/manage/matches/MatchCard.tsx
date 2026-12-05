import { Box, Chip, Link as MuiLink } from '@mui/material'
import { Link as RouterLink, useLocation } from 'react-router-dom'
import EventOutlinedIcon from '@mui/icons-material/EventOutlined'
import { CardTimeStrip } from '../../../components/CardTimeStrip'
import { Countdown, useCountdown } from '../../../components/Countdown'
import { CardForecastStrip } from '../../../components/CardForecastStrip'
import { CardVenueLine } from '../../../components/CardVenueLine'
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined'
import { useMatchDirections, useMatchFieldWeather } from '../../../hooks/useMatchWeather'
import { VenueDirectionsButton } from '../../../components/VenueDirectionsButton'
import { badgeSx, chipLinkSx, RecordCard } from '../../../components/RecordCard'
import type { RecordCardBadge } from '../../../components/RecordCard'
import type { Match } from '../../../api/matchApi'
import type { Team } from '../../../api/teamApi'
import type { League } from '../../../api/leagueApi'
import type { Season } from '../../../api/seasonApi'
import { currentOrigin, withReturnTo } from '../../../utils/returnTo'
import { formatMatchDateTime } from '../availability/pollHelpers'
import { matchStatusFor } from './matchResultHelpers'
import { useAvailabilityNavigation } from './useAvailabilityNavigation'
import { MatchRowMenu } from './MatchRowMenu'
import { useAssignManagerDialog } from './useAssignManagerDialog'
import { matchSectionIds, useAssignScorerDialog } from './useAssignScorerDialog'
import AssignmentIndOutlinedIcon from '@mui/icons-material/AssignmentIndOutlined'
import { Button } from '../../../components/Button'
import { NO_TEAM_MANAGER, teamManagerStripText } from '../../../utils/teamManagerStrip'
import { NO_SCORER, scorerStripLabel, scorerStripText } from '../../../utils/scorerStrip'
import { NoFieldFlag, showsNoFieldFlag } from './NoFieldFlag'
import { StageChip } from './StageChip'
import { SelectionBlock } from './SelectionBlock'
import type { PollDestination } from './matchCardHelpers'
import { MatchLogoPair } from './MatchLogoPair'
import {
  announcedBadges,
  matchLeagueValue,
  ownSides,
  pollBadgeFor,
  pollDestination,
  selectionRows,
  matchSideName,
} from './matchCardHelpers'

export interface MatchCardProps {
  clubId: string
  match: Match
  teamsById: Map<string, Team>
  leaguesById: Map<string, League>
  seasonsById: Map<string, Season>
  // docs/specs/036: when present the whole card links to the match view (with the list as its origin, docs/specs/127).
  viewTo?: string
}

// docs/specs/069-match-card-redesign.md, revamped by docs/specs/130: one flat RecordCard per match, the brand match icon on its
// tile, colour-coded badges, "League · Season" as the subtitle, a "Starts" strip with a live countdown (amber within 24 hours
// of kickoff; "Played" once it has a published result), one Venue line and the Selection block. ONE Actions kebab in the corner
// holds every action (no footer bar, no icon cluster). Deactivate/Reactivate and Delete live on the edit screen (038, 109).
export function MatchCard({ clubId, match, teamsById, leaguesById, seasonsById, viewTo }: MatchCardProps) {
  // docs/specs/131 (Weather): the forecast within 7 days at a field with a usable place; nothing otherwise.
  const directions = useMatchDirections(clubId, match)
  const weather = useMatchFieldWeather(clubId, match, undefined, match.leagueId ? leaguesById.get(match.leagueId)?.format : null)
  const location = useLocation()
  // docs/specs/164: the Team Manager strip and its Assign action (the menu carries one item per side for a derby).
  const assign = useAssignManagerDialog(clubId, match, teamsById)
  const homeTeamName = matchSideName(match, 'home', teamsById)
  const awayTeamName = matchSideName(match, 'away', teamsById)
  // The strip reads the club's own sides only. A derby names each side ("Under 13A: Sam Jones, Under 13B: -"); a single side reads plain.
  const sides = ownSides(match)
  const managerText =
    sides.length > 1
      ? sides.map((own) => `${matchSideName(match, own.side, teamsById)}: ${teamManagerStripText(match.teamManagers, own.teamId)}`).join(', ')
      : teamManagerStripText(match.teamManagers, sides.map((own) => own.teamId))
  const title = `${homeTeamName} vs ${awayTeamName}`
  // docs/specs/165: the Scorer strip and its Assign action (one per match, not per side).
  const scorerText = scorerStripText(match.scorers)
  const assignScorer = useAssignScorerDialog(clubId, match.id, `${title}, ${formatMatchDateTime(match.matchDate)}`, matchSectionIds(match, teamsById))

  const leagueValue = matchLeagueValue(match, leaguesById, seasonsById)
  // The strip reads the kickoff: a countdown and the amber tone before it, "Played" (neutral, no countdown) after.
  const kickoff = useCountdown(match.matchDate)
  // docs/specs/127: every destination returns to the list the card is on.
  const leaveTo = (destination: string) => withReturnTo(destination, currentOrigin(location), 'Matches')
  const status = matchStatusFor(match, `${homeTeamName} v ${awayTeamName}`)
  const upcoming = status.kind === 'upcoming'
  const started = kickoff.stage === 'expired'

  const pollDest = pollDestination(match, teamsById)
  const mappedDest: PollDestination =
    pollDest.kind === 'link' ? { kind: 'link', to: leaveTo(pollDest.to) } : { kind: 'menu', options: pollDest.options.map((option) => ({ ...option, to: leaveTo(option.to) })) }
  const { openAvailability, menu: pollMenu } = useAvailabilityNavigation(mappedDest)
  const canOpenPoll = ownSides(match).length > 0
  const matchName = `${homeTeamName} v ${awayTeamName}`
  const pollBadge: RecordCardBadge = {
    ...pollBadgeFor(match.polls),
    ...(canOpenPoll
      ? mappedDest.kind === 'link'
        ? { to: mappedDest.to, ariaLabel: `Open availability for ${matchName}` }
        : { onClick: openAvailability, ariaLabel: `Choose availability poll for ${matchName}` }
      : {}),
  }
  const badges: RecordCardBadge[] = [
    ...announcedBadges(match, teamsById),
    { label: status.label, tone: status.tone, to: status.to ? leaveTo(status.to) : undefined, ariaLabel: status.ariaLabel, pulse: status.kind === 'live' },
    pollBadge,
  ]

  const venue = (
    match.venue ? (
          <CardVenueLine trailing={<VenueDirectionsButton target={directions} venue={match.venue} />}>
            <>
                {match.playingAreaId ? (
                  <MuiLink component={RouterLink} to={leaveTo(`/manage/fixtures/fields/${match.playingAreaId}`)} color="inherit" underline="hover" aria-label={`View field ${match.venue}`} sx={{ ...chipLinkSx, borderRadius: 0.5 }}>
                    {match.venue}
                  </MuiLink>
                ) : (
                  match.venue
                )}
                <StageChip match={match} />
                {showsNoFieldFlag(match) && <NoFieldFlag />}
                {/* docs/specs/099: a small amber flag until an administrator verifies the field (red if it was rejected);
                    a match with only the old venue text shows none. */}
                {match.playingAreaVerificationStatus === 'UNVERIFIED' && (
                  <Chip size="small" label="Unverified field" data-testid="match-field-flag" sx={{ ...badgeSx('warning'), height: 20, fontSize: '0.6875rem', ml: 0.75 }} />
                )}
                {match.playingAreaVerificationStatus === 'REJECTED' && (
                  <Chip size="small" label="Field rejected" data-testid="match-field-flag" sx={{ ...badgeSx('closed'), height: 20, fontSize: '0.6875rem', ml: 0.75 }} />
                )}
            </>
          </CardVenueLine>
        ) : undefined
  )

  return (
    <RecordCard
      flat
      title={title}
      titleWrap
      titleLines={3}
      badgesBelow
      description={leagueValue || undefined}
      headerActions={<MatchRowMenu clubId={clubId} match={match} teamsById={teamsById} leaguesById={leaguesById} seasonsById={seasonsById} testId="match-card-actions" />}
      // Both sides' logos (home then away), so the opposition shows too; a side with no logo shows its initials.
      avatar={{ element: <MatchLogoPair match={match} teamsById={teamsById} size={44} /> }}
      badges={badges}
      viewTo={viewTo ? withReturnTo(viewTo, currentOrigin(location), 'Matches') : undefined}
      // No footer action bar (page-anatomy section 6): the kebab in the corner holds every action.
      footerActions={null}
    >
        <CardTimeStrip
          testId="match-time-strip"
          tone={upcoming && kickoff.warn ? 'warning' : 'neutral'}
          icon={<EventOutlinedIcon fontSize="small" />}
          label={started ? 'Started' : 'Starts'}
          value={formatMatchDateTime(match.matchDate)}
          trailing={!upcoming ? undefined : <Countdown target={match.matchDate} phrase="to go" ariaPrefix="Starts in" />}
        />
        {/* docs/specs/137: the forecast is its own strip card (like the Starts strip); docs/specs/164: the Team Manager strip names who looks
            after the match's teams (split per side for a derby). */}
        <CardForecastStrip testId="match-card-weather" weather={weather} matchDate={match.matchDate} venue={venue} />
        <CardTimeStrip
          testId="match-card-manager"
          icon={<PersonOutlineOutlinedIcon fontSize="small" />}
          label="Team Manager"
          value={managerText === NO_TEAM_MANAGER ? <Box component="span" sx={{ color: 'text.secondary' }}>{NO_TEAM_MANAGER}</Box> : managerText}
          action={
            assign.targets.length === 1 ? (
              <Box sx={{ position: 'relative', ml: 'auto' }}>
                <Button size="compact" variant="secondary" onClick={() => assign.open(assign.targets[0].teamId)} aria-label={`Assign on the day manager for ${matchName}`}>
                  Assign
                </Button>
              </Box>
            ) : undefined
          }
        />
        <CardTimeStrip
          testId="match-card-scorer"
          icon={<AssignmentIndOutlinedIcon fontSize="small" />}
          label={scorerStripLabel(match.scorers)}
          value={scorerText === NO_SCORER ? <Box component="span" sx={{ color: 'text.secondary' }}>{NO_SCORER}</Box> : scorerText}
          action={
            assignScorer.canAssign ? (
              <Box sx={{ position: 'relative', ml: 'auto' }}>
                <Button size="compact" variant="secondary" onClick={assignScorer.open} aria-label={`Assign scorer for ${matchName}`}>
                  Assign
                </Button>
              </Box>
            ) : undefined
          }
        />
        <SelectionBlock rows={selectionRows(match, teamsById)} />
        {pollMenu}
        {assign.dialog}
        {assignScorer.dialog}
    </RecordCard>
  )
}
