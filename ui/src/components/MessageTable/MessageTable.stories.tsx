import type { Meta, StoryObj } from '@storybook/react-vite'
import { MessageTable } from './MessageTable'
import { ManageMenu } from '../ManageMenu'
import type { MessageSummary } from '../../api/messageApi'

const MESSAGES: MessageSummary[] = [
  {
    id: 'm1',
    subject: 'Practice moved to Thursday',
    audienceType: 'CLUB',
    audienceLabel: 'Whole Club',
    sentAt: '2026-11-20T08:30:00Z',
    sentByName: 'Sam Manager',
    recipientCount: 42,
    readCount: 30,
    snippet: 'Because of the rain forecast, nets move to Thursday at 16:00.',
    canDelete: true,
  },
  {
    id: 'm2',
    subject: 'Kit collection',
    audienceType: 'SECTION',
    audienceLabel: 'Section: U13',
    sentAt: '2026-11-18T10:00:00Z',
    sentByName: 'Alex Coach',
    recipientCount: 14,
    readCount: 14,
    snippet: null,
    canDelete: false,
  },
  {
    id: 'm3',
    subject: 'Well played on Saturday',
    audienceType: 'PLAYER',
    audienceLabel: 'Player: Jo Smith',
    sentAt: '2026-11-16T17:45:00Z',
    sentByName: 'Alex Coach',
    recipientCount: 1,
    readCount: 0,
    snippet: 'A great innings, keep it up.',
    canDelete: true,
  },
]

const menu = (message: MessageSummary) => (
  <ManageMenu trigger="kebab" dense label={`Actions for ${message.subject}`} groups={[{ id: 'a', heading: 'Actions', items: [{ id: 'view', title: 'View' }] }]} />
)

const meta: Meta<typeof MessageTable> = {
  title: 'Components/MessageTable',
  component: MessageTable,
  parameters: { layout: 'padded' },
  args: { messages: MESSAGES, viewTo: (message) => `/manage/communication/${message.id}`, rowActions: menu },
}
export default meta

type Story = StoryObj<typeof MessageTable>

export const Default: Story = {}
export const MobileViewport: Story = { parameters: { viewport: { defaultViewport: 'mobile' } } }
