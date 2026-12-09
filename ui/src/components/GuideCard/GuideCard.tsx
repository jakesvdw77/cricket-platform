import { useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { Box, Chip, Typography } from '@mui/material'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import { Button } from '../Button'
import { formatGuideLength, guideAudienceLabel, guideUrl } from '../../api/tutorialsApi'
import type { Guide } from '../../api/tutorialsApi'
import { GuideVideo } from './GuideVideo'

export interface GuideCardProps {
  guide: Guide
  // When set, a compact "Open Guide Page" link to the guide's own shareable page is shown.
  pageHref?: string
  // The first guide of a role: a "Start here" badge.
  startHere?: boolean
}

// docs/specs/167-tutorial-guides.md: poster, title, audience, length and one line of summary; a click plays the video in place.
export function GuideCard({ guide, pageHref, startHere = false }: GuideCardProps) {
  const [playing, setPlaying] = useState(false)
  const length = formatGuideLength(guide.durationSeconds)

  return (
    <Box
      component="article"
      data-testid={`guide-card-${guide.id}`}
      sx={{ minWidth: 0, display: 'flex', flexDirection: 'column', bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: '6px', overflow: 'hidden', boxShadow: 1 }}
    >
      {playing ? (
        <GuideVideo guide={guide} autoPlay />
      ) : (
        <Box
          component="button"
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={`Play ${guide.title}`}
          sx={{
            position: 'relative',
            display: 'block',
            width: '100%',
            aspectRatio: '16 / 9',
            p: 0,
            border: 0,
            cursor: 'pointer',
            bgcolor: 'grey.900',
            color: 'common.white',
            '&:focus-visible': { outline: 2, outlineStyle: 'solid', outlineColor: 'primary.main', outlineOffset: -2 },
          }}
        >
          {guide.poster && (
            <Box component="img" src={guideUrl(guide.poster)} alt="" loading="lazy" sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
          )}
          <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
            <Box sx={{ width: 56, height: 56, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: 'primary.main', color: 'primary.contrastText', boxShadow: 3 }}>
              <PlayArrowIcon fontSize="large" />
            </Box>
          </Box>
          <Box component="span" sx={{ position: 'absolute', right: 8, bottom: 8, px: 0.75, py: 0.25, borderRadius: '4px', bgcolor: 'rgba(0,0,0,0.7)', fontSize: 12, fontWeight: 600 }}>
            {length}
          </Box>
        </Box>
      )}
      <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1, flex: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          {startHere && <Chip size="small" color="primary" label="Start here" />}
          <Chip size="small" label={guideAudienceLabel(guide.audience)} />
          <Typography variant="caption" color="text.secondary">
            {length}
          </Typography>
        </Box>
        <Typography component="h3" variant="h6" sx={{ lineHeight: 1.25 }}>
          {guide.title}
        </Typography>
        {guide.summary && (
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
          >
            {guide.summary}
          </Typography>
        )}
        {pageHref && (
          <Box sx={{ mt: 'auto', pt: 0.5 }}>
            <Button variant="secondary" size="compact" component={RouterLink} to={pageHref} aria-label={`Open the ${guide.title} page`}>
              Open Guide Page
            </Button>
          </Box>
        )}
      </Box>
    </Box>
  )
}
