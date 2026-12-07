import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Box, Skeleton, Typography, useMediaQuery, useTheme } from '@mui/material'
import { Button } from '../../../components/Button'
import { creamAlpha } from '../../../brandTokens'
import { activateSession, useMyInvitations, useMyLinkRequests } from '../../../api/meApi'
import { useMyPlayerResults } from '../../../api/meResultsApi'
import { useMyMessages, useMyMessagesSummary } from '../../../api/myMessageApi'
import { useMyPlayer, useMyPlayerMatches, useMyPlayerPolls } from '../../../api/myPlayersApi'
import { useMyFollowing } from '../../../api/followingApi'
import { useScorerMatches } from '../../../api/scorerApi'
import { useTeamManagerMatches } from '../../../api/teamManagerApi'
import { HubPageHeader } from './HubPageHeader'
import { HubPlayerCard } from './HubPlayerCard'
import { HomeCard, HomeCardHeading } from './homeCards/HomeCard'
import { homeCardSx } from './homeCards/homeCardStyle'
import { buildHomeCards } from './homeCards/buildHomeCards'
import { HOME_KICKERS } from './homeCards/homeTypes'
import type { AccountPendingData, HomeCardKind, HomeInput, HomeSource, NotificationsData } from './homeCards/homeTypes'
import { readLastVisit, writeLastVisit } from './homeLastVisit'
import { HUB } from './hubStyle'
import { DEFAULT_SCOPE, POLLS_STALE_MS, RESULTS_STALE_MS } from './useTickerData'
import { useNow } from './useNow'

// docs/specs/162 (Player Hub Home): the Hub's default page. Attention cards first (Polls, Notifications, Invitations), then Next Match, Selected and
// Latest Result, each one link to the page it summarises. Composed in the browser from reads the Hub already makes, with the ticker's own hook
// options so the React Query cache is shared (nothing is fetched twice). Each card owns its loading and failed state: one failing read never
// becomes a page error. The card logic is pure (homeCards/buildHomeCards.ts); this file only reads and lays out.

// A read as a card sees it: data wins (a failed refetch keeps the cached card), then a failure, else still loading.
function sourceOf<T>(query: { data: T | undefined; isError: boolean }): HomeSource<T> {
  if (query.data !== undefined) return { state: 'ready', data: query.data }
  return { state: query.isError ? 'error' : 'pending' }
}

const gridSx = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(max(250px, calc((100% - 24px) / 3)), 1fr))', gap: '12px', minWidth: 0 } as const

