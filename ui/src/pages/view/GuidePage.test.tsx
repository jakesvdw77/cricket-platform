import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import GuidePage from './GuidePage'

const list = {
  guides: [
    { id: 'team-manager', title: 'Team Manager Guide', summary: 'From the email to the team sheet.', audience: 'TEAM_MANAGER', durationSeconds: 138, video: 'tm.mp4', poster: 'tm.jpg', captions: 'tm.vtt', lastChecked: '2026-12-05', order: 1, topic: null },
    { id: 'scorer', title: 'Scorer Guide', summary: 'Keep score.', audience: 'SCORER', durationSeconds: 90, video: 's.mp4', poster: null, captions: null, lastChecked: null, order: null, topic: null },
  ],
}

function stubList(ok: boolean) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok, json: async () => list }))
}

function renderAt(path: string) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/guides/:id" element={<GuidePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('GuidePage', () => {
  it('shows the title, the player with captions, summary, length, last-checked date and a back link', async () => {
    stubList(true)
    renderAt('/guides/team-manager')
    expect(await screen.findByRole('heading', { level: 1, name: 'Team Manager Guide' })).toBeInTheDocument()
    const video = screen.getByTestId('guide-video')
    expect(video).toHaveAttribute('src', '/tutorials/tm.mp4')
    expect(video.querySelector('track')).toHaveAttribute('src', '/tutorials/tm.vtt')
    expect(screen.getByText('From the email to the team sheet.')).toBeInTheDocument()
    expect(screen.getByTestId('guide-meta')).toHaveTextContent('Team Manager · 2:18 · Last checked 5 December 2026')
    expect(screen.getByRole('link', { name: 'Back To Guides' })).toHaveAttribute('href', '/guides?for=team-manager')
  })

  it('links to the course the guide belongs to', async () => {
    stubList(true)
    renderAt('/guides/team-manager')
    expect(await screen.findByRole('link', { name: 'Team Manager course' })).toHaveAttribute('href', '/guides/course/team-manager?lesson=team-manager')
  })

  it('lists the other guides under More guides, linking to their pages', async () => {
    stubList(true)
    renderAt('/guides/team-manager')
    const more = await screen.findByRole('heading', { name: 'More guides' })
    expect(more).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Scorer Guide' })).toHaveAttribute('href', '/guides/scorer')
    expect(screen.getByRole('link', { name: 'See all guides' })).toHaveAttribute('href', '/guides')
    expect(screen.queryByRole('link', { name: 'Team Manager Guide' })).not.toBeInTheDocument()
  })

  it('shows a friendly not-found with a link to all guides for an unknown id', async () => {
    stubList(true)
    renderAt('/guides/nope')
    expect(await screen.findByTestId('guide-not-found')).toBeInTheDocument()
    expect(screen.getByText('We could not find that guide')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See All Guides' })).toHaveAttribute('href', '/guides')
    expect(screen.queryByTestId('guide-video')).not.toBeInTheDocument()
  })

  it('shows the same not-found, not an error, when the list file is missing', async () => {
    stubList(false)
    renderAt('/guides/team-manager')
    expect(await screen.findByTestId('guide-not-found')).toBeInTheDocument()
  })
})
