import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { HubPillStrip } from './HubPillStrip'
import { HUB_NAV } from './hubNav'
import type { HubNavItem } from './hubNav'

// docs/specs/121: the phone's sub menu as a pill row.
const account = HUB_NAV.find((item) => item.id === 'account') as HubNavItem
const club = HUB_NAV.find((item) => item.id === 'club') as HubNavItem

describe('HubPillStrip', () => {
  it('renders one pill per child in a navigation named for the section, and marks the selected one', () => {
    render(<HubPillStrip label="Club pages" items={club.children as HubNavItem[]} selectedId="club.fields" onSelect={vi.fn()} />)

    const nav = screen.getByRole('navigation', { name: 'Club pages' })
    const pills = nav.querySelectorAll('button')
    expect(Array.from(pills).map((pill) => pill.textContent)).toEqual(['Club info', 'Gallery', 'Social Media', 'Field Directory', 'Bookings', 'Other Services'])
    expect(screen.getByRole('button', { name: 'Field Directory' })).toHaveAttribute('aria-current', 'page')
    expect(Array.from(pills).filter((pill) => pill.hasAttribute('aria-current'))).toHaveLength(1)
  })

  it('marks Soon pills with a dashed border, and the selected pill is never dashed', () => {
    render(<HubPillStrip label="Club pages" items={club.children as HubNavItem[]} selectedId="club.fields" onSelect={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'Bookings' })).toHaveStyle({ borderStyle: 'dashed' })
    expect(screen.getByRole('button', { name: 'Field Directory' })).toHaveStyle({ borderStyle: 'solid' })
  })

  it('reports the tapped pill, Soon or live', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<HubPillStrip label="Club pages" items={club.children as HubNavItem[]} selectedId="club.fields" onSelect={onSelect} />)

    await user.click(screen.getByRole('button', { name: 'Bookings' }))
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'club.bookings' }))
    await user.click(screen.getByRole('button', { name: 'Club info' }))
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'club.info' }))
  })

  it('still reports action items so the page can act on them', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<HubPillStrip label="Account pages" items={account.children as HubNavItem[]} selectedId="account.invitations" onSelect={onSelect} />)

    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ action: 'signOut' }))
    await user.click(screen.getByRole('button', { name: 'Link more players' }))
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ action: 'findPlayers' }))
  })
  // Owner, 2026-12-07 (Hub tabs, option 1): level 1 is plain underlined tabs, level 2 one connected segmented control; roles and aria do not change.
  it('draws underlined tabs by default: a gold bottom border on the open one, none on the others, no pill radius', () => {
    render(<HubPillStrip label="Club pages" items={club.children as HubNavItem[]} selectedId="club.fields" onSelect={vi.fn()} />)

    const open = screen.getByRole('button', { name: 'Field Directory' })
    expect(open).toHaveStyle({ borderBottomWidth: '3px' })
    expect(open).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'Gallery' })).not.toHaveAttribute('aria-current')
    expect(getComputedStyle(screen.getByRole('button', { name: 'Gallery' })).borderBottomColor).not.toBe(getComputedStyle(open).borderBottomColor)
    expect(getComputedStyle(open).borderRadius).not.toBe('999px')
  })

  it('draws a connected segmented control when compact, with the same navigation, buttons and aria-current', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<HubPillStrip label="Stats pages" compact items={club.children as HubNavItem[]} selectedId="club.gallery" onSelect={onSelect} />)

    const nav = screen.getByRole('navigation', { name: 'Stats pages' })
    const buttons = nav.querySelectorAll('button')
    expect(buttons).toHaveLength(6)
    expect(screen.getByRole('button', { name: 'Gallery' })).toHaveAttribute('aria-current', 'page')
    expect(Array.from(buttons).filter((button) => button.hasAttribute('aria-current'))).toHaveLength(1)
    // One shared frame around every segment, not a frame per button.
    const frame = buttons[0].parentElement as HTMLElement
    expect(Array.from(buttons).every((button) => button.parentElement === frame)).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Club info' }))
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'club.info' }))
  })

  it('an explicit variant wins over compact, and a count shows as muted text inside the item', () => {
    render(<HubPillStrip label="Polls" compact variant="tabs" items={[{ id: 'a', label: 'Open Polls', count: 3 }, { id: 'b', label: 'Recently Closed Polls', count: 0 }]} selectedId="a" onSelect={vi.fn()} />)

    expect(screen.getByRole('button', { name: /Open Polls/ })).toHaveStyle({ borderBottomWidth: '3px' })
    expect(screen.getAllByTestId('pill-count').map((count) => count.textContent)).toEqual(['3', '0'])
    expect(screen.getByRole('button', { name: /Recently Closed Polls/ })).toBeInTheDocument()
  })
})
