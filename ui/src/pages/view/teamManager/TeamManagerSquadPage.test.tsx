import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import { httpError, renderRoutes, routeApi } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'
import { tmConditions, tmQueryClient, tmSquad } from '../../../test/teamManagerFixtures'
import TeamManagerSquadPage from './TeamManagerSquadPage'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))
vi.mock('../../../utils/share/printableTeamSheetPdf', () => ({ generateTeamSheetPdf: vi.fn(async () => new File(['x'], 'sheet.pdf', { type: 'application/pdf' })) }))

// docs/specs/164 rules 16 to 19 (Squad): the whole squad with contacts, notes, one conditions card per league.
const http = api as unknown as ApiMock

function renderPage(data: unknown) {
  routeApi(http, { 'GET /me/team-manager/teams/t1/squad': data })
  return renderRoutes('/account/team-manager/squad/t1', <Route path="/account/team-manager/squad/:teamId" element={<TeamManagerSquadPage />} />, tmQueryClient())
}

beforeEach(() => vi.clearAllMocks())

describe('TeamManagerSquadPage', () => {
  it('lists the squad with no batting numbers, a contact button only for players with a number, and the kind and season chip', async () => {
    renderPage(tmSquad())
    expect(await screen.findByRole('heading', { name: 'Riverside U15 A Squad' })).toBeInTheDocument()
    const card = within(screen.getByTestId('squad-card'))
    expect(card.getAllByTestId('lineup-row')).toHaveLength(2)
    expect(card.queryByLabelText(/^Position/)).not.toBeInTheDocument()
    expect(card.getAllByTestId('call-button')).toHaveLength(1)
    expect(card.getByText('No number on file')).toBeInTheDocument()
    expect(card.getByText('Season · 2099/2100')).toBeInTheDocument()
  })

  it('shows one playing conditions card per league and the club notes', async () => {
    renderPage(tmSquad({ notes: ['Collect the kit bag'], playingConditions: [tmConditions({ leagueName: 'League A' }), tmConditions({ leagueName: 'League B' })] }))
    await screen.findByTestId('squad-card')
    expect(screen.getAllByTestId('playing-conditions-card')).toHaveLength(2)
    expect(screen.getByText('League A · 2099/2100')).toBeInTheDocument()
    expect(screen.getByText('League B · 2099/2100')).toBeInTheDocument()
    expect(screen.getByTestId('team-manager-notes')).toHaveTextContent('Collect the kit bag')
  })

  it('says so for an empty squad', async () => {
    renderPage(tmSquad({ players: [] }))
    expect(await screen.findByText('No players in the squad yet')).toBeInTheDocument()
  })

  it('opens Print Team Sheet with the squad modes', async () => {
    renderPage(tmSquad())
    await userEvent.click(await screen.findByRole('button', { name: 'Print Team Sheet' }))
    const dialog = await screen.findByRole('dialog', { name: 'Print Team Sheet' })
    expect(within(await within(dialog).findByRole('group', { name: 'Sheet type' })).getAllByRole('button').map((b) => b.textContent)).toEqual(['Whole Squad', 'Blank'])
  })

  it('shows the ended state, the season-and-league-only message for a 403, and not found for a 404', async () => {
    const ended = renderPage(httpError(403, { code: 'TEAM_MANAGER_ACCESS_ENDED' }))
    expect(await screen.findByTestId('team-manager-ended')).toHaveTextContent('Access To This Squad Has Ended')
    ended.unmount()

    const blocked = renderPage(httpError(403))
    expect(await screen.findByTestId('team-manager-blocked')).toHaveTextContent('Squad access is for season and league team managers')
    blocked.unmount()

    renderPage(httpError(404))
    expect(await screen.findByTestId('team-manager-missing')).toHaveTextContent('This squad is not available')
  })
})
