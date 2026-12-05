import { useEffect, useMemo, useState } from 'react'
import { Alert, Autocomplete, Box, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, ToggleButton, Typography, useMediaQuery } from '@mui/material'
import { useTheme } from '@mui/material/styles'
import CloseIcon from '@mui/icons-material/Close'
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined'
import EditNoteOutlinedIcon from '@mui/icons-material/EditNoteOutlined'
import { usePermissions } from '../../auth/permissions'
import type { PermissionKey } from '../../auth/permissions'
import {
  NOTES_MAX_BULLETS,
  useAddTeamManager,
  useRemoveTeamManager,
  useTeamManagerAccessHours,
  useTeamManagerAssignments,
  useTeamManagerLeagueOptions,
  useTeamManagerNotes,
  useTeamManagerRecentPeople,
  useUpdateTeamManagerNotes,
} from '../../api/teamManagerAssignmentApi'
import type { AddTeamManagerResult, TeamManagerAssignment, TeamManagerKind } from '../../api/teamManagerAssignmentApi'
import { errorDetail, errorStatus } from '../../utils/errorDetail'
import { Button } from '../Button'
import { CompactToggleGroup } from '../CompactToggleGroup'
import { ConfirmDialog } from '../ConfirmDialog'
import { Input } from '../Input'
import { ManageMenu } from '../ManageMenu'
import type { ManageMenuItem } from '../ManageMenu'
import { badgeSx } from '../RecordCard'
import { BulletNotesEditor, cleanNotes } from './BulletNotesEditor'

export interface AssignTeamManagerOption {
  id: string
  label: string
}

