import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { MeAccess } from '../../../api/meApi'
import type { TeamSelectionSide } from '../../../api/teamSelectionApi'
import { PermissionsProvider } from '../../../auth/permissions'
import { SelectionMatchCard } from './SelectionMatchCard'
import { makeMatch, makeSide } from './teamSelectionTestUtils'

vi.mock('../../../components/AssignTeamManagerDialog', () => ({ AssignTeamManagerDialog: () => <div role="dialog" aria-label="Assign stub" /> }))
vi.mock('../../../components/AssignScorerDialog', () => ({
  AssignScorerDialog: (props: { matchId: string }) => <div role="dialog" aria-label="Assign scorer stub">{props.matchId}</div>,
}))

// docs/specs/165 rule 19: the Scorer strip on the Team Selection card, its Assign button and the kebab item.
const scorer = (name: string) => ({ name, activeUntil: null })
const access = (keys: string[]): MeAccess => ({ permissions: [{ clubId: 'club-1', clubWide: true, items: keys.map((key) => ({ key, sectionIds: null })) }] }) as unknown as MeAccess

function renderCard(side: TeamSelectionSide, keys: string[] = ['SELECTION_MANAGE']) {
  const match = makeMatch({ matchId: 'match-9', sides: [side] })
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PermissionsProvider access={access(keys)} clubId="club-1">
        <MemoryRouter>
          <SelectionMatchCard clubId="club-1" match={match} side={side} />
        </MemoryRouter>
      </PermissionsProvider>
    </QueryClientProvider>,
  )
}
const strip = () => screen.getByTestId('selection-card-scorer')

describe('SelectionMatchCard Scorer strip', () => {
  it('shows the dash when nobody is assigned', () => {
    renderCard(makeSide())
    expect(strip()).toHaveTextContent('Scorer')
    expect(strip()).toHaveTextContent('–')
  })

  it('names one scorer, and every scorer under the label Scorers when there are several', () => {
    const first = renderCard(makeSide({ scorers: [scorer('Sam Scorer')] }))
    expect(strip()).toHaveTextContent('ScorerSam Scorer')
    first.unmount()
    renderCard(makeSide({ scorers: [scorer('Sam Scorer'), scorer('Ann Lee')] }))
    expect(strip()).toHaveTextContent('ScorersSam Scorer, Ann Lee')
  })

  it('has an Assign button that opens the dialog for the match, and none without the permission', async () => {
    const first = renderCard(makeSide())
    await userEvent.click(within(strip()).getByRole('button', { name: /^Assign scorer for/ }))
    expect(await screen.findByRole('dialog', { name: 'Assign scorer stub' })).toHaveTextContent('match-9')
    first.unmount()
    renderCard(makeSide(), ['SELECTION_VIEW'])
    expect(within(strip()).queryByRole('button')).not.toBeInTheDocument()
  })

  it('lists Assign Scorer in the kebab, and it opens the same dialog', async () => {
    renderCard(makeSide())
    await userEvent.click(screen.getByRole('button', { name: /^Actions for/ }))
    await userEvent.click(await screen.findByRole('menuitem', { name: /^Assign Scorer/ }))
    expect(await screen.findByRole('dialog', { name: 'Assign scorer stub' })).toBeInTheDocument()
  })
})
