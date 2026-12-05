import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import api from './axiosConfig'
import type { MyMatchPhase, MyMatchRefDto, MyMatchStatus, MyMatchTeamDto } from './myPlayersApi'
import type { TeamManagerPlayingConditionsDto } from './teamManagerApi'

// docs/specs/165-scorer-role.md, the person side. Backend: GET and PUT /api/v1/me/scorer/** (MeScorerController). Authorised from the caller's
// own active Match Scorer assignment, never from a client-supplied person; responses are private, no-store. The DTOs carry no contact, plan or
// notes field at all, so none can be shown.
export interface ScorerPlayerDto {
  // Batting position, null for a twelfth man.
  position?: number | null
  // Full name.
  name: string
  shirtNumber?: number | null
  captain: boolean
  wicketkeeper: boolean
  twelfthMan: boolean
}

export interface ScorerSideDto {
  teamName: string
  logoUrl?: string | null
  home: boolean
  // The line-up is empty unless the side is announced.
  announced: boolean
  // False for a team the club holds no line-up for (an opposition club's team): the name only.
  lineupOnRecord: boolean
  // In batting order, the twelfth man last.
  lineup: ScorerPlayerDto[]
}

export interface ScorerMatchSummaryDto {
  matchId: string
  // yyyy-MM-dd and HH:mm (or HH:mm:ss).
  date: string
  time?: string | null
  phase: MyMatchPhase
  home: MyMatchTeamDto
  away: MyMatchTeamDto
  leagueName?: string | null
  venue?: string | null
  // When the access window closes (ISO instant).
  accessEndsAt?: string | null
}

export interface ScorerMatchDto {
  matchId: string
  date: string
  time?: string | null
  phase: MyMatchPhase
  status: MyMatchStatus
  venue?: string | null
  playingAreaName?: string | null
  playingAreaLatitude?: number | null
  playingAreaLongitude?: number | null
  playingAreaAccessLatitude?: number | null
  playingAreaAccessLongitude?: number | null
  playingAreaAccessNote?: string | null
  league?: MyMatchRefDto | null
  season?: MyMatchRefDto | null
  // Both sides: the club's own side first, then home before away.
  sides: ScorerSideDto[]
  playingConditions?: TeamManagerPlayingConditionsDto | null
  scoringUrl?: string | null
  streamingUrl?: string | null
  accessEndsAt?: string | null
}

export interface ScorerLinksRequest {
  scoringUrl: string | null
  streamingUrl: string | null
}

export async function getScorerMatches(): Promise<ScorerMatchSummaryDto[]> {
  const { data } = await api.get<ScorerMatchSummaryDto[]>('/me/scorer/matches')
  return data
}

export async function getScorerMatch(matchId: string): Promise<ScorerMatchDto> {
  const { data } = await api.get<ScorerMatchDto>(`/me/scorer/matches/${matchId}`)
  return data
}

export async function updateScorerLinks(matchId: string, request: ScorerLinksRequest): Promise<ScorerMatchDto> {
  const { data } = await api.put<ScorerMatchDto>(`/me/scorer/matches/${matchId}/links`, request)
  return data
}

export const scorerKeys = {
  all: ['me', 'scorer'] as const,
  matches: ['me', 'scorer', 'matches'] as const,
  match: (matchId: string) => ['me', 'scorer', 'matches', matchId] as const,
}

// The access window has closed (or the match was cancelled): 403 with code SCORER_ACCESS_ENDED. Pages show the ended state, not an error.
export function isScorerEnded(error: unknown): boolean {
  return isAxiosError(error) && error.response?.status === 403 && (error.response.data as { code?: string } | undefined)?.code === 'SCORER_ACCESS_ENDED'
}

// A 403 or 404 is an answer, not a blip: never retried.
function retryOther(failureCount: number, error: unknown): boolean {
  if (isAxiosError(error) && (error.response?.status === 403 || error.response?.status === 404)) return false
  return failureCount < 2
}

const STALE = 30_000

export function useScorerMatches(options?: { enabled?: boolean }) {
  return useQuery({ queryKey: scorerKeys.matches, queryFn: getScorerMatches, staleTime: STALE, retry: retryOther, enabled: options?.enabled ?? true })
}

export function useScorerMatch(matchId: string | undefined) {
  return useQuery({
    queryKey: scorerKeys.match(matchId ?? ''),
    queryFn: () => getScorerMatch(matchId as string),
    enabled: Boolean(matchId),
    staleTime: STALE,
    retry: retryOther,
  })
}

export function useUpdateScorerLinks(matchId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (request: ScorerLinksRequest) => updateScorerLinks(matchId, request),
    onSuccess: (match) => client.setQueryData(scorerKeys.match(matchId), match),
  })
}