export interface AssignTeamManagerDialogProps {
  open: boolean
  onClose: () => void
  clubId: string
  teamId: string
  teamName: string
  // The team's section, for the permission reach (This Match Only needs SELECTION_MANAGE, the other two TEAMS_EDIT).
  sectionId: string | null
  // Which scope the dialog opens on (a match entry opens on This Match Only). Falls back to the first scope the caller may use.
  initialKind?: TeamManagerKind
  // Whole Season: the seasons to pick from (a single one is simply shown) and the one chosen first.
  seasons?: AssignTeamManagerOption[]
  seasonId?: string | null
  // This Match Only: the matches to pick from, and the one chosen first. With no list, just the one match, named by matchLabel.
  matches?: AssignTeamManagerOption[]
  matchId?: string | null
  matchLabel?: string | null
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const KIND_LABEL: Record<TeamManagerKind, string> = { SEASON: 'Season', LEAGUE: 'League', MATCH: 'On The Day' }
const KIND_PERMISSION: Record<TeamManagerKind, PermissionKey> = { SEASON: 'TEAMS_EDIT', LEAGUE: 'TEAMS_EDIT', MATCH: 'SELECTION_MANAGE' }

function hoursText(hours: number): string {
  return hours === 1 ? '1 hour' : `${hours} hours`
}

// docs/specs/164: what the server did, in words (as the Access screen's Add New Person says it).
function outcomeMessage(result: AddTeamManagerResult, teamName: string): { severity: 'success' | 'warning'; text: string } {
  const name = result.assignment.name
  if (result.invitationFailed) {
    return { severity: 'warning', text: `${name} is now assigned to ${teamName}, but the invitation email could not be sent. Remove and assign again, or ask them to use Forgot Password.` }
  }
  if (result.accountExisted) {
    return { severity: 'success', text: `${name} is now assigned to ${teamName}. They already have an account and have been emailed.` }
  }
  if (result.invitationSent) {
    return { severity: 'success', text: `${name} is now assigned to ${teamName}. An invitation to set a password has been emailed.` }
  }
  return { severity: 'success', text: `${name} is now assigned to ${teamName}.` }
}

function failureMessage(error: unknown): string {
  const status = errorStatus(error)
  if (status === 409) return errorDetail(error, 'This person is already assigned here, or their account is suspended.')
  if (status === 429) return errorDetail(error, 'The daily invitation limit for this club has been reached. Try again tomorrow.')
  return errorDetail(error, 'We could not assign this team manager. Please try again.')
}

// docs/specs/164 (manager side): Assign Team Manager, opened from the Team page, the Matches list and Team Selection. A dialog (full screen on a
// phone) like the Access screen's Add New Person, not a routed page. Scope first (only what the caller may use), then who, then the notes the
// team manager reads. A known person is NOT locked: the server links by email and never overwrites a name (plan flag 4). Below it, the
// team's current assignments with Edit Notes and Remove. The server enforces every rule again.
export function AssignTeamManagerDialog({
  open,
  onClose,
  clubId,
  teamId,
  teamName,
  sectionId,
  initialKind,
  seasons = [],
  seasonId = null,
  matches = [],
  matchId = null,
  matchLabel = null,
}: AssignTeamManagerDialogProps) {
  const theme = useTheme()
  const phone = useMediaQuery(theme.breakpoints.down('sm'))
  const permissions = usePermissions()
  const add = useAddTeamManager(clubId, teamId)
  const remove = useRemoveTeamManager(clubId)

  const [kind, setKind] = useState<TeamManagerKind>('SEASON')
  const [chosenSeasonId, setChosenSeasonId] = useState('')
  const [chosenMatchId, setChosenMatchId] = useState('')
  const [chosenLeagueSeasonId, setChosenLeagueSeasonId] = useState('')
  const [email, setEmail] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [notes, setNotes] = useState<string[]>([])
  const [result, setResult] = useState<AddTeamManagerResult | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [removing, setRemoving] = useState<TeamManagerAssignment | null>(null)

  const hasSeason = seasons.length > 0 || Boolean(seasonId)
  const hasMatch = matches.length > 0 || Boolean(matchId)
  // League: the team's leagues for the chosen season (spec 164 Flag 10). The League scope is offered only when one has a league season.
  const leagueOptions = useTeamManagerLeagueOptions(clubId, teamId, chosenSeasonId, open && hasSeason && permissions.can('TEAMS_EDIT', sectionId))
  const usableLeagues = (leagueOptions.data ?? []).filter((option) => option.leagueSeasonId !== null)
  const hasLeague = usableLeagues.length > 0
  const kinds = useMemo(() => {
    const list: TeamManagerKind[] = []
    if (hasSeason && permissions.can('TEAMS_EDIT', sectionId)) list.push('SEASON')
    if (hasLeague && permissions.can('TEAMS_EDIT', sectionId)) list.push('LEAGUE')
    if (hasMatch && permissions.can('SELECTION_MANAGE', sectionId)) list.push('MATCH')
    return list
  }, [hasSeason, hasMatch, hasLeague, permissions, sectionId])

  // The league list follows the chosen season: if the picked scope disappears, fall back to the first one left.
  useEffect(() => {
    if (kinds.length > 0 && !kinds.includes(kind)) setKind(kinds[0])
  }, [kinds, kind])

  useEffect(() => {
    if (!open) return
    setKind(initialKind && kinds.includes(initialKind) ? initialKind : (kinds[0] ?? 'SEASON'))
    setChosenSeasonId(seasonId ?? seasons[0]?.id ?? '')
    setChosenMatchId(matchId ?? matches[0]?.id ?? '')
    setChosenLeagueSeasonId('')
    setEmail('')
    setFirstName('')
    setLastName('')
    setNotes([])
    setResult(null)
    setEditingId(null)
    setRemoving(null)
    add.reset()
    remove.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const assignments = useTeamManagerAssignments(clubId, teamId, open)
  // The helper's hours: the club's setting, readable by every caller who can assign.
  const hours = useTeamManagerAccessHours(clubId, open && kind === 'MATCH').data
  const recentPeople = useTeamManagerRecentPeople(clubId, open).data ?? []
  // The picked league season, defaulting to the first usable one while the list changes with the season.
  const leagueSeasonId = usableLeagues.some((option) => option.leagueSeasonId === chosenLeagueSeasonId) ? chosenLeagueSeasonId : (usableLeagues[0]?.leagueSeasonId ?? '')

  const scopeReady =
    kind === 'SEASON' ? chosenSeasonId !== '' : kind === 'LEAGUE' ? leagueSeasonId !== '' : chosenMatchId !== ''
  const cleaned = cleanNotes(notes)
  const valid = kinds.includes(kind) && scopeReady && EMAIL.test(email.trim()) && firstName.trim() !== '' && lastName.trim() !== '' && cleaned.length <= NOTES_MAX_BULLETS

  const submit = () => {
    setResult(null)
    add.mutate(
      {
        email: email.trim(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        kind,
        ...(kind === 'SEASON' ? { seasonId: chosenSeasonId } : {}),
        ...(kind === 'LEAGUE' ? { leagueSeasonId } : {}),
        ...(kind === 'MATCH' ? { matchId: chosenMatchId } : {}),
        notes: cleaned,
      },
      {
        onSuccess: (saved) => {
          setResult(saved)
          setEmail('')
          setFirstName('')
          setLastName('')
          setNotes([])
        },
      },
    )
  }

  const confirmRemove = () => {
    if (!removing) return
    remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })
  }

  const outcome = result ? outcomeMessage(result, teamName) : null
  const busy = add.isPending
  const list = assignments.data ?? []

  const scopeOf = (assignment: TeamManagerAssignment) => `${KIND_LABEL[assignment.kind]}: ${assignment.scopeLabel}`
  const rowItems = (assignment: TeamManagerAssignment): ManageMenuItem[] => [
    { id: 'notes', requires: KIND_PERMISSION[assignment.kind], title: 'Edit Notes', icon: <EditNoteOutlinedIcon fontSize="small" />, onClick: () => setEditingId(assignment.id) },
    ...(assignment.self
      ? []
      : [{ id: 'remove', requires: KIND_PERMISSION[assignment.kind], title: 'Remove', tone: 'error' as const, icon: <DeleteOutlineOutlinedIcon fontSize="small" />, onClick: () => setRemoving(assignment) }]),
  ]

  return (
    <>
      <Dialog open={open} onClose={busy ? undefined : onClose} fullScreen={phone} fullWidth maxWidth="sm" aria-labelledby="assign-team-manager-title">
        <DialogTitle id="assign-team-manager-title" sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1, pr: 1 }}>
          <Box component="span">
            <Box component="span" sx={{ display: 'block' }}>
              Assign Team Manager
            </Box>
            <Typography variant="body2" color="text.secondary" component="span" sx={{ display: 'block' }}>
              {teamName}
            </Typography>
          </Box>
          <IconButton aria-label="Close" onClick={onClose} disabled={busy} sx={{ width: 44, height: 44, flex: 'none' }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '8px !important' }}>
          {kinds.length === 0 ? (
            <Alert severity="info">There is nothing you can assign for this team here.</Alert>
          ) : (
            <>
              {outcome && (
                <Alert severity={outcome.severity} role="status">
                  {outcome.text}
                </Alert>
              )}

              {kinds.length > 1 && (
                <CompactToggleGroup<TeamManagerKind> value={kind} onChange={setKind} ariaLabel="Scope" fullWidthOnPhone>
                  {kinds.includes('SEASON') && <ToggleButton value="SEASON">Whole Season</ToggleButton>}
                  {kinds.includes('LEAGUE') && <ToggleButton value="LEAGUE">League</ToggleButton>}
                  {kinds.includes('MATCH') && <ToggleButton value="MATCH">This Match Only</ToggleButton>}
                </CompactToggleGroup>
              )}

              {kind === 'SEASON' &&
                (seasons.length > 1 ? (
                  <Input label="Season" select value={chosenSeasonId} onChange={(event) => setChosenSeasonId(event.target.value)} disabled={busy}>
                    {seasons.map((season) => (
                      <MenuItem key={season.id} value={season.id}>
                        {season.label}
                      </MenuItem>
                    ))}
                  </Input>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    {`Season: ${seasons[0]?.label ?? 'the current season'}. Access lasts until the season ends.`}
                  </Typography>
                ))}
              {kind === 'LEAGUE' &&
                (usableLeagues.length > 1 ? (
                  <Input label="League" select value={leagueSeasonId} onChange={(event) => setChosenLeagueSeasonId(event.target.value)} disabled={busy}>
                    {usableLeagues.map((option) => (
                      <MenuItem key={option.leagueSeasonId} value={option.leagueSeasonId as string}>
                        {option.leagueName}
                      </MenuItem>
                    ))}
                  </Input>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    {`League: ${usableLeagues[0]?.leagueName ?? 'this team’s league'}. Access lasts until the league season ends.`}
                  </Typography>
                ))}
              {kind === 'MATCH' &&
                (matches.length > 1 || (matches.length === 1 && !matchId) ? (
                  <Input label="Match" select value={chosenMatchId} onChange={(event) => setChosenMatchId(event.target.value)} disabled={busy}>
                    {matches.map((match) => (
                      <MenuItem key={match.id} value={match.id}>
                        {match.label}
                      </MenuItem>
                    ))}
                  </Input>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    {`Match: ${matchLabel ?? matches[0]?.label ?? 'this match'}.`}
                  </Typography>
                ))}

              {recentPeople.length > 0 && (
                // Type to filter by name or email; the two groups stay (club managers first). Choosing fills the three fields below.
                <Autocomplete
                  options={recentPeople}
                  groupBy={(person) => (person.source === 'CLUB_MANAGER' ? 'Club Managers' : 'Assigned Before')}
                  getOptionLabel={(person) => `${`${person.firstName} ${person.lastName}`.trim()} (${person.email})`}
                  value={null}
                  onChange={(_event, person) => {
                    if (!person) return
                    setEmail(person.email)
                    setFirstName(person.firstName)
                    setLastName(person.lastName)
                  }}
                  disabled={busy}
                  blurOnSelect
                  clearOnBlur
                  noOptionsText="No one matches. Type a new person below."
                  renderInput={(params) => <Input {...params} label="Find A Club Manager Or Someone Used Before" helperText="Type to search, or enter a new person below" />}
                />
              )}
              <Input label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} disabled={busy} inputProps={{ maxLength: 254 }} />
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                <Input label="First Name" value={firstName} onChange={(event) => setFirstName(event.target.value)} disabled={busy} inputProps={{ maxLength: 100 }} />
                <Input label="Last Name" value={lastName} onChange={(event) => setLastName(event.target.value)} disabled={busy} inputProps={{ maxLength: 100 }} />
              </Box>

              <Box>
                <Typography variant="subtitle2" component="h3" fontWeight={700}>
                  Notes For The Team Manager
                </Typography>
                <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 1 }}>
                  The team manager can read these. Up to 10 bullets of 200 characters.
                </Typography>
                <BulletNotesEditor value={notes} onChange={setNotes} disabled={busy} />
              </Box>

              {kind === 'MATCH' && (
                <Typography variant="body2" color="success.dark" role="note">
                  {hours ? `Access ends ${hoursText(hours)} after the match.` : 'Access ends a set number of hours after the match (see the Club Profile).'}
                </Typography>
              )}
              {add.isError && <Alert severity="error">{failureMessage(add.error)}</Alert>}
            </>
          )}

          <Box component="section" aria-labelledby="already-assigned-title" data-testid="already-assigned">
            <Typography id="already-assigned-title" variant="subtitle2" component="h3" fontWeight={700} sx={{ mb: 0.5 }}>
              Already Assigned
            </Typography>
            {assignments.isError ? (
              <Typography variant="body2" color="text.secondary">
                Could not load the assigned people.
              </Typography>
            ) : list.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                {assignments.isLoading ? 'Loading…' : 'Nobody is assigned to this team yet.'}
              </Typography>
            ) : (
              <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 1 }}>
                {list.map((assignment) => (
                  <Box key={assignment.id} component="li" data-testid="assigned-row">
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>
                          {assignment.name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                          {assignment.scopeLabel}
                          {assignment.invited ? ' · Invited' : ''}
                          {!assignment.active ? ' · Ended' : ''}
                        </Typography>
                      </Box>
                      <Chip size="small" label={KIND_LABEL[assignment.kind]} sx={badgeSx(assignment.kind === 'MATCH' ? 'warning' : 'neutral')} />
                      <ManageMenu trigger="kebab" dense label={`Actions for ${assignment.name}`} testId={`assigned-actions-${assignment.id}`} groups={[{ id: 'actions', heading: 'Actions', items: rowItems(assignment) }]} />
                    </Box>
                    {editingId === assignment.id && <NotesRow clubId={clubId} assignmentId={assignment.id} onDone={() => setEditingId(null)} />}
                  </Box>
                ))}
              </Box>
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button size="compact" variant="ghost" onClick={onClose} disabled={busy}>
            {result ? 'Done' : 'Cancel'}
          </Button>
          {kinds.length > 0 && (
            <Button size="compact" disabled={!valid || busy} onClick={submit}>
              {busy ? 'Assigning…' : kind === 'MATCH' ? 'Assign On The Day Manager' : 'Assign Team Manager'}
            </Button>
          )}
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={removing !== null}
        title="Remove Team Manager"
        description={
          removing ? (
            <>
              {`Remove ${removing.name} as team manager of ${teamName} (${scopeOf(removing)})? They lose access to this team at once. Their account stays.`}
              {remove.isError && (
                <Alert severity="error" sx={{ mt: 1 }}>
                  {errorDetail(remove.error, 'We could not remove this team manager. Please try again.')}
                </Alert>
              )}
            </>
          ) : (
            ''
          )
        }
        confirmLabel="Remove"
        pendingLabel="Removing…"
        destructive
        pending={remove.isPending}
        onConfirm={confirmRemove}
        onClose={() => {
          setRemoving(null)
          remove.reset()
        }}
      />
    </>
  )
}

