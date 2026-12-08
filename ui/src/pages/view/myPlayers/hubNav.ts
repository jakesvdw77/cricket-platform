// docs/specs/121-player-hub-menu-and-fields.md: the one source for the Player Hub's menu, in the shape of
// components/ManagerShell/managerNav.ts. The menu, the routes, the footer Back and the Escape key all read it, so a Hub
// item is added in this list and nowhere else. At most eight top-level items (nine while the conditional Following item shows) and two levels (a unit test pins both).
// Ids, labels and order are binding on routes, tests and copy. Owner, 2026-11-29 (docs/specs/161): the top level is Polls, Schedule,
// Results, Stats, Notifications, Club, Profile; docs/specs/162 (owner, 2026-11-29) puts Home first (a leaf, no pill, the default page), eight items, and adds the route-only `menu` (the phone's full menu screen); Polls holds Availability (more poll types later), Media is gone and its Gallery and
// Social Media sit in Club after Club info, and Notifications is a group, Recent (with the unread pill) and History.

import { hubLeaguePath } from './leagueFormat'
import { matchPath, parseFrom } from './matchFormat'
import { listPath } from './notificationPath'

export type HubPillSource = 'openPolls' | 'invitations' | 'linkRequests' | 'unreadMessages'

export interface HubPillCounts {
  openPolls: number
  invitations: number
  linkRequests: number
  unreadMessages: number
}

// What `visibleWhen` can read. `clubSwitches` is keyed by switch id; empty for now (Decision 13).
export interface HubNavContext {
  // docs/specs/171: the area switches of the held player. Absent means on (a context built without them shows every area).
  player: { key: string; clubId?: string; canViewStatsResults?: boolean; canViewSchedule?: boolean; canAnswerAvailability?: boolean; canViewUpdates?: boolean; canEditProfile?: boolean; canManageAgents?: boolean } | null
  person: { name?: string } | null
  clubSwitches: Record<string, boolean>
  // Account rows that only some people have: a manager's way back to the club, and a second profile to switch to.
  hasClubHome?: boolean
  hasProfileSwitch?: boolean
  // docs/specs/171: how many players this person follows (0 or absent: the Following sub item is hidden).
  follows?: number
}

export interface HubNavItem {
  id: string
  label: string
  children?: HubNavItem[]
  // Where the row's pill comes from; a parent's pill bubbles up from its children (bubblePill).
  pill?: HubPillSource
  // Locked: dashed "Soon" pill and a dashed "Coming soon" panel.
  soon?: boolean
  soonCopy?: string
  // Not a page (Decision 11): signOut signs out, findPlayers goes to /welcome.
  action?: 'signOut' | 'findPlayers' | 'switchProfile' | 'backToClub'
  // docs/specs/145: false keeps an item out of the menu while its pages still resolve (unused now: Account is back in the menu as the last row, owner 2026-11-06).
  inMenu?: false
  // The only gate: no function means visible. Combines what linked accounts may see with a club switch.
  visibleWhen?: (ctx: HubNavContext) => boolean
}

// docs/specs/171: a switched-off area is hidden, not locked. A route to a hidden id falls back to Home through resolveRoute.
const areaOn = (flag: 'canViewStatsResults' | 'canViewSchedule' | 'canAnswerAvailability' | 'canViewUpdates') => (ctx: HubNavContext) => ctx.player?.[flag] !== false

