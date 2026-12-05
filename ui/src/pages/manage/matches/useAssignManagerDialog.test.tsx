import { render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { act } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { MeAccess } from '../../../api/meApi'
import { PermissionsProvider } from '../../../auth/permissions'
import { makeMatch, makeTeam, makeTeams } from './matchTestUtils'
import { useAssignManagerDialog } from './useAssignManagerDialog'

const dialogProps = vi.fn()
vi.mock('../../../components/AssignTeamManagerDialog', () => ({
  AssignTeamManagerDialog: (props: Record<string, unknown>) => {
    dialogProps(props)
    return <div role="dialog" aria-label="Assign stub">{String(props.teamName)}</div>
  },
}))

// docs/specs/164: Assign On The Day Manager from a Matches row or card: one target per club side, only where the caller holds SELECTION_MANAGE.
const teams = makeTeams(makeTeam('team-1', 'Under 13A', 'sec-1'), makeTeam('team-2', 'Under 13B', 'sec-2'))
const access = (sectionIds: string[] | null): MeAccess => ({ permissions: [{ clubId: 'c1', clubWide: sectionIds === null, items: [{ key: 'SELECTION_MANAGE', sectionIds }] }] }) as unknown as MeAccess
const wrap = (sectionIds: string[] | null) => ({ children }: { children: ReactNode }) => <PermissionsProvider access={access(sectionIds)} clubId="c1">{children}</PermissionsProvider>
const derby = makeMatch({ id: 'm1', homeTeamId: 'team-1', awayTeamId: 'team-2', homeTeamName: null, awayTeamName: null })

describe('useAssignManagerDialog', () => {
  it('has one target for a match with one club side', () => {
    const { result } = renderHook(() => useAssignManagerDialog('c1', makeMatch({ id: 'm1' }), teams), { wrapper: wrap(null) })
    expect(result.current.targets).toEqual([{ teamId: 'team-1', teamName: 'Under 13A', sectionId: 'sec-1' }])
  })

  it('has two targets for a derby, one per side', () => {
    const { result } = renderHook(() => useAssignManagerDialog('c1', derby, teams), { wrapper: wrap(null) })
    expect(result.current.targets.map((target) => target.teamName)).toEqual(['Under 13A', 'Under 13B'])
  })

  it('keeps only the sides whose section the caller may manage selection for', () => {
    const { result } = renderHook(() => useAssignManagerDialog('c1', derby, teams), { wrapper: wrap(['sec-2']) })
    expect(result.current.targets.map((target) => target.teamName)).toEqual(['Under 13B'])
  })

  it('has no target, and no dialog, without the permission', () => {
    const { result } = renderHook(() => useAssignManagerDialog('c1', derby, teams), { wrapper: wrap(['other']) })
    expect(result.current.targets).toEqual([])
    expect(result.current.dialog).toBeNull()
  })

  it('opens the dialog fresh on This Match Only for the chosen side, and closes it again', async () => {
    dialogProps.mockClear()
    function Probe() {
      const assign = useAssignManagerDialog('c1', derby, teams)
      return (
        <>
          <button onClick={() => assign.open('team-2')}>open</button>
          {assign.dialog}
        </>
      )
    }
    render(<Probe />, { wrapper: wrap(null) })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'open' }))

    expect(screen.getByRole('dialog', { name: 'Assign stub' })).toHaveTextContent('Under 13B')
    expect(dialogProps.mock.calls.at(-1)?.[0]).toMatchObject({ clubId: 'c1', teamId: 'team-2', sectionId: 'sec-2', initialKind: 'MATCH', matchId: 'm1' })
    act(() => (dialogProps.mock.calls.at(-1)?.[0].onClose as () => void)())
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})
