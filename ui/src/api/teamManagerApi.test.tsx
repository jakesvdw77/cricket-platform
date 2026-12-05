import { QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from './axiosConfig'
import { httpError, routeApi } from '../test/accountTestUtils'
import type { ApiMock } from '../test/accountTestUtils'
import { tmMatch, tmQueryClient, tmSquad, tmSummary } from '../test/teamManagerFixtures'
import { isTeamManagerEnded, teamManagerKeys, useTeamManagerMatch, useTeamManagerMatches, useTeamManagerSquad, useUpdateTeamManagerLinks } from './teamManagerApi'

vi.mock('./axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/164 (the person side): the reads and the one write, from the caller's own assignment.
const http = api as unknown as ApiMock

function wrapper() {
  const client = tmQueryClient()
  const Wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  return { client, Wrapper }
}

beforeEach(() => vi.clearAllMocks())

describe('isTeamManagerEnded', () => {
  it('is true only for a 403 carrying TEAM_MANAGER_ACCESS_ENDED', () => {
    expect(isTeamManagerEnded(httpError(403, { code: 'TEAM_MANAGER_ACCESS_ENDED' }))).toBe(true)
    expect(isTeamManagerEnded(httpError(403, { code: 'OTHER' }))).toBe(false)
    expect(isTeamManagerEnded(httpError(403))).toBe(false)
    expect(isTeamManagerEnded(httpError(404, { code: 'TEAM_MANAGER_ACCESS_ENDED' }))).toBe(false)
    expect(isTeamManagerEnded(new Error('x'))).toBe(false)
    expect(isTeamManagerEnded(undefined)).toBe(false)
  })
})

describe('the read hooks', () => {
  it('reads the matches, one match and one squad from the me endpoints', async () => {
    routeApi(http, {
      'GET /me/team-manager/matches': [tmSummary()],
      'GET /me/team-manager/matches/m1': tmMatch(),
      'GET /me/team-manager/teams/t1/squad': tmSquad(),
    })
    const { Wrapper } = wrapper()
    const matches = renderHook(() => useTeamManagerMatches(), { wrapper: Wrapper })
    const match = renderHook(() => useTeamManagerMatch('m1'), { wrapper: Wrapper })
    const squad = renderHook(() => useTeamManagerSquad('t1'), { wrapper: Wrapper })
    await waitFor(() => expect(matches.result.current.data).toHaveLength(1))
    await waitFor(() => expect(match.result.current.data?.matchId).toBe('m1'))
    await waitFor(() => expect(squad.result.current.data?.teamId).toBe('t1'))
  })

  it('does not read without an id, or when disabled', () => {
    const { Wrapper } = wrapper()
    renderHook(() => useTeamManagerMatch(undefined), { wrapper: Wrapper })
    renderHook(() => useTeamManagerSquad(undefined), { wrapper: Wrapper })
    renderHook(() => useTeamManagerMatches({ enabled: false }), { wrapper: Wrapper })
    expect(http.get).not.toHaveBeenCalled()
  })

  it('never retries a 403 or 404 (an answer, not a blip)', async () => {
    routeApi(http, { 'GET /me/team-manager/matches/m1': httpError(403, { code: 'TEAM_MANAGER_ACCESS_ENDED' }) })
    const client = tmQueryClient()
    client.setDefaultOptions({ queries: { retry: undefined, retryDelay: 1 } })
    const Wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
    const { result } = renderHook(() => useTeamManagerMatch('m1'), { wrapper: Wrapper })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(http.get).toHaveBeenCalledTimes(1)
    expect(isTeamManagerEnded(result.current.error)).toBe(true)
  })
})

describe('useUpdateTeamManagerLinks', () => {
  it('PUTs the links and writes the returned match into that match\'s cache entry', async () => {
    const saved = tmMatch({ scoringUrl: 'https://score.example/m1' })
    routeApi(http, { 'PUT /me/team-manager/matches/m1/links': saved })
    const { client, Wrapper } = wrapper()
    const { result } = renderHook(() => useUpdateTeamManagerLinks('m1'), { wrapper: Wrapper })

    await act(async () => {
      await result.current.mutateAsync({ scoringUrl: 'https://score.example/m1', streamingUrl: null })
    })

    expect(http.put).toHaveBeenCalledWith('/me/team-manager/matches/m1/links', { scoringUrl: 'https://score.example/m1', streamingUrl: null })
    expect(client.getQueryData(teamManagerKeys.match('m1'))).toEqual(saved)
  })
})
