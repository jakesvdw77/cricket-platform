import { useState } from 'react'
import { Alert, Box, ButtonBase, Snackbar, Typography } from '@mui/material'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import type { AvailabilityStatus } from '../../../api/matchAvailabilityApi'
import type { PublicAnswer } from '../../../api/publicAvailabilityShared'
import type { MyPoll } from '../../../api/myPlayersApi'
import { formatBracketLabel } from '../../../utils/dayPart'
import { formatDateTime } from '../../../utils/publicAvailabilityFormat'
import { ANSWER_TONES, HUB } from './hubStyle'
import { PollChip } from './PollChip'

// docs/specs/119 3C: one open availability poll in the player hub. Same content as the public form (specs 064 to 066 and 077):
// a squad poll is one question, a group poll one per window. Hub look: dark panel, gold selected answer, 44 px targets.
const SQUAD_KEY = 'squad'
const OPTIONS: Array<{ status: AvailabilityStatus; label: string }> = [
  { status: 'AVAILABLE', label: 'Available' },
  { status: 'UNSURE', label: 'Maybe' },
  { status: 'UNAVAILABLE', label: 'Not available' },
]

export interface LinkedPollCardProps {
  poll: MyPoll
  playerName: string
  saving: boolean
  // 'closed' is the server's 409.
  error: 'closed' | 'failed' | null
  // Saves the full set of answers; `onFailed` lets the card put the selection back.
  onSave: (answers: PublicAnswer[], onSaved: () => void, onFailed?: () => void) => void
}

type Answers = Record<string, AvailabilityStatus | undefined>

function initialAnswers(poll: MyPoll): Answers {
  const map: Answers = {}
  poll.answers.forEach((answer) => {
    map[answer.windowId ?? SQUAD_KEY] = answer.status
  })
  return map
}

function Options({ label, value, disabled, onChange }: { label: string; value: AvailabilityStatus | undefined; disabled: boolean; onChange: (s: AvailabilityStatus) => void }) {
  return (
    <Box role="group" aria-label={label} sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1 }}>
      {OPTIONS.map((option) => {
        const on = value === option.status
        return (
          <ButtonBase
            key={option.status}
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onChange(option.status)}
            sx={{
              minHeight: 44,
              px: 0.5,
              border: 1,
              borderColor: on ? HUB.gold : HUB.line,
              bgcolor: on ? HUB.gold : 'transparent',
              color: on ? HUB.ink : HUB.cream,
              borderRadius: '4px',
              fontWeight: 600,
              fontSize: 14,
              lineHeight: 1.2,
              '&.Mui-disabled': { opacity: 0.55 },
              '&.Mui-focusVisible': { outline: `2px solid ${HUB.gold}`, outlineOffset: 2 },
            }}
          >
            {option.label}
          </ButtonBase>
        )
      })}
    </Box>
  )
}