export function HubHome({ playerKey }: { playerKey: string }) {
  const theme = useTheme()
  const phone = useMediaQuery(theme.breakpoints.down('sm'), { noSsr: true })
  const player = useMyPlayer(playerKey).data
  const now = useNow()

  // The "since" anchor for "N new": read once when Home opens and held for the whole visit, then written (now) when Home closes or the page is hidden.
  const [anchor] = useState(() => readLastVisit(playerKey))
  useEffect(() => {
    const write = () => writeLastVisit(playerKey)
    window.addEventListener('pagehide', write)
    return () => {
      window.removeEventListener('pagehide', write)
      write()
    }
  }, [playerKey])

  // The ticker's hook options and query keys (useTickerData.ts), so the cache is shared.
  // docs/specs/171: an area the main contact has switched off is not read (the server refuses it) and its cards are simply absent.
  const canPolls = player?.canAnswerAvailability !== false
  const canSchedule = player?.canViewSchedule !== false
  const canResults = player?.canViewStatsResults !== false
  const canUpdates = player?.canViewUpdates !== false
  const matches = useMyPlayerMatches(playerKey, { enabled: canSchedule })
  const polls = useMyPlayerPolls(playerKey, { enabled: canPolls, staleTime: POLLS_STALE_MS })
  const results = useMyPlayerResults(playerKey, DEFAULT_SCOPE, canResults, RESULTS_STALE_MS)
  const summary = useMyMessagesSummary(canUpdates ? playerKey : undefined)
  const unread = summary.data?.unreadCount ?? 0
  // The Recent list is always read (a cheap page of 5) but only used while something is unread.
  const recent = useMyMessages(canUpdates ? playerKey : undefined, { scope: 'recent', page: 0, size: 5 })
  const invitations = useMyInvitations()
  const requests = useMyLinkRequests()
  // docs/specs/171: the Following card; a pending or failed read shows nothing.
  const following = useMyFollowing()

  // docs/specs/164: read only for a person who holds a team manager assignment (the same cached access read the rest of the Hub uses).
  const access = useQuery({ queryKey: ['me', 'activate'], queryFn: activateSession, retry: false }).data
  const managed = useTeamManagerMatches({ enabled: Boolean(access?.teamManager?.active) })
  // docs/specs/165: the same for a Match Scorer.
  const scored = useScorerMatches({ enabled: Boolean(access?.scorer?.active) })

  const resultRows = results.data?.pages[0]?.rows

  let notifications: HomeSource<NotificationsData>
  if (summary.data === undefined) notifications = { state: summary.isError ? 'error' : 'pending' }
  else if (unread === 0) notifications = { state: 'ready', data: { unreadCount: 0, recent: [] } }
  else if (recent.data) notifications = { state: 'ready', data: { unreadCount: unread, recent: recent.data.content } }
  else notifications = { state: recent.isError ? 'error' : 'pending' }

  let account: HomeSource<AccountPendingData>
  if (invitations.data !== undefined && requests.data !== undefined) {
    account = { state: 'ready', data: { invitations: invitations.data.length, requests: requests.data.filter((request) => request.status === 'PENDING').length } }
  } else account = { state: invitations.isError || requests.isError ? 'error' : 'pending' }

  const input: HomeInput = {
    playerKey,
    firstName: player?.firstName ?? 'This player',
    now,
    anchor,
    polls: canPolls ? sourceOf(polls) : { state: 'ready', data: [] },
    notifications: canUpdates ? notifications : { state: 'ready', data: { unreadCount: 0, recent: [] } },
    account,
    matches: canSchedule ? sourceOf(matches) : { state: 'ready', data: { live: [], upcoming: [], recent: [] } },
    results: !canResults ? { state: 'ready', data: [] } : resultRows !== undefined ? { state: 'ready', data: resultRows } : { state: results.isError ? 'error' : 'pending' },
    // A failed or loading manager read never shows a card to everyone else: only a ready, non-empty read does.
    teamManager: managed.data !== undefined ? { state: 'ready', data: managed.data } : undefined,
    scorer: scored.data !== undefined ? { state: 'ready', data: scored.data } : undefined,
    follows: following.data !== undefined ? { state: 'ready', data: following.data.length } : undefined,
  }

  const home = buildHomeCards(input)

  const retry: Record<HomeCardKind, () => void> = {
    polls: () => void polls.refetch(),
    notifications: () => {
      void summary.refetch()
      void recent.refetch()
    },
    invitations: () => {
      void invitations.refetch()
      void requests.refetch()
    },
    nextMatch: () => void matches.refetch(),
    selected: () => void matches.refetch(),
    latestResult: () => void results.refetch(),
    teamManager: () => void managed.refetch(),
    scorer: () => void scored.refetch(),
    following: () => void following.refetch(),
  }

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
      <HubPageHeader title="Home" />
      {/* The phone has no menu column header, so the player's name and club open the page; a wide screen already shows them in the menu column. */}
      {phone && player && <HubPlayerCard player={player} />}
      {home.caughtUp && (
        <Typography data-testid="home-caught-up" sx={{ color: HUB.muted, fontSize: 15 }}>
          All caught up
        </Typography>
      )}
      {home.empty ? (
        <Box data-testid="home-empty" sx={{ border: 1, borderStyle: 'dashed', borderColor: HUB.line, borderRadius: '4px', p: 2, color: HUB.muted }}>
          <Typography sx={{ fontWeight: 700, color: HUB.cream }}>Nothing to show yet</Typography>
          <Typography sx={{ fontSize: 14 }}>Polls, matches and results will appear here.</Typography>
        </Box>
      ) : (
        <Box sx={gridSx}>
          {home.slots.map((slot) => {
            if (slot.state === 'ready' && slot.card) return <HomeCard key={slot.id} card={slot.card} />
            if (slot.state === 'pending') {
              return (
                <Box key={slot.id} aria-busy="true" data-testid={`home-card-${slot.id}-loading`} sx={homeCardSx(slot.tone === 'attention')}>
                  <HomeCardHeading kicker={HOME_KICKERS[slot.id]} />
                  <Skeleton variant="text" sx={{ bgcolor: creamAlpha(0.12), fontSize: 26 }} />
                </Box>
              )
            }
            return (
              <Box key={slot.id} data-testid={`home-card-${slot.id}-error`} sx={homeCardSx(slot.tone === 'attention')}>
                <HomeCardHeading kicker={HOME_KICKERS[slot.id]} />
                <Typography sx={{ fontSize: 14, color: HUB.muted }}>Could not load</Typography>
                <Button size="compact" variant="secondary" onClick={retry[slot.id]} sx={{ alignSelf: 'flex-start' }}>
                  Retry
                </Button>
              </Box>
            )
          })}
        </Box>
      )}
    </Box>
  )
}
