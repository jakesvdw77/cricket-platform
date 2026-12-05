import { Box } from '@mui/material'
import { guideUrl } from '../../api/tutorialsApi'
import type { Guide } from '../../api/tutorialsApi'

interface GuideVideoProps {
  guide: Guide
  autoPlay?: boolean
}

// The player: a plain video element with its poster and, when the guide has one, an English captions track.
export function GuideVideo({ guide, autoPlay = false }: GuideVideoProps) {
  return (
    <Box
      component="video"
      controls
      preload="metadata"
      playsInline
      autoPlay={autoPlay}
      poster={guide.poster ? guideUrl(guide.poster) : undefined}
      src={guideUrl(guide.video)}
      aria-label={guide.title}
      data-testid="guide-video"
      sx={{ display: 'block', width: '100%', aspectRatio: '16 / 9', bgcolor: 'common.black', borderRadius: '6px' }}
    >
      {guide.captions && <track kind="captions" srcLang="en" label="English" src={guideUrl(guide.captions)} default />}
    </Box>
  )
}