export const HUB_NAV: HubNavItem[] = [
  // docs/specs/162: Home is the Hub's default page; its cards carry the attention, so the row has no pill.
  { id: 'home', label: 'Home' },
  {
    id: 'polls',
    label: 'Polls',
    visibleWhen: areaOn('canAnswerAvailability'),
    // The open-polls pill sits on the child and bubbles up to Polls (bubblePill). Room for more poll types later.
    children: [{ id: 'polls.availability', label: 'Availability', pill: 'openPolls' }],
  },
  {
    id: 'schedule',
    label: 'Schedule',
    visibleWhen: areaOn('canViewSchedule'),
    children: [
      // docs/specs/135: live now (Live Now, Upcoming, Recent), no longer a Soon item.
      { id: 'schedule.matches', label: 'Matches' },
      { id: 'schedule.leagues', label: 'Leagues' },
      // Owner, 2026-11-12: a month calendar of every match replaces the Team sheets placeholder (not wanted).
      { id: 'schedule.calendar', label: 'Calendar' },
    ],
  },
  // docs/specs/145: Results is a leaf. Owner, 2026-11-12: the order is chronological, Availability, Schedule, Results, Stats.
  { id: 'results', label: 'Results', visibleWhen: areaOn('canViewStatsResults') },
  {
    id: 'stats',
    label: 'Stats',
    visibleWhen: areaOn('canViewStatsResults'),
    children: [
      // docs/specs/147: My stats, Team stats and Leaderboards are live. Leaderboards is always visible (the owner's amendment: no club switch yet).
      { id: 'stats.mine', label: 'Player Stats' },
      { id: 'stats.teams', label: 'Team Stats' },
      { id: 'stats.boards', label: 'Leaderboards' },
    ],
  },
  {
    id: 'notifications',
    label: 'Notifications',
    visibleWhen: areaOn('canViewUpdates'),
    // docs/specs/161: Notifications is a group that opens on Recent. The unread pill sits on Recent and bubbles up to Notifications.
    children: [
      { id: 'notifications.recent', label: 'Recent', pill: 'unreadMessages' },
      { id: 'notifications.history', label: 'History' },
    ],
  },
  {
    id: 'club',
    label: 'Club',
    children: [
      { id: 'club.info', label: 'Club info' },
      // docs/specs/157: the club photo gallery is live (moved here from Media, 2026-11-29).
      { id: 'club.gallery', label: 'Gallery' },
      // The club's social pages as link cards (nothing embedded: embeds are blocked by many browsers and ad blockers).
      { id: 'club.social', label: 'Social Media' },
      // Club info and Field Directory are live; Club opens on the first, Club info.
      { id: 'club.fields', label: 'Field Directory' },
      // Owner, 2026-12-08: the "Coming soon" entries are hidden until they are built (nothing in the menu, the guides or the videos refers to
      // them). Remove `visibleWhen` to show them again.
      { id: 'club.bookings', label: 'Bookings', soon: true, soonCopy: 'Nets and facility bookings.', visibleWhen: () => false },
      { id: 'club.services', label: 'Other Services', soon: true, soonCopy: 'Other services the club offers, once the club adds them.', visibleWhen: () => false },
    ],
  },
  {
    id: 'following',
    label: 'Following',
    // docs/specs/171 (owner, 2026-12-07): Following is a main item with two sub items, each shown only when it applies; the parent hides when both are hidden.
    children: [
      // The players this person follows, as an in-Hub panel (FollowingList). Always shown (owner, 2026-12-07): with no follows it explains how to start.
      { id: 'following.following', label: 'Following' },
      // The people following THIS player, for the main contact and an adult player only (whoever may manage contacts).
      { id: 'following.followers', label: 'Followers', visibleWhen: (ctx) => ctx.player?.canManageAgents === true },
    ],
  },
  {
    id: 'profile',
    label: 'Profile',
    children: [
      { id: 'profile.contact', label: 'Details' },
      { id: 'profile.cricket', label: 'Cricket Skills' },
      { id: 'profile.agents', label: 'Access' },
    ],
  },
  // docs/specs/162: the phone's full menu screen, /account/players/:key/menu (the bare address is Home now). Route-only: never a row of itself.
  { id: 'menu', label: 'Menu', inMenu: false },
  {
    id: 'account',
    label: 'Account',
    // Route-only: Account is the page-corner link on every screen, not a Hub menu item (owner, 2026-11-06).
    inMenu: false,
    children: [
      { id: 'account.invitations', label: 'Invitations', pill: 'invitations' },
      { id: 'account.requests', label: 'Link requests', pill: 'linkRequests' },
      { id: 'account.find', label: 'Link more players', action: 'findPlayers' },
      { id: 'account.switch', label: 'Switch profile', action: 'switchProfile', visibleWhen: (ctx) => Boolean(ctx.hasProfileSwitch) },
      { id: 'account.club', label: 'Back to club', action: 'backToClub', visibleWhen: (ctx) => Boolean(ctx.hasClubHome) },
      { id: 'account.signout', label: 'Sign out', action: 'signOut' },
    ],
  },
]

