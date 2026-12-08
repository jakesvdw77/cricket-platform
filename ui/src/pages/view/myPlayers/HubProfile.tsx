import { isUnder18 } from '../../../utils/ageEligibility'
import { BATTING_POSITION_LABEL } from '../../../utils/playerLabels'
import { useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { Alert, Avatar, Box, Chip, Snackbar, Typography } from '@mui/material'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined'
import PeopleOutlineIcon from '@mui/icons-material/PeopleOutline'
import { Button } from '../../../components/Button'
import { BOWLING_TYPE_OPTIONS } from '../../../components/PlayerForm/PlayerForm'
import type { MyPlayer } from '../../../api/myPlayersApi'
import { ContactCard } from './ContactCard'
import { FollowerRows } from './FollowerRows'
import { HubPageHeader } from './HubPageHeader'
import { HUB, hubGoldButton, hubOutlineButton, hubPageHeading } from './hubStyle'
import type { MyPlayerAgent } from '../../../api/myPlayersApi'
import { blackAlpha, GOLD_DISC_GRADIENT } from '../../../brandTokens'

// docs/specs/119 3C and 121: the Profile section of the player hub is a sub menu of five pages: Player Card, Contact, Cricket,
// Medical and Agents. Fields with no value are hidden and a page with none says "Nothing added yet". Each page but Agents has
// its own filled Edit button (top right of the heading row) opening /profile/<page>/edit, the dark edit form restricted to
// that page's fields (nothing opens over the console). Agents lists every agent, the primary first; only the primary agent
// sees the masked emails.
const STANCE: Record<string, string> = { RIGHT_HANDED: 'Right-handed', LEFT_HANDED: 'Left-handed' }
const ARM: Record<string, string> = { RIGHT_ARM: 'Right-arm', LEFT_ARM: 'Left-arm' }
type FieldValue = string | number | null | undefined
const has = (value: FieldValue) => value !== null && value !== undefined && value !== ''

function dobText(iso: string | null): string | null {
  if (!iso) return null
  const date = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(date.getTime())) return null
  const now = new Date()
  let age = now.getFullYear() - date.getFullYear()
  if (now.getMonth() < date.getMonth() || (now.getMonth() === date.getMonth() && now.getDate() < date.getDate())) age -= 1
  return `${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} (age ${age})`
}

export type ProfilePage = 'contact' | 'cricket' | 'agents' | 'followers'
const TITLE: Record<ProfilePage, string> = { contact: 'Details', cricket: 'Cricket Skills', agents: 'Access', followers: 'Followers' }

function Facts({ fields }: { fields: Array<[string, FieldValue]> }) {
  const shown = fields.filter(([, value]) => has(value))
  if (shown.length === 0) return null
  return (
    <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: 'repeat(auto-fit, minmax(min(190px, 100%), 1fr))' }}>
      {shown.map(([label, value]) => (
        <Box key={label} sx={{ border: 1, borderColor: HUB.lineSoft, bgcolor: blackAlpha(0.28), borderRadius: '4px', px: 1.5, py: 1.25, minWidth: 0 }}>
          <Typography component="small" sx={{ display: 'block', color: HUB.muted, fontSize: 12, letterSpacing: '.06em', textTransform: 'uppercase' }}>
            {label}
          </Typography>
          <Typography fontSize={17} fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>
            {value}
          </Typography>
        </Box>
      ))}
    </Box>
  )
}

// The medical aid fields as one group (shown under Contact; a Medical page could reuse it).
const medicalFacts = (player: MyPlayer): Array<[string, FieldValue]> => [['Provider', player.medicalAidProvider], ['Member number', player.medicalAidMemberNumber]]

function Empty() {
  return (
    <Box data-testid="profile-empty" sx={{ border: 1, borderStyle: 'dashed', borderColor: HUB.line, borderRadius: '4px', p: 2, bgcolor: blackAlpha(0.22), color: HUB.muted }}>
      <Box component="b" sx={{ color: HUB.cream, display: 'block' }}>
        Nothing added yet
      </Box>
    </Box>
  )
}

