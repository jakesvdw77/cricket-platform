import { useEffect, useState } from 'react'
import { Box } from '@mui/material'
import { IntegerField } from '../IntegerField'
import { errorDetail } from '../../utils/errorDetail'

export const TEAM_MANAGER_HOURS_MIN = 1
export const TEAM_MANAGER_HOURS_MAX = 168

export interface TeamManagerAccessHoursFieldProps {
  // The saved hours; undefined while the club's settings load.
  value: number | undefined
  // Called with a valid new figure when the field loses focus; the caller saves it.
  onSave: (hours: number) => void
  disabled?: boolean
  // The failed save, whose server message is shown.
  error?: unknown
}

// docs/specs/164 (Club Profile): how long an on-the-day team manager or a match scorer (docs/specs/165) can see the match after it starts. A small whole-number field that
// saves on blur, 1 to 168 hours (the server checks the range again). An invalid figure is never sent.
export function TeamManagerAccessHoursField({ value, onSave, disabled = false, error }: TeamManagerAccessHoursFieldProps) {
  const [draft, setDraft] = useState<number | null>(value ?? null)
  useEffect(() => {
    setDraft(value ?? null)
  }, [value])

  const invalid = draft === null || draft < TEAM_MANAGER_HOURS_MIN || draft > TEAM_MANAGER_HOURS_MAX
  const commit = () => {
    if (invalid || draft === value) return
    onSave(draft)
  }
  const helper = invalid
    ? `Enter a whole number from ${TEAM_MANAGER_HOURS_MIN} to ${TEAM_MANAGER_HOURS_MAX}.`
    : error !== undefined && error !== null
      ? errorDetail(error, 'Could not save the access hours.')
      : 'How long an on-the-day team manager or a match scorer can see the match after it starts.'

  return (
    <Box data-testid="team-manager-access-hours" sx={{ maxWidth: { sm: 360 } }}>
      <IntegerField
        label="Team Manager And Scorer Access (Hours After Match)"
        ariaLabel="Team manager and scorer access, hours after the match"
        value={draft}
        onChange={setDraft}
        onBlur={commit}
        max={TEAM_MANAGER_HOURS_MAX}
        maxLength={3}
        disabled={disabled || value === undefined}
        error={invalid || (error !== undefined && error !== null)}
        helperText={helper}
      />
    </Box>
  )
}
