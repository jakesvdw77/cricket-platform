import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { PlayerSourceContext, followingSource } from './playerSource'

// docs/specs/171 (slice 2B): inside this provider the Hub's stats and results components read the followed player (see playerSource.ts).
export function FollowingSourceProvider({ firstName, clubId, returnTo, children }: { firstName?: string; clubId?: string; returnTo?: string; children: ReactNode }) {
  const value = useMemo(() => followingSource(firstName, clubId, returnTo), [firstName, clubId, returnTo])
  return <PlayerSourceContext.Provider value={value}>{children}</PlayerSourceContext.Provider>
}
