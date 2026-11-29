import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PhoneBackSlotContext, PhoneMenuSlotContext } from '../phoneBackSlot'
import { HubPhoneBarButtons } from './HubPhoneBarButtons'
import type { HubPhoneBarButtonsProps } from './HubPhoneBarButtons'

// docs/specs/162, the phone top bar: Home in the left slot only where a page has no Back, Menu in the right slot on every page but the menu screen.
const slots = () => {
  const left = document.body.appendChild(document.createElement('div'))
  const right = document.body.appendChild(document.createElement('div'))
  return { left, right }
}

function renderButtons(props: Partial<HubPhoneBarButtonsProps> = {}, withSlots = true) {
  const { left, right } = slots()
  const go = vi.fn()
  render(
    <PhoneBackSlotContext.Provider value={withSlots ? left : null}>
      <PhoneMenuSlotContext.Provider value={withSlots ? right : null}>
        <HubPhoneBarButtons playerKey="k1" hasBack={false} onHome={false} onMenuScreen={false} go={go} {...props} />
      </PhoneMenuSlotContext.Provider>
    </PhoneBackSlotContext.Provider>,
  )
  return { go, left, right }
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('HubPhoneBarButtons', () => {
  it('puts Home in the left slot and Menu in the right slot, with the names Home and Menu', () => {
    const { left, right } = renderButtons()
    expect(left).toContainElement(screen.getByRole('button', { name: 'Home' }))
    expect(right).toContainElement(screen.getByRole('button', { name: 'Menu' }))
  })

  it('shows no Home button where the page has a Back, but keeps Menu', () => {
    renderButtons({ hasBack: true })
    expect(screen.queryByRole('button', { name: 'Home' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Menu' })).toBeInTheDocument()
  })

  it('shows no Menu button on the menu screen, but keeps Home', () => {
    renderButtons({ onMenuScreen: true })
    expect(screen.queryByRole('button', { name: 'Menu' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Home' })).toBeInTheDocument()
  })

  it('marks Home as the current page only while Home is showing', () => {
    renderButtons({ onHome: true })
    expect(screen.getByRole('button', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'Menu' })).not.toHaveAttribute('aria-current')
  })

  it('does not mark Home current on another page', () => {
    renderButtons({ onHome: false })
    expect(screen.getByRole('button', { name: 'Home' })).not.toHaveAttribute('aria-current')
  })

  it('goes to Home and to the menu screen of the player', async () => {
    const { go } = renderButtons()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Home' }))
    expect(go).toHaveBeenLastCalledWith('/account/players/k1/home')
    await user.click(screen.getByRole('button', { name: 'Menu' }))
    expect(go).toHaveBeenLastCalledWith('/account/players/k1/menu')
  })

  it('draws nothing without the slots, as on a wide screen', () => {
    renderButtons({}, false)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
