import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../api/axiosConfig'
import type { MyInvitation } from '../../api/meApi'
import MyInvitationsPage, { InvitationTile } from './MyInvitationsPage'
import { calls, httpError, renderRoutes, renderWithProviders, routeApi } from '../../test/accountTestUtils'
import type { ApiMock } from '../../test/accountTestUtils'

vi.mock('../../auth/keycloak', () => ({ keycloak: { tokenParsed: { name: 'Priya Naidoo' }, logout: vi.fn() } }))
vi.mock('../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/119 slice 4: accepting an invitation that makes you the main agent asks for a confirm first, inside the tile.
const http = api as unknown as ApiMock
const invitation = (overrides: Partial<MyInvitation> = {}): MyInvitation => ({
  linkId: 'l1',
  playerName: 'Zane Botha',
  clubName: 'Riverside CC',
  invitedByName: 'Sam Smith',
  makeMain: false,
  expiresAt: '2026-11-06T10:00:00Z',
  ...overrides,
})

function setup(invitations: MyInvitation[], extra: Record<string, unknown> = {}) {
  routeApi(http, {
    'GET /me/invitations': invitations,
    'POST /me/links/l1/accept': {},
    'POST /me/links/l1/decline': {},
    'POST /me/activate': { personId: 'p1', personStatus: 'ACTIVE', platformAdmin: false, clubAdminClubIds: [] },
    'GET /me/profiles': [],
    ...extra,
  })
  return renderRoutes('/account/invitations', <Route path="/account/invitations" element={<MyInvitationsPage />} />)
}

beforeEach(() => vi.clearAllMocks())

describe('MyInvitationsPage', () => {
  it('shows who invited you to manage which player, and when it expires', async () => {
    setup([invitation()])

    const tile = await screen.findByTestId('invitation-tile')
    expect(within(tile).getByText('Zane Botha')).toBeInTheDocument()
    expect(within(tile).getByText('Riverside CC · Invited by Sam Smith')).toBeInTheDocument()
    expect(within(tile).getByText(/Expires/)).toBeInTheDocument()
    expect(within(tile).queryByText('You would be the main contact for Zane (parent, guardian or cricket agent)')).not.toBeInTheDocument()
  })

  it('accepts an ordinary invitation straight away', async () => {
    setup([invitation()])

    await userEvent.click(await screen.findByRole('button', { name: 'Accept' }))

    await waitFor(() => expect(calls(http.post, '/me/links/l1/accept')).toHaveLength(1))
  })

  it('declines an invitation', async () => {
    setup([invitation()])

    await userEvent.click(await screen.findByRole('button', { name: 'Decline' }))

    await waitFor(() => expect(calls(http.post, '/me/links/l1/decline')).toHaveLength(1))
    expect(calls(http.post, '/me/links/l1/accept')).toHaveLength(0)
  })

  it('a hand over says it will make you main agent and asks for a confirm before accepting', async () => {
    const user = userEvent.setup()
    setup([invitation({ makeMain: true })])

    expect(await screen.findByText('You would be the main contact for Zane (parent, guardian or cricket agent)')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Accept' }))

    const confirm = screen.getByRole('alert')
    expect(confirm).toHaveTextContent('Accept and become the main contact for Zane Botha?')
    expect(calls(http.post, '/me/links/l1/accept')).toHaveLength(0)

    await user.click(within(confirm).getByRole('button', { name: 'Not now' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(calls(http.post, '/me/links/l1/accept')).toHaveLength(0)

    await user.click(screen.getByRole('button', { name: 'Accept' }))
    await user.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Yes, accept' }))
    await waitFor(() => expect(calls(http.post, '/me/links/l1/accept')).toHaveLength(1))
  })

  it('explains a failure such as an expired invitation', async () => {
    setup([invitation()], { 'POST /me/links/l1/accept': httpError(410) })

    await userEvent.click(await screen.findByRole('button', { name: 'Accept' }))

    expect(await screen.findByText('We could not do that. The invitation may have expired or been cancelled.')).toBeInTheDocument()
  })

  it('shows the empty state and Back to account', async () => {
    setup([])

    expect(await screen.findByText('No invitations waiting.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Back to account' }))
    expect(await screen.findByTestId('location')).toHaveTextContent('/account/options')
  })

  it('shows an error when the invitations cannot be loaded', async () => {
    setup([], { 'GET /me/invitations': httpError(500) })

    expect(await screen.findByText('We could not load your invitations. Please try again later.')).toBeInTheDocument()
  })
  // docs/specs/171: the tile says what the invitation is for, by level, in first names; a contact manages, the own login is the player's own.
  describe('by access level', () => {
    it('a contact invitation is unchanged: manage the player, no level line', async () => {
      setup([invitation({ level: 'CONTACT' })])

      const tile = await screen.findByTestId('invitation-tile')
      expect(tile).not.toHaveTextContent('own login')
      expect(tile).not.toHaveTextContent('Followers see')
    })

    it("a player's own login invitation says it is the own login and not a contact", async () => {
      setup([invitation({ level: 'PLAYER' })])

      const tile = await screen.findByTestId('invitation-tile')
      expect(within(tile).getByText("This is Zane's own login, not a contact")).toBeInTheDocument()
      expect(within(tile).queryByText(/main contact for/)).not.toBeInTheDocument()
    })

    it('a follower invitation says stats and results only, and never mentions managing', async () => {
      setup([invitation({ level: 'FOLLOWER', clubName: 'Riverside CC' })])

      const tile = await screen.findByTestId('invitation-tile')
      expect(within(tile).getByText('Followers see stats and results only.')).toBeInTheDocument()
      expect(tile).not.toHaveTextContent('own login')
    })

    it.each([
      ['FOLLOWER', 'Sam Smith invited you to follow Zane Botha'],
      ['PLAYER', "Sam Smith invited you to use Zane Botha's own login at Riverside CC"],
      ['CONTACT', 'Sam Smith invited you to manage Zane Botha at Riverside CC'],
    ] as const)('the prominent tile for %s reads as one sentence', (level, sentence) => {
      routeApi(http, {})
      renderWithProviders(<InvitationTile invitation={invitation({ level })} prominent />)

      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(sentence)
    })
  })
})
