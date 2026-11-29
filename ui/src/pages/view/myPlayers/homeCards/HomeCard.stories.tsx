import type { Meta, StoryObj } from '@storybook/react-vite'
import { MemoryRouter } from 'react-router-dom'
import { HomeCard } from './HomeCard'

// docs/specs/162: one Hub Home card, an attention card (gold edge, a button) and a quiet card.
const meta: Meta<typeof HomeCard> = {
  title: 'Hub/HomeCard',
  component: HomeCard,
  decorators: [
    (Story) => (
      <MemoryRouter>
        <div style={{ maxWidth: 320, background: '#14110d', padding: 16 }}>
          <Story />
        </div>
      </MemoryRouter>
    ),
  ],
}
export default meta
type Story = StoryObj<typeof HomeCard>

export const Attention: Story = {
  args: {
    card: {
      id: 'polls',
      kind: 'polls',
      tone: 'attention',
      kicker: 'Polls',
      chip: '2 to answer',
      headline: 'Villagers v Eagles',
      detail: 'Closes Fri 17:00 · 1 more',
      accent: 'next',
      to: '/account/players/k1/polls/availability?from=home#poll-p1',
      action: { label: 'Answer Now', to: '/account/players/k1/polls/availability?from=home#poll-p1' },
    },
  },
}

export const Quiet: Story = {
  args: {
    card: {
      id: 'nextMatch',
      kind: 'nextMatch',
      tone: 'quiet',
      kicker: 'Next Match',
      chip: 'in 6 days',
      headline: 'Villagers v Eagles',
      detail: 'Sat 14 Nov, 09:00 · Main Oval',
      note: 'Sam is available',
      accent: 'next',
      to: '/account/players/k1/schedule/matches/n1?from=home',
    },
  },
}
