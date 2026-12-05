import type { Meta, StoryObj } from '@storybook/react-vite'
import { ScorerSideCard } from './ScorerSideCard'
import { scSide } from '../../../test/scorerFixtures'

// docs/specs/165 rules 5, 14 and 15: one side of the match on the dark Hub ground. The rows are LineupRow without contact data.
const meta: Meta<typeof ScorerSideCard> = {
  title: 'Hub/Scorer/ScorerSideCard',
  component: ScorerSideCard,
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 420, padding: 16, background: '#14110d', color: '#f4ecd8' }}>
        <Story />
      </div>
    ),
  ],
  args: { side: scSide() },
}
export default meta

type Story = StoryObj<typeof ScorerSideCard>

export const Announced: Story = {}
export const NotAnnounced: Story = { args: { side: scSide({ announced: false, lineup: [] }) } }
export const NoLineupHeld: Story = { args: { side: scSide({ teamName: 'Coastal U15', home: false, announced: false, lineupOnRecord: false, lineup: [] }) } }
