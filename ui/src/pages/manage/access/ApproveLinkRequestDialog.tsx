import { useEffect, useMemo, useState } from 'react'
import {
  Alert,
  Autocomplete,
  Box,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
  TextField,
  ToggleButton,
  Typography,
} from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Button } from '../../../components/Button'
import { CompactToggleGroup } from '../../../components/CompactToggleGroup'
import { Input } from '../../../components/Input'
import { SectionTreeSelect } from '../../../components/SectionTreeSelect'
import { listPlayers } from '../../../api/playerApi'
import type { Player } from '../../../api/playerApi'
import { listSections } from '../../../api/sectionApi'
import { useApproveLinkRequest, usePlayerLinks } from '../../../api/playerAccountsApi'
import type { LinkRequest, MainAgentMode } from '../../../api/playerAccountsApi'
import { formatDateOfBirth } from '../../../utils/playerFormat'
import { dobDiffers, dobDiffersText } from './linkRequestFormat'

export type ApproveMode = 'existing' | 'new'

export interface ApproveLinkRequestDialogProps {
  clubId: string
  request: LinkRequest | null
  mode: ApproveMode
  onClose: () => void
}

type Step = 'choose' | 'confirm'

const name = (p: { firstName: string; lastName: string }) => `${p.firstName} ${p.lastName}`

