import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../api/axiosConfig'
import { newQueryClient, routeApi } from '../../test/accountTestUtils'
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

beforeEach(() => {
  vi.clearAllMocks()
  routeApi(http, {
    [`GET ${BASE}/matches/m1/scorers`]: [{ id: 'a1', matchId: 'm1', name: 'Sam Scorer', invited: false, active: true, activeUntil: null, self: false }],
    [`GET ${BASE}/team-manager-access-hours`]: { hours: 24 },
    [`GET ${BASE}/team-managers/recent-people`]: [],
    [`POST ${BASE}/matches/m1/scorers`]: POSTED,
  })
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
})
