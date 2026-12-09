import { useEffect, useRef, useState } from 'react'
import { Box, Typography } from '@mui/material'
import { alpha } from '@mui/material/styles'
import { Link as RouterLink } from 'react-router-dom'
import { Button } from '../Button'
import { CompactSwitch } from '../CompactSwitch'
import { guideUrl } from '../../api/tutorialsApi'
import type { Guide } from '../../api/tutorialsApi'
import { BRAND } from '../../brandTokens'

export interface CoursePlayerProps {
  guide: Guide
  // Start playing as soon as it loads: true after a tap on a lesson or an Up next, false when the page opens (no sound before a tap).
  autoPlay: boolean
  // Resume from here (seconds), 0 to start at the beginning.
  startAt: number
  nextGuide: Guide | null
  autoplayNext: boolean
  onAutoplayNextChange: (value: boolean) => void
  onProgress: (seconds: number) => void
  onWatched: () => void
  onPlayNext: (guide: Guide) => void
}

const UP_NEXT_SECONDS = 5
const SAVE_EVERY_SECONDS = 5
const WATCHED_AT = 0.9

// docs/specs/173-guides-as-courses.md rules 4 and 5: the video, the Autoplay next switch and the 5 second Up next overlay. The SAME
// <video> element plays every lesson (only its source changes): a phone browser lets an element the person started with a tap carry on
// with the next source, but blocks a brand-new element that starts by itself. The per-lesson state below is keyed by the guide id.
export function CoursePlayer({ guide, autoPlay, startAt, nextGuide, autoplayNext, onAutoplayNextChange, onProgress, onWatched, onPlayNext }: CoursePlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const lastSaved = useRef(startAt)
  const startAtRef = useRef(startAt)
  startAtRef.current = startAt
  const watchedSent = useRef(false)
  const [endedId, setEndedId] = useState<string | null>(null)
  const [cancelledId, setCancelledId] = useState<string | null>(null)
  const [count, setCount] = useState(UP_NEXT_SECONDS)
  const ended = endedId === guide.id
  const cancelled = cancelledId === guide.id

  // A new lesson starts with a fresh count and a fresh watched mark.
  useEffect(() => {
    setCount(UP_NEXT_SECONDS)
    watchedSent.current = false
    lastSaved.current = startAtRef.current
  }, [guide.id])

  const upNext = ended && !cancelled && autoplayNext && nextGuide !== null
  const complete = ended && nextGuide === null

  useEffect(() => {
    if (!upNext || !nextGuide) return
    if (count <= 0) {
      onPlayNext(nextGuide)
      return
    }
    const timer = window.setTimeout(() => setCount((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [upNext, count, nextGuide, onPlayNext])

  const markWatched = () => {
    if (watchedSent.current) return
    watchedSent.current = true
    onWatched()
  }

  const handleTimeUpdate = () => {
    const video = videoRef.current
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0) return
    if (video.currentTime / video.duration >= WATCHED_AT) markWatched()
    if (Math.abs(video.currentTime - lastSaved.current) >= SAVE_EVERY_SECONDS) {
      lastSaved.current = video.currentTime
      onProgress(video.currentTime)
    }
  }

  // Full Screen: the frame (so the Up next overlay shows too) where the browser allows it; an iPhone only allows its own video player,
  // so it falls back to the video element.
  const goFullScreen = () => {
    const video = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null
    const enterVideo = () => {
      if (video?.webkitEnterFullscreen) video.webkitEnterFullscreen()
      else void video?.requestFullscreen?.()
    }
    const frame = frameRef.current
    if (frame?.requestFullscreen) void frame.requestFullscreen().catch(enterVideo)
    else enterVideo()
  }

  const handleLoadedMetadata = () => {
    const video = videoRef.current
    if (video && startAt > 0 && startAt < video.duration - 3) video.currentTime = startAt
  }

  return (
    <Box sx={{ bgcolor: BRAND.menu, borderRadius: '10px', overflow: 'hidden', boxShadow: 2 }}>
      <Box ref={frameRef} sx={{ position: 'relative', '&:fullscreen': { bgcolor: 'common.black', display: 'flex', alignItems: 'center', justifyContent: 'center' }, '&:fullscreen video': { maxHeight: '100vh', height: '100%' } }}>
        <Box
          component="video"
          ref={videoRef}
          controls
          preload="metadata"
          playsInline
          autoPlay={autoPlay}
          poster={guide.poster ? guideUrl(guide.poster) : undefined}
          src={guideUrl(guide.video)}
          aria-label={guide.title}
          data-testid="guide-video"
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={() => {
            markWatched()
            setEndedId(guide.id)
          }}
          sx={{ display: 'block', width: '100%', maxHeight: '72vh', aspectRatio: '16 / 9', objectFit: 'contain', bgcolor: 'common.black' }}
        >
          {guide.captions && <track kind="captions" srcLang="en" label="English" src={guideUrl(guide.captions)} />}
        </Box>
        {(upNext || complete) && (
          <Box
            role="alertdialog"
            aria-label={upNext ? 'Up next' : 'Course complete'}
            sx={{ position: 'absolute', inset: 0, bgcolor: alpha(BRAND.menu, 0.93), color: BRAND.cream, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1.25, p: 2, textAlign: 'center' }}
          >
            {upNext && nextGuide ? (
              <>
                <Typography sx={{ fontSize: 12, letterSpacing: '0.2em', textTransform: 'uppercase', color: BRAND.gold, fontWeight: 700 }}>Up next</Typography>
                <Typography sx={{ fontWeight: 700, fontSize: 18 }}>{nextGuide.title}</Typography>
                <Box sx={{ width: 56, height: 56, borderRadius: '50%', border: `4px solid ${BRAND.gold}`, display: 'grid', placeItems: 'center', fontSize: 22, fontWeight: 700 }} aria-live="polite">
                  {Math.max(count, 0)}
                </Box>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button size="compact" onClick={() => onPlayNext(nextGuide)}>
                    Play Now
                  </Button>
                  <Button size="compact" variant="secondary" autoFocus onClick={() => setCancelledId(guide.id)} sx={{ bgcolor: 'background.paper' }}>
                    Cancel
                  </Button>
                </Box>
              </>
            ) : (
              <>
                <Typography sx={{ fontWeight: 700, fontSize: 20 }}>Course complete</Typography>
                <Button size="compact" component={RouterLink} to="/guides">
                  Back To Guides
                </Button>
              </>
            )}
          </Box>
        )}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', px: 1.75, py: 1, bgcolor: BRAND.green900, color: BRAND.cream }}>
        <CompactSwitch checked={autoplayNext} onChange={onAutoplayNextChange} label="Autoplay next" />
        <Box sx={{ flex: 1 }} />
        <Button size="compact" variant="secondary" onClick={goFullScreen} sx={{ bgcolor: 'background.paper' }}>
          Full Screen
        </Button>
        {nextGuide && (
          <Button size="compact" variant="secondary" onClick={() => onPlayNext(nextGuide)} sx={{ bgcolor: 'background.paper' }}>
            Next Lesson
          </Button>
        )}
      </Box>
    </Box>
  )
}
