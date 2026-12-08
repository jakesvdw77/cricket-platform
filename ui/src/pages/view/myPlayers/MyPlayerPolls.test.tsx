import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import type { MyPoll } from '../../../api/myPlayersApi'
import { MyPlayerPolls } from './MyPlayerPolls'
import { calls, httpError, renderWithProviders, routeApi } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// The Hub poll answer flow: no Save button; the first answer saves at once with a toast; changing a saved answer asks first (Change Answer?);
// a failed save puts the choice back; the state and Open badges sit at the top right.
vi.setConfig({ testTimeout: 20000 })
const http = api as unknown as ApiMock
const SAVE = '/me/players/k1/polls/p1/answers'
const squad = (overrides: Partial<MyPoll> = {}): MyPoll => ({ pollId: 'p1', kind: 'SQUAD', title: 'Poll p1', teamName: 'U14 A', sectionName: null, homeName: 'Riverside', awayName: 'Hillcrest', matchDate: '2026-11-07T08:00:00Z', venue: 'Main oval', scheduledCloseAt: null, windows: [], answers: [], ...overrides })
const group = (): MyPoll =>
  squad({
    kind: 'GROUP',
    title: 'Weekend',
    sectionName: 'Under 14',
    windows: [
      { windowId: 'w1', windowDate: '2026-11-07', dayPart: 'MORNING', open: true, matches: [{ homeTeamName: 'A', awayTeamName: 'B' }] },
      { windowId: 'w2', windowDate: '2026-11-08', dayPart: 'MORNING', open: false, matches: [] },
    ] as MyPoll['windows'],
  })

function renderPolls(polls: MyPoll[], extra: Record<string, unknown> = {}) {
  routeApi(http, { 'GET /me/players/k1/polls': polls, [`PUT ${SAVE}`]: {}, ...extra })
  return renderWithProviders(<MyPlayerPolls playerKey="k1" playerName="Aman" />)
}
const option = (name: string) => screen.getByRole('button', { name })
const putCalls = () => calls(http.put, SAVE)

beforeEach(() => vi.clearAllMocks())

