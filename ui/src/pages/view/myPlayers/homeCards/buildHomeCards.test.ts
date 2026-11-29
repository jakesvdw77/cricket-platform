import { describe, expect, it } from 'vitest'
import { matchList } from '../../../../test/hubMatchFixtures'
import { emptyInput, FAILED, fullInput, PENDING, ready } from '../../../../test/homeFixtures'
import { buildHomeCards } from './buildHomeCards'
import { withFromHome } from './homeTypes'

// docs/specs/162 rules 3 and 10: the fixed order with attention first, hidden when empty, "All caught up", the empty state, one failing read.
const ids = (input = fullInput()) => buildHomeCards(input).slots.map((slot) => slot.id)

describe('buildHomeCards', () => {
  it('orders attention cards first and then Next Match, Selected, Latest Result', () => {
    const home = buildHomeCards(fullInput())
    expect(home.slots.map((slot) => slot.id)).toEqual(['polls', 'notifications', 'invitations', 'nextMatch', 'selected', 'latestResult'])
    expect(home.slots.map((slot) => slot.tone)).toEqual(['attention', 'attention', 'attention', 'quiet', 'quiet', 'quiet'])
    expect(home.caughtUp).toBe(false)
    expect(home.empty).toBe(false)
  })

  it('hides a card with nothing to say and is "caught up" when no attention card remains', () => {
    const home = buildHomeCards(fullInput({ polls: ready([]), notifications: ready({ unreadCount: 0, recent: [] }), account: ready({ invitations: 0, requests: 0 }) }))
    expect(home.slots.map((slot) => slot.id)).toEqual(['nextMatch', 'selected', 'latestResult'])
    expect(home.caughtUp).toBe(true)
  })

  it('is empty, and not "caught up", when nothing at all would render', () => {
    expect(buildHomeCards(emptyInput())).toEqual({ slots: [], empty: true, caughtUp: false })
  })

  it('is not caught up while an attention card is still loading or failed', () => {
    expect(buildHomeCards(fullInput({ polls: ready([]), notifications: ready({ unreadCount: 0, recent: [] }), account: PENDING })).caughtUp).toBe(false)
    expect(buildHomeCards(emptyInput({ polls: FAILED })).caughtUp).toBe(false)
  })

  it('shows a failing read as that card only, the others unaffected', () => {
    const home = buildHomeCards(fullInput({ polls: FAILED }))
    expect(home.slots[0]).toEqual({ id: 'polls', tone: 'attention', state: 'error' })
    expect(home.slots.slice(1).every((slot) => slot.state === 'ready')).toBe(true)
  })

  it('shows a loading read as that card only', () => {
    const slots = buildHomeCards(fullInput({ results: PENDING })).slots
    expect(slots.at(-1)).toMatchObject({ id: 'latestResult', state: 'pending' })
    expect(slots.filter((slot) => slot.state === 'ready')).toHaveLength(5)
  })

  it('shows Next Match once, not twice, while the matches read is loading or failed (Selected waits)', () => {
    expect(ids(emptyInput({ matches: PENDING }))).toEqual(['nextMatch'])
    expect(ids(emptyInput({ matches: FAILED }))).toEqual(['nextMatch'])
    expect(buildHomeCards(emptyInput({ matches: ready(matchList()) })).empty).toBe(true)
  })

  it('never says "you" in any card text and every link carries ?from=home', () => {
    const cards = buildHomeCards(fullInput()).slots.flatMap((slot) => (slot.card ? [slot.card] : []))
    for (const card of cards) {
      expect([card.headline, card.detail, card.note, card.chip].filter(Boolean).join(' ')).not.toMatch(/\byou(r)?\b/i)
      expect(card.to).toContain('from=home')
      if (card.action) expect(card.action.to).toContain('from=home')
    }
  })
})

describe('withFromHome', () => {
  it('appends ?from=home, or &from=home after an existing query, before any hash', () => {
    expect(withFromHome('/a/b')).toBe('/a/b?from=home')
    expect(withFromHome('/a/b?x=1')).toBe('/a/b?x=1&from=home')
    expect(withFromHome('/a/b#poll-p1')).toBe('/a/b?from=home#poll-p1')
  })
})
