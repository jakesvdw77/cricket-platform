import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import PostLoginRedirect from './PostLoginRedirect'
import { LocationProbe } from '../../test/LocationProbe'
import type { MeAccess, Profile } from '../../api/meApi'

const activateSession = vi.fn()
const useMyPlayers = vi.fn()
const useMyLinkRequests = vi.fn()
const useMyInvitations = vi.fn()

vi.mock('../../api/myPlayersApi', () => ({
  useMyPlayers: (enabled: boolean) => useMyPlayers(enabled),
}))

const consentState = vi.hoisted(() => ({ value: { isPending: false, isError: false, data: { personKnown: true, required: false, document: null } } as { isPending: boolean; isError: boolean; data: unknown } }))
vi.mock('../../api/consentApi', () => ({
  useConsent: () => consentState.value,
  consentKeys: { all: ['me', 'consent'] },
  isConsentRequired: (data: { required?: boolean; document?: unknown } | undefined) => Boolean(data?.required && data.document),
}))

vi.mock('../../api/meApi', () => ({
  activateSession: () => activateSession(),
  useMyLinkRequests: (enabled: boolean) => useMyLinkRequests(enabled),
  useMyInvitations: (enabled: boolean) => useMyInvitations(enabled),
}))

const profile = (overrides: Partial<Profile>): Profile => ({
  kind: 'MY_PLAYERS',
  title: 'Player Hub',
  landing: '/account',
  pendingCount: 0,
  ...overrides,
})

