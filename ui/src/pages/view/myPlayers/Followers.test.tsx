import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import { FollowerRows } from './FollowerRows'
import { EditFollowersView } from './FollowerInvite'
import { HubProfile } from './HubProfile'
import { calls, httpError, renderWithProviders, routeApi } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'
import { agent, makeMyPlayer } from '../../../test/myPlayerFixtures'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/171 slice 2B: the Followers page (rows, Invite Followers) and the invite sheet (share link shown once, or sent by email).
const http = api as unknown as ApiMock
const INVITES = '/me/players/k1/follow-invites'
const active = agent({ linkId: 'f1', name: 'Gran Smith', main: false, level: 'FOLLOWER', status: 'ACTIVE', maskedEmail: 'g***@example.com' })
const invited = agent({ linkId: 'f2', name: 'Uncle Joe', main: false, level: 'FOLLOWER', status: 'INVITED', expiresAt: '2026-12-21T10:00:00Z' })

beforeEach(() => {
  vi.clearAllMocks()
  routeApi(http, {
    'DELETE /me/links/f1': {},
    'DELETE /me/links/f2': {},
    [`POST ${INVITES}`]: ({ body }: { body?: unknown }) =>
      (body as { email?: string }).email
        ? { linkId: 'f9', maskedEmail: 'n***@example.com', expiresAt: '2026-12-21T10:00:00Z', token: null, shareUrl: null }
        : { linkId: 'f9', maskedEmail: null, expiresAt: '2026-12-21T10:00:00Z', token: 'tok123', shareUrl: 'https://app.example.com/follow/tok123' },
  })
})
afterEach(() => vi.restoreAllMocks())

