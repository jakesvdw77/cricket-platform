import type { Meta, StoryObj } from '@storybook/react-vite'
import { Box } from '@mui/material'
import { CourseCard } from './CourseCard'
import type { Course } from '../../api/tutorialsApi'

const course: Course = {
  id: 'parent',
  title: 'Parent course',
  audience: 'PARENT',
  tagline: 'For parents and guardians',
  summary: 'From the first invitation to match day and the results.',
  order: 1,
  status: 'live',
  alsoAudiences: [],
  steps: [],
  guides: [],
  durationSeconds: 1020,
}

const meta: Meta<typeof CourseCard> = {
  title: 'Components/CourseCard',
  component: CourseCard,
  decorators: [(Story) => <Box sx={{ maxWidth: 360 }}><Story /></Box>],
}
export default meta

type Story = StoryObj<typeof CourseCard>

export const Default: Story = { args: { course } }
export const ComingSoon: Story = { args: { course: { ...course, id: 'scorer', title: 'Scorer course', status: 'soon' } } }
