import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { AssignScorerDialog } from './AssignScorerDialog'
import { scorersKey } from '../../api/scorerAssignmentApi'
import type { ScorerAssignment } from '../../api/scorerAssignmentApi'
import { teamManagerAccessHoursKey, teamManagerRecentPeopleKey } from '../../api/teamManagerAssignmentApi'
import type { TeamManagerPerson } from '../../api/teamManagerAssignmentApi'

// docs/specs/165 (manager side). Every read is answered from a seeded cache, so the stories need no server.
const PEOPLE: TeamManagerPerson[] = [
  { firstName: 'Cathy', lastName: 'Club', email: 'cathy@club.example', source: 'CLUB_MANAGER' },
  { firstName: 'Ann', lastName: 'Lee', email: 'ann@standin.example', source: 'USED_BEFORE' },
]
const ASSIGNED: ScorerAssignment[] = [
  { id: 'a1', matchId: 'm1', name: 'Sam Scorer', invited: true, active: true, activeUntil: null, self: false },
  { id: 'a2', matchId: 'm1', name: 'Pat Past', invited: false, active: false, activeUntil: null, self: false },
]

const seeded = (people: TeamManagerPerson[], assigned: ScorerAssignment[]) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  client.setQueryData(teamManagerRecentPeopleKey('c1', 'm1'), people)
  client.setQueryData(scorersKey('c1', 'm1'), assigned)
  client.setQueryData(teamManagerAccessHoursKey('c1'), 24)
  return client
}

const meta: Meta<typeof AssignScorerDialog> = {
  title: 'Components/AssignScorerDialog',
  component: AssignScorerDialog,
  parameters: { layout: 'fullscreen' },
  args: { open: true, onClose: () => undefined, clubId: 'c1', matchId: 'm1', matchLabel: 'Riverside U15 A v Coastal U15, Sun 8 Nov 14:00' },
}
export default meta

type Story = StoryObj<typeof AssignScorerDialog>
const withData = (people: TeamManagerPerson[], assigned: ScorerAssignment[]): NonNullable<Story['decorators']> => [
  (Story) => <QueryClientProvider client={seeded(people, assigned)}><Story /></QueryClientProvider>,
]

export const WithScorers: Story = { decorators: withData(PEOPLE, ASSIGNED) }
export const NobodyAssigned: Story = { decorators: withData([], []) }