describe('poll answer flow', () => {
  it('has no Save button, and shows the state and Open badges together at the top right', async () => {
    renderPolls([squad()])

    const card = await screen.findByTestId('linked-poll-card')
    expect(within(card).queryByRole('button', { name: /^Save/ })).not.toBeInTheDocument()
    const badges = within(card).getByTestId('poll-badges')
    expect(within(badges).getByTestId('poll-state-chip')).toHaveTextContent('Not Answered')
    expect(within(badges).getByTestId('poll-open-chip')).toHaveTextContent('Open')
    // The badges share a row with the title, not a line of their own below it.
    expect(badges.parentElement).toContainElement(within(card).getByRole('heading', { name: 'Poll p1' }))
  })

  it('the first answer saves at once, asks nothing, and shows a Saved toast', async () => {
    const user = userEvent.setup()
    renderPolls([squad()])
    await screen.findByTestId('linked-poll-card')

    await user.click(option('Available'))

    await waitFor(() => expect(putCalls()).toHaveLength(1))
    expect(putCalls()[0][1]).toEqual({ answers: [{ windowId: null, status: 'AVAILABLE' }] })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await screen.findByText('Saved.')).toBeInTheDocument()
    expect(option('Available')).toHaveAttribute('aria-pressed', 'true')
    await waitFor(() => expect(screen.getByTestId('poll-state-chip')).toHaveTextContent('Available'))
  })

  it('changing a saved answer asks Change Answer? first and saves only on confirm', async () => {
    const user = userEvent.setup()
    renderPolls([squad({ answers: [{ windowId: null, status: 'AVAILABLE' }] })])
    await screen.findByTestId('linked-poll-card')
    expect(option('Available')).toHaveAttribute('aria-pressed', 'true')

    await user.click(option('Not available'))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Change Answer?')).toBeInTheDocument()
    expect(dialog).toHaveTextContent('Change availability for Aman from Available to Not available?')
    expect(putCalls()).toHaveLength(0)

    await user.click(within(dialog).getByRole('button', { name: 'Change Answer' }))
    await waitFor(() => expect(putCalls()).toHaveLength(1))
    expect(putCalls()[0][1]).toEqual({ answers: [{ windowId: null, status: 'UNAVAILABLE' }] })
    expect(await screen.findByText('Saved.')).toBeInTheDocument()
    await waitFor(() => expect(option('Not available')).toHaveAttribute('aria-pressed', 'true'))
  })

  it('Cancel keeps the saved answer and sends nothing', async () => {
    const user = userEvent.setup()
    renderPolls([squad({ answers: [{ windowId: null, status: 'UNSURE' }] })])
    await screen.findByTestId('linked-poll-card')

    await user.click(option('Available'))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(putCalls()).toHaveLength(0)
    expect(option('Maybe')).toHaveAttribute('aria-pressed', 'true')
    expect(option('Available')).toHaveAttribute('aria-pressed', 'false')
  })

  it('choosing the answer already saved does nothing', async () => {
    const user = userEvent.setup()
    renderPolls([squad({ answers: [{ windowId: null, status: 'AVAILABLE' }] })])
    await screen.findByTestId('linked-poll-card')

    await user.click(option('Available'))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(putCalls()).toHaveLength(0)
  })

  it('a failed first save puts the choice back, shows an error toast and the inline error', async () => {
    const user = userEvent.setup()
    renderPolls([squad()], { [`PUT ${SAVE}`]: httpError(500) })
    await screen.findByTestId('linked-poll-card')

    await user.click(option('Available'))

    expect(await screen.findAllByText('We could not save the answer.')).not.toHaveLength(0)
    expect(await screen.findByText('We could not save the answer. Please try again.')).toBeInTheDocument()
    await waitFor(() => expect(option('Available')).toHaveAttribute('aria-pressed', 'false'))
    expect(screen.getByTestId('poll-state-chip')).toHaveTextContent('Not Answered')
  })

  it('a failed change reverts to the saved answer', async () => {
    const user = userEvent.setup()
    renderPolls([squad({ answers: [{ windowId: null, status: 'AVAILABLE' }] })], { [`PUT ${SAVE}`]: httpError(500) })
    await screen.findByTestId('linked-poll-card')

    await user.click(option('Maybe'))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Change Answer' }))

    await waitFor(() => expect(option('Available')).toHaveAttribute('aria-pressed', 'true'))
    expect(option('Maybe')).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByTestId('poll-state-chip')).toHaveTextContent('Available')
  })

  it('a closed poll (409) says so and puts the choice back', async () => {
    const user = userEvent.setup()
    renderPolls([squad()], { [`PUT ${SAVE}`]: httpError(409) })
    await screen.findByTestId('linked-poll-card')

    await user.click(option('Available'))

    expect(await screen.findByText('This poll has closed, so the answer was not saved.')).toBeInTheDocument()
    await waitFor(() => expect(option('Available')).toHaveAttribute('aria-pressed', 'false'))
  })

  it('a group poll saves one window at a time and only sends the open windows', async () => {
    const user = userEvent.setup()
    renderPolls([group()])
    const card = await screen.findByTestId('linked-poll-card')
    expect(within(card).getByTestId('poll-state-chip')).toHaveTextContent('Not Answered')
    expect(within(card).getByText('Closed')).toBeInTheDocument()

    const first = within(card).getAllByRole('group')[0]
    await user.click(within(first).getByRole('button', { name: 'Maybe' }))

    await waitFor(() => expect(putCalls()).toHaveLength(1))
    expect(putCalls()[0][1]).toEqual({ answers: [{ windowId: 'w1', status: 'UNSURE' }] })
    await waitFor(() => expect(screen.getByTestId('poll-state-chip')).toHaveTextContent('Answered'))
  })

  it('wording names the player and never says "you"', async () => {
    renderPolls([squad({ answers: [{ windowId: null, status: 'AVAILABLE' }] })])
    const card = await screen.findByTestId('linked-poll-card')

    expect(within(card).getByRole('group', { name: 'Availability for Aman' })).toBeInTheDocument()
    expect(card.textContent).not.toMatch(/\byou(r)?\b/i)
  })
})
