import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import { HubNotification } from './HubNotification'
import { calls, httpError, newQueryClient, routeApi } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'
import { message } from '../../../test/homeFixtures'
import { listPath } from './notificationPath'
import { hubBack } from './hubNav'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/161, Hub: the message page. Plain text with line breaks, read once on opening, a 404 reads "not available", Back returns to the list.
const http = api as unknown as ApiMock
const ONE = '/me/players/k1/messages/m1'

function renderMessage(routes: Record<string, unknown>, strict = false) {
  routeApi(http, { [`POST ${ONE}/read`]: undefined, [`GET /me/players/k1/messages/summary`]: { unreadCount: 0 }, ...routes })
  const tree = (
    <QueryClientProvider client={newQueryClient()}>
      <MemoryRouter>
        <HubNotification playerKey="k1" messageId="m1" />
      </MemoryRouter>
    </QueryClientProvider>
  )
  return render(strict ? <StrictMode>{tree}</StrictMode> : tree)
}

beforeEach(() => vi.clearAllMocks())

describe('HubNotification', () => {
  it('shows the subject as the title, the date and audience, and the full text with its line breaks', async () => {
    renderMessage({ [`GET ${ONE}`]: message({ body: 'Line one\nLine two\n\nLine four' }) })
    expect(await screen.findByRole('heading', { name: 'Nets moved to Thursday' })).toBeInTheDocument()
    expect(screen.getByTestId('hub-notification-meta')).toHaveTextContent('Under 14')
    const body = screen.getByTestId('notification-body')
    expect(body.textContent).toBe('Line one\nLine two\n\nLine four')
    expect(body).toHaveStyle({ whiteSpace: 'pre-wrap' })
  })

  it('shows markup in the text as plain text, never as HTML or a link', async () => {
    renderMessage({ [`GET ${ONE}`]: message({ body: '<b>bold</b> see https://example.com' }) })
    const body = await screen.findByTestId('notification-body')
    expect(body.textContent).toBe('<b>bold</b> see https://example.com')
    expect(body.querySelector('b, a')).toBeNull()
  })

  it('marks an unread message read once on load, even with strict mode double effects', async () => {
    renderMessage({ [`GET ${ONE}`]: message({ read: false }) }, true)
    await screen.findByTestId('hub-notification')
    await waitFor(() => expect(calls(http.post, `${ONE}/read`)).toHaveLength(1))
    // Give a late duplicate a chance to show up.
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(calls(http.post, `${ONE}/read`)).toHaveLength(1)
  })

  it('does not post a read for a message that is already read', async () => {
    renderMessage({ [`GET ${ONE}`]: message({ read: true }) })
    await screen.findByTestId('hub-notification')
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(http.post).not.toHaveBeenCalled()
  })

  it('shows "This message is not available" for a 404, without marking anything', async () => {
    renderMessage({ [`GET ${ONE}`]: httpError(404) })
    expect(await screen.findByTestId('hub-notification-missing')).toHaveTextContent('This message is not available')
    expect(http.post).not.toHaveBeenCalled()
  })

  it('shows a retryable error for any other failure', async () => {
    renderMessage({ [`GET ${ONE}`]: httpError(500) })
    expect(await screen.findByText('The message could not be loaded. Please try again.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
    expect(screen.queryByTestId('hub-notification-missing')).not.toBeInTheDocument()
  })

  it('shows a loading state first', () => {
    renderMessage({ [`GET ${ONE}`]: () => new Promise(() => undefined) })
    expect(screen.getByTestId('hub-notification-loading')).toHaveAttribute('aria-busy', 'true')
  })
})

// The page's Back is owned by the Hub footer (hubBack); this pins the target the message page hands it.
describe('HubNotification Back target', () => {
  const base = { playerKey: 'k1', many: true, section: 'notifications' }

  it('returns to Recent or History with the same page and search, on every layout', () => {
    for (const layout of ['phone', 'wide'] as const) {
      expect(hubBack({ ...base, layout, item: 'recent', view: 'm1', listPage: '2' })).toEqual({ label: 'Back to Recent', target: listPath('k1', 'recent', '2', undefined) })
      expect(hubBack({ ...base, layout, item: 'history', view: 'm1', listPage: '3', listQ: 'nets' })).toEqual({ label: 'Back to History', target: '/account/players/k1/notifications/history?page=3&q=nets' })
    }
  })
})
