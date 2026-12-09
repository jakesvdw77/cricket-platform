import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { GuideBrowser } from './GuideBrowser'
import { buildCourses, parseCourseDefinitions } from '../../api/tutorialsApi'
import type { Guide } from '../../api/tutorialsApi'

const guide = (id: string, audience: Guide['audience'], extra: Partial<Guide> = {}): Guide => ({ id, title: `Guide ${id}`, summary: '', audience, durationSeconds: 60, video: `${id}.mp4`, poster: null, captions: null, lastChecked: null, order: null, topic: null, ...extra })
const defs = parseCourseDefinitions({ courses: [{ id: 'club', title: 'Club course', audience: 'CLUB_MANAGER', order: 1 }, { id: 'parent', title: 'Parent course', audience: 'PARENT', order: 2 }, { id: 'scorer', title: 'Scorer course', audience: 'SCORER', order: 3, status: 'soon' }] })
const courses = buildCourses([guide('m', 'CLUB_MANAGER'), guide('a', 'PARENT', { step: 1 }), guide('b', 'PARENT', { step: 2 })], defs)

beforeEach(() => window.localStorage.clear())

describe('GuideBrowser', () => {
  it('shows a card per course in order, with no role tabs', () => {
    render(<MemoryRouter><GuideBrowser courses={courses} /></MemoryRouter>)
    expect(screen.getAllByRole('article').map((card) => card.getAttribute('data-testid'))).toEqual(['course-card-club', 'course-card-parent', 'course-card-scorer'])
    expect(screen.queryByRole('button', { name: /Team Manager/ })).not.toBeInTheDocument()
    expect(screen.getByTestId('course-card-scorer')).toHaveTextContent('Coming soon')
  })

  it('shows progress from this device', () => {
    window.localStorage.setItem('cl.guides.progress.v1', JSON.stringify({ a: { watched: true, seconds: 0 } }))
    render(<MemoryRouter><GuideBrowser courses={courses} /></MemoryRouter>)
    expect(screen.getByTestId('course-card-parent')).toHaveTextContent('1 of 2 watched')
    expect(screen.getByRole('link', { name: 'Continue the Parent course' })).toBeInTheDocument()
  })
})
