import { hubPath } from '../hubNav'
import { withFromHome } from './homeTypes'
import type { AccountPendingData, HomeBuilder } from './homeTypes'

// docs/specs/162 rule 6: account items (invitations to manage a player, pending link requests), the same on every held player's Home.
// The card opens whichever holds more (a tie opens Invitations), inside the Hub (Account, Invitations or Link requests) so Back says Back to Home.
export const invitationsCard: HomeBuilder<AccountPendingData> = (data, input) => {
  const total = data.invitations + data.requests
  if (total <= 0) return null
  const invitations = data.invitations >= data.requests
  return {
    id: 'invitations',
    kind: 'invitations',
    tone: 'attention',
    kicker: 'Invitations',
    chip: `${total} waiting`,
    headline: invitations ? 'Invitation to link a player' : 'Link request',
    accent: 'info',
    to: withFromHome(hubPath(input.playerKey, 'account', invitations ? 'invitations' : 'requests')),
  }
}
