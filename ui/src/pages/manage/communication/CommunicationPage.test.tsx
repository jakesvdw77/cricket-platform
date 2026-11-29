import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CommunicationPage from './CommunicationPage'
import api from '../../../api/axiosConfig'
import { accessWith, makeMessage, renderCommunication, springPage } from '../../../test/communicationFixtures'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }))
const http = api as unknown as { get: ReturnType<typeof vi.fn>; delete: ReturnType<typeof vi.fn> }

const SEND = accessWith('COMMUNICATION_VIEW', 'COMMUNICATION_SEND')
const VIEW_ONLY = accessWith('COMMUNICATION_VIEW')

function renderPage(entry = '/manage/communication', access = SEND) {
  return renderCommunication(
    entry,
    access,
    <>
      <Route path="communication" element={<CommunicationPage />} />
      <Route path="communication/new" element={<div>Compose Page</div>} />
      <Route path="communication/:messageId" element={<div>Message Page</div>} />
    </>,
  )
}

const lastListParams = () => {
  const calls = http.get.mock.calls.filter(([url]) => url === '/manage/clubs/club-1/messages')
  return calls[calls.length - 1][1].params as Record<string, unknown>
}

beforeEach(() => {
  vi.clearAllMocks()
  http.get.mockImplementation(async () => ({ data: springPage([makeMessage({ id: 'm1' }), makeMessage({ id: 'm2', subject: 'Match shirts', canDelete: false })]) }))
  http.delete.mockResolvedValue({ data: undefined })
})

