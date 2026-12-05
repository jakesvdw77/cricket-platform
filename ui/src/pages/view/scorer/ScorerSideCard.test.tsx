import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { scPlayer, scSide } from '../../../test/scorerFixtures'
import { expectNoContactSurface } from '../../../test/noContactSurface'
import { NO_LINEUP_TEXT, NOT_ANNOUNCED_TEXT, ScorerSideCard, asRowPlayer } from './ScorerSideCard'

// docs/specs/165 rules 5, 14 and 15: an announced side lists its line-up with shirt numbers and markers; an unannounced side shows no names;
// a team the club holds no line-up for shows its name only. No contact surface in any state.
const renderCard = (side = scSide()) => render(<ScorerSideCard side={side} />)

describe('ScorerSideCard', () => {
  it('lists an announced side in batting order with markers, the 12th last, and a shirt number on the right (no phone button)', () => {
    renderCard()
    const card = within(screen.getByTestId('scorer-side-card'))
    expect(card.getByTestId('side-announced-chip')).toHaveTextContent('Announced')
    const rows = card.getAllByTestId('lineup-row')
    expect(rows.map((row) => within(row).getByText(/One|Two|Three|Man/).textContent)).toEqual(['Opener One', 'Keeper Two', 'Third Three', 'Twelfth Man'])
    expect(within(rows[0]).getByLabelText('Position 1')).toBeInTheDocument()
    expect(within(rows[3]).getByLabelText('Position 12th')).toBeInTheDocument()
    expect(within(rows[0]).getByText('C')).toBeInTheDocument()
    expect(within(rows[1]).getByText('W/K')).toBeInTheDocument()
    expect(within(rows[3]).getByText('12th', { selector: 'span' })).toBeInTheDocument()
    expect(within(rows[0]).getByLabelText('Shirt number 7')).toHaveTextContent('7')
    expect(within(rows[1]).getByLabelText('Shirt number 21')).toBeInTheDocument()
    expect(within(rows[2]).queryByLabelText(/Shirt number/)).not.toBeInTheDocument()
    expectNoContactSurface()
  })

  it('numbers a row by its place when the server sent no batting position', () => {
    renderCard(scSide({ lineup: [scPlayer({ name: 'Ann Ash' }), scPlayer({ name: 'Bob Birch' })] }))
    expect(screen.getByLabelText('Position 1')).toBeInTheDocument()
    expect(screen.getByLabelText('Position 2')).toBeInTheDocument()
  })

  it('says "Team not announced yet" for an unannounced side and shows no names, numbers or markers', () => {
    renderCard(scSide({ announced: false, lineup: [] }))
    expect(screen.getByTestId('side-announced-chip')).toHaveTextContent(NOT_ANNOUNCED_TEXT)
    expect(screen.getByTestId('side-not-announced')).toHaveTextContent('Team not announced yet')
    expect(screen.queryByTestId('lineup-row')).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Shirt number|Position/)).not.toBeInTheDocument()
    expectNoContactSurface()
  })

  it('shows the name only, "No line-up held for this team", when the club holds no line-up (not "not announced")', () => {
    renderCard(scSide({ teamName: 'Coastal U15', home: false, announced: false, lineupOnRecord: false, lineup: [] }))
    expect(screen.getByRole('heading', { name: 'Coastal U15' })).toBeInTheDocument()
    expect(screen.getByTestId('side-no-lineup')).toHaveTextContent(NO_LINEUP_TEXT)
    expect(screen.queryByText(NOT_ANNOUNCED_TEXT)).not.toBeInTheDocument()
    expect(screen.getByTestId('side-home-chip')).toHaveTextContent('Away')
    expectNoContactSurface()
  })

  it('says so when an announced side has no players', () => {
    renderCard(scSide({ lineup: [] }))
    expect(screen.getByText('No players in the line-up')).toBeInTheDocument()
  })
})

describe('asRowPlayer', () => {
  it('carries the full name in firstName and never a contact', () => {
    const row = asRowPlayer(scPlayer({ name: 'Sam Jones', shirtNumber: 9, captain: true, wicketkeeper: true, twelfthMan: false, position: 4 }))
    expect(row).toMatchObject({ firstName: 'Sam Jones', lastName: '', shirtNumber: 9, battingPosition: 4, captain: true, keeper: true, twelfth: false })
    expect(row.contacts).toEqual([])
  })
})
