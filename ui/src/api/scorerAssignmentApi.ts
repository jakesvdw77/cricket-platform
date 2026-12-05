import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from './axiosConfig'

// docs/specs/165 (manager side): who is the Match Scorer of one match. Every rule is enforced by the server (SELECTION_MANAGE or
// MATCHES_EDIT with section reach); the screens only hide what the caller cannot use. No email or phone ever comes back.
export interface ScorerAssignment {
  id: string
  matchId: string
  name: string
  // A password invitation has not been used yet.
  invited: boolean
  active: boolean
  // When access ends (the match start plus the club's hours).
  activeUntil: string | null
  // The caller's own assignment: the dialog tags it You.
  self: boolean
}

export interface AddScorerInput {
  email: string
  firstName: string
  lastName: string
}

export interface AddScorerResult {
  assignment: ScorerAssignment
  accountExisted: boolean
  invitationSent: boolean
  invitationFailed: boolean
}

// The strip on a Matches or Team Selection card: a name and when access ends, never contact details. Ended assignments are included.
export interface ScorerStrip {
  name: string
  activeUntil: string | null
}

const clubBase = (clubId: string) => `/manage/clubs/${clubId}`
export const scorersKey = (clubId: string, matchId: string) => ['managed-club', clubId, 'matches', matchId, 'scorers'] as const

export async function listScorerAssignments(clubId: string, matchId: string): Promise<ScorerAssignment[]> {
  const { data } = await api.get<ScorerAssignment[]>(`${clubBase(clubId)}/matches/${matchId}/scorers`)
  return data
}

export async function addScorer(clubId: string, matchId: string, input: AddScorerInput): Promise<AddScorerResult> {
  const { data } = await api.post<AddScorerResult>(`${clubBase(clubId)}/matches/${matchId}/scorers`, input)
  return data
}

export async function removeScorer(clubId: string, assignmentId: string): Promise<void> {
  await api.delete(`${clubBase(clubId)}/scorers/${assignmentId}`)
}

export function useScorerAssignments(clubId: string | undefined, matchId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: scorersKey(clubId ?? '', matchId ?? ''),
    queryFn: () => listScorerAssignments(clubId as string, matchId as string),
    enabled: enabled && Boolean(clubId) && Boolean(matchId),
  })
}

// A change refreshes the match's list and everything that carries the strip (the Matches list, the match view and Team Selection), and
// the Assigned Before picker (people assigned as scorers appear there).
function useInvalidateAfterChange(clubId: string) {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['managed-club', clubId, 'matches'] })
    // The same prefix as teamSelectionPrefix (api/teamSelectionApi.ts), written out so this file need not import it back.
    void queryClient.invalidateQueries({ queryKey: ['managed-club', clubId, 'team-selection'] })
    void queryClient.invalidateQueries({ queryKey: ['managed-club', clubId, 'team-managers', 'recent-people'] })
  }
}

export function useAddScorer(clubId: string, matchId: string) {
  const invalidate = useInvalidateAfterChange(clubId)
  return useMutation({
    mutationFn: (input: AddScorerInput) => addScorer(clubId, matchId, input),
    onSuccess: invalidate,
  })
}

export function useRemoveScorer(clubId: string) {
  const invalidate = useInvalidateAfterChange(clubId)
  return useMutation({
    mutationFn: (assignmentId: string) => removeScorer(clubId, assignmentId),
    onSuccess: invalidate,
  })
}
