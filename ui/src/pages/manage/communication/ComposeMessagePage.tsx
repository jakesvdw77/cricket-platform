import { useMemo, useState } from 'react'
import { Autocomplete, Box, MenuItem, ToggleButton, Typography } from '@mui/material'
import { Link as RouterLink, useOutletContext } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Button } from '../../../components/Button'
import { CompactToggleGroup } from '../../../components/CompactToggleGroup'
import { EmptyState } from '../../../components/EmptyState'
import { Input } from '../../../components/Input'
import { RecordFormScreen } from '../../../components/RecordFormScreen'
import { SectionTreeSelect } from '../../../components/SectionTreeSelect'
import { MESSAGE_BODY_MAX, MESSAGE_SUBJECT_MAX, useMessageAudiences, useSendMessage } from '../../../api/messageApi'
import type { MessageAudienceType, SendMessageRequest } from '../../../api/messageApi'
import { listPlayers } from '../../../api/playerApi'
import type { Player } from '../../../api/playerApi'
import { listSections } from '../../../api/sectionApi'
import { useAfterSave, useBackLink } from '../../../hooks/useReturnTo'
import { compactFieldSx } from '../../../utils/compactFieldSx'
import { errorDetail, errorStatus } from '../../../utils/errorDetail'
import { AUDIENCE_LABELS, availableAudiences, sectionsForPicker, sentNotice } from './messageFormat'

const LIST_PATH = '/manage/communication'

const playerName = (player: Player) => `${player.firstName} ${player.lastName}`.trim()

