import type {
  TeamManagerMatchDto,
  TeamManagerMatchSummaryDto,
  TeamManagerPlayerDto,
  TeamManagerPlayingConditionsDto,
  TeamManagerSquadDto,
} from '../api/teamManagerApi'
import type { TeamManagerAssignment, TeamManagerStrip } from '../api/teamManagerAssignmentApi'
import { QueryClient } from '@tanstack/react-query'
import { conditions } from './hubLeagueFixtures'

// docs/specs/164: typed fixtures for the Team Manager tests. Dates are far in the future or past so a test never depends on today.
export const tmPlayer = (overrides: Partial<TeamManagerPlayerDto> = {}): TeamManagerPlayerDto => ({
  firstName: 'Sam',
  lastName: 'Jones',
  shirtNumber: null,
  battingPosition: null,
  captain: false,
  keeper: false,
  twelfth: false,
  role: null,
  contacts: [{ label: 'Sam Jones', phone: '082 111 2222' }],
  ...overrides,
})

// An XI in batting order plus the twelfth man last.
export const tmLineup = (): TeamManagerPlayerDto[] => [
  tmPlayer({ firstName: 'Opener', lastName: 'One', battingPosition: 1, shirtNumber: 7, captain: true }),
  tmPlayer({ firstName: 'Keeper', lastName: 'Two', battingPosition: 2, shirtNumber: 21, keeper: true }),
  tmPlayer({ firstName: 'Third', lastName: 'Three', battingPosition: 3 }),
  tmPlayer({ firstName: 'Twelfth', lastName: 'Man', twelfth: true, battingPosition: null }),
]

export const tmConditions = (overrides: Partial<TeamManagerPlayingConditionsDto> = {}): TeamManagerPlayingConditionsDto => ({
  leagueName: 'TVL Division 1',
  seasonLabel: '2099/2100',
  uploadedAt: null,
  conditions: conditions({ documentUrl: 'https://files.example/conditions.pdf' }),
  ...overrides,
})

export const tmMatch = (overrides: Partial<TeamManagerMatchDto> = {}): TeamManagerMatchDto => {
  const lineup = tmLineup()
  return {
    matchId: 'm1',
    teamId: 't1',
    date: '2099-11-08',
    time: '09:00',
    phase: 'UPCOMING',
    status: 'UPCOMING',
    venue: 'Riverside Oval',
    playingAreaId: null,
    playingAreaName: null,
    ourTeam: { name: 'Riverside U15 A', logoUrl: null },
    opposition: { name: 'Coastal U15', logoUrl: null },
    ourSideHome: true,
    league: { id: 'l1', name: 'TVL Division 1' },
    season: { id: 's1', name: '2099/2100' },
    kind: 'SEASON',
    accessEndsAt: null,
    announced: true,
    sideSaved: true,
    captain: lineup[0],
    keeper: lineup[1],
    lineup,
    notes: [],
    playingConditions: tmConditions(),
    bowlingPlan: [],
    scoringUrl: null,
    streamingUrl: null,
    ...overrides,
  }
}

export const tmSummary = (overrides: Partial<TeamManagerMatchSummaryDto> = {}): TeamManagerMatchSummaryDto => ({
  matchId: 'm1',
  teamId: 't1',
  date: '2099-11-08',
  time: '09:00',
  phase: 'UPCOMING',
  home: { name: 'Riverside U15 A', logoUrl: null },
  away: { name: 'Coastal U15', logoUrl: null },
  leagueName: 'TVL Division 1',
  venue: 'Riverside Oval',
  kind: 'SEASON',
  accessEndsAt: null,
  announced: false,
  ...overrides,
})

export const tmSquad = (overrides: Partial<TeamManagerSquadDto> = {}): TeamManagerSquadDto => ({
  teamId: 't1',
  team: { name: 'Riverside U15 A', logoUrl: null },
  season: { id: 's1', name: '2099/2100' },
  kind: 'SEASON',
  players: [
    tmPlayer({ firstName: 'Zane', lastName: 'Adams', shirtNumber: 9 }),
    tmPlayer({ firstName: 'Abe', lastName: 'Zulu', shirtNumber: 3, contacts: [] }),
  ],
  notes: [],
  playingConditions: [tmConditions()],
  ...overrides,
})

export const tmStrip = (overrides: Partial<TeamManagerStrip> = {}): TeamManagerStrip => ({
  teamId: 't1',
  name: 'Armand Joubert',
  kind: 'SEASON',
  activeUntil: null,
  ...overrides,
})

export const tmAssignment = (overrides: Partial<TeamManagerAssignment> = {}): TeamManagerAssignment => ({
  id: 'a1',
  teamId: 't1',
  name: 'Armand Joubert',
  kind: 'SEASON',
  scopeLabel: '2099/2100',
  seasonId: 's1',
  leagueSeasonId: null,
  matchId: null,
  invited: false,
  active: true,
  activeUntil: null,
  self: false,
  ...overrides,
})

// A client for tests that read through the Team Manager hooks (which retry a 500 twice): no delay between tries, and a kept cache so a
// value the mutation wrote can be read back with no observer mounted.
export const tmQueryClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity }, mutations: { retry: false } } })
