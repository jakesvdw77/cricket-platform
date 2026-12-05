import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import { httpError, renderRoutes, routeApi } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'
import { tmMatch, tmPlayer, tmQueryClient } from '../../../test/teamManagerFixtures'
import TeamManagerMatchPage from './TeamManagerMatchPage'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))
vi.mock('../../../utils/share/printableTeamSheetPdf', () => ({ generateTeamSheetPdf: vi.fn(async () => new File(['x'], 'sheet.pdf', { type: 'application/pdf' })) }))

// docs/specs/164 rules 5 to 8, 21 and acceptance 2, 14: the match page of a team manager.
const http = api as unknown as ApiMock
const URL = '/me/team-manager/matches/m1'

function renderPage(data: unknown) {
  routeApi(http, { [`GET ${URL}`]: data })
  return renderRoutes('/account/team-manager/matches/m1', <Route path="/account/team-manager/matches/:matchId" element={<TeamManagerMatchPage />} />, tmQueryClient())
}

beforeEach(() => {
  vi.clearAllMocks()
  Element.prototype.scrollIntoView = vi.fn()
})

describe('TeamManagerMatchPage', () => {
  it('shows the title, three header buttons and the date row, and keeps Get Directions on the date row, not in the header', async () => {
    renderPage(tmMatch({ playingAreaName: 'Riverside Oval', playingAreaLatitude: -33.7, playingAreaLongitude: 18.96 }))

    expect(await screen.findByRole('heading', { name: 'Riverside U15 A v Coastal U15' })).toBeInTheDocument()
    const print = screen.getByRole('button', { name: 'Print Team Sheet' })
    expect(screen.getByRole('button', { name: 'Show Team' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Playing Conditions' })).toBeInTheDocument()

    const dateRow = screen.getByTestId('match-when').parentElement as HTMLElement
    expect(screen.getByTestId('match-when')).toHaveTextContent('Sun 8 Nov · 09:00 · Riverside Oval')
    expect(within(dateRow).getByRole('button', { name: 'Get Directions' })).toBeInTheDocument()
    expect(within(print.parentElement as HTMLElement).queryByRole('button', { name: /Get Directions/ })).not.toBeInTheDocument()
  })

  it('puts the away side second in the title when our side is away', async () => {
    renderPage(tmMatch({ ourSideHome: false }))
    expect(await screen.findByRole('heading', { name: 'Coastal U15 v Riverside U15 A' })).toBeInTheDocument()
  })

  it('lists the line-up in batting order with markers, shirt numbers and 12th last, and no number in the list', async () => {
    renderPage(tmMatch())
    const lineup = within(await screen.findByTestId('lineup-card'))

    const rows = lineup.getAllByTestId('lineup-row')
    expect(rows.map((row) => within(row).getByText(/One|Two|Three|Man/).textContent)).toEqual(['Opener One', 'Keeper Two', 'Third Three', 'Twelfth Man'])
    expect(within(rows[0]).getByLabelText('Position 1')).toBeInTheDocument()
    expect(within(rows[1]).getByLabelText('Position 2')).toBeInTheDocument()
    expect(within(rows[3]).getByLabelText('Position 12th')).toBeInTheDocument()
    expect(within(rows[0]).getByText('C')).toBeInTheDocument()
    expect(within(rows[0]).queryByText('7')).not.toBeInTheDocument()
    expect(within(rows[1]).getByText('W/K')).toBeInTheDocument()
    expect(within(rows[3]).getByText('12th', { selector: 'span' })).toBeInTheDocument()
    expect(lineup.getByTestId('lineup-announced-chip')).toHaveTextContent('Announced')
    expect(screen.queryByText('082 111 2222')).not.toBeInTheDocument()
  })

  it('says "No Team Selected Yet" when no side is saved, and "Not Announced Yet" on the chip when it is not announced', async () => {
    renderPage(tmMatch({ sideSaved: false, announced: false, lineup: [] }))
    expect(await screen.findByTestId('lineup-empty')).toHaveTextContent('No Team Selected Yet')
    expect(screen.getByTestId('lineup-announced-chip')).toHaveTextContent('Not Announced Yet')
  })

  it('names the captain and wicketkeeper, one row when the same person holds both, and "Not chosen yet" for a missing role', async () => {
    const both = tmPlayer({ firstName: 'Sole', lastName: 'Leader', captain: true, keeper: true })
    const first = renderPage(tmMatch({ captain: both, keeper: both }))
    const card = within(await screen.findByTestId('captain-keeper-card'))
    expect(card.getAllByTestId('captain-keeper-row')).toHaveLength(1)
    expect(card.getByText('Captain and Wicketkeeper')).toBeInTheDocument()
    first.unmount()

    renderPage(tmMatch({ captain: tmPlayer({ firstName: 'Cap', lastName: 'Tain' }), keeper: null }))
    const second = within(await screen.findByTestId('captain-keeper-card'))
    expect(second.getAllByTestId('captain-keeper-row')).toHaveLength(2)
    expect(second.getByText('Not chosen yet')).toBeInTheDocument()
  })

  it('shows the on-the-day banner with the end of access only for an on-the-day manager', async () => {
    const view = renderPage(tmMatch({ kind: 'MATCH', accessEndsAt: new Date(2099, 10, 9, 9, 0).toISOString() }))
    expect(await screen.findByTestId('on-the-day-banner')).toHaveTextContent(/On the day\. Access to this match ends Mon,? 9 Nov, 09:00\./)
    view.unmount()

    renderPage(tmMatch({ kind: 'SEASON' }))
    await screen.findByTestId('team-manager-match')
    expect(screen.queryByTestId('on-the-day-banner')).not.toBeInTheDocument()
  })

  it('has no notes or bowling plan cards when there are none, and shows them when there are', async () => {
    const view = renderPage(tmMatch())
    await screen.findByTestId('team-manager-match')
    expect(screen.queryByTestId('team-manager-notes')).not.toBeInTheDocument()
    expect(screen.queryByTestId('bowling-plan-card')).not.toBeInTheDocument()
    view.unmount()

    renderPage(tmMatch({ notes: ['Bring the new ball'], bowlingPlan: [{ position: 1, firstName: 'Fast', lastName: 'Bowler', plannedOvers: 4 }] }))
    expect(await screen.findByTestId('team-manager-notes')).toHaveTextContent('Bring the new ball')
    expect(screen.getByTestId('bowling-plan-card')).toHaveTextContent('Fast Bowler')
  })

  it('Show Team goes to the show page of the same match', async () => {
    renderPage(tmMatch())
    await userEvent.click(await screen.findByRole('button', { name: 'Show Team' }))
    expect(await screen.findByTestId('location')).toHaveTextContent('/account/team-manager/matches/m1/show')
  })

  it('Playing Conditions scrolls to the conditions card', async () => {
    renderPage(tmMatch())
    await userEvent.click(await screen.findByRole('button', { name: 'Playing Conditions' }))
    const scroll = Element.prototype.scrollIntoView as ReturnType<typeof vi.fn>
    expect(scroll).toHaveBeenCalledTimes(1)
    expect(scroll.mock.contexts[0]).toBe(document.getElementById('team-manager-playing-conditions'))
  })

  it('Print Team Sheet opens the print dialog on the Selected Side only (no sheet-type switch for a match)', async () => {
    renderPage(tmMatch())
    await userEvent.click(await screen.findByRole('button', { name: 'Print Team Sheet' }))
    const dialog = await screen.findByRole('dialog', { name: 'Print Team Sheet' })
    expect(within(dialog).queryByRole('group', { name: 'Sheet type' })).not.toBeInTheDocument()
    expect(await within(dialog).findByTestId('team-manager-sheet-ready')).toBeInTheDocument()
  })

  it('shows the ended state, not an error, for a 403 TEAM_MANAGER_ACCESS_ENDED', async () => {
    renderPage(httpError(403, { code: 'TEAM_MANAGER_ACCESS_ENDED' }))
    const ended = await screen.findByTestId('team-manager-ended')
    expect(ended).toHaveTextContent('Access To This Match Has Ended')
    expect(screen.queryByText(/could not load/i)).not.toBeInTheDocument()
    await userEvent.click(within(ended).getByRole('button', { name: 'Back To My Matches' }))
    expect(await screen.findByTestId('location')).toHaveTextContent('/account/team-manager')
  })

  it('shows "not available" for a 404, and a retry for any other failure', async () => {
    const first = renderPage(httpError(404))
    expect(await screen.findByTestId('team-manager-missing')).toHaveTextContent('This match is not available')
    first.unmount()

    renderPage(httpError(500))
    expect(await screen.findByText('We could not load this match. Please try again.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it('does not treat another 403 as the ended state', async () => {
    renderPage(httpError(403, { code: 'SOMETHING_ELSE' }))
    await waitFor(() => expect(screen.getByText('We could not load this match. Please try again.')).toBeInTheDocument())
    expect(screen.queryByTestId('team-manager-ended')).not.toBeInTheDocument()
  })
})
