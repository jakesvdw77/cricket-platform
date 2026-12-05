import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { tmPlayer } from '../../../test/teamManagerFixtures'
import { LineupRow } from './LineupRow'

// docs/specs/164 rule 5 and acceptance 2, 4: no number in the list; one phone icon opens a dark dialog with each contact and a tel: link.
const renderRow = (player = tmPlayer()) => render(<ul><LineupRow player={player} position={1} /></ul>)

describe('LineupRow and ContactLines', () => {
  it('shows no number in the list, only a phone button named for the player', () => {
    renderRow()
    expect(screen.queryByText('082 111 2222')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show contact number for Sam Jones' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Call Number' })).not.toBeInTheDocument()
  })

  it('opens a dialog listing each contact with a dialable Call Number link, then closes', async () => {
    renderRow(tmPlayer({ firstName: 'Jun', lastName: 'Ior', contacts: [{ label: 'Parent: Pat Ior', phone: '082 333 4444' }, { label: 'Second contact', phone: '+27 21 555 0100' }] }))
    await userEvent.click(screen.getByRole('button', { name: 'Show contact number for Jun Ior' }))

    const dialog = await screen.findByRole('dialog', { name: 'Jun Ior' })
    const options = within(dialog).getAllByTestId('contact-option')
    expect(options).toHaveLength(2)
    expect(within(options[0]).getByText('Parent: Pat Ior')).toBeInTheDocument()
    expect(within(options[0]).getByText('082 333 4444')).toBeInTheDocument()
    expect(within(options[0]).getByRole('link', { name: 'Call Number' })).toHaveAttribute('href', 'tel:0823334444')
    expect(within(options[1]).getByRole('link', { name: 'Call Number' })).toHaveAttribute('href', 'tel:+27215550100')

    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitForGone()
  })

  it('says "No number" with no button when there is no usable number', () => {
    renderRow(tmPlayer({ contacts: [] }))
    expect(screen.getByText('No number')).toBeInTheDocument()
    expect(screen.queryByTestId('call-button')).not.toBeInTheDocument()
  })

  it('treats a number that cannot be dialled as no number', () => {
    renderRow(tmPlayer({ contacts: [{ label: 'Sam', phone: 'n/a' }] }))
    expect(screen.getByText('No number')).toBeInTheDocument()
  })

  it('shows the batting number and markers, with the phone button and no shirt number', () => {
    render(<ul><LineupRow player={tmPlayer({ shirtNumber: 7, captain: true, keeper: true })} position={3} /></ul>)
    const row = screen.getByTestId('lineup-row')
    expect(within(row).getByLabelText('Position 3')).toBeInTheDocument()
    expect(within(row).queryByText('7')).not.toBeInTheDocument()
    expect(within(row).getByText('C')).toBeInTheDocument()
    expect(within(row).getByText('W/K')).toBeInTheDocument()
  })

  it('has no position column without a position (the squad list)', () => {
    render(<ul><LineupRow player={tmPlayer()} /></ul>)
    expect(screen.queryByLabelText(/^Position/)).not.toBeInTheDocument()
  })
})

const waitForGone = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
