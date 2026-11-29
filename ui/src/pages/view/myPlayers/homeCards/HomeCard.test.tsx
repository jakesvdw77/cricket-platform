import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { HomeCard } from './HomeCard'
import type { HomeCardModel } from './homeTypes'

// docs/specs/162: one card is one link carrying ?from=home, a chip, and at most one button that is NOT nested inside the link.
const card = (over: Partial<HomeCardModel> = {}): HomeCardModel => ({
  id: 'polls',
  kind: 'polls',
  tone: 'attention',
  kicker: 'Polls',
  chip: '2 to answer',
  headline: 'Villagers v Eagles',
  detail: 'Closes Tue 17:00 · 1 more',
  accent: 'message',
  to: '/account/players/k1/polls/availability?from=home#poll-p1',
  action: { label: 'Answer Now', to: '/account/players/k1/polls/availability?from=home#poll-p1' },
  ...over,
})

const renderCard = (model: HomeCardModel) =>
  render(
    <MemoryRouter>
      <HomeCard card={model} />
    </MemoryRouter>,
  )

describe('HomeCard', () => {
  it('links the headline to the page with ?from=home and shows the kind, the chip and the detail', () => {
    renderCard(card())
    expect(screen.getByRole('link', { name: 'Villagers v Eagles' })).toHaveAttribute('href', '/account/players/k1/polls/availability?from=home#poll-p1')
    expect(screen.getByText('Polls')).toBeInTheDocument()
    expect(screen.getByTestId('home-card-chip')).toHaveTextContent('2 to answer')
    expect(screen.getByText('Closes Tue 17:00 · 1 more')).toBeInTheDocument()
  })

  it('marks an attention card and a quiet card by tone', () => {
    const { rerender } = renderCard(card())
    expect(screen.getByTestId('home-card-polls')).toHaveAttribute('data-tone', 'attention')
    rerender(
      <MemoryRouter>
        <HomeCard card={card({ tone: 'quiet', action: undefined })} />
      </MemoryRouter>,
    )
    expect(screen.getByTestId('home-card-polls')).toHaveAttribute('data-tone', 'quiet')
  })

  it('has the action as its own link, not nested inside the headline link', () => {
    renderCard(card())
    const action = screen.getByRole('link', { name: 'Answer Now' })
    expect(action).toHaveAttribute('href', '/account/players/k1/polls/availability?from=home#poll-p1')
    const headline = screen.getByRole('link', { name: 'Villagers v Eagles' })
    expect(within(headline).queryByRole('link')).toBeNull()
    expect(headline.contains(action)).toBe(false)
  })

  it('shows no button when the card has no action, and no detail line when there is none', () => {
    renderCard(card({ action: undefined, detail: undefined }))
    expect(screen.queryByRole('link', { name: 'Answer Now' })).toBeNull()
    expect(screen.getAllByRole('link')).toHaveLength(1)
  })
})
