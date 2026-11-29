import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import api from './axiosConfig'

// docs/specs/161-communication.md: the Player Hub's Notifications. Backend: /api/v1/me/players/{playerKey}/messages, authorised from
// the caller's own held player (the club comes from the player, never the request). Mirrors MyMessageDto and MyMessagesSummaryDto.
export interface MyMessageDto {
  id: string
  subject: string
  body: string
  audienceLabel: string
  sentAt: string
  read: boolean
}

export interface MyMessagesSummaryDto {
  unreadCount: number
}

export interface MyMessagesMarkedDto {
  marked: number
}

// Recent is the short list the server picks (docs/specs/161); History is every message, searchable.
export type MyMessageScope = 'recent' | 'history'

// A Spring Data Page: `number` is the 0-based page.
export interface MyMessagesPage {
  content: MyMessageDto[]
  totalElements: number
  totalPages: number
  number: number
  size: number
}

export interface MyMessageListParams {
  scope: MyMessageScope
  q?: string
  page: number
  size: number
}

export const MY_MESSAGES_PAGE_SIZE = 20

const base = (playerKey: string) => `/me/players/${playerKey}/messages`

export const myMessageKeys = {
  all: (playerKey: string) => ['me', 'players', playerKey, 'messages'] as const,
  list: (playerKey: string, params: MyMessageListParams) => ['me', 'players', playerKey, 'messages', 'list', params.scope, params.q ?? '', params.page, params.size] as const,
  summary: (playerKey: string) => ['me', 'players', playerKey, 'messages', 'summary'] as const,
  one: (playerKey: string, messageId: string) => ['me', 'players', playerKey, 'messages', 'one', messageId] as const,
}

export async function listMyMessages(playerKey: string, params: MyMessageListParams): Promise<MyMessagesPage> {
  const q = params.q?.trim()
  const { data } = await api.get<MyMessagesPage>(base(playerKey), { params: { scope: params.scope, ...(q ? { q } : {}), page: params.page, size: params.size } })
  return data
}

export async function getMyMessagesSummary(playerKey: string): Promise<MyMessagesSummaryDto> {
  const { data } = await api.get<MyMessagesSummaryDto>(`${base(playerKey)}/summary`)
  return data
}

export async function getMyMessage(playerKey: string, messageId: string): Promise<MyMessageDto> {
  const { data } = await api.get<MyMessageDto>(`${base(playerKey)}/${messageId}`)
  return data
}

export async function markMyMessageRead(playerKey: string, messageId: string): Promise<void> {
  await api.post(`${base(playerKey)}/${messageId}/read`)
}

export async function markAllMyMessagesRead(playerKey: string): Promise<MyMessagesMarkedDto> {
  const { data } = await api.post<MyMessagesMarkedDto>(`${base(playerKey)}/read-all`)
  return data
}

// One message in full (the message page). A 404 (not a recipient, or deleted) is an error the page shows as not available.
export function useMyMessage(playerKey: string | undefined, messageId: string | undefined) {
  return useQuery({
    queryKey: myMessageKeys.one(playerKey ?? '', messageId ?? ''),
    queryFn: () => getMyMessage(playerKey as string, messageId as string),
    enabled: Boolean(playerKey && messageId),
    retry: false,
  })
}

export function useMyMessages(playerKey: string | undefined, params: MyMessageListParams) {
  return useQuery({
    queryKey: myMessageKeys.list(playerKey ?? '', params),
    queryFn: () => listMyMessages(playerKey as string, params),
    enabled: Boolean(playerKey),
    placeholderData: keepPreviousData,
    retry: false,
  })
}

// The menu pill and the Mark All Read button read this one count; it drops as soon as a message is opened (the optimistic update in useMarkMyMessageRead).
export function useMyMessagesSummary(playerKey: string | undefined) {
  return useQuery({
    queryKey: myMessageKeys.summary(playerKey ?? ''),
    queryFn: () => getMyMessagesSummary(playerKey as string),
    enabled: Boolean(playerKey),
    retry: false,
  })
}

type ListCache = [readonly unknown[], MyMessagesPage | undefined][]
interface ReadSnapshot {
  lists: ListCache
  one: MyMessageDto | undefined
  summary: MyMessagesSummaryDto | undefined
}

// Marks one message read in every cached list page and in its own single-message cache, and drops the summary count by one when it was unread
// (never below zero).
function applyRead(queryClient: QueryClient, playerKey: string, messageId: string): ReadSnapshot {
  const lists = queryClient.getQueriesData<MyMessagesPage>({ queryKey: [...myMessageKeys.all(playerKey), 'list'] })
  const summary = queryClient.getQueryData<MyMessagesSummaryDto>(myMessageKeys.summary(playerKey))
  const one = queryClient.getQueryData<MyMessageDto>(myMessageKeys.one(playerKey, messageId))
  const wasUnread = Boolean(one && !one.read) || lists.some(([, page]) => page?.content.some((message) => message.id === messageId && !message.read))
  if (one) queryClient.setQueryData<MyMessageDto>(myMessageKeys.one(playerKey, messageId), { ...one, read: true })
  for (const [key, page] of lists) {
    if (!page) continue
    queryClient.setQueryData<MyMessagesPage>(key, { ...page, content: page.content.map((message) => (message.id === messageId ? { ...message, read: true } : message)) })
  }
  if (summary && wasUnread) queryClient.setQueryData<MyMessagesSummaryDto>(myMessageKeys.summary(playerKey), { unreadCount: Math.max(summary.unreadCount - 1, 0) })
  return { lists, one, summary }
}

function restore(queryClient: QueryClient, playerKey: string, messageId: string, snapshot: ReadSnapshot) {
  for (const [key, page] of snapshot.lists) queryClient.setQueryData(key, page)
  if (snapshot.one) queryClient.setQueryData(myMessageKeys.one(playerKey, messageId), snapshot.one)
  if (snapshot.summary) queryClient.setQueryData(myMessageKeys.summary(playerKey), snapshot.summary)
}

// Optimistic: the row and the count change at once, the POST follows, and a failure puts both back.
export function useMarkMyMessageRead(playerKey: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (messageId: string) => markMyMessageRead(playerKey, messageId),
    onMutate: async (messageId) => {
      await queryClient.cancelQueries({ queryKey: myMessageKeys.all(playerKey) })
      return applyRead(queryClient, playerKey, messageId)
    },
    onError: (_error, messageId, snapshot) => {
      if (snapshot) restore(queryClient, playerKey, messageId, snapshot)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: myMessageKeys.summary(playerKey) }),
  })
}

// Marks every unread message of the player read; the lists, the single messages and the summary are all refetched.
export function useMarkAllMyMessagesRead(playerKey: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => markAllMyMessagesRead(playerKey),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: myMessageKeys.all(playerKey) }),
  })
}
