import type { ReactNode } from 'react'
import { Box } from '@mui/material'

export interface DeviceFrameProps {
  // A wide (desktop) video: a tablet on its side instead of a phone.
  wide: boolean
  children: ReactNode
}

// docs/specs/173-guides-as-courses.md rule 4a: an upright video sits in a phone-shaped frame as tall as the screen allows, a wide one in
// a tablet-shaped frame, instead of in a black box. The children stay in the same place in both shapes, so the <video> element is never recreated.
export function DeviceFrame({ wide, children }: DeviceFrameProps) {
  return (
    <Box
      data-testid="device-frame"
      data-shape={wide ? 'wide' : 'upright'}
      sx={{
        mx: 'auto',
        // 780 x 1688 is the size the phone videos are recorded at.
        width: wide ? 'min(100%, calc(70vh * 16 / 9))' : 'min(100%, calc(78vh * 780 / 1688))',
        // A thin edge for the tablet on a phone screen, where every pixel of a wide video counts.
        p: wide ? { xs: '6px', sm: '16px' } : '8px',
        bgcolor: 'common.black',
        borderRadius: wide ? { xs: '14px', sm: '30px' } : '32px',
        boxShadow: 6,
      }}
    >
      <Box
        sx={{
          position: 'relative',
          overflow: 'hidden',
          borderRadius: wide ? { xs: '8px', sm: '14px' } : '24px',
          '& video': { display: 'block', width: '100%', aspectRatio: wide ? '16 / 9' : '780 / 1688', objectFit: 'contain' },
        }}
      >
        {children}
      </Box>
    </Box>
  )
}
