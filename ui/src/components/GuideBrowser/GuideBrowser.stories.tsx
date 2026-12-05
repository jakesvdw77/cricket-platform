import type { Meta, StoryObj } from '@storybook/react-vite'
import { MemoryRouter } from 'react-router-dom'
import { GuideBrowser } from './GuideBrowser'
import type { Guide } from '../../api/tutorialsApi'

const guide = (id: string, title: string, audience: Guide['audience'], order: number | null = null): Guide => ({
  id,
  title,
  summary: 'From the invitation email to the team sheet.',
  audience,
  durationSeconds: 138,
  video: `${id}.mp4`,
  poster: null,
  captions: null,
  lastChecked: '2026-12-05',
  order,
  topic: null,
})

const guides = [guide('team-manager', 'Team Manager Guide', 'TEAM_MANAGER', 1), guide('team-sheet', 'The Team Sheet', 'TEAM_MANAGER', 2)]

const meta: Meta<typeof GuideBrowser> = {
  title: 'Components/GuideBrowser',
  component: GuideBrowser,
  decorators: [(Story, context) => <MemoryRouter initialEntries={[context.parameters.url ?? '/']}><Story /></MemoryRouter>],
}
export default meta

type Story = StoryObj<typeof GuideBrowser>

export const All: Story = { args: { guides } }
export const OneRole: Story = { args: { guides }, parameters: { url: '/?for=team-manager' } }
