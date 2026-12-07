// docs/specs/171 (slice 2B): the addresses of the key-less Following area. The Hub's own pages are under /account/players/:key; a follower has
// no key (and no menu), so the area lives under /account/following/:linkId and shows Stats and Results only.
export const FOLLOWING_HOME = '/account/following'
export const followingPlayerPath = (linkId: string, area: 'stats' | 'results' = 'stats'): string => `${FOLLOWING_HOME}/${linkId}/${area}`

// The scope (season, league, team, competition) the pages carry in the address, kept when going back to a list.
const SCOPE_NAMES = ['season', 'league', 'team', 'competition'] as const
export function scopeQueryOf(search: string): string {
  const from = new URLSearchParams(search)
  const query = new URLSearchParams()
  for (const name of SCOPE_NAMES) {
    const value = from.get(name)
    if (value) query.set(name, value)
  }
  return query.toString()
}
