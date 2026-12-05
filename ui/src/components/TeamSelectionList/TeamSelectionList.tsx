import { EmptyStateLink } from '../EmptyState'
import { useState } from 'react'
import type { DragEvent, MouseEvent } from 'react'
import { ButtonBase, Box, Card, Chip, Divider, IconButton, Menu, MenuItem, Tooltip, Typography } from '@mui/material'
import { alpha } from '@mui/material/styles'
import type { Theme } from '@mui/material/styles'
import CheckIcon from '@mui/icons-material/Check'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import DragIndicatorIcon from '@mui/icons-material/DragIndicator'
import MoreVertIcon from '@mui/icons-material/MoreVert'
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline'
import HelpOutlineIcon from '@mui/icons-material/HelpOutline'
import HighlightOffIcon from '@mui/icons-material/HighlightOff'
import { zebraTint } from '../../utils/zebraTint'
import { useReorderableRows } from '../../hooks/useReorderableRows'
import { PlayerRowMenu } from '../PlayerRowMenu'
import type { PlayingRole, SelectionLimits } from '../../api/matchSideApi'
import type { SelectionAvailability } from '../../api/matchSelectionApi'

const ROLE_LABEL: Record<PlayingRole, string> = {
  BATSMAN: 'Batsman',
  BOWLER: 'Bowler',
  ALL_ROUNDER: 'All-rounder',
}
const ROLE_OPTIONS: PlayingRole[] = ['BATSMAN', 'BOWLER', 'ALL_ROUNDER']

type BadgeTone = 'success' | 'warning' | 'error' | 'info' | 'neutral'

// Same tinted-outline chips the mockup draws: the tone is a tint plus a word, never colour alone.
function toneSx(tone: BadgeTone) {
  if (tone === 'neutral') {
    return { color: 'text.secondary', fontWeight: 600 }
  }
  return {
    color: `${tone}.dark`,
    borderColor: `${tone}.main`,
    bgcolor: (theme: Theme) => alpha(theme.palette[tone].main, 0.12),
    fontWeight: 600,
  }
}

const AVAILABILITY_BADGE: Record<SelectionAvailability, { label: string; tone: BadgeTone }> = {
  AVAILABLE: { label: 'Available', tone: 'success' },
  UNSURE: { label: 'Unsure', tone: 'warning' },
  NO_RESPONSE: { label: 'No response', tone: 'neutral' },
  NOT_POLLED: { label: 'Not polled', tone: 'neutral' },
  UNAVAILABLE: { label: 'Said unavailable', tone: 'error' },
}

// One availability word badge, shared with SelectPlayersDialog.
export function AvailabilityBadge({ availability }: { availability: SelectionAvailability }) {
  const badge = AVAILABILITY_BADGE[availability]
  return <Chip size="small" variant="outlined" label={badge.label} sx={toneSx(badge.tone)} />
}

export interface TeamSelectionPlayer {
  playerProfileId: string
  name: string
  // null = waiting in the holding area (and always null for the 12th man).
  battingOrder: number | null
  role: PlayingRole
  // null draws no availability badge (no poll covers the match, or the pool has not loaded).
  availability: SelectionAvailability | null
  // The other team he is also selected for (a duplicate that pre-dates 076), drawn as "Also in X".
  alsoIn: string | null
}

export interface TeamSelectionListProps {
  // Every selected player, the 12th man included, in any order.
  players: TeamSelectionPlayer[]
  captainPlayerId: string | null
  wicketKeeperPlayerId: string | null
  twelfthManPlayerId: string | null
  limits: SelectionLimits
  // Dragging is off while the side is announced; the menu keeps working.
  dragDisabled?: boolean
  // The full new batting order: listed players get positions 1..k, the rest have none.
  onReorder: (playerProfileIds: string[]) => void
  onSetCaptain: (playerProfileId: string | null) => void
  onSetWicketKeeper: (playerProfileId: string | null) => void
  onMakeTwelfthMan: (playerProfileId: string) => void
  onChangeRole: (playerProfileId: string, role: PlayingRole) => void
  onRemove: (playerProfileId: string) => void
  // docs/specs/137: when given, the empty list offers a "Select Players" link that runs it.
  onSelectPlayers?: () => void
}

