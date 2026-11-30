import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AnnounceTeamDialog } from './AnnounceTeamDialog'

// docs/specs/163: the announce dialog lets the manager choose what the players see, the batting order or an alphabetical list.
function renderDialog(props: Partial<Parameters<typeof AnnounceTeamDialog>[0]> = {}) {
  const onConfirm = vi.fn()
  render(
    <AnnounceTeamDialog open candidates={[]} captainMissing={false} keeperMissing={false} pending={false} onConfirm={onConfirm} onClose={vi.fn()} {...props} />,
  )
  return onConfirm
}

describe('AnnounceTeamDialog, Shown To Players', () => {
  it('starts on Batting Order and announces with it', async () => {
    const onConfirm = renderDialog()

    expect(screen.getByText('Shown To Players')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Batting Order' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Announce team' }))

    expect(onConfirm).toHaveBeenCalledWith({ showBattingOrder: true })
  })

  it('announces Alphabetical when the manager picks it', async () => {
    const onConfirm = renderDialog()

    await userEvent.click(screen.getByRole('button', { name: 'Alphabetical' }))
    await userEvent.click(screen.getByRole('button', { name: 'Announce team' }))

    expect(onConfirm).toHaveBeenCalledWith({ showBattingOrder: false })
  })

  it('starts on the side\'s current setting', () => {
    renderDialog({ showBattingOrder: false })

    expect(screen.getByRole('button', { name: 'Alphabetical' })).toHaveAttribute('aria-pressed', 'true')
  })
})
