import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import { newQueryClient, routeApi } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'
import { tmMatch, tmSummary } from '../../../test/teamManagerFixtures'
import { TeamManagerMatchCard } from './TeamManagerMatchCard'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/164 (My Matches card): one link to the match page, the kind chip, the announced chip, access end for on-the-day matches.
const http = api as unknown as ApiMock
const NOW = new Date(2026, 10, 7, 12, 0, 0)

function renderCard(match = tmSummary(), now = NOW) {
  return render(
    <QueryClientProvider client={newQueryClient()}>
      <MemoryRouter>
        <TeamManagerMatchCard match={match} now={now} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  routeApi(http, {})
})

describe('TeamManagerMatchCard', () => {
  it('links the title to the match page and shows who, when, where, the league and the kind', () => {
    renderCard(tmSummary({ matchId: 'm9', kind: 'LEAGUE' }))
    expect(screen.getByRole('link', { name: 'Riverside U15 A v Coastal U15' })).toHaveAttribute('href', '/account/team-manager/matches/m9')
    expect(screen.getByText('TVL Division 1')).toBeInTheDocument()
    expect(screen.getByTestId('match-kind-chip')).toHaveTextContent('League')
    expect(screen.getByText('Sun 8 Nov · 09:00 · Riverside Oval')).toBeInTheDocument()
  })

  it('shows the home team in place of a missing league name', () => {
    renderCard(tmSummary({ leagueName: null }))
    expect(screen.getByText('Riverside U15 A')).toBeInTheDocument()
  })

  it('says Team Announced or Not Announced Yet', () => {
    const first = renderCard(tmSummary({ announced: true }))
    expect(screen.getByTestId('announced-chip')).toHaveTextContent('Team Announced')
    first.unmount()
    renderCard(tmSummary({ announced: false }))
    expect(screen.getByTestId('announced-chip')).toHaveTextContent('Not Announced Yet')
  })

  it('shows when access ends for an on-the-day match only', () => {
    const ends = new Date(2026, 10, 9, 9, 0).toISOString()
    const first = renderCard(tmSummary({ kind: 'MATCH', accessEndsAt: ends }))
    expect(screen.getByTestId('access-ends')).toHaveTextContent(/Access ends Mon,? 9 Nov, 09:00/)
    expect(screen.getByTestId('match-kind-chip')).toHaveTextContent('On The Day')
    first.unmount()
    renderCard(tmSummary({ kind: 'SEASON', accessEndsAt: ends }))
    expect(screen.queryByTestId('access-ends')).not.toBeInTheDocument()
  })

  it('reads the match (for the forecast position) only inside the six-day forecast window', () => {
    renderCard(tmSummary({ date: '2026-11-30' }))
    expect(http.get).not.toHaveBeenCalled()
  })

  it('reads the match for a near one, so the forecast badge has the field position', async () => {
    routeApi(http, { 'GET /me/team-manager/matches/m1': tmMatch({ date: '2026-11-08' }) })
    renderCard(tmSummary({ date: '2026-11-08' }))
    await vi.waitFor(() => expect(http.get).toHaveBeenCalledWith('/me/team-manager/matches/m1'))
  })
})
