import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import FollowInvitePage from './FollowInvitePage'
import { PENDING_FOLLOW_KEY } from '../../../utils/pendingFollow'
import { calls, httpError, renderRoutes, routeApi } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'

const auth = vi.hoisted(() => ({ authenticated: false, settled: true }))
vi.mock('../../../auth/keycloak', () => ({ keycloak: { get authenticated() { return auth.authenticated }, tokenParsed: { name: 'Gran Smith' }, logout: vi.fn() } }))
vi.mock('../../../auth/sessionExpiry', () => ({ useKeycloakSettled: () => auth.settled }))
vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/171 slice 2B: /follow/:token. Signed out it keeps the token and offers Log In or Create An Account; signed in it previews the
// player and Follow accepts. A made-up, used, expired or cancelled link is one neutral line. No Thanks only leaves.
vi.setConfig({ testTimeout: 20000 })
const http = api as unknown as ApiMock
const PREVIEW = '/me/follow-invites/tok123'
const ACCEPT = `${PREVIEW}/accept`
const DECLINE = `${PREVIEW}/decline`

const renderLink = (routes: Record<string, unknown> = {}) => {
  routeApi(http, {
    [`GET ${PREVIEW}`]: { firstName: 'Zara', clubNames: ['Hillcrest CC'] },
    'POST /me/register': {},
    [`POST ${ACCEPT}`]: { linkId: 'l7', firstName: 'Zara', lastName: 'Khan', clubs: [{ clubId: 'c9', name: 'Hillcrest CC' }] },
    [`POST ${DECLINE}`]: {},
    ...routes,
  })
  return renderRoutes('/follow/tok123', <Route path="/follow/:token" element={<FollowInvitePage />} />)
}

beforeEach(() => {
  vi.clearAllMocks()
  window.sessionStorage.clear()
  auth.authenticated = false
  auth.settled = true
})

describe('FollowInvitePage signed out', () => {
  it('keeps the token for this tab, reads nothing, and offers Log In and Create An Account', async () => {
    const user = userEvent.setup()
    const view = renderLink()

    expect(await screen.findByTestId('follow-invite-signed-out')).toHaveTextContent('Followers see stats and results only.')
    expect(window.sessionStorage.getItem(PENDING_FOLLOW_KEY)).toBe('tok123')
    expect(window.localStorage.getItem(PENDING_FOLLOW_KEY)).toBeNull()
    expect(calls(http.get, PREVIEW)).toHaveLength(0)
    expect(screen.queryByText('Zara')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Log In' }))
    expect(await screen.findByTestId('location')).toHaveTextContent('/login')
    view.unmount()

    renderLink()
    await user.click(await screen.findByRole('button', { name: 'Create An Account' }))
    expect(await screen.findByTestId('location')).toHaveTextContent('/register')
  })

  it('shows a loading card until Keycloak has settled', () => {
    auth.settled = false
    renderLink()

    expect(screen.getByTestId('follow-invite-loading')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log In' })).not.toBeInTheDocument()
  })
})

describe('FollowInvitePage signed in', () => {
  beforeEach(() => {
    auth.authenticated = true
  })

  it('previews the first name and clubs only, then Follow registers, accepts, clears the token and opens the followed player', async () => {
    const user = userEvent.setup()
    window.sessionStorage.setItem(PENDING_FOLLOW_KEY, 'tok123')
    renderLink()

    expect(await screen.findByRole('heading', { name: 'Follow Zara at Hillcrest CC?' })).toBeInTheDocument()
    expect(screen.getByText('Followers see stats and results only.')).toBeInTheDocument()
    expect(calls(http.post, ACCEPT)).toHaveLength(0)

    await user.click(screen.getByRole('button', { name: 'Follow' }))

    await waitFor(() => expect(calls(http.post, ACCEPT)).toHaveLength(1))
    // Registering (idempotent) comes first, so a brand-new account has a Person.
    const order = http.post.mock.calls.map((call) => String(call[0]))
    expect(order.indexOf('/me/register')).toBeGreaterThanOrEqual(0)
    expect(order.indexOf('/me/register')).toBeLessThan(order.indexOf(ACCEPT))
    expect(await screen.findByTestId('location')).toHaveTextContent('/account/following/l7')
    expect(window.sessionStorage.getItem(PENDING_FOLLOW_KEY)).toBeNull()
  })

  it('joins several club names with "and"', async () => {
    renderLink({ [`GET ${PREVIEW}`]: { firstName: 'Zara', clubNames: ['Hillcrest CC', 'Riverside CC', 'Eagles CC'] } })

    expect(await screen.findByRole('heading', { name: 'Follow Zara at Hillcrest CC, Riverside CC and Eagles CC?' })).toBeInTheDocument()
  })

  it('No Thanks only leaves: it never calls decline or accept, and clears the token', async () => {
    const user = userEvent.setup()
    window.sessionStorage.setItem(PENDING_FOLLOW_KEY, 'tok123')
    renderLink()

    await user.click(await screen.findByRole('button', { name: 'No Thanks' }))

    expect(await screen.findByTestId('location')).toHaveTextContent('/account')
    expect(calls(http.post, DECLINE)).toHaveLength(0)
    expect(calls(http.post, ACCEPT)).toHaveLength(0)
    expect(window.sessionStorage.getItem(PENDING_FOLLOW_KEY)).toBeNull()
  })

  it('a 404 shows the one neutral line, clears the token and offers nothing to accept', async () => {
    window.sessionStorage.setItem(PENDING_FOLLOW_KEY, 'tok123')
    renderLink({ [`GET ${PREVIEW}`]: httpError(404) })

    const card = await screen.findByTestId('follow-invite-invalid')
    expect(card).toHaveTextContent('This link is no longer valid. Ask the main contact for a new one.')
    expect(screen.queryByRole('button', { name: 'Follow' })).not.toBeInTheDocument()
    await waitFor(() => expect(window.sessionStorage.getItem(PENDING_FOLLOW_KEY)).toBeNull())
  })

  it('a link used by someone else between preview and Follow ends on the same neutral line', async () => {
    const user = userEvent.setup()
    renderLink({ [`POST ${ACCEPT}`]: httpError(404) })

    await user.click(await screen.findByRole('button', { name: 'Follow' }))

    expect(await screen.findByTestId('follow-invite-invalid')).toBeInTheDocument()
  })

  it.each([
    [403, { code: 'EMAIL_NOT_VERIFIED' }, 'Please verify your email address first.'],
    [400, undefined, "This is Zara's own record, so there is nothing to follow."],
    [409, undefined, 'You are already connected to Zara.'],
    [500, undefined, 'We could not do that. Please try again.'],
  ])('accepting fails with %i: the card stays and says why', async (status, body, text) => {
    const user = userEvent.setup()
    renderLink({ [`POST ${ACCEPT}`]: httpError(status, body) })

    await user.click(await screen.findByRole('button', { name: 'Follow' }))

    expect(await screen.findByText(new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Follow' })).toBeEnabled()
  })

  it('a failed preview that is not a 404 offers Retry that reads again', async () => {
    const user = userEvent.setup()
    let fail = true
    renderLink({ [`GET ${PREVIEW}`]: () => (fail ? httpError(500) : { firstName: 'Zara', clubNames: ['Hillcrest CC'] }) })

    expect(await screen.findByText('We could not open this link. Please try again.')).toBeInTheDocument()
    fail = false
    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByRole('heading', { name: 'Follow Zara at Hillcrest CC?' })).toBeInTheDocument()
  })
})
