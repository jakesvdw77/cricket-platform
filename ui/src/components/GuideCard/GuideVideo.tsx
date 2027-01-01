import { Box } from '@mui/material'
import { guideUrl } from '../../api/tutorialsApi'
import type { Guide } from '../../api/tutorialsApi'
import { DeviceFrame, useVideoShape } from '../DeviceFrame'
import { useScreenGuide } from '../../hooks/useScreenGuide'
import { VideoSizeSwitch } from '../VideoSizeSwitch'

interface GuideVideoProps {
  guide: Guide
  autoPlay?: boolean
}

// The player: a plain video element with its poster and, when the guide has one, an English captions track.
export function GuideVideo({ guide: listed, autoPlay = false }: GuideVideoProps) {
  const { guide, size, setSize, hasBothSizes } = useScreenGuide(listed)
  const { wide, readShape } = useVideoShape(guide.video, guide.wide)
  return (
    <>
    {hasBothSizes && <VideoSizeSwitch value={size} onChange={setSize} />}
    <DeviceFrame wide={wide}>
    <Box
      component="video"
      controls
      preload="metadata"
      playsInline
      autoPlay={autoPlay}
      poster={guide.poster ? guideUrl(guide.poster) : undefined}
      src={guideUrl(guide.video)}
      onLoadedMetadata={readShape}
      aria-label={guide.title}
      data-testid="guide-video"
    >
      {guide.captions && <track kind="captions" srcLang="en" label="English" src={guideUrl(guide.captions)} />}
    </Box>
    </DeviceFrame>
    </>
  )
}
