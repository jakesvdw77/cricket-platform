import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TeamManagerMatchCard } from './TeamManagerMatchCard'
import { tmSummary } from '../../../test/teamManagerFixtures'

// docs/specs/164: one match of My Matches on the dark Hub ground. A far-off date, so no forecast read is made.
const meta: Meta<typeof TeamManagerMatchCard> = {
  title: 'Hub/TeamManager/TeamManagerMatchCard',
  component: TeamManagerMatchCard,
  decorators: [
    (Story) => (
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <div style={{ maxWidth: 420, padding: 16, background: '#14110d', color: '#f4ecd8' }}>
          <Story />
        </div>
      </QueryClientProvider>
    ),
  ],
  args: { match: tmSummary(), now: new Date(2026, 10, 7, 12, 0, 0) },
}
export default meta

type Story = StoryObj<typeof TeamManagerMatchCard>

export const Season: Story = {}
export const Announced: Story = { args: { match: tmSummary({ announced: true, kind: 'LEAGUE' }) } }
export const OnTheDay: Story = { args: { match: tmSummary({ kind: 'MATCH', accessEndsAt: '2099-11-09T09:00:00' }) } }
