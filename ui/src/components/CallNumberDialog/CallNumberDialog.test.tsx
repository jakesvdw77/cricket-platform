import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CallNumberDialog } from './CallNumberDialog'

describe('CallNumberDialog', () => {
  it('shows each dialable number with a Call Number link and closes', () => {
    const onClose = vi.fn()
    render(<CallNumberDialog title="Sam Jones" lines={[{ label: 'Mother', phone: '082 555 0100' }, { label: 'Bad', phone: 'none' }]} onClose={onClose} />)
    expect(screen.getAllByTestId('contact-option')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Call Number' })).toHaveAttribute('href', 'tel:0825550100')
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('shows a status instead of numbers', () => {
    render(<CallNumberDialog title="Sam" status="Loading" onClose={() => {}} />)
    expect(screen.getByText('Loading')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Call Number' })).toBeNull()
  })
})
