import { useEffect, useRef, useState } from 'react'
import { Alert, Box, ButtonBase, Card, IconButton, Typography } from '@mui/material'
import { useQueryClient } from '@tanstack/react-query'
import DragIndicatorIcon from '@mui/icons-material/DragIndicator'
import CloseIcon from '@mui/icons-material/Close'
import {
  BOWLING_PLAN_MAX_OVERS,
  BOWLING_PLAN_MAX_ROWS,
  BOWLING_PLAN_NOTE_MAX,
  bowlingPlanKey,
  useBowlingPlan,
  usePutBowlingPlan,
} from '../../api/matchSideApi'
import { useReorderableRows } from '../../hooks/useReorderableRows'
import { errorDetail } from '../../utils/errorDetail'
import { Button } from '../Button'
import { ConfirmDialog } from '../ConfirmDialog'
import { Input } from '../Input'
import { IntegerField } from '../IntegerField'
import { PlayerRowMenu } from '../PlayerRowMenu'

export interface BowlingPlanPlayer {
  playerId: string
  name: string
}

export interface BowlingPlanCardProps {
  clubId: string
  matchId: string
  // The side's id; null until the side exists (nothing picked yet).
  sideId: string | null
  // The picked XI, the twelfth man left out.
  players: BowlingPlanPlayer[]
  // SELECTION_MANAGE; with SELECTION_VIEW alone the card is read-only.
  canEdit: boolean
}

interface DraftRow {
  playerId: string
  plannedOvers: number | null
  note: string
}

const HELPER = 'A suggestion for the team manager. It is never shown to players or parents.'

