import { describe, expect, it } from 'vitest'
import { HELD_PLAYER_SOURCE, followingSource } from './playerSource'

// docs/specs/171 slice 2B: the held player's source is the old behaviour exactly; the following source reads /me/following and rewrites addresses.
describe('HELD_PLAYER_SOURCE', () => {
  it('reads /me/players/{key} with no extra parameters and leaves every address alone', () => {
    expect(HELD_PLAYER_SOURCE.following).toBe(false)
    expect(HELD_PLAYER_SOURCE.base('k1')).toBe('/me/players/k1')
    expect(HELD_PLAYER_SOURCE.keyRoot).toEqual(['me', 'players'])
    expect(HELD_PLAYER_SOURCE.params).toEqual({})
    expect(HELD_PLAYER_SOURCE.path('/account/players/k1/stats/mine?x=1')).toBe('/account/players/k1/stats/mine?x=1')
  })
})

describe('followingSource', () => {
  it('reads /me/following/{linkId} with the chosen club as a parameter and in the query key', () => {
    const source = followingSource('Zara', 'c9')
    expect(source).toMatchObject({ following: true, firstName: 'Zara', clubId: 'c9' })
    expect(source.base('l1')).toBe('/me/following/l1')
    expect(source.params).toEqual({ clubId: 'c9' })
    expect(source.keyRoot).toEqual(['me', 'following', 'club', 'c9'])
  })

  it('has no club parameter before a club is known', () => {
    const source = followingSource('Zara', undefined)
    expect(source.params).toEqual({})
    expect(source.keyRoot).toEqual(['me', 'following'])
  })

  it('rewrites a Hub address to the same page under /account/following, and Player Stats to the area root', () => {
    const source = followingSource('Zara', 'c9')
    expect(source.path('/account/players/l1/results/m1')).toBe('/account/following/l1/results/m1')
    expect(source.path('/account/players/l1/stats/mine?season=s1')).toBe('/account/following/l1/stats?season=s1')
    expect(source.path('/somewhere/else')).toBe('/somewhere/else')
  })

  it('carries returnTo on every followed address, before a hash and after an existing query, never on others', () => {
    const source = followingSource('Zara', 'c9', '/account/following')
    const encoded = encodeURIComponent('/account/following')
    expect(source.path('/account/players/l1/results')).toBe(`/account/following/l1/results?returnTo=${encoded}`)
    expect(source.path('/account/players/l1/results/m1?origin=stats')).toBe(`/account/following/l1/results/m1?origin=stats&returnTo=${encoded}`)
    expect(source.path('/account/players/l1/results#top')).toBe(`/account/following/l1/results?returnTo=${encoded}#top`)
    expect(source.path('/somewhere/else')).toBe('/somewhere/else')
  })
})
