// docs/specs/171 (slice 2B): the addresses of the key-less Following area. The Hub's own pages are under /account/players/:key; a follower has
// no key (and no menu), so the area lives under /account/following/:linkId and shows Stats and Results only.
export const FOLLOWING_HOME = '/account/following'
export const followingPlayerPath = (linkId: string, area: 'stats' | 'results' = 'stats', returnTo?: string): string => {
  const safe = safeReturnTo(returnTo)
  return `${FOLLOWING_HOME}/${linkId}/${area}${safe ? `?returnTo=${encodeURIComponent(safe)}` : ''}`
}

// Where the footer Back of a followed player's pages ends: only an internal /account/ path is honoured, anything else is ignored.
export function safeReturnTo(value: string | null | undefined): string | undefined {
  if (!value || !value.startsWith('/account/') || value.startsWith('//') || value.includes('\\') || /[\u0000-\u001f]/.test(value)) return undefined
  return value
}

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

// The scope plus a valid returnTo, for every page of a followed player that goes back to another of its pages.
export function carriedQueryOf(search: string): string {
  const query = new URLSearchParams(scopeQueryOf(search))
  const returnTo = safeReturnTo(new URLSearchParams(search).get('returnTo'))
  if (returnTo) query.set('returnTo', returnTo)
  return query.toString()
}
