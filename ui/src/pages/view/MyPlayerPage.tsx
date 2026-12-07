import { useEffect, useMemo, useRef, useState } from 'react'
import { Alert, Box, Skeleton, useMediaQuery, useTheme } from '@mui/material'
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { MyLinkRequests } from './MyLinkRequests'
import { InvitationsList } from './MyInvitationsPage'
import { useMyInvitations, useMyLinkRequests } from '../../api/meApi'
import { useMyMessagesSummary } from '../../api/myMessageApi'
import { useMyFollowing } from '../../api/followingApi'
import { FollowingList } from './following/FollowingList'
import { useMyPlayer, useMyPlayerMatch, useMyPlayerPolls, useMyPlayers } from '../../api/myPlayersApi'
import { HubFooterButton, HubFrame } from './myPlayers/HubFrame'
import { EditAgentsView, RemoveLinkView } from './myPlayers/AgentViews'
import { EditFollowersView } from './myPlayers/FollowerInvite'
import { MyPlayerEditForm } from './myPlayers/MyPlayerEditForm'
import type { EditSection } from './myPlayers/MyPlayerEditForm'
import { HubProfile } from './myPlayers/HubProfile'
import type { ProfilePage } from './myPlayers/HubProfile'
import { HubAvailability } from './myPlayers/HubAvailability'
import { HubNotifications } from './myPlayers/HubNotifications'
import { HubNotification } from './myPlayers/HubNotification'
import { HubLeaveGuardProvider, useHubLeaveGuardController } from './myPlayers/hubLeaveGuard'
import { HubHome } from './myPlayers/HubHome'
import { HubMenu } from './myPlayers/HubMenu'
import { HubPhoneBarButtons } from './myPlayers/HubPhoneBarButtons'
import { HubPillStrip } from './myPlayers/HubPillStrip'
import { HubPlayerCard } from './myPlayers/HubPlayerCard'
import { HubSoonPanel } from './myPlayers/HubSoonPanel'
import { HubFields } from './myPlayers/HubFields'
import { HubClubInfo } from './myPlayers/HubClubInfo'
import { HubLeague } from './myPlayers/HubLeague'
import { HubLeagues } from './myPlayers/HubLeagues'
import { HubMatch } from './myPlayers/HubMatch'
import { HubMatches } from './myPlayers/HubMatches'
import { HubCalendar } from './myPlayers/HubCalendar'
import { HubGallery } from './myPlayers/HubGallery'
import { HubSocial } from './myPlayers/HubSocial'
import { HubResult } from './myPlayers/HubResult'
import { HubResults } from './myPlayers/HubResults'
import { HubMyStats } from './myPlayers/stats/HubMyStats'
import { HubStatsDrill } from './myPlayers/stats/HubStatsDrill'
import { HubTeamStats } from './myPlayers/stats/HubTeamStats'
import { HubLeaderboards } from './myPlayers/stats/HubLeaderboards'
import { resultsQuery } from './myPlayers/resultsFormat'
import { HubWatchLive } from './myPlayers/HubWatchLive'
import { hubLeaguePath, parseLeagueTab } from './myPlayers/leagueFormat'
import { HubPageHeader } from './myPlayers/HubPageHeader'
import { HUB_NAV, LEGACY_PATH_MOVES, ownEntry, LEGACY_REDIRECTS, PROFILE_SUBVIEWS, defaultChild, hubBack, hubPath, isFollowersEdit, isLegacyAgentView, isParent, isProfileSubView, legacyProfileTarget, resolveRoute, segmentOf, visibleItems } from './myPlayers/hubNav'
import type { HubLayout, HubNavContext, HubNavItem, HubPillCounts } from './myPlayers/hubNav'
import { useProfileSwitch } from '../../hooks/useProfileSwitch'
import { useClubHome } from './myPlayers/useClubHome'
import { forgetProfileChoices } from '../../utils/activeProfile'
import { signOut } from '../../auth/signOut'
import { creamAlpha } from '../../brandTokens'

