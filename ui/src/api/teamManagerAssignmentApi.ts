import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from './axiosConfig'

// docs/specs/164-team-manager.md (manager side): who looks after a team for a season, a league or one match. Every rule is enforced
// by the server (SELECTION_MANAGE for a match, TEAMS_EDIT for a season or league, with section reach); the screens only hide what the
// caller cannot use.
export type TeamManagerKind = 'SEASON' | 'LEAGUE' | 'MATCH'

export interface TeamManagerAssignment {
  id: string
  teamId: string
  name: string
  kind: TeamManagerKind
  scopeLabel: string
  seasonId: string | null
  leagueSeasonId: string | null
  matchId: string | null
  // A password invitation has not been used yet.
  invited: boolean
  active: boolean
  // Null when open-ended.
  activeUntil: string | null
  // The caller's own assignment: it may be removed like any other.
  self: boolean
}

export interface AddTeamManagerInput {
  email: string
  firstName: string
  lastName: string
  kind: TeamManagerKind
  // Exactly one of the three, matching the kind.
  seasonId?: string
  leagueSeasonId?: string
  matchId?: string
  notes?: string[]
}

export interface AddTeamManagerResult {
  assignment: TeamManagerAssignment
  accountExisted: boolean
  invitationSent: boolean
  invitationFailed: boolean
}

export interface TeamManagerNotes {
  notes: string[]
}

// The strip on a Matches or Team Selection card: a name and a kind, never contact details.
export interface TeamManagerStrip {
  // The team the assignment is on, so a derby's strips can be split per side.
  teamId: string
  name: string
  kind: TeamManagerKind
  activeUntil: string | null
}

// A league the team plays in for a season. leagueSeasonId is null when the league has no league season row (it cannot be assigned).
export interface TeamManagerLeagueOption {
  leagueId: string
  leagueName: string
  leagueSeasonId: string | null
}

export const NOTES_MAX_BULLETS = 10
export const NOTES_MAX_LENGTH = 200

const clubBase = (clubId: string) => `/manage/clubs/${clubId}`
export const teamManagersKey = (clubId: string, teamId: string) => ['managed-club', clubId, 'teams', teamId, 'team-managers'] as const
export const teamManagerNotesKey = (clubId: string, assignmentId: string) => ['managed-club', clubId, 'team-managers', assignmentId, 'notes'] as const
export const teamManagerLeagueOptionsKey = (clubId: string, teamId: string, seasonId: string) =>
  ['managed-club', clubId, 'teams', teamId, 'team-manager-league-options', seasonId] as const
// Readable by every caller who can assign (the hub-settings read is club administrators only).
export const teamManagerAccessHoursKey = (clubId: string) => ['managed-club', clubId, 'team-manager-access-hours'] as const

export async function listTeamManagerLeagueOptions(clubId: string, teamId: string, seasonId: string): Promise<TeamManagerLeagueOption[]> {
  const { data } = await api.get<TeamManagerLeagueOption[]>(`${clubBase(clubId)}/teams/${teamId}/team-manager-league-options`, { params: { seasonId } })
  return data
}

// docs/specs/164 rule 22: people this club has assigned before, so the same person is picked, not retyped.
export interface TeamManagerPerson {
  firstName: string
  lastName: string
  email: string
  // A club manager of this club (who may also manage the team), or someone assigned here before.
  source: 'CLUB_MANAGER' | 'USED_BEFORE'
}
export const teamManagerRecentPeopleKey = (clubId: string, matchId?: string) =>
  matchId ? (['managed-club', clubId, 'team-managers', 'recent-people', matchId] as const) : (['managed-club', clubId, 'team-managers', 'recent-people'] as const)

// matchId (docs/specs/165) scopes the reach to that match's two sections, for the Assign Scorer dialog.
export async function listTeamManagerRecentPeople(clubId: string, matchId?: string): Promise<TeamManagerPerson[]> {
  const url = `${clubBase(clubId)}/team-managers/recent-people`
  const { data } = await (matchId ? api.get<TeamManagerPerson[]>(url, { params: { matchId } }) : api.get<TeamManagerPerson[]>(url))
  return data
}

export function useTeamManagerRecentPeople(clubId: string | undefined, enabled = true, matchId?: string) {
  return useQuery({
    queryKey: teamManagerRecentPeopleKey(clubId ?? '', matchId),
    queryFn: () => listTeamManagerRecentPeople(clubId as string, matchId),
    enabled: enabled && Boolean(clubId),
  })
}

// docs/specs/164: note bullets used before in this club, this team's first, then the most recent (the server orders and caps them at 50).
export interface TeamManagerRecentNote {
  text: string
  sameTeam: boolean
}
export const teamManagerRecentNotesKey = (clubId: string, teamId?: string) =>
  ['managed-club', clubId, 'team-managers', 'recent-notes', teamId ?? ''] as const

