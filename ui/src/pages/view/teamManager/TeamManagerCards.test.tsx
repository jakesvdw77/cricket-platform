import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { conditions } from '../../../test/hubLeagueFixtures'
import { tmConditions } from '../../../test/teamManagerFixtures'
import { TeamManagerBowlingPlanCard } from './TeamManagerBowlingPlanCard'
import { TeamManagerNotesCard } from './TeamManagerNotesCard'
import { NO_CONDITIONS_FOR_LEAGUE_TEXT, NO_LEAGUE_TEXT, TeamManagerPlayingConditionsCard } from './TeamManagerPlayingConditionsCard'

const generateSummary = vi.fn(async () => 'blob:summary')
const triggerDownload = vi.fn()
const downloadRemoteFile = vi.fn()
vi.mock('../../../utils/playingConditionsSummaryPdf', () => ({ generatePlayingConditionsSummaryPdf: (...args: unknown[]) => generateSummary(...(args as [])) }))
vi.mock('../../../utils/triggerDownload', () => ({ triggerDownload: (...args: unknown[]) => triggerDownload(...args) }))
vi.mock('./utils/teamManagerFormat', async (importOriginal) => ({ ...(await importOriginal<typeof import('./utils/teamManagerFormat')>()), downloadRemoteFile: (...args: unknown[]) => downloadRemoteFile(...args) }))

beforeEach(() => vi.clearAllMocks())

describe('TeamManagerNotesCard (rule 17)', () => {
  it('lists each note as a bullet', () => {
    render(<TeamManagerNotesCard notes={['Bring the new ball', 'Tea at 15:30']} />)
    const card = within(screen.getByTestId('team-manager-notes'))
    expect(card.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Bring the new ball', 'Tea at 15:30'])
    expect(card.getByRole('heading', { name: 'Notes From The Club' })).toBeInTheDocument()
  })

  it('renders nothing at all with no notes', () => {
    const { container } = render(<TeamManagerNotesCard notes={[]} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('TeamManagerBowlingPlanCard (rule 16)', () => {
  it('numbers the plan in order with overs and notes, and says it is a suggestion', () => {
    render(
      <TeamManagerBowlingPlanCard
        bowlingPlan={[
          { position: 1, firstName: 'Fast', lastName: 'Bowler', plannedOvers: 4, note: 'New ball' },
          { position: 2, firstName: 'Spin', lastName: 'Master', plannedOvers: null },
        ]}
      />,
    )
    const rows = screen.getAllByTestId('bowling-plan-row')
    expect(rows[0]).toHaveTextContent('1Fast Bowler4 ovNew ball')
    expect(rows[1]).toHaveTextContent('2Spin Master')
    expect(rows[1]).not.toHaveTextContent('ov')
    expect(screen.getByText('A suggestion from the club. The match decides.')).toBeInTheDocument()
  })

  it('renders nothing for no plan', () => {
    expect(render(<TeamManagerBowlingPlanCard bowlingPlan={[]} />).container).toBeEmptyDOMElement()
    expect(render(<TeamManagerBowlingPlanCard />).container).toBeEmptyDOMElement()
  })
})

describe('TeamManagerPlayingConditionsCard (rules 6 and 7)', () => {
  it('says so in words for a friendly (no league)', () => {
    render(<TeamManagerPlayingConditionsCard playingConditions={{ leagueName: null, conditions: null }} />)
    expect(screen.getByText(NO_LEAGUE_TEXT)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Download PDF' })).not.toBeInTheDocument()
  })

  it('says so in words for a league with no conditions, with no buttons', () => {
    render(<TeamManagerPlayingConditionsCard playingConditions={tmConditions({ conditions: null })} />)
    expect(screen.getByText(NO_CONDITIONS_FOR_LEAGUE_TEXT)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Download Summary' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /View Full Document/ })).not.toBeInTheDocument()
  })

  it('shows the league and season chip, the Hub tiles including balls per over and free hit, and the three buttons', () => {
    render(<TeamManagerPlayingConditionsCard playingConditions={tmConditions({ conditions: conditions({ documentUrl: 'https://files.example/c.pdf', maxBallsPerOver: 8, freeHitOnNoBall: false }) })} />)
    const card = within(screen.getByTestId('playing-conditions-card'))
    expect(card.getByText('TVL Division 1 · 2099/2100')).toBeInTheDocument()
    expect(card.getByText('Overs per innings')).toBeInTheDocument()
    expect(card.getByText('At most 8, wides and no balls included')).toBeInTheDocument()
    expect(card.getByRole('link', { name: /View Full Document/ })).toHaveAttribute('href', 'https://files.example/c.pdf')
    expect(card.getByRole('link', { name: /View Full Document/ })).toHaveAttribute('target', '_blank')
    expect(card.getByRole('link', { name: /View Full Document/ })).toHaveAttribute('rel', expect.stringContaining('noopener'))
    expect(card.getByRole('button', { name: 'Download PDF' })).toBeInTheDocument()
    expect(card.getByRole('button', { name: 'Download Summary' })).toBeInTheDocument()
  })

  it('offers no document buttons for a non-https link, but still the summary', () => {
    render(<TeamManagerPlayingConditionsCard playingConditions={tmConditions({ conditions: conditions({ documentUrl: 'http://files.example/c.pdf' }) })} />)
    expect(screen.queryByRole('link', { name: /View Full Document/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Download PDF' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Download Summary' })).toBeInTheDocument()
  })

  it('offers no summary when the structured fields were never saved, but still the document', () => {
    render(<TeamManagerPlayingConditionsCard playingConditions={tmConditions({ conditions: conditions({ maxOversPerInnings: null, documentUrl: 'https://files.example/c.pdf' }) })} />)
    expect(screen.queryByRole('button', { name: 'Download Summary' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Download PDF' })).toBeInTheDocument()
  })

  it('Download PDF saves the uploaded file under a safe name', async () => {
    downloadRemoteFile.mockResolvedValue(true)
    render(<TeamManagerPlayingConditionsCard playingConditions={tmConditions()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Download PDF' }))
    expect(downloadRemoteFile).toHaveBeenCalledWith('https://files.example/conditions.pdf', 'Playing Conditions - TVL Division 1 - 2099 2100.pdf')
  })

  it('opens the document in a new tab when the fetch is blocked', async () => {
    downloadRemoteFile.mockResolvedValue(false)
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    render(<TeamManagerPlayingConditionsCard playingConditions={tmConditions()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Download PDF' }))
    expect(open).toHaveBeenCalledWith('https://files.example/conditions.pdf', '_blank', 'noopener,noreferrer')
    open.mockRestore()
  })

  it('Download Summary makes the one-page summary through the manager-side generator', async () => {
    render(<TeamManagerPlayingConditionsCard playingConditions={tmConditions()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Download Summary' }))
    expect(generateSummary).toHaveBeenCalledTimes(1)
    const [league, season, payload] = generateSummary.mock.calls[0] as unknown as [string, string, { maxOversPerInnings: number }]
    expect([league, season, payload.maxOversPerInnings]).toEqual(['TVL Division 1', '2099/2100', 20])
    expect(triggerDownload).toHaveBeenCalledWith('blob:summary', 'Playing Conditions Summary - TVL Division 1 - 2099 2100.pdf')
  })
})
