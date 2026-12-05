import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { Match } from '../../../api/matchApi'
import type { MeAccess } from '../../../api/meApi'
import { PermissionsProvider } from '../../../auth/permissions'
import { MatchCard } from './MatchCard'
import { MatchRowMenu } from './MatchRowMenu'
import { makeMatch, makeTeam, makeTeams } from './matchTestUtils'

vi.mock('../../../components/AssignTeamManagerDialog', () => ({ AssignTeamManagerDialog: () => <div role="dialog" aria-label="Assign stub" /> }))
vi.mock('../../../components/AssignScorerDialog', () => ({
  AssignScorerDialog: (props: Record<string, unknown>) => <div role="dialog" aria-label="Assign scorer stub">{`${props.matchId} ${props.matchLabel}`}</div>,
}))
vi.mock('../../../api/matchSideApi', () => ({ listMatchSides: () => Promise.resolve([]) }))
vi.mock('../../../api/teamSquadApi', () => ({ listSquad: () => Promise.resolve([]) }))

// docs/specs/165 rule 19: the Scorer strip (one per match) with its Assign button on the Matches card, and Assign Scorer in the row menu.
const teams = makeTeams(makeTeam('team-1', '1st XI', 'sec-1'), makeTeam('team-2', '2nd XI', 'sec-2'))
const scorer = (name: string) => ({ name, activeUntil: null })
const access = (keys: string[]): MeAccess => ({ permissions: [{ clubId: 'club-1', clubWide: true, items: keys.map((key) => ({ key, sectionIds: null })) }] }) as unknown as MeAccess

function renderWith(node: React.ReactNode, keys: string[] = ['SELECTION_MANAGE']) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PermissionsProvider access={access(keys)} clubId="club-1">
        <MemoryRouter>{node}</MemoryRouter>
      </PermissionsProvider>
    </QueryClientProvider>,
  )
}
const card = (match: Match, keys?: string[]) => renderWith(<MatchCard clubId="club-1" match={match} teamsById={teams} leaguesById={new Map()} seasonsById={new Map()} />, keys)
const strip = () => screen.getByTestId('match-card-scorer')

describe('MatchCard Scorer strip', () => {
  it('shows the dash when nobody is assigned', () => {
    card(makeMatch())
    expect(strip()).toHaveTextContent('Scorer')
    expect(strip()).toHaveTextContent('–')
  })

  it('names one scorer, and every scorer under the label Scorers when there are several', () => {
    const first = card(makeMatch({ scorers: [scorer('Sam Scorer')] }))
    expect(strip()).toHaveTextContent('ScorerSam Scorer')
    first.unmount()
    card(makeMatch({ scorers: [scorer('Sam Scorer'), scorer('Ann Lee')] }))
    expect(strip()).toHaveTextContent('ScorersSam Scorer, Ann Lee')
  })

  it('has an Assign button, even on a derby, that opens the dialog for the match', async () => {
    card(makeMatch({ id: 'match-9', awayTeamId: 'team-2', awayTeamName: null, awayPickedCount: 0 }))
    await userEvent.click(within(strip()).getByRole('button', { name: /^Assign scorer for/ }))
    expect(await screen.findByRole('dialog', { name: 'Assign scorer stub' })).toHaveTextContent('match-9')
  })

  it('has no Assign button without SELECTION_MANAGE or MATCHES_EDIT, and one with MATCHES_EDIT alone', () => {
    const first = card(makeMatch(), ['PLAYERS_VIEW'])
    expect(within(strip()).queryByRole('button')).not.toBeInTheDocument()
    first.unmount()
    card(makeMatch(), ['MATCHES_EDIT'])
    expect(within(strip()).getByRole('button', { name: /^Assign scorer for/ })).toBeInTheDocument()
  })
})

describe('MatchRowMenu Assign Scorer', () => {
  const menu = (match: Match, keys?: string[]) => renderWith(<MatchRowMenu clubId="club-1" match={match} teamsById={teams} leaguesById={new Map()} seasonsById={new Map()} />, keys)
  const open = async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Actions for 1st XI v Riverside Occasionals' }))
    return within(await screen.findByRole('menu')).getAllByRole('menuitem')
  }

  it('has one Assign Scorer item, and it opens the dialog', async () => {
    menu(makeMatch())
    const items = (await open()).filter((item) => /Assign Scorer/.test(item.textContent ?? ''))
    expect(items).toHaveLength(1)
    await userEvent.click(items[0])
    expect(await screen.findByRole('dialog', { name: 'Assign scorer stub' })).toBeInTheDocument()
  })

  it('is left out for a caller with neither permission', async () => {
    menu(makeMatch(), ['PLAYERS_VIEW'])
    expect((await open()).some((item) => /Assign Scorer/.test(item.textContent ?? ''))).toBe(false)
  })
})
