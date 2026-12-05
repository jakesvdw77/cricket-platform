import { Box, Typography } from '@mui/material'
import { isAxiosError } from 'axios'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../../components/Button'
import { isTeamManagerEnded, useTeamManagerMatch } from '../../../api/teamManagerApi'
import { HubPageHeader } from '../myPlayers/HubPageHeader'
import { HUB, hubOutlineButton } from '../myPlayers/hubStyle'
import { EndedState, LoadFailed, NotFoundState, PageSkeleton } from './TeamManagerStates'
import { fullName, matchTitleText, whenText } from './utils/teamManagerFormat'

// docs/specs/164 rule 21: Show Team, a page of its own (/account/team-manager/matches/:matchId/show) with a simple Back. Held up on the phone to
// the scorer: the side in batting order in large type, rows sharing the height so an XI and a twelfth man fill a phone held upright, with shirt
// numbers and the C, W/K markers and no phone numbers or buttons. It reads the same cached match as the match page.
const Marker = ({ text }: { text: string }) => (
  <Box component="span" sx={{ px: 1, borderRadius: '4px', bgcolor: HUB.gold, color: HUB.ink, fontSize: 'clamp(12px, 2.4vmin, 16px)', fontWeight: 700, lineHeight: 1.5 }}>{text}</Box>
)

export default function TeamManagerShowTeamPage() {
  const { matchId } = useParams<{ matchId: string }>()
  const navigate = useNavigate()
  const query = useTeamManagerMatch(matchId)
  const match = query.data
  const back = () => navigate(`/account/team-manager/matches/${matchId}`)

  if (query.isError) {
    if (isTeamManagerEnded(query.error)) return <EndedState title="Access To This Match Has Ended" text="Access closes a set number of hours after the match starts, or when the match is cancelled." />
    if (isAxiosError(query.error) && query.error.response?.status === 404) return <NotFoundState what="This match" />
    return <LoadFailed what="this match" onRetry={() => void query.refetch()} />
  }
  if (!match) return <PageSkeleton />

  const title = match.ourSideHome ? matchTitleText(match.ourTeam.name, match.opposition.name) : matchTitleText(match.opposition.name, match.ourTeam.name)
  return (
    <Box data-testid="show-team" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, minHeight: 0 }}>
      <HubPageHeader
        title={match.ourTeam.name}
        actions={<Button variant="secondary" size="compact" onClick={back} data-testid="show-team-back" sx={[hubOutlineButton, { minHeight: 44 }] as never}>Back</Button>}
      />
      <Typography sx={{ fontSize: 'clamp(14px, 2.6vmin, 17px)', color: HUB.muted }} aria-label={title}>{['v ' + match.opposition.name, whenText(match.date, match.time)].join(' · ')}</Typography>
      {match.sideSaved && match.lineup.length > 0 ? (
        <Box component="ol" sx={{ m: 0, p: 0, height: 'max(60dvh, 520px)', display: 'flex', flexDirection: 'column', listStyle: 'none', borderTop: `1px solid ${HUB.line}` }}>
          {match.lineup.map((player, index) => (
            <Box component="li" key={`${fullName(player)}-${index}`} data-testid="show-team-row" sx={{ flex: '1 1 0', minHeight: 0, display: 'flex', alignItems: 'center', gap: 'clamp(10px, 2.5vmin, 20px)', borderBottom: `1px solid ${HUB.lineSoft}` }}>
              <Typography component="span" sx={{ flex: 'none', width: '1.6em', fontFamily: HUB.display, fontWeight: 700, fontSize: 'clamp(18px, 3.8vmin, 30px)', color: HUB.sand, textAlign: 'right' }}>{player.twelfth ? '12' : (player.battingPosition ?? index + 1)}</Typography>
              <Typography component="span" sx={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: 'clamp(17px, 3.4vmin, 28px)', lineHeight: 1.1, color: HUB.cream, overflowWrap: 'anywhere' }}>{fullName(player)}</Typography>
              <Box sx={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 0.75 }}>
                {player.captain && <Marker text="C" />}
                {player.keeper && <Marker text="W/K" />}
                {player.shirtNumber != null && <Typography component="span" sx={{ fontSize: 'clamp(14px, 2.8vmin, 20px)', color: HUB.muted, minWidth: '2.2em', textAlign: 'right' }}>#{player.shirtNumber}</Typography>}
              </Box>
            </Box>
          ))}
        </Box>
      ) : (
        <Box data-testid="show-team-empty" sx={{ py: 6, textAlign: 'center' }}>
          <Typography sx={{ fontSize: 22, color: HUB.muted }}>No Team Selected Yet</Typography>
        </Box>
      )}
    </Box>
  )
}
