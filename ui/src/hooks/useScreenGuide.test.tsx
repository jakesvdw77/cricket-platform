import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useScreenGuide } from './useScreenGuide'
import type { Guide } from '../api/tutorialsApi'

const guide = (id: string, over: Partial<Guide> = {}): Guide => ({ id, title: id, summary: '', audience: 'CLUB_MANAGER', durationSeconds: 90, video: `${id}.mp4`, poster: `${id}.jpg`, captions: `${id}.vtt`, lastChecked: null, order: null, topic: null, ...over })
const both = (id: string) => guide(id, { phone: { video: `${id}-phone.mp4`, poster: null, captions: `${id}-phone.vtt` } })

// jsdom has no matchMedia, so without this the screen counts as wide.
function screenIs(phone: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: phone && query.includes('max-width'),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
}

afterEach(() => {
  delete (window as { matchMedia?: unknown }).matchMedia
})

describe('useScreenGuide', () => {
  it('plays the main video on a wide screen', () => {
    screenIs(false)
    const { result } = renderHook(() => useScreenGuide(both('a')))
    expect(result.current.guide.video).toBe('a.mp4')
  })

  it('plays the phone recording on a phone, with its own captions and no borrowed poster', () => {
    screenIs(true)
    const { result } = renderHook(() => useScreenGuide(both('a')))
    expect(result.current.guide).toMatchObject({ id: 'a', video: 'a-phone.mp4', captions: 'a-phone.vtt', poster: null })
  })

  it('plays the main video on a phone when there is only one', () => {
    screenIs(true)
    const { result } = renderHook(() => useScreenGuide(guide('a')))
    expect(result.current.guide.video).toBe('a.mp4')
  })

  it('keeps its choice while the guide stays open, and reads the screen again for the next one', () => {
    screenIs(false)
    const { result, rerender } = renderHook(({ current }) => useScreenGuide(current), { initialProps: { current: both('a') } })
    screenIs(true)
    rerender({ current: both('a') })
    expect(result.current.guide.video).toBe('a.mp4')
    rerender({ current: both('b') })
    expect(result.current.guide.video).toBe('b-phone.mp4')
  })

  it('plays the size the viewer picks instead, on this lesson and the next', () => {
    screenIs(false)
    const { result, rerender } = renderHook(({ current }) => useScreenGuide(current), { initialProps: { current: both('a') } })
    expect(result.current).toMatchObject({ size: 'desktop', hasBothSizes: true })
    act(() => result.current.setSize('phone'))
    expect(result.current.guide.video).toBe('a-phone.mp4')
    rerender({ current: both('b') })
    expect(result.current.guide.video).toBe('b-phone.mp4')
  })

  it('lists the phone recording as upright, whatever the main video is', () => {
    screenIs(true)
    const { result } = renderHook(() => useScreenGuide({ ...both('a'), wide: true }))
    expect(result.current.guide.wide).toBe(false)
  })

  it('offers no choice for a guide with one recording', () => {
    screenIs(false)
    const { result } = renderHook(() => useScreenGuide(guide('a')))
    expect(result.current.hasBothSizes).toBe(false)
  })
})