// The Profile sub views and their titles. `edit` lives under a page (profile/contact/edit, also cricket); `edit-card` is the player card's photo and date of birth, from any page;
// the agent views live under Agents (profile/agents/hand-over and the rest).
export const PROFILE_SUBVIEWS: Record<string, string> = {
  edit: 'Edit Profile',
  'edit-card': 'Edit Photo and Date of Birth',
  leave: 'Leave',
}
export const PROFILE_EDIT_PAGES = ['contact', 'cricket']
export const PROFILE_PAGES = [...PROFILE_EDIT_PAGES, 'agents']

// docs/specs/171: the Followers page's own edit view (the invite sheet) is following/followers/edit.
export const isFollowersEdit = (section: string | undefined, item: string | undefined, view: string | undefined): boolean => section === 'following' && item === 'followers' && view === 'edit'

// True when `view` is a real Profile sub view of the page `item`.
export function isProfileSubView(item: string | undefined, view: string | undefined): boolean {
  if (!view || !(view in PROFILE_SUBVIEWS) || !item) return false
  // The Agents page's own edit is profile/agents/edit (add or hand over, pending invitations).
  if (view === 'edit') return PROFILE_EDIT_PAGES.includes(item) || item === 'agents'
  // The card's own edit (photo and date of birth) opens from any Profile page and returns to it.
  if (view === 'edit-card') return PROFILE_PAGES.includes(item)
  return item === 'agents'
}

// profile/agents/hand-over, add-agent and cancel-invite are old links: they redirect to the Agents edit view.
export const isLegacyAgentView = (item: string | undefined, view: string | undefined): boolean => item === 'agents' && LEGACY_AGENT_VIEWS.includes(view ?? '')

// Old Profile deep links (/profile/edit, /profile/hand-over ...) land on the page that now owns them.
const LEGACY_AGENT_VIEWS = ['hand-over', 'add-agent', 'cancel-invite']
export function legacyProfileTarget(view: string | undefined): string | undefined {
  if (!view || !(view in PROFILE_SUBVIEWS || LEGACY_AGENT_VIEWS.includes(view))) return undefined
  if (view === 'edit') return 'profile/contact/edit'
  if (view === 'hand-over') return 'profile/agents/edit?mode=handover'
  if (view === 'add-agent') return 'profile/agents/edit?mode=add'
  if (view === 'cancel-invite') return 'profile/agents/edit'
  return view === 'edit-card' ? undefined : `profile/agents/${view}`
}

// Old URLs that still land somewhere sensible (Decision 14). `/stats` is not here: Stats is now a section of its own, and
// on desktop and tablet it opens on Player Stats (its first child) by itself; on a phone it opens on Player Stats with the pill row.
// `/account/invitations` stays a real route (App.tsx).
export const LEGACY_REDIRECTS: Record<string, string> = {
  requests: 'account/requests',
  matches: 'schedule/matches',
  // docs/specs/145: Schedule > Results became the Results main item.
  'schedule/results': 'results',
}

// docs/specs/161: the pre-2026-11-29 Hub paths (Availability top level, Media section). Matched on `section` or `section/sub`; the
// page keeps the query string and hash when it redirects (a `#poll-p1` link still lands on the poll).
// The value for `key` only when the map has it itself: a section taken from the URL such as `constructor` or `toString` must never reach Object.prototype.
export function ownEntry(map: Record<string, string>, key: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : undefined
}

export const LEGACY_PATH_MOVES: Record<string, string> = {
  availability: 'polls/availability',
  media: 'club/gallery',
  'media/gallery': 'club/gallery',
  'media/social': 'club/social',
}

// The part of an id after the dot: the URL segment (`club.fields` is `club/fields`).
export const segmentOf = (item: HubNavItem): string => item.id.split('.').pop() ?? item.id

export const isParent = (item: HubNavItem): boolean => Boolean(item.children)

// The visible tree (a route-only item, `inMenu: false`, is not in it): an item with a false `visibleWhen` is dropped, and so is a parent whose children are all dropped.
export function visibleItems(ctx: HubNavContext, items: HubNavItem[] = HUB_NAV): HubNavItem[] {
  const result: HubNavItem[] = []
  for (const item of items) {
    if (item.inMenu === false) continue
    if (item.visibleWhen && !item.visibleWhen(ctx)) continue
    if (item.children) {
      const children = visibleItems(ctx, item.children)
      if (children.length === 0) continue
      result.push({ ...item, children })
    } else {
      result.push(item)
    }
  }
  return result
}

