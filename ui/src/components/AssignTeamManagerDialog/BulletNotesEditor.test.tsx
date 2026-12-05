import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { BulletNotesEditor, cleanNotes } from './BulletNotesEditor'

// docs/specs/164 rule 17: at most 10 bullets of 200 characters, one per row.
function Harness({ start = [] as string[], disabled = false, suggestions = [] as { text: string; sameTeam: boolean }[] }) {
  const [rows, setRows] = useState(start)
  return <BulletNotesEditor value={rows} onChange={setRows} disabled={disabled} suggestions={suggestions} />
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
    expect(screen.getAllByRole('combobox')).toHaveLength(1)
    expect(screen.getByLabelText('Note 1')).toHaveValue('Second')
  })

  it('caps a row at 200 characters and the list at 10 bullets', async () => {
    const user = userEvent.setup()
    render(<Harness start={Array.from({ length: 9 }, (_, i) => `n${i}`)} />)
    expect(screen.getByLabelText('Note 1')).toHaveAttribute('maxlength', '200')
    const add = screen.getByRole('button', { name: 'Add Bullet' })
    expect(add).toBeEnabled()
    await user.click(add)
    expect(screen.getAllByRole('combobox')).toHaveLength(10)
    expect(add).toBeDisabled()
  })

  it('offers notes used before, this team first, filters as you type, and fills the bullet on a pick', async () => {
    const user = userEvent.setup()
    const suggestions = [
      { text: 'Bring the new ball', sameTeam: true },
      { text: 'Meet 30 minutes early', sameTeam: false },
      { text: 'Bring water', sameTeam: false },
    ]
    render(<Harness start={['Bring water']} suggestions={suggestions} />)
    await user.click(screen.getByRole('button', { name: 'Add Bullet' }))
    await user.click(screen.getByLabelText('Note 2'))
    // A note already in another bullet is not offered again; this team's group comes first.
    const options = await screen.findAllByRole('option')
    expect(options.map((option) => option.textContent)).toEqual(['Bring the new ball', 'Meet 30 minutes early'])
    await user.type(screen.getByLabelText('Note 2'), 'meet')
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Meet 30 minutes early'])
    await user.click(screen.getByRole('option', { name: 'Meet 30 minutes early' }))
    expect(screen.getByLabelText('Note 2')).toHaveValue('Meet 30 minutes early')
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
