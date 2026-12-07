import { useMyPlayer } from '../../../api/myPlayersApi'
import { usePlayerSource } from '../../../api/playerSource'

// docs/specs/171 (slice 2B): the player the stats and results components speak about. The held player is read from /me/players/{key}; a
// followed player's first name comes from the PlayerSource (a follower may not call the held-player read, it would be refused). Same
// shape either way, so the components change by this one line.
export function useSourcePlayer(playerKey: string): { firstName?: string } | undefined {
  const source = usePlayerSource()
  const held = useMyPlayer(source.following ? undefined : playerKey).data
  return source.following ? { firstName: source.firstName } : held
}
