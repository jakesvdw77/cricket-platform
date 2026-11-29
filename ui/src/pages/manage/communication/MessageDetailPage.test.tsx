import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CommunicationPage from './CommunicationPage'
import MessageDetailPage from './MessageDetailPage'
import api from '../../../api/axiosConfig'
import type { Message, MessageRecipient } from '../../../api/messageApi'
import { accessWith, makeFullMessage, makeMessage, makeRecipient, renderCommunication, springPage } from '../../../test/communicationFixtures'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }))
const http = api as unknown as { get: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn> }

const BASE = '/manage/clubs/club-1/messages'
const SEND = accessWith('COMMUNICATION_VIEW', 'COMMUNICATION_SEND')

let message: Message
let recipients: (params: { status: string; page: number; size: number }) => ReturnType<typeof springPage<MessageRecipient>>

function renderDetail(entry = '/manage/communication/m1') {
  return renderCommunication(
    entry,
    SEND,
    <>
      <Route path="communication/:messageId" element={<MessageDetailPage />} />
      <Route path="communication" element={<CommunicationPage />} />
    </>,
  )
}

const recipientCalls = () => http.get.mock.calls.filter(([url]) => url === `${BASE}/m1/recipients`).map(([, config]) => config.params)

beforeEach(() => {
  vi.clearAllMocks()
  message = makeFullMessage({ id: 'm1', recipientCount: 12, readCount: 5 })
  recipients = ({ status }) => springPage([makeRecipient({ playerName: `A ${status}` })])
  http.get.mockImplementation(async (url: string, config?: { params: { status: string; page: number; size: number } }) => {
    if (url === `${BASE}/m1`) return { data: message }
    if (url === `${BASE}/m1/recipients`) return { data: recipients(config!.params) }
    if (url === BASE) return { data: springPage([makeMessage()]) }
    throw new Error(`unexpected GET ${url}`)
  })
  http.delete.mockResolvedValue({ data: undefined })
})

