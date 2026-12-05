import { useEffect, useState } from 'react'
import { Alert, Box, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Typography, useMediaQuery } from '@mui/material'
import { useTheme } from '@mui/material/styles'
import CloseIcon from '@mui/icons-material/Close'
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined'
import { useAddScorer, useRemoveScorer, useScorerAssignments } from '../../api/scorerAssignmentApi'
import type { AddScorerResult, ScorerAssignment } from '../../api/scorerAssignmentApi'
import { useTeamManagerAccessHours, useTeamManagerRecentPeople } from '../../api/teamManagerAssignmentApi'
import { assignOutcomeMessage, hoursText } from '../../utils/assignOutcome'
import { errorDetail, errorStatus } from '../../utils/errorDetail'
import { Button } from '../Button'
import { ConfirmDialog } from '../ConfirmDialog'
import { ManageMenu } from '../ManageMenu'
import { PersonPickerFields } from '../PersonPickerFields'
import type { PersonPickerValue } from '../PersonPickerFields'
import { badgeSx } from '../RecordCard'

export interface AssignScorerDialogProps {
  open: boolean
  onClose: () => void
  clubId: string
  matchId: string
  // "Riverside U15 A v Coastal U15, Sun 8 Nov 14:00": shown under the title.
  matchLabel: string
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const EMPTY: PersonPickerValue = { email: '', firstName: '', lastName: '' }

function failureMessage(error: unknown): string {
  const status = errorStatus(error)
  if (status === 409) return errorDetail(error, 'This person is already a scorer of this match, or their account is suspended.')
  if (status === 429) return errorDetail(error, 'The daily invitation limit for this club has been reached. Try again tomorrow.')
  return errorDetail(error, 'We could not assign this match scorer. Please try again.')
}

// docs/specs/165 rules 8 to 10 and 19 (manager side): Assign Scorer, opened from the Matches list, Team Selection and the match view. The
// Assign Team Manager dialog's sibling: the same picker and outcome, but no scope, no notes, no season or league. Below the form, who is
// already a Match Scorer of this match, each with Remove. The server enforces every rule again.
export function AssignScorerDialog({ open, onClose, clubId, matchId, matchLabel }: AssignScorerDialogProps) {
  const theme = useTheme()
  const phone = useMediaQuery(theme.breakpoints.down('sm'))
  const add = useAddScorer(clubId, matchId)
  const remove = useRemoveScorer(clubId)

  const [person, setPerson] = useState<PersonPickerValue>(EMPTY)
  const [result, setResult] = useState<AddScorerResult | null>(null)
  const [removing, setRemoving] = useState<ScorerAssignment | null>(null)

  useEffect(() => {
    if (!open) return
    setPerson(EMPTY)
    setResult(null)
    setRemoving(null)
    add.reset()
    remove.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const assignments = useScorerAssignments(clubId, matchId, open)
  // The helper's hours: the club's one setting, shared with the team manager (docs/specs/165 rule 4).
  const hours = useTeamManagerAccessHours(clubId, open).data
  // Read with the match id so the server scopes the reach to this match's two sections.
  const recentPeople = useTeamManagerRecentPeople(clubId, open, matchId).data ?? []

  const valid = EMAIL.test(person.email.trim()) && person.firstName.trim() !== '' && person.lastName.trim() !== ''

  const submit = () => {
    setResult(null)
    add.mutate(
      { email: person.email.trim(), firstName: person.firstName.trim(), lastName: person.lastName.trim() },
      {
        onSuccess: (saved) => {
          setResult(saved)
          setPerson(EMPTY)
        },
      },
    )
  }

  const confirmRemove = () => {
    if (!removing) return
    remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })
  }

  const outcome = result ? assignOutcomeMessage({ ...result, name: result.assignment.name }, 'this match as Match Scorer') : null
  const busy = add.isPending
  const list = assignments.data ?? []

  return (
    <>
      <Dialog open={open} onClose={busy ? undefined : onClose} fullScreen={phone} fullWidth maxWidth="sm" aria-labelledby="assign-scorer-title">
        <DialogTitle id="assign-scorer-title" sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1, pr: 1 }}>
          <Box component="span">
            <Box component="span" sx={{ display: 'block' }}>
              Assign Scorer
            </Box>
            <Typography variant="body2" color="text.secondary" component="span" sx={{ display: 'block' }}>
              {matchLabel}
            </Typography>
          </Box>
          <IconButton aria-label="Close" onClick={onClose} disabled={busy} sx={{ width: 44, height: 44, flex: 'none' }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '8px !important' }}>
          {outcome && (
            <Alert severity={outcome.severity} role="status">
              {outcome.text}
            </Alert>
          )}
          <Typography variant="body2" color="text.secondary">
            A Match Scorer sees this match, the playing conditions and both teams&rsquo; players&rsquo; names and shirt numbers, and no contact details.
          </Typography>

          <PersonPickerFields people={recentPeople} value={person} onChange={setPerson} disabled={busy} />

          <Typography variant="body2" color="success.dark" role="note">
            {hours ? `Access ends ${hoursText(hours)} after the match.` : 'Access ends a set number of hours after the match (see the Club Profile).'}
          </Typography>
          {add.isError && <Alert severity="error">{failureMessage(add.error)}</Alert>}

          <Box component="section" aria-labelledby="already-scorers-title" data-testid="already-assigned">
            <Typography id="already-scorers-title" variant="subtitle2" component="h3" fontWeight={700} sx={{ mb: 0.5 }}>
              Already Assigned
            </Typography>
            {assignments.isError ? (
              <Typography variant="body2" color="text.secondary">
                Could not load the assigned people.
              </Typography>
            ) : list.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                {assignments.isLoading ? 'Loading…' : 'No scorer is assigned to this match yet.'}
              </Typography>
            ) : (
              <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 1 }}>
                {list.map((assignment) => (
                  <Box key={assignment.id} component="li" data-testid="assigned-row" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>
                        {assignment.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                        Match Scorer
                        {assignment.invited ? ' · Invited' : ''}
                      </Typography>
                    </Box>
                    <Chip size="small" label={assignment.active ? 'Active' : 'Ended'} sx={badgeSx(assignment.active ? 'positive' : 'neutral')} />
                    {assignment.self && <Chip size="small" label="You" sx={badgeSx('neutral')} />}
                    <ManageMenu
                        trigger="kebab"
                        dense
                        label={`Actions for ${assignment.name}`}
                        testId={`assigned-actions-${assignment.id}`}
                        groups={[
                          {
                            id: 'actions',
                            heading: 'Actions',
                            items: [{ id: 'remove', title: 'Remove', tone: 'error', icon: <DeleteOutlineOutlinedIcon fontSize="small" />, onClick: () => setRemoving(assignment) }],
                          },
                        ]}
                      />
                    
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
          <Button size="compact" disabled={!valid || busy} onClick={submit}>
            {busy ? 'Assigning…' : 'Assign Scorer'}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={removing !== null}
        title="Remove Match Scorer"
        description={
          removing ? (
            <>
              {`Remove ${removing.name} as Match Scorer of this match? They lose access to it at once. Their account stays.`}
              {remove.isError && (
                <Alert severity="error" sx={{ mt: 1 }}>
                  {errorDetail(remove.error, 'We could not remove this match scorer. Please try again.')}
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
