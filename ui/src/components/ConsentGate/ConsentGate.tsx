import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { FullPageLoader } from '../CricketBallLoader'
import { isConsentRequired, useConsent } from '../../api/consentApi'
import { keycloak } from '../../auth/keycloak'
import { useKeycloakSettled } from '../../auth/sessionExpiry'

export interface ConsentGateProps {
  // Wrap content directly, or leave empty to use the gate as a layout route (renders the matched child route).
  children?: ReactNode
}

// docs/specs/168: around the signed-in route groups so a deep link cannot skip the consent screen. Asks once per session
// (React Query cache), sends the person to /consent?returnTo=<where they were going> when it is required, and does nothing
// for a signed-out visitor. A failed read counts as not required, so an outage never locks anyone out.
export function ConsentGate({ children }: ConsentGateProps) {
  const settled = useKeycloakSettled()
  const signedIn = settled && Boolean(keycloak.authenticated)
  const consent = useConsent(signedIn)
  const location = useLocation()

  const content = children ?? <Outlet />
  if (!settled) return <>{content}</>
  if (!signedIn) return <>{content}</>
  if (consent.isPending && !consent.isError) return <FullPageLoader variant="backdrop" message="One moment" />
  if (isConsentRequired(consent.data)) {
    const returnTo = `${location.pathname}${location.search}${location.hash}`
    return <Navigate to={`/consent?returnTo=${encodeURIComponent(returnTo)}`} replace />
  }
  return <>{content}</>
}