// docs/specs/161-communication.md: the manager list, server paged, with the Cards and List views.
describe('CommunicationPage', () => {
  it('opens in the List view by default, with a link per message carrying returnTo', async () => {
    renderPage('/manage/communication?audience=TEAM&page=2')
    const link = await screen.findByRole('link', { name: 'Kit collection' })
    const href = link.getAttribute('href') as string
    expect(href.startsWith('/manage/communication/m1?')).toBe(true)
    const params = new URLSearchParams(href.split('?')[1])
    expect(params.get('returnTo')).toBe('/manage/communication?audience=TEAM&page=2')
    expect(params.get('returnLabel')).toBe('Communication')
    expect(screen.getByRole('table', { name: 'Messages' })).toBeInTheDocument()
  })

  it('asks the server for page 1 of 20 with no filters at first', async () => {
    renderPage()
    await screen.findByRole('table', { name: 'Messages' })
    expect(lastListParams()).toEqual({ page: 0, size: 20 })
  })

  it('shows Cards when that view is remembered, and switching saves the choice', async () => {
    localStorage.setItem('communicationList:view', 'cards')
    renderPage()
    expect(await screen.findByText('Kit collection')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByTestId('add-message-card')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'List' }))
    expect(await screen.findByRole('table', { name: 'Messages' })).toBeInTheDocument()
    expect(localStorage.getItem('communicationList:view')).toBe('list')
  })

  it('a card shows the audience, sender and Read By count and links with returnTo', async () => {
    localStorage.setItem('communicationList:view', 'cards')
    renderPage()
    const link = await screen.findByRole('link', { name: /Kit collection/ })
    expect(link.getAttribute('href')).toContain('returnTo=')
    expect(screen.getAllByText('Section: U13').length).toBeGreaterThan(0)
    expect(screen.getAllByText('5 of 12').length).toBeGreaterThan(0)
  })

  it('hides Create New Message, and the Add card, without Send access', async () => {
    localStorage.setItem('communicationList:view', 'cards')
    renderPage('/manage/communication', VIEW_ONLY)
    await screen.findByText('Kit collection')
    expect(screen.queryByRole('button', { name: 'Create New Message' })).not.toBeInTheDocument()
    expect(screen.queryByTestId('add-message-card')).not.toBeInTheDocument()
  })

  it('Create New Message opens the compose page carrying returnTo', async () => {
    renderPage('/manage/communication?page=2')
    await userEvent.click(await screen.findByRole('button', { name: 'Create New Message' }))
    expect(await screen.findByText('Compose Page')).toBeInTheDocument()
    const location = screen.getByTestId('location').textContent as string
    expect(location.startsWith('/manage/communication/new?')).toBe(true)
    expect(new URLSearchParams(location.split('?')[1]).get('returnTo')).toBe('/manage/communication?page=2')
  })

  it('filters by audience: the type goes to the server and the address, and the page resets', async () => {
    renderPage('/manage/communication?page=3')
    await screen.findByRole('table', { name: 'Messages' })
    await userEvent.click(screen.getByRole('combobox', { name: 'Audience' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Team' }))
    await waitFor(() => expect(lastListParams()).toEqual({ page: 0, size: 20, audienceType: 'TEAM' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/manage/communication?audience=TEAM')
    expect(screen.getByTestId('location').textContent).not.toContain('page=')
  })

  it('ignores an unknown audience in the address', async () => {
    renderPage('/manage/communication?audience=BOGUS')
    await screen.findByRole('table', { name: 'Messages' })
    expect(lastListParams()).toEqual({ page: 0, size: 20 })
  })

  it('sends the search to the server only after the debounce, trimmed', async () => {
    renderPage()
    await screen.findByRole('table', { name: 'Messages' })
    const before = http.get.mock.calls.length
    await userEvent.type(screen.getByPlaceholderText('Search by subject'), ' kit ')
    // typing alone has not sent anything yet
    expect(http.get.mock.calls.length).toBe(before)
    await waitFor(() => expect(lastListParams()).toEqual({ page: 0, size: 20, q: 'kit' }), { timeout: 2000 })
  })

  it('a delete is offered only on messages the server says may be deleted', async () => {
    renderPage()
    await screen.findByRole('table', { name: 'Messages' })
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Kit collection' }))
    expect(await screen.findByRole('menuitem', { name: /Delete/ })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menuitem', { name: /Delete/ })).not.toBeInTheDocument())

    await userEvent.click(screen.getByRole('button', { name: 'Actions for Match shirts' }))
    expect(await screen.findByRole('menuitem', { name: /View/ })).toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: /Delete/ })).not.toBeInTheDocument()
  })

  it('asks for confirmation with the exact copy, deletes, and says so', async () => {
    renderPage()
    await screen.findByRole('table', { name: 'Messages' })
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Kit collection' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: /Delete/ }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Delete this message?')).toBeInTheDocument()
    expect(within(dialog).getByText('It disappears from every inbox, including those who already read it.')).toBeInTheDocument()
    expect(http.delete).not.toHaveBeenCalled()

    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete Message' }))
    await waitFor(() => expect(http.delete).toHaveBeenCalledWith('/manage/clubs/club-1/messages/m1'))
    expect(await screen.findByText('Message deleted')).toBeInTheDocument()
  })

  it('cancelling the confirmation deletes nothing', async () => {
    renderPage()
    await screen.findByRole('table', { name: 'Messages' })
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Kit collection' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: /Delete/ }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: /Cancel/ }))
    expect(http.delete).not.toHaveBeenCalled()
  })

  it('shows the server error when a delete is refused', async () => {
    http.delete.mockRejectedValue({ isAxiosError: true, response: { status: 403, data: { detail: 'You may not delete this message.' } } })
    renderPage()
    await screen.findByRole('table', { name: 'Messages' })
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Kit collection' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: /Delete/ }))
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete Message' }))
    expect(await screen.findByText(/may not delete this message|could not be deleted/i)).toBeInTheDocument()
  })

  it('shows the notice a send carried in router state and clears the state', async () => {
    renderCommunication(
      { pathname: '/manage/communication', state: { notice: 'Message sent to 12 players' } },
      SEND,
      <Route path="communication" element={<CommunicationPage />} />,
    )
    expect(await screen.findByText('Message sent to 12 players')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/manage\/communication$/)
  })

  describe('empty states', () => {
    beforeEach(() => {
      http.get.mockImplementation(async () => ({ data: springPage([]) }))
    })

    it('with no messages and Send access, offers Create New Message inside the card', async () => {
      renderPage()
      const card = await screen.findByTestId('messages-fused-card')
      expect(within(card).getByText('No messages yet')).toBeInTheDocument()
      expect(within(card).getByText('Messages you send to players will appear here.')).toBeInTheDocument()
      expect(within(card).getByText('Create New Message')).toBeInTheDocument()
    })

    it('without Send access, says what appears here and offers no create action', async () => {
      renderPage('/manage/communication', VIEW_ONLY)
      expect(await screen.findByText('Messages sent to players will appear here.')).toBeInTheDocument()
      expect(screen.queryByText('Create New Message')).not.toBeInTheDocument()
    })

    it('with a filter, says nothing matches and Clear Filters resets the address', async () => {
      renderPage('/manage/communication?audience=PLAYER')
      expect(await screen.findByText('No matching messages')).toBeInTheDocument()
      await userEvent.click(screen.getByText('Clear Filters'))
      await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/manage\/communication$/))
      expect(await screen.findByText('No messages yet')).toBeInTheDocument()
    })
  })

  describe('server paging', () => {
    const pageOf = (number: number) =>
      springPage([makeMessage({ id: `m-${number}`, subject: `Message on page ${number + 1}` })], { number, size: 20, totalElements: 45, totalPages: 3 })

    beforeEach(() => {
      http.get.mockImplementation(async (_url: string, config: { params: { page: number } }) => ({ data: pageOf(config.params.page) }))
    })

    it('reads ?page= (1-based), shows the server range and never slices in the browser', async () => {
      renderPage('/manage/communication?page=2')
      expect(await screen.findByText('Message on page 2')).toBeInTheDocument()
      expect(lastListParams()).toEqual({ page: 1, size: 20 })
      expect(screen.getByText('21 to 40 of 45')).toBeInTheDocument()
      expect(screen.getByText('Page 2 of 3')).toBeInTheDocument()
    })

    it('Next and Previous change the page in the address and refetch', async () => {
      renderPage()
      await screen.findByText('Message on page 1')
      await userEvent.click(screen.getByRole('button', { name: 'Next' }))
      expect(await screen.findByText('Message on page 2')).toBeInTheDocument()
      expect(screen.getByTestId('location')).toHaveTextContent('/manage/communication?page=2')
      await userEvent.click(screen.getByRole('button', { name: 'Previous' }))
      expect(await screen.findByText('Message on page 1')).toBeInTheDocument()
      // page 1 is not written to the address
      expect(screen.getByTestId('location')).toHaveTextContent(/^\/manage\/communication$/)
    })

    it('steps back to the last real page when the requested one is past the end', async () => {
      http.get.mockImplementation(async (_url: string, config: { params: { page: number } }) => ({
        data: config.params.page > 2 ? springPage([], { number: config.params.page, size: 20, totalElements: 45, totalPages: 3 }) : pageOf(config.params.page),
      }))
      renderPage('/manage/communication?page=9')
      expect(await screen.findByText('Message on page 3')).toBeInTheDocument()
      expect(screen.getByTestId('location')).toHaveTextContent('/manage/communication?page=3')
    })
  })

  it('shows an error state when the list cannot load', async () => {
    http.get.mockRejectedValue(new Error('boom'))
    renderPage()
    expect(await screen.findByText("Couldn't load messages")).toBeInTheDocument()
  })
})
