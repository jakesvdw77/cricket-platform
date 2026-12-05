import { beforeEach, describe, expect, it, vi } from 'vitest'
import { announceWithRoles } from './announceWithRoles'

const announceMatchSide = vi.fn()
const updateMatchSide = vi.fn()
vi.mock('../../../api/matchSideApi', () => ({
  announceMatchSide: (...args: unknown[]) => announceMatchSide(...args),
  updateMatchSide: (...args: unknown[]) => updateMatchSide(...args),
}))

const roles = { captainPlayerId: null, wicketKeeperPlayerId: null, twelfthManPlayerId: null }

describe('announceWithRoles (docs/specs/163)', () => {
  beforeEach(() => vi.clearAllMocks())

  it('passes the chosen line-up order to the announce call', async () => {
    await announceWithRoles('c', 'm', 's', roles, { showBattingOrder: false })

    expect(announceMatchSide).toHaveBeenCalledWith('c', 'm', 's', false)
    expect(updateMatchSide).not.toHaveBeenCalled()
  })

  it('leaves the setting out when no choice is made', async () => {
    await announceWithRoles('c', 'm', 's', roles)

    expect(announceMatchSide).toHaveBeenCalledWith('c', 'm', 's', undefined)
  })
})
