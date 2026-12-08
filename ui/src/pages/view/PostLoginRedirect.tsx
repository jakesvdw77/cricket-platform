import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { StatusScreen } from '../../components/StatusScreen'
import { FullPageLoader } from '../../components/CricketBallLoader'
import { activateSession, useMyInvitations, useMyLinkRequests } from '../../api/meApi'
import { useMyPlayers } from '../../api/myPlayersApi'
import { consentKeys, isConsentRequired, useConsent } from '../../api/consentApi'
import { getRememberedProfileKey, openProfile, profileKey } from '../../utils/activeProfile'
import { readPendingFollowToken } from '../../utils/pendingFollow'

export default function PostLoginRedirect() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  // docs/specs/168: activation creates the Person on a first sign-in, so any consent answer read before it ("no person yet")
  // is dropped and read again.
  const { data, isError, error } = useQuery({
    queryKey: ['me', 'activate'],
    queryFn: async () => {
      const access = await activateSession()
      await queryClient.invalidateQueries({ queryKey: consentKeys.all })
      return access
    },
  })

  // docs/specs/119 3C: a person with no manager or admin access but with players (their own record or linked ones)
  // goes to Player Hub. Only asked for exactly that caller, so everyone else keeps today's routing untouched.
  const profiles = data?.profiles && data.profiles.length > 0 ? data.profiles : undefined
  const noManagerAccess = Boolean(data) && !profiles && !data?.platformAdmin && data?.clubAdminClubIds.length === 0 && data?.personId !== null
  const players = useMyPlayers(noManagerAccess)
  // docs/specs/168: once signed in, the consent screen comes before any routing. A failed read counts as not required.
  const consent = useConsent(Boolean(data))
  const consentPending = Boolean(data) && consent.isPending && !consent.isError
  // docs/specs/169: only a person with nothing at all (no player, no pending request, no invitation) is sent to Find your players.
  // A team manager or scorer without a profile list keeps the old rule: players go to the Hub, otherwise /admin.
  const staffOnly = Boolean(data?.teamManager?.active || data?.scorer?.active)
  // docs/specs/171: a person who follows players but holds none still has a Player Hub (the Following area), so is not sent to Find your players.
  const follows = data?.follows ?? 0
  const playersEmpty = noManagerAccess && !staffOnly && follows === 0 && !players.isLoading && !players.isError && (players.data?.length ?? 0) === 0
  const requests = useMyLinkRequests(playersEmpty)
  const invitations = useMyInvitations(playersEmpty)
  const checking = playersEmpty && (requests.isLoading || invitations.isLoading)
  const hasPendingRequest = (requests.data ?? []).some((r) => r.status === 'PENDING')
  const hasInvitation = (invitations.data?.length ?? 0) > 0

  useEffect(() => {
    if (isError) {
      if (isAxiosError(error) && error.response?.status === 403) return // suspended: shown below
      navigate('/admin', { replace: true }) // same fallback as "no resolvable role" below
      return
    }
    if (!data) return
    if (consentPending) return
    if (isConsentRequired(consent.data)) {
      navigate('/consent?returnTo=%2Fpost-login', { replace: true })
      return
    }
    // docs/specs/171: a follow link opened while signed out brings the visitor back to it first (the token was kept for this tab).
    const pendingFollow = readPendingFollowToken()
    if (pendingFollow) {
      navigate(`/follow/${encodeURIComponent(pendingFollow)}`, { replace: true })
      return
    }
    // docs/specs/119 slice 4: one profile card goes straight to its home; several go to the chooser unless a remembered
    // choice (a device tick, off by default) still names one of them. Older responses without profiles use the routing below.
    if (profiles) {
      if (profiles.length === 1) {
        openProfile(profiles[0], (to) => navigate(to, { replace: true }))
        return
      }
      const remembered = getRememberedProfileKey()
      const match = remembered ? profiles.find((p) => profileKey(p) === remembered) : undefined
      if (match) openProfile(match, (to) => navigate(to, { replace: true }))
      else navigate('/choose-profile', { replace: true })
      return
    }
    if (data.platformAdmin) {
      navigate('/admin', { replace: true })
    } else if (data.clubAdminClubIds.length > 0) {
      navigate('/manage', { replace: true })
    } else if (data.personId === null) {
      // Signed in but no Person resolved (e.g. a first-time Google user): spec 119 Part 2.
      // A caller WITH a Person but no club-admin grant (e.g. a section-scoped manager, whom
      // MeAccess cannot distinguish further) keeps the existing /admin fallback below.
      navigate('/welcome', { replace: true })
    } else if (!noManagerAccess) {
      // Some other access without a profile list (an older backend): the existing /admin fallback, which renders its own "Not authorized" state.
      navigate('/admin', { replace: true })
    } else if (players.isLoading) {
      // Waiting for the players check; this effect runs again when it settles.
    } else if (players.isError || (players.data?.length ?? 0) > 0) {
      // A failed check is never read as "nothing linked": the Hub shows its own error state.
      navigate('/account', { replace: true })
    } else if (staffOnly) {
      navigate('/admin', { replace: true })
    } else if (follows > 0) {
      navigate('/account', { replace: true })
    } else if (checking) {
      // Waiting for the requests and invitations check; this effect runs again when it settles.
    } else if (requests.isError || invitations.isError || hasPendingRequest || hasInvitation) {
      navigate('/account', { replace: true })
    } else {
      // docs/specs/169: nothing linked, requested or invited, and no manager access: Find your players first.
      navigate('/welcome', { replace: true })
    }
  }, [data, profiles, noManagerAccess, staffOnly, follows, players.isError, requests.isError, invitations.isError, isError, error, navigate, players.isLoading, players.data, checking, hasPendingRequest, hasInvitation, consentPending, consent.data])

  if (isError && isAxiosError(error) && error.response?.status === 403) {
    return <StatusScreen kind="suspended" />
  }

  return <FullPageLoader variant="backdrop" message="Signing you in" />
}
