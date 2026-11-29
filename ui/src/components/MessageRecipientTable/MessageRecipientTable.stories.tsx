import type { Meta, StoryObj } from '@storybook/react-vite'
import { MessageRecipientTable } from './MessageRecipientTable'
import type { MessageRecipient } from '../../api/messageApi'

const RECIPIENTS: MessageRecipient[] = [
  { playerProfileId: 'p1', playerName: 'Alex Adams', read: true, readAt: '2026-11-20T09:15:00Z' },
  { playerProfileId: 'p2', playerName: 'Bella Brown', read: false, readAt: null },
  { playerProfileId: 'p3', playerName: 'Chris Clark', read: true, readAt: '2026-11-21T18:40:00Z' },
  { playerProfileId: 'p4', playerName: 'Dana Dlamini', read: false, readAt: null },
]

const meta: Meta<typeof MessageRecipientTable> = {
  title: 'Components/MessageRecipientTable',
  component: MessageRecipientTable,
  parameters: { layout: 'padded' },
  args: { recipients: RECIPIENTS },
}
export default meta

type Story = StoryObj<typeof MessageRecipientTable>

export const Default: Story = {}
export const MobileViewport: Story = { parameters: { viewport: { defaultViewport: 'mobile' } } }
