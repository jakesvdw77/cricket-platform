import { useState } from 'react'
import type { SyntheticEvent } from 'react'

// The shape comes from the list (`wide`) until the video reports its own size, so the frame does not resize once it loads. Without the
// field a video counts as upright, as most guides are recorded on a phone. A measured size is keyed by the source, so a player that
// moves on to the next lesson does not keep the last lesson's shape.
export function useVideoShape(src: string, listedWide = false) {
  const [measured, setMeasured] = useState<{ src: string; wide: boolean } | null>(null)
  const readShape = (event: SyntheticEvent<HTMLVideoElement>) => {
    const { videoWidth, videoHeight } = event.currentTarget
    // No size to go by (not a picture yet): keep what the list says.
    if (videoWidth && videoHeight) setMeasured({ src, wide: videoWidth > videoHeight })
  }
  return { wide: measured?.src === src ? measured.wide : listedWide, readShape }
}
