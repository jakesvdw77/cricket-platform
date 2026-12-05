import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import TeamDetailPage from './TeamDetailPage'
import type { Team } from '../../api/teamApi'
import type { Section } from '../../api/sectionApi'
import type { TeamContact } from '../../api/teamContactApi'
import type { Sponsor } from '../../api/sponsorApi'
import type { SponsorContact } from '../../api/sponsorContactApi'
import type { Season } from '../../api/seasonApi'
import type { SquadMember } from '../../api/teamSquadApi'
import type { Page } from '../../api/productApi'
import type { Match } from '../../api/matchApi'

const listTeamsForClub = vi.fn()
const listSections = vi.fn()
const listTeamContacts = vi.fn()
const listTeamSponsors = vi.fn()
const listSponsorContacts = vi.fn()
const listSeasons = vi.fn()
const listSquad = vi.fn()
const listMatches = vi.fn()
const useTeamManagerAssignments = vi.fn()

vi.mock('../../api/teamApi', () => ({
  listTeamsForClub: (clubId: string) => listTeamsForClub(clubId),
}))

vi.mock('../../api/sectionApi', () => ({
  listSections: (clubId: string) => listSections(clubId),
}))

vi.mock('../../api/teamContactApi', () => ({
  listTeamContacts: (clubId: string, sectionId: string, teamId: string) => listTeamContacts(clubId, sectionId, teamId),
}))

vi.mock('../../api/teamSponsorApi', () => ({
  listTeamSponsors: (clubId: string, sectionId: string, teamId: string) => listTeamSponsors(clubId, sectionId, teamId),
}))

vi.mock('../../api/sponsorContactApi', () => ({
  listSponsorContacts: (clubId: string, sponsorId: string) => listSponsorContacts(clubId, sponsorId),
}))

vi.mock('../../api/seasonApi', () => ({
  listSeasons: (clubId: string) => listSeasons(clubId),
}))

vi.mock('../../api/teamSquadApi', () => ({
  listSquad: (clubId: string, teamId: string, seasonId: string) => listSquad(clubId, teamId, seasonId),
}))

vi.mock('../../api/teamManagerAssignmentApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../api/teamManagerAssignmentApi')>()),
  useTeamManagerAssignments: (...args: unknown[]) => useTeamManagerAssignments(...args),
}))

vi.mock('../../components/AssignTeamManagerDialog', () => ({
  AssignTeamManagerDialog: (props: { teamName: string; seasonId?: string | null }) => <div role="dialog" aria-label="Assign stub">{`${props.teamName} ${props.seasonId}`}</div>,
}))

vi.mock('../../api/matchApi', () => ({
  listMatches: (clubId: string, params: unknown) => listMatches(clubId, params),
}))

function makeTeam(overrides: Partial<Team> = {}): Team {
  return {
    id: 'team-1',
    clubId: 'test-club-id',
    sectionId: 'section-1',
    name: '1st XI',
    logoUrl: null,
    abbreviation: null,
    groundName: null,
    socialLinks: [],
    active: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    updatedBy: null,
    ...overrides,
  }
}

function makeSection(overrides: Partial<Section> = {}): Section {
  return {
    id: 'section-1',
    clubId: 'test-club-id',
    parentSectionId: null,
    name: 'Men',
    minAge: null,
    maxAge: null,
    gender: null,
    active: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    updatedBy: null,
    ...overrides,
  }
}

