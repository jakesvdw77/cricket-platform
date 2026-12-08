import { describe, expect, it } from 'vitest'
import { hubBack } from './hubNav'
import type { HubBackState } from './hubNav'

// docs/specs/121 Decision 15: the footer's one Back. Label and target for every screen kind.
const state = (overrides: Partial<HubBackState>): HubBackState => ({ playerKey: 'k1', layout: 'wide', many: true, ...overrides })
const BASE = '/account/players/k1'

describe('hubBack on a phone', () => {
  const phone = { layout: 'phone' } as const

  it('is Back to players on Home (the bare address) for several players, and nothing for one', () => {
    expect(hubBack(state({ ...phone }))).toEqual({ label: 'Back to players', target: '/account' })
    expect(hubBack(state({ ...phone, many: false }))).toBeNull()
  })

  it('has no Back on the full menu screen (/menu): its top bar shows the Home button', () => {
    for (const many of [true, false]) expect(hubBack(state({ ...phone, many, section: 'menu' }))).toBeNull()
  })

  it('is Back to menu on a page, a Soon page and a parent\'s page, going to /menu, whatever the player count', () => {
    for (const many of [true, false]) {
      expect(hubBack(state({ ...phone, many, section: 'polls', item: 'availability' }))).toEqual({ label: 'Back to menu', target: `${BASE}/menu` })
      expect(hubBack(state({ ...phone, many, section: 'club', item: 'fields' }))).toEqual({ label: 'Back to menu', target: `${BASE}/menu` })
      expect(hubBack(state({ ...phone, many, section: 'stats' }))).toEqual({ label: 'Back to menu', target: `${BASE}/menu` })
    }
  })

  it('is Back to Profile on a Profile edit view, going to that Profile page', () => {
    expect(hubBack(state({ ...phone, section: 'profile', item: 'contact', view: 'edit' }))).toEqual({ label: 'Back to Profile', target: `${BASE}/profile/contact` })
  })
})

describe('hubBack on tablet and desktop', () => {
  it('is Back to players on Home for several players, and nothing for one', () => {
    expect(hubBack(state({}))).toEqual({ label: 'Back to players', target: '/account' })
    expect(hubBack(state({ many: false }))).toBeNull()
    expect(hubBack(state({ section: 'home' }))).toEqual({ label: 'Back to players', target: '/account' })
  })

  it('is Back to players on a leaf page such as Results, since the menu column is already the main menu', () => {
    expect(hubBack(state({ section: 'results' }))).toEqual({ label: 'Back to players', target: '/account' })
    expect(hubBack(state({ section: 'results', many: false }))).toBeNull()
  })

  it('is Back to menu while a sub menu is open, going up to Home with the main menu', () => {
    for (const many of [true, false]) {
      expect(hubBack(state({ many, section: 'club', item: 'fields' }))).toEqual({ label: 'Back to menu', target: `${BASE}/home` })
      expect(hubBack(state({ many, section: 'schedule' }))).toEqual({ label: 'Back to menu', target: `${BASE}/home` })
      expect(hubBack(state({ many, section: 'profile', item: 'agents' }))).toEqual({ label: 'Back to menu', target: `${BASE}/home` })
    }
  })

  it.each([
    ['contact', 'edit'],
    ['cricket', 'edit'],
    ['agents', 'edit'],
    ['contact', 'edit-card'],
    ['cricket', 'edit-card'],
    ['agents', 'edit-card'],
    ['agents', 'leave'],
  ])('is Back to Profile on profile/%s/%s, returning to that page', (item, view) => {
    expect(hubBack(state({ section: 'profile', item, view }))).toEqual({ label: 'Back to Profile', target: `${BASE}/profile/${item}` })
  })

  it('treats a view that is not a real Profile sub view as an ordinary page', () => {
    expect(hubBack(state({ section: 'profile', item: 'contact', view: 'leave' }))).toEqual({ label: 'Back to menu', target: `${BASE}/home` })
    expect(hubBack(state({ section: 'profile', item: 'contact', view: 'bogus' }))).toEqual({ label: 'Back to menu', target: `${BASE}/home` })
  })

  it('does not give Back to Profile outside the Profile section', () => {
    expect(hubBack(state({ section: 'club', item: 'fields', view: 'edit' }))?.label).toBe('Back to menu')
  })
})

// docs/specs/162: a page opened from a Home card goes back to Home, on every layout.
describe('hubBack to Home', () => {
  it('is Back to Home to the Home path on every layout, ahead of the other rules', () => {
    for (const layout of ['phone', 'wide'] as const) {
      for (const many of [true, false]) {
        expect(hubBack(state({ layout, many, section: 'polls', item: 'availability', from: 'home' }))).toEqual({ label: 'Back to Home', target: `${BASE}/home` })
        expect(hubBack(state({ layout, many, section: 'results', item: 'm1', from: 'home' }))).toEqual({ label: 'Back to Home', target: `${BASE}/home` })
        expect(hubBack(state({ layout, many, section: 'schedule', item: 'matches', view: 'm1', from: 'home' }))).toEqual({ label: 'Back to Home', target: `${BASE}/home` })
      }
    }
  })

  it('does not apply to the Watch Live page, which still goes back to the match, nor to Home or the menu screen', () => {
    expect(hubBack(state({ section: 'schedule', item: 'matches', view: 'm1', extra: 'watch', from: 'home' }))?.label).toBe('Back to Match')
    expect(hubBack(state({ section: 'home', from: 'home' }))?.label).toBe('Back to players')
    expect(hubBack(state({ layout: 'phone', section: 'menu', from: 'home' }))).toBeNull()
  })
})

