import { describe, expect, it } from 'vitest'
import { HUB_NAV, LEGACY_REDIRECTS, bubblePill, defaultChild, hubPath, ownEntry, resolveRoute, visibleItems } from './hubNav'
import type { HubNavContext, HubNavItem, HubPillCounts } from './hubNav'

// docs/specs/121: the menu table is binding on routes, tests and copy.
const none: HubPillCounts = { openPolls: 0, invitations: 0, linkRequests: 0, unreadMessages: 0 }
const ctx: HubNavContext = { player: { key: 'k1', clubId: 'c1' }, person: null, clubSwitches: {} }
const byId = (id: string) => HUB_NAV.find((item) => item.id === id) as HubNavItem
const childLabels = (id: string) => byId(id).children?.map((child) => child.label)

describe('HUB_NAV', () => {
  it('has the eight main items plus the conditional Following, in order (Home first, docs/specs/162; Following before Profile, docs/specs/171), never more than nine (Account and Menu are route-only)', () => {
    const menu = HUB_NAV.filter((item) => item.inMenu !== false)
    expect(menu.map((item) => item.id)).toEqual(['home', 'polls', 'schedule', 'results', 'stats', 'notifications', 'club', 'following', 'profile'])
    expect(menu.map((item) => item.label)).toEqual(['Home', 'Polls', 'Schedule', 'Results', 'Stats', 'Notifications', 'Club', 'Following', 'Profile'])
    expect(menu.length).toBeLessThanOrEqual(9)
    // Eight when Following is hidden (nobody followed, no contact rights), nine only when it shows.
    expect(visibleItems(ctx)).toHaveLength(8)
    expect(visibleItems({ ...ctx, follows: 2 })).toHaveLength(9)
  })

  it('has only two levels: no child has children', () => {
    for (const item of HUB_NAV) for (const child of item.children ?? []) expect(child.children).toBeUndefined()
  })

  it('lists each parent\'s children in the agreed order', () => {
    expect(childLabels('home')).toBeUndefined()
    expect(childLabels('polls')).toEqual(['Availability'])
    expect(childLabels('notifications')).toEqual(['Recent', 'History'])
    expect(childLabels('schedule')).toEqual(['Matches', 'Leagues', 'Calendar'])
    expect(childLabels('stats')).toEqual(['Player Stats', 'Team Stats', 'Leaderboards'])
    expect(childLabels('club')).toEqual(['Club info', 'Gallery', 'Social Media', 'Field Directory', 'Bookings', 'Other Services'])
    expect(childLabels('following')).toEqual(['Following', 'Followers'])
    expect(childLabels('profile')).toEqual(['Details', 'Cricket Skills', 'Contacts'])
    expect(childLabels('account')).toEqual(['Invitations', 'Link requests', 'Link more players', 'Switch profile', 'Back to club', 'Sign out'])
  })

  it('marks Club info, Gallery, Social Media and Field Directory as the only live Club items, and the other sections as Soon where they are not built', () => {
    expect(byId('club').children?.filter((child) => !child.soon).map((child) => child.label)).toEqual(['Club info', 'Gallery', 'Social Media', 'Field Directory'])
    expect(byId('polls').children?.some((child) => child.soon)).toBe(false)
    expect(byId('notifications').children?.some((child) => child.soon)).toBe(false)
    expect(byId('stats').children?.some((child) => child.soon)).toBe(false)
    expect(byId('schedule').children?.filter((child) => !child.soon).map((child) => child.label)).toEqual(['Matches', 'Leagues', 'Calendar'])
    for (const id of ['profile', 'account']) expect(byId(id).children?.some((child) => child.soon)).toBe(false)
  })

  it('has the three Stats pages live (not Soon) and always visible, with no club-switch gate', () => {
    const stats = byId('stats').children as HubNavItem[]
    expect(stats.map((child) => child.id)).toEqual(['stats.mine', 'stats.teams', 'stats.boards'])
    for (const child of stats) {
      expect(child.soon).toBeFalsy()
      expect(child.action).toBeUndefined()
      expect(child.visibleWhen?.(ctx) ?? true).toBe(true)
    }
    expect(visibleItems(ctx).find((item) => item.id === 'stats')?.children).toHaveLength(3)
    expect(resolveRoute('stats', 'teams')).toMatchObject({ section: { id: 'stats' }, item: { id: 'stats.teams' } })
  })

  it('gives the two Account actions an action and no page', () => {
    const [, , find, switchProfile, backToClub, signOut] = byId('account').children as HubNavItem[]
    expect(find.action).toBe('findPlayers')
    expect(switchProfile.action).toBe('switchProfile')
    expect(backToClub.action).toBe('backToClub')
    expect(signOut.action).toBe('signOut')
  })
})