// docs/specs/161-communication.md: Create New Message, a RecordFormScreen page (a dialog is not used on a phone). Send To offers only the
// audiences the server says this caller may use (`/audiences`); below it ONE picker for the chosen audience (a section tree, a team select or
// a searchable player list). Subject (120) and Message (2,000, with a counter) are plain text. The send response carries the number of players
// reached, which the list shows as a notice. The server re-checks every rule, including an empty audience (400).
export default function ComposeMessagePage() {
  const { clubId } = useOutletContext<{ clubId?: string }>()
  const afterSave = useAfterSave(LIST_PATH)
  const cancelLink = useBackLink(LIST_PATH, 'Cancel')
  const audiencesQuery = useMessageAudiences(clubId)
  const send = useSendMessage(clubId ?? '')

  const available = useMemo(() => availableAudiences(audiencesQuery.data), [audiencesQuery.data])
  const [chosen, setChosen] = useState<MessageAudienceType | null>(null)
  const audience: MessageAudienceType | null = chosen && available.includes(chosen) ? chosen : (available[0] ?? null)
  const [sectionId, setSectionId] = useState<string | null>(null)
  const [teamId, setTeamId] = useState('')
  const [player, setPlayer] = useState<Player | null>(null)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [submitted, setSubmitted] = useState(false)

  // The tree needs the club's real hierarchy, which a section manager may not be able to read: then it falls back to a flat list.
  const sectionsQuery = useQuery({
    queryKey: ['managed-club', clubId, 'sections'],
    queryFn: () => listSections(clubId as string),
    enabled: Boolean(clubId) && available.includes('SECTION'),
    retry: false,
  })
  const pickerSections = useMemo(
    () => sectionsForPicker(clubId ?? '', audiencesQuery.data?.sections ?? [], sectionsQuery.data),
    [clubId, audiencesQuery.data, sectionsQuery.data],
  )
  // The server narrows the club's players to what this caller may see; the picker filters them as the manager types.
  const playersQuery = useQuery({
    queryKey: ['managed-club', clubId, 'players', 'message-picker'],
    queryFn: () => listPlayers(clubId as string, { includeInactive: false }),
    enabled: Boolean(clubId) && audience === 'PLAYER',
    retry: false,
  })

  if (!clubId) return <EmptyState title="Not authorized" description="No club is associated with your account." />
  if (audiencesQuery.isPending) return null
  if (audiencesQuery.isError || !audiencesQuery.data) {
    const forbidden = errorStatus(audiencesQuery.error) === 403
    return (
      <EmptyState
        title={forbidden ? 'Not authorized' : "Couldn't load audiences"}
        description={forbidden ? 'Your access does not include sending messages.' : 'Something went wrong. Please try again.'}
      />
    )
  }
  if (available.length === 0 || !audience) {
    return <EmptyState title="Nobody to message" description="Your access does not cover any section, team or player yet." />
  }

  const errors = {
    section: audience === 'SECTION' && !sectionId ? 'Choose a section.' : '',
    team: audience === 'TEAM' && !teamId ? 'Choose a team.' : '',
    player: audience === 'PLAYER' && !player ? 'Choose a player.' : '',
    subject: subject.trim() ? '' : 'Enter a subject.',
    body: body.trim() ? '' : 'Enter a message.',
  }
  const invalid = Object.values(errors).some(Boolean)
  const show = (message: string) => (submitted ? message : '')

  const handleSend = () => {
    setSubmitted(true)
    if (invalid) return
    const request: SendMessageRequest = {
      audienceType: audience,
      ...(audience === 'SECTION' && sectionId ? { sectionId } : {}),
      ...(audience === 'TEAM' ? { teamId } : {}),
      ...(audience === 'PLAYER' && player ? { playerProfileId: player.id } : {}),
      subject: subject.trim(),
      body: body.trim(),
    }
    send.mutate(request, { onSuccess: (sent) => afterSave({ state: { notice: sentNotice(sent.recipientCount) } }) })
  }

  const serverError = send.isError ? errorDetail(send.error, 'The message could not be sent. Please try again.') : ''

  return (
    <RecordFormScreen
      title="Create New Message"
      backTo={LIST_PATH}
      backLabel="Back to Communication"
      compact
      actions={
        <>
          <Button size="compact" variant="secondary" component={RouterLink} to={cancelLink.to ?? LIST_PATH}>
            Cancel
          </Button>
          <Button size="compact" onClick={handleSend} disabled={send.isPending}>
            {send.isPending ? 'Sending…' : 'Send Message'}
          </Button>
        </>
      }
    >
      <Box sx={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 720, ...compactFieldSx }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            Send To
          </Typography>
          <CompactToggleGroup<MessageAudienceType>
            value={audience}
            onChange={(next) => {
              setChosen(next)
              send.reset()
            }}
            ariaLabel="Send to"
            fullWidthOnPhone
          >
            {available.map((type) => (
              <ToggleButton key={type} value={type} aria-label={AUDIENCE_LABELS[type]}>
                {AUDIENCE_LABELS[type]}
              </ToggleButton>
            ))}
          </CompactToggleGroup>
        </Box>

        {audience === 'CLUB' && (
          <Typography variant="body2" color="text.secondary">
            Every active player in the club.
          </Typography>
        )}

        {audience === 'SECTION' && (
          <SectionTreeSelect
            label="Section"
            sections={pickerSections}
            value={sectionId}
            onChange={setSectionId}
            error={Boolean(show(errors.section))}
            helperText={show(errors.section) || 'Includes every section beneath it.'}
          />
        )}

        {audience === 'TEAM' && (
          <Input
            select
            label="Team"
            value={teamId}
            onChange={(event) => setTeamId(event.target.value)}
            error={Boolean(show(errors.team))}
            helperText={show(errors.team) || "The team's squad for the current season."}
          >
            {audiencesQuery.data.teams.map((team) => (
              <MenuItem key={team.id} value={team.id}>
                {team.name}
              </MenuItem>
            ))}
          </Input>
        )}

        {audience === 'PLAYER' && (
          <Autocomplete
            options={playersQuery.data ?? []}
            loading={playersQuery.isPending}
            value={player}
            onChange={(_event, next) => setPlayer(next)}
            getOptionLabel={playerName}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            noOptionsText={playersQuery.isError ? 'The players could not be loaded.' : 'No matching players'}
            renderInput={(inputParams) => (
              <Input
                {...inputParams}
                label="Player"
                placeholder="Search for a player"
                error={Boolean(show(errors.player))}
                helperText={show(errors.player) || undefined}
              />
            )}
          />
        )}

        {serverError && (
          <Typography variant="body2" color="error.main" role="alert">
            {serverError}
          </Typography>
        )}

        <Input
          label="Subject"
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          inputProps={{ maxLength: MESSAGE_SUBJECT_MAX }}
          error={Boolean(show(errors.subject))}
          helperText={show(errors.subject) || undefined}
          required
        />

        <Input
          label="Message"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          multiline
          minRows={6}
          inputProps={{ maxLength: MESSAGE_BODY_MAX }}
          error={Boolean(show(errors.body))}
          helperText={
            <Box component="span" sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
              <span>{show(errors.body) || 'Plain text only.'}</span>
              <span data-testid="message-counter">{`${body.length} / ${MESSAGE_BODY_MAX}`}</span>
            </Box>
          }
          required
        />
      </Box>
    </RecordFormScreen>
  )
}
