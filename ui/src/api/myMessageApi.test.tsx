import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from './axiosConfig'
import { getMyMessage, listMyMessages, myMessageKeys, useMarkAllMyMessagesRead, useMarkMyMessageRead, useMyMessage, useMyMessagesSummary } from './myMessageApi'
import type { MyMessageDto, MyMessagesPage } from './myMessageApi'
import { httpError, routeApi } from '../test/accountTestUtils'
import type { ApiMock } from '../test/accountTestUtils'
import { message } from '../test/homeFixtures'

vi.mock('./axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/161: the Hub Notifications reads and the optimistic mark-read. The cache is seeded by hand so the optimistic step is seen on its own.
const http = api as unknown as ApiMock
const KEY = 'k1'
const BASE = `/me/players/${KEY}/messages`

const page = (content: MyMessageDto[], over: Partial<MyMessagesPage> = {}): MyMessagesPage => ({ content, totalElements: content.length, totalPages: 1, number: 0, size: 20, ...over })
const LIST_PARAMS = { scope: 'recent', page: 0, size: 20 } as const

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  return { client, wrapper }
}

beforeEach(() => vi.clearAllMocks())

describe('myMessageKeys', () => {
  it('nests the list, summary and single keys under the player\'s messages key', () => {
    const all = myMessageKeys.all(KEY)
    expect(all).toEqual(['me', 'players', KEY, 'messages'])
    expect(myMessageKeys.summary(KEY)).toEqual([...all, 'summary'])
    expect(myMessageKeys.one(KEY, 'm1')).toEqual([...all, 'one', 'm1'])
    expect(myMessageKeys.list(KEY, { scope: 'history', q: 'nets', page: 2, size: 20 })).toEqual([...all, 'list', 'history', 'nets', 2, 20])
  })

  it('keys a list without a search as an empty search, so Recent and History do not share a cache entry', () => {
    expect(myMessageKeys.list(KEY, LIST_PARAMS)).toEqual([...myMessageKeys.all(KEY), 'list', 'recent', '', 0, 20])
    expect(myMessageKeys.list(KEY, LIST_PARAMS)).not.toEqual(myMessageKeys.list(KEY, { ...LIST_PARAMS, scope: 'history' }))
  })
})

describe('listMyMessages', () => {
  it('sends scope, page and size, and omits a blank or missing search', async () => {
    routeApi(http, { [`GET ${BASE}`]: page([]) })
    await listMyMessages(KEY, { scope: 'recent', page: 0, size: 20 })
    await listMyMessages(KEY, { scope: 'history', q: '   ', page: 1, size: 20 })
    expect(http.get).toHaveBeenNthCalledWith(1, BASE, { params: { scope: 'recent', page: 0, size: 20 } })
    expect(http.get).toHaveBeenNthCalledWith(2, BASE, { params: { scope: 'history', page: 1, size: 20 } })
  })

  it('sends the trimmed search', async () => {
    routeApi(http, { [`GET ${BASE}`]: page([]) })
    await listMyMessages(KEY, { scope: 'history', q: ' nets ', page: 0, size: 20 })
    expect(http.get).toHaveBeenCalledWith(BASE, { params: { scope: 'history', q: 'nets', page: 0, size: 20 } })
  })
})

describe('reads', () => {
  it('reads one message and the summary from their own URLs', async () => {
    routeApi(http, { [`GET ${BASE}/m1`]: message(), [`GET ${BASE}/summary`]: { unreadCount: 4 } })
    expect((await getMyMessage(KEY, 'm1')).subject).toBe('Nets moved to Thursday')
    const { wrapper } = setup()
    const { result } = renderHook(() => useMyMessagesSummary(KEY), { wrapper })
    await waitFor(() => expect(result.current.data).toEqual({ unreadCount: 4 }))
  })

  it('useMyMessage does not fetch without a message id and does not retry a 404', async () => {
    routeApi(http, {})
    const { wrapper } = setup()
    renderHook(() => useMyMessage(KEY, undefined), { wrapper })
    expect(http.get).not.toHaveBeenCalled()
    const missing = renderHook(() => useMyMessage(KEY, 'gone'), { wrapper })
    await waitFor(() => expect(missing.result.current.isError).toBe(true))
    expect(http.get).toHaveBeenCalledTimes(1)
  })
})

