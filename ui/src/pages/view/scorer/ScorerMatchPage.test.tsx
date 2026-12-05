import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import { httpError, renderRoutes, routeApi } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'
import { scMatch, scSide } from '../../../test/scorerFixtures'
import { tmQueryClient } from '../../../test/teamManagerFixtures'
import { expectNoContactSurface } from '../../../test/noContactSurface'
import ScorerMatchPage from './ScorerMatchPage'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/165 rules 5, 12 to 15 and acceptance 2 to 6: the match page of a Match Scorer.
const http = api as unknown as ApiMock
const URL = '/me/scorer/matches/m1'

function renderPage(data: unknown) {
  routeApi(http, { [`GET ${URL}`]: data })
  return renderRoutes('/account/scorer/matches/m1', <Route path="/account/scorer/matches/:matchId" element={<ScorerMatchPage />} />, tmQueryClient())
}

beforeEach(() => {
  vi.clearAllMocks()
  Element.prototype.scrollIntoView = vi.fn()
})

describe('ScorerMatchPage', () => {
  it('shows the title, only Show Team and Playing Conditions in the header, and Get Directions on the date row', async () => {
    renderPage(scMatch({ playingAreaName: 'Riverside Oval', playingAreaLatitude: -33.7, playingAreaLongitude: 18.96 }))

    expect(await screen.findByRole('heading', { name: 'Riverside U15 A v Coastal U15' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show Team' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Playing Conditions' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Print Team Sheet' })).not.toBeInTheDocument()
    const dateRow = screen.getByTestId('match-when').parentElement as HTMLElement
    expect(screen.getByTestId('match-when')).toHaveTextContent('Sun 8 Nov · 09:00 · Riverside Oval')
    expect(within(dateRow).getByRole('button', { name: 'Get Directions' })).toBeInTheDocument()
  })

  it('titles the match home first even when the club side is listed first and is away', async () => {
    renderPage(scMatch({ sides: [scSide({ teamName: 'Riverside U15 A', home: false }), scSide({ teamName: 'Coastal U15', home: true, announced: false, lineupOnRecord: false, lineup: [] })] }))
    expect(await screen.findByRole('heading', { name: 'Coastal U15 v Riverside U15 A' })).toBeInTheDocument()
  })

  it('shows a card per side: the announced one with its line-up and the opposition with its name only', async () => {
    renderPage(scMatch())
    const teams = within(await screen.findByTestId('scorer-teams'))
    const cards = teams.getAllByTestId('scorer-side-card')
    expect(cards).toHaveLength(2)
    expect(within(cards[0]).getAllByTestId('lineup-row')).toHaveLength(4)
    expect(within(cards[1]).getByTestId('side-no-lineup')).toHaveTextContent('No line-up held for this team')
    expect(within(cards[1]).queryByTestId('lineup-row')).not.toBeInTheDocument()
  })

  it('shows "Team not announced yet" and no names for an unannounced side of a derby', async () => {
    renderPage(scMatch({ sides: [scSide(), scSide({ teamName: 'Riverside U15 B', home: false, announced: false, lineup: [] })] }))
    const teams = within(await screen.findByTestId('scorer-teams'))
    expect(teams.getByTestId('side-not-announced')).toHaveTextContent('Team not announced yet')
    expect(teams.getAllByTestId('lineup-row')).toHaveLength(4)
  })

  it('shows the on-the-day banner with the end of access when it is known', async () => {
    const view = renderPage(scMatch({ accessEndsAt: new Date(2099, 10, 9, 9, 0).toISOString() }))
    expect(await screen.findByTestId('on-the-day-banner')).toHaveTextContent(/On the day\. Access to this match ends Mon,? 9 Nov, 09:00\./)
    view.unmount()
    renderPage(scMatch({ accessEndsAt: null }))
    await screen.findByTestId('scorer-match')
    expect(screen.queryByTestId('on-the-day-banner')).not.toBeInTheDocument()
  })

  it('has no contact, plan, notes, squad or print surface anywhere', async () => {
    renderPage(scMatch())
    await screen.findByTestId('scorer-match')
    expectNoContactSurface()
  })

  it('Show Team goes to the show page of the same match', async () => {
    renderPage(scMatch())
    await userEvent.click(await screen.findByRole('button', { name: 'Show Team' }))
    expect(await screen.findByTestId('location')).toHaveTextContent('/account/scorer/matches/m1/show')
  })

  it('Playing Conditions scrolls to the conditions card', async () => {
    renderPage(scMatch())
    await userEvent.click(await screen.findByRole('button', { name: 'Playing Conditions' }))
    const scroll = Element.prototype.scrollIntoView as ReturnType<typeof vi.fn>
    expect(scroll).toHaveBeenCalledTimes(1)
    expect(scroll.mock.contexts[0]).toBe(document.getElementById('scorer-playing-conditions'))
  })

  it('saves both links through the scorer endpoint, and clears one by blanking it', async () => {
    const user = userEvent.setup()
    renderPage(scMatch())
    routeApi(http, { [`GET ${URL}`]: scMatch(), 'PUT /me/scorer/matches/m1/links': scMatch({ scoringUrl: 'https://score.example/m1' }) })
    await user.type(await screen.findByLabelText('Scoring Link'), 'https://score.example/m1')
    await user.click(screen.getByRole('button', { name: 'Save Links' }))
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/me/scorer/matches/m1/links', { scoringUrl: 'https://score.example/m1', streamingUrl: null }))
    expect(await screen.findByTestId('links-saved')).toBeInTheDocument()

    routeApi(http, { [`GET ${URL}`]: scMatch(), 'PUT /me/scorer/matches/m1/links': scMatch() })
    await user.clear(screen.getByLabelText('Scoring Link'))
    await user.click(screen.getByRole('button', { name: 'Save Links' }))
    await waitFor(() => expect(http.put).toHaveBeenLastCalledWith('/me/scorer/matches/m1/links', { scoringUrl: null, streamingUrl: null }))
  })

  it('shows the ended state, not an error, for a 403 SCORER_ACCESS_ENDED, with a way back to My Matches', async () => {
    renderPage(httpError(403, { code: 'SCORER_ACCESS_ENDED' }))
    const ended = await screen.findByTestId('team-manager-ended')
    expect(ended).toHaveTextContent('Access To This Match Has Ended')
    expect(screen.queryByText(/could not load/i)).not.toBeInTheDocument()
    await userEvent.click(within(ended).getByRole('button', { name: 'Back To My Matches' }))
    expect(await screen.findByTestId('location')).toHaveTextContent('/account/scorer')
  })

  it('shows "not available" for a 404, a retry for any other failure, and does not treat another 403 as ended', async () => {
    const first = renderPage(httpError(404))
    expect(await screen.findByTestId('team-manager-missing')).toHaveTextContent('This match is not available')
    first.unmount()

    const second = renderPage(httpError(500))
    expect(await screen.findByText('We could not load this match. Please try again.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
    second.unmount()

    renderPage(httpError(403, { code: 'SOMETHING_ELSE' }))
    expect(await screen.findByText('We could not load this match. Please try again.')).toBeInTheDocument()
    expect(screen.queryByTestId('team-manager-ended')).not.toBeInTheDocument()
  })
})
