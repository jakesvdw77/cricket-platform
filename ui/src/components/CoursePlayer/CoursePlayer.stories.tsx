import type { Meta, StoryObj } from '@storybook/react-vite'
import { Box } from '@mui/material'
import { MemoryRouter } from 'react-router-dom'
import { CoursePlayer } from './CoursePlayer'
import type { Guide } from '../../api/tutorialsApi'

const guide = (id: string, title: string): Guide => ({
  id, title, summary: '', audience: 'PARENT', durationSeconds: 120, video: `${id}.mp4`, poster: null, captions: null, lastChecked: null, order: null, topic: null,
})

const meta: Meta<typeof CoursePlayer> = {
  title: 'Components/CoursePlayer',
  component: CoursePlayer,
  decorators: [(Story) => <MemoryRouter><Box sx={{ maxWidth: 720 }}><Story /></Box></MemoryRouter>],
}
export default meta

type Story = StoryObj<typeof CoursePlayer>

export const Default: Story = {
  args: { guide: guide('a', 'Getting in'), autoPlay: false, startAt: 0, nextGuide: guide('b', 'Profile and home'), autoplayNext: true, onAutoplayNextChange: () => {}, onProgress: () => {}, onWatched: () => {}, onPlayNext: () => {} },
}
