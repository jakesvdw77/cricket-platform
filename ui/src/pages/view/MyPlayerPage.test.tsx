import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../api/axiosConfig'
import type { MyPlayer, MyPlayerSummary, MyPoll } from '../../api/myPlayersApi'
import MyPlayerPage from './MyPlayerPage'
import { calls, clearViewport, httpError, renderRoutes, routeApi, setPhone } from '../../test/accountTestUtils'
import type { ApiMock } from '../../test/accountTestUtils'
import { agent, makeMyPlayer } from '../../test/myPlayerFixtures'
import { drillPage, drillRow, makeMyStats, makeResultFilters } from '../../test/statsFixtures'
import { STREAM, matchDto, matchList, summary as matchSummary } from '../../test/hubMatchFixtures'

vi.mock('../../auth/keycloak', () => ({ keycloak: { tokenParsed: { name: 'Priya Naidoo' }, logout: vi.fn() } }))
vi.mock('../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/121 (menu changed by 161 and 162): the player hub. Eight menu items, Home first; a parent opens its first page with its sub menu in the column (a pill row on a
// phone); the footer has one Back (hubBack); Profile is Contact, Cricket and Agents with one Edit per page.
const http = api as unknown as ApiMock
const summary = (key: string): MyPlayerSummary => ({ key, firstName: 'A', lastName: 'B', photoUrl: null, clubId: 'c1', clubName: 'Riverside CC', groupLabel: null, self: false, main: true })
const poll = (id: string): MyPoll => ({ pollId: id, kind: 'SQUAD', title: `Poll ${id}`, teamName: 'U14 A', sectionName: null, homeName: 'Riverside', awayName: 'Hillcrest', matchDate: '2026-11-07T08:00:00Z', venue: 'Main oval', scheduledCloseAt: null, windows: [], answers: [] })

interface Setup {
  player?: MyPlayer
  players?: MyPlayerSummary[]
  polls?: MyPoll[]
  invitations?: unknown[]
  extra?: Record<string, unknown>
}

function setup(entry: string, { player = makeMyPlayer(), players = [summary('k1'), summary('k2')], polls = [], invitations = [], extra = {} }: Setup = {}) {
  routeApi(http, {
    'GET /me/players/k1': player,
    'GET /me/players/k1/polls': polls,
    'GET /me/players': players,
    'GET /me/invitations': invitations,
    'GET /me/link-requests': [],
    'POST /me/activate': { personId: 'p1', personStatus: 'ACTIVE', platformAdmin: false, clubAdminClubIds: [] },
    'GET /me/profiles': [],
    ...extra,
  })
  return renderRoutes(
    entry,
    <>
      <Route path="/account/players/:key" element={<MyPlayerPage />} />
      <Route path="/account/players/:key/:section" element={<MyPlayerPage />} />
      <Route path="/account/players/:key/:section/:sub" element={<MyPlayerPage />} />
      <Route path="/account/players/:key/:section/:sub/:leaf" element={<MyPlayerPage />} />
      <Route path="/account/players/:key/:section/:sub/:leaf/:extra" element={<MyPlayerPage />} />
    </>,
  )
}

const menu = () => screen.getByRole('navigation', { name: 'Player sections' })
const findMenu = () => screen.findByRole('navigation', { name: 'Player sections' })

beforeEach(() => vi.clearAllMocks())
afterEach(clearViewport)

// Following always shows (spec 171), before Profile.
const ROOT_BARS = ['Home', 'Polls', 'Schedule', 'Results', 'Stats', 'Notifications', 'Club', 'Following', 'Profile']

describe('MyPlayerPage on a desktop', () => {
  it('opens on Home with the nine-item menu, the player card and the Polls pill', async () => {
    setup('/account/players/k1', { polls: [poll('a'), poll('b')] })

    expect(await screen.findByText('Aman Naidoo', { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByText('Riverside CC · Under 14')).toBeInTheDocument()
    const bars = within(menu()).getAllByRole('button')
    expect(bars.map((bar) => bar.textContent)).toEqual([ROOT_BARS[0], `2${ROOT_BARS[1]}`, ...ROOT_BARS.slice(2)])
    expect(within(menu()).getByRole('button', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
    expect(await screen.findByRole('heading', { name: 'Home' })).toBeInTheDocument()
  })

  it('redirects the legacy Availability and Media paths to their new homes', async () => {
    const first = setup('/account/players/k1/availability')
    expect(await screen.findByText(/No open availability polls for Aman right now/)).toBeInTheDocument()
    expect(within(menu()).getByRole('button', { name: 'Availability' })).toHaveAttribute('aria-current', 'page')
    first.unmount()

    setup('/account/players/k1/media/social')
    expect(await within(await findMenu()).findByRole('button', { name: 'Social Media' })).toHaveAttribute('aria-current', 'page')
  })

  it('shows no open pill when there are no polls', async () => {
    setup('/account/players/k1/availability')

    expect(await screen.findByText(/No open availability polls for Aman right now/)).toBeInTheDocument()
    expect(within(menu()).getByRole('button', { name: 'Availability' })).toBeInTheDocument()
    expect(screen.queryByText(/open$/)).not.toBeInTheDocument()
  })

  it('the section lives in the URL: choosing Profile opens Contact with the Profile sub menu', async () => {
    const user = userEvent.setup()
    setup('/account/players/k1')

    await user.click(await within(await findMenu()).findByRole('button', { name: /^Profile/ }))

    expect(await screen.findByTestId('hub-profile')).toBeInTheDocument()
    expect(screen.getByTestId('profile-card')).toBeInTheDocument()
    expect(within(menu()).getAllByRole('button').map((bar) => bar.textContent)).toEqual(['Details', 'Cricket Skills', 'Access'])
    expect(within(menu()).getByRole('button', { name: 'Details' })).toHaveAttribute('aria-current', 'page')

    await user.click(within(menu()).getByRole('button', { name: 'Cricket Skills' }))
    expect(within(menu()).getByRole('button', { name: 'Cricket Skills' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('heading', { name: 'Cricket Skills' })).toBeInTheDocument()
  })

  it('an unknown section means Home', async () => {
    setup('/account/players/k1/nonsense')

    expect(await screen.findByRole('heading', { name: 'Home' })).toBeInTheDocument()
    expect(within(menu()).getByRole('button', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
  })

  it.each([
    ['club/bookings', 'Bookings', /Nets and facility bookings/],
  ])('%s opens a locked panel that says Coming soon', async (path, label, text) => {
    setup(`/account/players/k1/${path}`)

    expect(await screen.findByRole('heading', { name: label })).toBeInTheDocument()
    expect(screen.getByText('Coming soon')).toBeInTheDocument()
    expect(screen.getByText(text)).toBeInTheDocument()
    expect(within(menu()).getByRole('button', { name: new RegExp(`^${label}`) })).toHaveAttribute('aria-current', 'page')
  })

  // docs/specs/148: Club opens on Club info, a live page (not a Coming soon panel).
  it('club opens on Club info, the live page with its tabs', async () => {
    const info = { clubName: 'Riverside CC', tabs: [{ id: 'about', count: null }], about: null, links: null, logos: null, directory: null }
    setup('/account/players/k1/club', { extra: { 'GET /me/players/k1/club-info': info } })

    expect(await screen.findByTestId('hub-club-info')).toBeInTheDocument()
    expect(await screen.findByRole('tab', { name: 'About' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByText('Coming soon')).not.toBeInTheDocument()
    expect(within(menu()).getByRole('button', { name: /^Club info/ })).toHaveAttribute('aria-current', 'page')
  })

  // docs/specs/135: Schedule > Matches is live, and the match and Watch Live pages sit under it with the footer's one Back.
  it('schedule/matches is the live matches list, not a Coming soon panel', async () => {
    setup('/account/players/k1/schedule/matches', { extra: { 'GET /me/players/k1/matches': matchList({ upcoming: [matchSummary()] }) } })

    expect(await screen.findByTestId('hub-match-row')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Matches' })).toBeInTheDocument()
    expect(screen.queryByText('Coming soon')).not.toBeInTheDocument()
    expect(within(menu()).getByRole('button', { name: /^Matches/ })).toHaveAttribute('aria-current', 'page')
  })

  it('a match page has Back to Matches as its one Back, and a league origin names the league', async () => {
    const extra = { 'GET /me/players/k1/matches/m1': matchDto() }
    const { unmount } = setup('/account/players/k1/schedule/matches/m1', { extra })
    expect(await screen.findByTestId('hub-match')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Back/ })).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Back to Matches' })).toBeInTheDocument()
    unmount()

    setup('/account/players/k1/schedule/matches/m1?from=league%3Al1', { extra })
    expect(await screen.findByRole('button', { name: 'Back to TVL Division 1 schedule' })).toBeInTheDocument()
  })

  it('the Watch Live page has Back to Match, and Answer Availability goes to Availability', async () => {
    const user = userEvent.setup()
    const extra = { 'GET /me/players/k1/matches/m1': matchDto({ phase: 'LIVE', stream: STREAM, availability: { answer: null, pollId: 'p1', pollOpen: true } }) }
    const { unmount } = setup('/account/players/k1/schedule/matches/m1/watch?from=matches', { extra })
    expect(await screen.findByTestId('hub-watch-live')).toBeInTheDocument()
    // The theatre page has its own Back (the footer's is under it, out of reach).
    expect(within(screen.getByTestId('hub-watch-live')).getByRole('button', { name: 'Back to Match' })).toBeInTheDocument()
    unmount()

    setup('/account/players/k1/schedule/matches/m1', { extra })
    await user.click(await screen.findByRole('button', { name: 'Answer Availability' }))
    expect(await screen.findByText(/No open availability polls/)).toBeInTheDocument()
  })

  // docs/specs/147: the Stats pages are live under Stats, and the drill's one Back returns to Player Stats with the same scope.
  it('stats opens on Player Stats, a live page with its sub menu', async () => {
    setup('/account/players/k1/stats', { extra: { 'GET /me/players/k1/results/filters': makeResultFilters(), 'GET /me/players/k1/stats': makeMyStats() } })

    expect(await screen.findByTestId('hub-stats-grid')).toBeInTheDocument()
    expect(screen.queryByText('Coming soon')).not.toBeInTheDocument()
    expect(within(menu()).getAllByRole('button').map((bar) => bar.textContent)).toEqual(['Player Stats', 'Team Stats', 'Leaderboards'])
    expect(within(menu()).getByRole('button', { name: 'Player Stats' })).toHaveAttribute('aria-current', 'page')
  })

  it('the Player Stats drill has Back to Player Stats as its one Back, which returns to the stats page with the scope', async () => {
    const user = userEvent.setup()
    setup('/account/players/k1/stats/mine/innings?kind=BATTING&filter=BAND_50&season=s1&team=t1', {
      extra: { 'GET /me/players/k1/stats/innings': drillPage([drillRow(1)], 0, false, 1), 'GET /me/players/k1/results/filters': makeResultFilters(), 'GET /me/players/k1/stats': makeMyStats() },
    })

    expect(await screen.findByTestId('hub-stats-drill')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Back/ })).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Back to Player Stats' }))
    expect(await screen.findByTestId('hub-stats-grid')).toBeInTheDocument()
    expect(http.get).toHaveBeenCalledWith('/me/players/k1/stats', { params: { seasonId: 's1', teamId: 't1' } })
  })

  it('shows the Invitations count on the Invitations page, which is route-only (Account is the corner link)', async () => {
    setup('/account/players/k1/account', { invitations: [{ linkId: 'l1' }, { linkId: 'l2' }] })

    expect(await screen.findByRole('heading', { name: 'Invitations' })).toBeInTheDocument()
    expect(await within(menu()).findByRole('button', { name: /^Invitations, 2/ })).toHaveAttribute('aria-current', 'page')
  })

  it('has Account as the corner link in the top row, opening the Account page, and not as a menu item', async () => {
    const user = userEvent.setup()
    setup('/account/players/k1/availability')

    await within(await findMenu()).findByRole('button', { name: /^Availability/ })
    expect(within(menu()).queryByRole('button', { name: /^Account/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Account' }))
    expect(await screen.findByTestId('location')).toHaveTextContent('/account/options')
  })

  it('has no Invitations count without invitations', async () => {
    setup('/account/players/k1/account')

    expect(await screen.findByRole('heading', { name: 'Invitations' })).toBeInTheDocument()
    expect(within(menu()).getByRole('button', { name: 'Invitations' })).toBeInTheDocument()
  })

  describe('the footer Back', () => {
    it('is Back to players on the main menu for a person with several players', async () => {
      const user = userEvent.setup()
      setup('/account/players/k1')

      await user.click(await screen.findByRole('button', { name: 'Back to players' }))

      expect(await screen.findByTestId('location')).toHaveTextContent('/account')
    })

    it('is Back to menu inside a section, returning to Home with the main menu', async () => {
      const user = userEvent.setup()
      setup('/account/players/k1/profile/contact')

      await user.click(await screen.findByRole('button', { name: 'Back to menu' }))

      expect(await within(await findMenu()).findByRole('button', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
      expect(screen.queryByTestId('hub-profile')).not.toBeInTheDocument()
    })

    it('is hidden for a single player, who reaches Account from the corner link', async () => {
      const user = userEvent.setup()
      setup('/account/players/k1', { players: [summary('k1')] })

      await within(await findMenu()).findByRole('button', { name: 'Home' })
      expect(screen.queryByRole('button', { name: 'Back to players' })).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Account' }))
      expect(await screen.findByTestId('location')).toHaveTextContent('/account/options')
    })
  })

  it('the Link requests page lists the requests', async () => {
    setup('/account/players/k1/account/requests')

    expect(await screen.findByRole('heading', { name: 'Link requests' })).toBeInTheDocument()
    expect(await screen.findByText('You have not sent any requests yet.')).toBeInTheDocument()
  })

  it('shows an error when the player cannot be loaded', async () => {
    setup('/account/players/k1/profile', { extra: { 'GET /me/players/k1': httpError(404) } })

    expect(await screen.findByText('We could not load this player. Please try again.')).toBeInTheDocument()
  })

  describe('Profile sub-views replace the console body, with the footer Back to Profile', () => {
    it('edit shows the dark form for that page with no menu', async () => {
      setup('/account/players/k1/profile/contact/edit')

      expect(await screen.findByTestId('my-player-edit-form')).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: 'Edit details' })).toBeInTheDocument()
      expect(screen.queryByRole('navigation', { name: 'Player sections' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Back to players' })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Back to Profile' })).toBeInTheDocument()
    })

    it('Manage Access opens the edit view, where the toggle switches to hand over, and Back to Profile returns', async () => {
      const user = userEvent.setup()
      setup('/account/players/k1/profile/agents', { player: makeMyPlayer({ agents: [agent()], agentCount: 1 }) })

      await user.click(await screen.findByRole('button', { name: 'Manage Access' }))
      expect(await screen.findByTestId('agent-change-view')).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: 'Manage Access' })).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Hand over (change main contact)' }))
      expect(screen.getByRole('button', { name: 'Hand over (change main contact)' })).toHaveAttribute('aria-pressed', 'true')

      await user.click(screen.getByRole('button', { name: 'Back to Profile' }))
      expect(await screen.findByTestId('hub-profile')).toBeInTheDocument()
    })

    it('Leave deletes the caller\'s own link and goes back to the players', async () => {
      const user = userEvent.setup()
      setup('/account/players/k1/profile/agents/leave', {
        player: makeMyPlayer({ main: false, canManageAgents: false }),
        extra: { 'DELETE /me/links/my-link': {} },
      })

      await user.click(await screen.findByRole('button', { name: 'Yes, leave' }))

      expect(await screen.findByTestId('location')).toHaveTextContent('/account')
      expect(calls(http.delete, '/me/links/my-link')).toHaveLength(1)
    })

    it('a pending invitation is cancelled from the Agents edit view', async () => {
      const user = userEvent.setup()
      setup('/account/players/k1/profile/agents/edit', {
        player: makeMyPlayer({ agents: [agent(), agent({ linkId: 'l9', name: 'Sam Smith', main: false, status: 'INVITED' })], agentCount: 2 }),
        extra: { 'DELETE /me/links/l9': {} },
      })

      await user.click(await screen.findByRole('button', { name: 'Cancel invitation' }))
      await user.click(screen.getByRole('button', { name: 'Yes, cancel it' }))

      await waitFor(() => expect(calls(http.delete, '/me/links/l9')).toHaveLength(1))
    })
  })
})

describe('MyPlayerPage on a phone (menu first, then a page)', () => {
  beforeEach(() => setPhone(true))

  it('the base URL is Home, not the menu screen: no menu column and no Back to menu', async () => {
    setup('/account/players/k1', { polls: [poll('a')] })

    expect(await screen.findByRole('heading', { name: 'Home' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Player sections' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Back to menu' })).not.toBeInTheDocument()
  })

  it('the menu screen (/menu) is the player card and the nine bars, with no page and no Back', async () => {
    setup('/account/players/k1/menu', { polls: [poll('a')] })

    await within(await findMenu()).findByRole('button', { name: /^Polls, 1 new/ })
    const bars = within(menu()).getAllByRole('button')
    expect(bars.map((bar) => bar.textContent)).toEqual([ROOT_BARS[0], `1${ROOT_BARS[1]}`, ...ROOT_BARS.slice(2)])
    expect(bars.some((bar) => bar.getAttribute('aria-current') === 'page')).toBe(false)
    expect(screen.queryByRole('heading', { name: 'Home' })).not.toBeInTheDocument()
    expect(await screen.findByTestId('hub-player-card')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Back to menu' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Back to players' })).not.toBeInTheDocument()
  })

  it('choosing a bar opens its first page with a pill row, and Back to menu returns to the menu', async () => {
    const user = userEvent.setup()
    setup('/account/players/k1/menu')

    await user.click(await within(await findMenu()).findByRole('button', { name: /^Profile/ }))

    expect(await screen.findByTestId('hub-profile')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Player sections' })).not.toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Profile pages' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Back to players' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Back to menu' }))
    expect(await within(await findMenu()).findByRole('button', { name: /^Profile/ })).toBeInTheDocument()
    expect(screen.queryByTestId('hub-profile')).not.toBeInTheDocument()
  })

  it('a locked section is a full screen too', async () => {
    setup('/account/players/k1/club/bookings')

    expect(await screen.findByText('Coming soon')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Back to menu' })).toBeInTheDocument()
  })

  it('a sub-view has no Back to menu, only Back to Profile', async () => {
    setup('/account/players/k1/profile/contact/edit')

    expect(await screen.findByTestId('my-player-edit-form')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Back to menu' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Back to Profile' })).toBeInTheDocument()
  })
})
