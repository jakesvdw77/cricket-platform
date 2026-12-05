import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PersonPickerFields } from './PersonPickerFields'

const EMPTY = { email: '', firstName: '', lastName: '' }

describe('PersonPickerFields', () => {
  it('leaves the picker out when nobody is listed, and keeps the three fields', () => {
    render(<PersonPickerFields people={[]} value={EMPTY} onChange={vi.fn()} />)
    expect(screen.queryByLabelText('Find A Club Manager Or Someone Used Before')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
    expect(screen.getByLabelText('First Name')).toBeInTheDocument()
    expect(screen.getByLabelText('Last Name')).toBeInTheDocument()
  })

  it('reports a typed change with the other fields kept', async () => {
    const onChange = vi.fn()
    render(<PersonPickerFields people={[]} value={{ ...EMPTY, firstName: 'A' }} onChange={onChange} />)
    await userEvent.setup().type(screen.getByLabelText('Last Name'), 'B')
    expect(onChange).toHaveBeenCalledWith({ email: '', firstName: 'A', lastName: 'B' })
  })

  it('shows the picker, grouped Club Managers then Assigned Before, and reports the chosen person with all three fields', async () => {
    const onChange = vi.fn()
    const people = [
      { firstName: 'Cathy', lastName: 'Club', email: 'cathy@club.co', source: 'CLUB_MANAGER' as const },
      { firstName: 'Ann', lastName: 'Lee', email: 'ann@stand.in', source: 'USED_BEFORE' as const },
    ]
    render(<PersonPickerFields people={people} value={EMPTY} onChange={onChange} />)
    const user = userEvent.setup()
    await user.click(screen.getByRole('combobox', { name: 'Find A Club Manager Or Someone Used Before' }))
    const list = await screen.findByRole('listbox')
    expect(within(list).getByText('Club Managers')).toBeInTheDocument()
    expect(within(list).getByText('Assigned Before')).toBeInTheDocument()
    await user.click(within(list).getByRole('option', { name: 'Ann Lee (ann@stand.in)' }))
    expect(onChange).toHaveBeenCalledWith({ email: 'ann@stand.in', firstName: 'Ann', lastName: 'Lee' })
  })

  it('disables every field while busy', () => {
    render(<PersonPickerFields people={[]} value={EMPTY} onChange={vi.fn()} disabled />)
    expect(screen.getByLabelText('Email')).toBeDisabled()
    expect(screen.getByLabelText('First Name')).toBeDisabled()
    expect(screen.getByLabelText('Last Name')).toBeDisabled()
  })
})
