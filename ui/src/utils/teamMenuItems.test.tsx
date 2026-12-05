import { describe, expect, it, vi } from 'vitest'
import { teamMenuItems } from './teamMenuItems'

// docs/specs/142: the one ordered list of a team's actions for the card, the row and the Team page
describe('teamMenuItems', () => {
  it('lists Open Team, Edit Team, View Stats, then View Squad when there is an openTo', () => {
    const items = teamMenuItems({ openTo: '/o', editTo: '/e', statsTo: '/s' })
    expect(items.map((item) => item.title)).toEqual(['Open Team', 'Edit Team', 'View Stats', 'View Squad'])
  })

  it('leaves out Open Team and View Squad on the Team page itself (no openTo)', () => {
    expect(teamMenuItems({ editTo: '/e', statsTo: '/s' }).map((item) => item.title)).toEqual(['Edit Team', 'View Stats'])
  })

  it('links each item, with the squad as the #squad anchor of the team page', () => {
    const items = teamMenuItems({ openTo: '/o?returnTo=x', editTo: '/e', statsTo: '/s' })
    expect(items.map((item) => item.to)).toEqual(['/o?returnTo=x', '/e', '/s', '/o?returnTo=x#squad'])
  })

  // docs/specs/164: Assign Team Manager, the one item that is not a link (it opens a dialog), needing TEAMS_EDIT.
  it('adds Assign Team Manager after View Squad when the page passes a handler, requiring TEAMS_EDIT', () => {
    const onAssignManager = vi.fn()
    const items = teamMenuItems({ openTo: '/o', editTo: '/e', statsTo: '/s', onAssignManager })
    expect(items.map((item) => item.title)).toEqual(['Open Team', 'Edit Team', 'View Stats', 'View Squad', 'Assign Team Manager'])
    const assign = items.at(-1)
    expect(assign?.requires).toBe('TEAMS_EDIT')
    assign?.onClick?.()
    expect(onAssignManager).toHaveBeenCalledTimes(1)
  })

  it('has no Assign Team Manager without a handler', () => {
    expect(teamMenuItems({ openTo: '/o', editTo: '/e', statsTo: '/s' }).map((item) => item.title)).not.toContain('Assign Team Manager')
  })

  it('has no error-toned or click-handler items (every action is a link)', () => {
    const items = teamMenuItems({ openTo: '/o', editTo: '/e', statsTo: '/s' })
    expect(items.some((item) => item.tone === 'error' || item.onClick)).toBe(false)
  })
})
