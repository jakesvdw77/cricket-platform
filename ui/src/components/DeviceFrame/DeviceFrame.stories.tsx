import type { Meta, StoryObj } from '@storybook/react-vite'
import { Box } from '@mui/material'
import { DeviceFrame } from './DeviceFrame'

const meta: Meta<typeof DeviceFrame> = {
  title: 'Components/DeviceFrame',
  component: DeviceFrame,
  args: { children: <Box component="video" controls sx={{ bgcolor: 'grey.800' }} /> },
}
export default meta

type Story = StoryObj<typeof DeviceFrame>

export const Upright: Story = { args: { wide: false } }
export const Wide: Story = { args: { wide: true } }
