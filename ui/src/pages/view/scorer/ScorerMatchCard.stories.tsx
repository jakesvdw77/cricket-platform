import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { MemoryRouter } from 'react-router-dom'
import { ScorerMatchCard } from './ScorerMatchCard'
import { scSummary } from '../../../test/scorerFixtures'

// docs/specs/165: one match of My Matches on the dark Hub ground. A far-off date, so no forecast read is made.
const meta: Meta<typeof ScorerMatchCard> = {
  title: 'Hub/Scorer/ScorerMatchCard',
  component: ScorerMatchCard,
  decorators: [
    (Story) => (
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <div style={{ maxWidth: 420, padding: 16, background: '#14110d', color: '#f4ecd8' }}>
            <Story />
          </div>
        </MemoryRouter>
      </QueryClientProvider>
    ),
  ],
  args: { match: scSummary(), now: new Date(2026, 10, 7, 12, 0, 0) },
}
export default meta

type Story = StoryObj<typeof ScorerMatchCard>

export const Upcoming: Story = {}
export const WithAccessEnd: Story = { args: { match: scSummary({ accessEndsAt: '2099-11-09T09:00:00' }) } }
export const Friendly: Story = { args: { match: scSummary({ leagueName: null }) } }
