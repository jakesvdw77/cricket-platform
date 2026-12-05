import type { ScorerMatchDto, ScorerMatchSummaryDto, ScorerPlayerDto, ScorerSideDto } from '../api/scorerApi'
import type { ScorerAssignment, ScorerStrip } from '../api/scorerAssignmentApi'
import { tmConditions } from './teamManagerFixtures'

// docs/specs/165: typed fixtures for the Match Scorer tests. Dates are far in the future or past so a test never depends on today.
export const scPlayer = (overrides: Partial<ScorerPlayerDto> = {}): ScorerPlayerDto => ({
  position: null,
  name: 'Sam Jones',
  shirtNumber: null,
  captain: false,
  wicketkeeper: false,
  twelfthMan: false,
  ...overrides,
})

// An XI in batting order plus the twelfth man last.
export const scLineup = (): ScorerPlayerDto[] => [
  scPlayer({ position: 1, name: 'Opener One', shirtNumber: 7, captain: true }),
  scPlayer({ position: 2, name: 'Keeper Two', shirtNumber: 21, wicketkeeper: true }),
  scPlayer({ position: 3, name: 'Third Three' }),
  scPlayer({ position: null, name: 'Twelfth Man', twelfthMan: true }),
]

export const scSide = (overrides: Partial<ScorerSideDto> = {}): ScorerSideDto => ({
  teamName: 'Riverside U15 A',
  logoUrl: null,
  home: true,
  announced: true,
  lineupOnRecord: true,
  lineup: scLineup(),
  ...overrides,
})

// The club's own announced side first, then an opposition team the club holds no line-up for.
export const scMatch = (overrides: Partial<ScorerMatchDto> = {}): ScorerMatchDto => ({
  matchId: 'm1',
  date: '2099-11-08',
  time: '09:00',
  phase: 'UPCOMING',
  status: 'UPCOMING',
  venue: 'Riverside Oval',
  playingAreaName: null,
  league: { id: 'l1', name: 'TVL Division 1' },
  season: { id: 's1', name: '2099/2100' },
  sides: [scSide(), scSide({ teamName: 'Coastal U15', home: false, announced: false, lineupOnRecord: false, lineup: [] })],
  playingConditions: tmConditions(),
  scoringUrl: null,
  streamingUrl: null,
  accessEndsAt: null,
  ...overrides,
})

export const scSummary = (overrides: Partial<ScorerMatchSummaryDto> = {}): ScorerMatchSummaryDto => ({
  matchId: 'm1',
  date: '2099-11-08',
  time: '09:00',
  phase: 'UPCOMING',
  home: { name: 'Riverside U15 A', logoUrl: null },
  away: { name: 'Coastal U15', logoUrl: null },
  leagueName: 'TVL Division 1',
  venue: 'Riverside Oval',
  accessEndsAt: null,
  ...overrides,
})

export const scStrip = (overrides: Partial<ScorerStrip> = {}): ScorerStrip => ({ name: 'Sam Scorer', activeUntil: null, ...overrides })

export const scAssignment = (overrides: Partial<ScorerAssignment> = {}): ScorerAssignment => ({
  id: 'a1',
  matchId: 'm1',
  name: 'Sam Scorer',
  invited: false,
  active: true,
  activeUntil: null,
  self: false,
  ...overrides,
})
