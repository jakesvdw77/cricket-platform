import { hubPath } from '../hubNav'
import { withFromHome } from './homeTypes'
import type { HomeBuilder } from './homeTypes'

// docs/specs/171: a quiet card for a person who follows players, opening the Following list inside the current player's Hub. No card when they follow nobody.
export const followingCard: HomeBuilder<number> = (follows, input) => {
  if (follows <= 0) return null
  return {
    id: 'following',
    kind: 'following',
    tone: 'quiet',
    kicker: 'Following',
    headline: follows === 1 ? 'Following 1 player' : `Following ${follows} players`,
    accent: 'info',
    to: withFromHome(hubPath(input.playerKey, 'following', 'following')),
  }
}
