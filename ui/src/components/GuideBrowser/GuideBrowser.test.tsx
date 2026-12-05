import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { GuideBrowser } from './GuideBrowser'
import type { Guide } from '../../api/tutorialsApi'

const guide = (id: string, audience: Guide['audience'], order: number | null): Guide => ({ id, title: `Guide ${id}`, summary: '', audience, durationSeconds: 60, video: `${id}.mp4`, poster: null, captions: null, lastChecked: null, order, topic: null })
const guides = [guide('b', 'TEAM_MANAGER', 2), guide('a', 'TEAM_MANAGER', 1), guide('c', 'SCORER', null)]

function Search() {
  return <div data-testid="search">{useLocation().search}</div>
}

describe('GuideBrowser', () => {
  it('writes the chosen role to ?for= and clears it for All', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><GuideBrowser guides={guides} /><Search /></MemoryRouter>)
    await user.click(screen.getByRole('button', { name: 'Scorer, 1' }))
    expect(screen.getByTestId('search')).toHaveTextContent('?for=scorer')
    expect(screen.getByTestId('guide-card-c')).toHaveTextContent('Start here')
    await user.click(screen.getByRole('button', { name: 'All (3)' }))
    expect(screen.getByTestId('search')).toBeEmptyDOMElement()
  })

  it('orders a role by order and badges only the first', () => {
    render(<MemoryRouter initialEntries={['/?for=team-manager']}><GuideBrowser guides={guides} /></MemoryRouter>)
    const cards = screen.getAllByRole('article')
    expect(cards.map((card) => card.getAttribute('data-testid'))).toEqual(['guide-card-a', 'guide-card-b'])
    expect(screen.getAllByText('Start here')).toHaveLength(1)
  })
})
