import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import { EditAgentsView as AgentsView } from './AgentViews'
import { ContactCard } from './ContactCard'
import { FollowerRows } from './FollowerRows'
import { EditFollowersView } from './FollowerInvite'
import { MatchDayContactCard } from './MatchDayContactCard'
import { LinkedPollCard } from './LinkedPollCard'
import { renderWithProviders, routeApi } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'
import { agent, makeMyPlayer } from '../../../test/myPlayerFixtures'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/171 copy rules: Hub copy uses first names, never "you" for someone else; the contact role is never called an "agent" on screen
// (a "cricket agent" is a kind of contact and may be named). The own-row "You" chip and a sentence addressed to the reader are not "someone else".
const http = api as unknown as ApiMock
const ALL_ON = { statsResults: true, schedule: true, availability: true, updates: true, editProfile: true }
const AGENT_WORD = /\bagents?\b(?<!cricket agents?)/i
const EditAgentsView = () => <AgentsView player={makeMyPlayer({ level: 'CONTACT' })} mode="ADD" />
const textOf = (container: HTMLElement) => container.textContent ?? ''
const cricketAgentsRemoved = (text: string) => text.replace(/cricket agents?/gi, '')

beforeEach(() => {
  vi.clearAllMocks()
  routeApi(http, {})
})

describe('access and follower copy', () => {
  it('the contact cards never say "you" for the other person and never say "agent"', async () => {
    const user = userEvent.setup()
    const { container } = renderWithProviders(
      <>
        <ContactCard playerKey="k1" playerFirstName="Aman" agent={agent({ linkId: 'c1', name: 'Priya Naidoo', level: 'CONTACT' })} />
        <ContactCard playerKey="k1" playerFirstName="Aman" agent={agent({ linkId: 'c2', name: 'Sam Smith', main: false, level: 'CONTACT', switches: ALL_ON })} />
        <ContactCard playerKey="k1" playerFirstName="Aman" agent={agent({ linkId: 'c3', name: 'Aman Naidoo', main: false, level: 'PLAYER', switches: ALL_ON })} />
      </>,
    )
    for (const button of screen.getAllByRole('button', { name: /^Access/ })) await user.click(button)
    await user.click(screen.getByRole('button', { name: 'Actions for Sam Smith' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Remove Access' }))

    const text = textOf(container) + textOf(document.body)
    expect(text).not.toMatch(/\byou(r)?\b/i)
    expect(cricketAgentsRemoved(text)).not.toMatch(AGENT_WORD)
  })

  it('the follower rows and the invite sheet use first names and never "agent"', async () => {
    const user = userEvent.setup()
    const rows = renderWithProviders(
      <FollowerRows
        playerFirstName="Aman"
        followers={[agent({ linkId: 'f1', name: 'Gran Smith', main: false, level: 'FOLLOWER' }), agent({ linkId: 'f2', name: 'Uncle Joe', main: false, level: 'FOLLOWER', status: 'INVITED' })]}
      />,
    )
    const rowText = textOf(rows.container)
    rows.unmount()
    const sheet = renderWithProviders(<EditFollowersView player={makeMyPlayer()} />)
    await user.click(screen.getByRole('radio', { name: /Send By Email/ }))
    const sheetText = textOf(sheet.container)

    for (const text of [rowText, sheetText]) {
      expect(text).not.toMatch(/\byou(r)?\b/i)
      expect(cricketAgentsRemoved(text)).not.toMatch(AGENT_WORD)
    }
    expect(rowText).toContain("Aman's stats and results")
  })

  it('the Manage Access choices and prompts name the player by first name and never say "agent" for a contact', async () => {
    const user = userEvent.setup()
    const { container } = renderWithProviders(<EditAgentsView />)
    await user.click(screen.getByRole('radio', { name: /Add The Player's Own Login/ }))
    await user.type(screen.getByLabelText('Email address'), 'a@b.co')
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    const text = textOf(container)
    expect(text).toContain("Aman's own login")
    expect(cricketAgentsRemoved(text)).not.toMatch(AGENT_WORD)
  })

  it('the match-day contact card and poll card never say "you" or "agent"', async () => {
    const match = renderWithProviders(<MatchDayContactCard playerKey="k1" matchId="m1" contacts={[{ managerId: 'tm1', firstName: 'Pat', role: 'Team Manager' }]} />)
    const matchText = textOf(match.container)
    match.unmount()
    const poll = renderWithProviders(
      <LinkedPollCard
        playerName="Aman"
        saving={false}
        error={null}
        onSave={vi.fn()}
        poll={{ pollId: 'p1', kind: 'SQUAD', title: 'Poll', teamName: 'U14 A', sectionName: null, homeName: 'A', awayName: 'B', matchDate: null, venue: null, scheduledCloseAt: null, windows: [], answers: [{ windowId: null, status: 'AVAILABLE' }] }}
      />,
    )
    await waitFor(() => expect(screen.getByTestId('linked-poll-card')).toBeInTheDocument())
    for (const text of [matchText, textOf(poll.container)]) {
      expect(text).not.toMatch(/\byou(r)?\b/i)
      expect(text).not.toMatch(AGENT_WORD)
    }
  })
})
