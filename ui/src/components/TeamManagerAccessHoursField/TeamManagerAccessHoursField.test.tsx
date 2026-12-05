import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { httpError } from '../../test/accountTestUtils'
import { TeamManagerAccessHoursField } from './TeamManagerAccessHoursField'

// docs/specs/164 (Club Profile): saves on blur, 1 to 168 whole hours, an invalid figure is never sent.
const field = () => screen.getByRole('textbox', { name: 'Team manager and scorer access, hours after the match' })

describe('TeamManagerAccessHoursField', () => {
  it('shows the saved figure, and is disabled while the settings load', () => {
    const first = render(<TeamManagerAccessHoursField value={24} onSave={vi.fn()} />)
    expect(field()).toHaveValue('24')
    first.unmount()
    render(<TeamManagerAccessHoursField value={undefined} onSave={vi.fn()} />)
    expect(field()).toBeDisabled()
  })

  it('saves a changed valid figure on blur only', async () => {
    const onSave = vi.fn()
    const user = userEvent.setup()
    render(<TeamManagerAccessHoursField value={24} onSave={onSave} />)
    await user.clear(field())
    await user.type(field(), '48')
    expect(onSave).not.toHaveBeenCalled()
    await user.tab()
    expect(onSave).toHaveBeenCalledWith(48)
  })

  it('does not save an unchanged figure', async () => {
    const onSave = vi.fn()
    const user = userEvent.setup()
    render(<TeamManagerAccessHoursField value={24} onSave={onSave} />)
    await user.click(field())
    await user.tab()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('refuses an empty figure and zero with the range in words, and ignores digits above 168', async () => {
    const onSave = vi.fn()
    const user = userEvent.setup()
    render(<TeamManagerAccessHoursField value={24} onSave={onSave} />)
    await user.clear(field())
    expect(screen.getByText('Enter a whole number from 1 to 168.')).toBeInTheDocument()
    await user.type(field(), '0')
    await user.tab()
    expect(onSave).not.toHaveBeenCalled()
    await user.clear(field())
    await user.type(field(), '999')
    expect(Number((field() as HTMLInputElement).value)).toBeLessThanOrEqual(168)
  })

  it('shows the server message when a save failed', () => {
    render(<TeamManagerAccessHoursField value={24} onSave={vi.fn()} error={httpError(400, { detail: 'Hours must be 1 to 168.' })} />)
    expect(screen.getByText('Hours must be 1 to 168.')).toBeInTheDocument()
  })
})
