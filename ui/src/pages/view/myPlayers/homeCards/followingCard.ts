import { FOLLOWING_HOME } from '../../following/followingPaths'
import type { HomeBuilder } from './homeTypes'

// docs/specs/171: a quiet card for a person who follows players, opening the key-less Following area. No card when they follow nobody.
// It does not carry ?from=home: that area has its own Back (to Account).
export const followingCard: HomeBuilder<number> = (follows) => {
  if (follows <= 0) return null
  return {
    id: 'following',
    kind: 'following',
    tone: 'quiet',
    kicker: 'Following',
    headline: follows === 1 ? 'Following 1 player' : `Following ${follows} players`,
    accent: 'info',
    to: FOLLOWING_HOME,
  }
}