// Edit Notes for one assignment: loads the notes (never part of the list), saves with PATCH.
function NotesRow({ clubId, assignmentId, onDone }: { clubId: string; assignmentId: string; onDone: () => void }) {
  const loaded = useTeamManagerNotes(clubId, assignmentId)
  const update = useUpdateTeamManagerNotes(clubId)
  const [rows, setRows] = useState<string[] | null>(null)
  useEffect(() => {
    if (loaded.data && rows === null) setRows(loaded.data.notes)
  }, [loaded.data, rows])

  const save = () => update.mutate({ id: assignmentId, notes: cleanNotes(rows ?? []) }, { onSuccess: onDone })

  return (
    <Box sx={{ mt: 1, pl: 1.5, borderLeft: 2, borderColor: 'divider', display: 'flex', flexDirection: 'column', gap: 1 }} data-testid="notes-row">
      {loaded.isError ? (
        <Alert severity="error">{errorDetail(loaded.error, 'Could not load the notes.')}</Alert>
      ) : rows === null ? (
        <Typography variant="body2" color="text.secondary">
          Loading…
        </Typography>
      ) : (
        <>
          <BulletNotesEditor value={rows} onChange={setRows} disabled={update.isPending} />
          {update.isError && <Alert severity="error">{errorDetail(update.error, 'We could not save the notes. Please try again.')}</Alert>}
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button size="compact" variant="ghost" onClick={onDone} disabled={update.isPending}>
              Cancel
            </Button>
            <Button size="compact" onClick={save} disabled={update.isPending || cleanNotes(rows).length > NOTES_MAX_BULLETS}>
              {update.isPending ? 'Saving…' : 'Save Notes'}
            </Button>
          </Box>
        </>
      )}
    </Box>
  )
}
