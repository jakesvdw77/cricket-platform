import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import CoursePage from './CoursePage'

const g = (id: string, extra: Record<string, unknown> = {}) => ({ id, title: `Title ${id}`, summary: `Summary ${id}`, audience: 'PARENT', durationSeconds: 60, video: `${id}.mp4`, poster: null, captions: `${id}.vtt`, ...extra })
const list = {
  courses: [
    { id: 'parent', title: 'Parent course', audience: 'PARENT', summary: 'All of it.', order: 1, status: 'live' },
    { id: 'scorer', title: 'Scorer course', audience: 'SCORER', order: 2, status: 'soon' },
  ],
  guides: [g('a', { course: 'parent', step: 1 }), g('b', { course: 'parent', step: 1, alternativeTo: 'a' }), g('c', { course: 'parent', step: 2, resources: [{ label: 'Checklist', href: '/c.pdf' }] }), g('t', { course: 'parent', bonus: true })],
}

function renderAt(path: string) {
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async (url: string) => (url.endsWith('.vtt') ? { ok: true, text: async () => 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nHello there.\n' } : { ok: true, json: async () => list })))
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/guides/course/:course" element={<CoursePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  window.localStorage.clear()
  window.scrollTo = vi.fn()
})
afterEach(() => {
  vi.unstubAllGlobals()
  delete (window as { matchMedia?: unknown }).matchMedia
})

describe('CoursePage', () => {
  it('opens on the first lesson with the lessons in order and Bonus last', async () => {
    renderAt('/guides/course/parent')
    expect(await screen.findByRole('heading', { level: 1, name: 'Parent course' })).toBeInTheDocument()
    expect(screen.getByTestId('guide-video')).toHaveAttribute('src', '/tutorials/a.mp4')
    expect(screen.getByRole('heading', { level: 2, name: 'Title a' })).toBeInTheDocument()
    expect(screen.getByText('Bonus')).toBeInTheDocument()
    expect(screen.getByText('0 of 3 watched')).toBeInTheDocument()
  })

  it('stays on the lesson being watched when it is marked watched at 90% (it does not jump to the next one)', async () => {
    renderAt('/guides/course/parent')
    const video = (await screen.findByTestId('guide-video')) as HTMLVideoElement
    expect(video).toHaveAttribute('src', '/tutorials/a.mp4')
    Object.defineProperty(video, 'duration', { value: 100, configurable: true })
    Object.defineProperty(video, 'currentTime', { value: 95, writable: true, configurable: true })
    fireEvent.timeUpdate(video)
    expect(await screen.findByText('1 of 3 watched')).toBeInTheDocument()
    expect(screen.getByTestId('guide-video')).toHaveAttribute('src', '/tutorials/a.mp4')
    expect(screen.getByRole('heading', { level: 2, name: 'Title a' })).toBeInTheDocument()
  })

  it('picks the lesson from ?lesson= and switches when a lesson is chosen', async () => {
    const user = userEvent.setup()
    renderAt('/guides/course/parent?lesson=c')
    expect(await screen.findByTestId('guide-video')).toHaveAttribute('src', '/tutorials/c.mp4')
    await user.click(screen.getByTestId('lesson-t'))
    expect(screen.getByTestId('guide-video')).toHaveAttribute('src', '/tutorials/t.mp4')
  })

  it('Next Lesson starts the next lesson at the beginning even if it was part watched; picking it from the list resumes', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem('cl.guides.progress.v1', JSON.stringify({ c: { watched: false, seconds: 40 } }))
    renderAt('/guides/course/parent?lesson=a')
    const video = (await screen.findByTestId('guide-video')) as HTMLVideoElement
    const loaded = () => {
      Object.defineProperty(video, 'duration', { value: 100, configurable: true })
      Object.defineProperty(video, 'currentTime', { value: 0, writable: true, configurable: true })
      fireEvent.loadedMetadata(video)
      return video.currentTime
    }
    // From step 1 the next lesson is c (a and b are one either-or step); it was part watched but starts at the beginning.
    await user.click(screen.getByRole('button', { name: 'Next Lesson' }))
    expect(video).toHaveAttribute('src', '/tutorials/c.mp4')
    expect(loaded()).toBe(0)
    await user.click(screen.getByTestId('lesson-t'))
    await user.click(screen.getByTestId('lesson-c'))
    expect(video).toHaveAttribute('src', '/tutorials/c.mp4')
    expect(loaded()).toBe(40)
  })

  it('resumes at the first unwatched step', async () => {
    window.localStorage.setItem('cl.guides.progress.v1', JSON.stringify({ b: { watched: true, seconds: 0 } }))
    renderAt('/guides/course/parent')
    expect(await screen.findByTestId('guide-video')).toHaveAttribute('src', '/tutorials/c.mp4')
  })

  it('tabs: overview, resources (and none), transcript from the captions', async () => {
    const user = userEvent.setup()
    renderAt('/guides/course/parent?lesson=c')
    expect(await screen.findByText('Summary c')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Resources' }))
    expect(screen.getByRole('link', { name: 'Checklist' })).toHaveAttribute('href', '/c.pdf')
    await user.click(screen.getByTestId('lesson-a'))
    expect(screen.getByText('No resources yet.')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Transcript' }))
    expect(await screen.findByText('Hello there.')).toBeInTheDocument()
  })

  it('Reset Progress asks first and then clears the ticks', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem('cl.guides.progress.v1', JSON.stringify({ a: { watched: true, seconds: 0 } }))
    renderAt('/guides/course/parent?lesson=a')
    expect(await screen.findByText('1 of 3 watched')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reset Progress' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Reset Progress' }))
    expect(await screen.findByText('0 of 3 watched')).toBeInTheDocument()
    expect(window.localStorage.getItem('cl.guides.progress.v1')).toBe('{}')
  })

  it('Back goes to the guides page', async () => {
    renderAt('/guides/course/parent')
    expect(await screen.findByRole('link', { name: 'Back' })).toHaveAttribute('href', '/guides')
  })

  it('a coming soon or unknown course shows a friendly not-found', async () => {
    renderAt('/guides/course/scorer')
    expect(await screen.findByTestId('course-not-found')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See All Guides' })).toHaveAttribute('href', '/guides')
  })

  it('on a phone screen plays a lesson that has a phone recording in that size, with its captions', async () => {
    window.matchMedia = ((query: string) => ({ matches: query.includes('max-width'), media: query, onchange: null, addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false })) as unknown as typeof window.matchMedia
    list.guides.push(g('m', { course: 'parent', step: 3, phone: { video: 'm-phone.mp4', captions: 'm-phone.vtt' } }))
    try {
      renderAt('/guides/course/parent?lesson=m')
      const video = await screen.findByTestId('guide-video')
      expect(video).toHaveAttribute('src', '/tutorials/m-phone.mp4')
      expect(video.querySelector('track')).toHaveAttribute('src', '/tutorials/m-phone.vtt')
      // The switch above the player swaps to the other recording.
      fireEvent.click(screen.getByRole('button', { name: 'Desktop' }))
      expect(screen.getByTestId('guide-video')).toHaveAttribute('src', '/tutorials/m.mp4')
    } finally {
      list.guides.pop()
    }
  })
})
