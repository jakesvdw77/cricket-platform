import { QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from './axiosConfig'
import { httpError, routeApi } from '../test/accountTestUtils'
import type { ApiMock } from '../test/accountTestUtils'
import { scMatch, scSummary } from '../test/scorerFixtures'
import { tmQueryClient } from '../test/teamManagerFixtures'
import { isScorerEnded, scorerKeys, useScorerMatch, useScorerMatches, useUpdateScorerLinks } from './scorerApi'

vi.mock('./axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/165 (the person side): the reads and the one write, from the caller's own assignment.
const http = api as unknown as ApiMock

function wrapper(client = tmQueryClient()) {
  const Wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  return { client, Wrapper }
}

beforeEach(() => vi.clearAllMocks())

describe('isScorerEnded', () => {
  it('is true only for a 403 carrying SCORER_ACCESS_ENDED', () => {
    expect(isScorerEnded(httpError(403, { code: 'SCORER_ACCESS_ENDED' }))).toBe(true)
    expect(isScorerEnded(httpError(403, { code: 'TEAM_MANAGER_ACCESS_ENDED' }))).toBe(false)
    expect(isScorerEnded(httpError(403))).toBe(false)
    expect(isScorerEnded(httpError(404, { code: 'SCORER_ACCESS_ENDED' }))).toBe(false)
    expect(isScorerEnded(new Error('x'))).toBe(false)
    expect(isScorerEnded(undefined)).toBe(false)
  })
})

describe('the read hooks', () => {
  it('read the matches and one match from the me/scorer endpoints', async () => {
    routeApi(http, { 'GET /me/scorer/matches': [scSummary()], 'GET /me/scorer/matches/m1': scMatch() })
    const { Wrapper } = wrapper()
    const matches = renderHook(() => useScorerMatches(), { wrapper: Wrapper })
    const match = renderHook(() => useScorerMatch('m1'), { wrapper: Wrapper })
    await waitFor(() => expect(matches.result.current.data).toHaveLength(1))
    await waitFor(() => expect(match.result.current.data?.matchId).toBe('m1'))
  })

  it('do not read without an id, or when disabled', () => {
    const { Wrapper } = wrapper()
    renderHook(() => useScorerMatch(undefined), { wrapper: Wrapper })
    renderHook(() => useScorerMatches({ enabled: false }), { wrapper: Wrapper })
    expect(http.get).not.toHaveBeenCalled()
  })

  it.each([403, 404])('never retry a %s (an answer, not a blip)', async (status) => {
    routeApi(http, { 'GET /me/scorer/matches/m1': httpError(status, { code: 'SCORER_ACCESS_ENDED' }) })
    const client = tmQueryClient()
    client.setDefaultOptions({ queries: { retry: undefined, retryDelay: 1 } })
    const { Wrapper } = wrapper(client)
    const { result } = renderHook(() => useScorerMatch('m1'), { wrapper: Wrapper })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(http.get).toHaveBeenCalledTimes(1)
  })
})

describe('useUpdateScorerLinks', () => {
  it('PUTs the links and writes the returned match into that match\'s cache entry', async () => {
    const saved = scMatch({ scoringUrl: 'https://score.example/m1' })
    routeApi(http, { 'PUT /me/scorer/matches/m1/links': saved })
    const { client, Wrapper } = wrapper()
    const { result } = renderHook(() => useUpdateScorerLinks('m1'), { wrapper: Wrapper })

    await act(async () => {
      await result.current.mutateAsync({ scoringUrl: 'https://score.example/m1', streamingUrl: null })
    })

    expect(http.put).toHaveBeenCalledWith('/me/scorer/matches/m1/links', { scoringUrl: 'https://score.example/m1', streamingUrl: null })
    expect(client.getQueryData(scorerKeys.match('m1'))).toEqual(saved)
  })
})