// docs/specs/121 (builds on 119 3C): the Player Hub, /account/players/:key[/:section[/:item]]. A thin composer: the menu is
// defined once in myPlayers/hubNav.ts; this reads the URL (the only navigation state), picks the layout and renders the
// menu column, the page and the footer's one Back (hubBack, also run by Escape).
//   docs/specs/162: the bare address is Home on every layout; the phone's full menu screen is /menu (reached by the top bar's Menu button);
//   phone (below 600 px): Home or a page, with the menu screen one tap away; a parent opens its default page with a pill row as its sub menu;
//   tablet (600 to 899 px) and desktop: the menu column (220 px or 300 px) beside the page.
// An unknown section or item means Home. Old URLs redirect (LEGACY_REDIRECTS, LegacyDetailsRedirect).

// The old separate details route now lives in the Profile section.
export function LegacyDetailsRedirect() {
  const { key } = useParams<{ key: string }>()
  return <Navigate to={`/account/players/${key}/profile`} replace />
}

export default function MyPlayerPage() {
  // Route params: /:section/:sub is a section and its item (profile/card); /:section/:sub/:leaf adds a Profile sub view (profile/card/edit).
  const { key = '', section: rawSection, sub, leaf, extra } = useParams<{ key: string; section?: string; sub?: string; leaf?: string; extra?: string }>()
  const navigate = useNavigate()
  const [search, setSearch] = useSearchParams()
  const location = useLocation()
  const playerQuery = useMyPlayer(key)
  const player = playerQuery.data
  const polls = useMyPlayerPolls(key)
  const many = (useMyPlayers().data?.length ?? 0) > 1
  const invitations = useMyInvitations()
  const requests = useMyLinkRequests()
  // docs/specs/171: the Following sub item shows only for a person who follows anyone.
  const follows = useMyFollowing().data?.length ?? 0
  const unreadMessages = useMyMessagesSummary(key)
  const theme = useTheme()
  const phone = useMediaQuery(theme.breakpoints.down('sm'), { noSsr: true })
  const layout: HubLayout = phone ? 'phone' : 'wide'
  const [focusId, setFocusId] = useState<string | undefined>()
  const { guard, attempt } = useHubLeaveGuardController()

  const clubHome = useClubHome()
  const hasProfileSwitch = Boolean(useProfileSwitch())
  const ctx = useMemo<HubNavContext>(
    () => ({
      player: player
        ? {
            key: player.key,
            clubId: player.clubId,
            canViewStatsResults: player.canViewStatsResults,
            canViewSchedule: player.canViewSchedule,
            canAnswerAvailability: player.canAnswerAvailability,
            canViewUpdates: player.canViewUpdates,
            canEditProfile: player.canEditProfile,
            canManageAgents: player.canManageAgents,
          }
        : null,
      person: null,
      clubSwitches: {},
      hasClubHome: Boolean(clubHome),
      hasProfileSwitch,
      follows,
    }),
    [player, clubHome, hasProfileSwitch, follows],
  )
  const tree = useMemo(() => visibleItems(ctx), [ctx])
  // docs/specs/145: Account is not in the menu (it moved to the header avatar) but its pages still resolve.
  const routable = useMemo(() => [...tree, ...HUB_NAV.filter((entry) => entry.inMenu === false)], [tree])
  const counts: HubPillCounts = {
    openPolls: polls.data?.length ?? 0,
    invitations: invitations.data?.length ?? 0,
    linkRequests: (requests.data ?? []).filter((request) => request.status === 'PENDING').length,
    unreadMessages: unreadMessages.data?.unreadCount ?? 0,
  }

  const route = resolveRoute(rawSection, sub, routable)
  const section = route.section
  const parentOpen = !route.root && isParent(section)
  // A URL naming an action (sign out, find players) never runs it: that is a click, not a page.
  const named = route.item && !route.item.action ? route.item : undefined
  // A parent opens on its first child that is a page and not Soon, on every layout (a phone shows the pill row above it).
  const pageItem: HubNavItem | undefined = parentOpen ? (named ?? defaultChild(section)) : undefined
  const subView = (section.id === 'profile' && isProfileSubView(sub, leaf)) || isFollowersEdit(rawSection, sub, leaf)
  const phoneMenuScreen = phone && route.root

  // docs/specs/135: a match page (schedule/matches/:matchId[/watch]) goes back to where it was opened from; the league name is in the
  // match read the page itself makes (same cache).
  const matchPage = rawSection === 'schedule' && sub === 'matches' && Boolean(leaf)
  const from = search.get('from') ?? undefined
  const fromLeague = useMyPlayerMatch(key, matchPage && from?.startsWith('league:') ? leaf : undefined).data?.league?.name
  // docs/specs/147: a result page and the My stats drill carry the scope (and, for a result, where it was opened from) so Back restores them.
  const statsDrill = rawSection === 'stats' && sub === 'mine' && leaf === 'innings'
  const resultsScope = rawSection === 'results' || statsDrill ? resultsQuery(search) : undefined
  const origin = rawSection === 'results' ? (search.get('origin') ?? undefined) : undefined
  const back = hubBack({ playerKey: key, layout, many, section: rawSection, item: sub, view: leaf, season: search.get('season') ?? undefined, extra, from, fromLabel: fromLeague, scope: resultsScope, origin, listPage: search.get('page') ?? undefined, listQ: search.get('q') ?? undefined })
  const goBack = () => {
    if (!back) return
    // A Profile sub view with unsaved input asks first (hubLeaveGuard); a clean one leaves at once.
    attempt(() => {
      if (parentOpen && !subView) setFocusId(section.id)
      navigate(back.target)
    })
  }
  // Escape runs the footer's action (Decision 15). Not while a text field has focus (the Field Directory search opts in with
  // data-hub-escape and calls preventDefault when it only clears its text) and not while a Select, Menu or dialog is open.
  const goBackRef = useRef(goBack)
  goBackRef.current = goBack
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]') && !target.closest('[data-hub-escape]')) return
      if (document.querySelector('.MuiModal-root')) return
      goBackRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // The Player Card and Medical pages are gone (the card sits on every page, medical aid is on Contact): both go to Contact.
  if (rawSection === 'profile' && (sub === 'card' || sub === 'medical')) return <Navigate to={`/account/players/${key}/profile/contact${leaf ? `/${leaf}` : ''}`} replace />
  // docs/specs/171: the Followers page moved from Profile to Following.
  if (rawSection === 'profile' && sub === 'followers') return <Navigate to={`/account/players/${key}/following/followers${leaf === 'edit' ? '/edit' : ''}`} replace />
  // Old Profile links (/profile/edit, /profile/hand-over, /profile/agents/hand-over ...) land on the page that now owns them.
  const profileTarget = rawSection === 'profile' ? (!leaf ? legacyProfileTarget(sub) : isLegacyAgentView(sub, leaf) ? legacyProfileTarget(leaf) : undefined) : undefined
  if (profileTarget) return <Navigate to={`/account/players/${key}/${profileTarget}`} replace />
  const legacyTarget = ownEntry(LEGACY_REDIRECTS, `${rawSection}/${sub}`) ?? ownEntry(LEGACY_REDIRECTS, rawSection ?? '')
  if (legacyTarget) return <Navigate to={`/account/players/${key}/${legacyTarget}`} replace />
  // docs/specs/161: the old Availability and Media paths (before 2026-11-29) land on their new homes, keeping the query and hash (#poll-p1).
  const moved = ownEntry(LEGACY_PATH_MOVES, `${rawSection}/${sub}`) ?? ownEntry(LEGACY_PATH_MOVES, rawSection ?? '')
  if (moved && !leaf) return <Navigate to={{ pathname: `/account/players/${key}/${moved}`, search: location.search, hash: location.hash }} replace />
  // docs/specs/162: the bare player URL means Home on every layout; the full menu screen is a phone's /menu, and a wide screen (the menu column is always there) shows Home instead.
  if (!rawSection && key) return <Navigate to={hubPath(key, 'home')} replace />
  if (!phone && rawSection === 'menu' && key) return <Navigate to={hubPath(key, 'home')} replace />

  const select = (item: HubNavItem) => {
    if (item.action === 'signOut') {
      forgetProfileChoices()
      signOut()
    } else if (item.action === 'findPlayers') {
      navigate('/welcome')
    } else if (item.action === 'backToClub') {
      if (clubHome) navigate(clubHome)
    } else if (item.action === 'switchProfile') {
      // Switch profile is the profile chooser page (owner, 2026-11-06), not a pop-up.
      navigate('/choose-profile')
    } else if (isParent(item)) {
      setFocusId(item.children?.[0]?.id)
      navigate(hubPath(key, segmentOf(item)))
    } else if (parentOpen && section.children?.some((child) => child.id === item.id)) {
      navigate(hubPath(key, segmentOf(section), segmentOf(item)))
    } else {
      navigate(hubPath(key, segmentOf(item)))
    }
  }

  // The page ----------------------------------------------------------------------------------------------------------
  const pageLabel = pageItem?.label ?? section.label
  const needsPlayer = (!parentOpen && section.id !== 'home') || section.id === 'profile' || pageItem?.id === 'following.followers'
  let panel
  if (subView && leaf === 'leave') {
    panel = player && <RemoveLinkView player={player} kind="leave" linkId={player.myLinkId} onDone={() => navigate('/account')} />
  } else if (subView && leaf === 'edit' && sub === 'agents') {
    panel = player && (
      <EditAgentsView
        player={player}
        mode={search.get('mode') === 'handover' ? 'HANDOVER' : 'ADD'}
        onModeChange={(next) => setSearch({ mode: next === 'HANDOVER' ? 'handover' : 'add' }, { replace: true })}
      />
    )
  } else if (subView && leaf === 'edit' && sub === 'followers') {
    panel = player && <EditFollowersView player={player} />
  } else if (subView) {
    const cardEdit = leaf === 'edit-card'
    panel = player && (
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
        <HubPageHeader title={cardEdit ? 'Edit photo and date of birth' : `Edit ${section.children?.find((child) => segmentOf(child) === sub)?.label.toLowerCase()}`} />
        <MyPlayerEditForm key={`${player.key}-${leaf}-${sub}`} player={player} dark section={cardEdit ? 'photo' : (sub as EditSection)} onDone={() => navigate(hubPath(key, 'profile', sub))} />
      </Box>
    )
  } else if (section.id === 'home') {
    // docs/specs/162: Home reads its own data; the key re-points it (and its last visit) when the header switches player.
    panel = <HubHome key={key} playerKey={key} />
  } else if (pageItem?.id === 'polls.availability') {
    panel = (
      player && <HubAvailability playerKey={player.key} playerName={player.firstName} />
    )
  } else if (pageItem?.id === 'notifications.recent' || pageItem?.id === 'notifications.history') {
    // docs/specs/161: a leaf under Recent or History is one message (its id), opened from the list.
    panel = leaf ? <HubNotification playerKey={key} messageId={leaf} /> : <HubNotifications playerKey={key} scope={pageItem.id === 'notifications.history' ? 'history' : 'recent'} />
  } else if (pageItem?.id === 'following.following') {
    // The list of followed players inside the Hub; opening one goes to the key-less page and carries this address as its way back.
    panel = <FollowingList returnTo={hubPath(key, 'following', 'following')} />
  } else if (pageItem?.id === 'following.followers') {
    panel = player && <HubProfile player={player} page="followers" />
  } else if (section.id === 'profile' && pageItem) {
    panel = player && <HubProfile player={player} page={segmentOf(pageItem) as ProfilePage} />
  } else if (pageItem?.id === 'club.info') {
    panel = <HubClubInfo playerKey={player?.key} />
  } else if (pageItem?.id === 'club.gallery') {
    panel = <HubGallery playerKey={player?.key} />
  } else if (pageItem?.id === 'club.social') {
    panel = <HubSocial playerKey={player?.key} />
  } else if (pageItem?.id === 'club.fields') {
    panel = <HubFields playerKey={player?.key} />
  } else if (pageItem?.id === 'schedule.leagues') {
    const season = search.get('season') ?? undefined
    panel = leaf ? (
      <HubLeague
        playerKey={key}
        leagueId={leaf}
        seasonId={season}
        clubId={player?.clubId ?? ''}
        clubName={player?.clubName ?? null}
        tab={parseLeagueTab(search.get('tab'))}
        onTab={(tab) => navigate(hubLeaguePath(key, leaf, { season, tab }), { replace: true })}
      />
    ) : (
      <HubLeagues
        playerKey={key}
        seasonId={season}
        onSeasonChange={(next) => navigate(hubLeaguePath(key, undefined, { season: next }), { replace: true })}
        onOpen={(leagueId, seasonId) => navigate(hubLeaguePath(key, leagueId, { season: seasonId }))}
      />
    )
  } else if (pageItem?.id === 'schedule.calendar') {
    panel = <HubCalendar playerKey={key} playerName={player?.firstName ?? 'this player'} />
  } else if (pageItem?.id === 'schedule.matches') {
    panel = !leaf ? (
      <HubMatches playerKey={key} playerName={player?.firstName ?? 'this player'} />
    ) : extra === 'watch' ? (
      <HubWatchLive playerKey={key} matchId={leaf} onBack={back ? goBack : undefined} backLabel={back?.label} />
    ) : (
      <HubMatch playerKey={key} matchId={leaf} from={from} onAnswerAvailability={() => navigate(hubPath(key, 'polls', 'availability'))} />
    )
  } else if (section.id === 'results') {
    panel = sub ? <HubResult playerKey={key} matchId={sub} /> : <HubResults playerKey={key} />
  } else if (pageItem?.id === 'stats.mine') {
    panel = statsDrill ? <HubStatsDrill playerKey={key} /> : <HubMyStats playerKey={key} />
  } else if (pageItem?.id === 'stats.teams') {
    panel = <HubTeamStats playerKey={key} />
  } else if (pageItem?.id === 'stats.boards') {
    panel = <HubLeaderboards playerKey={key} />
  } else if (pageItem?.id === 'account.invitations') {
    panel = (
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
        <HubPageHeader title="Invitations" />
        <InvitationsList />
      </Box>
    )
  } else if (pageItem?.id === 'account.requests') {
    panel = (
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
        <HubPageHeader title="Link requests" />
        <MyLinkRequests dark />
      </Box>
    )
  } else if (pageItem) {
    panel = <HubSoonPanel title={pageItem.label} copy={pageItem.soonCopy} />
  }

  // The menu ----------------------------------------------------------------------------------------------------------
  const listItems = phone || !parentOpen ? tree : (section.children ?? [])
  const selectedId = phone ? undefined : parentOpen ? pageItem?.id : section.id
  const card = player ? <HubPlayerCard player={player} /> : <Skeleton variant="rounded" height={104} sx={{ m: 2, bgcolor: creamAlpha(0.12) }} />
  const menu = subView ? undefined : phone && !phoneMenuScreen ? undefined : (
    <>
      {/* On Profile pages the page shows its own card, so the menu column starts with the list (wide and tablet). */}
      {(phone ? route.root : section.id !== 'profile' || route.root) && card}
      <HubMenu items={listItems} selectedId={selectedId} counts={counts} onSelect={select} levelKey={parentOpen && !phone ? section.id : 'root'} focusId={focusId} />
    </>
  )

  // docs/specs/145 decision 15: the band is the page's header. Pages draw it with HubPageHeader; this is the fallback for a page that
  // does not (a league, a match, a result), and the phone's main menu screen, which shows the menu rather than a page.
  const title = subView && leaf ? PROFILE_SUBVIEWS[leaf] : phoneMenuScreen ? 'Menu' : pageLabel

  const footer = back ? <HubFooterButton onClick={goBack}>{back.label}</HubFooterButton> : undefined

  return (
    <HubLeaveGuardProvider value={guard}>
    <HubFrame
      fill
      dense={section.id === 'stats'}
      title={title}
      stickyTop={phone && parentOpen && !subView && (section.children?.length ?? 0) > 1 ? <HubPillStrip label={`${section.label} pages`} items={section.children ?? []} selectedId={pageItem?.id} onSelect={select} /> : undefined}
      menu={menu}
      hideContent={phoneMenuScreen}
      footer={footer}
      barButtons={<HubPhoneBarButtons playerKey={key} hasBack={Boolean(back)} onHome={section.id === 'home'} onMenuScreen={phoneMenuScreen} go={(to) => attempt(() => navigate(to))} />}
      testId="my-player-page"
    >
      {playerQuery.isError && <Alert severity="error">We could not load this player. Please try again.</Alert>}
      {!player && !playerQuery.isError && (needsPlayer || subView) && <Skeleton variant="rounded" height={112} sx={{ bgcolor: creamAlpha(0.12) }} />}
      {panel}
    </HubFrame>
    </HubLeaveGuardProvider>
  )
}