function makeTeamContact(overrides: Partial<TeamContact> = {}): TeamContact {
  return {
    id: 'team-contact-1',
    contact: {
      id: 'contact-1',
      clubId: 'test-club-id',
      contact: { firstName: 'Jane', lastName: 'Smith', email: 'jane.smith@example.com', phone: '+27 21 555 0100' },
      role: 'Treasurer',
      isPrimary: false,
      active: true,
      photoUrl: null,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      updatedBy: null,
    },
    role: 'Manager',
    createdAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

function makeSponsor(overrides: Partial<Sponsor> = {}): Sponsor {
  return {
    id: 'sponsor-1',
    clubId: 'test-club-id',
    name: 'Acme Bank',
    website: null,
    email: null,
    phone: null,
    logoUrl: null,
    bannerUrl: null,
    socialLinks: [],
    active: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    updatedBy: null,
    ...overrides,
  }
}

function makeSponsorContact(overrides: Partial<SponsorContact> = {}): SponsorContact {
  return {
    id: 'sponsor-contact-1',
    sponsorId: 'sponsor-1',
    contact: { firstName: 'Priya', lastName: 'Naidoo', email: 'priya@acme.example.com', phone: '+27 21 555 0200' },
    role: 'Account Manager',
    isPrimary: true,
    active: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    updatedBy: null,
    ...overrides,
  }
}

function makeSeason(overrides: Partial<Season> = {}): Season {
  return {
    id: 'season-1',
    clubId: 'test-club-id',
    label: '2026',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    active: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    updatedBy: null,
    ...overrides,
  }
}

function makeSquadMember(overrides: Partial<SquadMember> = {}): SquadMember {
  return {
    id: 'squad-1',
    personId: 'person-1',
    clubId: 'test-club-id',
    firstName: 'Sam',
    lastName: 'Lee',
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
    squadJerseyNumber: 9,
    isCaptain: false,
    ...overrides,
  }
}

function makeMatchesPage(matches: Match[]): Page<Match> {
  return { content: matches, totalElements: matches.length, totalPages: 1, number: 0, size: 200 }
}

function makeMatch(overrides: Partial<Match> = {}): Match {
  return {
    id: 'match-1',
    clubId: 'test-club-id',
    homeTeamId: 'team-1',
    homeTeamName: null,
    awayTeamId: 'team-9',
    awayTeamName: null,
    leagueId: null,
    seasonId: 'season-1',
    matchDate: '2026-02-01',
    venue: null,
    active: true,
    homeSideAnnounced: false,
    awaySideAnnounced: false,
    homePickedCount: null,
    awayPickedCount: null,
    playingXiSize: null,
    polls: [],
    homeTeamLogoUrl: null,
    awayTeamLogoUrl: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    updatedBy: null,
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  listSections.mockResolvedValue([])
  listTeamContacts.mockResolvedValue([])
  listTeamSponsors.mockResolvedValue([])
  listSponsorContacts.mockResolvedValue([])
  listSeasons.mockResolvedValue([])
  listSquad.mockResolvedValue([])
  listMatches.mockResolvedValue(makeMatchesPage([]))
  useTeamManagerAssignments.mockReturnValue({ data: [] })
})

function counterValue(id: string) {
  return within(screen.getByTestId(`team-figure-${id}`)).getByTestId('page-counter-value')
}

function StatsPageProbe() {
  const location = useLocation()
  return (
    <div>
      <div>Team Statistics Page</div>
      <div data-testid="stats-search">{location.search}</div>
    </div>
  )
}

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="probe-address">{location.pathname + location.search}</div>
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
          <Route path="/manage" element={<OutletContextWrapper clubId={clubId} />}>
            <Route path="teams" element={<div>Team Directory Page</div>} />
            <Route path="teams/:teamId/stats" element={<StatsPageProbe />} />
            <Route path="teams/:teamId/analysis" element={<div>Squad Analysis Page<LocationProbe /></div>} />
            <Route path="sections/:sectionId/teams" element={<div>Team List Page</div>} />
            <Route path="sections/:sectionId/teams/:teamId" element={<TeamDetailPage />} />
            <Route path="sections/:sectionId/teams/:teamId/edit" element={<div>Edit Team Page<LocationProbe /></div>} />
            <Route path="club-contacts/:id/edit" element={<div>Edit Contact Page<LocationProbe /></div>} />
            <Route path="sponsors/:id/edit" element={<div>Edit Sponsor Page</div>} />
            <Route path="players/:playerId/edit" element={<div>Edit Player Page</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('TeamDetailPage', () => {
  it('renders "Not authorized" and does not fetch when no clubId is in the Outlet context', () => {
    renderPage('/manage/sections/section-1/teams/team-1', undefined)

    expect(screen.getByText('Not authorized')).toBeInTheDocument()
    expect(listTeamsForClub).not.toHaveBeenCalled()
  })

  it('renders an error state when the matching team id is not in the fetched list', async () => {
    listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'some-other-id' })])

    renderPage('/manage/sections/section-1/teams/team-1', 'test-club-id')

    expect(await screen.findByText("Couldn't load this team")).toBeInTheDocument()
  })

  it('renders the shared header: name, one status badge, section path as plain text, the Season pill and four counters', async () => {
    listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'team-1', groundName: 'Irene Country Club' })])
    listSections.mockResolvedValueOnce([makeSection({ id: 'section-1', name: 'Men' })])
    listSeasons.mockResolvedValueOnce([makeSeason({ id: 'season-1' })])
    listSquad.mockResolvedValueOnce([
      makeSquadMember({ id: 'squad-1', playerProfileId: 'player-1', firstName: 'Jane', lastName: 'Smith', isCaptain: true }),
      makeSquadMember({ id: 'squad-2', playerProfileId: 'player-2', firstName: 'Sam', lastName: 'Lee', isCaptain: false }),
    ])
    listMatches.mockResolvedValueOnce(
      makeMatchesPage([makeMatch({ homeTeamId: 'team-1' }), makeMatch({ id: 'match-2', homeTeamId: 'other', awayTeamId: 'team-9' })]),
    )

    renderPage('/manage/sections/section-1/teams/team-1', 'test-club-id')

    expect(await screen.findByRole('heading', { name: '1st XI' })).toBeInTheDocument()
    expect(screen.getByTestId('team-status-badge')).toHaveTextContent('Active')
    expect(screen.getAllByText('Men').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Season' })).toBeInTheDocument()
    await screen.findByTestId('team-figure-players')
    await waitFor(() => expect(counterValue('players')).toHaveTextContent('2'))
    await waitFor(() => expect(counterValue('matches')).toHaveTextContent('1'))
    expect(counterValue('captain')).toHaveTextContent('Jane Smith')
    expect(counterValue('ground')).toHaveTextContent('Irene Country Club')
    expect(screen.queryByText('Details')).not.toBeInTheDocument()
    expect(listSquad).toHaveBeenCalledWith('test-club-id', 'team-1', 'season-1')
  })

  it('shows dashes for a missing captain and ground', async () => {
    listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'team-1' })])
    listSeasons.mockResolvedValueOnce([makeSeason({ id: 'season-1' })])

    renderPage('/manage/sections/section-1/teams/team-1', 'test-club-id')

    await screen.findByRole('heading', { name: '1st XI' })
    expect(counterValue('captain')).toHaveTextContent('–')
    expect(counterValue('ground')).toHaveTextContent('–')
  })

  it('uses ?seasonId= for the squad request and changing the pill requests that season\'s squad', async () => {
    const user = userEvent.setup()
    listTeamsForClub.mockResolvedValue([makeTeam({ id: 'team-1' })])
    listSeasons.mockResolvedValue([
      makeSeason({ id: 'season-1', label: '2026' }),
      makeSeason({ id: 'season-2', label: '2025', startDate: '2025-01-01', endDate: '2025-12-31', active: false }),
    ])

    renderPage('/manage/sections/section-1/teams/team-1?seasonId=season-2', 'test-club-id')

    await screen.findByRole('heading', { name: '1st XI' })
    await waitFor(() => expect(listSquad).toHaveBeenCalledWith('test-club-id', 'team-1', 'season-2'))
    expect(screen.queryByLabelText('Season', { selector: 'input' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Season' }))
    await user.click(await screen.findByRole('option', { name: '2026' }))

    await waitFor(() => expect(listSquad).toHaveBeenCalledWith('test-club-id', 'team-1', 'season-1'))
  })

  it('offers no "All" option on the Season pill', async () => {
    const user = userEvent.setup()
    listTeamsForClub.mockResolvedValue([makeTeam({ id: 'team-1' })])
    listSeasons.mockResolvedValue([makeSeason({ id: 'season-1', label: '2026' })])

    renderPage('/manage/sections/section-1/teams/team-1', 'test-club-id')

    await screen.findByRole('heading', { name: '1st XI' })
    await user.click(await screen.findByRole('button', { name: 'Season' }))
    expect(await screen.findByRole('option', { name: '2026' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: /^All/ })).not.toBeInTheDocument()
  })

  it('draws flat Contacts, Sponsors and Squad cards in one grid, with the Squad anchor id', async () => {
    listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'team-1' })])

    renderPage('/manage/sections/section-1/teams/team-1', 'test-club-id')

    await screen.findByRole('heading', { name: '1st XI' })
    const grid = screen.getByTestId('team-cards-grid')
    expect(getComputedStyle(grid).alignItems).toBe('stretch')
    for (const id of ['team-contacts-card', 'team-sponsors-card', 'team-squad-card']) {
      expect(grid).toContainElement(screen.getByTestId(id))
    }
    expect(grid.querySelector('#squad')).toContainElement(screen.getByTestId('team-squad-card'))
  })

  it('has no Statistics card any more', async () => {
    listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'team-1' })])

    renderPage('/manage/sections/section-1/teams/team-1', 'test-club-id')

    await screen.findByRole('heading', { name: '1st XI' })
    expect(screen.queryByTestId('team-statistics-card')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Statistics' })).not.toBeInTheDocument()
  })

  it('View Stats is an outlined compact button beside Manage Team, and opens the stats page with the season and the way back', async () => {
    listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'team-1', name: '1st XI' })])
    listSeasons.mockResolvedValueOnce([
      makeSeason({ id: 'season-1', label: '2026' }),
      makeSeason({ id: 'season-2', label: '2025', startDate: '2025-01-01', endDate: '2025-12-31', active: false }),
    ])

    renderPage('/manage/sections/section-1/teams/team-1?seasonId=season-2', 'test-club-id')

    const button = await screen.findByTestId('team-view-stats')
    expect(button).toHaveTextContent('View Stats')
    expect(button.className).toMatch(/MuiButton-outlined/)
    expect(getComputedStyle(button).minHeight).toBe('32px')
    expect(screen.getByRole('button', { name: 'Manage Team' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('team-view-stats')).toBeEnabled())
    await userEvent.click(button)
    await screen.findByText('Team Statistics Page')
    const params = new URLSearchParams(screen.getByTestId('stats-search').textContent ?? '')
    expect(params.get('seasonId')).toBe('season-2')
    expect(params.get('returnTo')).toBe('/manage/sections/section-1/teams/team-1?seasonId=season-2')
    expect(params.get('returnLabel')).toBe('Team')
  })

  it('renders an Inactive badge chip for a deactivated team', async () => {
    listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'team-1', active: false })])
    listSections.mockResolvedValueOnce([makeSection({ id: 'section-1', name: 'Men' })])

    renderPage('/manage/sections/section-1/teams/team-1', 'test-club-id')

    await screen.findByRole('heading', { name: '1st XI' })
    expect(screen.getByText('Inactive')).toBeInTheDocument()
  })

  it('opens the Contacts quick-view dialog with Role/Email/Phone fields, edit route intact', async () => {
    const user = userEvent.setup()
    listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'team-1' })])
    listTeamContacts.mockResolvedValueOnce([makeTeamContact()])

    renderPage('/manage/sections/section-1/teams/team-1', 'test-club-id')

    await screen.findByRole('heading', { name: '1st XI' })
    await user.click(screen.getByRole('button', { name: 'Jane Smith — Manager' }))

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('jane.smith@example.com')).toBeInTheDocument()
    expect(screen.getByText('+27 21 555 0100')).toBeInTheDocument()
    const edit = screen.getByRole('link', { name: 'Edit' })
    expect(edit.getAttribute('href')).toContain('/manage/club-contacts/contact-1/edit?returnTo=')
    expect(edit.getAttribute('href')).toContain('returnLabel=Team')
  })

  it('opens the Sponsors quick-view dialog with Website/Email fields, edit route intact', async () => {
    const user = userEvent.setup()
    listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'team-1' })])
    listTeamSponsors.mockResolvedValueOnce([makeSponsor({ id: 'sponsor-1', name: 'Acme Bank', website: 'https://acme.example.com' })])

    renderPage('/manage/sections/section-1/teams/team-1', 'test-club-id')

    await screen.findByRole('heading', { name: '1st XI' })
    await user.click(screen.getByRole('button', { name: 'Acme Bank — Sponsor' }))

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('https://acme.example.com')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute('href', '/manage/sponsors/sponsor-1/edit')
  })

  it('lists the sponsor\'s own named contacts inside the Sponsors quick-view dialog', async () => {
    const user = userEvent.setup()
    listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'team-1' })])
    listTeamSponsors.mockResolvedValueOnce([makeSponsor({ id: 'sponsor-1', name: 'Acme Bank' })])
    listSponsorContacts.mockResolvedValueOnce([
      makeSponsorContact({ id: 'sc-1', contact: { firstName: 'Priya', lastName: 'Naidoo', email: 'priya@acme.example.com', phone: '' }, role: 'Account Manager' }),
    ])

    renderPage('/manage/sections/section-1/teams/team-1', 'test-club-id')

    await screen.findByRole('heading', { name: '1st XI' })
    await user.click(screen.getByRole('button', { name: 'Acme Bank — Sponsor' }))

    expect(await screen.findByText('Priya Naidoo')).toBeInTheDocument()
    expect(screen.getByText('Account Manager')).toBeInTheDocument()
    expect(listSponsorContacts).toHaveBeenCalledWith('test-club-id', 'sponsor-1')
  })

  it('shows no "Sponsor Contacts" field when the sponsor has none', async () => {
    const user = userEvent.setup()
    listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'team-1' })])
    listTeamSponsors.mockResolvedValueOnce([makeSponsor({ id: 'sponsor-1', name: 'Acme Bank' })])
    listSponsorContacts.mockResolvedValueOnce([])

    renderPage('/manage/sections/section-1/teams/team-1', 'test-club-id')

    await screen.findByRole('heading', { name: '1st XI' })
    await user.click(screen.getByRole('button', { name: 'Acme Bank — Sponsor' }))

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.queryByText('Sponsor Contacts')).not.toBeInTheDocument()
  })

  it('renders the Squad grid with the captain tile visually distinguished by a "Captain" label', async () => {
    listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'team-1' })])
    listSeasons.mockResolvedValueOnce([makeSeason({ id: 'season-1' })])
    listSquad.mockResolvedValueOnce([
      makeSquadMember({ id: 'squad-1', playerProfileId: 'player-1', firstName: 'Jane', lastName: 'Smith', isCaptain: true }),
      makeSquadMember({ id: 'squad-2', playerProfileId: 'player-2', firstName: 'Sam', lastName: 'Lee', isCaptain: false }),
    ])

    renderPage('/manage/sections/section-1/teams/team-1', 'test-club-id')

    await screen.findByRole('link', { name: 'Jane Smith' })
    expect(screen.getByText('Sam Lee')).toBeInTheDocument()
    // The squad tile's own "Captain" label (the key-figure caption has the same text).
    expect(within(screen.getByTestId('team-squad-card')).getByText('Captain')).toBeInTheDocument()

    expect(screen.getByRole('link', { name: 'Jane Smith' })).toHaveAttribute('href', '/manage/players/player-1')
    expect(screen.queryByRole('link', { name: 'View' })).not.toBeInTheDocument()
    // Squad members are deliberately not directly editable from this read-only Team View screen —
    // no Edit link on the squad tile itself, only the click-to-view link into the player's own record.
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument()
  })

  it('the back link targets the club-wide directory when ?from=section is absent (the default)', async () => {
    listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'team-1' })])

    renderPage('/manage/sections/section-1/teams/team-1', 'test-club-id')

    const backLink = await screen.findByRole('link', { name: /Back to Teams/ })
    expect(backLink).toHaveAttribute('href', '/manage/teams')
  })

  it('the back link targets the section-scoped Teams list when ?from=section is present', async () => {
    listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'team-1' })])

    renderPage('/manage/sections/section-1/teams/team-1?from=section', 'test-club-id')

    const backLink = await screen.findByRole('link', { name: /Back to Teams/ })
    expect(backLink).toHaveAttribute('href', '/manage/sections/section-1/teams')
  })

  // docs/specs/127-return-navigation.md
  it('the back link goes to the origin, named by the returnLabel, when the page was opened with a returnTo', async () => {
    listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'team-1' })])
    const origin = '/manage/fixtures/leagues/league-1/teams?seasonId=season-1'

    renderPage(`/manage/sections/section-1/teams/team-1?returnTo=${encodeURIComponent(origin)}&returnLabel=${encodeURIComponent('TVL teams')}`, 'test-club-id')

    expect(await screen.findByRole('link', { name: 'Back to TVL teams' })).toHaveAttribute('href', origin)
  })

  it('the back link ignores an external returnTo', async () => {
    listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'team-1' })])

    renderPage('/manage/sections/section-1/teams/team-1?returnTo=%2F%2Fevil.example', 'test-club-id')

    expect(await screen.findByRole('link', { name: /Back to Teams/ })).toHaveAttribute('href', '/manage/teams')
  })

  // docs/specs/151, slice B
  it('Squad Analysis is an outlined compact button beside View Stats and opens the analysis page with the season', async () => {
    listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'team-1', name: '1st XI' })])
    listSeasons.mockResolvedValueOnce([makeSeason({ id: 'season-1', label: '2026' }), makeSeason({ id: 'season-2', label: '2025', active: false })])

    renderPage('/manage/sections/section-1/teams/team-1?seasonId=season-2', 'test-club-id')

    const button = await screen.findByTestId('team-analysis')
    expect(button).toHaveTextContent('Squad Analysis')
    expect(button.className).toMatch(/MuiButton-outlined/)
    expect(getComputedStyle(button).minHeight).toBe('32px')
    await userEvent.click(button)
    await screen.findByText('Squad Analysis Page')
    expect(screen.getByTestId('probe-address').textContent ?? '').toContain('seasonId=season-2')
  })

  it('has ONE Manage Team menu holding Edit Team and View Stats, each carrying returnTo', async () => {
    listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'team-1' })])
    listSeasons.mockResolvedValueOnce([makeSeason({ id: 'season-1' })])

    renderPage('/manage/sections/section-1/teams/team-1', 'test-club-id')

    await screen.findByRole('heading', { name: '1st XI' })
    expect(screen.queryByRole('link', { name: /Edit team/i })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Manage Team' }))
    const edit = screen.getByRole('menuitem', { name: 'Edit Team' })
    expect(edit).toHaveAttribute('href', expect.stringContaining('/manage/sections/section-1/teams/team-1/edit'))
    expect(edit.getAttribute('href')).toContain('returnTo=')
    const stats = screen.getByRole('menuitem', { name: 'View Stats' })
    expect(stats).toHaveAttribute('href', expect.stringContaining('/manage/teams/team-1/stats'))
    expect(stats.getAttribute('href')).toContain('returnTo=')
    expect(screen.queryByRole('menuitem', { name: 'Open Team' })).not.toBeInTheDocument()
  })

  it('the Squad Add Player action opens the edit route on the Squad tab, carrying returnTo with the label Team', async () => {
    const user = userEvent.setup()
    listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'team-1' })])
    listSeasons.mockResolvedValueOnce([makeSeason({ id: 'season-1' })])

    renderPage('/manage/sections/section-1/teams/team-1', 'test-club-id')

    await screen.findByRole('heading', { name: '1st XI' })
    await user.click(screen.getByRole('button', { name: 'Add Player' }))
    expect(await screen.findByText('Edit Team Page')).toBeInTheDocument()
    const address = screen.getByTestId('probe-address').textContent ?? ''
    expect(address).toContain('/manage/sections/section-1/teams/team-1/edit')
    expect(address).toContain('tab=squad')
    expect(address).toContain('returnTo=')
    expect(address).toContain('returnLabel=Team')
  })

  it('scrolls the squad card into view when the address ends in #squad', async () => {
    const scrollIntoView = vi.fn()
    const original = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = scrollIntoView
    try {
      listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'team-1' })])
      renderPage('/manage/sections/section-1/teams/team-1#squad', 'test-club-id')

      await screen.findByRole('heading', { name: '1st XI' })
      await waitFor(() => expect(scrollIntoView).toHaveBeenCalled())
    } finally {
      Element.prototype.scrollIntoView = original
    }
  })

  it('does not scroll to the squad card without #squad', async () => {
    const scrollIntoView = vi.fn()
    const original = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = scrollIntoView
    try {
      listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'team-1' })])
      renderPage('/manage/sections/section-1/teams/team-1', 'test-club-id')

      await screen.findByRole('heading', { name: '1st XI' })
      expect(scrollIntoView).not.toHaveBeenCalled()
    } finally {
      Element.prototype.scrollIntoView = original
    }
  })
})

