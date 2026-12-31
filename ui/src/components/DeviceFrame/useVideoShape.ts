import { useState } from 'react'
import type { SyntheticEvent } from 'react'

// Most guides are recorded on a phone, so a video counts as upright until its own size says it is wide (the desktop tours).
// Keyed by the source, so a player that moves on to the next lesson does not keep the last lesson's shape.
export function useVideoShape(src: string) {
  const [wideSrc, setWideSrc] = useState<string | null>(null)
  const readShape = (event: SyntheticEvent<HTMLVideoElement>) => {
    const { videoWidth, videoHeight } = event.currentTarget
    setWideSrc(videoWidth > videoHeight ? src : null)
  }
  return { wide: wideSrc === src, readShape }
}
