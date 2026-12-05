import { QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from './axiosConfig'
import { newQueryClient, routeApi } from '../test/accountTestUtils'
import type { ApiMock } from '../test/accountTestUtils'
import { scAssignment } from '../test/scorerFixtures'
import { scorersKey, useAddScorer, useRemoveScorer, useScorerAssignments } from './scorerAssignmentApi'

vi.mock('./axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() } }))

// docs/specs/165 (manager side): the list, the assign and the remove, and what a change refreshes.
const http = api as unknown as ApiMock

function setup() {
  const client = newQueryClient()
  const Wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  return { client, Wrapper }
}

const REFRESHED = [['managed-club', 'c1', 'matches'], ['managed-club', 'c1', 'team-selection'], ['managed-club', 'c1', 'team-managers', 'recent-people']]

beforeEach(() => vi.clearAllMocks())

describe('scorer assignment hooks', () => {
  it('lists the scorers of one match, and not without a club, a match or when disabled', async () => {
    routeApi(http, { 'GET /manage/clubs/c1/matches/m1/scorers': [scAssignment()] })
    const { Wrapper } = setup()
    const list = renderHook(() => useScorerAssignments('c1', 'm1'), { wrapper: Wrapper })
    await waitFor(() => expect(list.result.current.data).toHaveLength(1))

    http.get.mockClear()
    renderHook(() => useScorerAssignments(undefined, 'm1'), { wrapper: Wrapper })
    renderHook(() => useScorerAssignments('c1', undefined), { wrapper: Wrapper })
    renderHook(() => useScorerAssignments('c2', 'm2', false), { wrapper: Wrapper })
    expect(http.get).not.toHaveBeenCalled()
  })

  it('adding posts the input and refreshes the matches, team selection and Assigned Before', async () => {
    routeApi(http, { 'POST /manage/clubs/c1/matches/m1/scorers': { assignment: scAssignment(), accountExisted: true, invitationSent: false, invitationFailed: false } })
    const { client, Wrapper } = setup()
    const spy = vi.spyOn(client, 'invalidateQueries')
    const { result } = renderHook(() => useAddScorer('c1', 'm1'), { wrapper: Wrapper })
    const input = { email: 'a@x.co', firstName: 'A', lastName: 'B' }

    await act(async () => {
      await result.current.mutateAsync(input)
    })

    expect(http.post).toHaveBeenCalledWith('/manage/clubs/c1/matches/m1/scorers', input)
    expect(spy.mock.calls.map((call) => call[0]?.queryKey)).toEqual(expect.arrayContaining(REFRESHED))
  })

  it('removing deletes the assignment and refreshes the same lists', async () => {
    routeApi(http, { 'DELETE /manage/clubs/c1/scorers/a1': undefined })
    const { client, Wrapper } = setup()
    const spy = vi.spyOn(client, 'invalidateQueries')
    const { result } = renderHook(() => useRemoveScorer('c1'), { wrapper: Wrapper })
    await act(async () => {
      await result.current.mutateAsync('a1')
    })
    expect(http.delete).toHaveBeenCalledWith('/manage/clubs/c1/scorers/a1')
    expect(spy.mock.calls.map((call) => call[0]?.queryKey)).toEqual(expect.arrayContaining(REFRESHED))
  })

  it('keys are scoped by club and match', () => {
    expect(scorersKey('c1', 'm1')).not.toEqual(scorersKey('c1', 'm2'))
    expect(scorersKey('c1', 'm1')).toEqual(['managed-club', 'c1', 'matches', 'm1', 'scorers'])
  })
})
