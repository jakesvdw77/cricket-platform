import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, within } from 'storybook/test'
import { TeamManagerAccessHoursField } from './TeamManagerAccessHoursField'

// docs/specs/164 (Club Profile): saves on blur, 1 to 168 hours.
const meta: Meta<typeof TeamManagerAccessHoursField> = {
  title: 'Components/TeamManagerAccessHoursField',
  component: TeamManagerAccessHoursField,
  args: { value: 24, onSave: () => undefined },
}
export default meta

type Story = StoryObj<typeof TeamManagerAccessHoursField>

export const Default: Story = {}
export const Loading: Story = { args: { value: undefined } }
export const SaveFailed: Story = { args: { error: new Error('x') } }

// An out of range figure shows the range in words and is never sent.
export const InvalidFigure: Story = {
  render: (args) => {
    const [value] = useState(24)
    return <TeamManagerAccessHoursField {...args} value={value} />
  },
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByRole('textbox', { name: 'On-the-day manager access, hours after the match' })
    await userEvent.clear(field)
    await expect(within(canvasElement).getByText('Enter a whole number from 1 to 168.')).toBeInTheDocument()
  },
}
