import type { Meta, StoryObj } from '@storybook/react-vite'
import { Box } from '@mui/material'
import { GuideCard } from './GuideCard'
import type { Guide } from '../../api/tutorialsApi'

const guide: Guide = {
  id: 'team-manager',
  title: 'Team Manager Guide',
  summary: 'For a parent or volunteer made team manager: the invitation email, signing in, the match page, the line-up and the team sheet.',
  audience: 'TEAM_MANAGER',
  durationSeconds: 138,
  video: 'team-manager-guide.mp4',
  poster: 'team-manager-guide.jpg',
  captions: 'team-manager-guide.vtt',
  lastChecked: '2026-12-05',
  order: 1,
  topic: null,
}

const meta: Meta<typeof GuideCard> = {
  title: 'Components/GuideCard',
  component: GuideCard,
  decorators: [(Story) => <Box sx={{ maxWidth: 360 }}><Story /></Box>],
}
export default meta

type Story = StoryObj<typeof GuideCard>

export const Default: Story = { args: { guide } }
export const WithPageLink: Story = { args: { guide, pageHref: '/guides/team-manager' } }
export const NoPoster: Story = { args: { guide: { ...guide, poster: null, captions: null } } }
