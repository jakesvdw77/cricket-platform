import type { Meta, StoryObj } from '@storybook/react-vite'
import { TeamManagerCell } from './TeamManagerCell'

// docs/specs/164: the Team Manager cell of the Matches and Team Selection lists.
const meta: Meta<typeof TeamManagerCell> = {
  title: 'Components/TeamManagerCell',
  component: TeamManagerCell,
  args: { text: 'Armand Joubert', assigned: true },
}
export default meta

type Story = StoryObj<typeof TeamManagerCell>

export const Assigned: Story = {}
export const OnTheDay: Story = { args: { text: 'Armand Joubert (On The Day)' } }
export const Nobody: Story = { args: { text: '–', assigned: false } }