// docs/specs/164 rule 16 (Select Team page): the optional Bowling Plan. Bowlers come from the XI only, ordered with the same drag handle and
// row menu as the batting order; overs and a note are optional; one Save writes the whole plan and Clear Plan empties it. The server drops a
// row whose player leaves the XI, so a change of XI only refetches the plan.
export function BowlingPlanCard({ clubId, matchId, sideId, players, canEdit }: BowlingPlanCardProps) {
  const queryClient = useQueryClient()
  const hasSide = Boolean(sideId) && players.length > 0
  const planQuery = useBowlingPlan(clubId, matchId, sideId ?? '', hasSide)
  const save = usePutBowlingPlan(clubId, matchId, sideId ?? '')
  // null follows the server; set once the person edits.
  const [draft, setDraft] = useState<DraftRow[] | null>(null)
  const [menu, setMenu] = useState<{ anchor: HTMLElement; playerId: string } | null>(null)
  const [adding, setAdding] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)

  const xiKey = players.map((player) => player.playerId).sort().join(',')
  const firstRun = useRef(true)
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false
      return
    }
    if (sideId) void queryClient.invalidateQueries({ queryKey: bowlingPlanKey(clubId, matchId, sideId) })
  }, [xiKey, sideId, clubId, matchId, queryClient])

  const inXi = new Map(players.map((player) => [player.playerId, player.name]))
  const serverRows: DraftRow[] = (planQuery.data?.rows ?? [])
    .filter((row) => inXi.has(row.playerId))
    .map((row) => ({ playerId: row.playerId, plannedOvers: row.plannedOvers, note: row.note ?? '' }))
  const rows = (draft ?? serverRows).filter((row) => inXi.has(row.playerId))
  const normalise = (list: DraftRow[]) => JSON.stringify(list.map((row) => [row.playerId, row.plannedOvers, row.note.trim()]))
  const dirty = draft !== null && normalise(rows) !== normalise(serverRows)
  const oversInvalid = rows.some((row) => row.plannedOvers !== null && (row.plannedOvers < 1 || row.plannedOvers > BOWLING_PLAN_MAX_OVERS))

  const reorder = useReorderableRows({
    ids: rows.map((row) => row.playerId),
    maxPlaces: BOWLING_PLAN_MAX_ROWS,
    onReorder: (ids) => setDraft(ids.map((id) => rows.find((row) => row.playerId === id) as DraftRow)),
  })
  const edit = (playerId: string, patch: Partial<DraftRow>) => {
    save.reset()
    setDraft(rows.map((row) => (row.playerId === playerId ? { ...row, ...patch } : row)))
  }
  const remove = (playerId: string) => {
    save.reset()
    setDraft(rows.filter((row) => row.playerId !== playerId))
  }
  const addable = players.filter((player) => !rows.some((row) => row.playerId === player.playerId))
  const add = (playerId: string) => {
    save.reset()
    setDraft([...rows, { playerId, plannedOvers: null, note: '' }])
    setAdding(false)
  }
  const submit = (list: DraftRow[]) =>
    save.mutate(
      list.map((row) => ({ playerId: row.playerId, plannedOvers: row.plannedOvers, note: row.note.trim() || null })),
      { onSuccess: () => setDraft(null) },
    )

  if (!hasSide) {
    return (
      <Typography variant="body2" color="text.secondary" data-testid="bowling-plan-empty">
        Pick the team first, then a bowling plan can be added.
      </Typography>
    )
  }

  const nameOf = (playerId: string) => inXi.get(playerId) ?? ''
  const menuPlayer = menu?.playerId ?? ''

  return (
    <Card variant="outlined" data-testid="bowling-plan-card" sx={{ bgcolor: 'background.paper', boxShadow: 2, p: 1.5, minWidth: 0, display: 'grid', gap: 1 }}>
      <Typography component="h2" variant="subtitle1" fontWeight={700}>
        Bowling Plan (Optional)
      </Typography>

      {planQuery.isError && <Alert severity="error">Couldn't load the bowling plan. Please try again.</Alert>}

      {rows.length === 0 ? (
        <Typography variant="body2" color="text.secondary" data-testid="bowling-plan-none">
          No bowling plan yet.
        </Typography>
      ) : (
        <Box>
          {rows.map((row, index) => (
            <Box
              key={row.playerId}
              data-testid={`bowling-row-${row.playerId}`}
              {...reorder.rowDragProps(row.playerId, { index, accepts: true }, !canEdit)}
              sx={{
                display: 'grid',
                gridTemplateColumns: canEdit ? '32px 20px minmax(0, 1fr) 44px' : '20px minmax(0, 1fr)',
                gridTemplateAreas: canEdit
                  ? { xs: '"handle pos name remove" ". . fields fields"', md: '"handle pos name remove"' }
                  : '"pos name"',
                columnGap: 0.5,
                alignItems: 'center',
                py: 0.5,
                borderBottom: 1,
                borderColor: 'divider',
                '&:last-of-type': { borderBottom: 0 },
                opacity: reorder.dragId === row.playerId ? 0.5 : 1,
              }}
            >
              {canEdit && (
                <Box aria-hidden data-testid="drag-handle" sx={{ gridArea: 'handle', height: 44, display: 'grid', placeItems: 'center', color: 'text.secondary', cursor: 'grab' }}>
                  <DragIndicatorIcon fontSize="small" />
                </Box>
              )}
              <Typography component="span" variant="body2" color="text.secondary" sx={{ gridArea: 'pos', fontVariantNumeric: 'tabular-nums' }}>
                {index + 1}
              </Typography>
              <Box sx={{ gridArea: 'name', minWidth: 0, display: 'flex', alignItems: 'center', gap: 1, flexWrap: { xs: 'nowrap', md: 'wrap' } }}>
                {canEdit ? (
                  <ButtonBase
                    aria-haspopup="menu"
                    aria-label={`${nameOf(row.playerId)}, open menu`}
                    onClick={(event) => setMenu({ anchor: event.currentTarget, playerId: row.playerId })}
                    sx={{ minHeight: 44, justifyContent: 'flex-start', textAlign: 'left', fontWeight: 600, fontSize: 15, overflowWrap: 'anywhere', flex: { md: 'none' }, minWidth: 0 }}
                  >
                    {nameOf(row.playerId)}
                  </ButtonBase>
                ) : (
                  <Typography fontWeight={600} sx={{ minHeight: 32, display: 'flex', alignItems: 'center' }}>{nameOf(row.playerId)}</Typography>
                )}
                {canEdit ? (
                  <Box sx={{ display: { xs: 'none', md: 'flex' }, gap: 1, ml: 'auto', alignItems: 'center' }}>
                    <OversAndNote row={row} onEdit={edit} name={nameOf(row.playerId)} />
                  </Box>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    {[row.plannedOvers ? `${row.plannedOvers} ov` : null, row.note.trim() || null].filter(Boolean).join(' · ')}
                  </Typography>
                )}
              </Box>
              {canEdit && (
                <>
                  <IconButton aria-label={`Remove ${nameOf(row.playerId)} from the bowling plan`} onClick={() => remove(row.playerId)} sx={{ gridArea: 'remove', width: 44, height: 44 }}>
                    <CloseIcon fontSize="small" />
                  </IconButton>
                  <Box sx={{ gridArea: 'fields', display: { xs: 'flex', md: 'none' }, gap: 1, alignItems: 'center', pb: 0.5 }}>
                    <OversAndNote row={row} onEdit={edit} name={nameOf(row.playerId)} />
                  </Box>
                </>
              )}
            </Box>
          ))}
        </Box>
      )}

      {canEdit && (
        <PlayerRowMenu
          anchor={menu?.anchor ?? null}
          onClose={() => setMenu(null)}
          playerId={menuPlayer}
          playerName={nameOf(menuPlayer)}
          ids={reorder.ids}
          maxPlaces={BOWLING_PLAN_MAX_ROWS}
          onReorder={(ids) => setDraft(ids.map((id) => rows.find((row) => row.playerId === id) as DraftRow))}
          positionLabel="Bowling position"
        />
      )}

      <Typography variant="body2" color="text.secondary">{HELPER}</Typography>
      {canEdit && addable.length > 0 && rows.length < BOWLING_PLAN_MAX_ROWS && (
        <Typography variant="body2" color="text.secondary">
          Overs and Note are optional. {addable.length === 1 ? `${addable[0].name} is` : `${addable.length} players are`} still in the XI and can be added.
        </Typography>
      )}

      {save.isError && <Alert severity="error">{errorDetail(save.error, "Couldn't save the bowling plan. Please try again.")}</Alert>}

      {canEdit && (
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box sx={{ position: 'relative' }}>
            <Button variant="secondary" size="compact" onClick={() => setAdding((open) => !open)} disabled={addable.length === 0 || rows.length >= BOWLING_PLAN_MAX_ROWS} aria-expanded={adding} data-testid="bowling-add">
              Add Bowler
            </Button>
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button variant="secondary" size="compact" onClick={() => setConfirmClear(true)} disabled={rows.length === 0 && serverRows.length === 0} data-testid="bowling-clear">
              Clear Plan
            </Button>
            <Button size="compact" onClick={() => submit(rows)} disabled={!dirty || oversInvalid || save.isPending} data-testid="bowling-save">
              {save.isPending ? 'Saving…' : 'Save'}
            </Button>
          </Box>
        </Box>
      )}

      {canEdit && adding && (
        <Box role="group" aria-label="Add a bowler" data-testid="bowling-add-list" sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
          {addable.map((player) => (
            <Button key={player.playerId} variant="secondary" size="compact" onClick={() => add(player.playerId)}>
              {player.name}
            </Button>
          ))}
        </Box>
      )}

      <ConfirmDialog
        open={confirmClear}
        title="Clear Bowling Plan?"
        description="This removes every bowler from the plan. The team is not changed."
        confirmLabel="Clear Plan"
        pendingLabel="Clearing…"
        destructive
        pending={save.isPending}
        onConfirm={() => {
          setConfirmClear(false)
          submit([])
        }}
        onClose={() => setConfirmClear(false)}
      />
    </Card>
  )
}

function OversAndNote({ row, onEdit, name }: { row: DraftRow; onEdit: (playerId: string, patch: Partial<DraftRow>) => void; name: string }) {
  return (
    <>
      <Box sx={{ width: 84, flex: 'none' }}>
        <IntegerField
          value={row.plannedOvers}
          onChange={(value) => onEdit(row.playerId, { plannedOvers: value })}
          ariaLabel={`Overs for ${name}`}
          label="Overs"
          max={BOWLING_PLAN_MAX_OVERS}
          maxLength={2}
          error={row.plannedOvers === 0}
          helperText={row.plannedOvers === 0 ? '1 to 50' : undefined}
        />
      </Box>
      <Box sx={{ flex: 1, minWidth: 0, width: { md: 220 } }}>
        <Input label="Note" value={row.note} onChange={(event) => onEdit(row.playerId, { note: event.target.value })} inputProps={{ maxLength: BOWLING_PLAN_NOTE_MAX, 'aria-label': `Note for ${name}` }} />
      </Box>
    </>
  )
}
