import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from './axiosConfig'

// docs/specs/161-communication.md: messages from managers to players. This file is the manager side
// (`/manage/clubs/{clubId}/messages`); the Hub side joins it in a later slice. Mirrors MessageSummaryDto, MessageDto,
// MessageAudiencesDto and SendMessageRequest. A list is always one server page: the browser never slices a larger list.

export type MessageAudienceType = 'CLUB' | 'SECTION' | 'TEAM' | 'PLAYER'

// The shape of a Spring Data Page<T> response (only the fields the UI reads).
export interface SpringPage<T> {
  content: T[]
  // 0-based page index.
  number: number
  size: number
  totalElements: number
  totalPages: number
}

export interface MessageSummary {
  id: string
  subject: string
  audienceType: MessageAudienceType
  // Written at send time ("Section: U13"), so a later rename does not rewrite history.
  audienceLabel: string
  sentAt: string
  sentByName: string
  recipientCount: number
  readCount: number
  // The start of the body for the list row. Optional: the list falls back to no snippet when the server does not send one.
  snippet?: string | null
  // True when the caller may delete it (the sender, or full Send access over the whole audience).
  canDelete: boolean
}

export interface Message extends MessageSummary {
  body: string
}

export interface MessageAudiences {
  // True only with a club-wide grant.
  club: boolean
  sections: { id: string; name: string }[]
  teams: { id: string; name: string; sectionId: string }[]
}

export interface SendMessageRequest {
  audienceType: MessageAudienceType
  sectionId?: string
  teamId?: string
  playerProfileId?: string
  subject: string
  body: string
}

export interface MessageListParams {
  page: number
  size: number
  audienceType: MessageAudienceType | null
  q: string
}

// One row of the Read By list (docs/specs/161): read is per player, so this is which players have read it.
export interface MessageRecipient {
  playerProfileId: string
  playerName: string
  read: boolean
  readAt: string | null
}

export type RecipientStatus = 'all' | 'read' | 'unread'

export interface MessageRecipientParams {
  status: RecipientStatus
  // 0-based.
  page: number
  size: number
}

export const MESSAGE_PAGE_SIZE = 20
export const MESSAGE_SUBJECT_MAX = 120
export const MESSAGE_BODY_MAX = 2000

const messagesPath = (clubId: string) => `/manage/clubs/${clubId}/messages`

export const messageKeys = {
  all: (clubId: string) => ['managed-club', clubId, 'messages'] as const,
  list: (clubId: string, params: MessageListParams) =>
    [...messageKeys.all(clubId), 'list', params.page, params.size, params.audienceType, params.q] as const,
  detail: (clubId: string, messageId: string) => [...messageKeys.all(clubId), 'detail', messageId] as const,
  recipients: (clubId: string, messageId: string, params: MessageRecipientParams) =>
    [...messageKeys.all(clubId), 'recipients', messageId, params.status, params.page, params.size] as const,
  audiences: (clubId: string) => [...messageKeys.all(clubId), 'audiences'] as const,
}

export async function listMessages(clubId: string, params: MessageListParams): Promise<SpringPage<MessageSummary>> {
  const query: Record<string, string | number> = { page: params.page, size: params.size }
  if (params.audienceType) query.audienceType = params.audienceType
  if (params.q.trim()) query.q = params.q.trim()
  const { data } = await api.get<SpringPage<MessageSummary>>(messagesPath(clubId), { params: query })
  return data
}

export async function getMessage(clubId: string, messageId: string): Promise<Message> {
  const { data } = await api.get<Message>(`${messagesPath(clubId)}/${messageId}`)
  return data
}

export async function listMessageRecipients(
  clubId: string,
  messageId: string,
  params: MessageRecipientParams,
): Promise<SpringPage<MessageRecipient>> {
  const { data } = await api.get<SpringPage<MessageRecipient>>(`${messagesPath(clubId)}/${messageId}/recipients`, {
    params: { status: params.status, page: params.page, size: params.size },
  })
  return data
}

export async function getMessageAudiences(clubId: string): Promise<MessageAudiences> {
  const { data } = await api.get<MessageAudiences>(`${messagesPath(clubId)}/audiences`)
  return data
}

// Returns the summary of the new message; `recipientCount` is the number of players it reached.
export async function sendMessage(clubId: string, request: SendMessageRequest): Promise<MessageSummary> {
  const { data } = await api.post<MessageSummary>(messagesPath(clubId), request)
  return data
}

export async function deleteMessage(clubId: string, messageId: string): Promise<void> {
  await api.delete(`${messagesPath(clubId)}/${messageId}`)
}

export function useMessages(clubId: string | undefined, params: MessageListParams) {
  return useQuery({
    queryKey: messageKeys.list(clubId ?? '', params),
    queryFn: () => listMessages(clubId as string, params),
    enabled: Boolean(clubId),
    placeholderData: keepPreviousData,
    retry: false,
  })
}

export function useMessage(clubId: string | undefined, messageId: string | null) {
  return useQuery({
    queryKey: messageKeys.detail(clubId ?? '', messageId ?? ''),
    queryFn: () => getMessage(clubId as string, messageId as string),
    enabled: Boolean(clubId) && Boolean(messageId),
    retry: false,
  })
}

export function useMessageRecipients(clubId: string | undefined, messageId: string | undefined, params: MessageRecipientParams) {
  return useQuery({
    queryKey: messageKeys.recipients(clubId ?? '', messageId ?? '', params),
    queryFn: () => listMessageRecipients(clubId as string, messageId as string, params),
    enabled: Boolean(clubId) && Boolean(messageId),
    placeholderData: keepPreviousData,
    retry: false,
  })
}

export function useMessageAudiences(clubId: string | undefined) {
  return useQuery({
    queryKey: messageKeys.audiences(clubId ?? ''),
    queryFn: () => getMessageAudiences(clubId as string),
    enabled: Boolean(clubId),
    retry: false,
  })
}

export function useSendMessage(clubId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request: SendMessageRequest) => sendMessage(clubId, request),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: messageKeys.all(clubId) }),
  })
}

export function useDeleteMessage(clubId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (messageId: string) => deleteMessage(clubId, messageId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: messageKeys.all(clubId) }),
  })
}
