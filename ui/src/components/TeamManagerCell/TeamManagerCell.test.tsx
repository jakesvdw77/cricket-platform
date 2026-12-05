import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TeamManagerCell } from './TeamManagerCell'

describe('TeamManagerCell', () => {
  it('shows the manager text with the full text as the title', () => {
    render(<TeamManagerCell text="Armand Joubert (On The Day)" assigned />)
    expect(screen.getByText('Armand Joubert (On The Day)')).toHaveAttribute('title', 'Armand Joubert (On The Day)')
  })

  it('shows the dash as secondary text when nobody is assigned', () => {
    render(<TeamManagerCell text="–" assigned={false} />)
    expect(screen.getByText('–')).toBeInTheDocument()
  })
})
