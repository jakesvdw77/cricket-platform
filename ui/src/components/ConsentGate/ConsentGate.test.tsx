import { act, screen, waitFor } from '@testing-library/react'
import { Route } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../api/axiosConfig'
import { ConsentGate } from './ConsentGate'
import { keycloak } from '../../auth/keycloak'
import { consentKeys } from '../../api/consentApi'
import { httpError, newQueryClient, renderRoutes, routeApi } from '../../test/accountTestUtils'
import type { ApiMock } from '../../test/accountTestUtils'

const settled = vi.hoisted(() => ({ value: true }))
vi.mock('../../auth/keycloak', () => ({ keycloak: { authenticated: true } }))
vi.mock('../../auth/sessionExpiry', () => ({ useKeycloakSettled: () => settled.value }))
vi.mock('../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/168: the gate around the signed-in route groups. Public routes simply sit outside it in App.tsx.
const http = api as unknown as ApiMock
const required = { personKnown: true, required: true, document: { key: 'terms', version: '1', title: 'T', bodyMarkdown: 'x', checkboxes: [{ id: 'a', label: 'a' }] } }
const routes = (
  <>
    <Route element={<ConsentGate />}>
      <Route path="/account" element={<div>Account Page</div>} />
    </Route>
    <Route path="/poll" element={<div>Public Poll</div>} />
  </>
)

describe('ConsentGate', () => {
  beforeEach(() => {
    settled.value = true
    ;(keycloak as { authenticated: boolean }).authenticated = true
    http.get.mockReset()
  })

  it('leaves a signed-out visitor alone and asks nothing', async () => {
    ;(keycloak as { authenticated: boolean }).authenticated = false
    routeApi(http, { 'GET /me/consent': required })
    renderRoutes('/account', routes)
    expect(await screen.findByText('Account Page')).toBeInTheDocument()
    expect(http.get).not.toHaveBeenCalled()
  })

  it('shows the content while Keycloak has not settled', async () => {
    settled.value = false
    routeApi(http, { 'GET /me/consent': required })
    renderRoutes('/account', routes)
    expect(await screen.findByText('Account Page')).toBeInTheDocument()
    expect(http.get).not.toHaveBeenCalled()
  })

  it('shows a loader while the read is pending', () => {
    http.get.mockReturnValue(new Promise(() => {}))
    renderRoutes('/account', routes)
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.queryByText('Account Page')).not.toBeInTheDocument()
  })

  it('redirects to /consent with the full path, search and hash as returnTo when required', async () => {
    routeApi(http, { 'GET /me/consent': required })
    renderRoutes('/account?tab=2#top', routes)
    await waitFor(() => expect(screen.getByTestId('location')).toBeInTheDocument())
    expect(screen.getByTestId('location')).toHaveTextContent(`/consent?returnTo=${encodeURIComponent('/account?tab=2#top')}`)
    expect(screen.queryByText('Account Page')).not.toBeInTheDocument()
  })

  it('renders the children when consent is not required', async () => {
    routeApi(http, { 'GET /me/consent': { personKnown: true, required: false, document: null } })
    renderRoutes('/account', routes)
    expect(await screen.findByText('Account Page')).toBeInTheDocument()
  })

  it('treats a failed read as not required', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    routeApi(http, { 'GET /me/consent': httpError(404) })
    renderRoutes('/account', routes)
    expect(await screen.findByText('Account Page')).toBeInTheDocument()
  })

  it('no person at first read, person exists on the next read -> redirects to /consent', async () => {
    let reads = 0
    routeApi(http, { 'GET /me/consent': () => (reads++ === 0 ? { personKnown: false, required: false, document: null } : required) })
    const client = newQueryClient()
    renderRoutes('/account', routes, client)
    expect(await screen.findByText('Account Page')).toBeInTheDocument()
    // PostLoginRedirect invalidates the key once activation has created the person.
    await act(async () => {
      await client.invalidateQueries({ queryKey: consentKeys.all })
    })
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/consent?returnTo=%2Faccount'))
    expect(reads).toBe(2)
  })

  it('does not touch a public route outside the gate', async () => {
    routeApi(http, { 'GET /me/consent': required })
    renderRoutes('/poll', routes)
    expect(await screen.findByText('Public Poll')).toBeInTheDocument()
    expect(http.get).not.toHaveBeenCalled()
  })
})
