import type { Meta, StoryObj } from '@storybook/react-vite'
import { Box } from '@mui/material'
import { LessonList } from './LessonList'
import { buildCourses } from '../../api/tutorialsApi'
import type { Guide } from '../../api/tutorialsApi'

const guide = (id: string, title: string, extra: Partial<Guide> = {}): Guide => ({
  id, title, summary: '', audience: 'PARENT', durationSeconds: 120, video: `${id}.mp4`, poster: null, captions: null, lastChecked: null, order: null, topic: null, ...extra,
})

const [course] = buildCourses(
  [guide('a', 'Getting in', { step: 1 }), guide('b', 'New to the club', { step: 1, alternativeTo: 'a' }), guide('c', 'Profile and home', { step: 2 }), guide('d', 'A tour on the computer', { bonus: true })],
  [],
)

const meta: Meta<typeof LessonList> = {
  title: 'Components/LessonList',
  component: LessonList,
  decorators: [(Story) => <Box sx={{ maxWidth: 400 }}><Story /></Box>],
}
export default meta

type Story = StoryObj<typeof LessonList>

export const Default: Story = { args: { course, currentId: 'c', progress: { a: { watched: true, seconds: 0 } }, onSelect: () => {} } }