describe('useMarkMyMessageRead', () => {
  const seed = (client: QueryClient, unread = 3) => {
    client.setQueryData(myMessageKeys.list(KEY, LIST_PARAMS), page([message({ id: 'm1' }), message({ id: 'm2', read: true })]))
    client.setQueryData(myMessageKeys.one(KEY, 'm1'), message({ id: 'm1' }))
    client.setQueryData(myMessageKeys.summary(KEY), { unreadCount: unread })
  }

  it('patches the list row, the single message and the summary at once, then posts the read', async () => {
    let release: () => void = () => undefined
    routeApi(http, { [`POST ${BASE}/m1/read`]: () => new Promise((resolve) => (release = () => resolve(undefined))), [`GET ${BASE}/summary`]: { unreadCount: 2 } })
    const { client, wrapper } = setup()
    seed(client)
    const { result } = renderHook(() => useMarkMyMessageRead(KEY), { wrapper })
    act(() => result.current.mutate('m1'))
    await waitFor(() => expect(client.getQueryData<MyMessagesPage>(myMessageKeys.list(KEY, LIST_PARAMS))?.content[0].read).toBe(true))
    expect(client.getQueryData<MyMessageDto>(myMessageKeys.one(KEY, 'm1'))?.read).toBe(true)
    expect(client.getQueryData(myMessageKeys.summary(KEY))).toEqual({ unreadCount: 2 })
    expect(http.post).toHaveBeenCalledWith(`${BASE}/m1/read`)
    act(() => release())
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })

  it('does not lower the count for a message that was already read, nor go below zero', async () => {
    routeApi(http, { [`POST ${BASE}/m2/read`]: undefined, [`GET ${BASE}/summary`]: { unreadCount: 3 } })
    const { client, wrapper } = setup()
    seed(client)
    const { result } = renderHook(() => useMarkMyMessageRead(KEY), { wrapper })
    await act(() => result.current.mutateAsync('m2'))
    expect(client.getQueryData(myMessageKeys.summary(KEY))).toEqual({ unreadCount: 3 })

    routeApi(http, { [`POST ${BASE}/m1/read`]: undefined, [`GET ${BASE}/summary`]: { unreadCount: 0 } })
    client.setQueryData(myMessageKeys.summary(KEY), { unreadCount: 0 })
    await act(() => result.current.mutateAsync('m1'))
    expect(client.getQueryData(myMessageKeys.summary(KEY))).toEqual({ unreadCount: 0 })
  })

  it('puts the row, the message and the count back when the post fails', async () => {
    routeApi(http, { [`POST ${BASE}/m1/read`]: httpError(500), [`GET ${BASE}/summary`]: { unreadCount: 3 } })
    const { client, wrapper } = setup()
    seed(client)
    const { result } = renderHook(() => useMarkMyMessageRead(KEY), { wrapper })
    await act(async () => {
      await result.current.mutateAsync('m1').catch(() => undefined)
    })
    expect(client.getQueryData<MyMessagesPage>(myMessageKeys.list(KEY, LIST_PARAMS))?.content[0].read).toBe(false)
    expect(client.getQueryData<MyMessageDto>(myMessageKeys.one(KEY, 'm1'))?.read).toBe(false)
    expect(client.getQueryData(myMessageKeys.summary(KEY))).toEqual({ unreadCount: 3 })
  })
})

describe('useMarkAllMyMessagesRead', () => {
  it('posts read-all and invalidates the lists, the single messages and the summary', async () => {
    routeApi(http, { [`POST ${BASE}/read-all`]: { marked: 5 } })
    const { client, wrapper } = setup()
    client.setQueryData(myMessageKeys.list(KEY, LIST_PARAMS), page([message()]))
    client.setQueryData(myMessageKeys.one(KEY, 'm1'), message())
    client.setQueryData(myMessageKeys.summary(KEY), { unreadCount: 5 })
    const { result } = renderHook(() => useMarkAllMyMessagesRead(KEY), { wrapper })
    await act(() => result.current.mutateAsync())
    expect(http.post).toHaveBeenCalledWith(`${BASE}/read-all`)
    for (const key of [myMessageKeys.list(KEY, LIST_PARAMS), myMessageKeys.one(KEY, 'm1'), myMessageKeys.summary(KEY)]) {
      expect(client.getQueryState(key)?.isInvalidated).toBe(true)
    }
  })
})
