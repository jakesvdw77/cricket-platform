import { describe, expect, it } from 'vitest'
import { emptyInput } from '../../../../test/homeFixtures'
import { invitationsCard } from './invitationsCard'

// docs/specs/162 rule 6: account items; the card opens whichever holds more, a tie opens Invitations.
describe('invitationsCard', () => {
  it('is hidden with nothing waiting', () => {
    expect(invitationsCard({ invitations: 0, requests: 0 }, emptyInput())).toBeNull()
  })

  it('opens Invitations when invitations hold more or tie', () => {
    const card = invitationsCard({ invitations: 2, requests: 1 }, emptyInput())
    expect(card).toMatchObject({ id: 'invitations', tone: 'attention', chip: '3 waiting', headline: 'Invitation to link a player' })
    expect(card?.to).toBe('/account/players/k1/account/invitations?from=home')
    expect(invitationsCard({ invitations: 1, requests: 1 }, emptyInput())?.headline).toBe('Invitation to link a player')
  })

  it('opens the link requests when they hold more', () => {
    const card = invitationsCard({ invitations: 0, requests: 2 }, emptyInput())
    expect(card).toMatchObject({ chip: '2 waiting', headline: 'Link request' })
    expect(card?.to).toBe('/account/players/k1/account/requests?from=home')
  })
})
