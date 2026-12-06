import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import GuidesPage from './GuidesPage'

const g = (id: string, title: string, audience: string, order: number | null) => ({ id, title, summary: 's', audience, durationSeconds: 60, video: `${id}.mp4`, poster: null, captions: null, lastChecked: null, order })
const list = { guides: [g('tm2', 'Second', 'TEAM_MANAGER', 2), g('tm1', 'First', 'TEAM_MANAGER', 1), g('cm', 'Club Guide', 'CLUB_MANAGER', 1)] }

function renderAt(path: string, body: unknown = list) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => body }))
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <GuidesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('GuidesPage', () => {
  it('lists every guide with role choices and counts, and a Coming soon choice with no guides is disabled', async () => {
    renderAt('/guides')
    expect(await screen.findByRole('heading', { level: 1, name: 'Guides' })).toBeInTheDocument()
    expect(await screen.findByTestId('guide-card-tm1')).toBeInTheDocument()
    expect(screen.getByTestId('guide-card-cm')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'All (3)' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Team Manager, 2' })).toBeEnabled()
    const scorer = screen.getByRole('button', { name: 'Scorer, Coming soon' })
    expect(scorer).toBeDisabled()
    expect(scorer).toHaveTextContent('Coming soon')
    expect(screen.getByRole('button', { name: 'Parent, Coming soon' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Player, Coming soon' })).toBeDisabled()
    expect(screen.queryByText('Start here')).not.toBeInTheDocument()
  })

  it('preselects the role from ?for= and badges the lowest order guide Start here', async () => {
    renderAt('/guides?for=team-manager')
    expect(await screen.findByTestId('guide-card-tm1')).toBeInTheDocument()
    expect(screen.queryByTestId('guide-card-cm')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Team Manager, 2' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getAllByText('Start here')).toHaveLength(1)
    const cards = screen.getAllByRole('article')
    expect(cards[0]).toHaveTextContent('First')
    expect(cards[0]).toHaveTextContent('Start here')
    expect(cards[1]).toHaveTextContent('Second')
  })

  it('filters when a role is chosen and returns to all', async () => {
    const user = userEvent.setup()
    renderAt('/guides')
    await screen.findByTestId('guide-card-cm')
    await user.click(screen.getByRole('button', { name: 'Club Manager, 1' }))
    expect(screen.queryByTestId('guide-card-tm1')).not.toBeInTheDocument()
    expect(screen.getByTestId('guide-card-cm')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'All (3)' }))
    expect(screen.getByTestId('guide-card-tm1')).toBeInTheDocument()
  })

  it('treats a role with no guides in ?for= as All', async () => {
    renderAt('/guides?for=scorer')
    expect(await screen.findByTestId('guide-card-tm1')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'All (3)' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('shows an empty message when the list is empty', async () => {
    renderAt('/guides', { guides: [] })
    expect(await screen.findByText('No guides yet')).toBeInTheDocument()
  })
})