describe('FollowerRows', () => {
  it('says following is by invitation and shows the empty state with the first name', () => {
    renderWithProviders(<FollowerRows followers={[]} playerFirstName="Aman" />)

    expect(screen.getByText('Following is by invitation: nobody can ask to follow.')).toBeInTheDocument()
    expect(screen.getByText("No followers yet. Invite a relative or friend to follow Aman's stats and results.")).toBeInTheDocument()
  })

  it('shows an active follower with Remove and an unused invitation with its expiry and Cancel Invite', () => {
    renderWithProviders(<FollowerRows followers={[active, invited]} playerFirstName="Aman" />)

    const [first, second] = screen.getAllByTestId('follower-row')
    expect(first).toHaveTextContent('Gran Smith')
    expect(first).toHaveTextContent('Follower')
    expect(first).toHaveTextContent("Sees Aman's stats and results only.")
    expect(within(first).getByRole('button', { name: 'Remove for Gran Smith' })).toBeInTheDocument()
    expect(second).toHaveTextContent('Invited')
    expect(second).toHaveTextContent(/Not used yet, expires 21 Dec/)
    expect(within(second).getByRole('button', { name: 'Cancel Invite for Uncle Joe' })).toBeInTheDocument()
  })

  it('Remove asks first and then deletes the link; Cancel Invite does the same for an invitation', async () => {
    const user = userEvent.setup()
    renderWithProviders(<FollowerRows followers={[active, invited]} playerFirstName="Aman" />)

    await user.click(screen.getByRole('button', { name: 'Remove for Gran Smith' }))
    await user.click(screen.getByRole('menuitem', { name: 'Remove' }))
    let dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Remove Follower?')).toBeInTheDocument()
    expect(within(dialog).getByText("Gran Smith will no longer see Aman's stats and results.")).toBeInTheDocument()
    expect(calls(http.delete, '/me/links/f1')).toHaveLength(0)
    await user.click(within(dialog).getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(calls(http.delete, '/me/links/f1')).toHaveLength(1))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: 'Cancel Invite for Uncle Joe' }))
    await user.click(screen.getByRole('menuitem', { name: 'Cancel Invite' }))
    dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Cancel Invite?')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel Invite' }))
    await waitFor(() => expect(calls(http.delete, '/me/links/f2')).toHaveLength(1))
  })

  it('keeps the confirm open with an error when the removal fails', async () => {
    const user = userEvent.setup()
    routeApi(http, { 'DELETE /me/links/f1': httpError(500) })
    renderWithProviders(<FollowerRows followers={[active]} playerFirstName="Aman" />)

    await user.click(screen.getByRole('button', { name: 'Remove for Gran Smith' }))
    await user.click(screen.getByRole('menuitem', { name: 'Remove' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remove' }))

    expect(await screen.findByText('We could not do that. Please try again.')).toBeInTheDocument()
  })
})

describe('Followers page (HubProfile followers)', () => {
  it('lists only followers and offers Invite Followers to whoever manages contacts', () => {
    const player = makeMyPlayer({ agents: [agent({ linkId: 'c1', name: 'Priya Naidoo', level: 'CONTACT' }), active] })
    renderWithProviders(<HubProfile player={player} page="followers" />)

    expect(screen.getByRole('heading', { name: 'Followers' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Invite Followers' })).toBeInTheDocument()
    expect(screen.getAllByTestId('follower-row')).toHaveLength(1)
    expect(screen.queryByText('Priya Naidoo')).not.toBeInTheDocument()
  })

  it('shows no Invite Followers button and no rows to a contact who cannot manage contacts', () => {
    renderWithProviders(<HubProfile player={makeMyPlayer({ canManageAgents: false, agents: [active] })} page="followers" />)

    expect(screen.queryByRole('button', { name: 'Invite Followers' })).not.toBeInTheDocument()
    expect(screen.queryByTestId('follower-row')).not.toBeInTheDocument()
  })
})

describe('Invite Followers sheet', () => {
  const renderSheet = () => renderWithProviders(<EditFollowersView player={makeMyPlayer()} />)

  it('makes no link until Share Link is chosen, then shows the link once with Copy Link', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    renderSheet()

    expect(screen.getByRole('heading', { name: 'Invite Followers' })).toBeInTheDocument()
    expect(screen.getByText("A follower sees Aman's stats and results only.")).toBeInTheDocument()
    expect(calls(http.post, INVITES)).toHaveLength(0)

    await user.click(screen.getByRole('radio', { name: /Share Link/ }))
    expect(await screen.findByTestId('share-url')).toHaveTextContent('https://app.example.com/follow/tok123')
    expect(calls(http.post, INVITES)).toHaveLength(1)
    expect(calls(http.post, INVITES)[0][1]).toEqual({})
    expect(screen.getByText('One person can use this link. It stops working after 14 days or once someone joins.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Copy Link' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('https://app.example.com/follow/tok123'))
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument()

    // Choosing the link again does not make a second one.
    await user.click(screen.getByRole('radio', { name: /Share Link/ }))
    expect(calls(http.post, INVITES)).toHaveLength(1)
  })

  it('does not keep the link once the person switches to email', async () => {
    const user = userEvent.setup()
    renderSheet()

    await user.click(screen.getByRole('radio', { name: /Share Link/ }))
    await screen.findByTestId('share-url')
    await user.click(screen.getByRole('radio', { name: /Send By Email/ }))

    expect(screen.queryByTestId('share-url')).not.toBeInTheDocument()
    expect(screen.getByTestId('follower-preset')).toHaveTextContent('Follower: stats and results only.')
  })

  it('send by email validates the address, sends it lower-cased and confirms with the masked address', async () => {
    const user = userEvent.setup()
    renderSheet()

    await user.click(screen.getByRole('radio', { name: /Send By Email/ }))
    await user.type(screen.getByLabelText('Email address'), 'nope')
    await user.click(screen.getByRole('button', { name: 'Send Invitation' }))
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument()
    expect(calls(http.post, INVITES)).toHaveLength(0)

    await user.clear(screen.getByLabelText('Email address'))
    await user.type(screen.getByLabelText('Email address'), 'New.Person@Example.com')
    await user.click(screen.getByRole('button', { name: 'Send Invitation' }))

    await waitFor(() => expect(calls(http.post, INVITES)).toHaveLength(1))
    expect(calls(http.post, INVITES)[0][1]).toEqual({ email: 'new.person@example.com' })
    expect(await screen.findByRole('alert')).toHaveTextContent('Invitation sent to n***@example.com. It shows on the Followers page until it is used, and expires after 14 days.')
  })

  it.each([
    [429, 'Too many invitations today. Please try again tomorrow.'],
    [409, 'That person is already following, connected or invited.'],
    [500, 'We could not create the invitation. Please try again.'],
  ])('says what went wrong for a %i', async (status, text) => {
    const user = userEvent.setup()
    routeApi(http, { [`POST ${INVITES}`]: httpError(status) })
    renderSheet()

    await user.click(screen.getByRole('radio', { name: /Share Link/ }))

    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(screen.queryByTestId('share-url')).not.toBeInTheDocument()
  })
})
