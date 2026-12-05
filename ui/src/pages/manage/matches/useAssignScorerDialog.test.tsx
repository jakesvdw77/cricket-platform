import { render, renderHook, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { act } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { MeAccess } from '../../../api/meApi'
import { PermissionsProvider } from '../../../auth/permissions'
import { makeMatch, makeTeam, makeTeams } from './matchTestUtils'
import { matchSectionIds, useAssignScorerDialog } from './useAssignScorerDialog'

const dialogProps = vi.fn()
vi.mock('../../../components/AssignScorerDialog', () => ({
  AssignScorerDialog: (props: Record<string, unknown>) => {
    dialogProps(props)
    return <div role="dialog" aria-label="Assign scorer stub">{String(props.matchLabel)}</div>
  },
}))

// docs/specs/165 rule 19: one Assign Scorer entry per match; SELECTION_MANAGE or MATCHES_EDIT through either side's section.
const teams = makeTeams(makeTeam('team-1', 'Under 13A', 'sec-1'), makeTeam('team-2', 'Under 13B', 'sec-2'))
const access = (items: { key: string; sectionIds: string[] | null }[]): MeAccess => ({ permissions: [{ clubId: 'c1', clubWide: items.every((i) => i.sectionIds === null), items }] }) as unknown as MeAccess
const wrap = (items: { key: string; sectionIds: string[] | null }[]) => ({ children }: { children: ReactNode }) => <PermissionsProvider access={access(items)} clubId="c1">{children}</PermissionsProvider>
const derby = makeMatch({ id: 'm1', homeTeamId: 'team-1', awayTeamId: 'team-2', homeTeamName: null, awayTeamName: null })

describe('matchSectionIds', () => {
  it('is one section per club side', () => {
    expect(matchSectionIds(derby, teams)).toEqual(['sec-1', 'sec-2'])
    expect(matchSectionIds(makeMatch({ id: 'm2' }), teams)).toEqual(['sec-1'])
  })
})

describe('useAssignScorerDialog', () => {
  it('can assign with SELECTION_MANAGE, or with MATCHES_EDIT alone, club-wide', () => {
    const first = renderHook(() => useAssignScorerDialog('c1', 'm1', 'A v B', []), { wrapper: wrap([{ key: 'SELECTION_MANAGE', sectionIds: null }]) })
    expect(first.result.current.canAssign).toBe(true)
    const second = renderHook(() => useAssignScorerDialog('c1', 'm1', 'A v B', []), { wrapper: wrap([{ key: 'MATCHES_EDIT', sectionIds: null }]) })
    expect(second.result.current.canAssign).toBe(true)
  })

  it('cannot assign with neither permission', () => {
    const { result } = renderHook(() => useAssignScorerDialog('c1', 'm1', 'A v B', []), { wrapper: wrap([{ key: 'PLAYERS_VIEW', sectionIds: null }]) })
    expect(result.current.canAssign).toBe(false)
    expect(result.current.dialog).toBeNull()
  })

  it('counts a section held for either side of a derby, and not an unrelated section', () => {
    const sections = matchSectionIds(derby, teams)
    const away = renderHook(() => useAssignScorerDialog('c1', 'm1', 'A v B', sections), { wrapper: wrap([{ key: 'SELECTION_MANAGE', sectionIds: ['sec-2'] }]) })
    expect(away.result.current.canAssign).toBe(true)
    const neither = renderHook(() => useAssignScorerDialog('c1', 'm1', 'A v B', sections), { wrapper: wrap([{ key: 'MATCHES_EDIT', sectionIds: ['sec-9'] }]) })
    expect(neither.result.current.canAssign).toBe(false)
  })

  it('mounts the dialog only after open(), with the match and label', () => {
    const { result } = renderHook(() => useAssignScorerDialog('c1', 'm1', 'A v B, Sun 8 Nov', []), { wrapper: wrap([{ key: 'SELECTION_MANAGE', sectionIds: null }]) })
    expect(result.current.dialog).toBeNull()
    act(() => result.current.open())
    render(<>{result.current.dialog}</>)
    expect(screen.getByRole('dialog', { name: 'Assign scorer stub' })).toHaveTextContent('A v B, Sun 8 Nov')
    expect(dialogProps).toHaveBeenCalledWith(expect.objectContaining({ clubId: 'c1', matchId: 'm1', open: true }))
  })
})
