import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, within } from 'storybook/test'
import { AssignTeamManagerDialog } from './AssignTeamManagerDialog'
import {
  teamManagerAccessHoursKey,
  teamManagerLeagueOptionsKey,
  teamManagerRecentPeopleKey,
  teamManagersKey,
} from '../../api/teamManagerAssignmentApi'
import type { TeamManagerAssignment, TeamManagerPerson } from '../../api/teamManagerAssignmentApi'

// docs/specs/164 (manager side) and rule 22. Every read is answered from a seeded cache, so the stories need no server.
const PEOPLE: TeamManagerPerson[] = [
  { firstName: 'Cathy', lastName: 'Club', email: 'cathy@club.example', source: 'CLUB_MANAGER' },
  { firstName: 'Ann', lastName: 'Lee', email: 'ann@standin.example', source: 'USED_BEFORE' },
]
const ASSIGNED: TeamManagerAssignment[] = [
  { id: 'a1', teamId: 't1', name: 'Armand Joubert', kind: 'SEASON', scopeLabel: '2099/2100', seasonId: 's1', leagueSeasonId: null, matchId: null, invited: false, active: true, activeUntil: null, self: false },
  { id: 'a2', teamId: 't1', name: 'Sam Stand-In', kind: 'MATCH', scopeLabel: 'Sun 8 Nov', seasonId: null, leagueSeasonId: null, matchId: 'm1', invited: true, active: true, activeUntil: null, self: false },
]

const seeded = (people: TeamManagerPerson[], assigned: TeamManagerAssignment[]) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  client.setQueryData(teamManagerRecentPeopleKey('c1'), people)
  client.setQueryData(teamManagersKey('c1', 't1'), assigned)
  client.setQueryData(teamManagerAccessHoursKey('c1'), 24)
  client.setQueryData(teamManagerLeagueOptionsKey('c1', 't1', 's1'), [{ leagueId: 'l1', leagueName: 'TVL Division 1', leagueSeasonId: 'ls1' }])
  return client
}

const meta: Meta<typeof AssignTeamManagerDialog> = {
  title: 'Components/AssignTeamManagerDialog',
  component: AssignTeamManagerDialog,
  parameters: { layout: 'fullscreen' },
  args: {
    open: true,
    onClose: () => undefined,
    clubId: 'c1',
    teamId: 't1',
    teamName: 'Riverside U15 A',
    sectionId: 'sec1',
    seasons: [{ id: 's1', label: '2099/2100' }],
    seasonId: 's1',
    matches: [{ id: 'm1', label: 'Sun 8 Nov, Riverside U15 A v Coastal U15' }],
    matchId: 'm1',
    matchLabel: 'Sun 8 Nov, Riverside U15 A v Coastal U15',
  },
}
export default meta

type Story = StoryObj<typeof AssignTeamManagerDialog>
const withData = (people: TeamManagerPerson[], assigned: TeamManagerAssignment[]): NonNullable<Story['decorators']> => [
  (Story) => <QueryClientProvider client={seeded(people, assigned)}><Story /></QueryClientProvider>,
]

export const WholeSeason: Story = { args: { initialKind: 'SEASON' }, decorators: withData(PEOPLE, ASSIGNED) }
export const ThisMatchOnly: Story = { args: { initialKind: 'MATCH' }, decorators: withData(PEOPLE, ASSIGNED) }
export const NobodyPickedBefore: Story = { args: { initialKind: 'MATCH' }, decorators: withData([], []) }

// Typing filters the picker by name or email, and choosing someone fills the three fields.
export const PickSomeoneUsedBefore: Story = {
  args: { initialKind: 'MATCH' },
  decorators: withData(PEOPLE, ASSIGNED),
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const picker = await body.findByRole('combobox', { name: 'Find A Club Manager Or Someone Used Before' })
    await userEvent.type(picker, 'ann@')
    await userEvent.click(await body.findByRole('option', { name: 'Ann Lee (ann@standin.example)' }))
    await expect(body.getByLabelText('Email')).toHaveValue('ann@standin.example')
    await expect(body.getByLabelText('First Name')).toHaveValue('Ann')
  },
}