describe('defaultChild', () => {
  it('opens on the first child that is a page and not Soon, else the first child', () => {
    expect(defaultChild(byId('club'))?.label).toBe('Club info')
    expect(defaultChild(byId('account'))?.label).toBe('Invitations')
    expect(defaultChild(byId('profile'))?.label).toBe('Details')
    expect(defaultChild(byId('schedule'))?.label).toBe('Matches')
    expect(defaultChild(byId('stats'))?.label).toBe('Player Stats')
    expect(defaultChild(byId('polls'))?.label).toBe('Availability')
    expect(defaultChild(byId('notifications'))?.label).toBe('Recent')
  })

  it('skips an action even when it comes first, and has nothing for a leaf', () => {
    const parent: HubNavItem = { id: 'x', label: 'X', children: [{ id: 'x.a', label: 'A', action: 'signOut' }, { id: 'x.b', label: 'B' }] }
    expect(defaultChild(parent)?.id).toBe('x.b')
    expect(defaultChild(byId('home'))).toBeUndefined()
  })
})

describe('ownEntry', () => {
  it('finds a key the map has, and never anything from Object.prototype (a section taken from the URL)', () => {
    expect(ownEntry({ matches: 'schedule/matches' }, 'matches')).toBe('schedule/matches')
    expect(ownEntry({ matches: 'schedule/matches' }, 'constructor')).toBeUndefined()
    expect(ownEntry({ matches: 'schedule/matches' }, 'toString')).toBeUndefined()
    expect(ownEntry({}, '__proto__')).toBeUndefined()
  })
})

describe('LEGACY_REDIRECTS', () => {
  it('sends the old requests and matches URLs to their new homes, and nothing else', () => {
    expect(LEGACY_REDIRECTS).toEqual({ requests: 'account/requests', matches: 'schedule/matches', 'schedule/results': 'results' })
  })
})

describe('bubblePill', () => {
  it('shows "N open" for polls on the Availability child, "N new" bubbled to Polls, and nothing at zero', () => {
    const availability = byId('polls').children?.[0] as HubNavItem
    expect(bubblePill(availability, { ...none, openPolls: 3 })).toBe('3 open')
    expect(bubblePill(availability, none)).toBeNull()
    expect(bubblePill(byId('polls'), { ...none, openPolls: 3 })).toBe('3 new')
    expect(bubblePill(byId('polls'), none)).toBeNull()
  })

  it('shows "N unread" on Recent, bubbled to Notifications as "N new", and nothing on History or Home', () => {
    const [recent, history] = byId('notifications').children as HubNavItem[]
    expect(bubblePill(recent, { ...none, unreadMessages: 4 })).toBe('4 unread')
    expect(bubblePill(recent, none)).toBeNull()
    expect(bubblePill(history, { ...none, unreadMessages: 4 })).toBeNull()
    expect(bubblePill(byId('notifications'), { ...none, unreadMessages: 4 })).toBe('4 new')
    expect(bubblePill(byId('home'), { ...none, openPolls: 4, unreadMessages: 4 })).toBeNull()
  })

  it('shows "N new" on a parent from the sum of its children and nothing when none has a count', () => {
    expect(bubblePill(byId('account'), { ...none, invitations: 2, linkRequests: 1 })).toBe('3 new')
    expect(bubblePill(byId('account'), none)).toBeNull()
    expect(bubblePill(byId('club'), { openPolls: 5, invitations: 5, linkRequests: 5, unreadMessages: 5 })).toBeNull()
  })

  it('shows the plain count on a leaf with its own source', () => {
    expect(bubblePill(byId('account').children?.[0] as HubNavItem, { ...none, invitations: 4 })).toBe('4')
    expect(bubblePill(byId('profile').children?.[0] as HubNavItem, { ...none, invitations: 4 })).toBeNull()
  })
})

