import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import { MatchDayContactCard } from './MatchDayContactCard'
import { calls, httpError, renderWithProviders, routeApi } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/172: the team manager's number for a selected player, only in the match window. The list never carries a number; the number is
// read when Show Number is tapped, never before.
const http = api as unknown as ApiMock
const URL = '/me/players/k1/matches/m1/match-day-contact/tm1'
const CONTACTS = [{ managerId: 'tm1', firstName: 'Pat', role: 'Team Manager' }]
const renderCard = (contacts?: typeof CONTACTS | null) => renderWithProviders(<MatchDayContactCard playerKey="k1" matchId="m1" contacts={contacts} />)

beforeEach(() => {
  vi.clearAllMocks()
  routeApi(http, { [`GET ${URL}`]: { firstName: 'Pat', phone: '+27 82 555 0100' } })
})

describe('MatchDayContactCard', () => {
  it.each([[undefined], [null], [[]]])('renders nothing for %j', (contacts) => {
    renderCard(contacts as never)

    expect(screen.queryByTestId('match-day-contact')).not.toBeInTheDocument()
    expect(screen.queryByText('Match-Day Contact')).not.toBeInTheDocument()
  })

  it('lists the manager by first name and role with Show Number, and reads no number until it is tapped', () => {
    renderCard(CONTACTS)

    const card = screen.getByTestId('match-day-contact')
    expect(within(card).getByRole('heading', { name: 'Match-Day Contact' })).toBeInTheDocument()
    expect(within(card).getByText('Pat, Team Manager')).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: 'Show Number for Pat' })).toHaveTextContent('Show Number')
    expect(card).not.toHaveTextContent('+27')
    expect(calls(http.get, URL)).toHaveLength(0)
  })

  it('Show Number loads the number, shows Call Number as a tel: link, and Close drops it', async () => {
    const user = userEvent.setup()
    renderCard(CONTACTS)

    await user.click(screen.getByRole('button', { name: 'Show Number for Pat' }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Pat, Team Manager')).toBeInTheDocument()
    expect(await within(dialog).findByTestId('match-day-number')).toHaveTextContent('+27 82 555 0100')
    expect(within(dialog).getByRole('link', { name: 'Call Number' })).toHaveAttribute('href', 'tel:+27825550100')
    expect(calls(http.get, URL)).toHaveLength(1)

    await user.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('says the number is not available on a 404 (outside the match window), with no Call Number', async () => {
    const user = userEvent.setup()
    routeApi(http, { [`GET ${URL}`]: httpError(404) })
    renderCard(CONTACTS)

    await user.click(screen.getByRole('button', { name: 'Show Number for Pat' }))

    expect(await screen.findByText('The number is not available now.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Call Number' })).not.toBeInTheDocument()
    expect(screen.queryByTestId('match-day-number')).not.toBeInTheDocument()
  })

  it('reads the number again each time it is opened (never kept)', async () => {
    const user = userEvent.setup()
    renderCard(CONTACTS)

    await user.click(screen.getByRole('button', { name: 'Show Number for Pat' }))
    await screen.findByTestId('match-day-number')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Show Number for Pat' }))
    await screen.findByTestId('match-day-number')

    expect(calls(http.get, URL)).toHaveLength(2)
  })
})
