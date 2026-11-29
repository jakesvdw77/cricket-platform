import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

// docs/specs/161-communication.md: the page of a server-paged list, kept in the address as `?page=` (1-based, absent means the first page) so Back
// restores it. Returns the 0-based index the API and ServerPager use, and a setter that replaces the history entry and keeps the other parameters.
// A filter change should call setPage(0) so it starts at the first page.
export function useUrlPage(key = 'page'): [number, (page: number) => void] {
  const [params, setParams] = useSearchParams()
  const parsed = Number.parseInt(params.get(key) ?? '', 10)
  const page = Number.isFinite(parsed) && parsed > 1 ? parsed - 1 : 0
  const setPage = useCallback(
    (next: number) => {
      setParams(
        (current) => {
          const updated = new URLSearchParams(current)
          if (next > 0) updated.set(key, String(next + 1))
          else updated.delete(key)
          return updated
        },
        { replace: true },
      )
    },
    [key, setParams],
  )
  return [page, setPage]
}
