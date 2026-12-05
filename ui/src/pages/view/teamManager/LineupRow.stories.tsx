import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, within } from 'storybook/test'
import { LineupRow } from './LineupRow'
import { tmPlayer } from '../../../test/teamManagerFixtures'

// docs/specs/164: one player of the line-up. No number in the list; one phone button opens the contact dialog. Dark Hub ground.
const meta: Meta<typeof LineupRow> = {
  title: 'Hub/TeamManager/LineupRow',
  component: LineupRow,
  decorators: [
    (Story) => (
      <ul style={{ margin: 0, padding: 16, maxWidth: 420, background: '#14110d', color: '#f4ecd8' }}>
        <Story />
      </ul>
    ),
  ],
  args: { position: 1, player: tmPlayer({ firstName: 'Opener', lastName: 'One', shirtNumber: 7, captain: true }) },
}
export default meta

type Story = StoryObj<typeof LineupRow>

export const Captain: Story = {}
export const Keeper: Story = { args: { position: 2, player: tmPlayer({ firstName: 'Keeper', lastName: 'Two', shirtNumber: 21, keeper: true }) } }
export const TwelfthMan: Story = { args: { position: '12th', player: tmPlayer({ firstName: 'Twelfth', lastName: 'Man', twelfth: true }) } }
export const Squad: Story = { args: { position: undefined } }
export const NoNumberOnFile: Story = { args: { player: tmPlayer({ contacts: [] }) } }
export const JuniorWithTwoContacts: Story = {
  args: { player: tmPlayer({ firstName: 'Jun', lastName: 'Ior', contacts: [{ label: 'Parent: Pat Ior', phone: '082 333 4444' }, { label: 'Second contact', phone: '082 555 6666' }] }) },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Show contact number for Jun Ior' }))
    const dialog = await within(canvasElement.ownerDocument.body).findByRole('dialog', { name: 'Jun Ior' })
    await expect(within(dialog).getAllByRole('link', { name: 'Call Number' })).toHaveLength(2)
  },
}
