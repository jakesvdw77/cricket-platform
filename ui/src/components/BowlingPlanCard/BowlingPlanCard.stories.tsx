import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BowlingPlanCard } from './BowlingPlanCard'
import { bowlingPlanKey } from '../../api/matchSideApi'
import type { BowlingPlan } from '../../api/matchSideApi'

// docs/specs/164 rule 16 (Select Team page). The plan is answered from a seeded cache, so the stories need no server.
const XI = [
  { playerId: 'p1', name: 'Fast Bowler' },
  { playerId: 'p2', name: 'Spin Master' },
  { playerId: 'p3', name: 'Opener One' },
  { playerId: 'p4', name: 'Keeper Two' },
]

const seeded = (plan: BowlingPlan) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  client.setQueryData(bowlingPlanKey('club-1', 'match-1', 'side-1'), plan)
  return client
}

const SAVED: BowlingPlan = {
  rows: [
    { playerId: 'p1', firstName: 'Fast', lastName: 'Bowler', plannedOvers: 4, note: 'New ball' },
    { playerId: 'p2', firstName: 'Spin', lastName: 'Master', plannedOvers: 4, note: null },
  ],
}

const meta: Meta<typeof BowlingPlanCard> = {
  title: 'Components/BowlingPlanCard',
  component: BowlingPlanCard,
  parameters: { layout: 'padded' },
  args: { clubId: 'club-1', matchId: 'match-1', sideId: 'side-1', players: XI, canEdit: true },
}
export default meta

type Story = StoryObj<typeof BowlingPlanCard>
const withPlan = (plan: BowlingPlan): NonNullable<Story['decorators']> => [(Story) => <QueryClientProvider client={seeded(plan)}><Story /></QueryClientProvider>]

export const Saved: Story = { decorators: withPlan(SAVED) }
export const NoPlanYet: Story = { decorators: withPlan({ rows: [] }) }
export const ReadOnly: Story = { args: { canEdit: false }, decorators: withPlan(SAVED) }
export const NoTeamYet: Story = { args: { sideId: null, players: [] }, decorators: withPlan({ rows: [] }) }
