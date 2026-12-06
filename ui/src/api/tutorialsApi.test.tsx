import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { audienceFromParam, formatGuideLength, getGuides, groupGuides, guideAudienceLabel, guidesFor, guideUrl, paramForAudience, parseGuides, useGuides } from './tutorialsApi'
import type { Guide } from './tutorialsApi'

const entry = (id: string, audience: string, extra: Record<string, unknown> = {}) => ({ id, title: `T ${id}`, audience, video: `${id}.mp4`, durationSeconds: 60, ...extra })

afterEach(() => vi.unstubAllGlobals())

describe('tutorialsApi', () => {
  it('parses guides, ignores unknown fields and falls back to General for an unknown audience', () => {
    const guides = parseGuides({ guides: [entry('a', 'SCORER', { poster: 'a.jpg', surprise: 1 }), entry('b', 'NOPE')], extra: true })
    expect(guides).toHaveLength(2)
    expect(guides[0]).toMatchObject({ id: 'a', audience: 'SCORER', poster: 'a.jpg', captions: null, summary: '' })
    expect(guides[0]).not.toHaveProperty('surprise')
    expect(guides[1].audience).toBe('GENERAL')
  })

  it('drops entries without an id, title or video, and repeated ids', () => {
    expect(parseGuides({ guides: [{ id: 'x' }, null, 'text', entry('a', 'SCORER'), entry('a', 'PARENT')] })).toHaveLength(1)
    expect(parseGuides(null)).toEqual([])
    expect(parseGuides({ guides: 'no' })).toEqual([])
  })

  it('reads the list without credentials and gives an empty list for a 404, bad JSON or a network failure', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ guides: [entry('a', 'PARENT')] }) })
    vi.stubGlobal('fetch', fetchMock)
    expect(await getGuides()).toHaveLength(1)
    expect(fetchMock).toHaveBeenCalledWith('/tutorials/index.json', expect.objectContaining({ credentials: 'omit' }))
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }))
    expect(await getGuides()).toEqual([])
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => { throw new SyntaxError('html') } }))
    expect(await getGuides()).toEqual([])
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    expect(await getGuides()).toEqual([])
  })

  it('groups in the order Team Manager, Scorer, Parent, Club Manager, General and drops empty groups', () => {
    const guides = parseGuides({ guides: [entry('g', 'GENERAL'), entry('c', 'CLUB_MANAGER'), entry('t', 'TEAM_MANAGER'), entry('t2', 'TEAM_MANAGER'), entry('s', 'SCORER')] }) as Guide[]
    const groups = groupGuides(guides)
    expect(groups.map((group) => group.label)).toEqual(['Team Manager', 'Scorer', 'Club Manager', 'General'])
    expect(groups[0].guides.map((guide) => guide.id)).toEqual(['t', 't2'])
    expect(groupGuides([])).toEqual([])
  })

  it('reads order and topic, ignoring a bad order, and sorts a group by order then title with unordered last', () => {
    const guides = parseGuides({
      guides: [
        entry('z', 'TEAM_MANAGER', { title: 'Zebra' }),
        entry('b', 'TEAM_MANAGER', { title: 'Beta', order: 2, topic: ' Matches ' }),
        entry('a', 'TEAM_MANAGER', { title: 'Alpha', order: 2 }),
        entry('first', 'TEAM_MANAGER', { title: 'Later title', order: 1, topic: 5 }),
        entry('bad', 'TEAM_MANAGER', { title: 'Bad', order: 'x' }),
      ],
    })
    expect(guides.find((guide) => guide.id === 'b')).toMatchObject({ order: 2, topic: 'Matches' })
    expect(guides.find((guide) => guide.id === 'first')?.topic).toBeNull()
    expect(guides.find((guide) => guide.id === 'bad')?.order).toBeNull()
    expect(groupGuides(guides)[0].guides.map((guide) => guide.id)).toEqual(['first', 'a', 'b', 'bad', 'z'])
  })

  it('guidesFor returns one audience in order, and the audience labels and url params match the role choices', () => {
    const guides = parseGuides({ guides: [entry('s', 'SCORER'), entry('t2', 'TEAM_MANAGER', { order: 2 }), entry('t1', 'TEAM_MANAGER', { order: 1 })] })
    expect(guidesFor(guides, 'TEAM_MANAGER').map((guide) => guide.id)).toEqual(['t1', 't2'])
    expect(guidesFor(guides, 'PARENT')).toEqual([])
    expect(guideAudienceLabel('PARENT')).toBe('Parent')
    expect(guideAudienceLabel('PLAYER')).toBe('Player')
    expect(audienceFromParam('parent')).toBe('PARENT')
    expect(audienceFromParam('player')).toBe('PLAYER')
    expect(audienceFromParam('club-manager')).toBe('CLUB_MANAGER')
    expect(audienceFromParam('nope')).toBeNull()
    expect(audienceFromParam(null)).toBeNull()
    expect(paramForAudience('SCORER')).toBe('scorer')
    expect(paramForAudience('GENERAL')).toBeUndefined()
  })

  it('parses alsoFor, dropping unknown, duplicate and own-audience values and ignoring a non-array', () => {
    const guides = parseGuides({ guides: [entry('a', 'PARENT', { alsoFor: ['PLAYER', 'PLAYER', 'NOPE', 'PARENT', 7] }), entry('b', 'PARENT', { alsoFor: 'PLAYER' }), entry('c', 'PARENT')] })
    expect(guides[0].alsoFor).toEqual(['PLAYER'])
    expect(guides[1].alsoFor).toBeUndefined()
    expect(guides[2].alsoFor).toBeUndefined()
  })

  it('guidesFor includes guides that list the audience in alsoFor, while groupGuides uses the primary audience only', () => {
    const guides = parseGuides({
      guides: [entry('shared', 'PARENT', { order: 2, alsoFor: ['PLAYER'] }), entry('player', 'PLAYER', { order: 1 }), entry('later', 'PLAYER'), entry('parent', 'PARENT', { order: 1 })],
    })
    expect(guidesFor(guides, 'PARENT').map((guide) => guide.id)).toEqual(['parent', 'shared'])
    expect(guidesFor(guides, 'PLAYER').map((guide) => guide.id)).toEqual(['player', 'shared', 'later'])
    const groups = groupGuides(guides)
    expect(groups.map((group) => group.label)).toEqual(['Parent', 'Player'])
    expect(groups.flatMap((group) => group.guides).filter((guide) => guide.id === 'shared')).toHaveLength(1)
  })

  it('builds file urls and formats lengths as m:ss', () => {
    expect(guideUrl('a.mp4')).toBe('/tutorials/a.mp4')
    expect(formatGuideLength(138)).toBe('2:18')
    expect(formatGuideLength(5)).toBe('0:05')
    expect(formatGuideLength(600)).toBe('10:00')
  })

  it('useGuides resolves to an empty list, not an error, when the file is missing', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }))
    const client = new QueryClient()
    const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
    const { result } = renderHook(() => useGuides(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([])
    expect(result.current.isError).toBe(false)
  })
})
