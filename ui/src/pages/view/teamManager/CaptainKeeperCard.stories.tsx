import type { Meta, StoryObj } from '@storybook/react-vite'
import { CaptainKeeperCard } from './CaptainKeeperCard'
import { tmPlayer } from '../../../test/teamManagerFixtures'

// docs/specs/164 rule 5: Captain and Wicketkeeper at the top of the match page.
const meta: Meta<typeof CaptainKeeperCard> = {
  title: 'Hub/TeamManager/CaptainKeeperCard',
  component: CaptainKeeperCard,
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 520, padding: 16, background: '#14110d', color: '#f4ecd8' }}>
        <Story />
      </div>
    ),
  ],
}
export default meta

type Story = StoryObj<typeof CaptainKeeperCard>

const captain = tmPlayer({ firstName: 'Opener', lastName: 'One', shirtNumber: 7, captain: true })
const keeper = tmPlayer({ firstName: 'Keeper', lastName: 'Two', shirtNumber: 21, keeper: true })

export const Both: Story = { args: { captain, keeper } }
export const SamePerson: Story = { args: { captain: tmPlayer({ firstName: 'Sole', lastName: 'Leader', captain: true, keeper: true }), keeper: tmPlayer({ firstName: 'Sole', lastName: 'Leader', captain: true, keeper: true }) } }
export const NotChosenYet: Story = { args: { captain: null, keeper: null } }
