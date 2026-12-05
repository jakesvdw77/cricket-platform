import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { MeAccess } from '../../../api/meApi'
import { PermissionsProvider } from '../../../auth/permissions'
import { MatchCard } from './MatchCard'
import { MatchRowMenu } from './MatchRowMenu'
import { makeMatch, makeTeam, makeTeams } from './matchTestUtils'
import type { Match } from '../../../api/matchApi'

vi.mock('../../../components/AssignTeamManagerDialog', () => ({
  AssignTeamManagerDialog: (props: Record<string, unknown>) => <div role="dialog" aria-label="Assign stub">{`${props.teamName} ${props.initialKind} ${props.matchId}`}</div>,
}))
vi.mock('../../../api/matchSideApi', () => ({ listMatchSides: () => Promise.resolve([]) }))
vi.mock('../../../api/teamSquadApi', () => ({ listSquad: () => Promise.resolve([]) }))

// docs/specs/164: the Team Manager strip with its Assign button on the Matches card, and Assign On The Day Manager in the row menu.
const teams = makeTeams(makeTeam('team-1', '1st XI', 'sec-1'), makeTeam('team-2', '2nd XI', 'sec-2'))
const strip = (teamId: string, name: string, kind: 'SEASON' | 'LEAGUE' | 'MATCH' = 'SEASON') => ({ teamId, name, kind, activeUntil: null })
const access = (keys: string[]): MeAccess => ({ permissions: [{ clubId: 'club-1', clubWide: true, items: keys.map((key) => ({ key, sectionIds: null })) }] }) as unknown as MeAccess

function renderWith(node: React.ReactNode, keys: string[] = ['SELECTION_MANAGE']) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PermissionsProvider access={access(keys)} clubId="club-1">
        <MemoryRouter initialEntries={['/manage/fixtures/matches']}>{node}</MemoryRouter>
      </PermissionsProvider>
    </QueryClientProvider>,
  )
}
const card = (match: Match, keys?: string[]) =>
  renderWith(<MatchCard clubId="club-1" match={match} teamsById={teams} leaguesById={new Map()} seasonsById={new Map()} />, keys)
const strips = () => screen.getByTestId('match-card-manager')

describe('MatchCard Team Manager strip', () => {
  it('shows the dash when nobody is assigned', () => {
    card(makeMatch())
    expect(strips()).toHaveTextContent('Team Manager')
    expect(strips()).toHaveTextContent('–')
  })

  it('names a standing manager, "(On The Day)" for a stand-in, and "and N more"', () => {
    const first = card(makeMatch({ teamManagers: [strip('team-1', 'Armand Joubert')] }))
    expect(strips()).toHaveTextContent('Armand Joubert')
    first.unmount()
    const second = card(makeMatch({ teamManagers: [strip('team-1', 'Sam Stand-In', 'MATCH')] }))
    expect(strips()).toHaveTextContent('Sam Stand-In (On The Day)')
    second.unmount()
    card(makeMatch({ teamManagers: [strip('team-1', 'A One'), strip('team-1', 'B Two', 'LEAGUE')] }))
    expect(strips()).toHaveTextContent('A One and 1 more')
  })

  it('names each side of a derby: "1st XI: Home Boss, 2nd XI: –"', () => {
    card(makeMatch({ awayTeamId: 'team-2', awayTeamName: null, awayPickedCount: 0, teamManagers: [strip('team-1', 'Home Boss')] }))
    expect(strips()).toHaveTextContent('1st XI: Home Boss, 2nd XI: –')
  })

  it('has an Assign button for a single club side that opens the dialog preset to the match', async () => {
    card(makeMatch({ id: 'match-9' }))
    await userEvent.click(within(strips()).getByRole('button', { name: /^Assign on the day manager for/ }))
    expect(screen.getByRole('dialog', { name: 'Assign stub' })).toHaveTextContent('1st XI MATCH match-9')
  })

  it('has no Assign button on a derby (the menu carries one item per side) or without the permission', () => {
    const first = card(makeMatch({ awayTeamId: 'team-2', awayTeamName: null, awayPickedCount: 0 }))
    expect(within(strips()).queryByRole('button')).not.toBeInTheDocument()
    first.unmount()
    card(makeMatch(), ['PLAYERS_VIEW'])
    expect(within(strips()).queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('MatchRowMenu Assign On The Day Manager', () => {
  const menu = (match: Match, keys?: string[]) =>
    renderWith(<MatchRowMenu clubId="club-1" match={match} teamsById={teams} leaguesById={new Map()} seasonsById={new Map()} />, keys)
  const open = async (name: string) => {
    await userEvent.click(screen.getByRole('button', { name }))
    return within(await screen.findByRole('menu')).getAllByRole('menuitem')
  }

  it('has one item for a single side, opening the dialog for that team', async () => {
    menu(makeMatch())
    const items = await open('Actions for 1st XI v Riverside Occasionals')
    const item = items.find((entry) => /Assign On The Day Manager/.test(entry.textContent ?? ''))
    expect(item).toBeDefined()
    expect(item).toHaveTextContent(/^Assign On The Day Manager$/)
    await userEvent.click(item as HTMLElement)
    expect(await screen.findByRole('dialog', { name: 'Assign stub' })).toHaveTextContent('1st XI MATCH')
  })

  it('has one item per side for a derby, each naming its team', async () => {
    menu(makeMatch({ awayTeamId: 'team-2', awayTeamName: null, awayPickedCount: 0 }))
    const items = await open('Actions for 1st XI v 2nd XI')
    expect(items.map((item) => item.textContent).filter((text) => /Assign On The Day/.test(text ?? ''))).toEqual(['Assign On The Day Manager: 1st XI', 'Assign On The Day Manager: 2nd XI'])
  })

  it('is left out for a caller without SELECTION_MANAGE', async () => {
    menu(makeMatch(), ['PLAYERS_VIEW'])
    const items = await open('Actions for 1st XI v Riverside Occasionals')
    expect(items.some((item) => /Assign On The Day Manager/.test(item.textContent ?? ''))).toBe(false)
  })
})
