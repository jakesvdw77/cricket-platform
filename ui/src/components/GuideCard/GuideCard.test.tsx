import { MemoryRouter } from 'react-router-dom'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { GuideCard } from './GuideCard'
import type { Guide } from '../../api/tutorialsApi'

const guide: Guide = {
  id: 'team-manager',
  title: 'Team Manager Guide',
  summary: 'The invitation email to the team sheet.',
  audience: 'TEAM_MANAGER',
  durationSeconds: 138,
  video: 'team-manager-guide.mp4',
  poster: 'team-manager-guide.jpg',
  captions: 'team-manager-guide.vtt',
  lastChecked: '2026-12-05',
  order: 1,
  topic: null,
}

describe('GuideCard', () => {
  it('shows the poster, title, audience, length and summary without loading the video', () => {
    render(<MemoryRouter><GuideCard guide={guide} /></MemoryRouter>)
    expect(screen.getByRole('heading', { name: 'Team Manager Guide' })).toBeInTheDocument()
    expect(screen.getByText('Team Manager')).toBeInTheDocument()
    expect(screen.getAllByText('2:18').length).toBeGreaterThan(0)
    expect(screen.getByText('The invitation email to the team sheet.')).toBeInTheDocument()
    expect(document.querySelector('img')).toHaveAttribute('src', '/tutorials/team-manager-guide.jpg')
    expect(document.querySelector('img')).toHaveAttribute('alt', '')
    expect(screen.queryByTestId('guide-video')).not.toBeInTheDocument()
  })

  it('plays the video in place on click, with the poster and an English captions track', async () => {
    render(<MemoryRouter><GuideCard guide={guide} /></MemoryRouter>)
    await userEvent.click(screen.getByRole('button', { name: 'Play Team Manager Guide' }))
    const video = screen.getByTestId('guide-video')
    expect(video).toHaveAttribute('src', '/tutorials/team-manager-guide.mp4')
    expect(video).toHaveAttribute('poster', '/tutorials/team-manager-guide.jpg')
    expect(video).toHaveAttribute('preload', 'metadata')
    expect(video.hasAttribute('controls')).toBe(true)
    const track = video.querySelector('track')
    expect(track).toHaveAttribute('kind', 'captions')
    expect(track).toHaveAttribute('srclang', 'en')
    expect(track).toHaveAttribute('src', '/tutorials/team-manager-guide.vtt')
    // Captions start off; the viewer turns them on from the player's Captions menu (owner, 2026-12-06).
    expect(track).not.toHaveAttribute('default')
    expect(screen.queryByRole('button', { name: 'Play Team Manager Guide' })).not.toBeInTheDocument()
  })

  it('has no captions track when the guide has no captions', async () => {
    render(<MemoryRouter><GuideCard guide={{ ...guide, captions: null, poster: null }} /></MemoryRouter>)
    await userEvent.click(screen.getByRole('button', { name: 'Play Team Manager Guide' }))
    expect(screen.getByTestId('guide-video').querySelector('track')).toBeNull()
    expect(document.querySelector('img')).toBeNull()
  })

  it('offers a link to the guide page only when pageHref is given', () => {
    const { rerender } = render(<MemoryRouter><GuideCard guide={guide} /></MemoryRouter>)
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    rerender(<MemoryRouter><GuideCard guide={guide} pageHref="/guides/team-manager" /></MemoryRouter>)
    expect(screen.getByRole('link', { name: /Open the Team Manager Guide page/ })).toHaveAttribute('href', '/guides/team-manager')
  })
})
