import type { Meta, StoryObj } from '@storybook/react-vite'
import { VideoSizeSwitch } from './VideoSizeSwitch'

const meta: Meta<typeof VideoSizeSwitch> = { title: 'Components/VideoSizeSwitch', component: VideoSizeSwitch, args: { value: 'desktop', onChange: () => {} } }
export default meta

type Story = StoryObj<typeof VideoSizeSwitch>
export const Desktop: Story = {}
export const Phone: Story = { args: { value: 'phone' } }
