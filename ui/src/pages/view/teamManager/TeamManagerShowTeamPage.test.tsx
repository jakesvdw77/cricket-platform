import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import { httpError, renderRoutes, routeApi } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'
import { tmMatch, tmQueryClient } from '../../../test/teamManagerFixtures'
import TeamManagerShowTeamPage from './TeamManagerShowTeamPage'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/164 rule 21: Show Team, held up to the scorer. Rows in order, no phone numbers, no call buttons.
const http = api as unknown as ApiMock

function renderPage(data: unknown) {
  routeApi(http, { 'GET /me/team-manager/matches/m1': data })
  return renderRoutes('/account/team-manager/matches/m1/show', <Route path="/account/team-manager/matches/:matchId/show" element={<TeamManagerShowTeamPage />} />, tmQueryClient())
}

beforeEach(() => vi.clearAllMocks())

describe('TeamManagerShowTeamPage', () => {
  it('shows the rows in batting order, the twelfth as 12, C and W/K markers and shirt numbers', async () => {
    renderPage(tmMatch())
    const rows = await screen.findAllByTestId('show-team-row')

    expect(rows.map((row) => row.textContent)).toEqual(['1Opener OneC#7', '2Keeper TwoW/K#21', '3Third Three', '12Twelfth Man'])
    expect(screen.getByRole('heading', { name: 'Riverside U15 A' })).toBeInTheDocument()
    expect(screen.getByLabelText('Riverside U15 A v Coastal U15')).toHaveTextContent('v Coastal U15 · Sun 8 Nov · 09:00')
  })

  it('has no phone numbers and no call buttons', async () => {
    renderPage(tmMatch())
    await screen.findAllByTestId('show-team-row')
    expect(screen.queryByText('082 111 2222')).not.toBeInTheDocument()
    expect(screen.queryByTestId('call-button')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /call/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /contact/i })).not.toBeInTheDocument()
  })

  it('Back returns to the match page', async () => {
    renderPage(tmMatch())
    await userEvent.click(await screen.findByTestId('show-team-back'))
    expect(await screen.findByTestId('location')).toHaveTextContent('/account/team-manager/matches/m1')
    expect(screen.getByTestId('location').textContent).not.toContain('/show')
  })

  it('says "No Team Selected Yet" when no side is saved', async () => {
    renderPage(tmMatch({ sideSaved: false, lineup: [] }))
    expect(await screen.findByTestId('show-team-empty')).toHaveTextContent('No Team Selected Yet')
    expect(screen.queryByTestId('show-team-row')).not.toBeInTheDocument()
  })

  it('shows the ended and not-found states like the match page', async () => {
    const first = renderPage(httpError(403, { code: 'TEAM_MANAGER_ACCESS_ENDED' }))
    expect(await screen.findByTestId('team-manager-ended')).toBeInTheDocument()
    first.unmount()
    renderPage(httpError(404))
    expect(await within(document.body).findByTestId('team-manager-missing')).toBeInTheDocument()
  })
})
