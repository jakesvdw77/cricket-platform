import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../api/axiosConfig'
import { httpError, newQueryClient, routeApi } from '../../test/accountTestUtils'
import type { ApiMock } from '../../test/accountTestUtils'
import { AssignScorerDialog } from './AssignScorerDialog'

vi.mock('../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }))

// docs/specs/165 (manager side): the Assign Scorer dialog.
const http = api as unknown as ApiMock
const BASE = '/manage/clubs/c1'
const POSTED = {
  assignment: { id: 'a9', matchId: 'm1', name: 'Ann Lee', invited: true, active: true, activeUntil: null, self: false },
  accountExisted: false,
  invitationSent: true,
  invitationFailed: false,
}

const PEOPLE = [
  { firstName: 'Cathy', lastName: 'Club', email: 'cathy@club.co', source: 'CLUB_MANAGER' },
  { firstName: 'Ann', lastName: 'Lee', email: 'ann@stand.in', source: 'USED_BEFORE' },
]
const LIST = [
  { id: 'a1', matchId: 'm1', name: 'Sam Scorer', invited: false, active: true, activeUntil: null, self: false },
  { id: 'a2', matchId: 'm1', name: 'Me Myself', invited: true, active: true, activeUntil: null, self: true },
  { id: 'a3', matchId: 'm1', name: 'Pat Past', invited: false, active: false, activeUntil: null, self: false },
]

function routes(extra: Record<string, unknown> = {}) {
  routeApi(http, {
    [`GET ${BASE}/matches/m1/scorers`]: LIST,
    [`GET ${BASE}/team-manager-access-hours`]: { hours: 24 },
    [`GET ${BASE}/team-managers/recent-people`]: PEOPLE,
    [`POST ${BASE}/matches/m1/scorers`]: POSTED,
    ...extra,
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  routes()
})

const renderDialog = () =>
  render(
    <QueryClientProvider client={newQueryClient()}>
      <AssignScorerDialog open onClose={vi.fn()} clubId="c1" matchId="m1" matchLabel="Riverside v Coastal" />
    </QueryClientProvider>,
  )

describe('AssignScorerDialog', () => {
  it('says what the scorer sees and when access ends, lists who is assigned, and has no notes field', async () => {
    renderDialog()
    expect(await screen.findByText('Access ends 24 hours after the match.')).toBeInTheDocument()
    expect(screen.getByText(/shirt numbers, and no contact details/)).toBeInTheDocument()
    expect(await screen.findByText('Sam Scorer')).toBeInTheDocument()
    expect(screen.queryByText(/Notes For/)).not.toBeInTheDocument()
  })

  it('assigns a new person and says an invitation was emailed', async () => {
    const user = userEvent.setup()
    renderDialog()
    await user.type(screen.getByLabelText('Email'), 'ann@stand.in')
    await user.type(screen.getByLabelText('First Name'), 'Ann')
    await user.type(screen.getByLabelText('Last Name'), 'Lee')
    await user.click(screen.getByRole('button', { name: 'Assign Scorer' }))
    expect(await screen.findByText(/Ann Lee is now assigned to this match as Match Scorer\. An invitation/)).toBeInTheDocument()
    expect(http.post).toHaveBeenCalledWith(`${BASE}/matches/m1/scorers`, { email: 'ann@stand.in', firstName: 'Ann', lastName: 'Lee' })
  })

  it('lists who is assigned with Invited, Active and Ended, tags the caller\'s own row You, and has no notes field', async () => {
    renderDialog()
    const rows = await screen.findAllByTestId('assigned-row')
    expect(rows).toHaveLength(3)
    expect(rows[0]).toHaveTextContent('Sam Scorer')
    expect(rows[0]).toHaveTextContent('Active')
    expect(rows[0]).not.toHaveTextContent('You')
    expect(rows[1]).toHaveTextContent('Me Myself')
    expect(rows[1]).toHaveTextContent('Invited')
    expect(within(rows[1]).getByText('You')).toBeInTheDocument()
    expect(rows[2]).toHaveTextContent('Ended')
  })

  it('offers Remove on the caller\'s own row, and removes after a confirmation naming the person', async () => {
    const user = userEvent.setup()
    routes({ [`DELETE ${BASE}/scorers/a2`]: undefined })
    renderDialog()
    await user.click(await screen.findByRole('button', { name: 'Actions for Me Myself' }))
    await user.click(await screen.findByRole('menuitem', { name: /Remove/ }))
    const confirm = await screen.findByRole('dialog', { name: 'Remove Match Scorer' })
    expect(confirm).toHaveTextContent('Remove Me Myself as Match Scorer of this match?')
    await user.click(within(confirm).getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(http.delete).toHaveBeenCalledWith(`${BASE}/scorers/a2`))
  })

  it('says so when no scorer is assigned yet', async () => {
    routes({ [`GET ${BASE}/matches/m1/scorers`]: [] })
    renderDialog()
    expect(await screen.findByText('No scorer is assigned to this match yet.')).toBeInTheDocument()
  })

  it('choosing someone from the picker fills the three fields, ready to assign', async () => {
    const user = userEvent.setup()
    renderDialog()
    await user.click(await screen.findByRole('combobox', { name: 'Find A Club Manager Or Someone Used Before' }))
    const list = await screen.findByRole('listbox')
    expect(within(list).getByText('Club Managers')).toBeInTheDocument()
    expect(within(list).getByText('Assigned Before')).toBeInTheDocument()
    await user.click(within(list).getByRole('option', { name: 'Ann Lee (ann@stand.in)' }))
    expect(screen.getByLabelText('Email')).toHaveValue('ann@stand.in')
    expect(screen.getByLabelText('First Name')).toHaveValue('Ann')
    expect(screen.getByRole('button', { name: 'Assign Scorer' })).toBeEnabled()
  })

  it('keeps Assign Scorer disabled until the email and both names are valid', async () => {
    const user = userEvent.setup()
    renderDialog()
    const assign = screen.getByRole('button', { name: 'Assign Scorer' })
    expect(assign).toBeDisabled()
    await user.type(screen.getByLabelText('Email'), 'not-an-email')
    await user.type(screen.getByLabelText('First Name'), 'Ann')
    await user.type(screen.getByLabelText('Last Name'), 'Lee')
    expect(assign).toBeDisabled()
  })

  it('explains a duplicate or suspended person (409) and the daily invitation limit (429)', async () => {
    const user = userEvent.setup()
    routes({ [`POST ${BASE}/matches/m1/scorers`]: httpError(409) })
    renderDialog()
    await user.type(screen.getByLabelText('Email'), 'ann@stand.in')
    await user.type(screen.getByLabelText('First Name'), 'Ann')
    await user.type(screen.getByLabelText('Last Name'), 'Lee')
    await user.click(screen.getByRole('button', { name: 'Assign Scorer' }))
    expect(await screen.findByText('This person is already a scorer of this match, or their account is suspended.')).toBeInTheDocument()

    routes({ [`POST ${BASE}/matches/m1/scorers`]: httpError(429) })
    await user.click(screen.getByRole('button', { name: 'Assign Scorer' }))
    expect(await screen.findByText('The daily invitation limit for this club has been reached. Try again tomorrow.')).toBeInTheDocument()
  })
})
