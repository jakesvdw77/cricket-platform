import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LessonList } from './LessonList'
import { buildCourses } from '../../api/tutorialsApi'
import type { Guide } from '../../api/tutorialsApi'

const guide = (id: string, extra: Partial<Guide> = {}): Guide => ({ id, title: `Title ${id}`, summary: '', audience: 'PARENT', durationSeconds: 90, video: `${id}.mp4`, poster: null, captions: null, lastChecked: null, order: null, topic: null, ...extra })
const [course] = buildCourses([guide('w', { step: 0 }), guide('a', { step: 1 }), guide('b', { step: 1, alternativeTo: 'a' }), guide('c', { step: 2 }), guide('t', { bonus: true })], [])

describe('LessonList', () => {
  it('numbers by step with 1a/1b, no number for Welcome, an OR divider and a Bonus section', () => {
    render(<LessonList course={course} currentId="a" progress={{}} onSelect={() => {}} />)
    expect(screen.getByTestId('lesson-w')).toHaveTextContent('Title w')
    expect(screen.getByTestId('lesson-w')).not.toHaveTextContent(/^\d/)
    expect(screen.getByTestId('lesson-a')).toHaveTextContent('1a. Title a')
    expect(screen.getByTestId('lesson-b')).toHaveTextContent('1b. Title b')
    expect(screen.getByTestId('lesson-c')).toHaveTextContent('2. Title c')
    expect(screen.getByText('OR')).toBeInTheDocument()
    expect(screen.getByText('Bonus')).toBeInTheDocument()
    expect(screen.getByTestId('lesson-t')).toBeInTheDocument()
  })

  it('marks the current lesson, states watched ones in text and counts steps watched', () => {
    render(<LessonList course={course} currentId="c" progress={{ b: { watched: true, seconds: 0 } }} onSelect={() => {}} />)
    expect(screen.getByTestId('lesson-c')).toHaveAttribute('aria-current', 'true')
    expect(screen.getByTestId('lesson-b')).toHaveTextContent('(watched)')
    expect(screen.getByText('1 of 4 watched')).toBeInTheDocument()
  })

  it('calls onSelect with the chosen guide', async () => {
    const onSelect = vi.fn()
    render(<LessonList course={course} currentId="a" progress={{}} onSelect={onSelect} />)
    await userEvent.click(screen.getByTestId('lesson-c'))
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'c' }))
  })
})