const SECTION_LABEL_SX = {
  borderTop: '1px dashed',
  borderColor: 'divider',
  mt: 1,
  pt: 0.75,
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  color: 'text.secondary',
} as const

// docs/specs/093: the availability of a selected player is one small icon, never a word chip: a green tick for
// Available, a quiet icon with its meaning as the accessible name for the rest (the notices above the list count them).
const TICK: Record<SelectionAvailability, { label: string; icon: typeof CheckCircleIcon; color: string }> = {
  AVAILABLE: { label: 'Available', icon: CheckCircleIcon, color: 'success.main' },
  UNSURE: { label: 'Unsure', icon: HelpOutlineIcon, color: 'warning.main' },
  NO_RESPONSE: { label: 'No response', icon: ErrorOutlineIcon, color: 'text.secondary' },
  NOT_POLLED: { label: 'Not polled', icon: ErrorOutlineIcon, color: 'text.secondary' },
  UNAVAILABLE: { label: 'Said unavailable', icon: HighlightOffIcon, color: 'error.main' },
}

function AvailabilityTick({ availability, name }: { availability: SelectionAvailability; name: string }) {
  const tick = TICK[availability]
  const Icon = tick.icon
  return (
    <Tooltip title={tick.label} describeChild>
      <Box component="span" role="img" aria-label={`${name}, ${tick.label}`} sx={{ display: 'inline-flex', color: tick.color }}>
        <Icon sx={{ fontSize: 18 }} />
      </Box>
    </Tooltip>
  )
}

// The small C / WK marker beside a name; a tap offers Remove.
function RoleMarker({ label, ariaLabel, onClick }: { label: string; ariaLabel: string; onClick: (event: MouseEvent<HTMLElement>) => void }) {
  return (
    <ButtonBase
      aria-haspopup="menu"
      aria-label={ariaLabel}
      onClick={onClick}
      sx={{
        flex: 'none',
        minWidth: 24,
        height: 20,
        px: 0.5,
        borderRadius: 0.75,
        fontSize: 11,
        fontWeight: 700,
        fontFamily: 'inherit',
        letterSpacing: '0.02em',
        color: 'primary.dark',
        bgcolor: (theme: Theme) => alpha(theme.palette.primary.main, 0.12),
        border: 1,
        borderColor: (theme: Theme) => alpha(theme.palette.primary.main, 0.4),
      }}
    >
      {label}
    </ButtonBase>
  )
}

type RowKind = 'positioned' | 'waiting' | 'twelfth'

