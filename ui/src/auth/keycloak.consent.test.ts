import { describe, expect, it } from 'vitest'
import { AUTH_AWARE_PATH_PREFIXES } from './keycloak'

describe('AUTH_AWARE_PATH_PREFIXES', () => {
  it('includes /consent so the consent screen waits for a resolved session (docs/specs/168)', () => {
    expect(AUTH_AWARE_PATH_PREFIXES).toContain('/consent')
  })
})
