import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CoursePlayer } from './CoursePlayer'
import type { CoursePlayerProps } from './CoursePlayer'
import type { Guide } from '../../api/tutorialsApi'

const guide = (id: string): Guide => ({ id, title: `Title ${id}`, summary: '', audience: 'PARENT', durationSeconds: 90, video: `${id}.mp4`, poster: null, captions: `${id}.vtt`, lastChecked: null, order: null, topic: null })

function setup(over: Partial<CoursePlayerProps> = {}) {
  const props: CoursePlayerProps = { guide: guide('a'), autoPlay: false, startAt: 0, nextGuide: guide('b'), autoplayNext: true, onAutoplayNextChange: vi.fn(), onProgress: vi.fn(), onWatched: vi.fn(), onPlayNext: vi.fn(), ...over }
  render(<MemoryRouter><CoursePlayer {...props} /></MemoryRouter>)
  return props
}

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }))
afterEach(() => vi.useRealTimers())

describe('CoursePlayer', () => {
  it('plays the video with its captions and does not autoplay when the page opens', () => {
    setup()
    const video = screen.getByTestId('guide-video') as HTMLVideoElement
    expect(video).toHaveAttribute('src', '/tutorials/a.mp4')
    expect(video.querySelector('track')).toHaveAttribute('src', '/tutorials/a.vtt')
    expect(video.autoplay).toBe(false)
  })

  it('marks watched at 90% and saves the position every 5 seconds', () => {
    const props = setup()
    const video = screen.getByTestId('guide-video') as HTMLVideoElement
    Object.defineProperty(video, 'duration', { value: 100, configurable: true })
    Object.defineProperty(video, 'currentTime', { value: 6, writable: true, configurable: true })
    fireEvent.timeUpdate(video)
    expect(props.onProgress).toHaveBeenCalledWith(6)
    expect(props.onWatched).not.toHaveBeenCalled()
    video.currentTime = 91
    fireEvent.timeUpdate(video)
    expect(props.onWatched).toHaveBeenCalledTimes(1)
    fireEvent.timeUpdate(video)
    expect(props.onWatched).toHaveBeenCalledTimes(1)
  })

  it('at the end shows Up next, counts down 5 seconds and plays the next lesson', () => {
    const props = setup()
    fireEvent.ended(screen.getByTestId('guide-video'))
    expect(screen.getByRole('alertdialog', { name: 'Up next' })).toHaveTextContent('Title b')
    expect(props.onPlayNext).not.toHaveBeenCalled()
    for (let second = 0; second < 6; second++) act(() => { vi.advanceTimersByTime(1000) })
    expect(props.onPlayNext).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }))
  })

  it('keeps the same video element when the lesson changes, so a phone lets the next one start by itself', () => {
    const props: CoursePlayerProps = { guide: guide('a'), autoPlay: true, startAt: 0, nextGuide: guide('b'), autoplayNext: true, onAutoplayNextChange: vi.fn(), onProgress: vi.fn(), onWatched: vi.fn(), onPlayNext: vi.fn() }
    const { rerender } = render(<MemoryRouter><CoursePlayer {...props} /></MemoryRouter>)
    const first = screen.getByTestId('guide-video')
    fireEvent.ended(first)
    expect(screen.getByRole('alertdialog', { name: 'Up next' })).toBeInTheDocument()
    rerender(<MemoryRouter><CoursePlayer {...props} guide={guide('b')} nextGuide={guide('c')} /></MemoryRouter>)
    const second = screen.getByTestId('guide-video')
    expect(second).toBe(first)
    expect(second).toHaveAttribute('src', '/tutorials/b.mp4')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('Full Screen asks the frame to go full screen, and falls back to the video where only that is allowed (iPhone)', () => {
    setup()
    const video = screen.getByTestId('guide-video') as HTMLVideoElement & { webkitEnterFullscreen?: () => void }
    const frame = video.parentElement as HTMLElement
    const frameFull = vi.fn().mockResolvedValue(undefined)
    frame.requestFullscreen = frameFull
    fireEvent.click(screen.getByRole('button', { name: 'Full Screen' }))
    expect(frameFull).toHaveBeenCalledTimes(1)
    // iPhone: no element full screen, only the video's own player.
    ;(frame as { requestFullscreen?: unknown }).requestFullscreen = undefined
    video.webkitEnterFullscreen = vi.fn()
    fireEvent.click(screen.getByRole('button', { name: 'Full Screen' }))
    expect(video.webkitEnterFullscreen).toHaveBeenCalledTimes(1)
  })

  it('Cancel stops the countdown, and Play Now goes straight to the next lesson', () => {
    const props = setup()
    fireEvent.ended(screen.getByTestId('guide-video'))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    act(() => { vi.advanceTimersByTime(8000) })
    expect(props.onPlayNext).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('Play Now skips the wait', () => {
    const props = setup()
    fireEvent.ended(screen.getByTestId('guide-video'))
    fireEvent.click(screen.getByRole('button', { name: 'Play Now' }))
    expect(props.onPlayNext).toHaveBeenCalledTimes(1)
  })

  it('with Autoplay off nothing starts by itself but Next Lesson works', () => {
    const props = setup({ autoplayNext: false })
    fireEvent.ended(screen.getByTestId('guide-video'))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(8000) })
    expect(props.onPlayNext).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Next Lesson' }))
    expect(props.onPlayNext).toHaveBeenCalledTimes(1)
  })

  it('the switch reports its change; the last lesson ends with Course complete', () => {
    const props = setup({ nextGuide: null })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Autoplay next' }))
    expect(props.onAutoplayNextChange).toHaveBeenCalledWith(false)
    expect(screen.queryByRole('button', { name: 'Next Lesson' })).not.toBeInTheDocument()
    fireEvent.ended(screen.getByTestId('guide-video'))
    expect(screen.getByRole('alertdialog', { name: 'Course complete' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back To Guides' })).toHaveAttribute('href', '/guides')
  })
})