// docs/specs/161-communication.md (Message page, Read By tab)
describe('MessageDetailPage', () => {
  it('shows the subject, audience, sender and the full text as plain text on the Message tab', async () => {
    renderDetail()
    expect(await screen.findByRole('heading', { name: /Kit collection/ })).toBeInTheDocument()
    expect(screen.getByText('Section: U13')).toBeInTheDocument()
    expect(screen.getByText(/Sent By Pat Manager/)).toBeInTheDocument()
    const body = screen.getByTestId('message-body')
    // markup and links appear literally, never rendered or linked
    expect(body).toHaveTextContent('<b>not bold</b> https://example.com')
    expect(body.querySelector('b, a')).toBeNull()
    expect(recipientCalls()).toHaveLength(0)
  })

  it('shows the Reached, Read and Not Read figures', async () => {
    renderDetail()
    await screen.findByTestId('message-body')
    expect(screen.getByTestId('message-figure-reached')).toHaveTextContent('12')
    expect(screen.getByTestId('message-figure-read')).toHaveTextContent('5')
    expect(screen.getByTestId('message-figure-not-read')).toHaveTextContent('7')
  })

  it('never shows a negative Not Read figure', async () => {
    message = makeFullMessage({ recipientCount: 3, readCount: 4 })
    renderDetail()
    await screen.findByTestId('message-body')
    expect(screen.getByTestId('message-figure-not-read')).toHaveTextContent('0')
  })

  it('the Read By tab is in the address and loads the first page of recipients', async () => {
    renderDetail()
    await userEvent.click(await screen.findByRole('tab', { name: 'Read By' }))
    expect(await screen.findByText('A all')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/manage/communication/m1?tab=readby')
    expect(recipientCalls()).toEqual([{ status: 'all', page: 0, size: 20 }])
    expect(screen.queryByTestId('message-body')).not.toBeInTheDocument()
    expect(screen.getByTestId('message-read-note')).toBeInTheDocument()
  })

  it('opens straight on Read By from the address, with the status filter', async () => {
    renderDetail('/manage/communication/m1?tab=readby&status=unread')
    expect(await screen.findByText('A unread')).toBeInTheDocument()
    expect(recipientCalls()).toEqual([{ status: 'unread', page: 0, size: 20 }])
    expect(screen.getByRole('button', { name: 'Unread' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('clicking the Read figure opens Read By filtered to Read; Not Read filters to Unread; Reached shows All', async () => {
    renderDetail()
    await userEvent.click(await screen.findByTestId('message-figure-read'))
    expect(await screen.findByText('A read')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/manage/communication/m1?tab=readby&status=read')

    await userEvent.click(screen.getByTestId('message-figure-not-read'))
    expect(await screen.findByText('A unread')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('status=unread')

    await userEvent.click(screen.getByTestId('message-figure-reached'))
    expect(await screen.findByText('A all')).toBeInTheDocument()
    expect(screen.getByTestId('location').textContent).not.toContain('status=')
  })

  it('the All / Read / Unread switch filters and resets the page', async () => {
    recipients = ({ page }) => springPage([makeRecipient({ playerName: `Row ${page}` })], { number: page, totalElements: 45, totalPages: 3 })
    renderDetail('/manage/communication/m1?tab=readby&page=3')
    expect(await screen.findByText('Row 2')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Read' }))
    await waitFor(() => expect(recipientCalls().pop()).toEqual({ status: 'read', page: 0, size: 20 }))
    expect(screen.getByTestId('location').textContent).not.toContain('page=')
  })

  it('pages the recipients on the server and keeps the page in the address', async () => {
    recipients = ({ page }) => springPage([makeRecipient({ playerName: `Row ${page}` })], { number: page, totalElements: 45, totalPages: 3 })
    renderDetail('/manage/communication/m1?tab=readby')
    expect(await screen.findByText('Row 0')).toBeInTheDocument()
    expect(screen.getByText('1 to 20 of 45')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('Row 1')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('page=2')
    expect(recipientCalls().pop()).toEqual({ status: 'all', page: 1, size: 20 })
  })

  it('shows Read and Not Read for each recipient', async () => {
    recipients = () =>
      springPage([makeRecipient({ playerName: 'Sam Smith', read: true, readAt: '2026-11-21T10:00:00Z' }), makeRecipient({ playerProfileId: 'p2', playerName: 'Alex Jones' })])
    renderDetail('/manage/communication/m1?tab=readby')
    await screen.findByText('Sam Smith')
    const [read, unread] = screen.getAllByTestId('message-recipient-row')
    expect(within(read).getAllByText(/^Read, /).length).toBeGreaterThan(0)
    expect(within(unread).getAllByText('Not Read').length).toBeGreaterThan(0)
  })

  it.each([
    ['all', 'This message reached nobody.'],
    ['read', 'Nobody has read this message yet.'],
    ['unread', 'Everyone has read this message.'],
  ])('shows the empty text for the %s filter inside the card', async (status, text) => {
    recipients = () => springPage<MessageRecipient>([])
    renderDetail(`/manage/communication/m1?tab=readby&status=${status}`)
    const empty = await screen.findByTestId('message-recipients-empty')
    expect(empty).toHaveTextContent(text)
    expect(screen.getByTestId('message-recipients-fused-card')).toContainElement(empty)
    expect(screen.queryByTestId('server-pager')).not.toBeInTheDocument()
  })

  it('says so when the recipients cannot load', async () => {
    http.get.mockImplementation(async (url: string) => {
      if (url === `${BASE}/m1`) return { data: message }
      throw new Error('boom')
    })
    renderDetail('/manage/communication/m1?tab=readby')
    expect(await screen.findByText("Couldn't load who read this")).toBeInTheDocument()
  })

  it('says so when the message is not available (deleted or outside the manager area)', async () => {
    http.get.mockRejectedValue({ isAxiosError: true, response: { status: 404, data: {} } })
    renderDetail()
    expect(await screen.findByText("Couldn't load this message")).toBeInTheDocument()
  })

  describe('Manage Message menu', () => {
    it('offers Delete Message when the server says the caller may delete', async () => {
      renderDetail()
      await userEvent.click(await screen.findByRole('button', { name: 'Manage Message' }))
      expect(await screen.findByRole('menuitem', { name: /Delete Message/ })).toBeInTheDocument()
    })

    it('is hidden altogether when the caller may not delete', async () => {
      message = makeFullMessage({ canDelete: false })
      renderDetail()
      await screen.findByTestId('message-body')
      expect(screen.queryByRole('button', { name: 'Manage Message' })).not.toBeInTheDocument()
    })

    it('confirms with the exact copy, deletes, returns to the list and says "Message deleted"', async () => {
      renderDetail('/manage/communication/m1?returnTo=%2Fmanage%2Fcommunication%3Faudience%3DSECTION&returnLabel=Communication')
      await userEvent.click(await screen.findByRole('button', { name: 'Manage Message' }))
      await userEvent.click(await screen.findByRole('menuitem', { name: /Delete Message/ }))
      const dialog = await screen.findByRole('dialog')
      expect(within(dialog).getByText('Delete this message?')).toBeInTheDocument()
      expect(within(dialog).getByText('It disappears from every inbox, including those who already read it.')).toBeInTheDocument()
      expect(http.delete).not.toHaveBeenCalled()

      await userEvent.click(within(dialog).getByRole('button', { name: 'Delete Message' }))
      await waitFor(() => expect(http.delete).toHaveBeenCalledWith(`${BASE}/m1`))
      expect(await screen.findByText('Message deleted')).toBeInTheDocument()
      expect(screen.getByTestId('location')).toHaveTextContent('/manage/communication')
      expect(screen.getByRole('table', { name: 'Messages' })).toBeInTheDocument()
    })

    it('cancelling the confirmation deletes nothing', async () => {
      renderDetail()
      await userEvent.click(await screen.findByRole('button', { name: 'Manage Message' }))
      await userEvent.click(await screen.findByRole('menuitem', { name: /Delete Message/ }))
      await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /Cancel/ }))
      expect(http.delete).not.toHaveBeenCalled()
    })

    it('stays on the page and shows the server reason when the delete is refused', async () => {
      http.delete.mockRejectedValue({ isAxiosError: true, response: { status: 403, data: { detail: 'Only the sender may delete this message.' } } })
      renderDetail()
      await userEvent.click(await screen.findByRole('button', { name: 'Manage Message' }))
      await userEvent.click(await screen.findByRole('menuitem', { name: /Delete Message/ }))
      await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete Message' }))
      expect(await screen.findByText('Only the sender may delete this message.')).toBeInTheDocument()
      expect(screen.getByTestId('message-body')).toBeInTheDocument()
    })
  })
})
