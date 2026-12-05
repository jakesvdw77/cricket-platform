import { Box, Typography } from '@mui/material'
import { HUB } from '../myPlayers/hubStyle'

// docs/specs/164 rule 21 and docs/specs/165: the large batting-order list of Show Team, shared by the Team Manager and Match Scorer pages. Purely
// presentational: rows sharing the height so an XI and a twelfth man fill a phone held upright, with the shirt number and the C and W/K markers
// and no phone numbers or buttons.
export interface ShowTeamRow {
  // The batting position, or "12" for the twelfth man.
  position: string | number
  name: string
  shirtNumber?: number | null
  captain: boolean
  keeper: boolean
}

const Marker = ({ text }: { text: string }) => (
  <Box component="span" sx={{ px: 1, borderRadius: '4px', bgcolor: HUB.gold, color: HUB.ink, fontSize: 'clamp(12px, 2.4vmin, 16px)', fontWeight: 700, lineHeight: 1.5 }}>{text}</Box>
)

export function ShowTeamRows({ rows }: { rows: ShowTeamRow[] }) {
  return (
    <Box component="ol" sx={{ m: 0, p: 0, height: 'max(60dvh, 520px)', display: 'flex', flexDirection: 'column', listStyle: 'none', borderTop: `1px solid ${HUB.line}` }}>
      {rows.map((row, index) => (
        <Box component="li" key={`${row.name}-${index}`} data-testid="show-team-row" sx={{ flex: '1 1 0', minHeight: 0, display: 'flex', alignItems: 'center', gap: 'clamp(10px, 2.5vmin, 20px)', borderBottom: `1px solid ${HUB.lineSoft}` }}>
          <Typography component="span" sx={{ flex: 'none', width: '1.6em', fontFamily: HUB.display, fontWeight: 700, fontSize: 'clamp(18px, 3.8vmin, 30px)', color: HUB.sand, textAlign: 'right' }}>{row.position}</Typography>
          <Typography component="span" sx={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: 'clamp(16px, 2.8vmin, 24px)', lineHeight: 1.1, color: HUB.cream, overflowWrap: 'anywhere' }}>{row.name}</Typography>
          <Box sx={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 0.75 }}>
            {row.captain && <Marker text="C" />}
            {row.keeper && <Marker text="W/K" />}
            {row.shirtNumber != null && <Typography component="span" aria-label={`Shirt number ${row.shirtNumber}`} sx={{ fontFamily: HUB.display, fontWeight: 700, fontSize: 'clamp(14px, 2.2vmin, 18px)', color: HUB.cream, minWidth: '2.2em', textAlign: 'right' }}>{row.shirtNumber}</Typography>}
          </Box>
        </Box>
      ))}
    </Box>
  )
}
