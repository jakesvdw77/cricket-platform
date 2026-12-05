import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from './axiosConfig'

// A Match's playing-XI side — docs/specs/029-league-management.md. A MatchSide only exists for a
// side that's a real Team; a free-text opponent side never gets one (no roster to select from).
export type PlayingRole = 'BATSMAN' | 'BOWLER' | 'ALL_ROUNDER'

export interface MatchSidePlayer {
  playerProfileId: string
  // docs/specs/076-team-selection.md: null while a selected player has no batting position yet (and
  // always null for the 12th man).
  battingOrder: number | null
  role: PlayingRole
  // docs/specs/076-team-selection.md: lets a player picked via Whole section who is not on the
  // team's season roster still be named. Nullable/optional (older responses omit them).
  firstName?: string | null
  lastName?: string | null
}

// docs/specs/076-team-selection.md section 4: what the league's playing conditions allow for this
// side. maxSelected = battingPlaces + (twelfthManAllowed ? 1 : 0), at most 12.
export interface SelectionLimits {
  battingPlaces: number
  twelfthManAllowed: boolean
  maxSelected: number
}

export interface MatchSide {
  id: string
  matchId: string
  teamId: string
  captainPlayerId: string | null
  wicketKeeperPlayerId: string | null
  twelfthManPlayerId: string | null
  players: MatchSidePlayer[]
  announced: boolean
  // docs/specs/163: the Player Hub lists the XI in batting order (true) or alphabetically.
  showBattingOrder: boolean
  limits: SelectionLimits
}

function sidesPath(clubId: string, matchId: string): string {
  return `/manage/clubs/${clubId}/matches/${matchId}/sides`
}

export async function listMatchSides(clubId: string, matchId: string): Promise<MatchSide[]> {
  const { data } = await api.get<MatchSide[]>(sidesPath(clubId, matchId))
  return data
}

export async function createMatchSide(clubId: string, matchId: string, teamId: string): Promise<MatchSide> {
  const { data } = await api.post<MatchSide>(sidesPath(clubId, matchId), { teamId })
  return data
}

export interface UpdateMatchSidePayload {
  captainPlayerId?: string | null
  wicketKeeperPlayerId?: string | null
  twelfthManPlayerId?: string | null
}

export async function updateMatchSide(
  clubId: string,
  matchId: string,
  sideId: string,
  payload: UpdateMatchSidePayload,
): Promise<MatchSide> {
  const { data } = await api.put<MatchSide>(`${sidesPath(clubId, matchId)}/${sideId}`, payload)
  return data
}

export async function addMatchSidePlayer(
  clubId: string,
  matchId: string,
  sideId: string,
  playerProfileId: string,
  role: PlayingRole,
): Promise<MatchSide> {
  const { data } = await api.post<MatchSide>(`${sidesPath(clubId, matchId)}/${sideId}/players`, {
    playerProfileId,
    role,
  })
  return data
}

export async function updateMatchSidePlayerRole(
  clubId: string,
  matchId: string,
  sideId: string,
  playerProfileId: string,
  role: PlayingRole,
): Promise<MatchSide> {
  const { data } = await api.put<MatchSide>(
    `${sidesPath(clubId, matchId)}/${sideId}/players/${playerProfileId}`,
    { role },
  )
  return data
}

export async function removeMatchSidePlayer(
  clubId: string,
  matchId: string,
  sideId: string,
  playerProfileId: string,
  // docs/specs/076-team-selection.md: true only for Release, so removing a player from another
  // team's announced side does not un-announce it. Default false keeps the 040 behaviour.
  keepAnnounced = false,
): Promise<MatchSide> {
  const { data } = await api.post<MatchSide>(
    `${sidesPath(clubId, matchId)}/${sideId}/players/${playerProfileId}/remove`,
    undefined,
    keepAnnounced ? { params: { keepAnnounced: true } } : undefined,
  )
  return data
}

