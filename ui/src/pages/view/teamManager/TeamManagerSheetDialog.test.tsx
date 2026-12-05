import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { tmMatch, tmSquad } from '../../../test/teamManagerFixtures'
import { TeamManagerSheetDialog } from './TeamManagerSheetDialog'

const generate = vi.fn()
const downloadFile = vi.fn()
vi.mock('../../../utils/share/printableTeamSheetPdf', () => ({ generateTeamSheetPdf: (...args: unknown[]) => generate(...args) }))
vi.mock('../../../utils/share/downloadFile', () => ({ downloadFile: (...args: unknown[]) => downloadFile(...args) }))

// docs/specs/164 rules 5 to 7, acceptance 8: the Poster sheet from loaded data. On-the-day gets Selected Side alone; standing managers get three.
const file = () => new File(['x'], 'sheet.pdf', { type: 'application/pdf' })
const lastSheet = () => generate.mock.calls.at(-1)?.[0][0]
const lastOptions = () => generate.mock.calls.at(-1)?.[1]

beforeEach(() => {
  vi.clearAllMocks()
  generate.mockResolvedValue(file())
  URL.createObjectURL = vi.fn(() => 'blob:sheet')
  URL.revokeObjectURL = vi.fn()
})

describe('TeamManagerSheetDialog', () => {
  it('makes the Selected Side poster in batting order for a match, and offers no other layout when squad modes are off', async () => {
    render(<TeamManagerSheetDialog open onClose={vi.fn()} match={tmMatch()} allowSquadModes={false} />)
    expect(screen.queryByRole('group', { name: 'Sheet type' })).not.toBeInTheDocument()
    await waitFor(() => expect(generate).toHaveBeenCalled())
    expect(lastSheet().selectedSide).toBe(true)
    expect(lastSheet().players.map((p: { lastName: string }) => p.lastName)).toEqual(['One', 'Two', 'Three', 'Man'])
    expect(lastOptions()).toMatchObject({ style: 'poster', batBowl: true, comment: true, extraLines: false, playingBox: false })
    expect(await screen.findByTestId('team-manager-sheet-ready')).toHaveTextContent('Team Sheet - Riverside U15 A - Coastal U15 - 2099-11-08.pdf')
  })

  it('says Skipped when no side is saved, and cannot print', async () => {
    render(<TeamManagerSheetDialog open onClose={vi.fn()} match={tmMatch({ lineup: [], sideSaved: false })} allowSquadModes={false} />)
    expect(await screen.findByTestId('team-manager-sheet-skipped')).toHaveTextContent('Skipped, no side selected yet.')
    expect(generate).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Print' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Download PDF' })).toBeDisabled()
  })

  it('offers Selected Side, Whole Squad and Blank to a standing manager with a match and a squad, and switches', async () => {
    render(<TeamManagerSheetDialog open onClose={vi.fn()} match={tmMatch()} squad={tmSquad()} allowSquadModes />)
    const group = await screen.findByRole('group', { name: 'Sheet type' })
    expect(within(group).getAllByRole('button').map((b) => b.textContent)).toEqual(['Selected Side', 'Whole Squad', 'Blank'])
    await userEvent.click(within(group).getByRole('button', { name: 'Whole Squad' }))
    await waitFor(() => expect(lastSheet().selectedSide).toBeUndefined())
    expect(lastSheet().players.map((p: { lastName: string }) => p.lastName)).toEqual(['Adams', 'Zulu'])
    expect(lastOptions()).toMatchObject({ extraLines: true, playingBox: true })
  })

  it('offers only Whole Squad and Blank on the Squad page (no match)', async () => {
    render(<TeamManagerSheetDialog open onClose={vi.fn()} squad={tmSquad()} allowSquadModes />)
    const group = await screen.findByRole('group', { name: 'Sheet type' })
    expect(within(group).getAllByRole('button').map((b) => b.textContent)).toEqual(['Whole Squad', 'Blank'])
  })

  it('says so when the squad has no players', async () => {
    render(<TeamManagerSheetDialog open onClose={vi.fn()} squad={tmSquad({ players: [] })} allowSquadModes />)
    expect(await screen.findByText('This team has no players in its squad yet.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Print' })).toBeDisabled()
  })

  it('Print opens the PDF in a new tab, and Download PDF saves it', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    render(<TeamManagerSheetDialog open onClose={vi.fn()} match={tmMatch()} allowSquadModes={false} />)
    const print = screen.getByRole('button', { name: 'Print' })
    await waitFor(() => expect(print).toBeEnabled())
    await userEvent.click(print)
    expect(open).toHaveBeenCalledWith('blob:sheet', '_blank')
    await userEvent.click(screen.getByRole('button', { name: 'Download PDF' }))
    expect(downloadFile).toHaveBeenCalledTimes(1)
    open.mockRestore()
  })

  it('shows an error when the PDF cannot be made', async () => {
    generate.mockRejectedValue(new Error('boom'))
    render(<TeamManagerSheetDialog open onClose={vi.fn()} match={tmMatch()} allowSquadModes={false} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('The PDF could not be created. Try again.')
    expect(screen.getByRole('button', { name: 'Print' })).toBeDisabled()
  })

  it('Close calls onClose', async () => {
    const onClose = vi.fn()
    render(<TeamManagerSheetDialog open onClose={onClose} match={tmMatch()} allowSquadModes={false} />)
    await userEvent.click(screen.getAllByRole('button', { name: 'Close' }).at(-1) as HTMLElement)
    expect(onClose).toHaveBeenCalled()
  })

  it('makes nothing while closed', () => {
    render(<TeamManagerSheetDialog open={false} onClose={vi.fn()} match={tmMatch()} allowSquadModes={false} />)
    expect(generate).not.toHaveBeenCalled()
  })
})
