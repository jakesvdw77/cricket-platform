import type { Meta, StoryObj } from '@storybook/react-vite'
import { MemoryRouter } from 'react-router-dom'
import { GuideBrowser } from './GuideBrowser'
import { buildCourses } from '../../api/tutorialsApi'
import type { CourseDefinition, Guide } from '../../api/tutorialsApi'

const guide = (id: string, title: string, audience: Guide['audience'], extra: Partial<Guide> = {}): Guide => ({
  id,
  title,
  summary: 'From the invitation email to the team sheet.',
  audience,
  durationSeconds: 138,
  video: `${id}.mp4`,
  poster: null,
  captions: null,
  lastChecked: '2026-12-08',
  order: null,
  topic: null,
  ...extra,
})

const definitions: CourseDefinition[] = [
  { id: 'parent', title: 'Parent course', audience: 'PARENT', tagline: 'For parents and guardians', summary: 'From the first invitation to match day and the results.', order: 1, status: 'live' },
  { id: 'scorer', title: 'Scorer course', audience: 'SCORER', tagline: 'For scorers', summary: 'Capture a match ball by ball.', order: 2, status: 'soon' },
]

const courses = buildCourses(
  [guide('parent-getting-in', 'Getting in', 'PARENT', { step: 1 }), guide('parent-new', 'New to the club', 'PARENT', { step: 1, alternativeTo: 'parent-getting-in' }), guide('parent-tour', 'A tour on the computer', 'PARENT', { bonus: true })],
  definitions,
)

const meta: Meta<typeof GuideBrowser> = {
  title: 'Components/GuideBrowser',
  component: GuideBrowser,
  decorators: [(Story) => <MemoryRouter><Story /></MemoryRouter>],
}
export default meta

type Story = StoryObj<typeof GuideBrowser>

export const Courses: Story = { args: { courses } }