// docs/specs/161: a message page goes back to its list with the same page and search.
describe('hubBack on a message page', () => {
  it('is Back to Recent with the page, on every layout', () => {
    for (const layout of ['phone', 'wide'] as const) {
      expect(hubBack(state({ layout, section: 'notifications', item: 'recent', view: 'msg1', listPage: '2' }))).toEqual({ label: 'Back to Recent', target: `${BASE}/notifications/recent?page=2` })
    }
  })

  it('is Back to History with the page and the search', () => {
    expect(hubBack(state({ section: 'notifications', item: 'history', view: 'msg1', listPage: '3', listQ: 'nets' }))).toEqual({ label: 'Back to History', target: `${BASE}/notifications/history?page=3&q=nets` })
  })
})

// docs/specs/123: Schedule > Leagues. A league page goes back to the list (same season); the list is an ordinary Schedule child.
describe('hubBack on Schedule > Leagues', () => {
  const list = { section: 'schedule', item: 'leagues' } as const

  it('is Back to menu on the list on a phone', () => {
    expect(hubBack(state({ layout: 'phone', ...list }))).toEqual({ label: 'Back to menu', target: `${BASE}/menu` })
  })

  it('is Back to menu on the list on a wide screen, going up to the main menu', () => {
    expect(hubBack(state({ ...list }))).toEqual({ label: 'Back to menu', target: `${BASE}/home` })
  })

  it('is Back to Leagues on a league page, on every layout, whatever the player count', () => {
    for (const layout of ['phone', 'wide'] as const) {
      for (const many of [true, false]) {
        expect(hubBack(state({ layout, many, ...list, view: 'l1' }))).toEqual({ label: 'Back to Leagues', target: `${BASE}/schedule/leagues` })
      }
    }
  })

  it('keeps the season of the league page in the target', () => {
    expect(hubBack(state({ ...list, view: 'l1', season: 's0' }))).toEqual({ label: 'Back to Leagues', target: `${BASE}/schedule/leagues?season=s0` })
    expect(hubBack(state({ layout: 'phone', ...list, view: 'l1', season: 'a b' })).target).toBe(`${BASE}/schedule/leagues?season=a%20b`)
  })
})

// docs/specs/147: Stats origins. A result page or the drill opened from a stats page goes back to that page with the same scope.
describe('hubBack from the Stats pages', () => {
  const SCOPE = 'season=s1&team=t1'

  it('goes back to Player Stats with the scope from a result opened from My stats, on every layout', () => {
    for (const layout of ['phone', 'wide'] as const) {
      expect(hubBack(state({ layout, section: 'results', item: 'm1', origin: 'stats', scope: SCOPE }))).toEqual({ label: 'Back to Player Stats', target: `${BASE}/stats/mine?${SCOPE}` })
    }
  })

  it('goes back to Player Stats from the My stats drill, and without a scope the target has no query', () => {
    expect(hubBack(state({ section: 'stats', item: 'mine', view: 'innings', scope: SCOPE }))).toEqual({ label: 'Back to Player Stats', target: `${BASE}/stats/mine?${SCOPE}` })
    expect(hubBack(state({ section: 'stats', item: 'mine', view: 'innings' }))?.target).toBe(`${BASE}/stats/mine`)
  })

  it('goes back to Team Stats from a result opened from Team stats', () => {
    expect(hubBack(state({ section: 'results', item: 'm1', origin: 'team-stats', scope: SCOPE }))).toEqual({ label: 'Back to Team Stats', target: `${BASE}/stats/teams?${SCOPE}` })
  })

  it('still goes back to Results for a result page with no stats origin', () => {
    expect(hubBack(state({ section: 'results', item: 'm1', scope: SCOPE }))).toEqual({ label: 'Back to Results', target: `${BASE}/results?${SCOPE}` })
  })
})

// docs/specs/148: Club > Club info is an ordinary page of its parent; the footer Back goes up one level.
describe('hubBack on Club > Club info', () => {
  const info = { section: 'club', item: 'info' } as const

  it('is Back to menu on a phone, whatever the player count', () => {
    for (const many of [true, false]) expect(hubBack(state({ layout: 'phone', many, ...info }))).toEqual({ label: 'Back to menu', target: `${BASE}/menu` })
  })

  it('is Back to menu on a wide screen, going up to the main menu', () => {
    for (const many of [true, false]) expect(hubBack(state({ many, ...info }))).toEqual({ label: 'Back to menu', target: `${BASE}/home` })
  })
})

// docs/specs/171: the Invite Followers sheet goes back to the Followers page, on a phone and wide.
describe('hubBack on the Invite Followers sheet', () => {
  it('is Back to Followers, going to the Followers page', () => {
    for (const layout of ['phone', 'wide'] as const) {
      expect(hubBack(state({ layout, section: 'following', item: 'followers', view: 'edit' }))).toEqual({ label: 'Back to Followers', target: `${BASE}/following/followers` })
    }
  })
})