// docs/specs/119 Part 3: approve in two steps, choose then an explicit confirm (the server also refuses without
// confirm: true). "existing" picks or confirms the suggested player (and, when that player already has a main agent,
// asks replace or add); "new" is "New player and approve" with the typed details editable first.
export function ApproveLinkRequestDialog({ clubId, request, mode, onClose }: ApproveLinkRequestDialogProps) {
  const approve = useApproveLinkRequest(clubId)
  const [step, setStep] = useState<Step>('choose')
  const [picked, setPicked] = useState<{ id: string; label: string } | null>(null)
  const [agentMode, setAgentMode] = useState<MainAgentMode | null>(null)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [sectionId, setSectionId] = useState<string | null>(null)
  // docs/specs/171: what the requester becomes. The player's own login is never the main contact.
  const [level, setLevel] = useState<'CONTACT' | 'PLAYER'>('CONTACT')

  useEffect(() => {
    if (!request) return
    setStep('choose')
    setAgentMode(null)
    setLevel('CONTACT')
    approve.reset()
    const suggested = request.suggestedPlayer
    setPicked(suggested ? { id: suggested.playerId, label: name(suggested) } : null)
    setFirstName(request.typedFirstName)
    setLastName(request.typedLastName)
    setDateOfBirth(request.typedDateOfBirth)
    setSectionId(request.sectionId ?? null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.id, mode])

  const open = Boolean(request)
  const existing = mode === 'existing'
  const players = useQuery({
    queryKey: ['managed-club', clubId, 'players', 'link-picker'],
    queryFn: () => listPlayers(clubId, { includeInactive: false }),
    enabled: open && existing,
  })
  const sections = useQuery({
    queryKey: ['managed-club', clubId, 'sections'],
    queryFn: () => listSections(clubId),
    enabled: open && !existing,
  })
  const links = usePlayerLinks(clubId, existing ? picked?.id : undefined)
  const suggested = request?.suggestedPlayer
  const hasMainAgent = useMemo(() => {
    if (!existing || !picked) return false
    if (links.data) return links.data.some((link) => link.main)
    return suggested && suggested.playerId === picked.id ? suggested.hasMainAgent : false
  }, [existing, picked, links.data, suggested])
  const mainAgentName = links.data?.find((link) => link.main)?.agentName ?? (suggested?.playerId === picked?.id ? suggested?.mainAgentName : null)

  const options = useMemo(() => (players.data ?? []).map((p: Player) => ({ id: p.id, label: name(p) })), [players.data])
  const ownLogin = level === 'PLAYER'
  const effectiveMode: MainAgentMode = existing && hasMainAgent && !ownLogin ? (agentMode ?? 'ADD') : 'MAKE_MAIN'
  const choiceComplete = existing ? Boolean(picked) && (!hasMainAgent || ownLogin || agentMode !== null) : Boolean(firstName.trim() && lastName.trim() && dateOfBirth)
  const busy = approve.isPending

  const submit = () => {
    if (!request) return
    approve.mutate(
      {
        id: request.id,
        input: existing
          ? { playerId: picked?.id, mainAgentMode: effectiveMode, confirm: true, ...(ownLogin ? { level } : {}) }
          : {
              newPlayer: { firstName: firstName.trim(), lastName: lastName.trim(), dateOfBirth, ...(sectionId ? { sectionId } : {}) },
              mainAgentMode: 'MAKE_MAIN',
              confirm: true,
              ...(ownLogin ? { level } : {}),
            },
      },
      { onSuccess: onClose },
    )
  }

  const confirmLines = existing
    ? [
        `Link ${request?.requesterName} (${request?.requesterEmail}) to ${picked?.label}.`,
        ownLogin
          ? "They become the player's own login, not a contact. The main contact decides what it can see and do."
          : effectiveMode === 'MAKE_MAIN'
          ? hasMainAgent
            ? `They become the main contact and replace ${mainAgentName ?? 'the current main contact'}.`
            : 'They become the main contact.'
          : 'They are added as another contact. The current main contact stays.',
      ]
    : [
        `Create the player ${firstName.trim()} ${lastName.trim()}, born ${formatDateOfBirth(dateOfBirth)}, as a verified player.`,
        ownLogin ? `Link ${request?.requesterName} (${request?.requesterEmail}) as the player's own login.` : `Link ${request?.requesterName} (${request?.requesterEmail}) as their main contact.`,
      ]

  const accessLevel = (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
      <Typography variant="body2" fontWeight={600} id="approve-access-level">
        Access Level
      </Typography>
      <CompactToggleGroup<'CONTACT' | 'PLAYER'> ariaLabel="Access Level" value={level} onChange={setLevel}>
        <ToggleButton value="CONTACT" aria-label="Contact">
          Contact
        </ToggleButton>
        <ToggleButton value="PLAYER" aria-label="Player">
          Player
        </ToggleButton>
      </CompactToggleGroup>
      <Typography variant="caption" color="text.secondary" sx={{ flexBasis: '100%' }}>
        {level === 'PLAYER'
          ? "Player: the player's own login. It is never the main contact, and the main contact decides what it can see and do."
          : 'Contact: a parent, guardian or cricket agent who manages the player.'}
      </Typography>
    </Box>
  )
  // Owner, 2026-12-08: the requester already said which button they pressed. A parent request is a Contact, so the choice is not asked.
  const askAccessLevel = request?.requesterRole !== 'PARENT'

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>{existing ? 'Approve link request' : 'New player and approve'}</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '8px !important' }}>
        {request && (
          <Typography variant="body2" color="text.secondary">
            {request.requesterName} asked to link {request.typedFirstName} {request.typedLastName}, born {formatDateOfBirth(request.typedDateOfBirth)}.
          </Typography>
        )}

        {step === 'choose' && existing && (
          <>
            <Autocomplete
              options={options}
              value={picked}
              loading={players.isPending}
              onChange={(_, value) => {
                setPicked(value)
                setAgentMode(null)
              }}
              isOptionEqualToValue={(a, b) => a.id === b.id}
              getOptionLabel={(option) => option.label}
              renderInput={(params) => <TextField {...params} size="small" label="Player" />}
            />
            {suggested && picked?.id === suggested.playerId && (
              <Typography variant="caption" color="text.secondary">
                Suggested by name and date of birth{suggested.sectionName ? `, ${suggested.sectionName}` : ''}.
              </Typography>
            )}
            {askAccessLevel && accessLevel}
            {picked && hasMainAgent && !ownLogin && (
              <FormControl>
                <FormLabel id="main-agent-mode-label">{mainAgentName ?? 'This player'} is already the main contact. What should happen?</FormLabel>
                <RadioGroup aria-labelledby="main-agent-mode-label" value={agentMode ?? ''} onChange={(event) => setAgentMode(event.target.value as MainAgentMode)}>
                  <FormControlLabel value="MAKE_MAIN" control={<Radio />} label="Make main contact (replaces)" />
                  <FormControlLabel value="ADD" control={<Radio />} label="Add as another contact" />
                </RadioGroup>
              </FormControl>
            )}
          </>
        )}

        {step === 'choose' && !existing && (
          <>
            {askAccessLevel && accessLevel}
            <Input label="First name" value={firstName} onChange={(event) => setFirstName(event.target.value)} autoComplete="off" />
            <Input label="Last name" value={lastName} onChange={(event) => setLastName(event.target.value)} autoComplete="off" />
            <Input
              label="Date of birth"
              type="date"
              value={dateOfBirth}
              onChange={(event) => setDateOfBirth(event.target.value)}
              InputLabelProps={{ shrink: true }}
            />
            <SectionTreeSelect label="Section (optional)" sections={sections.data ?? []} value={sectionId} onChange={setSectionId} allowClear allLabel="No section" />
          </>
        )}

        {step === 'confirm' && (
          <Box role="group" aria-label="Confirm approval" sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {confirmLines.map((line) => (
              <Typography key={line} variant="body2" fontWeight={600}>
                {line}
              </Typography>
            ))}
            {existing && request && picked?.id === suggested?.playerId && dobDiffers(request) && (
              <Alert severity="warning">{dobDiffersText(request.typedDateOfBirth, suggested?.dateOfBirth)}</Alert>
            )}
            <Typography variant="body2" color="text.secondary">
              {ownLogin ? "They will use this player's own login, starting with the access set for the player's age. Please check you have verified the request." : 'They will be able to see this player and answer availability. Please check you have verified the request.'}
            </Typography>
          </Box>
        )}

        {approve.isError && <Alert severity="error">We could not approve this request. It may already have been decided. Please try again.</Alert>}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, flexWrap: 'wrap', gap: 1 }}>
        <Button size="compact" variant="ghost" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        {step === 'confirm' ? (
          <>
            <Button size="compact" onClick={() => setStep('choose')} disabled={busy}>
              Back
            </Button>
            <Button size="compact" onClick={submit} disabled={busy}>
              {busy ? 'Approving…' : 'Confirm and approve'}
            </Button>
          </>
        ) : (
          <Button size="compact" onClick={() => setStep('confirm')} disabled={!choiceComplete}>
            Next
          </Button>
        )}
      </DialogActions>
    </Dialog>
  )
}
