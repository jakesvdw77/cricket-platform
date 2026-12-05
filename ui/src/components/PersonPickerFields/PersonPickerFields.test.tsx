import { render, screen } from '@testing-library/react'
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
})
