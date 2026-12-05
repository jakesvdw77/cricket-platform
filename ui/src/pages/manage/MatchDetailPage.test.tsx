import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import MatchDetailPage from './MatchDetailPage'
import type { Match } from '../../api/matchApi'
import type { MatchSide } from '../../api/matchSideApi'
import type { SquadMember } from '../../api/teamSquadApi'
import type { MatchAvailabilityPoll } from '../../api/matchAvailabilityApi'

const getMatch = vi.fn()
const listTeamsForClub = vi.fn()
const listSeasons = vi.fn()
const listLeagues = vi.fn()
const listSquad = vi.fn()
const listMatchSides = vi.fn()
const listPolls = vi.fn()
const getMatchSquad = vi.fn()

vi.mock('../../api/matchApi', () => ({
  getMatch: (clubId: string, matchId: string) => getMatch(clubId, matchId),
}))

vi.mock('../../api/teamApi', () => ({
  listTeamsForClub: (clubId: string) => listTeamsForClub(clubId),
}))

vi.mock('../../api/seasonApi', () => ({
  listSeasons: (clubId: string) => listSeasons(clubId),
}))

vi.mock('../../api/leagueApi', () => ({
  listLeagues: (clubId: string) => listLeagues(clubId),
}))

vi.mock('../../api/teamSquadApi', () => ({
  listSquad: (clubId: string, teamId: string, seasonId: string) => listSquad(clubId, teamId, seasonId),
}))

vi.mock('../../api/matchSideApi', () => ({
  listMatchSides: (clubId: string, matchId: string) => listMatchSides(clubId, matchId),
}))

vi.mock('../../api/matchAvailabilityApi', () => ({
  listPolls: (clubId: string, matchId: string) => listPolls(clubId, matchId),
}))

vi.mock('../../api/matchSquadApi', () => ({
  getMatchSquad: (clubId: string, matchId: string, teamId: string) => getMatchSquad(clubId, matchId, teamId),
}))

function makeMatch(overrides: Partial<Match> = {}): Match {
  return {
    id: 'match-1',
    clubId: 'test-club-id',
    homeTeamId: 'team-1',
    homeTeamName: null,
    awayTeamId: 'team-2',
    awayTeamName: null,
    leagueId: null,
    seasonId: 'season-1',
    matchDate: '2026-06-01T14:30:00Z',
    venue: 'Riverside Oval',
    active: true,
    homeSideAnnounced: false,
    awaySideAnnounced: false,
    homePickedCount: null,
    awayPickedCount: null,
    playingXiSize: null,
    polls: [],
    homeTeamLogoUrl: null,
    awayTeamLogoUrl: null,
    homeLeagueTeamId: null,
    awayLeagueTeamId: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    updatedBy: null,
    ...overrides,
  }
}

function makeSide(overrides: Partial<MatchSide> = {}): MatchSide {
  return {
    id: 'side-1',
    matchId: 'match-1',
    teamId: 'team-1',
    captainPlayerId: null,
    wicketKeeperPlayerId: null,
    twelfthManPlayerId: null,
    players: [],
    announced: false,
    showBattingOrder: true,
    limits: { battingPlaces: 11, twelfthManAllowed: true, maxSelected: 12 },
    ...overrides,
  }
}

function makeSquadMember(overrides: Partial<SquadMember> = {}): SquadMember {
  return {
    id: 'squad-1',
    personId: 'person-1',
    clubId: 'test-club-id',
    firstName: 'Jane',
    lastName: 'Smith',
    dateOfBirth: null,
    gender: null,
    photoUrl: null,
    clubMembershipNumber: null,
    medicalAidProvider: null,
    medicalAidMemberNumber: null,
    phone: null,
    email: null,
    altContactName: null,
    altContactPhone: null,
    battingStance: null,
    bowlingArm: null,
    bowlingType: null,
    isWicketKeeper: false,
    active: true,
    sectionIds: [],
    jerseyNumber: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    updatedBy: null,
    verificationStatus: 'VERIFIED',
    gamesThisSeason: 0,
    gamesOverall: 0,
    playerProfileId: 'player-1',
    squadJerseyNumber: null,
    isCaptain: false,
    ...overrides,
  }
}

function makePoll(overrides: Partial<MatchAvailabilityPoll> = {}): MatchAvailabilityPoll {
  return {
    id: 'poll-1',
    teamId: 'team-1',
    open: true,
    autoClose: true,
    scheduledCloseAt: null,
    canReopen: true,
    availableCount: 0,
    unavailableCount: 0,
    unsureCount: 0,
    noResponseCount: 0,
    ...overrides,
  }
}

function makeTeam(id: string, name: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    clubId: 'test-club-id',
    sectionId: 'section-1',
    name,
    logoUrl: null,
    abbreviation: null,
    active: true,
    createdAt: '',
    updatedAt: '',
    updatedBy: null,
    ...overrides,
  }
}

const UNCOVERED = { sectionId: 'section-1', windowDate: null, dayPart: null, windowId: null, windowOpen: false, roundId: null, candidates: [], selected: [] }
const COVERED = { ...UNCOVERED, windowDate: '2026-06-01', dayPart: 'AFTERNOON', windowId: 'window-1', windowOpen: true, roundId: 'round-1' }
const LEAGUE = { id: 'league-1', name: 'Premier League', maxPlayingXiSize: 11 }

beforeEach(() => {
  vi.clearAllMocks()
  listTeamsForClub.mockResolvedValue([makeTeam('team-1', '1st XI'), makeTeam('team-2', '2nd XI')])
  listSeasons.mockResolvedValue([])
  listLeagues.mockResolvedValue([])
  listSquad.mockResolvedValue([])
  listMatchSides.mockResolvedValue([])
  listPolls.mockResolvedValue([])
  getMatchSquad.mockResolvedValue(UNCOVERED)
})

