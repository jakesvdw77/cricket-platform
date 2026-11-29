import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ComposeMessagePage from './ComposeMessagePage'
import api from '../../../api/axiosConfig'
import type { MessageAudiences } from '../../../api/messageApi'
import { accessWith, makeMessage, renderCommunication } from '../../../test/communicationFixtures'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }))
const http = api as unknown as { get: ReturnType<typeof vi.fn>; post: ReturnType<typeof vi.fn> }

const FULL: MessageAudiences = {
  club: true,
  sections: [{ id: 's1', name: 'U13' }],
  teams: [{ id: 't1', name: 'U13 A', sectionId: 's1' }],
}
const RESTRICTED: MessageAudiences = { club: false, sections: [{ id: 's1', name: 'U13' }], teams: [{ id: 't1', name: 'U13 A', sectionId: 's1' }] }

const player = { id: 'pl1', firstName: 'Sam', lastName: 'Smith' }

function serve(audiences: MessageAudiences) {
  http.get.mockImplementation(async (url: string) => {
    if (url.endsWith('/messages/audiences')) return { data: audiences }
    if (url.endsWith('/players')) return { data: [player, { id: 'pl2', firstName: 'Alex', lastName: 'Jones' }] }
    if (url.endsWith('/sections')) return { data: [] }
    throw new Error(`unexpected GET ${url}`)
  })
}

function renderCompose(entry = '/manage/communication/new') {
  return renderCommunication(
    entry,
    accessWith('COMMUNICATION_VIEW', 'COMMUNICATION_SEND'),
    <>
      <Route path="communication/new" element={<ComposeMessagePage />} />
      <Route path="communication" element={<div>List Page</div>} />
    </>,
  )
}

// typing every character is slow and adds nothing here: the value arrives in one change
const fill = (element: HTMLElement, value: string) => fireEvent.change(element, { target: { value } })

const audienceButtons = () => within(screen.getByRole('group', { name: 'Send to' })).getAllByRole('button').map((b) => b.textContent)

beforeEach(() => {
  vi.clearAllMocks()
  serve(FULL)
  http.post.mockResolvedValue({ data: makeMessage({ recipientCount: 12 }) })
})

