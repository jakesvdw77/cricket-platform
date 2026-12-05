import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import { httpError, renderRoutes, routeApi } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'
import { tmQueryClient, tmSummary } from '../../../test/teamManagerFixtures'
import TeamManagerMatchesPage from './TeamManagerMatchesPage'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/164 rule 4 (My Matches): grouped Today, Upcoming and Recent; empty, error and loading states.
const http = api as unknown as ApiMock

function renderPage(data: unknown) {
  routeApi(http, { 'GET /me/team-manager/matches': data })
  return renderRoutes('/account/team-manager', <Route path="/account/team-manager" element={<TeamManagerMatchesPage />} />, tmQueryClient())
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 7, 12, 0, 0))
})
afterEach(() => vi.useRealTimers())

describe('TeamManagerMatchesPage', () => {
  it('groups the matches Today, Upcoming and Recent, each in its own section, and leaves empty groups out', async () => {
    renderPage([
      tmSummary({ matchId: 'a', date: '2026-11-07', time: '14:00' }),
      tmSummary({ matchId: 'b', date: '2026-11-14', kind: 'MATCH' }),
      tmSummary({ matchId: 'c', date: '2026-11-05', phase: 'RECENT' }),
    ])

    expect(await screen.findByTestId('matches-group-today')).toBeInTheDocument()
    expect(within(screen.getByTestId('matches-group-today')).getAllByTestId('team-manager-match-card')).toHaveLength(1)
    expect(within(screen.getByTestId('matches-group-upcoming')).getAllByTestId('team-manager-match-card')).toHaveLength(1)
    expect(within(screen.getByTestId('matches-group-recent')).getAllByTestId('team-manager-match-card')).toHaveLength(1)
  })

  it('omits a group with nothing in it', async () => {
    renderPage([tmSummary({ date: '2026-11-14' })])
    await screen.findByTestId('matches-group-upcoming')
    expect(screen.queryByTestId('matches-group-today')).not.toBeInTheDocument()
    expect(screen.queryByTestId('matches-group-recent')).not.toBeInTheDocument()
  })

  it('shows an empty state when there is nothing to manage', async () => {
    renderPage([])
    expect(await screen.findByTestId('team-manager-matches-empty')).toHaveTextContent('No matches to manage')
  })

  it('shows a retry on failure, and the retry reads again', async () => {
    renderPage(httpError(500))
    expect(await screen.findByText('We could not load the matches. Please try again.')).toBeInTheDocument()
    routeApi(http, { 'GET /me/team-manager/matches': [tmSummary({ date: '2026-11-14' })] })
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByTestId('matches-group-upcoming')).toBeInTheDocument()
  })
})
