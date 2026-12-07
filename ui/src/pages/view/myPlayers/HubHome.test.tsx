import { QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import { HubHome } from './HubHome'
import { clearViewport, httpError, newQueryClient, routeApi, setPhone } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'
import { matchList, summary } from '../../../test/hubMatchFixtures'
import { makeResultList } from '../../../test/hubResultFixtures'
import { message } from '../../../test/homeFixtures'
import { makeMyPlayer } from '../../../test/myPlayerFixtures'
import { NOW, pollRow, resultRow } from '../../../test/tickerFixtures'
import { tmSummary } from '../../../test/teamManagerFixtures'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/162 Test Plan, Component: HubHome with every card, only attention cards, nothing, one failing source, the phone greeting and the
// last visit anchor. Time is fixed (Saturday 7 November 2026, 12:00) by faking Date only, so timers and promises still run.
const http = api as unknown as ApiMock
const ANCHOR_KEY = 'hub:home:lastVisit:k1'

const NEXT = summary({
  matchId: 'n1',
  date: '2026-11-14',
  time: '09:00',
  home: { name: 'Villagers' },
  away: { name: 'Eagles' },
  venue: 'Main Oval',
  selection: 'SELECTED',
  availability: { answer: null, pollId: 'p1', pollOpen: true },
})

const FULL: Record<string, unknown> = {
  'GET /me/players/k1': makeMyPlayer({ firstName: 'Sam', lastName: 'Naidoo' }),
  'GET /me/players/k1/polls': [pollRow()],
  'GET /me/players/k1/messages/summary': { unreadCount: 2 },
  'GET /me/players/k1/messages': { content: [message()], totalElements: 1, totalPages: 1, number: 0, size: 5 },
  'GET /me/invitations': [{ linkId: 'i1', playerName: 'Sam', clubName: 'Riverside', invitedByName: 'Priya', makeMain: false, expiresAt: '2026-12-01T00:00:00Z' }],
  'GET /me/link-requests': [],
  'GET /me/players/k1/matches': matchList({ upcoming: [NEXT] }),
  'GET /me/players/k1/results': makeResultList([resultRow({ matchId: 'r1', matchDate: '2026-11-05' })]),
}
const NOTHING: Record<string, unknown> = {
  ...FULL,
  'GET /me/players/k1/polls': [],
  'GET /me/players/k1/messages/summary': { unreadCount: 0 },
  'GET /me/invitations': [],
  'GET /me/players/k1/matches': matchList(),
  'GET /me/players/k1/results': makeResultList([]),
}

function renderHome(routes: Record<string, unknown>) {
  routeApi(http, routes)
  return render(
    <QueryClientProvider client={newQueryClient()}>
      <MemoryRouter>
        <HubHome playerKey="k1" />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
const cardIds = () => Array.from(document.querySelectorAll('article[data-testid^="home-card-"]')).map((card) => card.getAttribute('data-testid')?.replace('home-card-', ''))

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})
afterEach(() => {
  vi.useRealTimers()
  clearViewport()
})

describe('HubHome cards', () => {
  it('shows every card, attention first, in the fixed order', async () => {
    renderHome(FULL)
    await screen.findByTestId('home-card-latestResult')
    expect(cardIds()).toEqual(['polls', 'notifications', 'invitations', 'nextMatch', 'selected', 'latestResult'])
    expect(screen.getByTestId('home-card-polls')).toHaveAttribute('data-tone', 'attention')
    expect(screen.getByTestId('home-card-nextMatch')).toHaveAttribute('data-tone', 'quiet')
    expect(screen.queryByTestId('home-caught-up')).not.toBeInTheDocument()
  })

  it('words the cards with the player\'s first name and never "you", and every link carries ?from=home', async () => {
    renderHome(FULL)
    await screen.findByTestId('home-card-latestResult')
    expect(within(screen.getByTestId('home-card-selected')).getByText('Sam is in the XI')).toBeInTheDocument()
    expect(within(screen.getByTestId('home-card-nextMatch')).getByText('No answer yet')).toBeInTheDocument()
    expect(within(screen.getByTestId('home-card-notifications')).getByText('Nets moved to Thursday')).toBeInTheDocument()
    expect(screen.queryByText(/\byou(r)?\b/i)).not.toBeInTheDocument()
    for (const link of screen.getAllByRole('link')) expect(link.getAttribute('href')).toContain('from=home')
    expect(within(screen.getByTestId('home-card-polls')).getByRole('link', { name: 'Answer Now' })).toHaveAttribute('href', '/account/players/k1/polls/availability?from=home#poll-p1')
    expect(within(screen.getByTestId('home-card-nextMatch')).getByRole('link', { name: 'Answer' })).toHaveAttribute('href', '/account/players/k1/polls/availability?from=home#poll-p1')
  })

  it('shows only the attention cards when nothing else is there', async () => {
    renderHome({ ...FULL, 'GET /me/players/k1/matches': matchList(), 'GET /me/players/k1/results': makeResultList([]) })
    await screen.findByTestId('home-card-invitations')
    await waitFor(() => expect(cardIds()).toEqual(['polls', 'notifications', 'invitations']))
    expect(screen.queryByTestId('home-caught-up')).not.toBeInTheDocument()
  })

  it('says "All caught up" above the quiet cards when nothing needs attention', async () => {
    renderHome({ ...NOTHING, 'GET /me/players/k1/results': FULL['GET /me/players/k1/results'] })
    expect(await screen.findByTestId('home-card-latestResult')).toBeInTheDocument()
    expect(screen.getByTestId('home-caught-up')).toHaveTextContent('All caught up')
    expect(cardIds()).toEqual(['latestResult'])
  })

  it('shows the empty state when there is nothing at all', async () => {
    renderHome(NOTHING)
    const empty = await screen.findByTestId('home-empty')
    expect(empty).toHaveTextContent('Nothing to show yet')
    expect(empty).toHaveTextContent('Polls, matches and results will appear here.')
    expect(screen.queryByTestId('home-caught-up')).not.toBeInTheDocument()
  })

  it('does not show the Notifications card once the unread count is zero', async () => {
    renderHome({ ...FULL, 'GET /me/players/k1/messages/summary': { unreadCount: 0 } })
    await screen.findByTestId('home-card-latestResult')
    expect(screen.queryByTestId('home-card-notifications')).not.toBeInTheDocument()
  })

  it('counts pending link requests only, and opens the link requests when they outnumber invitations', async () => {
    renderHome({ ...NOTHING, 'GET /me/link-requests': [{ id: 'l1', status: 'PENDING' }, { id: 'l2', status: 'PENDING' }, { id: 'l3', status: 'DECLINED' }] })
    const card = await screen.findByTestId('home-card-invitations')
    expect(card).toHaveTextContent('2 waiting')
    expect(within(card).getByRole('link', { name: 'Link request' })).toHaveAttribute('href', '/account/players/k1/account/requests?from=home')
  })
})

// docs/specs/164 (Hub Home): a person who also manages a team sees the next managed match; everyone else is unchanged and makes no read.
describe('HubHome Team Manager card', () => {
  const MANAGED = [tmSummary({ matchId: 'tm1', date: '2026-11-08', time: '09:00', home: { name: 'Villagers' }, away: { name: 'Eagles' } })]
  const managerReads = () => http.get.mock.calls.filter((call) => call[0] === '/me/team-manager/matches')

  it('shows the card after Selected and before Latest Result, linking to the Team Manager match with ?from=home', async () => {
    renderHome({ ...FULL, 'POST /me/activate': { teamManager: { active: true } }, 'GET /me/team-manager/matches': MANAGED })
    await screen.findByTestId('home-card-teamManager')
    expect(cardIds()).toEqual(['polls', 'notifications', 'invitations', 'nextMatch', 'selected', 'teamManager', 'latestResult'])
    const card = screen.getByTestId('home-card-teamManager')
    expect(card).toHaveTextContent('Villagers v Eagles')
    expect(within(card).getByRole('link')).toHaveAttribute('href', '/account/team-manager/matches/tm1?from=home')
  })

  it('makes no manager read, and shows no card, for a person with no assignment', async () => {
    renderHome({ ...FULL, 'POST /me/activate': { teamManager: { active: false } }, 'GET /me/team-manager/matches': MANAGED })
    await screen.findByTestId('home-card-latestResult')
    expect(managerReads()).toHaveLength(0)
    expect(screen.queryByTestId('home-card-teamManager')).not.toBeInTheDocument()
  })

  it('makes no manager read when the access answer is missing', async () => {
    renderHome({ ...FULL, 'GET /me/team-manager/matches': MANAGED })
    await screen.findByTestId('home-card-latestResult')
    expect(managerReads()).toHaveLength(0)
  })

  it('shows no card, and no error card, when the manager read fails or finds nothing', async () => {
    const failed = renderHome({ ...FULL, 'POST /me/activate': { teamManager: { active: true } }, 'GET /me/team-manager/matches': httpError(500) })
    await screen.findByTestId('home-card-latestResult')
    await waitFor(() => expect(managerReads().length).toBeGreaterThan(0))
    expect(screen.queryByTestId('home-card-teamManager')).not.toBeInTheDocument()
    failed.unmount()

    renderHome({ ...FULL, 'POST /me/activate': { teamManager: { active: true } }, 'GET /me/team-manager/matches': [] })
    await screen.findByTestId('home-card-latestResult')
    expect(screen.queryByTestId('home-card-teamManager')).not.toBeInTheDocument()
  })
})

// docs/specs/171: a switched-off area is never read and its cards are absent; a person who follows players gets the quiet Following card.
describe('HubHome access switches and Following', () => {
  it('shows the cards of no area the main contact has switched off', async () => {
    renderHome({
      ...FULL,
      'GET /me/players/k1': makeMyPlayer({ firstName: 'Sam', lastName: 'Naidoo', canAnswerAvailability: false, canViewSchedule: false, canViewStatsResults: false, canViewUpdates: false }),
    })
    await screen.findByTestId('home-card-invitations')
    await waitFor(() => expect(cardIds()).toEqual(['invitations']))
    expect(screen.queryByTestId('home-card-polls-error')).not.toBeInTheDocument()
  })

  it('a switch that is off hides only its own cards', async () => {
    renderHome({ ...FULL, 'GET /me/players/k1': makeMyPlayer({ firstName: 'Sam', lastName: 'Naidoo', canAnswerAvailability: false }) })
    await screen.findByTestId('home-card-latestResult')
    expect(cardIds()).toEqual(['notifications', 'invitations', 'nextMatch', 'selected', 'latestResult'])
  })

  it('shows the Following card, quiet and last, opening the Following list in this Hub', async () => {
    renderHome({ ...FULL, 'GET /me/following': [{ linkId: 'f1', firstName: 'Zara', lastName: 'Khan', clubs: [{ clubId: 'c9', name: 'Hillcrest CC' }] }] })
    const card = await screen.findByTestId('home-card-following')
    expect(cardIds().at(-1)).toBe('following')
    expect(card).toHaveAttribute('data-tone', 'quiet')
    expect(card).toHaveTextContent('Following 1 player')
    expect(within(card).getByRole('link')).toHaveAttribute('href', '/account/players/k1/following/following?from=home')
  })

  it('shows no Following card for nobody followed or a failed read, and never an error card for it', async () => {
    const empty = renderHome({ ...FULL, 'GET /me/following': [] })
    await screen.findByTestId('home-card-latestResult')
    expect(screen.queryByTestId('home-card-following')).not.toBeInTheDocument()
    empty.unmount()
    cleanup()

    renderHome({ ...FULL, 'GET /me/following': httpError(500) })
    await screen.findByTestId('home-card-latestResult')
    expect(screen.queryByTestId('home-card-following')).not.toBeInTheDocument()
    expect(screen.queryByTestId('home-card-following-error')).not.toBeInTheDocument()
  })
})

describe('HubHome loading and failure', () => {
  it('shows a loading card while its read is pending, without affecting the others', async () => {
    renderHome({ ...FULL, 'GET /me/players/k1/results': () => new Promise(() => undefined) })
    expect(await screen.findByTestId('home-card-polls')).toBeInTheDocument()
    expect(screen.getByTestId('home-card-latestResult-loading')).toHaveAttribute('aria-busy', 'true')
  })

  it('shows "Could not load" with Retry on the failing card only, and Retry brings the card back', async () => {
    const user = userEvent.setup({ advanceTimers: () => undefined })
    let fail = true
    renderHome({ ...FULL, 'GET /me/players/k1/results': () => (fail ? httpError(500) : makeResultList([resultRow()])) })
    const failed = await screen.findByTestId('home-card-latestResult-error')
    expect(failed).toHaveTextContent('Could not load')
    expect(cardIds()).toEqual(['polls', 'notifications', 'invitations', 'nextMatch', 'selected'])
    expect(screen.queryByText(/could not be loaded/i)).not.toBeInTheDocument()
    fail = false
    await user.click(within(failed).getByRole('button', { name: 'Retry' }))
    expect(await screen.findByTestId('home-card-latestResult')).toBeInTheDocument()
    expect(screen.queryByTestId('home-card-latestResult-error')).not.toBeInTheDocument()
  })

  it('a failing Polls read shows Retry on the Polls card and keeps the rest', async () => {
    renderHome({ ...FULL, 'GET /me/players/k1/polls': httpError(500) })
    expect(await screen.findByTestId('home-card-polls-error')).toHaveTextContent('Could not load')
    expect(await screen.findByTestId('home-card-notifications')).toBeInTheDocument()
    expect(screen.queryByTestId('home-empty')).not.toBeInTheDocument()
  })
})

describe('HubHome greeting', () => {
  it('shows the player card on a phone', async () => {
    setPhone(true)
    renderHome(FULL)
    const greeting = await screen.findByTestId('hub-player-card')
    expect(greeting).toHaveTextContent('Sam Naidoo')
    expect(greeting).toHaveTextContent('Riverside CC')
  })

  it('does not repeat the greeting on a wide screen', async () => {
    renderHome(FULL)
    await screen.findByTestId('home-card-polls')
    expect(screen.queryByTestId('hub-player-card')).not.toBeInTheDocument()
  })
})

describe('HubHome last visit', () => {
  it('has no "N new" chip and writes the visit when it closes, when there is no stored anchor', async () => {
    const view = renderHome(FULL)
    const card = await screen.findByTestId('home-card-latestResult')
    expect(within(card).queryByTestId('home-card-chip')).not.toBeInTheDocument()
    expect(localStorage.getItem(ANCHOR_KEY)).toBeNull()
    view.unmount()
    expect(localStorage.getItem(ANCHOR_KEY)).toBe(NOW.toISOString())
  })

  it('counts results after the stored visit and holds that anchor for the whole visit', async () => {
    localStorage.setItem(ANCHOR_KEY, new Date(2026, 10, 3, 20, 0).toISOString())
    const view = renderHome(FULL)
    const card = await screen.findByTestId('home-card-latestResult')
    expect(within(card).getByText('1 new')).toBeInTheDocument()
    expect(localStorage.getItem(ANCHOR_KEY)).toBe(new Date(2026, 10, 3, 20, 0).toISOString())
    view.unmount()
    expect(localStorage.getItem(ANCHOR_KEY)).toBe(NOW.toISOString())
    cleanup()
  })

  it('treats a corrupt stored value as no anchor', async () => {
    localStorage.setItem(ANCHOR_KEY, 'tuesday')
    renderHome(FULL)
    const card = await screen.findByTestId('home-card-latestResult')
    expect(within(card).queryByText(/new$/)).not.toBeInTheDocument()
  })
})
