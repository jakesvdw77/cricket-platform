import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import FollowingPage from './FollowingPage'
import { FollowingList } from './FollowingList'
import { calls, clearViewport, httpError, renderRoutes, routeApi, setPhone } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'
import { makeMyStats } from '../../../test/statsFixtures'
import { battingRow, makeResultList, makeResultSummary } from '../../../test/hubResultFixtures'
import { makeResultFilters } from '../../../test/statsFixtures'

vi.mock('../../../auth/keycloak', () => ({ keycloak: { tokenParsed: { name: 'Gran Smith' }, logout: vi.fn() } }))
vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/171 slice 2B: the Following list, and a followed player's read-only Stats and Results through the PlayerSource provider.
vi.setConfig({ testTimeout: 30000 })
const http = api as unknown as ApiMock
const ONE_CLUB = [{ clubId: 'c9', name: 'Hillcrest CC' }]
const ZARA = { linkId: 'l1', firstName: 'Zara', lastName: 'Khan', clubs: ONE_CLUB }
const TWO_CLUBS = { linkId: 'l2', firstName: 'Omar', lastName: 'Ali', clubs: [...ONE_CLUB, { clubId: 'c8', name: 'Riverside CC' }] }

const routes = (list: unknown[] = [ZARA, TWO_CLUBS], extra: Record<string, unknown> = {}) => ({
  'GET /me/following': list,
  'GET /me/following/l1/stats': makeMyStats(),
  'GET /me/following/l2/stats': makeMyStats(),
  'GET /me/following/l1/results': makeResultList([battingRow({ matchId: 'm1', opponentName: 'Rovers' })]),
  'GET /me/following/l1/results/summary': makeResultSummary({ matches: 1 }),
  'GET /me/following/l1/results/filters': makeResultFilters(),
  'GET /me/following/l2/results': makeResultList([]),
  'GET /me/following/l2/results/summary': makeResultSummary({ matches: 0 }),
  'GET /me/following/l2/results/filters': makeResultFilters(),
  'GET /me/following/l1': {},
  'DELETE /me/following/l1': {},
  ...extra,
})

function renderArea(entry: string, extra: Record<string, unknown> = {}, list?: unknown[]) {
  routeApi(http, routes(list, extra))
  return renderRoutes(entry, <Route path="/account/following/*" element={<FollowingPage />} />)
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  setPhone(false)
})
afterEach(clearViewport)

describe('Following list', () => {
  it('lists each followed player with their clubs, and nothing about contacts or medical details', async () => {
    renderArea('/account/following')

    const list = await screen.findByTestId('following-list')
    expect(within(list).getByRole('button', { name: 'Open Zara Khan' })).toHaveTextContent('Hillcrest CC')
    expect(within(list).getByRole('button', { name: 'Open Omar Ali' })).toHaveTextContent('Hillcrest CC · Riverside CC')
    expect(screen.getByText('Following a player does not give access to anything else about them.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Back to Account' })).toBeInTheDocument()
  })

  it('explains how to start when nobody is followed yet', async () => {
    renderArea('/account/following', {}, [])

    const empty = await screen.findByTestId('following-empty')
    expect(empty).toHaveTextContent('Not following anyone yet')
    expect(empty).toHaveTextContent('You are not following anyone yet. Ask the main contact of a player to send you an invite link.')
    expect(screen.queryByTestId('following-list')).not.toBeInTheDocument()
  })

  it('shows an error line when the list cannot be read', async () => {
    renderArea('/account/following', { 'GET /me/following': httpError(500) })

    expect(await screen.findByText('We could not load the players you follow. Please try again later.')).toBeInTheDocument()
  })

  it('opening a player goes to their Stats, carrying a safe returnTo and dropping an unsafe one', async () => {
    const user = userEvent.setup()
    routeApi(http, routes())
    renderRoutes(
      '/start',
      <>
        <Route path="/start" element={<FollowingList returnTo="/account/players/k1/following/following" />} />
        <Route path="/start2" element={<FollowingList returnTo="https://evil.example.com" />} />
      </>,
    )
    await user.click(await screen.findByRole('button', { name: 'Open Zara Khan' }))
    expect(await screen.findByTestId('location')).toHaveTextContent('/account/following/l1/stats?returnTo=%2Faccount%2Fplayers%2Fk1%2Ffollowing%2Ffollowing')
  })

  it('Stop Following asks first, then deletes the follow; Cancel keeps it', async () => {
    const user = userEvent.setup()
    renderArea('/account/following')

    await user.click(await screen.findByRole('button', { name: 'More actions for Zara' }))
    await user.click(screen.getByRole('menuitem', { name: 'Stop Following' }))
    let dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Stop Following?')).toBeInTheDocument()
    expect(dialog).toHaveTextContent('Zara will no longer appear in your Following list.')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls(http.delete, '/me/following/l1')).toHaveLength(0)

    await user.click(screen.getByRole('button', { name: 'More actions for Zara' }))
    await user.click(screen.getByRole('menuitem', { name: 'Stop Following' }))
    dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Stop Following' }))
    await waitFor(() => expect(calls(http.delete, '/me/following/l1')).toHaveLength(1))
  })

  it('an unknown follow goes back to the list', async () => {
    renderArea('/account/following/nope/stats')

    expect(await screen.findByTestId('following-list')).toBeInTheDocument()
  })
})