// docs/specs/161-communication.md: Create New Message.
describe('ComposeMessagePage', () => {
  it('offers every audience to a club-wide sender', async () => {
    renderCompose()
    await screen.findByRole('group', { name: 'Send to' })
    expect(audienceButtons()).toEqual(['Whole Club', 'Section', 'Team', 'Player'])
  })

  it('never offers Whole Club to a restricted sender, and starts on their first audience', async () => {
    serve(RESTRICTED)
    renderCompose()
    await screen.findByRole('group', { name: 'Send to' })
    expect(audienceButtons()).toEqual(['Section', 'Team', 'Player'])
    expect(screen.getByRole('button', { name: 'Section' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('only offers the audiences the server lists (no teams, no sections)', async () => {
    serve({ club: false, sections: [], teams: [{ id: 't1', name: 'U13 A', sectionId: 's1' }] })
    renderCompose()
    await screen.findByRole('group', { name: 'Send to' })
    expect(audienceButtons()).toEqual(['Team', 'Player'])
  })

  it('says there is nobody to message when no audience is available', async () => {
    serve({ club: false, sections: [], teams: [] })
    renderCompose()
    expect(await screen.findByText('Nobody to message')).toBeInTheDocument()
  })

  it('says the access is missing when the audiences are forbidden', async () => {
    http.get.mockRejectedValue({ isAxiosError: true, response: { status: 403, data: {} } })
    renderCompose()
    expect(await screen.findByText('Not authorized')).toBeInTheDocument()
  })

  it('requires a subject and a message and sends nothing until both are given', async () => {
    renderCompose()
    await userEvent.click(await screen.findByRole('button', { name: 'Send Message' }))
    expect(await screen.findByText('Enter a subject.')).toBeInTheDocument()
    expect(screen.getByText('Enter a message.')).toBeInTheDocument()
    expect(http.post).not.toHaveBeenCalled()
  })

  it('treats whitespace as empty', async () => {
    renderCompose()
    fill(await screen.findByRole('textbox', { name: /Subject/ }), '   ')
    fill(screen.getByRole('textbox', { name: /Message/ }), '   ')
    await userEvent.click(screen.getByRole('button', { name: 'Send Message' }))
    expect(await screen.findByText('Enter a subject.')).toBeInTheDocument()
    expect(http.post).not.toHaveBeenCalled()
  })

  it('caps the subject at 120 and the message at 2,000 characters and counts the message', async () => {
    renderCompose()
    const subject = await screen.findByRole('textbox', { name: /Subject/ })
    const body = screen.getByRole('textbox', { name: /Message/ })
    expect(subject).toHaveAttribute('maxlength', '120')
    expect(body).toHaveAttribute('maxlength', '2000')
    expect(screen.getByTestId('message-counter')).toHaveTextContent('0 / 2000')
    fill(body, 'Hello')
    expect(screen.getByTestId('message-counter')).toHaveTextContent('5 / 2000')
  })

  it('sends a club message and returns to the list with the reached count', async () => {
    renderCompose()
    fill(await screen.findByRole('textbox', { name: /Subject/ }), '  Season start ')
    fill(screen.getByRole('textbox', { name: /Message/ }), 'See you all there ')
    await userEvent.click(screen.getByRole('button', { name: 'Send Message' }))
    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/manage/clubs/club-1/messages', { audienceType: 'CLUB', subject: 'Season start', body: 'See you all there' }),
    )
    expect(await screen.findByText('List Page')).toBeInTheDocument()
  })

  it('carries the "Message sent to N players" notice (singular for one) back to the list', async () => {
    http.post.mockResolvedValue({ data: makeMessage({ recipientCount: 1 }) })
    // the real list page would show it; here the destination just receives it in router state
    const { default: CommunicationPage } = await import('./CommunicationPage')
    http.get.mockImplementation(async (url: string) => {
      if (url.endsWith('/messages/audiences')) return { data: FULL }
      if (url.endsWith('/sections')) return { data: [] }
      return { data: { content: [makeMessage()], number: 0, size: 20, totalElements: 1, totalPages: 1 } }
    })
    renderCommunication(
      '/manage/communication/new',
      accessWith('COMMUNICATION_VIEW', 'COMMUNICATION_SEND'),
      <>
        <Route path="communication/new" element={<ComposeMessagePage />} />
        <Route path="communication" element={<CommunicationPage />} />
      </>,
    )
    fill(await screen.findByRole('textbox', { name: /Subject/ }), 'Hi')
    fill(screen.getByRole('textbox', { name: /Message/ }), 'There')
    await userEvent.click(screen.getByRole('button', { name: 'Send Message' }))
    expect(await screen.findByText('Message sent to 1 player')).toBeInTheDocument()
  })

  it('sends to a team by id and requires one to be chosen', async () => {
    renderCompose()
    await userEvent.click(await screen.findByRole('button', { name: 'Team' }))
    fill(screen.getByRole('textbox', { name: /Subject/ }), 'Practice')
    fill(screen.getByRole('textbox', { name: /Message/ }), 'Nets at 4')
    await userEvent.click(screen.getByRole('button', { name: 'Send Message' }))
    expect(await screen.findByText('Choose a team.')).toBeInTheDocument()
    expect(http.post).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('combobox', { name: /Team/ }))
    await userEvent.click(await screen.findByRole('option', { name: 'U13 A' }))
    await userEvent.click(screen.getByRole('button', { name: 'Send Message' }))
    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/manage/clubs/club-1/messages', { audienceType: 'TEAM', teamId: 't1', subject: 'Practice', body: 'Nets at 4' }),
    )
  })

  it('sends to a chosen player by profile id and requires one to be chosen', async () => {
    renderCompose()
    await userEvent.click(await screen.findByRole('button', { name: 'Player' }))
    fill(screen.getByRole('textbox', { name: /Subject/ }), 'Hello Sam')
    fill(screen.getByRole('textbox', { name: /Message/ }), 'Well played')
    await userEvent.click(screen.getByRole('button', { name: 'Send Message' }))
    expect(await screen.findByText('Choose a player.')).toBeInTheDocument()
    expect(http.post).not.toHaveBeenCalled()

    await userEvent.click(screen.getByRole('combobox', { name: 'Player' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Sam Smith' }))
    await userEvent.click(screen.getByRole('button', { name: 'Send Message' }))
    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith('/manage/clubs/club-1/messages', {
        audienceType: 'PLAYER',
        playerProfileId: 'pl1',
        subject: 'Hello Sam',
        body: 'Well played',
      }),
    )
  })

  it('requires a section when sending to a section', async () => {
    renderCompose()
    await userEvent.click(await screen.findByRole('button', { name: 'Section' }))
    fill(screen.getByRole('textbox', { name: /Subject/ }), 'Hi')
    fill(screen.getByRole('textbox', { name: /Message/ }), 'There')
    await userEvent.click(screen.getByRole('button', { name: 'Send Message' }))
    expect(await screen.findByText('Choose a section.')).toBeInTheDocument()
    expect(http.post).not.toHaveBeenCalled()
  })

  it('shows the server refusal inline (nobody to send to) and stays on the page', async () => {
    http.post.mockRejectedValue({ isAxiosError: true, response: { status: 400, data: { detail: 'There is nobody to send this to' } } })
    renderCompose()
    fill(await screen.findByRole('textbox', { name: /Subject/ }), 'Hi')
    fill(screen.getByRole('textbox', { name: /Message/ }), 'There')
    await userEvent.click(screen.getByRole('button', { name: 'Send Message' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('There is nobody to send this to')
    expect(screen.queryByText('List Page')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send Message' })).toBeEnabled()
  })

  it('falls back to a generic message when the server gives no detail', async () => {
    http.post.mockRejectedValue(new Error('network'))
    renderCompose()
    fill(await screen.findByRole('textbox', { name: /Subject/ }), 'Hi')
    fill(screen.getByRole('textbox', { name: /Message/ }), 'There')
    await userEvent.click(screen.getByRole('button', { name: 'Send Message' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The message could not be sent. Please try again.')
  })

  it('Cancel goes back to the origin in returnTo', async () => {
    renderCompose('/manage/communication/new?returnTo=%2Fmanage%2Fcommunication%3Fpage%3D2&returnLabel=Communication')
    const cancel = await screen.findByRole('link', { name: 'Cancel' })
    expect(cancel).toHaveAttribute('href', '/manage/communication?page=2')
  })
})
