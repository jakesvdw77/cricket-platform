import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import { clearViewport, renderRoutes, routeApi, setPhone } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'
import { tmMatch, tmSquad, tmSummary } from '../../../test/teamManagerFixtures'
import TeamManagerPage from './TeamManagerPage'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))
vi.mock('../../../utils/share/printableTeamSheetPdf', () => ({ generateTeamSheetPdf: vi.fn(async () => new File(['x'], 'sheet.pdf', { type: 'application/pdf' })) }))

// docs/specs/164 (Hub: Team Manager view): the key-less console, its small menu and the routes under /account/team-manager.
const http = api as unknown as ApiMock

function renderAt(entry: string, summaries = [tmSummary({ kind: 'SEASON' })]) {
  routeApi(http, {
    'GET /me/team-manager/matches': summaries,
    'GET /me/team-manager/matches/m1': tmMatch(),
    'GET /me/team-manager/teams/t1/squad': tmSquad(),
  })
  return renderRoutes(entry, <Route path="/account/team-manager/*" element={<TeamManagerPage />} />)
}

const nav = () => within(screen.getByRole('navigation', { name: 'Team Manager sections' }))

beforeEach(() => vi.clearAllMocks())
afterEach(() => clearViewport())

describe('TeamManagerPage', () => {
  it('shows My Matches at the index, with the menu naming My Matches and Squad for a standing manager', async () => {
    renderAt('/account/team-manager')
    expect(await screen.findByRole('heading', { name: 'My Matches' })).toBeInTheDocument()
    await waitFor(() => expect(nav().getByRole('button', { name: /Squad/ })).toBeInTheDocument())
    expect(nav().getByRole('button', { name: /My Matches/ })).toBeInTheDocument()
  })

  it('draws no menu for an on-the-day manager (one section)', async () => {
    renderAt('/account/team-manager', [tmSummary({ kind: 'MATCH' })])
    await screen.findByRole('heading', { name: 'My Matches' })
    await screen.findByTestId('team-manager-match-card')
    // One entry would be a redundant menu, so none is drawn.
    expect(screen.queryByRole('navigation', { name: 'Team Manager sections' })).not.toBeInTheDocument()
  })

  it('opens the squad of the standing team from the menu', async () => {
    renderAt('/account/team-manager')
    await screen.findByRole('navigation', { name: 'Team Manager sections' })
    await userEvent.click(await nav().findByRole('button', { name: /Squad/ }))
    expect(await screen.findByTestId('team-manager-squad')).toBeInTheDocument()
  })

  it('renders the match page for matches/:matchId and its footer goes Back to My Matches', async () => {
    renderAt('/account/team-manager/matches/m1')
    expect(await screen.findByTestId('team-manager-match')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Back to My Matches' }))
    expect(await screen.findByRole('heading', { name: 'My Matches' })).toBeInTheDocument()
  })

  it('renders Show Team for matches/:matchId/show and its footer says Back to Match', async () => {
    renderAt('/account/team-manager/matches/m1/show')
    expect(await screen.findByTestId('show-team')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Back to Match' }))
    expect(await screen.findByTestId('team-manager-match')).toBeInTheDocument()
  })

  it('renders the squad page for squad/:teamId, with no footer button', async () => {
    renderAt('/account/team-manager/squad/t1')
    expect(await screen.findByTestId('team-manager-squad')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Back to/ })).not.toBeInTheDocument()
  })

  it('shows a pill row instead of the side menu on a phone, when there is more than one section', async () => {
    setPhone(true)
    renderAt('/account/team-manager')
    expect(await screen.findByRole('navigation', { name: 'Team Manager sections' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getAllByRole('button', { name: /Squad/ }).length).toBeGreaterThan(0))
  })

  it('an unknown path under the console falls back to My Matches', async () => {
    renderAt('/account/team-manager/nonsense')
    expect(await screen.findByRole('heading', { name: 'My Matches' })).toBeInTheDocument()
  })
})
