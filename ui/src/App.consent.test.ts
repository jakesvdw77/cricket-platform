import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// docs/specs/168 deep-link guard: App.tsx is too heavy to render, so the route nesting is checked from its source.
// /consent and the public routes sit outside <ConsentGate />; every signed-in route group sits inside it.
describe('App route nesting for the consent gate', () => {
  const src = readFileSync(join(__dirname, 'App.tsx'), 'utf8')
  const gateAt = src.indexOf('<Route element={<ConsentGate />}>')

  it('has the gate', () => expect(gateAt).toBeGreaterThan(-1))

  it.each(['path="/consent"', 'path="/post-login"', 'path="/login"', 'path="/poll/:pollId"', 'path="/guides"'])(
    'keeps %s outside the gate',
    (needle) => {
      const at = src.indexOf(needle)
      expect(at).toBeGreaterThan(-1)
      expect(at).toBeLessThan(gateAt)
    },
  )

  it.each(['path="/welcome"', 'path="/account"', 'path="/admin"', 'path="/manage"', 'path="/choose-profile"'])('puts %s inside the gate', (needle) => {
    const at = src.indexOf(needle)
    expect(at).toBeGreaterThan(-1)
    expect(at).toBeGreaterThan(gateAt)
  })
})
