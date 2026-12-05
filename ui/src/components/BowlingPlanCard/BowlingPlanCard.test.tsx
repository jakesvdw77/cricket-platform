import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../api/axiosConfig'
import { httpError, newQueryClient, routeApi } from '../../test/accountTestUtils'
import type { ApiMock } from '../../test/accountTestUtils'
import { BowlingPlanCard } from './BowlingPlanCard'
import type { BowlingPlanCardProps } from './BowlingPlanCard'

vi.mock('../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/164 rule 16 (Select Team page): the optional bowling plan, XI only, ordered, overs and a note optional, one Save, Clear Plan.
const http = api as unknown as ApiMock
const PLAN = '/manage/clubs/c1/matches/m1/sides/s1/bowling-plan'
const XI = [
  { playerId: 'p1', name: 'Fast Bowler' },
  { playerId: 'p2', name: 'Spin Master' },
  { playerId: 'p3', name: 'Opener One' },
]
// The card draws the Overs and Note fields twice (one per breakpoint, CSS shows one); the tests use the first.
const field = (label: string) => screen.getAllByLabelText(label)[0] as HTMLInputElement
const row = (playerId: string, firstName: string, lastName: string, plannedOvers: number | null = null, note: string | null = null) => ({ playerId, firstName, lastName, plannedOvers, note })

function renderCard(props: Partial<BowlingPlanCardProps> = {}, plan: unknown = { rows: [] }) {
  routeApi(http, { [`GET ${PLAN}`]: plan, [`PUT ${PLAN}`]: ({ body }: { body?: { rows: unknown[] } }) => ({ rows: body?.rows ?? [] }) })
  return render(
    <QueryClientProvider client={newQueryClient()}>
      <BowlingPlanCard clubId="c1" matchId="m1" sideId="s1" players={XI} canEdit {...props} />
    </QueryClientProvider>,
  )
}

beforeEach(() => vi.clearAllMocks())

describe('BowlingPlanCard', () => {
  it('asks for the team first when there is no side or no players, and reads nothing', () => {
    renderCard({ sideId: null })
    expect(screen.getByTestId('bowling-plan-empty')).toHaveTextContent('Pick the team first, then a bowling plan can be added.')
    expect(http.get).not.toHaveBeenCalled()
  })

  it('says there is no plan yet, with the suggestion line, and Save and Clear disabled', async () => {
    renderCard()
    expect(await screen.findByTestId('bowling-plan-none')).toHaveTextContent('No bowling plan yet.')
    expect(screen.getByText('A suggestion for the team manager. It is never shown to players or parents.')).toBeInTheDocument()
    expect(screen.getByTestId('bowling-save')).toBeDisabled()
    expect(screen.getByTestId('bowling-clear')).toBeDisabled()
  })

  it('lists the saved plan in order, dropping a row whose player is no longer in the XI', async () => {
    renderCard({}, { rows: [row('p2', 'Spin', 'Master', 4, 'After the powerplay'), row('gone', 'Left', 'Out'), row('p1', 'Fast', 'Bowler', 3)] })
    expect(await screen.findByTestId('bowling-row-p2')).toBeInTheDocument()
    expect(screen.queryByTestId('bowling-row-gone')).not.toBeInTheDocument()
    const order = screen.getAllByTestId(/^bowling-row-/).map((el) => el.getAttribute('data-testid'))
    expect(order).toEqual(['bowling-row-p2', 'bowling-row-p1'])
    expect(field('Overs for Spin Master')).toHaveValue('4')
    expect(field('Note for Spin Master')).toHaveValue('After the powerplay')
  })

  it('is read only without edit rights: no handles, fields or buttons', async () => {
    renderCard({ canEdit: false }, { rows: [row('p1', 'Fast', 'Bowler', 4, 'New ball')] })
    const line = await screen.findByTestId('bowling-row-p1')
    expect(line).toHaveTextContent('4 ov · New ball')
    expect(screen.queryByTestId('bowling-save')).not.toBeInTheDocument()
    expect(screen.queryByTestId('bowling-add')).not.toBeInTheDocument()
    expect(screen.queryByTestId('drag-handle')).not.toBeInTheDocument()
  })

  it('adds a bowler from the XI who is not in the plan yet, and saves the whole plan in order', async () => {
    const user = userEvent.setup()
    renderCard({}, { rows: [row('p1', 'Fast', 'Bowler', 4)] })
    await screen.findByTestId('bowling-row-p1')

    await user.click(screen.getByTestId('bowling-add'))
    const list = screen.getByTestId('bowling-add-list')
    expect(within(list).getAllByRole('button').map((b) => b.textContent)).toEqual(['Spin Master', 'Opener One'])
    await user.click(within(list).getByRole('button', { name: 'Spin Master' }))
    await user.type(field('Overs for Spin Master'), '5')
    await user.type(field('Note for Spin Master'), '  Middle overs  ')
    await user.click(screen.getByTestId('bowling-save'))

    await waitFor(() => expect(http.put).toHaveBeenCalledWith(PLAN, { rows: [
      { playerId: 'p1', plannedOvers: 4, note: null },
      { playerId: 'p2', plannedOvers: 5, note: 'Middle overs' },
    ] }))
  })

  it('removes a bowler, and saving sends the shorter list', async () => {
    const user = userEvent.setup()
    renderCard({}, { rows: [row('p1', 'Fast', 'Bowler', 4), row('p2', 'Spin', 'Master', 4)] })
    await user.click(await screen.findByRole('button', { name: 'Remove Fast Bowler from the bowling plan' }))
    await user.click(screen.getByTestId('bowling-save'))
    await waitFor(() => expect(http.put).toHaveBeenCalledWith(PLAN, { rows: [{ playerId: 'p2', plannedOvers: 4, note: null }] }))
  })

  it('refuses overs of 0 (Save disabled, the range in words) and ignores digits above 50', async () => {
    const user = userEvent.setup()
    renderCard({}, { rows: [row('p1', 'Fast', 'Bowler', 4)] })
    await screen.findByTestId('bowling-row-p1')
    const overs = field('Overs for Fast Bowler')
    await user.clear(overs)
    await user.type(overs, '0')
    expect((await screen.findAllByText('1 to 50')).length).toBeGreaterThan(0)
    expect(screen.getByTestId('bowling-save')).toBeDisabled()
    await user.clear(overs)
    await user.type(overs, '99')
    expect(Number((overs as HTMLInputElement).value)).toBeLessThanOrEqual(50)
  })

  it('caps the plan at 11 rows: Add Bowler is disabled once the XI is all in', async () => {
    renderCard({}, { rows: [row('p1', 'Fast', 'Bowler'), row('p2', 'Spin', 'Master'), row('p3', 'Opener', 'One')] })
    await screen.findByTestId('bowling-row-p3')
    expect(screen.getByTestId('bowling-add')).toBeDisabled()
  })

  it('Clear Plan asks first and then saves an empty list', async () => {
    const user = userEvent.setup()
    renderCard({}, { rows: [row('p1', 'Fast', 'Bowler', 4)] })
    await screen.findByTestId('bowling-row-p1')
    await user.click(screen.getByTestId('bowling-clear'))
    const dialog = await screen.findByRole('dialog', { name: 'Clear Bowling Plan?' })
    expect(http.put).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole('button', { name: 'Clear Plan' }))
    await waitFor(() => expect(http.put).toHaveBeenCalledWith(PLAN, { rows: [] }))
  })

  it('shows the server message when the save fails', async () => {
    const user = userEvent.setup()
    renderCard({}, { rows: [row('p1', 'Fast', 'Bowler', 4)] })
    routeApi(http, { [`GET ${PLAN}`]: { rows: [row('p1', 'Fast', 'Bowler', 4)] }, [`PUT ${PLAN}`]: httpError(400, { detail: 'A bowler appears twice.' }) })
    await screen.findByTestId('bowling-row-p1')
    await user.type(field('Note for Fast Bowler'), 'x')
    await user.click(screen.getByTestId('bowling-save'))
    expect(await screen.findByText('A bowler appears twice.')).toBeInTheDocument()
  })

  it('shows an error line when the plan cannot be loaded', async () => {
    renderCard({}, httpError(500))
    expect(await screen.findByText("Couldn't load the bowling plan. Please try again.")).toBeInTheDocument()
  })
})
