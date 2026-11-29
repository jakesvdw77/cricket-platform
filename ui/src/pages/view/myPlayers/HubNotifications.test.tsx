import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import type { MyMessageDto, MyMessagesPage } from '../../../api/myMessageApi'
import { HubNotifications } from './HubNotifications'
import { calls, httpError, newQueryClient, routeApi } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'
import { LocationProbe } from '../../../test/LocationProbe'
import { message } from '../../../test/homeFixtures'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/161, Hub: Notifications. Recent and History lists: rows, unread highlight, Mark All Read, search, paging, empty and error states.
const http = api as unknown as ApiMock
const LIST = '/me/players/k1/messages'
const SUMMARY = `${LIST}/summary`

const page = (content: MyMessageDto[], over: Partial<MyMessagesPage> = {}): MyMessagesPage => ({ content, totalElements: content.length, totalPages: 1, number: 0, size: 20, ...over })
const UNREAD = message({ id: 'u1', subject: 'Nets moved to Thursday', body: 'First line\n\nsecond   line of the text', audienceLabel: 'Under 14', read: false })
const READ = message({ id: 'r1', subject: 'Kit order', body: 'Order by Friday.', audienceLabel: 'Whole club', read: true })

function renderList(routes: Record<string, unknown>, scope: 'recent' | 'history' = 'recent', entry = '/n') {
  routeApi(http, { [`GET ${SUMMARY}`]: { unreadCount: 1 }, ...routes })
  return render(
    <QueryClientProvider client={newQueryClient()}>
      <MemoryRouter initialEntries={[entry]}>
        <HubNotifications playerKey="k1" scope={scope} />
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
const listCalls = () => calls(http.get, LIST)

beforeEach(() => vi.clearAllMocks())

describe('HubNotifications rows', () => {
  it('shows a row with the subject, a one line preview, and the audience quietly under the date', async () => {
    renderList({ [`GET ${LIST}`]: page([UNREAD, READ]) })
    const rows = await screen.findAllByTestId('notification-row')
    expect(rows).toHaveLength(2)
    expect(within(rows[0]).getByText('Nets moved to Thursday')).toBeInTheDocument()
    expect(within(rows[0]).getByTestId('notification-preview')).toHaveTextContent('First line second line of the text')
    expect(within(rows[0]).getByTestId('notification-audience')).toHaveTextContent('Under 14')
    expect(within(rows[0]).getByText('5 Nov 2026')).toBeInTheDocument()
  })

  it('highlights an unread message with a New badge and data-new, and leaves a read one plain', async () => {
    renderList({ [`GET ${LIST}`]: page([UNREAD, READ]) })
    const [unread, read] = await screen.findAllByTestId('notification-row')
    expect(unread).toHaveAttribute('data-new', 'true')
    expect(within(unread).getByTestId('notification-new')).toHaveTextContent('New')
    expect(read).toHaveAttribute('data-new', 'false')
    expect(within(read).queryByTestId('notification-new')).not.toBeInTheDocument()
  })

  it('links the whole row to the message page, carrying the page and the search', async () => {
    renderList({ [`GET ${LIST}`]: page([UNREAD], { totalElements: 40, totalPages: 2, number: 1 }) }, 'history', '/n?page=2&q=nets')
    const row = await screen.findByTestId('notification-row')
    expect(within(row).getByRole('link')).toHaveAttribute('href', '/account/players/k1/notifications/history/u1?page=2&q=nets')
  })

  it('links a Recent row without a query on the first page', async () => {
    renderList({ [`GET ${LIST}`]: page([UNREAD]) })
    expect(within(await screen.findByTestId('notification-row')).getByRole('link')).toHaveAttribute('href', '/account/players/k1/notifications/recent/u1')
  })
})

describe('HubNotifications Recent', () => {
  it('asks for the Recent scope with no search', async () => {
    renderList({ [`GET ${LIST}`]: page([UNREAD]) })
    await screen.findByTestId('notification-row')
    expect(listCalls()[0][1]).toEqual({ params: { scope: 'recent', page: 0, size: 20 } })
  })

  it('marks everything read with Mark All Read, and has no search box', async () => {
    const user = userEvent.setup()
    renderList({ [`GET ${LIST}`]: page([UNREAD]), [`POST ${LIST}/read-all`]: { marked: 1 } })
    await screen.findByTestId('notification-row')
    expect(screen.queryByRole('textbox', { name: 'Search Messages' })).not.toBeInTheDocument()
    const button = await screen.findByRole('button', { name: 'Mark All Read' })
    await waitFor(() => expect(button).toBeEnabled())
    await user.click(button)
    await waitFor(() => expect(http.post).toHaveBeenCalledWith(`${LIST}/read-all`))
  })

  it('disables Mark All Read when nothing is unread', async () => {
    renderList({ [`GET ${LIST}`]: page([READ]), [`GET ${SUMMARY}`]: { unreadCount: 0 } })
    await screen.findByTestId('notification-row')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Mark All Read' })).toBeDisabled())
  })

  it('shows an error when Mark All Read fails', async () => {
    const user = userEvent.setup()
    renderList({ [`GET ${LIST}`]: page([UNREAD]), [`POST ${LIST}/read-all`]: httpError(500) })
    await screen.findByTestId('notification-row')
    await user.click(await screen.findByRole('button', { name: 'Mark All Read' }))
    expect(await screen.findByText('The messages could not be marked as read. Please try again.')).toBeInTheDocument()
  })

  it('shows the Recent empty state', async () => {
    renderList({ [`GET ${LIST}`]: page([]), [`GET ${SUMMARY}`]: { unreadCount: 0 } })
    const empty = await screen.findByTestId('notifications-empty')
    expect(empty).toHaveTextContent('No recent messages')
    expect(empty).toHaveTextContent('Older messages are in History.')
  })
})

describe('HubNotifications History', () => {
  it('has a search box and no Mark All Read, and asks for the History scope', async () => {
    renderList({ [`GET ${LIST}`]: page([READ]) }, 'history')
    await screen.findByTestId('notification-row')
    expect(screen.getByRole('textbox', { name: 'Search Messages' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mark All Read' })).not.toBeInTheDocument()
    expect(listCalls()[0][1]).toEqual({ params: { scope: 'history', page: 0, size: 20 } })
  })

  it('debounces the search, sends it as q and starts again at page 1', async () => {
    const user = userEvent.setup()
    renderList({ [`GET ${LIST}`]: page([READ], { totalElements: 40, totalPages: 2, number: 1 }) }, 'history', '/n?page=2')
    await screen.findByTestId('notification-row')
    await user.type(screen.getByRole('textbox', { name: 'Search Messages' }), 'kit')
    // Nothing is sent per keystroke.
    expect(listCalls().some((call) => call[1].params.q)).toBe(false)
    await waitFor(() => expect(listCalls().at(-1)?.[1]).toEqual({ params: { scope: 'history', q: 'kit', page: 0, size: 20 } }))
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/n'))
    expect(screen.getByTestId('location')).not.toHaveTextContent('page=')
  })

  it('shows the "no match" line for a search with nothing found and the History empty state otherwise', async () => {
    const user = userEvent.setup()
    renderList({ [`GET ${LIST}`]: (request: { config?: { params?: Record<string, unknown> } }) => page(request.config?.params?.q ? [] : [READ]) }, 'history')
    await screen.findByTestId('notification-row')
    await user.type(screen.getByRole('textbox', { name: 'Search Messages' }), 'zzz')
    expect(await screen.findByTestId('notifications-empty')).toHaveTextContent('No messages match this search.')
  })

  it('shows "No messages yet" when History is empty', async () => {
    renderList({ [`GET ${LIST}`]: page([]) }, 'history')
    const empty = await screen.findByTestId('notifications-empty')
    expect(empty).toHaveTextContent('No messages yet')
    expect(empty).toHaveTextContent('Messages from the club will appear here.')
  })

  it('restores the search from ?q= when coming back from a message', async () => {
    renderList({ [`GET ${LIST}`]: page([READ]) }, 'history', '/n?q=kit')
    await screen.findByTestId('notification-row')
    expect(screen.getByRole('textbox', { name: 'Search Messages' })).toHaveValue('kit')
    expect(listCalls()[0][1]).toEqual({ params: { scope: 'history', q: 'kit', page: 0, size: 20 } })
  })
})

describe('HubNotifications paging', () => {
  it('hides the pager when everything fits on one page', async () => {
    renderList({ [`GET ${LIST}`]: page([UNREAD, READ]) })
    await screen.findAllByTestId('notification-row')
    expect(screen.queryByTestId('server-pager')).not.toBeInTheDocument()
  })

  it('shows the pager above the list for several pages and Next asks for the next page through the address', async () => {
    const user = userEvent.setup()
    renderList({ [`GET ${LIST}`]: (request: { config?: { params?: Record<string, unknown> } }) => page([UNREAD], { totalElements: 45, totalPages: 3, number: Number(request.config?.params?.page ?? 0) }) })
    const pager = await screen.findByTestId('server-pager')
    const list = screen.getByRole('list', { name: 'Messages' })
    expect(pager.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(pager).getByText('Page 1 of 3')).toBeInTheDocument()
    await user.click(within(pager).getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/n?page=2'))
    await waitFor(() => expect(listCalls().at(-1)?.[1]).toEqual({ params: { scope: 'recent', page: 1, size: 20 } }))
  })
})

describe('HubNotifications errors and loading', () => {
  it('shows an error with Retry that asks again and then shows the rows', async () => {
    const user = userEvent.setup()
    let fail = true
    renderList({ [`GET ${LIST}`]: () => (fail ? httpError(500) : page([UNREAD])) })
    expect(await screen.findByText('The messages could not be loaded. Please try again.')).toBeInTheDocument()
    fail = false
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByTestId('notification-row')).toBeInTheDocument()
    expect(screen.queryByText(/could not be loaded/)).not.toBeInTheDocument()
  })

  it('shows the page title while loading', () => {
    renderList({ [`GET ${LIST}`]: () => new Promise(() => undefined) })
    expect(screen.getByRole('heading', { name: 'Recent' })).toBeInTheDocument()
    expect(screen.queryByTestId('notification-row')).not.toBeInTheDocument()
  })
})
