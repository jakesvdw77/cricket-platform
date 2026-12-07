import type { Meta, StoryObj } from '@storybook/react-vite'
import { CallNumberDialog } from './CallNumberDialog'

const meta: Meta<typeof CallNumberDialog> = {
  title: 'Components/CallNumberDialog',
  component: CallNumberDialog,
  args: { title: 'Sam Jones', onClose: () => {} },
}
export default meta

type Story = StoryObj<typeof CallNumberDialog>

export const OneNumber: Story = { args: { lines: [{ phone: '082 555 0100' }] } }
export const SeveralNumbers: Story = { args: { lines: [{ label: 'Mother', phone: '082 555 0100' }, { label: 'Father', phone: '083 555 0111' }] } }
export const Loading: Story = { args: { status: 'Loading' } }
