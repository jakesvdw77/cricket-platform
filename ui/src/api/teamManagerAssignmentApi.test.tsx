import { QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from './axiosConfig'
import { newQueryClient, routeApi } from '../test/accountTestUtils'
import type { ApiMock } from '../test/accountTestUtils'
import { tmAssignment } from '../test/teamManagerFixtures'
import {
  teamManagerAccessHoursKey,
  teamManagersKey,
  useAddTeamManager,
  useRemoveTeamManager,
  useTeamManagerAccessHours,
  useTeamManagerAssignments,
  useTeamManagerLeagueOptions,
  useTeamManagerNotes,
  useTeamManagerRecentPeople,
  useUpdateTeamManagerNotes,
} from './teamManagerAssignmentApi'

vi.mock('./axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }))

// docs/specs/164 (manager side): the assignment reads and writes, the invalidation after a change, and the recent-people list (rule 22).
const http = api as unknown as ApiMock & { patch: ReturnType<typeof vi.fn> }

function setup() {
  const client = newQueryClient()
  const Wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  return { client, Wrapper }
}

beforeEach(() => {
  vi.clearAllMocks()
  routeApi(http, {})
  http.patch.mockResolvedValue({ data: { notes: [] } })
})

describe('reads', () => {
  it('lists the team assignments, the recent people, the access hours and the league options', async () => {
    routeApi(http, {
      'GET /manage/clubs/c1/teams/t1/team-managers': [tmAssignment()],
      'GET /manage/clubs/c1/team-managers/recent-people': [{ firstName: 'Ann', lastName: 'Lee', email: 'ann@x.co', source: 'USED_BEFORE' }],
      'GET /manage/clubs/c1/team-manager-access-hours': { hours: 36 },
      'GET /manage/clubs/c1/teams/t1/team-manager-league-options': [{ leagueId: 'l1', leagueName: 'TVL', leagueSeasonId: 'ls1' }],
    })
    const { Wrapper } = setup()
    const list = renderHook(() => useTeamManagerAssignments('c1', 't1'), { wrapper: Wrapper })
    const people = renderHook(() => useTeamManagerRecentPeople('c1'), { wrapper: Wrapper })
    const hours = renderHook(() => useTeamManagerAccessHours('c1'), { wrapper: Wrapper })
    const leagues = renderHook(() => useTeamManagerLeagueOptions('c1', 't1', 's1'), { wrapper: Wrapper })

    await waitFor(() => expect(list.result.current.data).toHaveLength(1))
    await waitFor(() => expect(people.result.current.data?.[0].email).toBe('ann@x.co'))
    await waitFor(() => expect(hours.result.current.data).toBe(36))
    await waitFor(() => expect(leagues.result.current.data?.[0].leagueSeasonId).toBe('ls1'))
    expect(http.get).toHaveBeenCalledWith('/manage/clubs/c1/teams/t1/team-manager-league-options', { params: { seasonId: 's1' } })
  })

  it('useTeamManagerRecentPeople waits for a club and respects enabled', () => {
    const { Wrapper } = setup()
    renderHook(() => useTeamManagerRecentPeople(undefined), { wrapper: Wrapper })
    renderHook(() => useTeamManagerRecentPeople('c1', false), { wrapper: Wrapper })
    expect(http.get).not.toHaveBeenCalled()
  })

  it('does not read assignments, league options or notes without what they need', () => {
    const { Wrapper } = setup()
    renderHook(() => useTeamManagerAssignments('c1', 't1', false), { wrapper: Wrapper })
    renderHook(() => useTeamManagerLeagueOptions('c1', 't1', null), { wrapper: Wrapper })
    renderHook(() => useTeamManagerNotes('c1', null), { wrapper: Wrapper })
    expect(http.get).not.toHaveBeenCalled()
  })

  it('reads the notes of one assignment on its own endpoint', async () => {
    routeApi(http, { 'GET /manage/clubs/c1/team-managers/a1/notes': { notes: ['One'] } })
    const { Wrapper } = setup()
    const { result } = renderHook(() => useTeamManagerNotes('c1', 'a1'), { wrapper: Wrapper })
    await waitFor(() => expect(result.current.data).toEqual({ notes: ['One'] }))
  })
})

describe('writes', () => {
  it('adding posts the input and refreshes the team list, the matches and team selection', async () => {
    routeApi(http, { 'POST /manage/clubs/c1/teams/t1/team-managers': { assignment: tmAssignment(), accountExisted: true, invitationSent: false, invitationFailed: false } })
    const { client, Wrapper } = setup()
    const spy = vi.spyOn(client, 'invalidateQueries')
    const { result } = renderHook(() => useAddTeamManager('c1', 't1'), { wrapper: Wrapper })
    const input = { email: 'a@x.co', firstName: 'A', lastName: 'B', kind: 'MATCH' as const, matchId: 'm1', notes: [] }

    await act(async () => {
      await result.current.mutateAsync(input)
    })

    expect(http.post).toHaveBeenCalledWith('/manage/clubs/c1/teams/t1/team-managers', input)
    const keys = spy.mock.calls.map((call) => call[0]?.queryKey)
    expect(keys).toEqual(expect.arrayContaining([['managed-club', 'c1', 'teams'], ['managed-club', 'c1', 'matches'], ['managed-club', 'c1', 'team-selection']]))
  })

  it('removing deletes the assignment and refreshes the same lists', async () => {
    routeApi(http, { 'DELETE /manage/clubs/c1/team-managers/a1': undefined })
    const { client, Wrapper } = setup()
    const spy = vi.spyOn(client, 'invalidateQueries')
    const { result } = renderHook(() => useRemoveTeamManager('c1'), { wrapper: Wrapper })
    await act(async () => {
      await result.current.mutateAsync('a1')
    })
    expect(http.delete).toHaveBeenCalledWith('/manage/clubs/c1/team-managers/a1')
    expect(spy.mock.calls.map((call) => call[0]?.queryKey)).toContainEqual(['managed-club', 'c1', 'teams'])
  })

  it('updating notes PATCHes the whole list and refreshes that assignment\'s notes', async () => {
    const { client, Wrapper } = setup()
    const spy = vi.spyOn(client, 'invalidateQueries')
    const { result } = renderHook(() => useUpdateTeamManagerNotes('c1'), { wrapper: Wrapper })
    await act(async () => {
      await result.current.mutateAsync({ id: 'a1', notes: ['Bring the ball'] })
    })
    expect(http.patch).toHaveBeenCalledWith('/manage/clubs/c1/team-managers/a1', { notes: ['Bring the ball'] })
    expect(spy.mock.calls.map((call) => call[0]?.queryKey)).toContainEqual(['managed-club', 'c1', 'team-managers', 'a1', 'notes'])
  })
})

describe('keys', () => {
  it('are scoped by club and team so one team\'s list never serves another', () => {
    expect(teamManagersKey('c1', 't1')).not.toEqual(teamManagersKey('c1', 't2'))
    expect(teamManagerAccessHoursKey('c1')).toEqual(['managed-club', 'c1', 'team-manager-access-hours'])
  })
})
