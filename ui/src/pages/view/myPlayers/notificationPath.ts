// (Built without hubNav, which imports this file for its Back rule.)
const listBase = (playerKey: string, scope: string) => `/account/players/${playerKey}/notifications/${scope}`

// docs/specs/161-communication.md: the message page is the leaf of the Recent or History page, /account/players/:key/notifications/<scope>/<messageId>.
// The list's page and search travel in the query (`page` 1-based, `q`) so the page's Back restores them.
export function messagePath(playerKey: string, scope: string, messageId: string, page: number, q: string): string {
  const params = new URLSearchParams()
  if (page > 0) params.set('page', String(page + 1))
  if (q) params.set('q', q)
  const query = params.toString()
  return `${listBase(playerKey, scope)}/${messageId}${query ? `?${query}` : ''}`
}

// The list a message page returns to, with the same page and search.
export function listPath(playerKey: string, scope: string, page: string | undefined, q: string | undefined): string {
  const params = new URLSearchParams()
  if (page && Number.parseInt(page, 10) > 1) params.set('page', page)
  if (q) params.set('q', q)
  const query = params.toString()
  return `${listBase(playerKey, scope)}${query ? `?${query}` : ''}`
}