// docs/specs/164: the Team Manager figure (standing managers of the selected season or league only) and the Assign Team Manager action.
describe('TeamDetailPage Team Manager figure', () => {
  const assignment = (patch: Record<string, unknown> = {}) => ({
    id: 'a1', teamId: 'team-1', name: 'Armand Joubert', kind: 'SEASON', scopeLabel: '2026', seasonId: 'season-1', leagueSeasonId: null, matchId: null, invited: false, active: true, activeUntil: null, self: false, ...patch,
  })
  const open = async () => {
    listTeamsForClub.mockResolvedValueOnce([makeTeam({ id: 'team-1' })])
    listSeasons.mockResolvedValueOnce([makeSeason({ id: 'season-1' })])
    renderPage('/manage/sections/section-1/teams/team-1', 'test-club-id')
    await screen.findByTestId('team-figure-manager')
  }

  it('shows the dash when nobody is assigned', async () => {
    await open()
    expect(counterValue('manager')).toHaveTextContent('–')
    expect(screen.getByTestId('team-figure-manager')).toHaveTextContent('Team Manager')
  })

  it('names the active standing manager of the selected season', async () => {
    useTeamManagerAssignments.mockReturnValue({ data: [assignment()] })
    await open()
    await waitFor(() => expect(counterValue('manager')).toHaveTextContent('Armand Joubert'))
  })

  it('says "and N more" for several standing managers, a league one included', async () => {
    useTeamManagerAssignments.mockReturnValue({ data: [assignment(), assignment({ id: 'a2', name: 'Lee League', kind: 'LEAGUE', seasonId: null, leagueSeasonId: 'ls1' })] })
    await open()
    await waitFor(() => expect(counterValue('manager')).toHaveTextContent('Armand Joubert and 1 more'))
  })

  it('ignores a match-only stand-in, an ended assignment and another season\'s manager', async () => {
    useTeamManagerAssignments.mockReturnValue({
      data: [
        assignment({ id: 'a2', name: 'Stand In', kind: 'MATCH', seasonId: null, matchId: 'm1' }),
        assignment({ id: 'a3', name: 'Ended One', active: false }),
        assignment({ id: 'a4', name: 'Last Year', seasonId: 'season-0' }),
      ],
    })
    await open()
    expect(counterValue('manager')).toHaveTextContent('–')
  })

  it('opens Assign Team Manager from Manage Team, for this team and the selected season', async () => {
    const user = userEvent.setup()
    await open()
    await user.click(screen.getByRole('button', { name: /Manage Team/ }))
    await user.click(await screen.findByRole('menuitem', { name: /Assign Team Manager/ }))
    expect(await screen.findByRole('dialog', { name: 'Assign stub' })).toHaveTextContent('1st XI season-1')
  })
})

