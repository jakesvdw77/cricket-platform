import { Box, Typography } from '@mui/material'
import { HUB } from '../myPlayers/hubStyle'
import { TeamManagerCard } from './TeamManagerCard'

// docs/specs/164: the club's notes for the team manager, one bullet each. Nothing at all when there are none.
export function TeamManagerNotesCard({ notes }: { notes: string[] }) {
  if (notes.length === 0) return null
  return (
    <TeamManagerCard title="Notes From The Club" testId="team-manager-notes">
      <Box component="ul" sx={{ m: 0, p: '10px 16px 10px 32px', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 0.75, color: HUB.cream }}>
        {notes.map((note) => (
          <Typography key={note} component="li" sx={{ fontSize: 16, overflowWrap: 'anywhere' }}>{note}</Typography>
        ))}
      </Box>
    </TeamManagerCard>
  )
}
