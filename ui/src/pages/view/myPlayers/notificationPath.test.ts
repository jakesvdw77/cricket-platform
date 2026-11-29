import { describe, expect, it } from 'vitest'
import { listPath, messagePath } from './notificationPath'

// docs/specs/161: the message page is the leaf of Recent or History; the list's page (1-based) and search travel in the query.
const BASE = '/account/players/k1/notifications'

describe('listPath', () => {
  it('is the bare list for the first page and no search', () => {
    expect(listPath('k1', 'recent', undefined, undefined)).toBe(`${BASE}/recent`)
    expect(listPath('k1', 'history', '1', '')).toBe(`${BASE}/history`)
  })

  it('carries a page after the first and the search', () => {
    expect(listPath('k1', 'history', '3', 'nets')).toBe(`${BASE}/history?page=3&q=nets`)
  })

  it('ignores a page that is not a number', () => {
    expect(listPath('k1', 'recent', 'x', undefined)).toBe(`${BASE}/recent`)
  })

  it('encodes the search', () => {
    expect(listPath('k1', 'history', undefined, 'a b&c')).toBe(`${BASE}/history?q=a+b%26c`)
  })
})

describe('messagePath', () => {
  it('is the message under its scope, without a query on the first page and no search', () => {
    expect(messagePath('k1', 'recent', 'm1', 0, '')).toBe(`${BASE}/recent/m1`)
  })

  it('writes the 0-based page as 1-based and keeps the search', () => {
    expect(messagePath('k1', 'history', 'm1', 2, 'nets')).toBe(`${BASE}/history/m1?page=3&q=nets`)
  })
})
