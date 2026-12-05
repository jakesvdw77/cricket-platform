import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { MeAccess } from '../../../api/meApi'
import { PermissionsProvider } from '../../../auth/permissions'
import { SelectionMatchCard } from './SelectionMatchCard'
import { makeMatch, makeSide } from './teamSelectionTestUtils'
import type { TeamSelectionSide } from '../../../api/teamSelectionApi'

vi.mock('../../../components/AssignTeamManagerDialog', () => ({
  AssignTeamManagerDialog: (props: { teamName: string; initialKind?: string; matchId?: string | null }) => (
    <div role="dialog" aria-label="Assign stub">{`${props.teamName} ${props.initialKind} ${props.matchId}`}</div>
  ),
}))

// docs/specs/164 acceptance 10: the Team Manager strip on the Team Selection card, its Assign button and the row menu item.
const strip = (name: string, kind: 'SEASON' | 'MATCH' = 'SEASON', teamId = 'team-1') => ({ teamId, name, kind, activeUntil: null })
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
const manager = () => screen.getByTestId('selection-card-manager')

describe('SelectionMatchCard Team Manager strip', () => {
  it('shows the dash when nobody manages the side', () => {
    renderCard(makeSide())
    expect(manager()).toHaveTextContent('Team Manager')
    expect(manager()).toHaveTextContent('–')
  })

  it('names the standing manager, an on-the-day one, and "and N more", for this team only', () => {
    const first = renderCard(makeSide({ teamManagers: [strip('Armand Joubert')] }))
    expect(manager()).toHaveTextContent('Armand Joubert')
    first.unmount()
    const second = renderCard(makeSide({ teamManagers: [strip('Sam Stand-In', 'MATCH')] }))
    expect(manager()).toHaveTextContent('Sam Stand-In (On The Day)')
    second.unmount()
    renderCard(makeSide({ teamManagers: [strip('A One'), strip('B Two'), strip('Other Side', 'SEASON', 'team-2')] }))
    expect(manager()).toHaveTextContent('A One and 1 more')
  })

  it('has an Assign button that opens the dialog on This Match Only for this team and match', async () => {
    renderCard(makeSide())
    await userEvent.click(within(manager()).getByRole('button', { name: /^Assign team manager for/ }))
    expect(await screen.findByRole('dialog', { name: 'Assign stub' })).toHaveTextContent('Riverside Vets A MATCH match-9')
  })

  it('has no Assign button without SELECTION_MANAGE', () => {
    renderCard(makeSide(), ['SELECTION_VIEW'])
    expect(within(manager()).queryByRole('button')).not.toBeInTheDocument()
  })

  it('lists Assign On The Day Manager in the kebab, and it opens the same dialog', async () => {
    renderCard(makeSide())
    await userEvent.click(screen.getByRole('button', { name: /^Actions for/ }))
    await userEvent.click(await screen.findByRole('menuitem', { name: /^Assign On The Day Manager/ }))
    expect(await screen.findByRole('dialog', { name: 'Assign stub' })).toBeInTheDocument()
  })
})
