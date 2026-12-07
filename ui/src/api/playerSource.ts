import { createContext, useContext } from 'react'

// docs/specs/171 (slice 2B): where the Hub's stats and results components read a player from. By default that is the held player,
// /me/players/{playerKey}/... (the Player Hub). Inside a FollowingSourceProvider the same components read /me/following/{linkId}/...
// (with the chosen club as a query parameter) and link to /account/following/... instead, so a follower sees the same screens without a
// copy of any of them. The key the components are given is the player key by default and the follow's linkId when following.
export interface PlayerSourceValue {
  following: boolean
  // The followed player's first name (the held player's name is read from /me/players/{key}, which a follower may not call).
  firstName?: string
  clubId?: string
  // The API prefix for one key.
  base: (key: string) => string
  // Every query key is built under this root, so a change of club or of follow refreshes with the rest of the area.
  keyRoot: readonly string[]
  // Extra query parameters on every read (the club, when following).
  params: Record<string, string>
  // Rewrites a Hub address (/account/players/{key}/...) to the address of the same page in this source.
  path: (path: string) => string
}

export const HELD_PLAYER_SOURCE: PlayerSourceValue = {
  following: false,
  base: (key) => `/me/players/${key}`,
  keyRoot: ['me', 'players'],
  params: {},
  path: (path) => path,
}

export const PlayerSourceContext = createContext<PlayerSourceValue>(HELD_PLAYER_SOURCE)

export const usePlayerSource = () => useContext(PlayerSourceContext)

export function followingSource(firstName: string | undefined, clubId: string | undefined): PlayerSourceValue {
  return {
    following: true,
    firstName,
    clubId,
    base: (key) => `/me/following/${key}`,
    keyRoot: clubId ? ['me', 'following', 'club', clubId] : ['me', 'following'],
    params: clubId ? { clubId } : {},
    path: (path) => path.replace(/^\/account\/players\//, '/account/following/').replace(/^(\/account\/following\/[^/?]+)\/stats\/mine/, '$1/stats'),
  }
}
