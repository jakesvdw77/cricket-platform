import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import GuidesPage from './GuidesPage'

const g = (id: string, title: string, audience: string, extra: Record<string, unknown> = {}) => ({ id, title, summary: 's', audience, durationSeconds: 60, video: `${id}.mp4`, poster: null, captions: null, lastChecked: null, ...extra })
const list = {
  courses: [
    { id: 'club', title: 'Club course', audience: 'CLUB_MANAGER', order: 1 },
    { id: 'parent', title: 'Parent course', audience: 'PARENT', order: 2 },
    { id: 'match-day', title: 'Match day course', audience: 'TEAM_MANAGER', alsoAudiences: ['SCORER'], order: 3 },
    { id: 'player', title: 'Player course', audience: 'PLAYER', order: 4, status: 'soon' },
  ],
  guides: [g('cm', 'Club Guide', 'CLUB_MANAGER'), g('p1', 'First', 'PARENT', { step: 1 }), g('tm', 'Team Guide', 'TEAM_MANAGER')],
}

function renderAt(path: string, body: unknown = list) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => body }))
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/guides" element={<GuidesPage />} />
          <Route path="/guides/course/:course" element={<div data-testid="course-page" />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => window.localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('GuidesPage', () => {
  it('lists the courses with Scorer coming soon', async () => {
    renderAt('/guides')
    expect(await screen.findByRole('heading', { level: 1, name: 'Guides' })).toBeInTheDocument()
    expect(await screen.findByTestId('course-card-parent')).toBeInTheDocument()
    expect(screen.getByTestId('course-card-club')).toBeInTheDocument()
    expect(screen.getByTestId('course-card-player')).toHaveTextContent('Coming soon')
  })

  it('an old ?for=parent link goes to the Parent course', async () => {
    renderAt('/guides?for=parent')
    expect(await screen.findByTestId('course-page')).toBeInTheDocument()
  })

  it('an old ?for=scorer link goes to the course that holds the scorer videos', async () => {
    renderAt('/guides?for=scorer')
    expect(await screen.findByTestId('course-page')).toBeInTheDocument()
  })

  it('?for= a coming soon role stays on the guides page', async () => {
    renderAt('/guides?for=player')
    expect(await screen.findByTestId('course-card-parent')).toBeInTheDocument()
  })

  it('shows an empty message when the list is empty', async () => {
    renderAt('/guides', { guides: [] })
    expect(await screen.findByText('No guides yet')).toBeInTheDocument()
  })
})
