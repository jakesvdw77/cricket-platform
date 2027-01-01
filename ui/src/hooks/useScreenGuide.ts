import { useState } from 'react'
import { useMediaQuery, useTheme } from '@mui/material'
import type { Guide } from '../api/tutorialsApi'

export type VideoSize = 'desktop' | 'phone'

export interface ScreenGuide<T> {
  // The guide with the recording to play.
  guide: T
  size: VideoSize
  setSize: (size: VideoSize) => void
  // Only a guide recorded in both sizes offers the choice.
  hasBothSizes: boolean
}

// docs/specs/173-guides-as-courses.md rule 4b: which recording of a guide to play. By default it suits the screen, read when a guide opens
// and kept while it stays open, so turning a phone or resizing the window never swaps the video in the middle of playing it. A size the
// viewer picks with the switch wins, for this and the following lessons, until they leave the page.
export function useScreenGuide<T extends Guide | undefined>(guide: T): ScreenGuide<T> {
  const theme = useTheme()
  const phoneScreen = useMediaQuery(theme.breakpoints.down('sm'), { noSsr: true })
  const [opened, setOpened] = useState({ id: guide?.id, phone: phoneScreen })
  const [picked, setPicked] = useState<VideoSize | null>(null)
  if (opened.id !== guide?.id) setOpened({ id: guide?.id, phone: phoneScreen })
  const auto: VideoSize = (opened.id === guide?.id ? opened.phone : phoneScreen) ? 'phone' : 'desktop'
  const size = picked ?? auto
  return {
    guide: guide && size === 'phone' && guide.phone ? { ...guide, ...guide.phone, wide: false } : guide,
    size,
    setSize: setPicked,
    hasBothSizes: Boolean(guide?.phone),
  }
}
