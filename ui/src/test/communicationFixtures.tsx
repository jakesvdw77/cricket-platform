import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { PermissionsProvider } from '../auth/permissions'
import type { MeAccess } from '../api/meApi'
import type { Message, MessageRecipient, MessageSummary, SpringPage } from '../api/messageApi'

// Shared by the Communication page tests (docs/specs/161-communication.md): fixtures, a Spring page builder and a router harness that
// supplies the manager shell's outlet context the pages read their clubId from.

export const CLUB_ID = 'club-1'

export function makeMessage(overrides: Partial<MessageSummary> = {}): MessageSummary {
  return {
    id: 'm1',
    subject: 'Kit collection',
    audienceType: 'SECTION',
    audienceLabel: 'Section: U13',
    sentAt: '2026-11-20T08:30:00Z',
    sentByName: 'Pat Manager',
    recipientCount: 12,
    readCount: 5,
    snippet: 'Please collect kit on Friday',
    canDelete: true,
    ...overrides,
  }
}

export function makeFullMessage(overrides: Partial<Message> = {}): Message {
  return { ...makeMessage(), body: 'Please collect kit on Friday.\nBring a bag <b>not bold</b> https://example.com', ...overrides }
}

export function makeRecipient(overrides: Partial<MessageRecipient> = {}): MessageRecipient {
  return { playerProfileId: 'p1', playerName: 'Sam Smith', read: false, readAt: null, ...overrides }
}

export function springPage<T>(content: T[], paging: { number?: number; size?: number; totalElements?: number; totalPages?: number } = {}): SpringPage<T> {
  const size = paging.size ?? 20
  const totalElements = paging.totalElements ?? content.length
  return { content, number: paging.number ?? 0, size, totalElements, totalPages: paging.totalPages ?? Math.ceil(totalElements / size) }
}

// An access answer holding the given permission keys in CLUB_ID (club-wide).
export function accessWith(...keys: string[]): MeAccess {
  return { platformAdmin: false, permissions: [{ clubId: CLUB_ID, items: keys.map((key) => ({ key, sectionIds: null })) }] } as unknown as MeAccess
}

function OutletContextWrapper() {
  return <Outlet context={{ clubId: CLUB_ID }} />
}

export function LocationText() {
  const location = useLocation()
  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>
}

export function renderCommunication(entry: string | { pathname: string; state: unknown }, access: MeAccess | undefined = undefined, extraRoutes: ReactNode = null) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <PermissionsProvider access={access} clubId={CLUB_ID}>
        <MemoryRouter initialEntries={[entry]}>
          <LocationText />
          <Routes>
            <Route path="/manage" element={<OutletContextWrapper />}>
              {extraRoutes}
              <Route path="*" element={<div>Other page</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </PermissionsProvider>
    </QueryClientProvider>,
  )
}
