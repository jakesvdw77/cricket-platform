import { describe, expect, it } from 'vitest'
import appSource from '../../App.tsx?raw'
import { BRAND_ICON_NAMES } from '../BrandIcon/brandIcons'
import type { PermissionKey } from '../../auth/permissions'
import { MANAGER_NAV, activeNavId, activeTabId, flatNavItems, isNavGlyph, isNavItemActive, managerTabs, visibleNavGroups } from './managerNav'

const items = flatNavItems(MANAGER_NAV)

describe('managerNav', () => {
  it('has unique ids and destinations', () => {
    expect(new Set(items.map((item) => item.id)).size).toBe(items.length)
    expect(new Set(items.map((item) => item.to)).size).toBe(items.length)
  })

  it('every destination is a /manage route registered in App.tsx', () => {
    for (const item of items) {
      if (item.to === '/manage') continue
      const relative = item.to.replace(/^\/manage\//, '')
      // A route is either declared whole or as a child (`path="players"` under `path="availability"`).
      const segments = relative.split('/')
      const declared =
        appSource.includes(`path="${relative}"`) ||
        (segments.length > 1 &&
          appSource.includes(`path="${segments.slice(0, -1).join('/')}"`) &&
          appSource.includes(`path="${segments[segments.length - 1]}"`))
      expect(declared, `${item.to} missing from App.tsx`).toBe(true)
    }
  })

  it('every icon is a known brand icon (or a MUI glyph name)', () => {
    for (const item of items) {
      if (isNavGlyph(item.icon)) continue
      expect(BRAND_ICON_NAMES as readonly string[]).toContain(item.icon)
    }
  })

  it('Overview uses its own brand icon', () => {
    expect(items.find((item) => item.id === 'overview')?.icon).toBe('nav/overview-home')
  })

  it('the bottom tabs are Home, Matches, Availability, Players', () => {
    expect(managerTabs().map((tab) => tab.label)).toEqual(['Home', 'Matches', 'Availability', 'Players'])
  })

  it.each([
    ['/manage', 'overview'],
    ['/manage/', 'overview'],
    ['/manage/fixtures/matches', 'matches'],
    ['/manage/fixtures/matches/1/edit', 'matches'],
    ['/manage/fixtures/leagues/2/schedule', 'leagues'],
    ['/manage/availability', 'availability'],
    ['/manage/availability/', 'availability'],
    ['/manage/availability/new', 'availability'],
    ['/manage/availability/group/r1', 'availability'],
    ['/manage/availability/squad/m/p', 'availability'],
    ['/manage/section-availability', 'availability'],
    ['/manage/availability/players', 'availability'],
    ['/manage/player-availability', 'availability'],
    ['/manage/availability/coverage', 'availability'],
    ['/manage/communication', 'communication'],
    ['/manage/teams/new', 'teams'],
    ['/manage/sections/s/teams', 'teams'],
    ['/manage/sections', 'club-profile'],
    ['/manage/sponsors/9/contacts', 'club-profile'],
    ['/manage/fixtures/fields', 'fields'],
    ['/manage/fixtures/fields/new', 'fields'],
    ['/manage/fixtures/fields/f1/edit', 'fields'],
    ['/manage/fixtures/seasons', 'seasons'],
    ['/manage/fixtures/seasons/new', 'seasons'],
    ['/manage/fixtures/seasons/s1', 'seasons'],
    ['/manage/fixtures/seasons/s1/edit', 'seasons'],
    ['/manage/permissions', 'access'],
    ['/manage/permissions/player-accounts', 'access'],
  ])('%s highlights %s', (path, id) => {
    expect(activeNavId(MANAGER_NAV, path)).toBe(id)
  })

  it('orders Schedule as Seasons, Leagues, Matches, Availability, Team selection, Results, Leaderboards and People as Teams, Players, Communication', () => {
    const labels = (name: string) => MANAGER_NAV.find((group) => group.label === name)?.items.map((item) => item.label)
    expect(labels('Schedule')).toEqual(['Seasons', 'Leagues', 'Matches', 'Availability', 'Team selection', 'Results', 'Leaderboards'])
    expect(labels('People')).toEqual(['Teams', 'Players', 'Communication'])
    expect(MANAGER_NAV.map((group) => group.label)).toEqual([null, 'Schedule', 'People', 'Club', 'Help'])
  })

  it('puts Fields in the Club group directly after Club profile, and not in Schedule', () => {
    const labels = (name: string) => MANAGER_NAV.find((group) => group.label === name)?.items.map((item) => item.label) ?? []
    const club = labels('Club')
    expect(club.indexOf('Fields')).toBe(club.indexOf('Club profile') + 1)
    expect(club.indexOf('Fields')).toBeGreaterThan(0)
    expect(labels('Schedule')).not.toContain('Fields')
    const fields = items.find((item) => item.id === 'fields')
    expect(fields?.to).toBe('/manage/fixtures/fields')
    expect(fields?.icon).toBe('nav/ground-oval')
  })

  it('ends with a Help group holding Tutorials, visible to every manager and highlighted on its page', () => {
    const help = MANAGER_NAV[MANAGER_NAV.length - 1]
    expect(help.label).toBe('Help')
    expect(help.items.map((item) => item.label)).toEqual(['Tutorials'])
    expect(help.items[0]).toMatchObject({ id: 'tutorials', to: '/manage/tutorials' })
    expect(help.items[0].needs).toBeUndefined()
    expect(visibleNavGroups(MANAGER_NAV, () => false).map((group) => group.label)).toContain('Help')
    expect(activeNavId(MANAGER_NAV, '/manage/tutorials')).toBe('tutorials')
  })

  it('has no Polls, Player availability, Match-day cover or Notifications item (the hub tabs and the header bell reach them)', () => {
    const ids = items.map((item) => item.id)
    for (const gone of ['polls', 'player-availability', 'team-availability', 'notifications']) expect(ids).not.toContain(gone)
  })

  it('lights exactly one item on every real path', () => {
    const paths = [
      '/manage', '/manage/fixtures/seasons', '/manage/fixtures/seasons/new', '/manage/fixtures/seasons/s1/edit', '/manage/fixtures/matches', '/manage/fixtures/leagues', '/manage/fixtures/fields', '/manage/results', '/manage/teams',
      '/manage/sections/s/teams', '/manage/players', '/manage/team-selection', '/manage/team-selection/batting', '/manage/communication',
      '/manage/availability', '/manage/availability/new', '/manage/availability/group/r1',
      '/manage/availability/squad/m/p', '/manage/availability/players', '/manage/availability/coverage',
      '/manage/player-availability', '/manage/section-availability', '/manage/club-profile', '/manage/gallery',
      '/manage/permissions',
    ]
    // Section-scoped team routes also sit under Club profile's /manage/sections; first-match-wins
    // (Teams precedes Club) resolves that, so it is covered by the activeNavId cases above.
    for (const path of paths.filter((p) => !p.startsWith('/manage/sections'))) {
      expect(items.filter((item) => isNavItemActive(item, path)).map((item) => item.id), path).toHaveLength(1)
    }
  })

  it('lights Communication on its pages (the header bell opens it), and nothing on the removed Notifications route', () => {
    expect(activeNavId(MANAGER_NAV, '/manage/communication')).toBe('communication')
    expect(activeNavId(MANAGER_NAV, '/manage/notifications')).toBeUndefined()
  })

  it('gates Communication on COMMUNICATION_VIEW alone', () => {
    const communication = items.find((item) => item.id === 'communication')
    expect(communication?.needs).toEqual(['COMMUNICATION_VIEW'])
    expect(communication?.to).toBe('/manage/communication')
  })

  it('the bottom bar lights Availability for the whole availability hub', () => {
    for (const path of ['/manage/availability', '/manage/availability/players', '/manage/availability/coverage', '/manage/player-availability']) {
      expect(activeTabId(MANAGER_NAV, path), path).toBe('availability')
    }
    expect(activeTabId(MANAGER_NAV, '/manage/players')).toBe('players')
  })

  it('names the permissions item Access (spec 119: id, label, tile title) with no count in the model', () => {
    const access = items.find((item) => item.id === 'access')
    expect(access?.label).toBe('Access')
    expect(access?.tileTitle).toBe('Access')
    expect(access?.to).toBe('/manage/permissions')
    expect(items.find((item) => item.label === 'Managers')).toBeUndefined()
    expect(Object.keys(access ?? {}).filter((key) => /count|badge/i.test(key))).toEqual([])
    expect(managerTabs().map((tab) => tab.id)).not.toContain('access')
  })

  it('highlights nothing for an unknown route', () => {
    expect(activeNavId(MANAGER_NAV, '/manage/profile')).toBeUndefined()
  })

  describe('visibleNavGroups (docs/specs/150)', () => {
    const holding = (...keys: PermissionKey[]) => (needed: readonly PermissionKey[]) => needed.some((key) => keys.includes(key))
    const ids = (canAny: (needed: readonly PermissionKey[]) => boolean) => flatNavItems(visibleNavGroups(MANAGER_NAV, canAny)).map((item) => item.id)

    it('keeps every item for a caller who holds everything', () => {
      expect(ids(() => true)).toEqual(items.map((item) => item.id))
    })

    it('keeps reference pages and Overview for a caller who holds nothing, and drops the rest', () => {
      const visible = ids(() => false)
      expect(visible).toContain('overview')
      expect(visible).toContain('leagues')
      expect(visible).toContain('seasons')
      expect(visible).not.toContain('players')
      expect(visible).not.toContain('results')
      expect(visible).not.toContain('access')
    })

    it('shows a Scorer the results and matches pages but not Access or Communication', () => {
      const visible = ids(holding('MATCHES_VIEW', 'RESULTS_VIEW', 'RESULTS_EDIT', 'PLAYERS_VIEW', 'TEAMS_VIEW', 'STATS_VIEW'))
      expect(visible).toEqual(expect.arrayContaining(['matches', 'results', 'players', 'teams', 'leaderboards']))
      expect(visible).not.toContain('access')
      expect(visible).not.toContain('communication')
      expect(visible).not.toContain('squads')
    })

    it('drops a group that has no item left', () => {
      const groups = visibleNavGroups(MANAGER_NAV, () => false)
      expect(groups.every((group) => group.items.length > 0)).toBe(true)
    })

    it('leaves the bottom bar without tabs the caller cannot open', () => {
      const tabs = managerTabs(visibleNavGroups(MANAGER_NAV, () => false)).map((tab) => tab.id)
      expect(tabs).toEqual(['overview'])
    })
  })
})
