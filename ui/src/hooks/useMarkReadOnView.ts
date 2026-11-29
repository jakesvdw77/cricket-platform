import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'

// docs/specs/161-communication.md rule 4: a message is read when it has been in view, not when it is clicked. Calls onRead once the element
// has been at least 60 percent visible for about a second. The timer starts when it becomes visible and is cancelled when it leaves view
// or the tab is hidden (it restarts when the tab is shown again and the element is still in view). Does nothing when `enabled` is false or
// IntersectionObserver does not exist (jsdom): nothing is marked automatically. Observer, listener and timer are cleaned up on unmount.
export const READ_ON_VIEW_RATIO = 0.6
export const READ_ON_VIEW_DELAY_MS = 1000

export function useMarkReadOnView(ref: RefObject<Element | null>, enabled: boolean, onRead: () => void) {
  const onReadRef = useRef(onRead)
  onReadRef.current = onRead

  useEffect(() => {
    const element = ref.current
    if (!enabled || !element || typeof IntersectionObserver === 'undefined') return
    let intersecting = false
    let timer: ReturnType<typeof setTimeout> | undefined

    const clear = () => {
      if (timer !== undefined) {
        clearTimeout(timer)
        timer = undefined
      }
    }
    const evaluate = () => {
      clear()
      if (intersecting && document.visibilityState !== 'hidden') {
        timer = setTimeout(() => {
          timer = undefined
          onReadRef.current()
        }, READ_ON_VIEW_DELAY_MS)
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1]
        if (!entry) return
        const next = entry.isIntersecting && entry.intersectionRatio >= READ_ON_VIEW_RATIO
        if (next === intersecting) return
        intersecting = next
        evaluate()
      },
      { threshold: [0, READ_ON_VIEW_RATIO, 1] },
    )
    observer.observe(element)
    document.addEventListener('visibilitychange', evaluate)
    return () => {
      clear()
      observer.disconnect()
      document.removeEventListener('visibilitychange', evaluate)
    }
  }, [ref, enabled])
}
