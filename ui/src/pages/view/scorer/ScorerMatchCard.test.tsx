import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import { newQueryClient, routeApi } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'
import { scMatch, scSummary } from '../../../test/scorerFixtures'
import { expectNoContactSurface } from '../../../test/noContactSurface'
import { ScorerMatchCard } from './ScorerMatchCard'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/165 (My Matches card): one link to the match page, the league, when and where, access end, and the forecast only inside six days.
const http = api as unknown as ApiMock
const NOW = new Date(2026, 10, 7, 12, 0, 0)

function renderCard(match = scSummary(), now = NOW) {
  return render(
    <QueryClientProvider client={newQueryClient()}>
      <MemoryRouter>
        <ScorerMatchCard match={match} now={now} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  routeApi(http, {})
})

describe('ScorerMatchCard', () => {
  it('links the title to the scorer match page and shows who, when, where and the league', () => {
    renderCard(scSummary({ matchId: 'm9' }))
    expect(screen.getByRole('link', { name: 'Riverside U15 A v Coastal U15' })).toHaveAttribute('href', '/account/scorer/matches/m9')
    expect(screen.getByText('TVL Division 1')).toBeInTheDocument()
    expect(screen.getByText('Sun 8 Nov · 09:00 · Riverside Oval')).toBeInTheDocument()
    expect(screen.queryByTestId('access-ends')).not.toBeInTheDocument()
    expectNoContactSurface()
  })

  it('names a friendly (no league name) as Friendly', () => {
    renderCard(scSummary({ leagueName: null }))
    expect(screen.getByText('Friendly')).toBeInTheDocument()
  })

  it('shows when access ends', () => {
    renderCard(scSummary({ accessEndsAt: new Date(2026, 10, 9, 9, 0).toISOString() }))
    expect(screen.getByTestId('access-ends')).toHaveTextContent(/Access ends Mon,? 9 Nov, 09:00/)
  })

  it('reads the match (for the forecast position) only inside the six-day forecast window', async () => {
    renderCard(scSummary({ date: '2026-11-30' }))
    expect(http.get).not.toHaveBeenCalled()
  })

  it('reads the match for a near one, so the forecast badge has the field position', async () => {
    routeApi(http, { 'GET /me/scorer/matches/m1': scMatch({ date: '2026-11-08' }) })
    renderCard(scSummary({ date: '2026-11-08' }))
    await vi.waitFor(() => expect(http.get).toHaveBeenCalledWith('/me/scorer/matches/m1'))
  })
})
