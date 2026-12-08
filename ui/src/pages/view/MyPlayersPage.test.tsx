import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../api/axiosConfig'
import type { MyInvitation, MyLinkRequest } from '../../api/meApi'
import type { MyPlayerSummary } from '../../api/myPlayersApi'
import MyPlayersPage from './MyPlayersPage'
import { calls, httpError, renderRoutes, routeApi } from '../../test/accountTestUtils'
import type { ApiMock } from '../../test/accountTestUtils'

vi.mock('../../auth/keycloak', () => ({ keycloak: { tokenParsed: { name: 'Priya Naidoo' }, logout: vi.fn() } }))
vi.mock('../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/119 3C and slice 4: /account is the picker; one player skips it unless an invitation is waiting.
const http = api as unknown as ApiMock
const player = (overrides: Partial<MyPlayerSummary> = {}): MyPlayerSummary => ({
  key: 'k1',
  firstName: 'Priya',
  lastName: 'Naidoo',
  photoUrl: null,
  clubId: 'c1',
  clubName: 'Riverside CC',
  groupLabel: 'Seniors',
  self: true,
  main: true,
  ...overrides,
})
const AMAN = player({ key: 'k2', firstName: 'Aman', lastName: 'Naidoo', self: false })
const invitation = (overrides: Partial<MyInvitation> = {}): MyInvitation => ({ linkId: 'l1', playerName: 'Zane Botha', clubName: 'Riverside CC', invitedByName: 'Sam Smith', makeMain: false, expiresAt: '2026-11-06T10:00:00Z', ...overrides })
const request = (overrides: Partial<MyLinkRequest>): MyLinkRequest => ({ id: 'r1', clubName: 'Riverside CC', playerName: 'Yusuf Khan', status: 'PENDING', createdAt: '2026-10-01T10:00:00Z', ...overrides })

function setup(players: MyPlayerSummary[] | Error, extra: Record<string, unknown> = {}, entry = '/account') {
  routeApi(http, {
    'GET /me/players': players,
    'GET /me/link-requests': [],
    'GET /me/invitations': [],
    'POST /me/activate': { personId: 'p1', personStatus: 'ACTIVE', platformAdmin: false, clubAdminClubIds: [] },
    'GET /me/profiles': [],
    ...extra,
  })
  return renderRoutes(
    entry,
    <>
      <Route path="/account" element={<MyPlayersPage />} />
      <Route path="/account/players/:key" element={<div>Hub of player</div>} />
    </>,
  )
}

beforeEach(() => vi.clearAllMocks())

describe('MyPlayersPage', () => {
  it('lists one tile per player in the order given (own record first) with a You chip on the own record', async () => {
    setup([player(), AMAN])

    const list = await screen.findByRole('list', { name: 'Player Hub' })
    const all = within(list).getAllByRole('button')
    expect(all.at(-1)).toHaveTextContent('Link more players')
    const tiles = all.slice(0, -1)
    expect(tiles.map((tile) => tile.getAttribute('aria-label'))).toEqual(['Priya Naidoo', 'Aman Naidoo'])
    expect(within(tiles[0]).getByText('You')).toBeInTheDocument()
    expect(within(tiles[1]).queryByText('You')).not.toBeInTheDocument()
  })

  it('opens that player\'s hub when a tile is chosen', async () => {
    setup([player(), AMAN])

    await userEvent.click(await screen.findByRole('button', { name: 'Aman Naidoo' }))

    expect(await screen.findByText('Hub of player')).toBeInTheDocument()
  })

  it('skips the picker for a single player', async () => {
    setup([AMAN])

    expect(await screen.findByText('Hub of player')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Player Hub' })).not.toBeInTheDocument()
  })

  it('keeps the picker for a single player when an invitation is waiting, with the invitation card', async () => {
    setup([AMAN], { 'GET /me/invitations': [invitation()] })

    expect(await screen.findByRole('heading', { name: 'Sam Smith invited you to manage Zane Botha at Riverside CC' })).toBeInTheDocument()
    expect(screen.queryByText('Hub of player')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Aman Naidoo' })).toBeInTheDocument()
  })

  it('shows a card for each invitation and accepting one refreshes the list', async () => {
    setup([player(), AMAN], { 'GET /me/invitations': [invitation(), invitation({ linkId: 'l2' })], 'POST /me/links/l1/accept': {} })

    expect(await screen.findAllByTestId('invitation-tile')).toHaveLength(2)
    await userEvent.click(screen.getAllByRole('button', { name: 'Accept' })[0])
    await waitFor(() => expect(calls(http.post, '/me/links/l1/accept')).toHaveLength(1))
  })

  it('shows the sentence and the expiry in the invitation card', async () => {
    setup([player(), AMAN], { 'GET /me/invitations': [invitation()] })
    const tile = await screen.findByTestId('invitation-tile')
    expect(within(tile).getByRole('heading', { name: 'Sam Smith invited you to manage Zane Botha at Riverside CC' })).toBeInTheDocument()
    expect(within(tile).getByText(/Expires/)).toBeInTheDocument()
    expect(within(tile).getByRole('button', { name: 'Accept' })).toBeInTheDocument()
    expect(within(tile).getByRole('button', { name: 'Decline' })).toBeInTheDocument()
  })

  it('declines an invitation from the card', async () => {
    setup([player(), AMAN], { 'GET /me/invitations': [invitation()], 'POST /me/links/l1/decline': {} })

    await userEvent.click(await screen.findByRole('button', { name: 'Decline' }))

    await waitFor(() => expect(calls(http.post, '/me/links/l1/decline')).toHaveLength(1))
    expect(calls(http.post, '/me/links/l1/accept')).toHaveLength(0)
  })

  it('asks to confirm first when accepting would make the person the main contact', async () => {
    setup([player(), AMAN], { 'GET /me/invitations': [invitation({ makeMain: true })], 'POST /me/links/l1/accept': {} })

    await userEvent.click(await screen.findByRole('button', { name: 'Accept' }))
    expect(calls(http.post, '/me/links/l1/accept')).toHaveLength(0)
    await userEvent.click(await screen.findByRole('button', { name: 'Yes, accept' }))

    await waitFor(() => expect(calls(http.post, '/me/links/l1/accept')).toHaveLength(1))
  })

  it('refetches the invitations and players after accepting, so the card goes and the new player appears', async () => {
    let accepted = false
    setup([], {
      'GET /me/players': () => (accepted ? [player(), AMAN] : []),
      'GET /me/invitations': () => (accepted ? [] : [invitation()]),
      'POST /me/links/l1/accept': () => {
        accepted = true
        return {}
      },
    })

    await userEvent.click(await screen.findByRole('button', { name: 'Accept' }))

    await waitFor(() => expect(screen.queryByTestId('invitation-tile')).not.toBeInTheDocument())
    expect(await screen.findByRole('button', { name: 'Aman Naidoo' })).toBeInTheDocument()
  })

  it('sends "I Am A Player" to /welcome?as=player', async () => {
    setup([])

    await userEvent.click(await screen.findByRole('button', { name: 'I Am A Player' }))

    expect(await screen.findByTestId('location')).toHaveTextContent('/welcome?as=player')
  })

  it('keeps the Link more players tile once there are players, and it goes to /welcome', async () => {
    setup([player(), AMAN])

    await userEvent.click(await screen.findByRole('button', { name: /Link more players/ }))

    expect(await screen.findByTestId('location')).toHaveTextContent('/welcome')
    expect(screen.queryByRole('button', { name: 'I Am A Player' })).not.toBeInTheDocument()
  })

  it('shows only the invitation card, no choices, for an empty Hub with an invitation waiting', async () => {
    setup([], { 'GET /me/invitations': [invitation()] })

    expect(await screen.findByRole('heading', { name: 'Sam Smith invited you to manage Zane Botha at Riverside CC' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'I Am A Player' })).not.toBeInTheDocument()
    expect(screen.queryByText('No players yet')).not.toBeInTheDocument()
  })

  it('has no invitation card without invitations', async () => {
    setup([player(), AMAN])

    await screen.findByRole('list', { name: 'Player Hub' })
    expect(screen.queryByTestId('invitation-tile')).not.toBeInTheDocument()
  })

  it('goes straight to a hub from the older ?player= link when that player is the person\'s', async () => {
    setup([player(), AMAN], {}, '/account?player=k2')

    expect(await screen.findByText('Hub of player')).toBeInTheDocument()
  })

  it('shows only Waiting and Declined requests, with the club name on a waiting one', async () => {
    setup([player(), AMAN], {
      'GET /me/link-requests': [
        request({ id: 'r1', status: 'PENDING' }),
        request({ id: 'r2', status: 'DECLINED', playerName: 'Declined Dan', decisionNote: 'Not a member' }),
        request({ id: 'r3', status: 'APPROVED', playerName: 'Approved Ann' }),
        request({ id: 'r4', status: 'CANCELLED', playerName: 'Cancelled Cal' }),
      ],
    })

    const section = await screen.findByTestId('my-requests')
    expect(within(section).getByText('Waiting for Riverside CC')).toBeInTheDocument()
    expect(within(section).getByText('Declined')).toBeInTheDocument()
    expect(within(section).getByText('Note from the club: Not a member')).toBeInTheDocument()
    expect(within(section).queryByText('Approved Ann')).not.toBeInTheDocument()
    expect(within(section).queryByText('Cancelled Cal')).not.toBeInTheDocument()
    expect(within(section).queryByText('Accepted')).not.toBeInTheDocument()
  })

  it('hides the requests section when none is waiting or declined', async () => {
    setup([player(), AMAN], { 'GET /me/link-requests': [request({ status: 'APPROVED' })] })

    await screen.findByRole('list', { name: 'Player Hub' })
    expect(screen.queryByTestId('my-requests')).not.toBeInTheDocument()
  })

  it('shows the empty state with the two choices, which go to /welcome', async () => {
    setup([])

    expect(await screen.findByText('No players yet')).toBeInTheDocument()
    expect(screen.getByText('The club approves every link, and it can take a little while.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'I Am A Parent, Guardian Or Cricket Agent' }))
    expect(await screen.findByTestId('location')).toHaveTextContent('/welcome?as=parent')
  })

  it('shows an error when the players cannot be loaded', async () => {
    setup(httpError(500))

    expect(await screen.findByText('Something went wrong loading your players. Please try again later.')).toBeInTheDocument()
    expect(screen.queryByTestId('link-more-players')).not.toBeInTheDocument()
  })
})
