import { useEffect, useRef, useState } from 'react'
import { Box, FormControlLabel, Switch, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'
import { Button } from '../Button'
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

// docs/specs/173-guides-as-courses.md rules 4 and 5: the video, the Autoplay next switch and the 5 second Up next overlay. Mounted once
// per lesson (the page keys it by guide id), so its state starts fresh for each video.
export function CoursePlayer({ guide, autoPlay, startAt, nextGuide, autoplayNext, onAutoplayNextChange, onProgress, onWatched, onPlayNext }: CoursePlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const lastSaved = useRef(startAt)
  const watchedSent = useRef(false)
  const [ended, setEnded] = useState(false)
  const [cancelled, setCancelled] = useState(false)
  const [count, setCount] = useState(UP_NEXT_SECONDS)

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

  const handleLoadedMetadata = () => {
    const video = videoRef.current
    if (video && startAt > 0 && startAt < video.duration - 3) video.currentTime = startAt
  }

  return (
    <Box sx={{ bgcolor: '#0b1f15', borderRadius: '10px', overflow: 'hidden', boxShadow: 2 }}>
      <Box sx={{ position: 'relative' }}>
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
            setEnded(true)
          }}
          sx={{ display: 'block', width: '100%', maxHeight: '72vh', aspectRatio: '16 / 9', objectFit: 'contain', bgcolor: 'common.black' }}
        >
          {guide.captions && <track kind="captions" srcLang="en" label="English" src={guideUrl(guide.captions)} />}
        </Box>
        {(upNext || complete) && (
          <Box
            role="alertdialog"
            aria-label={upNext ? 'Up next' : 'Course complete'}
            sx={{ position: 'absolute', inset: 0, bgcolor: 'rgba(11,31,21,0.93)', color: BRAND.cream, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1.25, p: 2, textAlign: 'center' }}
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
                  <Button size="compact" variant="secondary" autoFocus onClick={() => setCancelled(true)} sx={{ bgcolor: 'background.paper' }}>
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
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', px: 1.75, py: 1, bgcolor: '#10281b', color: BRAND.cream }}>
        <FormControlLabel
          control={<Switch size="small" checked={autoplayNext} onChange={(event) => onAutoplayNextChange(event.target.checked)} />}
          label="Autoplay next"
          sx={{ m: 0, '& .MuiFormControlLabel-label': { fontSize: 14 } }}
        />
        <Box sx={{ flex: 1 }} />
        {nextGuide && (
          <Button size="compact" variant="secondary" onClick={() => onPlayNext(nextGuide)} sx={{ bgcolor: 'background.paper' }}>
            Next Lesson
          </Button>
        )}
      </Box>
    </Box>
  )
}