// docs/specs/076-team-selection.md: sets the full batting order. Listed players get positions
// 1..k in list order; selected players not listed have no position.
export async function reorderMatchSidePlayers(
  clubId: string,
  matchId: string,
  sideId: string,
  playerProfileIds: string[],
): Promise<MatchSide> {
  const { data } = await api.put<MatchSide>(`${sidesPath(clubId, matchId)}/${sideId}/players/reorder`, {
    playerProfileIds,
  })
  return data
}

// docs/specs/163: showBattingOrder is how the Player Hub lists the XI; left out, the side keeps its setting.
export async function announceMatchSide(clubId: string, matchId: string, sideId: string, showBattingOrder?: boolean): Promise<MatchSide> {
  const { data } = await api.post<MatchSide>(
    `${sidesPath(clubId, matchId)}/${sideId}/announce`,
    showBattingOrder === undefined ? undefined : { showBattingOrder },
  )
  return data
}

// docs/specs/163: switches an announced (or not yet announced) side between batting order and alphabetical on the Hub; never un-announces.
export async function setLineupOrder(clubId: string, matchId: string, sideId: string, showBattingOrder: boolean): Promise<MatchSide> {
  const { data } = await api.put<MatchSide>(`${sidesPath(clubId, matchId)}/${sideId}/lineup-order`, { showBattingOrder })
  return data
}

export async function unannounceMatchSide(clubId: string, matchId: string, sideId: string): Promise<MatchSide> {
  const { data } = await api.post<MatchSide>(`${sidesPath(clubId, matchId)}/${sideId}/unannounce`)
  return data
}

// docs/specs/164 rule 16: the optional bowling plan of a side, a suggestion for the team manager (never shown to players or parents).
// Up to 11 rows in order; the PUT replaces the whole plan and an empty list clears it.
export interface BowlingPlanRow {
  playerId: string
  firstName: string
  lastName: string
  plannedOvers: number | null
  note: string | null
}

export interface BowlingPlan {
  rows: BowlingPlanRow[]
}

export interface BowlingPlanRowRequest {
  playerId: string
  plannedOvers?: number | null
  note?: string | null
}

export const BOWLING_PLAN_MAX_ROWS = 11
export const BOWLING_PLAN_MAX_OVERS = 50
export const BOWLING_PLAN_NOTE_MAX = 80

export const bowlingPlanKey = (clubId: string, matchId: string, sideId: string) =>
  ['managed-club', clubId, 'matches', matchId, 'sides', sideId, 'bowling-plan'] as const

export async function getBowlingPlan(clubId: string, matchId: string, sideId: string): Promise<BowlingPlan> {
  const { data } = await api.get<BowlingPlan>(`${sidesPath(clubId, matchId)}/${sideId}/bowling-plan`)
  return data
}

export async function putBowlingPlan(clubId: string, matchId: string, sideId: string, rows: BowlingPlanRowRequest[]): Promise<BowlingPlan> {
  const { data } = await api.put<BowlingPlan>(`${sidesPath(clubId, matchId)}/${sideId}/bowling-plan`, { rows })
  return data
}

export function useBowlingPlan(clubId: string, matchId: string, sideId: string, enabled = true) {
  return useQuery({
    queryKey: bowlingPlanKey(clubId, matchId, sideId),
    queryFn: () => getBowlingPlan(clubId, matchId, sideId),
    enabled: enabled && Boolean(clubId) && Boolean(matchId) && Boolean(sideId),
  })
}

export function usePutBowlingPlan(clubId: string, matchId: string, sideId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (rows: BowlingPlanRowRequest[]) => putBowlingPlan(clubId, matchId, sideId, rows),
    onSuccess: (plan) => {
      queryClient.setQueryData(bowlingPlanKey(clubId, matchId, sideId), plan)
      return queryClient.invalidateQueries({ queryKey: bowlingPlanKey(clubId, matchId, sideId) })
    },
  })
}
