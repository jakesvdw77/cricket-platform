import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { courseProgress, isStepWatched, useAutoplayPreference, useGuideProgress } from './useGuideProgress'
import type { Course } from '../api/tutorialsApi'

const guide = (id: string) => ({ id, title: id, summary: '', audience: 'PARENT' as const, durationSeconds: 60, video: `${id}.mp4`, poster: null, captions: null, lastChecked: null, order: null, topic: null })
const course = { id: 'p', title: 'P', audience: 'PARENT', tagline: null, summary: '', order: 1, status: 'live', durationSeconds: 120, guides: [guide('a'), guide('b'), guide('c')], steps: [{ key: 'a', bonus: false, guides: [guide('a'), guide('b')] }, { key: 'c', bonus: false, guides: [guide('c')] }] } as Course

beforeEach(() => window.localStorage.clear())

describe('useGuideProgress', () => {
  it('saves where a video stopped, marks it watched, and keeps it across a reload', () => {
    const { result, unmount } = renderHook(() => useGuideProgress())
    act(() => result.current.saveSeconds('a', 41.6))
    expect(result.current.progress.a).toEqual({ watched: false, seconds: 42 })
    act(() => result.current.markWatched('a'))
    expect(result.current.progress.a).toEqual({ watched: true, seconds: 0 })
    act(() => result.current.saveSeconds('a', 10))
    expect(result.current.progress.a.watched).toBe(true)
    unmount()
    expect(renderHook(() => useGuideProgress()).result.current.progress.a.watched).toBe(true)
  })

  it('resets only the named videos', () => {
    const { result } = renderHook(() => useGuideProgress())
    act(() => {
      result.current.markWatched('a')
      result.current.markWatched('z')
    })
    act(() => result.current.reset(['a']))
    expect(Object.keys(result.current.progress)).toEqual(['z'])
  })

  it('ignores corrupt storage', () => {
    window.localStorage.setItem('cl.guides.progress.v1', '{not json')
    expect(renderHook(() => useGuideProgress()).result.current.progress).toEqual({})
    window.localStorage.setItem('cl.guides.progress.v1', '[1,2]')
    expect(renderHook(() => useGuideProgress()).result.current.progress).toEqual({})
  })

  it('counts an either-or step done when either video is watched', () => {
    expect(isStepWatched(course.steps[0], { b: { watched: true, seconds: 0 } })).toBe(true)
    expect(courseProgress(course, { b: { watched: true, seconds: 0 } })).toEqual({ done: 1, total: 2, started: true })
    expect(courseProgress(course, { c: { watched: false, seconds: 12 } })).toEqual({ done: 0, total: 2, started: true })
    expect(courseProgress(course, {})).toEqual({ done: 0, total: 2, started: false })
  })

  it('autoplay is on by default and the choice is kept', () => {
    const first = renderHook(() => useAutoplayPreference())
    expect(first.result.current[0]).toBe(true)
    act(() => first.result.current[1](false))
    expect(renderHook(() => useAutoplayPreference()).result.current[0]).toBe(false)
  })
})
