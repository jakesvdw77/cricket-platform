import { Typography } from '@mui/material'

export interface TeamManagerCellProps {
  // The text from teamManagerStripText: a name, "Name (On The Day)", "Name and N more", or the dash when nobody is assigned.
  text: string
  // False when nobody is assigned, so the dash reads as secondary text.
  assigned: boolean
}

// docs/specs/164: the Team Manager cell of the Matches and Team Selection lists, one markup for both tables (desktop only; each table
// hides the cell on a phone).
export function TeamManagerCell({ text, assigned }: TeamManagerCellProps) {
  return (
    <Typography variant="body2" noWrap component="div" title={text} sx={{ color: assigned ? 'text.primary' : 'text.secondary' }}>
      {text}
    </Typography>
  )
}