// What a parent opens on where the menu column stays visible: its first child that is a page and not a Soon item, else
// its first child (Decision 16). Club gives Field Directory, Account gives Invitations, Schedule gives Matches.
export function defaultChild(item: HubNavItem): HubNavItem | undefined {
  const children = item.children ?? []
  return children.find((child) => !child.soon && !child.action) ?? children[0]
}

export interface ResolvedRoute {
  // True on the phone's full menu screen (/menu, docs/specs/162); the bare address is Home and never reaches here as a root.
  root: boolean
  section: HubNavItem
  // The chosen child of a parent section, when the URL names a real one.
  item?: HubNavItem
}

// An unknown section or item means Home (docs/specs/162; it was Polls) (a known section with an unknown item is just that section).
export function resolveRoute(section: string | undefined, item: string | undefined, items: HubNavItem[] = HUB_NAV): ResolvedRoute {
  const fallback = items.find((entry) => entry.id === 'home') ?? items[0]
  if (!section) return { root: false, section: fallback }
  const found = items.find((entry) => segmentOf(entry) === section)
  if (!found) return { root: false, section: fallback }
  // The route-only menu item is the root: the phone's full menu screen.
  if (found.id === 'menu') return { root: true, section: found }
  const child = found.children?.find((entry) => segmentOf(entry) === item)
  return { root: false, section: found, item: child }
}

export const hubPath = (playerKey: string, section?: string, item?: string): string =>
  ['/account/players', playerKey, section, item].filter(Boolean).join('/')

// The pill on a row: a leaf with its own source shows it ("3 open", or the plain count); a parent shows one "N new" from
// the sum of its children's counts, or nothing when none has one. Zero counts show nothing.
export function bubblePill(item: HubNavItem, counts: HubPillCounts): string | null {
  if (item.children) {
    const total = item.children.reduce((sum, child) => sum + (child.pill ? counts[child.pill] : 0), 0)
    return total > 0 ? `${total} new` : null
  }
  if (!item.pill) return null
  const count = counts[item.pill]
  if (count <= 0) return null
  if (item.pill === 'openPolls') return `${count} open`
  return item.pill === 'unreadMessages' ? `${count} unread` : `${count}`
}

export type HubLayout = 'phone' | 'wide'

export interface HubBackState {
  playerKey: string
  // phone is below 600 px; wide is tablet and desktop, where the menu column stays visible.
  layout: HubLayout
  // More than one player: the picker exists, so the main menu has a Back to players.
  many: boolean
  // The URL's section, item and sub segments.
  section?: string
  item?: string
  // The segment after the item: a Profile sub view (edit, hand-over ...), or a league id under Schedule > Leagues.
  view?: string
  // The season the league page was opened from (docs/specs/123); the Back to Leagues target keeps it.
  season?: string
  // docs/specs/135: a segment after the match id (`watch`), the `from` parameter of a match page and the league name for its label.
  extra?: string
  from?: string
  fromLabel?: string
  // docs/specs/145: the Results scope (season, team, league) as a query string without the "?", carried by a result page so Back restores it.
  // docs/specs/147: the same for a My stats page's match drill.
  scope?: string
  // docs/specs/147: where a result page was opened from (`stats`: a My stats card, dot or drill row; `team-stats`: a Team stats card); its Back returns there.
  origin?: string
  // docs/specs/161: the Notifications list's page (1-based, as in the address) and History search a message page was opened from; Back restores them.
  listPage?: string
  listQ?: string
}

export interface HubBackAction {
  label: string
  target: string
}

