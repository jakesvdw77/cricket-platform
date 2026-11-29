import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from './axiosConfig'
import { deleteMessage, getMessage, getMessageAudiences, listMessageRecipients, listMessages, messageKeys, sendMessage } from './messageApi'

vi.mock('./axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }))
const http = api as unknown as { get: ReturnType<typeof vi.fn>; post: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn> }

beforeEach(() => {
  vi.clearAllMocks()
  http.get.mockResolvedValue({ data: {} })
  http.post.mockResolvedValue({ data: { id: 'm1' } })
  http.delete.mockResolvedValue({ data: undefined })
})

// docs/specs/161-communication.md: the manager side of messages, always one server page.
describe('messageApi', () => {
  it('lists a page, sending the audience and a trimmed search only when set', async () => {
    await listMessages('c1', { page: 2, size: 20, audienceType: 'TEAM', q: ' kit ' })
    expect(http.get).toHaveBeenLastCalledWith('/manage/clubs/c1/messages', { params: { page: 2, size: 20, audienceType: 'TEAM', q: 'kit' } })
    await listMessages('c1', { page: 0, size: 20, audienceType: null, q: '  ' })
    expect(http.get).toHaveBeenLastCalledWith('/manage/clubs/c1/messages', { params: { page: 0, size: 20 } })
  })

  it('reads one message and the audiences', async () => {
    await getMessage('c1', 'm1')
    expect(http.get).toHaveBeenLastCalledWith('/manage/clubs/c1/messages/m1')
    await getMessageAudiences('c1')
    expect(http.get).toHaveBeenLastCalledWith('/manage/clubs/c1/messages/audiences')
  })

  it('lists recipients with status and 0-based page', async () => {
    await listMessageRecipients('c1', 'm1', { status: 'unread', page: 1, size: 20 })
    expect(http.get).toHaveBeenLastCalledWith('/manage/clubs/c1/messages/m1/recipients', { params: { status: 'unread', page: 1, size: 20 } })
  })

  it('sends a message and returns the summary', async () => {
    const request = { audienceType: 'CLUB' as const, subject: 'Hi', body: 'There' }
    const result = await sendMessage('c1', request)
    expect(http.post).toHaveBeenCalledWith('/manage/clubs/c1/messages', request)
    expect(result).toEqual({ id: 'm1' })
  })

  it('deletes a message by id', async () => {
    await deleteMessage('c1', 'm1')
    expect(http.delete).toHaveBeenCalledWith('/manage/clubs/c1/messages/m1')
  })

  it('builds query keys under one club prefix so one invalidation covers every list', () => {
    const prefix = messageKeys.all('c1')
    expect(prefix).toEqual(['managed-club', 'c1', 'messages'])
    expect(messageKeys.list('c1', { page: 1, size: 20, audienceType: 'TEAM', q: 'x' })).toEqual([...prefix, 'list', 1, 20, 'TEAM', 'x'])
    expect(messageKeys.detail('c1', 'm1')).toEqual([...prefix, 'detail', 'm1'])
    expect(messageKeys.recipients('c1', 'm1', { status: 'read', page: 0, size: 20 })).toEqual([...prefix, 'recipients', 'm1', 'read', 0, 20])
    expect(messageKeys.audiences('c1')).toEqual([...prefix, 'audiences'])
    // different filters or pages never share a cache entry
    expect(messageKeys.list('c1', { page: 0, size: 20, audienceType: null, q: '' })).not.toEqual(
      messageKeys.list('c1', { page: 1, size: 20, audienceType: null, q: '' }),
    )
  })
})
