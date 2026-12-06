import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// docs/specs/168 deep-link guard. App.tsx pulls in the whole app (keycloak, every page), so it is not rendered here; the
// route nesting is read from its source instead. The JSX between the opening <Route element={<ConsentGate />}> and its
// matching closing tag is the gated region (matched by depth, so a change of indentation cannot break it); every path
// inside it is gated, every path outside it is not.
const src = readFileSync(join(__dirname, 'App.tsx'), 'utf8')
const open = '<Route element={<ConsentGate />}>'

function gatedRegion(): { start: number; end: number } {
  const start = src.indexOf(open)
  if (start < 0) return { start: -1, end: -1 }
  const tag = /<Route\b(?:[^>{]|\{[^}]*\})*?(\/>|>)|<\/Route>/g
  tag.lastIndex = start
  let depth = 0
  for (let m = tag.exec(src); m; m = tag.exec(src)) {
    if (m[0] === '</Route>') depth--
    else if (m[1] === '>') depth++
    if (depth === 0) return { start, end: m.index }
  }
  return { start, end: -1 }
}

describe('App route nesting for the consent gate', () => {
  const { start, end } = gatedRegion()
  const paths = (text: string) => [...text.matchAll(/<Route\s+path="([^"]+)"/g)].map((m) => m[1])
  const gated = paths(src.slice(start, end))
  const open_ = [...paths(src.slice(0, start)), ...paths(src.slice(end))]

  it('has the gate, closed', () => {
    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)
  })

  it.each(['/consent', '/post-login', '/login', '/register', '/', '/guides', '/guides/:id', '/poll/:pollId', '/section-availability/:roundId'])(
    'keeps %s outside the gate',
    (path) => {
      expect(open_).toContain(path)
      expect(gated).not.toContain(path)
    },
  )

  it.each(['/welcome', '/account', '/admin', '/manage', '/choose-profile'])('puts %s inside the gate', (path) => {
    expect(gated).toContain(path)
    expect(open_).not.toContain(path)
  })
})