// docs/specs/076-team-selection.md section 2: the one selection list of a team - the holding area
// for players without a batting position, the numbered places, the optional 12th man, and the
// tap-a-name menu. Presentational: every change is a callback (the page owns the mutations and the
// optimistic cache updates). Drag and drop is the browser's native HTML5 drag events (as the legacy
// TeamSidePanel did); touch and keyboard reach the same result through the Batting position spinner
// and Move up / Move down in the menu.
export function TeamSelectionList({
  players,
  captainPlayerId,
  wicketKeeperPlayerId,
  twelfthManPlayerId,
  limits,
  dragDisabled = false,
  onReorder,
  onSetCaptain,
  onSetWicketKeeper,
  onMakeTwelfthMan,
  onChangeRole,
  onRemove,
  onSelectPlayers,
}: TeamSelectionListProps) {
  const [menu, setMenu] = useState<{ anchor: HTMLElement; playerId: string } | null>(null)
  const [roleAnchor, setRoleAnchor] = useState<HTMLElement | null>(null)
  // The menu a clicked badge opens: the role badge lists the roles, the Captain and Wicketkeeper badges offer Remove.
  const [badgeMenu, setBadgeMenu] = useState<{ anchor: HTMLElement; playerId: string; kind: 'role' | 'captain' | 'keeper' } | null>(null)

  const twelfthMan = players.find((player) => player.playerProfileId === twelfthManPlayerId) ?? null
  const rest = players.filter((player) => player.playerProfileId !== twelfthManPlayerId)
  const positioned = rest
    .filter((player) => player.battingOrder != null)
    .sort((a, b) => (a.battingOrder as number) - (b.battingOrder as number))
  const waiting = rest
    .filter((player) => player.battingOrder == null)
    .sort((a, b) => a.name.localeCompare(b.name))
  const positionedIds = positioned.map((player) => player.playerProfileId)
  // Drag state and the move / drop operations are shared with the scorecard's batting and bowling order (docs/specs/101).
  const reorder = useReorderableRows({ ids: positionedIds, maxPlaces: limits.battingPlaces, onReorder })
  const { dragId, dropIndex, holdingOver, setDropIndex, setHoldingOver } = reorder
  const placesFull = reorder.full
  const showTwelfthRow = limits.twelfthManAllowed || twelfthMan !== null

  const menuPlayer = menu ? (players.find((player) => player.playerProfileId === menu.playerId) ?? null) : null

  const closeMenu = () => {
    setMenu(null)
    setRoleAnchor(null)
  }

  const openMenu = (anchor: HTMLElement, player: TeamSelectionPlayer) => {
    setRoleAnchor(null)
    setMenu({ anchor, playerId: player.playerProfileId })
  }

  const renderRow = (player: TeamSelectionPlayer, kind: RowKind, index: number) => {
    const isCaptain = player.playerProfileId === captainPlayerId
    const isKeeper = player.playerProfileId === wicketKeeperPlayerId
    const availability = player.availability
    const indicatorTop = kind === 'positioned' && dragId !== null && dropIndex === index
    const indicatorBottom =
      kind === 'positioned' && dragId !== null && dropIndex === positioned.length && index === positioned.length - 1

    return (
      <Box
        key={player.playerProfileId}
        data-testid={`selection-row-${player.playerProfileId}`}
        {...reorder.rowDragProps(player.playerProfileId, { index, accepts: kind === 'positioned' }, dragDisabled)}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 0.5,
          borderBottom: 1,
          borderColor: 'divider',
          '&:last-of-type': { borderBottom: 0 },
          '&:nth-of-type(even)': { bgcolor: zebraTint },
          opacity: dragId === player.playerProfileId ? 0.5 : 1,
          boxShadow: (theme: Theme) =>
            indicatorTop
              ? `inset 0 2px 0 0 ${theme.palette.primary.main}`
              : indicatorBottom
                ? `inset 0 -2px 0 0 ${theme.palette.primary.main}`
                : 'none',
        }}
      >
        <Box
          aria-hidden
          data-testid="drag-handle"
          sx={{
            width: 32,
            height: 44,
            flex: 'none',
            display: 'grid',
            placeItems: 'center',
            color: dragDisabled ? 'action.disabled' : 'text.secondary',
            cursor: dragDisabled ? 'default' : 'grab',
          }}
        >
          <DragIndicatorIcon fontSize="small" />
        </Box>

        <Typography
          component="span"
          variant="body2"
          color="text.secondary"
          sx={{ width: 20, flex: 'none', fontVariantNumeric: 'tabular-nums' }}
        >
          {kind === 'twelfth' ? '' : (player.battingOrder ?? '–')}
        </Typography>

        <Box sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', columnGap: 0.75, rowGap: 0.25, flexWrap: 'wrap' }}>
          <ButtonBase
            aria-haspopup="menu"
            aria-expanded={menu?.playerId === player.playerProfileId}
            aria-label={`${player.name}, open menu`}
            onClick={(event) => openMenu(event.currentTarget, player)}
            sx={{
              minHeight: 36,
              px: 0.5,
              borderRadius: 1,
              fontSize: 14,
              fontWeight: 600,
              textAlign: 'left',
              fontFamily: 'inherit',
              overflowWrap: 'anywhere',
              '&:hover': { bgcolor: (theme: Theme) => alpha(theme.palette.primary.main, 0.08) },
            }}
          >
            {player.name}
          </ButtonBase>
          {isCaptain && (
            <RoleMarker
              label="C"
              ariaLabel={`${player.name}, captain, open options`}
              onClick={(event) => setBadgeMenu({ anchor: event.currentTarget, playerId: player.playerProfileId, kind: 'captain' })}
            />
          )}
          {isKeeper && (
            <RoleMarker
              label="WK"
              ariaLabel={`${player.name}, wicketkeeper, open options`}
              onClick={(event) => setBadgeMenu({ anchor: event.currentTarget, playerId: player.playerProfileId, kind: 'keeper' })}
            />
          )}
          {player.alsoIn && (
            <Typography component="span" variant="caption" color="info.dark" sx={{ fontWeight: 600 }}>
              {`Also in ${player.alsoIn}`}
            </Typography>
          )}
        </Box>

        {/* The role is plain text (a tap opens the role menu); no icon pill (docs/specs/093). */}
        <ButtonBase
          aria-haspopup="menu"
          aria-label={`${player.name}, role ${ROLE_LABEL[player.role]}, change role`}
          onClick={(event) => setBadgeMenu({ anchor: event.currentTarget, playerId: player.playerProfileId, kind: 'role' })}
          sx={{
            flex: 'none',
            minHeight: 36,
            px: 0.5,
            borderRadius: 1,
            fontSize: 13,
            fontFamily: 'inherit',
            color: 'text.secondary',
            '&:hover': { bgcolor: (theme: Theme) => alpha(theme.palette.primary.main, 0.08) },
          }}
        >
          {ROLE_LABEL[player.role]}
        </ButtonBase>

        <Box sx={{ width: 24, flex: 'none', display: 'grid', placeItems: 'center' }}>
          {availability && <AvailabilityTick availability={availability} name={player.name} />}
        </Box>

        <IconButton
          size="small"
          aria-haspopup="menu"
          aria-label={`${player.name}, more actions`}
          onClick={(event) => openMenu(event.currentTarget, player)}
          sx={{ flex: 'none', color: 'text.secondary' }}
        >
          <MoreVertIcon fontSize="small" />
        </IconButton>
      </Box>
    )
  }

  const menuIsTwelfth = menuPlayer?.playerProfileId === twelfthManPlayerId
  const menuIsPositioned = Boolean(menuPlayer) && !menuIsTwelfth && menuPlayer?.battingOrder != null
  const spinnerDisabled = Boolean(menuPlayer) && !menuIsPositioned && placesFull
  const fullReason = limits.twelfthManAllowed
    ? `All ${limits.battingPlaces} places are filled. Remove a player or make someone 12th man first.`
    : `All ${limits.battingPlaces} places are filled. Remove a player first.`

  return (
    <Card
      variant="outlined"
      sx={{ bgcolor: 'background.paper', boxShadow: 2, px: 1, py: 1, minWidth: 0 }}
      data-testid="team-selection-list"
    >
      {players.length === 0 ? (
        <Box sx={{ p: 1.5, display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5 }}>
          <Typography variant="body2" color="text.secondary">
            No players selected yet.
          </Typography>
          {onSelectPlayers && <EmptyStateLink onClick={onSelectPlayers}>Select Players</EmptyStateLink>}
        </Box>
      ) : (
        <>
          <Box data-testid="batting-places" sx={{ mt: waiting.length > 0 ? 1 : 0 }}>
            {positioned.map((player, index) => renderRow(player, 'positioned', index))}
            {dragId !== null && !(placesFull && !positionedIds.includes(dragId)) && (
              // The drop zone at the very end of the numbered places (and the only target when the
              // batting order is still empty), visible while a drag is in progress.
              <Box
                data-testid="batting-end-drop"
                onDragOver={(event: DragEvent<HTMLElement>) => {
                  event.preventDefault()
                  setHoldingOver(false)
                  setDropIndex(positioned.length)
                }}
                onDrop={(event: DragEvent<HTMLElement>) => {
                  event.preventDefault()
                  event.stopPropagation()
                  reorder.dropAt(positioned.length)
                }}
                sx={{
                  mt: 0.5,
                  minHeight: 44,
                  display: 'grid',
                  placeItems: 'center',
                  border: '1px dashed',
                  borderColor: dropIndex === positioned.length ? 'primary.main' : 'divider',
                  borderRadius: 1,
                  fontSize: 12,
                  color: 'text.secondary',
                  bgcolor: dropIndex === positioned.length ? (theme: Theme) => alpha(theme.palette.primary.main, 0.08) : undefined,
                }}
              >
                {positioned.length === 0 ? 'Drop here to start the batting order' : 'Drop here to place last'}
              </Box>
            )}
          </Box>

          {showTwelfthRow && (
            <Box
              data-testid="twelfth-drop"
              onDragOver={(event: DragEvent<HTMLElement>) => {
                if (dragId && dragId !== twelfthManPlayerId && !dragDisabled) {
                  event.preventDefault()
                  setHoldingOver(false)
                  setDropIndex(null)
                }
              }}
              onDrop={(event: DragEvent<HTMLElement>) => {
                if (dragId && dragId !== twelfthManPlayerId && !dragDisabled) {
                  event.preventDefault()
                  const id = dragId
                  reorder.resetDrag()
                  onMakeTwelfthMan(id)
                }
              }}
              sx={{
                borderRadius: 1,
                bgcolor: dragId !== null && dragId !== twelfthManPlayerId ? (theme: Theme) => alpha(theme.palette.primary.main, 0.08) : undefined,
              }}
            >
              <Box sx={SECTION_LABEL_SX}>12th man</Box>
              {twelfthMan ? (
                renderRow(twelfthMan, 'twelfth', 0)
              ) : (
                <Typography variant="body2" color="text.secondary" sx={{ py: 1, px: 0.5 }}>
                  None chosen. Drag a player here, or open a player's menu and choose Make 12th man.
                </Typography>
              )}
            </Box>
          )}

          {waiting.length > 0 && (
            <Box
              data-testid="holding-area"
              onDragOver={(event: DragEvent<HTMLElement>) => {
                if (dragId && positionedIds.includes(dragId)) {
                  event.preventDefault()
                  setHoldingOver(true)
                  setDropIndex(null)
                }
              }}
              onDragLeave={() => setHoldingOver(false)}
              onDrop={(event: DragEvent<HTMLElement>) => {
                if (dragId && positionedIds.includes(dragId)) {
                  event.preventDefault()
                  reorder.dropOut()
                }
              }}
              sx={{
                borderRadius: 1,
                bgcolor: holdingOver ? (theme: Theme) => alpha(theme.palette.primary.main, 0.08) : undefined,
              }}
            >
              <Box sx={SECTION_LABEL_SX}>{`Not in the batting order yet (${waiting.length})`}</Box>
              {waiting.map((player, index) => renderRow(player, 'waiting', index))}
            </Box>
          )}
        </>
      )}

      <PlayerRowMenu
        anchor={menuPlayer ? (menu?.anchor ?? null) : null}
        onClose={closeMenu}
        playerId={menuPlayer?.playerProfileId ?? ''}
        playerName={menuPlayer?.name ?? ''}
        ids={positionedIds}
        maxPlaces={limits.battingPlaces}
        onReorder={onReorder}
        positionLabel="Batting position"
        currentPosition={menuPlayer?.battingOrder ?? null}
        positionDisabledReason={spinnerDisabled ? fullReason : null}
        movable={menuIsPositioned}
        before={
          menuPlayer && !menuIsTwelfth
            ? [
                <MenuItem
                  key="captain"
                  onClick={() => {
                    onSetCaptain(menuPlayer.playerProfileId === captainPlayerId ? null : menuPlayer.playerProfileId)
                    closeMenu()
                  }}
                >
                  {menuPlayer.playerProfileId === captainPlayerId ? 'Remove as captain' : 'Make captain'}
                </MenuItem>,
                <MenuItem
                  key="keeper"
                  role="menuitemcheckbox"
                  aria-checked={menuPlayer.playerProfileId === wicketKeeperPlayerId}
                  onClick={() => {
                    onSetWicketKeeper(menuPlayer.playerProfileId === wicketKeeperPlayerId ? null : menuPlayer.playerProfileId)
                    closeMenu()
                  }}
                  sx={{ justifyContent: 'space-between', gap: 2 }}
                >
                  Wicketkeeper
                  {menuPlayer.playerProfileId === wicketKeeperPlayerId && <CheckIcon fontSize="small" />}
                </MenuItem>,
              ]
            : []
        }
        afterPosition={
          menuPlayer
            ? [
                ...(limits.twelfthManAllowed && !menuIsTwelfth
                  ? [
                      <MenuItem
                        key="twelfth"
                        onClick={() => {
                          onMakeTwelfthMan(menuPlayer.playerProfileId)
                          closeMenu()
                        }}
                      >
                        Make 12th man
                      </MenuItem>,
                    ]
                  : []),
                ...(menuIsTwelfth
                  ? [
                      <MenuItem
                        key="into-order"
                        disabled={placesFull}
                        onClick={() => {
                          onReorder([...positionedIds, menuPlayer.playerProfileId])
                          closeMenu()
                        }}
                      >
                        <Box>
                          <Typography variant="body2">Move into the batting order</Typography>
                          {placesFull && (
                            <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'normal', display: 'block' }}>
                              {fullReason}
                            </Typography>
                          )}
                        </Box>
                      </MenuItem>,
                    ]
                  : []),
                <MenuItem
                  key="role"
                  aria-haspopup="menu"
                  onClick={(event) => setRoleAnchor(event.currentTarget)}
                  sx={{ justifyContent: 'space-between', gap: 2 }}
                >
                  {`Role: ${ROLE_LABEL[menuPlayer.role]}`}
                  <ChevronRightIcon fontSize="small" />
                </MenuItem>,
              ]
            : []
        }
        after={
          menuPlayer
            ? [
                <Divider key="divider" />,
                <MenuItem
                  key="remove"
                  onClick={() => {
                    onRemove(menuPlayer.playerProfileId)
                    closeMenu()
                  }}
                  sx={{ color: 'error.main' }}
                >
                  Remove from team
                </MenuItem>,
              ]
            : []
        }
      />

      <Menu anchorEl={badgeMenu?.anchor ?? null} open={Boolean(badgeMenu)} onClose={() => setBadgeMenu(null)}>
        {badgeMenu?.kind === 'role' &&
          ROLE_OPTIONS.map((role) => (
            <MenuItem
              key={role}
              selected={players.find((candidate) => candidate.playerProfileId === badgeMenu.playerId)?.role === role}
              onClick={() => {
                onChangeRole(badgeMenu.playerId, role)
                setBadgeMenu(null)
              }}
            >
              {ROLE_LABEL[role]}
            </MenuItem>
          ))}
        {badgeMenu?.kind === 'captain' && (
          <MenuItem
            onClick={() => {
              onSetCaptain(null)
              setBadgeMenu(null)
            }}
          >
            Remove as captain
          </MenuItem>
        )}
        {badgeMenu?.kind === 'keeper' && (
          <MenuItem
            onClick={() => {
              onSetWicketKeeper(null)
              setBadgeMenu(null)
            }}
          >
            Remove as wicketkeeper
          </MenuItem>
        )}
      </Menu>

      <Menu anchorEl={roleAnchor} open={Boolean(roleAnchor && menuPlayer)} onClose={() => setRoleAnchor(null)}>
        {ROLE_OPTIONS.map((role) => (
          <MenuItem
            key={role}
            selected={menuPlayer?.role === role}
            onClick={() => {
              if (menuPlayer) {
                onChangeRole(menuPlayer.playerProfileId, role)
              }
              closeMenu()
            }}
          >
            {ROLE_LABEL[role]}
          </MenuItem>
        ))}
      </Menu>
    </Card>
  )
}
