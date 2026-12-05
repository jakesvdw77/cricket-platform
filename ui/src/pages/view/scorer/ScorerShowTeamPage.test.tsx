import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import { httpError, renderRoutes, routeApi } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'
import { scMatch, scSide } from '../../../test/scorerFixtures'
import { tmQueryClient } from '../../../test/teamManagerFixtures'
import { expectNoContactSurface } from '../../../test/noContactSurface'
import ScorerShowTeamPage from './ScorerShowTeamPage'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/165 rule 13: Show Team for a scorer, with a side switch and Back. Rows in order, no phone numbers, no call buttons.
const http = api as unknown as ApiMock

function renderPage(data: unknown) {
  routeApi(http, { 'GET /me/scorer/matches/m1': data })
  return renderRoutes('/account/scorer/matches/m1/show', <Route path="/account/scorer/matches/:matchId/show" element={<ScorerShowTeamPage />} />, tmQueryClient())
}

const derby = () => scMatch({ sides: [scSide(), scSide({ teamName: 'Riverside U15 B', home: false, lineup: [{ position: 1, name: 'Bee Opener', shirtNumber: 4, captain: false, wicketkeeper: false, twelfthMan: false }] })] })

beforeEach(() => vi.clearAllMocks())

describe('ScorerShowTeamPage', () => {
  it('shows the first side in batting order, the twelfth as 12, C and W/K markers and shirt numbers', async () => {
    renderPage(derby())
    const rows = await screen.findAllByTestId('show-team-row')
    expect(rows.map((row) => row.textContent)).toEqual(['1Opener OneC7', '2Keeper TwoW/K21', '3Third Three', '12Twelfth Man'])
    expect(screen.getByRole('heading', { name: 'Riverside U15 A' })).toBeInTheDocument()
    expectNoContactSurface()
  })

  it('switches to the other side and back', async () => {
    renderPage(derby())
    await screen.findAllByTestId('show-team-row')
    const switcher = screen.getByRole('group', { name: 'Team' })
    expect(within(switcher).getAllByTestId('show-team-side').map((button) => button.textContent)).toEqual(['Riverside U15 A', 'Riverside U15 B'])

    await userEvent.click(within(switcher).getByRole('button', { name: 'Riverside U15 B' }))
    expect((await screen.findAllByTestId('show-team-row')).map((row) => row.textContent)).toEqual(['1Bee Opener4'])
    expect(screen.getByRole('heading', { name: 'Riverside U15 B' })).toBeInTheDocument()

    await userEvent.click(within(switcher).getByRole('button', { name: 'Riverside U15 A' }))
    expect(await screen.findAllByTestId('show-team-row')).toHaveLength(4)
  })

  it('has no side switch for a match with one side', async () => {
    renderPage(scMatch({ sides: [scSide()] }))
    await screen.findAllByTestId('show-team-row')
    expect(screen.queryByRole('group', { name: 'Team' })).not.toBeInTheDocument()
  })

  it('says "Team not announced yet" for an unannounced side, and "No line-up held for this team" for an opposition team', async () => {
    renderPage(scMatch({ sides: [scSide({ announced: false, lineup: [] }), scSide({ teamName: 'Coastal U15', home: false, announced: false, lineupOnRecord: false, lineup: [] })] }))
    expect(await screen.findByTestId('show-team-empty')).toHaveTextContent('Team not announced yet')
    expect(screen.queryByTestId('show-team-row')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Coastal U15' }))
    expect(await screen.findByTestId('show-team-empty')).toHaveTextContent('No line-up held for this team')
  })

  it('Back returns to the match page', async () => {
    renderPage(derby())
    await userEvent.click(await screen.findByTestId('show-team-back'))
    expect(await screen.findByTestId('location')).toHaveTextContent('/account/scorer/matches/m1')
    expect(screen.getByTestId('location').textContent).not.toContain('/show')
  })

  it('shows the ended and not-found states like the match page', async () => {
    const first = renderPage(httpError(403, { code: 'SCORER_ACCESS_ENDED' }))
    expect(await screen.findByTestId('team-manager-ended')).toBeInTheDocument()
    first.unmount()
    renderPage(httpError(404))
    expect(await within(document.body).findByTestId('team-manager-missing')).toBeInTheDocument()
  })
})
