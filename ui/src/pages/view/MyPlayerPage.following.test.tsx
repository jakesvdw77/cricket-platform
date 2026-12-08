import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../api/axiosConfig'
import type { MyPlayer, MyPlayerSummary } from '../../api/myPlayersApi'
import MyPlayerPage from './MyPlayerPage'
import { clearViewport, renderRoutes, routeApi, setPhone } from '../../test/accountTestUtils'
import type { ApiMock } from '../../test/accountTestUtils'
import { agent, makeMyPlayer } from '../../test/myPlayerFixtures'

vi.mock('../../auth/keycloak', () => ({ keycloak: { tokenParsed: { name: 'Priya Naidoo' }, logout: vi.fn() } }))
vi.mock('../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/171: the Following main item (Following always, Followers for whoever manages contacts), the area switches hiding menu items with a
// Home fallback, and the Followers page and its invite sheet inside the Hub.
vi.setConfig({ testTimeout: 30000 })
const http = api as unknown as ApiMock
const summary = (key: string): MyPlayerSummary => ({ key, firstName: 'A', lastName: 'B', photoUrl: null, clubId: 'c1', clubName: 'Riverside CC', groupLabel: null, self: false, main: true })
const ZARA = { linkId: 'l1', firstName: 'Zara', lastName: 'Khan', clubs: [{ clubId: 'c9', name: 'Hillcrest CC' }] }

function setup(entry: string, player: MyPlayer = makeMyPlayer(), extra: Record<string, unknown> = {}) {
  routeApi(http, {
    'GET /me/players/k1': player,
    'GET /me/players/k1/polls': [],
    'GET /me/players': [summary('k1')],
    'GET /me/invitations': [],
    'GET /me/link-requests': [],
    'GET /me/following': [],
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
    </>,
  )
}
const menu = () => screen.getByRole('navigation', { name: 'Player sections' })
const barLabels = () => within(menu()).getAllByRole('button').map((bar) => bar.textContent)

beforeEach(() => {
  vi.clearAllMocks()
  setPhone(false)
})
afterEach(clearViewport)

describe('Following menu item', () => {
  it('always shows Following, and opens the Following list inside the Hub with its empty state', async () => {
    setup('/account/players/k1/following')

    expect(await screen.findByTestId('following-empty')).toHaveTextContent('Ask the main contact of a player to send you an invite link.')
    expect(within(menu()).getByRole('button', { name: /^Following/ })).toBeInTheDocument()
  })

  it('shows Followers beside Following to a main contact, and hides it from a contact who cannot manage contacts', async () => {
    setPhone(true)
    const first = setup('/account/players/k1/following')
    await screen.findByTestId('following-empty')
    expect(within(screen.getByRole('navigation', { name: 'Following pages' })).getAllByRole('button').map((button) => button.textContent)).toEqual(['Following', 'Followers'])
    first.unmount()

    setup('/account/players/k1/following', makeMyPlayer({ canManageAgents: false, main: false }))
    await screen.findByTestId('following-empty')
    // One page only: the sub menu row is not drawn for a single page.
    expect(screen.queryByRole('navigation', { name: 'Following pages' })).not.toBeInTheDocument()
  })

  it('opening a followed player carries the Hub address as returnTo', async () => {
    const user = userEvent.setup()
    setup('/account/players/k1/following', makeMyPlayer(), { 'GET /me/following': [ZARA] })

    await user.click(await screen.findByRole('button', { name: 'Open Zara Khan' }))

    expect(await screen.findByTestId('location')).toHaveTextContent('/account/following/l1/stats?returnTo=%2Faccount%2Fplayers%2Fk1%2Ffollowing%2Ffollowing')
  })
})

describe('Followers page inside the Hub', () => {
  it('lists followers and invitations with Invite Followers, then the invite sheet goes Back to Followers', async () => {
    const user = userEvent.setup()
    const player = makeMyPlayer({
      agents: [
        agent({ linkId: 'c1', name: 'Priya Naidoo', level: 'CONTACT' }),
        agent({ linkId: 'f1', name: 'Gran Smith', main: false, level: 'FOLLOWER', status: 'ACTIVE' }),
        agent({ linkId: 'f2', name: 'Uncle Joe', main: false, level: 'FOLLOWER', status: 'INVITED', expiresAt: '2026-12-21T10:00:00Z' }),
      ],
    })
    setup('/account/players/k1/following/followers', player)

    expect(await screen.findByTestId('my-player-followers')).toBeInTheDocument()
    expect(screen.getAllByTestId('follower-row')).toHaveLength(2)
    expect(screen.queryByText('Priya Naidoo')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Invite Followers' }))
    expect(await screen.findByTestId('follower-invite-view')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Share Link/ })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Back to Followers' }))
    expect(await screen.findByTestId('my-player-followers')).toBeInTheDocument()
  })

  it('the old Profile address moves to the Following area', async () => {
    setup('/account/players/k1/profile/followers')

    expect(await screen.findByTestId('my-player-followers')).toBeInTheDocument()
  })
})

describe('area switches', () => {
  const limited = (overrides: Partial<MyPlayer>) => makeMyPlayer({ level: 'PLAYER', canManageAgents: false, main: false, ...overrides })

  it('hide only the switched-off areas from the menu', async () => {
    setup('/account/players/k1', limited({ canAnswerAvailability: false, canEditProfile: false }))

    await screen.findByRole('heading', { name: 'Home' })
    await waitFor(() => expect(barLabels()).toEqual(['Home', 'Schedule', 'Results', 'Stats', 'Notifications', 'Club', 'Following', 'Profile']))
  })

  it('an own login with every area off keeps Home, Club, Following and Profile', async () => {
    setup('/account/players/k1', limited({ canAnswerAvailability: false, canViewSchedule: false, canViewStatsResults: false, canViewUpdates: false }))

    await screen.findByRole('heading', { name: 'Home' })
    await waitFor(() => expect(barLabels()).toEqual(['Home', 'Club', 'Following', 'Profile']))
  })

  it('a direct address to a hidden area falls back to Home', async () => {
    setup('/account/players/k1/stats/mine', limited({ canViewStatsResults: false }))

    expect(await screen.findByRole('heading', { name: 'Home' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Player Stats' })).not.toBeInTheDocument()
    await waitFor(() => expect(within(menu()).getByRole('button', { name: 'Home' })).toHaveAttribute('aria-current', 'page'))
  })

  it('an edit address with Edit Profile off shows the read only line, not the form', async () => {
    setup('/account/players/k1/profile/contact/edit', limited({ canEditProfile: false }))

    expect(await screen.findByTestId('edit-not-allowed')).toHaveTextContent('The details for Aman cannot be changed from this login.')
    expect(screen.queryByTestId('my-player-edit-form')).not.toBeInTheDocument()
  })

  it('a limited own login is told who decides, in the first name of the main contact', async () => {
    const player = limited({ canEditProfile: false, agents: [agent({ linkId: 'c1', name: 'Priya Naidoo', level: 'CONTACT' })] })
    setup('/account/players/k1/profile/contact', player)

    expect(await screen.findByTestId('limited-line')).toHaveTextContent('Priya decides what Aman can change.')
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
  })
})
