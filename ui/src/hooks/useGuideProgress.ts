import { useCallback, useState } from 'react'
import type { Course, CourseStep } from '../api/tutorialsApi'

// docs/specs/173-guides-as-courses.md rule 5: what a person has watched, kept on this device only.
const PROGRESS_KEY = 'cl.guides.progress.v1'
const AUTOPLAY_KEY = 'cl.guides.autoplay.v1'

export interface GuideProgressEntry {
  watched: boolean
  seconds: number
}
export type GuideProgress = Record<string, GuideProgressEntry>

function readProgress(): GuideProgress {
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const store: GuideProgress = {}
    for (const [id, value] of Object.entries(parsed)) {
      if (!value || typeof value !== 'object') continue
      const entry = value as Record<string, unknown>
      const seconds = typeof entry.seconds === 'number' && Number.isFinite(entry.seconds) && entry.seconds > 0 ? entry.seconds : 0
      store[id] = { watched: entry.watched === true, seconds }
    }
    return store
  } catch {
    return {}
  }
}

function writeProgress(store: GuideProgress) {
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(store))
  } catch {
    // Storage full or blocked: progress simply is not kept.
  }
}

export function useGuideProgress() {
  const [progress, setProgress] = useState<GuideProgress>(readProgress)

  const update = useCallback((change: (store: GuideProgress) => GuideProgress) => {
    setProgress((previous) => {
      const next = change(previous)
      writeProgress(next)
      return next
    })
  }, [])

  const saveSeconds = useCallback(
    (id: string, seconds: number) => update((store) => (store[id]?.watched ? store : { ...store, [id]: { watched: false, seconds: Math.round(seconds) } })),
    [update],
  )
  const markWatched = useCallback((id: string) => update((store) => (store[id]?.watched ? store : { ...store, [id]: { watched: true, seconds: 0 } })), [update])
  const reset = useCallback(
    (ids: string[]) =>
      update((store) => {
        const next = { ...store }
        for (const id of ids) delete next[id]
        return next
      }),
    [update],
  )

  return { progress, saveSeconds, markWatched, reset }
}

// An either-or step is finished when either of its guides is.
export const isStepWatched = (step: CourseStep, progress: GuideProgress): boolean => step.guides.some((guide) => progress[guide.id]?.watched)

export function courseProgress(course: Course, progress: GuideProgress): { done: number; total: number; started: boolean } {
  const done = course.steps.filter((step) => isStepWatched(step, progress)).length
  const started = done > 0 || course.guides.some((guide) => (progress[guide.id]?.seconds ?? 0) > 0)
  return { done, total: course.steps.length, started }
}

// Autoplay next is on unless the person turned it off on this device.
export function useAutoplayPreference(): [boolean, (value: boolean) => void] {
  const [value, setValue] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(AUTOPLAY_KEY) !== 'off'
    } catch {
      return true
    }
  })
  const change = useCallback((next: boolean) => {
    setValue(next)
    try {
      window.localStorage.setItem(AUTOPLAY_KEY, next ? 'on' : 'off')
    } catch {
      // Not kept.
    }
  }, [])
  return [value, change]
}
