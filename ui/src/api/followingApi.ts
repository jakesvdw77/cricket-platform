import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from './axiosConfig'
import { registerAccount } from './meApi'

// docs/specs/171 (slice 2B): following a player by invitation. A follower sees one player's statistics and results (never a contact, medical,
// date of birth or schedule field), so there is a separate read tree: GET /me/following, then /me/following/{linkId}/stats and /results
// (the Hub's stats and results components read these through api/playerSource.tsx, so their hooks live in meStatsApi and meResultsApi).
// Following is invite-only: a main contact (or the adult player) makes an email invitation or a single-use share link; whoever opens it signed
// in with a verified email follows. The share token is shown once and never stored by the UI.
export const followingKey = ['me', 'following'] as const

export interface FollowingClub {
  clubId: string
  name: string
}

export interface FollowingPlayer {
  linkId: string
  firstName: string
  lastName: string
  clubs: FollowingClub[]
}

export interface FollowInvitation {
  linkId: string
  maskedEmail: string | null
  expiresAt: string
  // Only for a share link, and only in the response that created it.
  token: string | null
  shareUrl: string | null
}

export interface FollowInvitePreview {
  firstName: string
  clubNames: string[]
}

export async function listFollowing(): Promise<FollowingPlayer[]> {
  const { data } = await api.get<FollowingPlayer[]>('/me/following')
  return data
}

export function useMyFollowing(enabled = true) {
  return useQuery({ queryKey: [...followingKey, 'list'], queryFn: listFollowing, enabled, retry: false })
}

// Stop following, or (for the main contact) remove a follower with DELETE /me/links/{id} (useRemoveMyLink in meApi).
export function useStopFollowing() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (linkId: string) => {
      await api.delete(`/me/following/${linkId}`)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  })
}

export async function createFollowInvite(playerKey: string, email?: string): Promise<FollowInvitation> {
  const { data } = await api.post<FollowInvitation>(`/me/players/${playerKey}/follow-invites`, email ? { email } : {})
  return data
}

export function useCreateFollowInvite(playerKey: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (email?: string) => createFollowInvite(playerKey, email),
    // The Contacts list shows the new invite (the token itself is never put in a query cache by anyone but this mutation's own result).
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me', 'players', playerKey] }),
  })
}

export async function getFollowInvitePreview(token: string): Promise<FollowInvitePreview> {
  const { data } = await api.get<FollowInvitePreview>(`/me/follow-invites/${encodeURIComponent(token)}`)
  return data
}

// Not cached: the token is a secret, so the preview is read once per visit and never kept under a key that names it. The key is outside
// ['me'] so accepting (which refreshes everything under it) does not read the now-used link again.
export function useFollowInvitePreview(token: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['follow-invite', 'preview', token ?? ''],
    queryFn: () => getFollowInvitePreview(token as string),
    enabled: Boolean(token) && enabled,
    retry: false,
    gcTime: 0,
    staleTime: 0,
  })
}

export function useAcceptFollowInvite() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (token: string) => {
      // A brand-new account has no Person yet; registering is idempotent and creates it (the same step the Find your players screen takes).
      await registerAccount()
      const { data } = await api.post<FollowingPlayer>(`/me/follow-invites/${encodeURIComponent(token)}/accept`)
      return data
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  })
}

export function useDeclineFollowInvite() {
  return useMutation({
    mutationFn: async (token: string) => {
      await api.post(`/me/follow-invites/${encodeURIComponent(token)}/decline`)
    },
  })
}
