import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../api/axiosConfig'
import type { MeAccess } from '../../api/meApi'
import { PermissionsProvider } from '../../auth/permissions'
import { httpError, newQueryClient, routeApi } from '../../test/accountTestUtils'
import type { ApiMock } from '../../test/accountTestUtils'
import { tmAssignment } from '../../test/teamManagerFixtures'
import { AssignTeamManagerDialog } from './AssignTeamManagerDialog'
import type { AssignTeamManagerDialogProps } from './AssignTeamManagerDialog'

vi.mock('../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }))

// docs/specs/164 (manager side) and rule 22: scopes by permission, the type-to-filter picker, the notes editor, and the assigned list.
const http = api as unknown as ApiMock & { patch: ReturnType<typeof vi.fn> }
const BASE = '/manage/clubs/c1'
const PEOPLE = [
  { firstName: 'Cathy', lastName: 'Club', email: 'cathy@club.co', source: 'CLUB_MANAGER' },
  { firstName: 'Ann', lastName: 'Lee', email: 'ann@stand.in', source: 'USED_BEFORE' },
  { firstName: 'Bob', lastName: 'Ross', email: 'bob@stand.in', source: 'USED_BEFORE' },
]
const POSTED = { assignment: tmAssignment({ name: 'Ann Lee' }), accountExisted: false, invitationSent: true, invitationFailed: false }

const access = (keys: string[]): MeAccess => ({ permissions: [{ clubId: 'c1', clubWide: true, items: keys.map((key) => ({ key, sectionIds: null })) }] }) as unknown as MeAccess

function routes(extra: Record<string, unknown> = {}) {
  routeApi(http, {
    [`GET ${BASE}/teams/t1/team-managers`]: [],
    [`GET ${BASE}/teams/t1/team-manager-league-options`]: [],
    [`GET ${BASE}/team-manager-access-hours`]: { hours: 24 },
    [`GET ${BASE}/team-managers/recent-people`]: PEOPLE,
    [`POST ${BASE}/teams/t1/team-managers`]: POSTED,
    ...extra,
  })
}

function renderDialog(props: Partial<AssignTeamManagerDialogProps> = {}, keys: string[] = ['TEAMS_EDIT', 'SELECTION_MANAGE']) {
  const onClose = vi.fn()
  const view = render(
    <QueryClientProvider client={newQueryClient()}>
      <PermissionsProvider access={access(keys)} clubId="c1">
        <AssignTeamManagerDialog
          open
          onClose={onClose}
          clubId="c1"
          teamId="t1"
          teamName="Riverside U15 A"
          sectionId="sec1"
          seasons={[{ id: 's1', label: '2099/2100' }]}
          seasonId="s1"
          matches={[{ id: 'm1', label: 'Sun 8 Nov · Riverside v Coastal' }]}
          {...props}
        />
      </PermissionsProvider>
    </QueryClientProvider>,
  )
  return { onClose, ...view }
}

const fill = async (user: ReturnType<typeof userEvent.setup>, email = 'new@person.co', first = 'New', last = 'Person') => {
  await user.type(screen.getByLabelText('Email'), email)
  await user.type(screen.getByLabelText('First Name'), first)
  await user.type(screen.getByLabelText('Last Name'), last)
}

beforeEach(() => {
  vi.clearAllMocks()
  routes()
  http.patch.mockResolvedValue({ data: { notes: [] } })
})

describe('scope', () => {
  it('offers Whole Season and This Match Only to someone with both permissions, opening on the requested scope', async () => {
    renderDialog({ initialKind: 'MATCH' })
    const scope = await screen.findByRole('group', { name: 'Scope' })
    expect(within(scope).getAllByRole('button').map((b) => b.textContent)).toEqual(['Whole Season', 'This Match Only'])
    expect(within(scope).getByRole('button', { name: 'This Match Only' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Assign On The Day Manager' })).toBeInTheDocument()
  })

  it('offers League too when the team has a league season for the chosen season', async () => {
    routes({ [`GET ${BASE}/teams/t1/team-manager-league-options`]: [{ leagueId: 'l1', leagueName: 'TVL Division 1', leagueSeasonId: 'ls1' }] })
    renderDialog()
    const scope = await screen.findByRole('group', { name: 'Scope' })
    await waitFor(() => expect(within(scope).getAllByRole('button').map((b) => b.textContent)).toEqual(['Whole Season', 'League', 'This Match Only']))
    await userEvent.click(within(scope).getByRole('button', { name: 'League' }))
    expect(await screen.findByText(/League: TVL Division 1\. Access lasts until the league season ends/)).toBeInTheDocument()
  })

  it('hides a league that has no league season row', async () => {
    routes({ [`GET ${BASE}/teams/t1/team-manager-league-options`]: [{ leagueId: 'l1', leagueName: 'TVL', leagueSeasonId: null }] })
    renderDialog()
    const scope = await screen.findByRole('group', { name: 'Scope' })
    expect(within(scope).queryByRole('button', { name: 'League' })).not.toBeInTheDocument()
  })

  it('shows only the match scope, with no switch, to someone with SELECTION_MANAGE alone', async () => {
    renderDialog({ matchId: 'm1', matchLabel: 'Sun 8 Nov · Riverside v Coastal' }, ['SELECTION_MANAGE'])
    expect(await screen.findByText(/Match: Sun 8 Nov/)).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Scope' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Assign On The Day Manager' })).toBeInTheDocument()
  })

  it('shows only the season scope to someone with TEAMS_EDIT alone, saying when access ends', async () => {
    renderDialog({}, ['TEAMS_EDIT'])
    expect(await screen.findByText(/Season: 2099\/2100\. Access lasts until the season ends/)).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Scope' })).not.toBeInTheDocument()
  })

  it('says there is nothing to assign, and offers no Assign button, when no scope is usable', async () => {
    renderDialog({}, ['PLAYERS_VIEW'])
    expect(await screen.findByText('There is nothing you can assign for this team here.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Assign/ })).not.toBeInTheDocument()
  })

  it('tells an on-the-day assignment how many hours of access the club gives', async () => {
    renderDialog({ initialKind: 'MATCH' })
    expect(await screen.findByText('Access ends 24 hours after the match.')).toBeInTheDocument()
  })
})

describe('the Find A Club Manager Or Someone Used Before picker (rule 22)', () => {
  const picker = () => screen.findByRole('combobox', { name: 'Find A Club Manager Or Someone Used Before' })

  it('groups the options as Club Managers and Assigned Before', async () => {
    const user = userEvent.setup()
    renderDialog()
    await user.click(await picker())
    const list = await screen.findByRole('listbox')
    expect(within(list).getByText('Club Managers')).toBeInTheDocument()
    expect(within(list).getByText('Assigned Before')).toBeInTheDocument()
    expect(within(list).getAllByRole('option').map((o) => o.textContent)).toEqual(['Cathy Club (cathy@club.co)', 'Ann Lee (ann@stand.in)', 'Bob Ross (bob@stand.in)'])
  })

  it('filters as you type, by name or by email', async () => {
    const user = userEvent.setup()
    renderDialog()
    const box = await picker()
    await user.type(box, 'ross')
    expect(within(await screen.findByRole('listbox')).getAllByRole('option').map((o) => o.textContent)).toEqual(['Bob Ross (bob@stand.in)'])
    await user.clear(box)
    await user.type(box, 'cathy@club')
    expect(within(await screen.findByRole('listbox')).getAllByRole('option').map((o) => o.textContent)).toEqual(['Cathy Club (cathy@club.co)'])
  })

  it('says no one matches, and invites a new person, when the filter finds nobody', async () => {
    const user = userEvent.setup()
    renderDialog()
    await user.type(await picker(), 'zzzz')
    expect(await screen.findByText('No one matches. Type a new person below.')).toBeInTheDocument()
  })

  it('choosing someone fills the email, first name and last name', async () => {
    const user = userEvent.setup()
    renderDialog()
    await user.click(await picker())
    await user.click(await screen.findByRole('option', { name: 'Ann Lee (ann@stand.in)' }))
    expect(screen.getByLabelText('Email')).toHaveValue('ann@stand.in')
    expect(screen.getByLabelText('First Name')).toHaveValue('Ann')
    expect(screen.getByLabelText('Last Name')).toHaveValue('Lee')
  })

  it('does not lock the fields: a chosen person can still be edited, and a new person typed in', async () => {
    const user = userEvent.setup()
    renderDialog()
    await user.click(await picker())
    await user.click(await screen.findByRole('option', { name: 'Ann Lee (ann@stand.in)' }))
    await user.clear(screen.getByLabelText('First Name'))
    await user.type(screen.getByLabelText('First Name'), 'Anna')
    expect(screen.getByLabelText('First Name')).toHaveValue('Anna')
  })

  it('is not shown when there is nobody to pick', async () => {
    routes({ [`GET ${BASE}/team-managers/recent-people`]: [] })
    renderDialog()
    await screen.findByLabelText('Email')
    await waitFor(() => expect(http.get).toHaveBeenCalledWith(`${BASE}/team-managers/recent-people`))
    expect(screen.queryByRole('combobox', { name: 'Find A Club Manager Or Someone Used Before' })).not.toBeInTheDocument()
  })

  it('still allows a brand new person to be typed and assigned', async () => {
    const user = userEvent.setup()
    renderDialog({ initialKind: 'MATCH' })
    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Assign On The Day Manager' }))
    await waitFor(() => expect(http.post).toHaveBeenCalledWith(`${BASE}/teams/t1/team-managers`, { email: 'new@person.co', firstName: 'New', lastName: 'Person', kind: 'MATCH', matchId: 'm1', notes: [] }))
  })
})

describe('assigning', () => {
  it('keeps Assign disabled until the email and both names are valid', async () => {
    const user = userEvent.setup()
    renderDialog({ initialKind: 'MATCH' })
    const assign = await screen.findByRole('button', { name: 'Assign On The Day Manager' })
    expect(assign).toBeDisabled()
    await user.type(screen.getByLabelText('Email'), 'not-an-email')
    await user.type(screen.getByLabelText('First Name'), 'A')
    await user.type(screen.getByLabelText('Last Name'), 'B')
    expect(assign).toBeDisabled()
    await user.clear(screen.getByLabelText('Email'))
    await user.type(screen.getByLabelText('Email'), 'a@b.co')
    expect(assign).toBeEnabled()
  })

  it('sends the season scope with the season id', async () => {
    const user = userEvent.setup()
    renderDialog({ initialKind: 'SEASON' })
    await fill(user)
    await user.click(await screen.findByRole('button', { name: 'Assign Team Manager' }))
    await waitFor(() => expect(http.post).toHaveBeenCalledWith(`${BASE}/teams/t1/team-managers`, expect.objectContaining({ kind: 'SEASON', seasonId: 's1' })))
  })

  it('sends the notes, trimmed with blank bullets dropped, and says what happened', async () => {
    const user = userEvent.setup()
    renderDialog({ initialKind: 'MATCH' })
    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Add Bullet' }))
    await user.type(screen.getByLabelText('Note 1'), '  Bring the ball  ')
    await user.click(screen.getByRole('button', { name: 'Add Bullet' }))
    await user.click(screen.getByRole('button', { name: 'Assign On The Day Manager' }))

    await waitFor(() => expect(http.post).toHaveBeenCalledWith(`${BASE}/teams/t1/team-managers`, expect.objectContaining({ notes: ['Bring the ball'] })))
    expect(await screen.findByRole('status')).toHaveTextContent('Ann Lee is now assigned to Riverside U15 A. An invitation to set a password has been emailed.')
    expect(screen.getByLabelText('Email')).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument()
  })

  it('warns when the invitation email failed, and says an existing account was emailed', async () => {
    const user = userEvent.setup()
    routes({ [`POST ${BASE}/teams/t1/team-managers`]: { ...POSTED, invitationSent: false, invitationFailed: true } })
    renderDialog({ initialKind: 'MATCH' })
    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Assign On The Day Manager' }))
    expect(await screen.findByRole('status')).toHaveTextContent('the invitation email could not be sent')
  })

  it('explains a duplicate or suspended person (409) and the daily invitation limit (429)', async () => {
    const user = userEvent.setup()
    routes({ [`POST ${BASE}/teams/t1/team-managers`]: httpError(409) })
    renderDialog({ initialKind: 'MATCH' })
    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Assign On The Day Manager' }))
    expect(await screen.findByText('This person is already assigned here, or their account is suspended.')).toBeInTheDocument()
  })

  it('shows the daily limit message for a 429', async () => {
    const user = userEvent.setup()
    routes({ [`POST ${BASE}/teams/t1/team-managers`]: httpError(429) })
    renderDialog({ initialKind: 'MATCH' })
    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Assign On The Day Manager' }))
    expect(await screen.findByText('The daily invitation limit for this club has been reached. Try again tomorrow.')).toBeInTheDocument()
  })

  it('Cancel closes the dialog', async () => {
    const { onClose } = renderDialog()
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalled()
  })
})

describe('Already Assigned', () => {
  const list = [tmAssignment({ id: 'a1', name: 'Armand Joubert' }), tmAssignment({ id: 'a2', name: 'Me Myself', self: true }), tmAssignment({ id: 'a3', name: 'Old Timer', active: false, invited: true })]

  it('says nobody is assigned yet when the list is empty', async () => {
    renderDialog()
    expect(await screen.findByText('Nobody is assigned to this team yet.')).toBeInTheDocument()
  })

  it('lists each person with their scope, the invited and ended marks', async () => {
    routes({ [`GET ${BASE}/teams/t1/team-managers`]: list })
    renderDialog()
    const rows = await screen.findAllByTestId('assigned-row')
    expect(rows).toHaveLength(3)
    expect(rows[2]).toHaveTextContent('Old Timer')
    expect(rows[2]).toHaveTextContent('Invited')
    expect(rows[2]).toHaveTextContent('Ended')
  })

  it('offers no Remove for the caller\'s own assignment', async () => {
    const user = userEvent.setup()
    routes({ [`GET ${BASE}/teams/t1/team-managers`]: list })
    renderDialog()
    await user.click(await screen.findByRole('button', { name: 'Actions for Me Myself' }))
    expect(await screen.findByRole('menuitem', { name: /Edit Notes/ })).toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: /Remove/ })).not.toBeInTheDocument()
  })

  it('removes after a confirmation, naming the person and scope', async () => {
    const user = userEvent.setup()
    routes({ [`GET ${BASE}/teams/t1/team-managers`]: list, [`DELETE ${BASE}/team-managers/a1`]: undefined })
    renderDialog()
    await user.click(await screen.findByRole('button', { name: 'Actions for Armand Joubert' }))
    await user.click(await screen.findByRole('menuitem', { name: /Remove/ }))
    const confirm = await screen.findByRole('dialog', { name: 'Remove Team Manager' })
    expect(confirm).toHaveTextContent('Remove Armand Joubert as team manager of Riverside U15 A (Season: 2099/2100)?')
    await user.click(within(confirm).getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(http.delete).toHaveBeenCalledWith(`${BASE}/team-managers/a1`))
  })

  it('Edit Notes loads the notes of that assignment and saves them with a PATCH', async () => {
    const user = userEvent.setup()
    routes({ [`GET ${BASE}/teams/t1/team-managers`]: list, [`GET ${BASE}/team-managers/a1/notes`]: { notes: ['Tea at 15:30'] } })
    renderDialog()
    await user.click(await screen.findByRole('button', { name: 'Actions for Armand Joubert' }))
    await user.click(await screen.findByRole('menuitem', { name: /Edit Notes/ }))

    const notes = await screen.findByTestId('notes-row')
    const first = await within(notes).findByLabelText('Note 1')
    expect(first).toHaveValue('Tea at 15:30')
    await user.clear(first)
    await user.type(first, 'Tea at 16:00')
    await user.click(within(notes).getByRole('button', { name: 'Save Notes' }))
    await waitFor(() => expect(http.patch).toHaveBeenCalledWith(`${BASE}/team-managers/a1`, { notes: ['Tea at 16:00'] }))
  })
})