describe('visibleItems and resolveRoute', () => {
  it('shows the Followers page only to someone who may manage contacts, and the Following page only to someone who follows anyone', () => {
    const labels = (canManageAgents: boolean, follows?: number) => visibleItems({ ...ctx, follows, player: { key: 'k1', canManageAgents } }).find((item) => item.id === 'following')?.children?.map((child) => child.label)
    expect(labels(true, 2)).toEqual(['Following', 'Followers'])
    expect(labels(true)).toEqual(['Followers'])
    expect(labels(false, 1)).toEqual(['Following'])
    expect(labels(false, 0)).toBeUndefined()
  })

  it('opens the Following parent on Followers (the Following sub item is a key-less page reached by href)', () => {
    expect(byId('following').children?.[0].href).toBe('/account/following')
    expect(defaultChild(byId('following'))?.id).toBe('following.followers')
  })

  it('shows everything when nothing has a gate (Following needs a follow or contact rights)', () => {
    expect(visibleItems(ctx).map((item) => item.id)).toEqual(HUB_NAV.filter((item) => item.inMenu !== false && item.id !== 'following').map((item) => item.id))
  })

  it('drops a gated item, and a parent whose children are all dropped', () => {
    const items: HubNavItem[] = [
      { id: 'a', label: 'A' },
      { id: 'b', label: 'B', visibleWhen: () => false },
      { id: 'c', label: 'C', children: [{ id: 'c.x', label: 'X', visibleWhen: () => false }] },
      { id: 'd', label: 'D', children: [{ id: 'd.x', label: 'X' }, { id: 'd.y', label: 'Y', visibleWhen: (c) => c.clubSwitches.y === true }] },
    ]
    const tree = visibleItems(ctx, items)
    expect(tree.map((item) => item.id)).toEqual(['a', 'd'])
    expect(tree[1].children?.map((child) => child.id)).toEqual(['d.x'])
    expect(visibleItems({ ...ctx, clubSwitches: { y: true } }, items)[1].children).toHaveLength(2)
  })

  it('hides an area whose switch is off (docs/specs/171), and a hidden route falls back to Home', () => {
    const junior: HubNavContext = { ...ctx, player: { key: 'k1', canAnswerAvailability: false, canViewSchedule: false, canViewStatsResults: false, canViewUpdates: false } }
    expect(visibleItems(junior).map((item) => item.id)).toEqual(['home', 'club', 'profile'])
    const statsOnly: HubNavContext = { ...ctx, player: { key: 'k1', canAnswerAvailability: false, canViewSchedule: true, canViewStatsResults: true, canViewUpdates: true } }
    const ids = visibleItems(statsOnly).map((item) => item.id)
    expect(ids).not.toContain('polls')
    expect(ids).toEqual(expect.arrayContaining(['schedule', 'results', 'stats', 'notifications']))
    expect(resolveRoute('polls', 'availability', visibleItems(junior))).toMatchObject({ root: false, section: { id: 'home' } })
  })

  it('resolves the bare address to Home, the menu screen as the root, a section, an item, and falls back to Home for unknown values', () => {
    expect(resolveRoute(undefined, undefined)).toMatchObject({ root: false, section: { id: 'home' } })
    expect(resolveRoute('menu', undefined)).toMatchObject({ root: true, section: { id: 'menu' } })
    expect(resolveRoute('club', 'fields')).toMatchObject({ root: false, section: { id: 'club' }, item: { id: 'club.fields' } })
    expect(resolveRoute('club', 'nope')).toMatchObject({ section: { id: 'club' }, item: undefined })
    expect(resolveRoute('nonsense', undefined)).toMatchObject({ root: false, section: { id: 'home' } })
  })

  it('builds hub paths without empty segments', () => {
    expect(hubPath('k1')).toBe('/account/players/k1')
    expect(hubPath('k1', 'club', 'fields')).toBe('/account/players/k1/club/fields')
  })
})
