import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import api from './axiosConfig'
import type { MyMatchPhase, MyMatchRefDto, MyMatchStatus, MyMatchTeamDto, MyPlayingConditionsDto } from './myPlayersApi'
import type { PlayingRole } from './matchSideApi'
import type { TeamManagerKind } from './teamManagerAssignmentApi'

// docs/specs/164-team-manager.md, the person side. Backend: GET /api/v1/me/team-manager/** (MeTeamManagerController). Authorised from the
// caller's own active assignment, never from a client-supplied person; responses are private, no-store. Mirrors the Team Manager DTOs.
export interface TeamManagerContactDto {
  label: string
  phone: string
}

export interface TeamManagerPlayerDto {
  firstName: string
  lastName: string
  shirtNumber?: number | null
  battingPosition?: number | null
  captain: boolean
  keeper: boolean
  twelfth: boolean
  role?: PlayingRole | null
  contacts: TeamManagerContactDto[]
}

export interface TeamManagerPlayingConditionsDto {
  // Null for a friendly (no league).
  leagueName?: string | null
  seasonLabel?: string | null
  uploadedAt?: string | null
  // Null when none are saved.
  conditions?: MyPlayingConditionsDto | null
}

export interface TeamManagerMatchSummaryDto {
  matchId: string
  teamId: string
  // yyyy-MM-dd and HH:mm (or HH:mm:ss).
  date: string
  time?: string | null
  phase: MyMatchPhase
  home: MyMatchTeamDto
  away: MyMatchTeamDto
  leagueName?: string | null
  venue?: string | null
  kind: TeamManagerKind
  // When the access window closes (ISO instant).
  accessEndsAt?: string | null
  announced: boolean
}

export interface TeamManagerBowler {
  position: number
  firstName: string
  lastName: string
  plannedOvers?: number | null
  note?: string | null
}

export interface TeamManagerMatchDto {
  matchId: string
  teamId: string
  date: string
  time?: string | null
  phase: MyMatchPhase
  status: MyMatchStatus
  venue?: string | null
  playingAreaId?: string | null
  playingAreaName?: string | null
  playingAreaLatitude?: number | null
  playingAreaLongitude?: number | null
  playingAreaAccessLatitude?: number | null
  playingAreaAccessLongitude?: number | null
  playingAreaAccessNote?: string | null
  ourTeam: MyMatchTeamDto
  opposition: MyMatchTeamDto
  ourSideHome: boolean
  league?: MyMatchRefDto | null
  season?: MyMatchRefDto | null
  kind: TeamManagerKind
  accessEndsAt?: string | null
  announced: boolean
  sideSaved: boolean
  captain?: TeamManagerPlayerDto | null
  keeper?: TeamManagerPlayerDto | null
  // In batting order, the twelfth player last.
  lineup: TeamManagerPlayerDto[]
  notes: string[]
  playingConditions?: TeamManagerPlayingConditionsDto | null
  // docs/specs/164 rule 16: the club's optional bowling plan, in order; empty when there is none.
  bowlingPlan?: TeamManagerBowler[]
  // docs/specs/164 rule 20: the match's optional scoring and streaming links (https only), which the team manager may set.
  scoringUrl?: string | null
  streamingUrl?: string | null
}

export interface TeamManagerLinksRequest {
  scoringUrl: string | null
  streamingUrl: string | null
}

export interface TeamManagerSquadDto {
  teamId: string
  team: MyMatchTeamDto
  season?: MyMatchRefDto | null
  kind: TeamManagerKind
  players: TeamManagerPlayerDto[]
  notes: string[]
  playingConditions: TeamManagerPlayingConditionsDto[]
}

export async function getTeamManagerMatches(): Promise<TeamManagerMatchSummaryDto[]> {
  const { data } = await api.get<TeamManagerMatchSummaryDto[]>('/me/team-manager/matches')
  return data
}

export async function getTeamManagerMatch(matchId: string): Promise<TeamManagerMatchDto> {
  const { data } = await api.get<TeamManagerMatchDto>(`/me/team-manager/matches/${matchId}`)
  return data
}

export async function updateTeamManagerLinks(matchId: string, request: TeamManagerLinksRequest): Promise<TeamManagerMatchDto> {
  const { data } = await api.put<TeamManagerMatchDto>(`/me/team-manager/matches/${matchId}/links`, request)
  return data
}

export async function getTeamManagerSquad(teamId: string): Promise<TeamManagerSquadDto> {
  const { data } = await api.get<TeamManagerSquadDto>(`/me/team-manager/teams/${teamId}/squad`)
  return data
}

export const teamManagerKeys = {
  all: ['me', 'team-manager'] as const,
  matches: ['me', 'team-manager', 'matches'] as const,
  match: (matchId: string) => ['me', 'team-manager', 'matches', matchId] as const,
  squad: (teamId: string) => ['me', 'team-manager', 'squad', teamId] as const,
}

// The access window has closed (or the match was cancelled): 403 with code TEAM_MANAGER_ACCESS_ENDED. Pages show the ended state, not an error.
export function isTeamManagerEnded(error: unknown): boolean {
  return isAxiosError(error) && error.response?.status === 403 && (error.response.data as { code?: string } | undefined)?.code === 'TEAM_MANAGER_ACCESS_ENDED'
}

// A 403 or 404 is an answer, not a blip: never retried.
function retryOther(failureCount: number, error: unknown): boolean {
  if (isAxiosError(error) && (error.response?.status === 403 || error.response?.status === 404)) return false
  return failureCount < 2
}

const STALE = 30_000

export function useTeamManagerMatches(options?: { enabled?: boolean }) {
  return useQuery({ queryKey: teamManagerKeys.matches, queryFn: getTeamManagerMatches, staleTime: STALE, retry: retryOther, enabled: options?.enabled ?? true })
}

export function useTeamManagerMatch(matchId: string | undefined) {
  return useQuery({
    queryKey: teamManagerKeys.match(matchId ?? ''),
    queryFn: () => getTeamManagerMatch(matchId as string),
    enabled: Boolean(matchId),
    staleTime: STALE,
    retry: retryOther,
  })
}

export function useTeamManagerSquad(teamId: string | undefined) {
  return useQuery({
    queryKey: teamManagerKeys.squad(teamId ?? ''),
    queryFn: () => getTeamManagerSquad(teamId as string),
    enabled: Boolean(teamId),
    staleTime: STALE,
    retry: retryOther,
  })
}

export function useUpdateTeamManagerLinks(matchId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (request: TeamManagerLinksRequest) => updateTeamManagerLinks(matchId, request),
    onSuccess: (match) => client.setQueryData(teamManagerKeys.match(matchId), match),
  })
}
