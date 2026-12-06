import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import TutorialsPage from './TutorialsPage'

const g = (id: string, title: string, audience: string, extra: Record<string, unknown> = {}) => ({ id, title, summary: 's', audience, durationSeconds: 60, video: `${id}.mp4`, poster: null, captions: null, lastChecked: null, ...extra })

function renderPage(body: unknown) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => body }))
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <TutorialsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const titles = (section: HTMLElement) => within(section).getAllByRole('article').map((card) => within(card).getByRole('heading', { level: 3 }).textContent)

afterEach(() => vi.unstubAllGlobals())

describe('TutorialsPage', () => {
  it('shows For You with the club manager guides first, then team manager and scorer, and leaves out parent guides', async () => {
    renderPage({ guides: [g('p', 'Parent One', 'PARENT'), g('s', 'Scorer One', 'SCORER'), g('t', 'Team One', 'TEAM_MANAGER'), g('c', 'Club One', 'CLUB_MANAGER')] })
    expect(await screen.findByRole('heading', { level: 1, name: 'Tutorials' })).toBeInTheDocument()
    const forYou = await screen.findByTestId('tutorials-for-you')
    expect(titles(forYou)).toEqual(['Club One', 'Team One', 'Scorer One'])
    expect(within(forYou).getAllByRole('link', { name: /Open the .* page/ })[0]).toHaveAttribute('href', '/guides/c')
  })

  it('groups All Guides by audience when no guide has a topic', async () => {
    renderPage({ guides: [g('p', 'Parent One', 'PARENT'), g('t', 'Team One', 'TEAM_MANAGER')] })
    const all = await screen.findByTestId('tutorials-all')
    expect(within(all).getByTestId('audience-TEAM_MANAGER')).toBeInTheDocument()
    expect(titles(within(all).getByTestId('audience-PARENT'))).toEqual(['Parent One'])
    expect(screen.queryByTestId('tutorials-for-you')).toBeInTheDocument()
  })

  it('shows a shared guide once on the page', async () => {
    renderPage({ guides: [g('x', 'Shared', 'CLUB_MANAGER', { alsoFor: ['TEAM_MANAGER', 'PLAYER'] }), g('t', 'Team One', 'TEAM_MANAGER')] })
    const forYou = await screen.findByTestId('tutorials-for-you')
    expect(titles(forYou)).toEqual(['Shared', 'Team One'])
    const all = await screen.findByTestId('tutorials-all')
    expect(titles(all)).toEqual(['Team One', 'Shared'])
  })

  it('groups All Guides by topic when topics exist, ordered, with untopiced guides under Other', async () => {
    renderPage({
      guides: [g('a', 'Add Players', 'CLUB_MANAGER', { topic: 'People', order: 2 }), g('b', 'Set Up', 'CLUB_MANAGER', { topic: 'People', order: 1 }), g('c', 'Loose', 'PARENT')],
    })
    const all = await screen.findByTestId('tutorials-all')
    expect(titles(within(all).getByTestId('topic-People'))).toEqual(['Set Up', 'Add Players'])
    expect(titles(within(all).getByTestId('topic-Other'))).toEqual(['Loose'])
    const keys = within(all).getAllByTestId(/^topic-/).map((el) => el.getAttribute('data-testid'))
    expect(keys).toEqual(['topic-People', 'topic-Other'])
  })

  it('shows No tutorials yet when the list is empty or missing, with no sections', async () => {
    renderPage({ guides: [] })
    expect(await screen.findByText('No tutorials yet')).toBeInTheDocument()
    expect(screen.queryByTestId('tutorials-for-you')).not.toBeInTheDocument()
    expect(screen.queryByTestId('tutorials-all')).not.toBeInTheDocument()
  })
})