export async function listTeamManagerRecentNotes(clubId: string, teamId?: string): Promise<TeamManagerRecentNote[]> {
  const url = `${clubBase(clubId)}/team-managers/recent-notes`
  const { data } = await (teamId ? api.get<TeamManagerRecentNote[]>(url, { params: { teamId } }) : api.get<TeamManagerRecentNote[]>(url))
  return data
}

export function useTeamManagerRecentNotes(clubId: string | undefined, teamId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: teamManagerRecentNotesKey(clubId ?? '', teamId),
    queryFn: () => listTeamManagerRecentNotes(clubId as string, teamId),
    enabled: enabled && Boolean(clubId),
  })
}

export async function getTeamManagerAccessHours(clubId: string): Promise<number> {
  const { data } = await api.get<{ hours: number }>(`${clubBase(clubId)}/team-manager-access-hours`)
  return data.hours
}

export async function listTeamManagerAssignments(clubId: string, teamId: string): Promise<TeamManagerAssignment[]> {
  const { data } = await api.get<TeamManagerAssignment[]>(`${clubBase(clubId)}/teams/${teamId}/team-managers`)
  return data
}

export async function addTeamManager(clubId: string, teamId: string, input: AddTeamManagerInput): Promise<AddTeamManagerResult> {
  const { data } = await api.post<AddTeamManagerResult>(`${clubBase(clubId)}/teams/${teamId}/team-managers`, input)
  return data
}

export async function getTeamManagerNotes(clubId: string, assignmentId: string): Promise<TeamManagerNotes> {
  const { data } = await api.get<TeamManagerNotes>(`${clubBase(clubId)}/team-managers/${assignmentId}/notes`)
  return data
}

export async function updateTeamManagerNotes(clubId: string, assignmentId: string, notes: string[]): Promise<TeamManagerNotes> {
  const { data } = await api.patch<TeamManagerNotes>(`${clubBase(clubId)}/team-managers/${assignmentId}`, { notes })
  return data
}

export async function removeTeamManager(clubId: string, assignmentId: string): Promise<void> {
  await api.delete(`${clubBase(clubId)}/team-managers/${assignmentId}`)
}

export function useTeamManagerAssignments(clubId: string | undefined, teamId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: teamManagersKey(clubId ?? '', teamId ?? ''),
    queryFn: () => listTeamManagerAssignments(clubId as string, teamId as string),
    enabled: enabled && Boolean(clubId) && Boolean(teamId),
  })
}

export function useTeamManagerLeagueOptions(clubId: string | undefined, teamId: string | undefined, seasonId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: teamManagerLeagueOptionsKey(clubId ?? '', teamId ?? '', seasonId ?? ''),
    queryFn: () => listTeamManagerLeagueOptions(clubId as string, teamId as string, seasonId as string),
    enabled: enabled && Boolean(clubId) && Boolean(teamId) && Boolean(seasonId),
  })
}

export function useTeamManagerAccessHours(clubId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: teamManagerAccessHoursKey(clubId ?? ''),
    queryFn: () => getTeamManagerAccessHours(clubId as string),
    enabled: enabled && Boolean(clubId),
  })
}

// The notes of one assignment, read only when the edit row opens (never part of a list).
export function useTeamManagerNotes(clubId: string | undefined, assignmentId: string | null) {
  return useQuery({
    queryKey: teamManagerNotesKey(clubId ?? '', assignmentId ?? ''),
    queryFn: () => getTeamManagerNotes(clubId as string, assignmentId as string),
    enabled: Boolean(clubId) && Boolean(assignmentId),
    gcTime: 0,
  })
}

// A change to the assignments refreshes the team's list and the cards that carry the strip (the Matches list and Team Selection).
function useInvalidateAfterChange(clubId: string) {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['managed-club', clubId, 'team-managers', 'recent-notes'] })
    void queryClient.invalidateQueries({ queryKey: ['managed-club', clubId, 'teams'] })
    void queryClient.invalidateQueries({ queryKey: ['managed-club', clubId, 'matches'] })
    // The same prefix as teamSelectionPrefix (api/teamSelectionApi.ts), written out so this file need not import it back.
    void queryClient.invalidateQueries({ queryKey: ['managed-club', clubId, 'team-selection'] })
  }
}

export function useAddTeamManager(clubId: string, teamId: string) {
  const invalidate = useInvalidateAfterChange(clubId)
  return useMutation({
    mutationFn: (input: AddTeamManagerInput) => addTeamManager(clubId, teamId, input),
    onSuccess: invalidate,
  })
}

export function useUpdateTeamManagerNotes(clubId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes: string[] }) => updateTeamManagerNotes(clubId, id, notes),
    onSuccess: (_saved, { id }) => {
      void queryClient.invalidateQueries({ queryKey: ['managed-club', clubId, 'team-managers', 'recent-notes'] })
      return queryClient.invalidateQueries({ queryKey: teamManagerNotesKey(clubId, id) })
    },
  })
}

export function useRemoveTeamManager(clubId: string) {
  const invalidate = useInvalidateAfterChange(clubId)
  return useMutation({
    mutationFn: (assignmentId: string) => removeTeamManager(clubId, assignmentId),
    onSuccess: invalidate,
  })
}