export function LinkedPollCard({ poll, playerName, saving, error, onSave }: LinkedPollCardProps) {
  // `answers` is what is selected on screen, `savedAnswers` what the server holds. Choosing with nothing saved saves at once; a
  // different choice over a saved answer asks first (`pending`).
  const [answers, setAnswers] = useState<Answers>(() => initialAnswers(poll))
  const [savedAnswers, setSavedAnswers] = useState<Answers>(() => initialAnswers(poll))
  const [pending, setPending] = useState<{ key: string; label: string | null; next: AvailabilityStatus } | null>(null)
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'error' } | null>(null)

  const squad = poll.kind === 'SQUAD'
  const slots = squad
    ? [{ key: SQUAD_KEY, windowId: null as string | null, label: null as string | null, matches: [] as string[], open: true }]
    : poll.windows.map((window) => ({
        key: window.windowId,
        windowId: window.windowId as string | null,
        label: formatBracketLabel(window.windowDate, window.dayPart, ' · '),
        matches: window.matches.map((match) => `${match.homeTeamName ?? 'TBC'} v ${match.awayTeamName ?? 'TBC'}`),
        open: window.open,
      }))

  const meta = [
    squad ? (poll.matchDate ? formatDateTime(poll.matchDate) : null) : poll.sectionName,
    squad ? poll.venue : null,
    squad && poll.teamName ? poll.teamName : null,
    poll.scheduledCloseAt ? `Closes ${formatDateTime(poll.scheduledCloseAt)}` : null,
  ]
    .filter(Boolean)
    .join(' · ')
  const answered = slots.some((slot) => savedAnswers[slot.key])
  const squadLook = squad && savedAnswers[SQUAD_KEY] ? ANSWER_TONES[savedAnswers[SQUAD_KEY] as keyof typeof ANSWER_TONES] : null
  const stateLabel = squad ? (squadLook?.label ?? 'Not Answered') : answered ? 'Answered' : 'Not Answered'
  const stateColour = squad && squadLook ? squadLook.colour : answered ? HUB.gold : HUB.muted

  const commit = (key: string, next: AvailabilityStatus) => {
    const previousSelected = answers[key]
    const full: Answers = { ...answers, [key]: next }
    const body: PublicAnswer[] = slots.filter((slot) => slot.open && full[slot.key]).map((slot) => ({ windowId: slot.windowId, status: full[slot.key]! }))
    setAnswers(full)
    onSave(
      body,
      () => {
        setSavedAnswers((prev) => ({ ...prev, [key]: next }))
        setToast({ text: 'Saved.', tone: 'success' })
      },
      () => {
        setAnswers((prev) => ({ ...prev, [key]: previousSelected }))
        setToast({ text: 'We could not save the answer.', tone: 'error' })
      },
    )
  }

  const choose = (slot: { key: string; label: string | null }, next: AvailabilityStatus) => {
    const current = savedAnswers[slot.key]
    if (current === next && answers[slot.key] === next) return
    if (!current) commit(slot.key, next)
    else setPending({ key: slot.key, label: slot.label, next })
  }

  const optionLabel = (status: AvailabilityStatus | undefined) => OPTIONS.find((option) => option.status === status)?.label ?? ''

  return (
    <Box
      data-testid="linked-poll-card"
      sx={{ border: 1, borderColor: HUB.line, bgcolor: HUB.panelDark, borderRadius: '4px', p: { xs: 1.5, sm: 2 }, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', minWidth: 0, gap: 1.25, color: HUB.cream }}
    >
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, minWidth: 0 }}>
        <Box sx={{ flex: '1 1 0', minWidth: 0 }}>
          <Typography component="h3" fontWeight={600} fontSize={16} sx={{ overflowWrap: 'anywhere' }}>
            {poll.title}
          </Typography>
          {meta && (
            <Typography fontSize={13} sx={{ color: HUB.muted, overflowWrap: 'anywhere' }}>
              {meta}
            </Typography>
          )}
        </Box>
        <Box data-testid="poll-badges" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 0.5, flexShrink: 0, maxWidth: '55%' }}>
          <PollChip label={stateLabel} colour={stateColour} testId="poll-state-chip" />
          <PollChip label="Open" testId="poll-open-chip" />
        </Box>
      </Box>

      {slots.map((slot) => (
        <Box key={slot.key} sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 0.75 }}>
          {slot.label && (
            <Typography fontSize={14} fontWeight={600}>
              {slot.label}
              {!slot.open && <Box component="span" sx={{ ml: 1, color: HUB.muted, fontWeight: 400 }}>Closed</Box>}
            </Typography>
          )}
          {slot.matches.map((match) => (
            <Typography key={match} fontSize={13} sx={{ color: HUB.muted, overflowWrap: 'anywhere' }}>
              {match}
            </Typography>
          ))}
          <Options
            label={slot.label ?? `Availability for ${playerName}`}
            value={answers[slot.key]}
            disabled={!slot.open || saving}
            onChange={(next) => choose(slot, next)}
          />
        </Box>
      ))}

      {error === 'closed' && <Alert severity="warning">This poll has closed, so the answer was not saved.</Alert>}
      {error === 'failed' && <Alert severity="error">We could not save the answer. Please try again.</Alert>}
      <ConfirmDialog
        open={pending !== null}
        title="Change Answer?"
        description={pending ? `Change ${pending.label ?? `availability for ${playerName}`} from ${optionLabel(savedAnswers[pending.key])} to ${optionLabel(pending.next)}?` : ''}
        confirmLabel="Change Answer"
        onConfirm={() => {
          if (pending) commit(pending.key, pending.next)
          setPending(null)
        }}
        onClose={() => setPending(null)}
      />
      {/* A plain toast that closes by itself; lifted above the Hub's bottom ticker so it is never covered. */}
      <Snackbar open={toast !== null} autoHideDuration={2500} onClose={() => setToast(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} sx={{ bottom: { xs: 76, sm: 76 } }}>
        <Alert severity={toast?.tone ?? 'success'} variant="filled" sx={{ py: 0, alignItems: 'center' }}>
          {toast?.text}
        </Alert>
      </Snackbar>
    </Box>
  )
}