function LocationProbe() {
  const location = useLocation()
  return <div>At: {location.pathname + location.search}</div>
}

function OutletContextWrapper({ clubId }: { clubId?: string }) {
  return <Outlet context={{ clubId }} />
}

function renderPage(initialPath: string, clubId?: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/manage/fixtures" element={<OutletContextWrapper clubId={clubId} />}>
            <Route path="matches" element={<LocationProbe />} />
            <Route path="matches/:matchId" element={<MatchDetailPage />} />
          </Route>
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const PATH = '/manage/fixtures/matches/match-1'
const SCHEDULE_ORIGIN = '/manage/fixtures/leagues/league-1/schedule?seasonId=season-1'

async function renderLoaded(match = makeMatch()) {
  getMatch.mockResolvedValueOnce(match)
  renderPage(PATH, 'test-club-id')
  return screen.findByRole('heading', { level: 1 })
}

const valueOf = (id: string) => within(screen.getByTestId(id)).getByTestId('page-counter-value')
const RETURN = 'returnTo=%2Fmanage%2Ffixtures%2Fmatches%2Fmatch-1&returnLabel=1st+XI+v+2nd+XI'

// Opens the one Manage Match menu. Pass the availability item id to also wait for the polls and coverage queries to settle.
async function openManage(user: ReturnType<typeof userEvent.setup>, settledItemId?: string) {
  await user.click(await screen.findByRole('button', { name: 'Manage Match' }))
  const menu = await screen.findByRole('menu', { name: 'Manage Match' })
  if (settledItemId) {
    await waitFor(() => expect(within(menu).getByTestId(`manage-item-${settledItemId}`)).not.toHaveAttribute('aria-disabled', 'true'))
  }
  return menu
}
const itemTitles = (menu: HTMLElement) => within(menu).getAllByRole('menuitem').map((item) => item.querySelector('span')?.textContent)

describe('MatchDetailPage', () => {
  it('renders "Not authorized" and does not fetch when no clubId is in the Outlet context', () => {
    renderPage(PATH, undefined)

    expect(screen.getByText('Not authorized')).toBeInTheDocument()
    expect(getMatch).not.toHaveBeenCalled()
  })

  it('renders an error state when the match fails to load', async () => {
    getMatch.mockRejectedValueOnce(new Error('not found'))

    renderPage(PATH, 'test-club-id')

    expect(await screen.findByText("Couldn't load this match")).toBeInTheDocument()
  })

  // docs/specs/133
  describe('Get Directions', () => {
    const located = { playingAreaId: 'field-1', playingAreaName: 'Riverside Oval', playingAreaLatitude: -29.55, playingAreaLongitude: 30.29 }

    it('is an item of Manage Match, before Share, and an inline link under the figures', async () => {
      const user = userEvent.setup()
      await renderLoaded(makeMatch(located))
      expect(screen.getByTestId('match-directions-link')).toHaveTextContent('Get Directions')
      const menu = await openManage(user)
      const titles = itemTitles(menu)
      expect(titles).toContain('Get Directions')
      expect(titles.indexOf('Get Directions')).toBeLessThan(titles.indexOf('Share Match'))
    })

    it('opens Google Maps with the stored coordinates in one click on a desktop, the access point winning when set', async () => {
      const open = vi.spyOn(window, 'open').mockReturnValue(null)
      const user = userEvent.setup()
      await renderLoaded(makeMatch({ ...located, playingAreaAccessLatitude: -29.551, playingAreaAccessLongitude: 30.291 }))
      await user.click(screen.getByTestId('match-directions-link'))
      expect(open).toHaveBeenCalledWith('https://www.google.com/maps/dir/?api=1&destination=-29.551,30.291', '_blank', 'noopener,noreferrer')
      open.mockRestore()
    })

    it('is hidden, not disabled, for a match with no field or no position', async () => {
      const user = userEvent.setup()
      await renderLoaded(makeMatch())
      expect(screen.queryByTestId('match-directions-link')).not.toBeInTheDocument()
      const menu = await openManage(user)
      expect(itemTitles(menu)).not.toContain('Get Directions')
    })
  })

  // docs/specs/127-return-navigation.md
  describe('Back', () => {
    it('goes to the Matches list by default', async () => {
      await renderLoaded()
      expect(screen.getByRole('link', { name: 'Back to Matches' })).toHaveAttribute('href', '/manage/fixtures/matches')
    })

    it('goes to the origin, named by the returnLabel, when the page was opened with a returnTo', async () => {
      getMatch.mockResolvedValueOnce(makeMatch())
      renderPage(`${PATH}?returnTo=${encodeURIComponent(SCHEDULE_ORIGIN)}&returnLabel=TVL%20schedule`, 'test-club-id')
      expect(await screen.findByRole('link', { name: 'Back to TVL schedule' })).toHaveAttribute('href', SCHEDULE_ORIGIN)
    })

    it('ignores an external returnTo', async () => {
      getMatch.mockResolvedValueOnce(makeMatch())
      renderPage(`${PATH}?returnTo=https%3A%2F%2Fevil.example&returnLabel=Evil`, 'test-club-id')
      expect(await screen.findByRole('link', { name: 'Back to Matches' })).toHaveAttribute('href', '/manage/fixtures/matches')
    })
  })

  describe('header rows', () => {
    it('lays out Back alone, the title row with the one Manage Match menu, the key figures and the team panels in DOM order', async () => {
      await renderLoaded()

      const back = screen.getByRole('link', { name: /back to matches/i })
      const topRow = screen.getByTestId('match-header-top-row')
      const titleRow = screen.getByTestId('match-header-title-row')
      const actions = screen.getByTestId('match-header-actions')
      const figures = screen.getByTestId('match-key-figures')
      const cards = screen.getByTestId('match-team-cards')

      expect(back).toHaveAttribute('href', '/manage/fixtures/matches')
      expect(topRow).toContainElement(back)
      expect(within(topRow).getAllByRole('link')).toHaveLength(1)
      expect(within(topRow).queryByRole('button')).not.toBeInTheDocument()
      expect(titleRow).toContainElement(actions)
      expect(within(actions).getByRole('button', { name: 'Manage Match' })).toBeInTheDocument()
      const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
      expect(follows(topRow, titleRow)).toBe(true)
      expect(follows(titleRow, figures)).toBe(true)
      expect(follows(figures, cards)).toBe(true)
    })

    it('has ONE filled Manage Match button and no separate Edit, Capture Result or More button', async () => {
      await renderLoaded(makeMatch({ matchDate: '2099-06-01T14:30:00Z' }))

      const manage = screen.getByRole('button', { name: 'Manage Match' })
      expect(manage.className).toContain('MuiButton-contained')
      expect(screen.getAllByRole('button', { name: /^manage/i })).toHaveLength(1)
      expect(screen.queryByRole('button', { name: 'More actions' })).not.toBeInTheDocument()
      expect(screen.queryByRole('link', { name: /^edit$/i })).not.toBeInTheDocument()
      expect(screen.queryByRole('link', { name: /capture result/i })).not.toBeInTheDocument()
    })

    it('has no announced or poll badges in the header', async () => {
      listPolls.mockResolvedValue([makePoll({ open: true })])
      await renderLoaded()

      await screen.findByTestId('match-figure-poll')
      await waitFor(() => expect(valueOf('match-figure-poll')).toHaveTextContent('Open'))
      expect(within(screen.getByTestId('match-header-title-row')).queryByText(/Announced|Poll open|No poll/)).not.toBeInTheDocument()
    })

    it('shows the match season as a pill beside the title', async () => {
      listSeasons.mockResolvedValue([{ id: 'season-1', label: '2026/27' }])
      await renderLoaded()
      expect(await screen.findByTestId('match-season-pill')).toHaveTextContent('2026/27')
    })

    it('keeps the heading accessible name as the plain "Home vs Away"', async () => {
      await renderLoaded()
      expect(screen.getByRole('heading', { level: 1, name: '1st XI vs 2nd XI' })).toBeInTheDocument()
    })

    it('keeps the record name capitals (no uppercase transform)', async () => {
      await renderLoaded()
      expect(window.getComputedStyle(screen.getByRole('heading', { level: 1 })).textTransform).toBe('none')
    })
  })

  describe('announced, inactive and poll state', () => {
    it('shows the Announced chip on each own team card from the sides query, not getMatch', async () => {
      getMatch.mockResolvedValueOnce(makeMatch({ awayTeamId: null, awayTeamName: 'Riverside', homeSideAnnounced: false }))
      listMatchSides.mockResolvedValue([makeSide({ teamId: 'team-1', announced: true })])

      renderPage(PATH, 'test-club-id')

      const card = await screen.findByTestId('match-team-card-home')
      expect(await within(card).findByText('Announced')).toBeInTheDocument()
      expect(within(card).queryByText('Not announced')).not.toBeInTheDocument()
    })

    it('shows each own team its own chip when both sides are own', async () => {
      getMatch.mockResolvedValueOnce(makeMatch())
      listMatchSides.mockResolvedValue([makeSide({ teamId: 'team-2', announced: true })])

      renderPage(PATH, 'test-club-id')

      const away = await screen.findByTestId('match-team-card-away')
      expect(await within(away).findByText('Announced')).toBeInTheDocument()
      expect(within(screen.getByTestId('match-team-card-home')).getByText('Not announced')).toBeInTheDocument()
    })

    it('shows an Inactive badge in the title for an inactive match', async () => {
      await renderLoaded(makeMatch({ active: false }))
      expect(await screen.findByTestId('match-inactive-badge')).toHaveTextContent('Inactive')
    })

    it('shows no Inactive badge for an active match', async () => {
      await renderLoaded()
      expect(screen.queryByTestId('match-inactive-badge')).not.toBeInTheDocument()
    })

    it('shows the poll as None once settled with no poll, and a dash while still loading', async () => {
      let resolvePolls: (value: unknown[]) => void = () => {}
      listPolls.mockReturnValue(new Promise((resolve) => { resolvePolls = resolve }))
      await renderLoaded()

      expect(valueOf('match-figure-poll')).toHaveTextContent('–')
      const menu = await openManage(userEvent.setup())
      expect(within(menu).getByTestId('manage-item-availability')).toHaveAttribute('aria-disabled', 'true')
      expect(within(menu).getByText('Polls are still loading')).toBeInTheDocument()

      resolvePolls([])
      await waitFor(() => expect(valueOf('match-figure-poll')).toHaveTextContent('None'))
    })

    it('shows the poll as Open for an open squad poll', async () => {
      listPolls.mockResolvedValue([makePoll({ open: true })])
      await renderLoaded()
      await waitFor(() => expect(valueOf('match-figure-poll')).toHaveTextContent('Open'))
    })

    it('shows the poll as Closed for a closed squad poll', async () => {
      listPolls.mockResolvedValue([makePoll({ open: false })])
      await renderLoaded()
      await waitFor(() => expect(valueOf('match-figure-poll')).toHaveTextContent('Closed'))
    })

    it('counts a group poll once when it covers both own sides', async () => {
      getMatchSquad.mockResolvedValue(COVERED)
      await renderLoaded()

      await waitFor(() => expect(valueOf('match-figure-poll')).toHaveTextContent('Open'))
      const user = userEvent.setup()
      await user.click(within(await openManage(user, 'availability')).getByTestId('manage-item-availability'))
      // one poll: navigates straight, no extra choice
      expect(await screen.findByText(`At: /manage/availability/group/round-1?${RETURN}`)).toBeInTheDocument()
    })

    it('shows the poll as Open for a derby with two polls where either is open', async () => {
      listPolls.mockResolvedValue([makePoll({ id: 'p1', teamId: 'team-1', open: false }), makePoll({ id: 'p2', teamId: 'team-2', open: true })])
      await renderLoaded()
      await waitFor(() => expect(valueOf('match-figure-poll')).toHaveTextContent('Open'))
    })
  })

  describe('loading and failed queries', () => {
    it('shows no picked text, bar or empty-state while the sides query is loading', async () => {
      let resolveSides: (value: unknown[]) => void = () => {}
      listMatchSides.mockReturnValue(new Promise((resolve) => { resolveSides = resolve }))
      listLeagues.mockResolvedValue([LEAGUE])
      getMatch.mockResolvedValueOnce(makeMatch({ awayTeamId: null, awayTeamName: 'Riverside', leagueId: 'league-1' }))
      renderPage(PATH, 'test-club-id')

      await screen.findByTestId('match-team-card-home')
      expect(screen.queryByText('No players selected yet.')).not.toBeInTheDocument()
      expect(screen.queryByText(/picked/)).not.toBeInTheDocument()
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()

      // 076: M is the side's own limits.maxSelected, so it appears once the side exists.
      resolveSides([makeSide({ teamId: 'team-1', limits: { battingPlaces: 11, twelfthManAllowed: false, maxSelected: 11 } })])
      expect(await screen.findByText('No players selected yet.')).toBeInTheDocument()
      expect(screen.getByText('0 of 11 picked')).toBeInTheDocument()
    })

    it('treats a failed polls query as not ready: no poll state, Availability disabled', async () => {
      listPolls.mockRejectedValue(new Error('boom'))
      await renderLoaded()

      await waitFor(() => expect(listPolls).toHaveBeenCalled())
      expect(within(await openManage(userEvent.setup())).getByTestId('manage-item-availability')).toHaveAttribute('aria-disabled', 'true')
      expect(valueOf('match-figure-poll')).toHaveTextContent('–')
    })

    it('treats a failed match-squad coverage query as not ready', async () => {
      getMatchSquad.mockRejectedValue(new Error('boom'))
      await renderLoaded()

      await waitFor(() => expect(getMatchSquad).toHaveBeenCalled())
      expect(within(await openManage(userEvent.setup())).getByTestId('manage-item-availability')).toHaveAttribute('aria-disabled', 'true')
      expect(valueOf('match-figure-poll')).toHaveTextContent('–')
    })
  })

  describe('logos', () => {
    it('shows a real team logo from teamsById beside its name, and no tile for a team with none', async () => {
      listTeamsForClub.mockResolvedValue([
        makeTeam('team-1', 'Villagers One', { logoUrl: 'https://img.example/v1.png' }),
        makeTeam('team-2', 'CBC One', { abbreviation: 'CBC' }),
      ])
      await renderLoaded()

      const home = await screen.findByTestId('match-logo-home')
      expect(home.querySelector('img')).toHaveAttribute('src', 'https://img.example/v1.png')
      expect(screen.queryByTestId('match-logo-away')).not.toBeInTheDocument()
      expect(screen.getByRole('heading', { level: 1 })).toContainElement(home)
    })

    it('shows a free-text opponent logo from the side logo url, and no tile for the other side', async () => {
      getMatch.mockResolvedValueOnce(
        makeMatch({ awayTeamId: null, awayTeamName: 'Riverside Occasionals', awayTeamLogoUrl: 'https://img.example/r.png' }),
      )
      renderPage(PATH, 'test-club-id')

      const away = await screen.findByTestId('match-logo-away')
      expect(away.querySelector('img')).toHaveAttribute('src', 'https://img.example/r.png')
      expect(screen.queryByTestId('match-logo-home')).not.toBeInTheDocument()
    })

    it('draws no logo tiles at all when neither side has a logo, and keeps a single "vs"', async () => {
      await renderLoaded()

      await screen.findByRole('heading', { level: 1, name: '1st XI vs 2nd XI' })
      expect(screen.queryByTestId('match-logo-home')).not.toBeInTheDocument()
      expect(screen.queryByTestId('match-logo-away')).not.toBeInTheDocument()
      expect(screen.getAllByText('vs')).toHaveLength(1)
    })
  })

  describe('details and links', () => {
    it('shows Starts, Venue and League with its season in the key figures', async () => {
      listLeagues.mockResolvedValue([LEAGUE])
      listSeasons.mockResolvedValue([{ id: 'season-1', label: '2026/27' }])
      await renderLoaded(makeMatch({ leagueId: 'league-1' }))

      expect(await screen.findByText('Premier League')).toBeInTheDocument()
      expect(screen.getByText('League · 2026/27')).toBeInTheDocument()
      expect(valueOf('match-figure-venue')).toHaveTextContent('Riverside Oval')
      expect(valueOf('match-figure-starts')).toBeInTheDocument()
    })

    // docs/specs/099-fields-directory.md
    it('links the Venue tile to the field page and flags an unverified field', async () => {
      await renderLoaded(makeMatch({ playingAreaId: 'field-1', playingAreaName: 'Riverside Oval', playingAreaVerificationStatus: 'UNVERIFIED' }))

      const tile = screen.getByTestId('match-figure-venue')
      // The one clickable figure; it carries this page as its origin.
      expect(tile).toHaveAttribute('href', `/manage/fixtures/fields/field-1?${RETURN}`)
      expect(screen.getByTestId('match-key-figures').querySelectorAll('a')).toHaveLength(1)
      expect(tile).toHaveTextContent('Field · Unverified')
      expect(valueOf('match-figure-venue')).toHaveTextContent('Riverside Oval')
    })

    it('leaves the Venue tile unlinked for a match with only the old venue text', async () => {
      await renderLoaded(makeMatch({ playingAreaId: null }))

      expect(screen.getByTestId('match-figure-venue')).not.toHaveAttribute('href')
      expect(screen.getByTestId('match-figure-venue')).toHaveTextContent('Venue')
    })

    it('shows TBC for no venue and Friendly for a match with no league', async () => {
      await renderLoaded(makeMatch({ venue: null }))

      expect(valueOf('match-figure-venue')).toHaveTextContent('TBC')
      expect(valueOf('match-figure-league')).toHaveTextContent('Friendly')
    })

    it('shows the poll state in the key figures: None with no poll, Open with an open one', async () => {
      await renderLoaded()
      expect(await screen.findByText('No Poll Yet')).toBeInTheDocument()
      expect(valueOf('match-figure-poll')).toHaveTextContent('None')
    })

    it('shows Scoring and Watch live only when set, in a new tab with noopener', async () => {
      await renderLoaded(makeMatch({ scoringUrl: 'https://cricclubs.com/m/1', streamingUrl: 'https://pv.example/live' }))

      const scoring = screen.getByRole('link', { name: 'Scoring link' })
      const live = screen.getByRole('link', { name: 'Watch live link' })
      expect(scoring).toHaveAttribute('href', 'https://cricclubs.com/m/1')
      expect(live).toHaveAttribute('href', 'https://pv.example/live')
      for (const link of [scoring, live]) {
        expect(link).toHaveAttribute('target', '_blank')
        expect(link.getAttribute('rel')).toContain('noopener')
      }
    })

    it('renders no link when neither is set, and only the set one otherwise', async () => {
      await renderLoaded()
      expect(screen.queryByRole('link', { name: 'Scoring link' })).not.toBeInTheDocument()
      expect(screen.queryByRole('link', { name: 'Watch live link' })).not.toBeInTheDocument()
    })

    it('renders only Watch live when only the stream is set', async () => {
      await renderLoaded(makeMatch({ streamingUrl: 'https://pv.example/live' }))
      expect(screen.getByRole('link', { name: 'Watch live link' })).toBeInTheDocument()
      expect(screen.queryByRole('link', { name: 'Scoring link' })).not.toBeInTheDocument()
    })
  })

  describe('team actions and availability', () => {
    it('Open Availability opens the prefilled New poll flow with no poll', async () => {
      const user = userEvent.setup()
      await renderLoaded()

      await user.click(within(await openManage(user, 'availability')).getByTestId('manage-item-availability'))

      expect(
        await screen.findByText(`At: /manage/availability/new?type=group&sectionId=section-1&matchId=match-1&${RETURN}`),
      ).toBeInTheDocument()
    })

    it('Open Availability opens the squad Responses page for one squad poll', async () => {
      const user = userEvent.setup()
      listPolls.mockResolvedValue([makePoll({ id: 'poll-7' })])
      await renderLoaded()

      await user.click(within(await openManage(user, 'availability')).getByTestId('manage-item-availability'))

      expect(await screen.findByText(`At: /manage/availability/squad/match-1/poll-7?${RETURN}`)).toBeInTheDocument()
    })

    it('Open Availability lists one item per poll for two polls, each opening its Responses page', async () => {
      const user = userEvent.setup()
      listPolls.mockResolvedValue([makePoll({ id: 'p1', teamId: 'team-1' }), makePoll({ id: 'p2', teamId: 'team-2' })])
      await renderLoaded()

      const menu = await openManage(user, 'availability-0')
      expect(itemTitles(menu).filter((title) => title?.startsWith('Open Availability'))).toEqual([
        'Open Availability: 1st XI · Home poll',
        'Open Availability: 2nd XI · Away poll',
      ])
      await user.click(within(menu).getByTestId('manage-item-availability-1'))
      expect(await screen.findByText(`At: /manage/availability/squad/match-1/p2?${RETURN}`)).toBeInTheDocument()
    })

    it('puts Edit Match first and Share Match last in Manage Match, with no Share Team Sheet item', async () => {
      const user = userEvent.setup()
      await renderLoaded()

      const menu = await openManage(user)
      const titles = itemTitles(menu)
      expect(titles[0]).toBe('Edit Match')
      expect(titles.some((title) => title.startsWith('Share Team Sheet'))).toBe(false)
      expect(titles[titles.length - 1]).toBe('Share Match')
      expect(within(menu).getByTestId('manage-item-edit-match')).toHaveAttribute('href', `/manage/fixtures/matches/match-1/edit?${RETURN}`)
    })

    it('has one Select Team item per own side, each linking to that side\'s Select Team page', async () => {
      const user = userEvent.setup()
      listMatchSides.mockResolvedValue([makeSide({ id: 'side-away', teamId: 'team-2' })])
      await renderLoaded()

      await screen.findByTestId('match-team-card-home')
      await waitFor(() => expect(screen.getByRole('button', { name: 'Share team sheet for 2nd XI' })).toBeInTheDocument())
      const menu = await openManage(user)
      await waitFor(() =>
        expect(within(menu).getByTestId('manage-item-select-team-away')).toHaveAttribute('href', `/manage/team-selection/matches/match-1/sides/side-away?${RETURN}`),
      )
      expect(within(menu).getByText('Select Team: 1st XI')).toBeInTheDocument()
      expect(within(menu).getByTestId('manage-item-select-team-home')).toHaveAttribute('href', `/manage/team-selection/matches/match-1/sides/home?${RETURN}`)
    })

    it('Select Team inside each own side panel links to that side\'s Select Team page, with the origin', async () => {
      listMatchSides.mockResolvedValue([makeSide({ id: 'side-away', teamId: 'team-2' })])
      await renderLoaded()

      const home = await screen.findByTestId('match-team-card-home')
      const away = screen.getByTestId('match-team-card-away')
      expect(within(home).getByRole('link', { name: 'Select Team' })).toHaveAttribute('href', `/manage/team-selection/matches/match-1/sides/home?${RETURN}`)
      await waitFor(() =>
        expect(within(away).getByRole('link', { name: 'Select Team' })).toHaveAttribute('href', `/manage/team-selection/matches/match-1/sides/side-away?${RETURN}`),
      )
    })

    it('has no Select Team, Share or Availability control in the top row', async () => {
      await renderLoaded()
      const header = screen.getByTestId('match-header-top-row')
      for (const name of [/select team/i, /share/i, /availability/i]) {
        expect(within(header).queryByRole('button', { name })).not.toBeInTheDocument()
        expect(within(header).queryByRole('link', { name })).not.toBeInTheDocument()
      }
    })

    it('has no lone Open Availability button on the Poll figure', async () => {
      await renderLoaded()
      await screen.findByTestId('match-figure-poll')
      expect(within(screen.getByTestId('match-figure-poll')).queryByRole('button')).not.toBeInTheDocument()
    })

    it('Team Sheet on a panel opens Share Match with Team Sheet preselected', async () => {
      const user = userEvent.setup()
      listMatchSides.mockResolvedValue([
        makeSide({ teamId: 'team-1', players: [{ playerProfileId: 'player-1', battingOrder: 1, role: 'BATSMAN' }] }),
      ])
      await renderLoaded()

      const home = await screen.findByTestId('match-team-card-home')
      await user.click(within(home).getByRole('button', { name: 'Share team sheet for 1st XI' }))

      expect(await screen.findByText('Share match')).toBeInTheDocument()
      expect(await screen.findByRole('radio', { name: /Team Sheet/ })).toBeChecked()
    })

    it('Share Match in Manage Match opens the dialog on step 1 with nothing preselected', async () => {
      const user = userEvent.setup()
      await renderLoaded()

      await user.click(within(await openManage(user)).getByTestId('manage-item-share-match'))

      expect(await screen.findByText('Share match')).toBeInTheDocument()
      expect(screen.getAllByRole('radio').filter((radio) => (radio as HTMLInputElement).checked || radio.getAttribute('aria-checked') === 'true')).toHaveLength(0)
    })

    it('puts the team actions only on the own side, with plain item names, when the opponent is not the club\'s', async () => {
      const user = userEvent.setup()
      getMatch.mockResolvedValueOnce(makeMatch({ awayTeamId: null, awayTeamName: 'Riverside' }))
      renderPage(PATH, 'test-club-id')

      const home = await screen.findByTestId('match-team-card-home')
      expect(within(home).getByRole('link', { name: 'Select Team' })).toBeInTheDocument()
      expect(within(home).getByRole('button', { name: /Share team sheet/ })).toBeEnabled()
      expect(screen.queryByTestId('match-team-card-away')).not.toBeInTheDocument()
      const menu = await openManage(user)
      expect(within(menu).getByText('Select Team')).toBeInTheDocument()
      expect(within(menu).queryByText('Share Team Sheet')).not.toBeInTheDocument()
    })

    it('disables the team items and Open Availability with the reason when neither side is a club team', async () => {
      const user = userEvent.setup()
      getMatch.mockResolvedValueOnce(
        makeMatch({ homeTeamId: null, homeTeamName: 'A', awayTeamId: null, awayTeamName: 'B' }),
      )
      renderPage(PATH, 'test-club-id')
      await screen.findByRole('heading', { level: 1 })

      const menu = await openManage(user)
      for (const id of ['select-team', 'availability']) {
        expect(within(menu).getByTestId(`manage-item-${id}`)).toHaveAttribute('aria-disabled', 'true')
      }
      expect(within(menu).getAllByText('None of your teams is playing in this match')).toHaveLength(2)
      expect(screen.queryByRole('link', { name: /Select Team/ })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /Share team sheet/ })).not.toBeInTheDocument()
    })
  })

  describe('Manage Match: result actions', () => {
    const PAST = '2020-06-01T14:30:00Z'
    const FUTURE = '2099-06-01T14:30:00Z'

    it('offers Capture Result and Import Result for a started match with no result', async () => {
      const user = userEvent.setup()
      await renderLoaded(makeMatch({ matchDate: PAST }))

      const menu = await openManage(user)
      expect(itemTitles(menu)).toEqual(expect.arrayContaining(['Capture Result', 'Import Result']))
      await user.click(within(menu).getByTestId('manage-item-import-result'))
      expect(await screen.findByText(`At: /manage/results/import?matchId=match-1&${RETURN}`)).toBeInTheDocument()
    })

    it('Capture Result goes to the capture page', async () => {
      const user = userEvent.setup()
      await renderLoaded(makeMatch({ matchDate: PAST }))

      await user.click(within(await openManage(user)).getByTestId('manage-item-result'))
      expect(await screen.findByText(`At: /manage/results/match-1/capture?${RETURN}`)).toBeInTheDocument()
    })

    it('shows Continue Result and Import Result for a draft', async () => {
      const user = userEvent.setup()
      await renderLoaded(makeMatch({ matchDate: PAST, resultStatus: 'DRAFT' }))

      expect(itemTitles(await openManage(user))).toEqual(expect.arrayContaining(['Continue Result', 'Import Result']))
    })

    it('shows View Result, and no Import Result, once a result is published', async () => {
      const user = userEvent.setup()
      await renderLoaded(makeMatch({ matchDate: PAST, resultStatus: 'PUBLISHED' }))

      const menu = await openManage(user)
      expect(within(menu).getByTestId('manage-item-result')).toHaveAttribute('href', `/manage/results/match-1?${RETURN}`)
      expect(within(menu).getByText('View Result')).toBeInTheDocument()
      expect(within(menu).queryByTestId('manage-item-import-result')).not.toBeInTheDocument()
    })

    it('shows Capture Result but no Import Result before the match has started', async () => {
      const user = userEvent.setup()
      await renderLoaded(makeMatch({ matchDate: FUTURE }))

      const menu = await openManage(user)
      expect(within(menu).getByText('Capture Result')).toBeInTheDocument()
      expect(within(menu).queryByTestId('manage-item-import-result')).not.toBeInTheDocument()
    })

    it('offers no result action at all for an inactive match without a result', async () => {
      const user = userEvent.setup()
      await renderLoaded(makeMatch({ matchDate: PAST, active: false }))

      const menu = await openManage(user)
      expect(within(menu).queryByTestId('manage-item-result')).not.toBeInTheDocument()
      expect(within(menu).queryByTestId('manage-item-import-result')).not.toBeInTheDocument()
      expect(within(menu).getByTestId('manage-item-edit-match')).toBeInTheDocument()
    })
  })

  // docs/standards/page-anatomy.md 6b and docs/specs/130: Deactivate, Reactivate and Delete are on the edit page (MatchFormPage), not here.
  describe('Manage Match: record status actions', () => {
    it('has no Deactivate, Reactivate or Delete item for an active or an inactive match', async () => {
      const user = userEvent.setup()
      await renderLoaded(makeMatch({ deletable: true }))
      const menu = await openManage(user)
      for (const name of [/deactivate/i, /reactivate/i, /delete/i]) {
        expect(within(menu).queryByRole('menuitem', { name })).not.toBeInTheDocument()
      }
    })

    it('still shows the Inactive badge for an inactive match', async () => {
      await renderLoaded(makeMatch({ active: false }))
      expect(await screen.findByTestId('match-inactive-badge')).toHaveTextContent('Inactive')
    })
  })

  describe('removed sections', () => {
    it('has no Details card and no Availability section', async () => {
      await renderLoaded()
      await screen.findByRole('button', { name: 'Manage Match' })

      expect(screen.queryByRole('heading', { name: 'Availability' })).not.toBeInTheDocument()
      expect(screen.queryByText(/No availability poll open for/)).not.toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: 'Details' })).not.toBeInTheDocument()
      expect(screen.queryByText('Home XI')).not.toBeInTheDocument()
      expect(screen.queryByText('Away XI')).not.toBeInTheDocument()
    })
  })

  describe('body: one card per own team', () => {
    it('renders exactly one card and no opponent card for a free-text opponent', async () => {
      getMatch.mockResolvedValueOnce(makeMatch({ awayTeamId: null, awayTeamName: 'Riverside Occasionals' }))
      renderPage(PATH, 'test-club-id')

      expect(await screen.findByTestId('match-team-card-home')).toBeInTheDocument()
      expect(screen.queryByTestId('match-team-card-away')).not.toBeInTheDocument()
      expect(screen.getAllByTestId(/^match-team-card-(home|away)$/)).toHaveLength(1)
      expect(screen.getByText('1st XI · Home')).toBeInTheDocument()
    })

    it('renders no opponent card for a league-team or other-team opponent either', async () => {
      getMatch.mockResolvedValueOnce(
        makeMatch({ awayTeamId: null, awayTeamName: 'League Team', awayLeagueTeamId: 'lt-1' }),
      )
      renderPage(PATH, 'test-club-id')
      await screen.findByTestId('match-team-card-home')
      expect(screen.getAllByTestId(/^match-team-card-(home|away)$/)).toHaveLength(1)
    })

    it('renders two cards, home first, for a derby', async () => {
      await renderLoaded()

      const cards = await screen.findAllByTestId(/^match-team-card-(home|away)$/)
      expect(cards.map((card) => card.getAttribute('data-testid'))).toEqual([
        'match-team-card-home',
        'match-team-card-away',
      ])
      expect(screen.getByText('1st XI · Home')).toBeInTheDocument()
      expect(screen.getByText('2nd XI · Away')).toBeInTheDocument()
    })

    // docs/specs/164 acceptance 10: each own side names its own team manager, "-" when none, "(On The Day)" for a stand-in.
    it('shows a Team Manager line on each team panel, read per side', async () => {
      await renderLoaded(
        makeMatch({
          teamManagers: [
            { teamId: 'team-1', name: 'Home Boss', kind: 'SEASON', activeUntil: null },
            { teamId: 'team-2', name: 'Away Boss', kind: 'MATCH', activeUntil: null },
          ],
        }),
      )
      expect(await screen.findByTestId('match-team-card-home-team-manager')).toHaveTextContent('Team Manager: Home Boss')
      expect(screen.getByTestId('match-team-card-away-team-manager')).toHaveTextContent('Team Manager: Away Boss (On The Day)')
    })

    it('shows the dash for a side with nobody assigned', async () => {
      getMatch.mockResolvedValueOnce(makeMatch({ awayTeamId: null, awayTeamName: 'Riverside Occasionals' }))
      renderPage(PATH, 'test-club-id')
      expect(await screen.findByTestId('match-team-card-home-team-manager')).toHaveTextContent('Team Manager: –')
    })

    it('renders no cards and a note when neither side is a club team', async () => {
      getMatch.mockResolvedValueOnce(
        makeMatch({ homeTeamId: null, homeTeamName: 'A', awayTeamId: null, awayTeamName: 'B' }),
      )
      renderPage(PATH, 'test-club-id')

      expect(
        await screen.findByText('None of your teams is playing in this match, so there is no team to select.'),
      ).toBeInTheDocument()
      expect(screen.queryByTestId(/^match-team-card-(home|away)$/)).not.toBeInTheDocument()
    })

    it('shows N of M picked with the progress bar and legend, using the league XI size', async () => {
      listLeagues.mockResolvedValue([{ ...LEAGUE, maxPlayingXiSize: 11 }])
      getMatch.mockResolvedValueOnce(makeMatch({ awayTeamId: null, awayTeamName: 'Riverside', leagueId: 'league-1' }))
      listMatchSides.mockResolvedValue([
        makeSide({
          teamId: 'team-1',
          limits: { battingPlaces: 11, twelfthManAllowed: false, maxSelected: 11 },
          players: [
            { playerProfileId: 'player-1', battingOrder: 1, role: 'BATSMAN' },
            { playerProfileId: 'player-2', battingOrder: 2, role: 'BOWLER' },
          ],
        }),
      ])
      listSquad.mockResolvedValue([makeSquadMember({ playerProfileId: 'player-1' })])
      renderPage(PATH, 'test-club-id')

      expect(await screen.findByText('2 of 11 picked')).toBeInTheDocument()
      expect(screen.getByRole('progressbar', { name: '1st XI selection' })).toHaveAttribute('aria-valuenow', '2')
      expect(screen.getByTestId('selection-picked')).toHaveTextContent('2 Picked')
      expect(screen.getByTestId('selection-togo')).toHaveTextContent('9 To go')
      expect(await screen.findByText('Jane Smith')).toBeInTheDocument()
    })

    it('takes M from the side\'s limits (a 12th man makes 12), not from the league\'s XI size', async () => {
      listLeagues.mockResolvedValue([{ ...LEAGUE, maxPlayingXiSize: 11 }])
      getMatch.mockResolvedValueOnce(makeMatch({ awayTeamId: null, awayTeamName: 'Riverside', leagueId: 'league-1' }))
      listMatchSides.mockResolvedValue([
        makeSide({
          teamId: 'team-1',
          limits: { battingPlaces: 11, twelfthManAllowed: true, maxSelected: 12 },
          players: [
            { playerProfileId: 'player-1', battingOrder: 1, role: 'BATSMAN' },
            { playerProfileId: 'player-2', battingOrder: 2, role: 'BOWLER' },
          ],
        }),
      ])
      renderPage(PATH, 'test-club-id')

      expect(await screen.findByText('2 of 12 picked')).toBeInTheDocument()
      expect(screen.getByRole('progressbar', { name: '1st XI selection' })).toHaveAttribute('aria-valuemax', '12')
    })

    it('says squad complete at M of M', async () => {
      listLeagues.mockResolvedValue([{ ...LEAGUE, maxPlayingXiSize: 2 }])
      getMatch.mockResolvedValueOnce(makeMatch({ awayTeamId: null, awayTeamName: 'Riverside', leagueId: 'league-1' }))
      listMatchSides.mockResolvedValue([
        makeSide({
          teamId: 'team-1',
          limits: { battingPlaces: 2, twelfthManAllowed: false, maxSelected: 2 },
          players: [
            { playerProfileId: 'player-1', battingOrder: 1, role: 'BATSMAN' },
            { playerProfileId: 'player-2', battingOrder: 2, role: 'BOWLER' },
          ],
        }),
      ])
      renderPage(PATH, 'test-club-id')

      expect(await screen.findByTestId('selection-complete')).toHaveTextContent('Squad complete')
    })

    it('shows "N picked" and no bar when the match has no league', async () => {
      getMatch.mockResolvedValueOnce(makeMatch({ awayTeamId: null, awayTeamName: 'Riverside' }))
      listMatchSides.mockResolvedValue([
        makeSide({ teamId: 'team-1', players: [{ playerProfileId: 'player-1', battingOrder: 1, role: 'BATSMAN' }] }),
      ])
      renderPage(PATH, 'test-club-id')

      expect(await screen.findByText('1 picked')).toBeInTheDocument()
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    })

    it('shows "No players selected yet." with a Select Team link when nothing is picked', async () => {
      getMatch.mockResolvedValueOnce(makeMatch({ awayTeamId: null, awayTeamName: 'Riverside' }))
      renderPage(PATH, 'test-club-id')

      const card = await screen.findByTestId('match-team-card-home')
      expect(await within(card).findByText('No players selected yet.')).toBeInTheDocument()
      expect(within(card).getByRole('link', { name: 'Select Team' })).toHaveAttribute(
        'href',
        '/manage/team-selection/matches/match-1/sides/home?returnTo=%2Fmanage%2Ffixtures%2Fmatches%2Fmatch-1&returnLabel=1st+XI+v+Riverside',
      )
    })

    it('renders the read-only XI summary without any editing control when players exist', async () => {
      getMatch.mockResolvedValueOnce(makeMatch({ awayTeamId: null, awayTeamName: 'Riverside' }))
      listMatchSides.mockResolvedValue([
        makeSide({ teamId: 'team-1', players: [{ playerProfileId: 'player-1', battingOrder: 1, role: 'BATSMAN' }] }),
      ])
      listSquad.mockResolvedValue([makeSquadMember({ playerProfileId: 'player-1' })])
      renderPage(PATH, 'test-club-id')

      expect(await screen.findByText('Jane Smith')).toBeInTheDocument()
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
      expect(screen.queryByText('No players selected yet.')).not.toBeInTheDocument()
    })
  })

  describe('Pick match squad (retired by 076)', () => {
    it('has no Pick match squad button, even for a group-covered own side', async () => {
      getMatchSquad.mockResolvedValue(COVERED)
      await renderLoaded()

      await screen.findByTestId('match-team-card-home')
      await waitFor(() => expect(getMatchSquad).toHaveBeenCalled())
      expect(screen.queryByRole('link', { name: 'Pick match squad' })).not.toBeInTheDocument()
    })
  })
})
