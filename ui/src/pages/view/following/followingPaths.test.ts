import { describe, expect, it } from 'vitest'
import { carriedQueryOf, followingPlayerPath, safeReturnTo, scopeQueryOf } from './followingPaths'

// docs/specs/171 slice 2B: the addresses of the Following area, and the only way a returnTo is honoured.
describe('safeReturnTo', () => {
  it('keeps an internal /account/ path, with its query', () => {
    expect(safeReturnTo('/account/players/k1/following/following')).toBe('/account/players/k1/following/following')
    expect(safeReturnTo('/account/following?x=1')).toBe('/account/following?x=1')
  })

  it.each([
    ['an external address', 'https://evil.example.com/account/x'],
    ['a protocol-relative address', '//evil.example.com'],
    ['a path outside /account/', '/admin/users'],
    ['a relative path', 'account/following'],
    ['a javascript url', 'javascript:alert(1)'],
    ['a backslash trick', '/account/\\evil.example.com'],
    ['a control character', '/account/x\ny'],
    ['empty', ''],
  ])('rejects %s', (_label, value) => {
    expect(safeReturnTo(value)).toBeUndefined()
  })

  it('rejects null and undefined', () => {
    expect(safeReturnTo(null)).toBeUndefined()
    expect(safeReturnTo(undefined)).toBeUndefined()
  })
})

describe('followingPlayerPath', () => {
  it('defaults to Stats and has no query without a returnTo', () => {
    expect(followingPlayerPath('l1')).toBe('/account/following/l1/stats')
    expect(followingPlayerPath('l1', 'results')).toBe('/account/following/l1/results')
  })

  it('encodes a safe returnTo and drops an unsafe one', () => {
    expect(followingPlayerPath('l1', 'stats', '/account/players/k1/following/following')).toBe('/account/following/l1/stats?returnTo=%2Faccount%2Fplayers%2Fk1%2Ffollowing%2Ffollowing')
    expect(followingPlayerPath('l1', 'stats', 'https://evil.example.com')).toBe('/account/following/l1/stats')
  })
})

describe('scopeQueryOf and carriedQueryOf', () => {
  it('keeps only the scope names', () => {
    expect(scopeQueryOf('?season=s1&team=t1&junk=1&league=l1&competition=c1')).toBe('season=s1&league=l1&team=t1&competition=c1')
    expect(scopeQueryOf('')).toBe('')
  })

  it('carries a valid returnTo with the scope and ignores an invalid one', () => {
    expect(carriedQueryOf('?season=s1&returnTo=%2Faccount%2Ffollowing')).toBe('season=s1&returnTo=%2Faccount%2Ffollowing')
    expect(carriedQueryOf('?season=s1&returnTo=https%3A%2F%2Fevil.example.com')).toBe('season=s1')
  })
})
