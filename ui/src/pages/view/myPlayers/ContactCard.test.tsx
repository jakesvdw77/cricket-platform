import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import { useMyPlayer } from '../../../api/myPlayersApi'
import type { MyPlayer, MyPlayerAgent } from '../../../api/myPlayersApi'
import { HubProfile } from './HubProfile'
import { ContactCard } from './ContactCard'
import { calls, httpError, renderWithProviders, routeApi } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'
import { agent, makeMyPlayer } from '../../../test/myPlayerFixtures'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/171: the Access page's ContactCard: a collapsed Access row with a summary, five switches saved together, Remove Access behind a confirm.
const http = api as unknown as ApiMock
const ALL_ON = { statsResults: true, schedule: true, availability: true, updates: true, editProfile: true }
const SWITCHES_URL = '/me/players/k1/contacts/c2/switches'

const main = agent({ linkId: 'c1', name: 'Priya Naidoo', main: true, level: 'CONTACT', switches: null })
const second = (overrides: Partial<MyPlayerAgent> = {}) => agent({ linkId: 'c2', name: 'Sam Smith', maskedEmail: 's***@example.com', main: false, level: 'CONTACT', switches: ALL_ON, ...overrides })

beforeEach(() => {
  vi.clearAllMocks()
  routeApi(http, { [`PUT ${SWITCHES_URL}`]: ALL_ON, 'DELETE /me/players/k1/contacts/c2': {} })
})

const renderCard = (a: MyPlayerAgent, onRemoved?: (text: string) => void) => renderWithProviders(<ContactCard playerKey="k1" playerFirstName="Aman" agent={a} onRemoved={onRemoved} />)

describe('ContactCard', () => {
  it('starts with the Access row closed and says All on, or how many are on', async () => {
    const first = renderCard(second())
    const toggle = screen.getByRole('button', { name: /Access/ })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle).toHaveTextContent('All on')
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    first.unmount()

    renderCard(second({ switches: { ...ALL_ON, availability: false, editProfile: false } }))
    expect(screen.getByRole('button', { name: /Access/ })).toHaveTextContent('3 of 5 on')
  })

  it('opening Access shows the five switches; turning one off sends all five fields in one PUT', async () => {
    const user = userEvent.setup()
    renderCard(second())

    await user.click(screen.getByRole('button', { name: /Access/ }))
    expect(screen.getAllByRole('checkbox').map((box) => box.getAttribute('aria-labelledby'))).toHaveLength(5)
    await user.click(screen.getByRole('checkbox', { name: 'Availability' }))

    await waitFor(() => expect(calls(http.put, SWITCHES_URL)).toHaveLength(1))
    expect(calls(http.put, SWITCHES_URL)[0][1]).toEqual({ ...ALL_ON, availability: false })
    expect(await screen.findByText('Saved for Sam.')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Availability' })).not.toBeChecked()
  })

  it('puts the switch back and shows an error line when the server refuses', async () => {
    const user = userEvent.setup()
    routeApi(http, { [`PUT ${SWITCHES_URL}`]: httpError(403) })
    renderCard(second())

    await user.click(screen.getByRole('button', { name: /Access/ }))
    await user.click(screen.getByRole('checkbox', { name: 'Edit Profile' }))

    expect(await screen.findByText("We could not save the change for Sam. Aman's access is unchanged.")).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Edit Profile' })).toBeChecked())
  })

  it('the main contact has no switches and no kebab; the player is labelled in the level chip', () => {
    renderCard(main)
    expect(screen.getByText('Main Contact')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Actions for/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Access/ })).not.toBeInTheDocument()
    expect(screen.getByText('The main contact can always do everything. Switches apply to everyone else.')).toBeInTheDocument()
  })

  it("shows a Player chip for the player's own login", () => {
    renderCard(second({ name: 'Aman Naidoo', level: 'PLAYER' }))
    expect(screen.getByText('Player')).toBeInTheDocument()
  })

  it('Remove Access asks first, then deletes the link and reports through onRemoved; Cancel keeps it', async () => {
    const user = userEvent.setup()
    const onRemoved = vi.fn()
    renderCard(second(), onRemoved)

    await user.click(screen.getByRole('button', { name: 'Actions for Sam Smith' }))
    await user.click(screen.getByRole('menuitem', { name: 'Remove Access' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Remove Access?')).toBeInTheDocument()
    expect(within(dialog).getByText("Sam will lose access to Aman straight away.")).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls(http.delete, '/me/players/k1/contacts/c2')).toHaveLength(0)

    await user.click(screen.getByRole('button', { name: 'Actions for Sam Smith' }))
    await user.click(screen.getByRole('menuitem', { name: 'Remove Access' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remove Access' }))
    await waitFor(() => expect(onRemoved).toHaveBeenCalledWith('Access removed for Sam.'))
    expect(calls(http.delete, '/me/players/k1/contacts/c2')).toHaveLength(1)
  })

  it('shows an error toast and keeps the card when removing fails', async () => {
    const user = userEvent.setup()
    const onRemoved = vi.fn()
    routeApi(http, { 'DELETE /me/players/k1/contacts/c2': httpError(500) })
    renderCard(second(), onRemoved)

    await user.click(screen.getByRole('button', { name: 'Actions for Sam Smith' }))
    await user.click(screen.getByRole('menuitem', { name: 'Remove Access' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remove Access' }))

    expect(await screen.findByText('We could not remove Sam. Nothing has changed.')).toBeInTheDocument()
    expect(onRemoved).not.toHaveBeenCalled()
    expect(screen.getByTestId('contact-card')).toBeInTheDocument()
  })
})

// The page owns the success toast because the card is gone once the refreshed list drops it.
function LivePage() {
  const { data } = useMyPlayer('k1')
  return data ? <HubProfile player={data} page="agents" /> : null
}

describe('Access page (HubProfile agents)', () => {
  it('shows the success toast after the removed card has unmounted, and no card for a follower', async () => {
    const user = userEvent.setup()
    let agents: MyPlayerAgent[] = [main, second(), agent({ linkId: 'f1', name: 'Gran Smith', main: false, level: 'FOLLOWER', status: 'ACTIVE' })]
    const player = (): MyPlayer => makeMyPlayer({ agents, agentCount: agents.length })
    routeApi(http, {
      'GET /me/players/k1': () => player(),
      'DELETE /me/players/k1/contacts/c2': () => {
        agents = agents.filter((a) => a.linkId !== 'c2')
        return {}
      },
    })
    renderWithProviders(<LivePage />)

    expect(await screen.findAllByTestId('contact-card')).toHaveLength(2)
    expect(screen.queryByText('Gran Smith')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Actions for Sam Smith' }))
    await user.click(screen.getByRole('menuitem', { name: 'Remove Access' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remove Access' }))

    await waitFor(() => expect(screen.getAllByTestId('contact-card')).toHaveLength(1))
    expect(await screen.findByText('Access removed for Sam.')).toBeInTheDocument()
  })

  it('Manage Access is offered only to whoever can manage contacts', () => {
    const first = renderWithProviders(<HubProfile player={makeMyPlayer()} page="agents" />)
    expect(screen.getByRole('button', { name: 'Manage Access' })).toBeInTheDocument()
    first.unmount()
    renderWithProviders(<HubProfile player={makeMyPlayer({ canManageAgents: false })} page="agents" />)
    expect(screen.queryByRole('button', { name: 'Manage Access' })).not.toBeInTheDocument()
  })
})