function meAccess(overrides: Partial<MeAccess> = {}): MeAccess {
  return {
    personId: null,
    personStatus: null,
    platformAdmin: false,
    clubAdminClubIds: [],
    ...overrides,
  }
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/post-login']}>
        <Routes>
          <Route path="/post-login" element={<PostLoginRedirect />} />
          <Route path="/admin" element={<div>Admin Home Page</div>} />
          <Route path="/manage" element={<div>Manager Home Page</div>} />
          <Route path="/welcome" element={<div>Welcome Page</div>} />
          <Route path="/account" element={<div>Account Page</div>} />
          <Route path="/choose-profile" element={<div>Chooser Page</div>} />
          <Route path="/consent" element={<LocationProbe />} />
          <Route path="/follow/:token" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('PostLoginRedirect', () => {
  beforeEach(() => {
    activateSession.mockReset()
    useMyPlayers.mockReset()
    useMyPlayers.mockReturnValue({ isLoading: false, data: [] })
    useMyLinkRequests.mockReset()
    useMyInvitations.mockReset()
    useMyLinkRequests.mockReturnValue({ isLoading: false, data: [] })
    useMyInvitations.mockReturnValue({ isLoading: false, data: [] })
    window.localStorage.clear()
    window.sessionStorage.clear()
    consentState.value = { isPending: false, isError: false, data: { personKnown: true, required: false, document: null } }
  })

  it('renders the "Signing you in" loader while activation is pending', () => {
    activateSession.mockReturnValue(new Promise(() => {}))

    renderPage()

    expect(screen.getByRole('status', { name: 'Signing you in' })).toBeInTheDocument()
  })

  it('navigates to /admin when the caller is a platform admin', async () => {
    activateSession.mockResolvedValueOnce(meAccess({ platformAdmin: true, clubAdminClubIds: ['club-1'] }))

    renderPage()

    expect(await screen.findByText('Admin Home Page')).toBeInTheDocument()
  })

  it('navigates to /manage when the caller has at least one CLUB_ADMIN grant and is not a platform admin', async () => {
    activateSession.mockResolvedValueOnce(
      meAccess({ platformAdmin: false, clubAdminClubIds: ['club-1'] }),
    )

    renderPage()

    expect(await screen.findByText('Manager Home Page')).toBeInTheDocument()
  })

  it('navigates to /welcome when there is no Person and no grant', async () => {
    activateSession.mockResolvedValueOnce(meAccess())

    renderPage()

    expect(await screen.findByText('Welcome Page')).toBeInTheDocument()
  })

  it('sends a person with nothing linked, requested or invited to /welcome', async () => {
    activateSession.mockResolvedValueOnce(meAccess({ personId: 'p-1', personStatus: 'ACTIVE' }))

    renderPage()

    expect(await screen.findByText('Welcome Page')).toBeInTheDocument()
  })

  it('sends a person with a pending link request to the Hub', async () => {
    useMyLinkRequests.mockReturnValue({ isLoading: false, data: [{ status: 'PENDING' }] })
    activateSession.mockResolvedValueOnce(meAccess({ personId: 'p-1', personStatus: 'ACTIVE' }))

    renderPage()

    expect(await screen.findByText('Account Page')).toBeInTheDocument()
  })

  it('sends a person with only a pending invitation to the Hub', async () => {
    useMyInvitations.mockReturnValue({ isLoading: false, data: [{ linkId: 'l-1' }] })
    activateSession.mockResolvedValueOnce(meAccess({ personId: 'p-1', personStatus: 'ACTIVE' }))

    renderPage()

    expect(await screen.findByText('Account Page')).toBeInTheDocument()
  })

  it('does not count a declined or approved link request as waiting', async () => {
    useMyLinkRequests.mockReturnValue({ isLoading: false, data: [{ status: 'DECLINED' }, { status: 'APPROVED' }] })
    activateSession.mockResolvedValueOnce(meAccess({ personId: 'p-1', personStatus: 'ACTIVE' }))

    renderPage()

    expect(await screen.findByText('Welcome Page')).toBeInTheDocument()
  })

  it('waits for the requests and invitations check before choosing, and asks for it only when there are no players', async () => {
    useMyLinkRequests.mockReturnValue({ isLoading: true, data: undefined })
    useMyInvitations.mockReturnValue({ isLoading: true, data: undefined })
    activateSession.mockResolvedValueOnce(meAccess({ personId: 'p-1', personStatus: 'ACTIVE' }))

    renderPage()

    await waitFor(() => expect(useMyInvitations).toHaveBeenCalledWith(true))
    expect(screen.queryByText('Welcome Page')).not.toBeInTheDocument()
    expect(screen.queryByText('Account Page')).not.toBeInTheDocument()
    expect(screen.getByRole('status', { name: 'Signing you in' })).toBeInTheDocument()
  })

  it('does not ask about requests or invitations for a person who already has a player', async () => {
    useMyPlayers.mockReturnValue({ isLoading: false, data: [{ key: 'k' }] })
    activateSession.mockResolvedValueOnce(meAccess({ personId: 'p-1', personStatus: 'ACTIVE' }))

    renderPage()

    expect(await screen.findByText('Account Page')).toBeInTheDocument()
    expect(useMyInvitations).not.toHaveBeenCalledWith(true)
    expect(useMyLinkRequests).not.toHaveBeenCalledWith(true)
  })

  it.each([
    ['a team manager', { teamManager: { active: true } }],
    ['a scorer', { scorer: { active: true } }],
  ])('leaves %s on the old /admin fallback when they have no players, never /welcome', async (_label, flags) => {
    activateSession.mockResolvedValueOnce(meAccess({ personId: 'p-1', personStatus: 'ACTIVE', ...flags } as Partial<MeAccess>))

    renderPage()

    expect(await screen.findByText('Admin Home Page')).toBeInTheDocument()
  })

  it.each([
    ['a team manager', { teamManager: { active: true } }],
    ['a scorer', { scorer: { active: true } }],
  ])('sends %s who also has players to /account', async (_label, flags) => {
    useMyPlayers.mockReturnValue({ isLoading: false, data: [{ key: 'k' }] })
    activateSession.mockResolvedValueOnce(meAccess({ personId: 'p-1', personStatus: 'ACTIVE', ...flags } as Partial<MeAccess>))

    renderPage()

    expect(await screen.findByText('Account Page')).toBeInTheDocument()
  })

  it.each([
    ['players', () => useMyPlayers.mockReturnValue({ isLoading: false, isError: true, data: undefined })],
    ['link requests', () => useMyLinkRequests.mockReturnValue({ isLoading: false, isError: true, data: undefined })],
    ['invitations', () => useMyInvitations.mockReturnValue({ isLoading: false, isError: true, data: undefined })],
  ])('goes to /account, not /welcome, when the %s check fails', async (_label, fail) => {
    fail()
    activateSession.mockResolvedValueOnce(meAccess({ personId: 'p-1', personStatus: 'ACTIVE' }))

    renderPage()

    expect(await screen.findByText('Account Page')).toBeInTheDocument()
  })

  it('navigates to /admin when activateSession() rejects', async () => {
    activateSession.mockRejectedValueOnce(new Error('network error'))

    renderPage()

    expect(await screen.findByText('Admin Home Page')).toBeInTheDocument()
  })

  it('goes to /account for a person with no manager access but with players (no profiles field)', async () => {
    useMyPlayers.mockReturnValue({ isLoading: false, data: [{ key: 'k' }] })
    activateSession.mockResolvedValueOnce(meAccess({ personId: 'p-1', personStatus: 'ACTIVE' }))

    renderPage()

    expect(await screen.findByText('Account Page')).toBeInTheDocument()
    expect(useMyPlayers).toHaveBeenCalledWith(true)
  })

  it('only asks for the players check when the caller has no profiles, admin or manager access', async () => {
    activateSession.mockResolvedValueOnce(meAccess({ clubAdminClubIds: ['club-1'], personId: 'p-1' }))

    renderPage()

    expect(await screen.findByText('Manager Home Page')).toBeInTheDocument()
    expect(useMyPlayers).not.toHaveBeenCalledWith(true)
  })

  describe('profiles (slice 4)', () => {
    it('goes straight to the landing of a single profile', async () => {
      activateSession.mockResolvedValueOnce(meAccess({ personId: 'p-1', profiles: [profile({})] }))

      renderPage()

      expect(await screen.findByText('Account Page')).toBeInTheDocument()
    })

    it('goes to the manager landing for a single manager profile', async () => {
      activateSession.mockResolvedValueOnce(
        meAccess({ personId: 'p-1', profiles: [profile({ kind: 'MANAGER', clubId: 'c1', clubSlug: 'riverside', landing: '/manage' })] }),
      )

      renderPage()

      expect(await screen.findByText('Manager Home Page')).toBeInTheDocument()
    })

    it('goes to the chooser when there are several profiles and nothing is remembered', async () => {
      activateSession.mockResolvedValueOnce(
        meAccess({ personId: 'p-1', profiles: [profile({}), profile({ kind: 'MANAGER', clubId: 'c1', landing: '/manage' })] }),
      )

      renderPage()

      expect(await screen.findByText('Chooser Page')).toBeInTheDocument()
    })

    it('opens the remembered profile when it is still one of the cards', async () => {
      window.localStorage.setItem('profile:remembered', 'MANAGER:c1')
      activateSession.mockResolvedValueOnce(
        meAccess({ personId: 'p-1', profiles: [profile({}), profile({ kind: 'MANAGER', clubId: 'c1', landing: '/manage' })] }),
      )

      renderPage()

      expect(await screen.findByText('Manager Home Page')).toBeInTheDocument()
    })

    it('ignores a remembered choice that no longer exists', async () => {
      window.localStorage.setItem('profile:remembered', 'MANAGER:gone')
      activateSession.mockResolvedValueOnce(
        meAccess({ personId: 'p-1', profiles: [profile({}), profile({ kind: 'MANAGER', clubId: 'c1', landing: '/manage' })] }),
      )

      renderPage()

      expect(await screen.findByText('Chooser Page')).toBeInTheDocument()
    })

    it('treats an empty profiles list as the old routing', async () => {
      activateSession.mockResolvedValueOnce(meAccess({ personId: null, profiles: [] }))

      renderPage()

      expect(await screen.findByText('Welcome Page')).toBeInTheDocument()
    })
  })

  describe('consent gate (docs/specs/168)', () => {
    const doc = { key: 'terms', version: '1', title: 'T', bodyMarkdown: 'x', checkboxes: [] }

    it('goes to /consent with returnTo=/post-login when consent is required', async () => {
      consentState.value = { isPending: false, isError: false, data: { personKnown: true, required: true, document: doc } }
      activateSession.mockResolvedValueOnce(meAccess({ platformAdmin: true }))
      renderPage()
      expect(await screen.findByTestId('location')).toHaveTextContent('/consent?returnTo=%2Fpost-login')
      expect(screen.queryByText('Admin Home Page')).not.toBeInTheDocument()
    })

    it('waits while the consent read is pending, without routing', async () => {
      consentState.value = { isPending: true, isError: false, data: undefined }
      activateSession.mockResolvedValueOnce(meAccess({ platformAdmin: true }))
      renderPage()
      await new Promise((r) => setTimeout(r, 50))
      expect(screen.getByRole('status', { name: 'Signing you in' })).toBeInTheDocument()
      expect(screen.queryByText('Admin Home Page')).not.toBeInTheDocument()
    })

    it('routes as before when consent is not required', async () => {
      activateSession.mockResolvedValueOnce(meAccess({ platformAdmin: true }))
      renderPage()
      expect(await screen.findByText('Admin Home Page')).toBeInTheDocument()
    })

    it('routes as before when the consent read failed', async () => {
      consentState.value = { isPending: false, isError: true, data: undefined }
      activateSession.mockResolvedValueOnce(meAccess({ platformAdmin: true }))
      renderPage()
      expect(await screen.findByText('Admin Home Page')).toBeInTheDocument()
    })
  })
  // docs/specs/171 slice 2B: a person who only follows is not sent to Find your players, and a follow link opened signed out is resumed first.
  it('sends a person who follows players but holds none to the Hub, not to /welcome', async () => {
    activateSession.mockResolvedValueOnce(meAccess({ personId: 'p-1', personStatus: 'ACTIVE', follows: 2 }))

    renderPage()

    expect(await screen.findByText('Account Page')).toBeInTheDocument()
    expect(screen.queryByText('Welcome Page')).not.toBeInTheDocument()
  })

  it('returns to a follow link kept for this tab, and only once the sign in is done', async () => {
    window.sessionStorage.setItem('pendingFollowToken', 'tok 1')
    activateSession.mockResolvedValueOnce(meAccess({ personId: 'p-1', personStatus: 'ACTIVE' }))

    renderPage()

    expect(await screen.findByTestId('location')).toHaveTextContent('/follow/tok%201')
    expect(screen.queryByText('Welcome Page')).not.toBeInTheDocument()
  })

  it('takes the follow link before a manager or Hub landing', async () => {
    window.sessionStorage.setItem('pendingFollowToken', 'abc')
    activateSession.mockResolvedValueOnce(meAccess({ platformAdmin: false, clubAdminClubIds: ['club-1'] }))

    renderPage()

    expect(await screen.findByTestId('location')).toHaveTextContent('/follow/abc')
  })
})
