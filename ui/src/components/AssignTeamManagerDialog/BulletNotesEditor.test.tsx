import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { BulletNotesEditor, cleanNotes } from './BulletNotesEditor'

// docs/specs/164 rule 17: at most 10 bullets of 200 characters, one per row.
function Harness({ start = [] as string[], disabled = false }) {
  const [rows, setRows] = useState(start)
  return <BulletNotesEditor value={rows} onChange={setRows} disabled={disabled} />
}

describe('BulletNotesEditor', () => {
  it('adds, edits and removes bullets', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Add Bullet' }))
    await user.type(screen.getByLabelText('Note 1'), 'First')
    await user.click(screen.getByRole('button', { name: 'Add Bullet' }))
    await user.type(screen.getByLabelText('Note 2'), 'Second')
    await user.click(screen.getByRole('button', { name: 'Remove note 1' }))
    expect(screen.getAllByRole('textbox')).toHaveLength(1)
    expect(screen.getByLabelText('Note 1')).toHaveValue('Second')
  })

  it('caps a row at 200 characters and the list at 10 bullets', async () => {
    const user = userEvent.setup()
    render(<Harness start={Array.from({ length: 9 }, (_, i) => `n${i}`)} />)
    expect(screen.getByLabelText('Note 1')).toHaveAttribute('maxlength', '200')
    const add = screen.getByRole('button', { name: 'Add Bullet' })
    expect(add).toBeEnabled()
    await user.click(add)
    expect(screen.getAllByRole('textbox')).toHaveLength(10)
    expect(add).toBeDisabled()
  })

  it('disables everything while disabled', () => {
    render(<Harness start={['x']} disabled />)
    expect(screen.getByRole('button', { name: 'Add Bullet' })).toBeDisabled()
    expect(screen.getByLabelText('Note 1')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Remove note 1' })).toBeDisabled()
  })
})

describe('cleanNotes', () => {
  it('trims and drops blank rows, keeping order', () => {
    expect(cleanNotes([' a ', '', '   ', 'b'])).toEqual(['a', 'b'])
  })
})