describe('A followed player', () => {
  it('reads Stats from /me/following/{linkId}/stats with the club, and offers only Stats and Results', async () => {
    renderArea('/account/following/l1/stats')

    expect(await screen.findByTestId('hub-stats-grid', {}, { timeout: 10000 })).toBeInTheDocument()
    expect(calls(http.get, '/me/following/l1/stats')[0][1]).toMatchObject({ params: expect.objectContaining({ clubId: 'c9' }) })
    expect(calls(http.get, '/me/players/l1/stats')).toHaveLength(0)
    expect(screen.getByRole('heading', { name: /Zara Khan/ })).toHaveTextContent('Zara Khan · Hillcrest CC')
    const switcher = screen.getByRole('group', { name: 'What to show' })
    expect(within(switcher).getAllByRole('button').map((button) => button.textContent)).toEqual(['Stats', 'Results'])
    // A follower is never offered a contact, schedule, availability, profile or notifications read.
    expect(http.get.mock.calls.map((call) => String(call[0])).filter((url) => /^\/me\/players\//.test(url))).toEqual([])
    expect(screen.getByRole('button', { name: 'Back to Following' })).toBeInTheDocument()
  })

  it('Results reads /me/following/{linkId}/results and the switch moves between the two areas', async () => {
    const user = userEvent.setup()
    renderArea('/account/following/l1/stats')
    await screen.findByTestId('hub-stats-grid', {}, { timeout: 10000 })

    await user.click(screen.getByRole('button', { name: 'Results' }))

    expect(await screen.findByTestId('hub-result-latest')).toBeInTheDocument()
    expect(calls(http.get, '/me/following/l1/results').length).toBeGreaterThan(0)
    expect(calls(http.get, '/me/players/l1/results')).toHaveLength(0)
    expect(screen.getByTestId('hub-result-latest').closest('[data-testid="following-player-page"]')).not.toBeNull()
  })

  it('shows no club picker for one club, and a picker for more than one that switches the club on every read', async () => {
    const user = userEvent.setup()
    const first = renderArea('/account/following/l1/stats')
    await screen.findByTestId('hub-stats-grid', {}, { timeout: 10000 })
    expect(screen.queryByRole('group', { name: 'Club' })).not.toBeInTheDocument()
    first.unmount()

    renderArea('/account/following/l2/stats')
    await screen.findByTestId('hub-stats-grid', {}, { timeout: 10000 })
    const picker = screen.getByRole('group', { name: 'Club' })
    expect(within(picker).getAllByRole('button').map((button) => button.textContent)).toEqual(['Hillcrest CC', 'Riverside CC'])
    expect(calls(http.get, '/me/following/l2/stats').at(-1)?.[1]).toMatchObject({ params: expect.objectContaining({ clubId: 'c9' }) })

    await user.click(within(picker).getByRole('button', { name: 'Riverside CC' }))
    await waitFor(() => expect(calls(http.get, '/me/following/l2/stats').at(-1)?.[1]).toMatchObject({ params: expect.objectContaining({ clubId: 'c8' }) }))
  })

  it('the footer Back goes to the list, or to a safe returnTo, and ignores an external one', async () => {
    const user = userEvent.setup()
    const safe = renderArea('/account/following/l1/stats?returnTo=%2Faccount%2Fplayers%2Fk1%2Ffollowing%2Ffollowing')
    await screen.findByTestId('hub-stats-grid', {}, { timeout: 10000 })
    await user.click(screen.getByRole('button', { name: 'Back to Following' }))
    expect(await screen.findByTestId('location')).toHaveTextContent('/account/players/k1/following/following')
    safe.unmount()

    renderArea('/account/following/l1/stats?returnTo=https%3A%2F%2Fevil.example.com')
    await screen.findByTestId('hub-stats-grid', {}, { timeout: 10000 })
    await user.click(screen.getByRole('button', { name: 'Back to Following' }))
    expect(await screen.findByTestId('following-list')).toBeInTheDocument()
  })

  it('a result page goes Back to Results, or Back to Player Stats when opened from the stats', async () => {
    const first = renderArea('/account/following/l1/results/m1?season=s1')
    expect(await screen.findByRole('button', { name: 'Back to Results' })).toBeInTheDocument()
    first.unmount()

    renderArea('/account/following/l1/results/m1?origin=stats')
    const backs = await screen.findAllByRole('button', { name: 'Back to Player Stats' })
    expect(backs.length).toBeGreaterThan(0)
  })

  it('shows no player data when the follow read fails', async () => {
    renderArea('/account/following/l1/stats', { 'GET /me/following': httpError(500) })

    expect(await screen.findByText('We could not load this player. Please try again later.')).toBeInTheDocument()
  })
})
