import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { CourseCard } from './CourseCard'
import type { Course } from '../../api/tutorialsApi'

const guide = (id: string) => ({ id, title: id, summary: '', audience: 'PARENT' as const, durationSeconds: 60, video: `${id}.mp4`, poster: null, captions: null, lastChecked: null, order: null, topic: null })
const course = { id: 'parent', title: 'Parent course', audience: 'PARENT', tagline: 'For parents', summary: 'All of it.', order: 1, status: 'live', durationSeconds: 180, guides: [guide('a'), guide('b'), guide('c')], steps: [{ key: 'a', bonus: false, guides: [guide('a')] }, { key: 'b', bonus: false, guides: [guide('b')] }, { key: 'c', bonus: false, guides: [guide('c')] }] } as Course

const show = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>)

describe('CourseCard', () => {
  it('shows counts, progress and a Start link to the course page', () => {
    show(<CourseCard course={course} />)
    expect(screen.getByText('3 videos · 3 min')).toBeInTheDocument()
    expect(screen.getByText('0 of 3 watched')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Start the Parent course' })).toHaveAttribute('href', '/guides/course/parent')
  })

  it('says Continue once started and Watch Again when every step is watched', () => {
    const { unmount } = show(<CourseCard course={course} done={1} started />)
    expect(screen.getByRole('link', { name: 'Continue the Parent course' })).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
    unmount()
    show(<CourseCard course={course} done={3} started />)
    expect(screen.getByRole('link', { name: 'Watch Again the Parent course' })).toBeInTheDocument()
  })

  it('passes returnTo along, and a coming soon course has no button', () => {
    const { unmount } = show(<CourseCard course={course} returnTo="/manage/tutorials" />)
    expect(screen.getByRole('link')).toHaveAttribute('href', '/guides/course/parent?returnTo=%2Fmanage%2Ftutorials')
    unmount()
    show(<CourseCard course={{ ...course, status: 'soon', guides: [], steps: [] }} />)
    expect(screen.getByText('Coming soon')).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
})
