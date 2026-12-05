import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import { httpError, renderRoutes, routeApi } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'
import { scSummary } from '../../../test/scorerFixtures'
import { tmQueryClient } from '../../../test/teamManagerFixtures'
import { expectNoContactSurface } from '../../../test/noContactSurface'
import ScorerMatchesPage from './ScorerMatchesPage'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/165 (My Matches): grouped Today, Upcoming and Recent; empty, error and loading states.
const http = api as unknown as ApiMock

function renderPage(data: unknown) {
  routeApi(http, { 'GET /me/scorer/matches': data })
  return renderRoutes('/account/scorer', <Route path="/account/scorer" element={<ScorerMatchesPage />} />, tmQueryClient())
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 7, 12, 0, 0))
})
afterEach(() => vi.useRealTimers())

describe('ScorerMatchesPage', () => {
  it('groups the matches Today, Upcoming and Recent, each in its own section', async () => {
    renderPage([
      scSummary({ matchId: 'a', date: '2026-11-07', time: '14:00' }),
      scSummary({ matchId: 'b', date: '2026-11-14' }),
      scSummary({ matchId: 'c', date: '2026-11-05', phase: 'RECENT' }),
    ])

    expect(await screen.findByTestId('matches-group-today')).toBeInTheDocument()
    expect(within(screen.getByTestId('matches-group-today')).getAllByTestId('scorer-match-card')).toHaveLength(1)
    expect(within(screen.getByTestId('matches-group-upcoming')).getAllByTestId('scorer-match-card')).toHaveLength(1)
    expect(within(screen.getByTestId('matches-group-recent')).getAllByTestId('scorer-match-card')).toHaveLength(1)
    expectNoContactSurface()
  })

  it('omits a group with nothing in it', async () => {
    renderPage([scSummary({ date: '2026-11-14' })])
    await screen.findByTestId('matches-group-upcoming')
    expect(screen.queryByTestId('matches-group-today')).not.toBeInTheDocument()
    expect(screen.queryByTestId('matches-group-recent')).not.toBeInTheDocument()
  })

  it('shows an empty state when nothing is assigned', async () => {
    renderPage([])
    expect(await screen.findByTestId('scorer-matches-empty')).toHaveTextContent('No matches to set up')
  })

  it('shows a retry on failure, and the retry reads again', async () => {
    renderPage(httpError(500))
    expect(await screen.findByText('We could not load the matches. Please try again.')).toBeInTheDocument()
    routeApi(http, { 'GET /me/scorer/matches': [scSummary({ date: '2026-11-14' })] })
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByTestId('matches-group-upcoming')).toBeInTheDocument()
  })
})
