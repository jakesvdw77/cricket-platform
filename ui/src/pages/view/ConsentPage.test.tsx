import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../api/axiosConfig'
import ConsentPage, { safeReturnTo } from './ConsentPage'
import { signOut } from '../../auth/signOut'
import { calls, httpError, renderRoutes, routeApi } from '../../test/accountTestUtils'
import type { ApiMock } from '../../test/accountTestUtils'

vi.mock('../../auth/keycloak', () => ({ keycloak: { tokenParsed: { name: 'Priya Naidoo' }, logout: vi.fn() } }))
vi.mock('../../auth/signOut', () => ({ signOut: vi.fn() }))
vi.mock('../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/168: both ticks before Accept, post then carry on, decline signs out and records nothing, never a trap.
const http = api as unknown as ApiMock
const required = {
  personKnown: true,
  required: true,
  document: {
    key: 'terms',
    version: '2026-12',
    title: 'Terms And Waiver',
    bodyMarkdown: 'Please read **this**.',
    checkboxes: [
      { id: 'terms', label: 'I accept the terms and waiver' },
      { id: 'names', label: 'I agree to names being shown' },
    ],
  },
}
const acceptance = { version: '2026-12', acceptedAt: '2026-12-06T10:00:00Z' }

function setup(status: unknown, entry = '/consent?returnTo=%2Faccount%2Fplayers%2Fabc', extra: Record<string, unknown> = {}) {
  routeApi(http, { 'GET /me/consent': status, 'POST /me/consent': acceptance, ...extra })
  renderRoutes(entry, <Route path="/consent" element={<ConsentPage />} />)
}

describe('safeReturnTo', () => {
  it.each([
    ['/account/players/abc?x=1#top', '/account/players/abc?x=1#top'],
    [null, '/post-login'],
    ['', '/post-login'],
    ['https://evil.example.com', '/post-login'],
    ['//evil.example.com', '/post-login'],
    ['/\\evil.example.com', '/post-login'],
    ['/a\\b', '/post-login'],
    ['/consent', '/post-login'],
    ['/consent?returnTo=%2Fx', '/post-login'],
    ['account', '/post-login'],
  ])('%s -> %s', (input, expected) => {
    expect(safeReturnTo(input)).toBe(expected)
  })
})

describe('ConsentPage', () => {
  beforeEach(() => {
    vi.mocked(signOut).mockReset()
    http.post.mockReset()
  })

  it('shows the document title and body, with Accept disabled until both ticks are set', async () => {
    setup(required)
    const user = userEvent.setup()
    expect(await screen.findByRole('heading', { name: 'Terms And Waiver' })).toBeInTheDocument()
    const accept = screen.getByRole('button', { name: 'Accept And Continue' })
    expect(accept).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: /accept the terms/i }))
    expect(accept).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: /names being shown/i }))
    expect(accept).toBeEnabled()
    await user.click(screen.getByRole('checkbox', { name: /accept the terms/i }))
    expect(accept).toBeDisabled()
  })

  it('puts focus on the first tick', async () => {
    setup(required)
    const first = await screen.findByRole('checkbox', { name: /accept the terms/i })
    await waitFor(() => expect(first).toHaveFocus())
  })

  it('posts the acceptance, then goes to returnTo', async () => {
    setup(required)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('checkbox', { name: /accept the terms/i }))
    await user.click(screen.getByRole('checkbox', { name: /names being shown/i }))
    await user.click(screen.getByRole('button', { name: 'Accept And Continue' }))
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/account/players/abc'))
    expect(calls(http.post, '/me/consent')[0][1]).toEqual({ version: '2026-12', termsAccepted: true, nameVisibilityAccepted: true })
  })

  it('goes to /post-login after accepting when returnTo is unsafe', async () => {
    setup(required, '/consent?returnTo=%2F%2Fevil.example.com')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('checkbox', { name: /accept the terms/i }))
    await user.click(screen.getByRole('checkbox', { name: /names being shown/i }))
    await user.click(screen.getByRole('button', { name: 'Accept And Continue' }))
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/post-login'))
  })

  it('shows an error and stays when saving fails', async () => {
    setup(required, undefined, { 'POST /me/consent': httpError(500) })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('checkbox', { name: /accept the terms/i }))
    await user.click(screen.getByRole('checkbox', { name: /names being shown/i }))
    await user.click(screen.getByRole('button', { name: 'Accept And Continue' }))
    expect(await screen.findByText(/could not save your agreement/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Accept And Continue' })).toBeEnabled()
  })

  it('Decline And Sign Out signs out and records nothing', async () => {
    setup(required)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Decline And Sign Out' }))
    expect(signOut).toHaveBeenCalledTimes(1)
    expect(calls(http.post, '/me/consent')).toHaveLength(0)
  })

  it('redirects to returnTo when consent is not required', async () => {
    setup({ personKnown: true, required: false, document: null })
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/account/players/abc'))
  })

  it('redirects instead of trapping when the read fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    setup(httpError(404))
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/account/players/abc'))
  })
})
