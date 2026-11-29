import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { useUrlPage } from './useUrlPage'

// docs/specs/161-communication.md: the page of a server-paged list lives in ?page= (1-based, absent for the first page); the hook speaks 0-based.
function setup(initial: string, key?: string) {
  const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[initial]}>{children}</MemoryRouter>
  return renderHook(() => ({ page: useUrlPage(key), location: useLocation() }), { wrapper })
}

describe('useUrlPage', () => {
  it('reads the 1-based address as a 0-based page', () => {
    expect(setup('/list?page=3').result.current.page[0]).toBe(2)
  })

  it.each(['/list', '/list?page=1', '/list?page=0', '/list?page=-4', '/list?page=abc'])('falls back to the first page for %s', (url) => {
    expect(setup(url).result.current.page[0]).toBe(0)
  })

  it('writes the 1-based page, keeping other parameters', () => {
    const { result } = setup('/list?audience=TEAM')
    act(() => result.current.page[1](1))
    expect(result.current.location.search).toBe('?audience=TEAM&page=2')
    expect(result.current.page[0]).toBe(1)
  })

  it('omits the parameter for the first page (reset)', () => {
    const { result } = setup('/list?audience=TEAM&page=4')
    act(() => result.current.page[1](0))
    expect(result.current.location.search).toBe('?audience=TEAM')
    expect(result.current.page[0]).toBe(0)
  })

  it('supports another key', () => {
    const { result } = setup('/list?p=2&page=5', 'p')
    expect(result.current.page[0]).toBe(1)
  })
})