function JerseyTile({ number }: { number: number }) {
  return (
    <Box data-testid="jersey-tile" sx={{ textAlign: 'center', fontFamily: HUB.display, fontWeight: 700, border: `1px solid ${HUB.line}`, borderRadius: '4px', px: 2.25, pt: 0.75, pb: 0.5, bgcolor: blackAlpha(0.25) }}>
      <Box component="small" sx={{ display: 'block', fontSize: 12, letterSpacing: '.14em', color: HUB.muted, fontWeight: 500 }}>
        JERSEY
      </Box>
      <Box component="span" sx={{ fontSize: 46, lineHeight: 1, color: HUB.gold }}>
        {number}
      </Box>
    </Box>
  )
}

function AgentRow({ agent }: { agent: MyPlayerAgent }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', minHeight: 44 }}>
      <Typography fontWeight={600} fontSize={17}>
        {agent.name}
      </Typography>
      {agent.maskedEmail && (
        <Typography fontSize={14} sx={{ color: HUB.muted }}>
          {agent.maskedEmail}
        </Typography>
      )}
      {agent.you && <Chip size="small" variant="outlined" label="You" sx={{ color: HUB.cream, borderColor: HUB.cream, height: 22 }} />}
      {agent.main && <Chip size="small" label="Main contact" sx={{ bgcolor: HUB.gold, color: HUB.ink, fontWeight: 700, height: 22 }} />}
      {agent.status === 'INVITED' && <Chip size="small" variant="outlined" label="Pending invitation" sx={{ color: HUB.sand, borderColor: HUB.sand, borderStyle: 'dashed', height: 22 }} />}
    </Box>
  )
}

