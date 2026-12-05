import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import { clearViewport, renderRoutes, routeApi, setPhone } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'
import { scMatch, scSummary } from '../../../test/scorerFixtures'
import ScorerPage from './ScorerPage'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/165 (Hub: Match Scorer view): the key-less console (no menu, one section) and the routes under /account/scorer.
const http = api as unknown as ApiMock

function renderAt(entry: string) {
  routeApi(http, { 'GET /me/scorer/matches': [scSummary()], 'GET /me/scorer/matches/m1': scMatch() })
  return renderRoutes(entry, <Route path="/account/scorer/*" element={<ScorerPage />} />)
}

beforeEach(() => vi.clearAllMocks())
afterEach(() => clearViewport())

describe('ScorerPage', () => {
  it('shows My Matches at the index and draws no menu for the one section', async () => {
    renderAt('/account/scorer')
    expect(await screen.findByRole('heading', { name: 'My Matches' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Match Scorer sections' })).not.toBeInTheDocument()
    expect(await screen.findByTestId('scorer-match-card')).toBeInTheDocument()
  })

  it('renders the match page for matches/:matchId and its footer goes Back to My Matches', async () => {
    renderAt('/account/scorer/matches/m1')
    expect(await screen.findByTestId('scorer-match')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Back to My Matches' }))
    expect(await screen.findByRole('heading', { name: 'My Matches' })).toBeInTheDocument()
  })

  it('renders Show Team for matches/:matchId/show and its footer says Back to Match', async () => {
    renderAt('/account/scorer/matches/m1/show')
    expect(await screen.findByTestId('show-team')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Back to Match' }))
    expect(await screen.findByTestId('scorer-match')).toBeInTheDocument()
  })

  it('has no pill row on a phone (one entry), and an unknown path falls back to My Matches', async () => {
    setPhone(true)
    renderAt('/account/scorer/nonsense')
    expect(await screen.findByRole('heading', { name: 'My Matches' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('navigation', { name: 'Match Scorer sections' })).not.toBeInTheDocument())
  })
})
