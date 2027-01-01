import { Box, ToggleButton } from '@mui/material'
import { CompactToggleGroup } from '../CompactToggleGroup'
import type { VideoSize } from '../../hooks/useScreenGuide'

export interface VideoSizeSwitchProps {
  value: VideoSize
  onChange: (value: VideoSize) => void
}

// docs/specs/173-guides-as-courses.md rule 4b: above the player of a guide recorded in both sizes, to watch the other one.
export function VideoSizeSwitch({ value, onChange }: VideoSizeSwitchProps) {
  return (
    <Box sx={{ mb: 1.25, display: 'flex', justifyContent: 'center' }}>
      <CompactToggleGroup value={value} onChange={onChange} ariaLabel="Video size">
        <ToggleButton value="desktop">Desktop</ToggleButton>
        <ToggleButton value="phone">Phone</ToggleButton>
      </CompactToggleGroup>
    </Box>
  )
}