// The footer's one Back (Decision 15); Escape runs the same action. Null means no Back control at all.
export function hubBack(state: HubBackState): HubBackAction | null {
  const { playerKey, layout, many, section, item, view, season, extra, from, fromLabel, scope, origin, listPage, listQ } = state
  const route = resolveRoute(section, item)
  // docs/specs/162: a page opened from a Home card goes back to Home on every layout (before the match and result rules, which read their own
  // `from` and `origin`). Home itself and the menu screen are never opened from a card, and the Watch Live page
  // (opened from the match page, which carries the same `from`) still goes back to the match.
  if (from === 'home' && extra !== 'watch' && route.section.id !== 'home' && route.section.id !== 'menu') return { label: 'Back to Home', target: hubPath(playerKey, 'home') }
  // docs/specs/135: the match page goes back to where it was opened from, the Watch Live page back to the match, on every layout.
  if (route.section.id === 'schedule' && item === 'matches' && view) {
    if (extra === 'watch') return { label: 'Back to Match', target: matchPath(playerKey, view, from) }
    const origin = parseFrom(from)
    if (origin.kind === 'league') {
      const word = origin.tab === 'results' ? 'results' : 'schedule'
      return { label: `Back to ${fromLabel ?? 'League'} ${word}`, target: hubLeaguePath(playerKey, origin.leagueId, { tab: origin.tab }) }
    }
    // The Matches list keeps its pill in the URL (`?tab=`), so Back returns to the same one.
    return { label: 'Back to Matches', target: `${hubPath(playerKey, 'schedule', 'matches')}${origin.kind === 'matches' && origin.tab ? `?tab=${origin.tab}` : ''}` }
  }
  // docs/specs/147: a result page opened from My stats, and the My stats match drill (stats/mine/innings), go back to Player Stats with the same scope.
  if ((route.section.id === 'results' && item && origin === 'stats') || (route.section.id === 'stats' && item === 'mine' && view === 'innings')) {
    return { label: 'Back to Player Stats', target: `${hubPath(playerKey, 'stats', 'mine')}${scope ? `?${scope}` : ''}` }
  }
  // docs/specs/147: a result page opened from Team stats goes back to Team Stats with the same scope.
  if (route.section.id === 'results' && item && origin === 'team-stats') {
    return { label: 'Back to Team Stats', target: `${hubPath(playerKey, 'stats', 'teams')}${scope ? `?${scope}` : ''}` }
  }
  // docs/specs/145: a Hub result page (results/:matchId) goes back to the Results list with the same Season, Team and League.
  if (route.section.id === 'results' && item) {
    return { label: 'Back to Results', target: `${hubPath(playerKey, 'results')}${scope ? `?${scope}` : ''}` }
  }
  // docs/specs/161: a message page (notifications/<scope>/<messageId>) goes back to its list with the same page and search, on every layout.
  if (route.section.id === 'notifications' && (item === 'recent' || item === 'history') && view) {
    return { label: item === 'history' ? 'Back to History' : 'Back to Recent', target: listPath(playerKey, item, listPage, item === 'history' ? listQ : undefined) }
  }
  // docs/specs/171: the invite sheet goes back to the Followers page.
  if (isFollowersEdit(section, item, view)) return { label: 'Back to Followers', target: hubPath(playerKey, 'following', 'followers') }
  if (route.section.id === 'profile' && isProfileSubView(item, view)) {
    return { label: 'Back to Profile', target: hubPath(playerKey, 'profile', item) }
  }
  // docs/specs/123: a league page goes back to the list for the same season, on every layout; the list itself falls through to the
  // usual rules (a phone: Back to menu, as every other Schedule child).
  if (route.section.id === 'schedule' && item === 'leagues') {
    if (view) return { label: 'Back to Leagues', target: `${hubPath(playerKey, 'schedule', 'leagues')}${season ? `?season=${encodeURIComponent(season)}` : ''}` }
  }
  const toPlayers = many ? { label: 'Back to players', target: '/account' } : null
  if (layout === 'phone') {
    // docs/specs/162: the full menu screen has no Back (its top bar shows the Home button); Home itself goes up to the players picker when
    // there is one. Every other page, parent or leaf, goes back to the menu (the sub menu is a pill row on the page itself).
    if (route.root) return null
    if (route.section.id === 'home') return toPlayers
    return { label: 'Back to menu', target: hubPath(playerKey, 'menu') }
  }
  // Tablet and desktop: while a sub menu is open the footer goes up to the main menu (the column swaps back to the main list, here with Home
  // beside it, docs/specs/162: Home is the landing page and a leaf); with the main menu showing it goes to the picker.
  if (!route.root && isParent(route.section)) return { label: 'Back to menu', target: hubPath(playerKey, 'home') }
  return toPlayers
}