// The player card at the top of every Profile page (docs/specs/121): avatar, name, club and group, the jersey tile, then date
// of birth with age, club, sections and teams. Its one control is the pencil badge on the photo, which opens the photo and date of birth edit view.
// Any linked person may change the photo, so the pencil is always offered (date of birth follows canEditDateOfBirth in the form).
function ProfileCard({ player, onEdit }: { player: MyPlayer; onEdit: (() => void) | null }) {
  const initials = `${player.firstName[0] ?? ''}${player.lastName[0] ?? ''}`.toUpperCase()
  return (
    <Box data-testid="profile-card" sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.75 }}>
      <Box sx={{ display: 'flex', gap: 2.5, alignItems: 'center', flexWrap: 'wrap' }}>
        {/* Owner, 2026-11-12: the photo is the control. A round pencil badge on its corner opens the photo and date of birth edit view, so
            the page has one Edit button (the heading's) and no second, look-alike one. */}
        <Box
          component={onEdit ? 'button' : 'div'}
          type={onEdit ? 'button' : undefined}
          aria-label={onEdit ? 'Edit photo and date of birth' : undefined}
          onClick={onEdit ?? undefined}
          sx={{ position: 'relative', flex: 'none', p: 0, m: 0, border: 0, bgcolor: 'transparent', borderRadius: '50%', cursor: onEdit ? 'pointer' : 'default', font: 'inherit', '&:focus-visible': { outline: `2px solid ${HUB.cream}`, outlineOffset: 3 } }}
        >
          <Avatar
            src={player.photoUrl ?? undefined}
            alt=""
            sx={{ width: { xs: 72, md: 112 }, height: { xs: 72, md: 112 }, border: `3px solid ${HUB.cream}`, fontFamily: HUB.display, fontWeight: 700, fontSize: { xs: 28, md: 44 }, letterSpacing: '.04em', color: HUB.ink, background: GOLD_DISC_GRADIENT }}
          >
            {initials}
          </Avatar>
          {onEdit && <Box
            component="span"
            aria-hidden
            data-testid="photo-edit-badge"
            sx={{ position: 'absolute', right: -2, bottom: -2, width: 28, height: 28, borderRadius: '50%', bgcolor: HUB.gold, color: HUB.ink, border: `2px solid ${HUB.ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <EditOutlinedIcon sx={{ fontSize: 16 }} />
          </Box>}
        </Box>
        <Box sx={{ minWidth: 0, flex: '1 1 200px' }}>
          <Typography sx={{ fontFamily: HUB.display, fontWeight: 700, fontSize: { xs: 26, md: 'clamp(26px, 3vw, 36px)' }, lineHeight: 1, letterSpacing: '0.02em', textTransform: 'uppercase', overflowWrap: 'anywhere' }}>
            {player.firstName} {player.lastName}
          </Typography>
          <Typography fontSize={15} sx={{ color: HUB.muted, mt: 0.75 }}>
            {[player.clubName, player.groupLabel].filter(Boolean).join(' · ')}
          </Typography>
        </Box>
        <Box sx={{ ml: { md: 'auto' }, display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
          {player.jerseyNumber !== null && <JerseyTile number={player.jerseyNumber} />}
        </Box>
      </Box>
      <Facts fields={[['Date of birth', dobText(player.dateOfBirth)], ['Club', player.clubName], ['Sections', player.sectionNames.join(', ')], ['Teams', player.teamNames.join(', ')]]} />
    </Box>
  )
}

export function HubProfile({ player, page }: { player: MyPlayer; page: ProfilePage }) {
  const navigate = useNavigate()
  // The removed contact's card is gone by the time the list refreshes, so its success toast lives here.
  const [removedText, setRemovedText] = useState<string | null>(null)
  const onRemoved = (text: string) => setRemovedText(text)
  const base = `/account/players/${player.key}/profile`
  // docs/specs/171: the Followers page lives under the Following menu item (following/followers), not Profile.
  const pageBase = page === 'followers' ? `/account/players/${player.key}/following` : base
  const bowlingType = BOWLING_TYPE_OPTIONS.find((option) => option.value === player.bowlingType)?.label ?? null
  const bowling = [player.bowlingArm ? ARM[player.bowlingArm] : null, bowlingType].filter(Boolean).join(', ')
  const batting = player.battingStance ? STANCE[player.battingStance] : null
  const alt = [player.altContactName, player.altContactPhone].filter(Boolean).join(', ')
  // Contact and Cricket have an Edit unless the Edit Profile switch is off (docs/specs/171); Agents only for someone who may manage agents.
  const editable = page === 'agents' || page === 'followers' ? player.canManageAgents : player.canEditProfile

  // docs/specs/171: a player's own login with any switch off is told who decides, in one line (Hub copy uses first names).
  const limited = player.level === 'PLAYER' && !(player.canViewStatsResults && player.canViewSchedule && player.canAnswerAvailability && player.canViewUpdates && player.canEditProfile)
  const mainContact = player.agents.find((agent) => agent.main)
  const limitedLine = limited ? (mainContact ? `${mainContact.name.split(' ')[0]} decides what ${player.firstName} can change.` : 'Your contact decides what can be changed.') : null

  const heading = (
    <HubPageHeader
      title={TITLE[page]}
      actions={
        editable ? (
          <Button size="compact" startIcon={page === 'agents' ? <GroupOutlinedIcon /> : page === 'followers' ? <PeopleOutlineIcon /> : <EditOutlinedIcon />} onClick={() => navigate(`${pageBase}/${page}/edit`)} sx={hubGoldButton}>
            {/* The Contacts page does not edit fields: it adds, hands over and cancels, so its button says so (owner, 2026-12-07). */}
            {page === 'agents' ? 'Manage Access' : page === 'followers' ? 'Invite Followers' : 'Edit'}
          </Button>
        ) : undefined
      }
    />
  )

  let body
  if (page === 'agents') {
    // Primary first, then the other active agents, invitations last (the server sends this order; this keeps it for any list).
    const rank = (agent: MyPlayerAgent) => (agent.main ? 0 : agent.status === 'INVITED' ? 2 : 1)
    // docs/specs/171: followers have their own Followers page, never among the contacts.
    const agents = player.agents.filter((agent) => agent.level !== 'FOLLOWER').sort((a, b) => rank(a) - rank(b))
    const agentLine = player.agentCount === 1 ? '1 contact manages this player.' : `${player.agentCount} contacts manage this player.`
    body = (
      <>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.25 }} data-testid="my-player-agents">
          {agents.length > 0 ? (
            agents.map((agent, index) =>
              player.canManageAgents && agent.status === 'ACTIVE' && agent.linkId ? (
                <ContactCard key={agent.linkId} playerKey={player.key} playerFirstName={player.firstName} agent={agent} onRemoved={onRemoved} />
              ) : (
                <AgentRow key={agent.linkId ?? `${agent.name}-${index}`} agent={agent} />
              ),
            )
          ) : (
            <Typography fontSize={15} sx={{ color: HUB.muted }}>
              {player.agentCount > 0 ? agentLine : 'No contacts manage this player.'}
            </Typography>
          )}
        </Box>
        {!player.canManageAgents && !player.self && player.myLinkId && (
          <Box>
            <Button variant="secondary" size="compact" sx={hubOutlineButton} onClick={() => navigate(`${base}/agents/leave`)}>
              Leave
            </Button>
          </Box>
        )}
      </>
    )
  } else if (page === 'followers') {
    body = player.canManageAgents ? <FollowerRows followers={player.agents.filter((agent) => agent.level === 'FOLLOWER')} playerFirstName={player.firstName} /> : <Empty />
  } else {
    const fields: Array<[string, FieldValue]> =
      page === 'contact' ? (isUnder18(player.dateOfBirth) ? [['Parent or guardian phone', player.phone], ['Parent or guardian email', player.email], ['Second contact', alt]] : [['Phone', player.phone], ['Email', player.email], ['Alternative contact', alt]]) : [['Batting', batting], ['Batting position', player.battingPosition ? BATTING_POSITION_LABEL[player.battingPosition] : null], ['Wicketkeeper', player.isWicketKeeper ? 'Yes' : null], ['Bowling', bowling], ['Part-time bowler', player.isPartTimeBowler ? 'Yes' : null]]
    // docs/specs/164 rule 8: a viewer who can edit sees what is still missing, with a hint, instead of a blank page; the junior's phone says why it matters.
    // A viewer who cannot edit keeps the plain "Nothing added yet".
    if (player.canEditProfile) {
      const junior = isUnder18(player.dateOfBirth)
      for (const field of fields) {
        if (has(field[1]) || field[0] === 'Wicketkeeper' || field[0] === 'Part-time bowler') continue
        field[1] = junior && page === 'contact' && field[0] === 'Parent or guardian phone' ? 'Not added yet. The team manager calls this on match day.' : 'Not added yet'
      }
    }
    const medical = page === 'contact' ? medicalFacts(player) : []
    const anyField = fields.some(([, value]) => has(value))
    const anyMedical = medical.some(([, value]) => has(value))
    body = (
      <>
        {anyField && <Facts fields={fields} />}
        {anyMedical && (
          <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1 }} data-testid="medical-group">
            <Typography component="h3" sx={{ ...hubPageHeading, fontSize: 16, color: HUB.muted }}>
              Medical aid
            </Typography>
            <Facts fields={medical} />
          </Box>
        )}
        {!anyField && !anyMedical && <Empty />}
      </>
    )
  }

  return (
    <Box data-testid="hub-profile" sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.75 }}>
      {page !== 'followers' && <ProfileCard player={player} onEdit={player.canEditProfile ? () => navigate(`${base}/${page}/edit-card`) : null} />}
      {page !== 'followers' && limitedLine && (
        <Typography data-testid="limited-line" fontSize={14} sx={{ color: HUB.muted }}>
          {limitedLine}
        </Typography>
      )}
      {heading}
      {body}
      <Snackbar open={Boolean(removedText)} autoHideDuration={2500} onClose={() => setRemovedText(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} sx={{ bottom: { xs: 76, sm: 76 } }}>
        <Alert severity="success" variant="filled" sx={{ py: 0, alignItems: 'center' }}>
          {removedText}
        </Alert>
      </Snackbar>
    </Box>
  )
}
