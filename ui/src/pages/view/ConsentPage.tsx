import { useEffect, useRef, useState } from 'react'
import { Alert, Box, Checkbox, Skeleton } from '@mui/material'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/Button'
import { useAcceptConsent, useConsent, isConsentRequired } from '../../api/consentApi'
import { signOut } from '../../auth/signOut'
import { creamAlpha } from '../../brandTokens'
import { HubFrame } from './myPlayers/HubFrame'
import { HUB, hubGoldButton, hubOutlineButton } from './myPlayers/hubStyle'
import { SafeMarkdown } from './consent/SafeMarkdown'

// docs/specs/168: the first sign-in consent screen (terms, waiver, name visibility), in the Hub's dark console frame.
// Only a same-site path is honoured as returnTo, so the link cannot send a person elsewhere.
export function safeReturnTo(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/post-login'
  if (value === '/consent' || value.startsWith('/consent?')) return '/post-login'
  return value
}

// Full width on a phone only; the compact Button supplies its own 44 px touch area below md.
const bigButton = { width: { xs: '100%', sm: 'auto' } }

export default function ConsentPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const returnTo = safeReturnTo(searchParams.get('returnTo'))
  const consent = useConsent()
  const accept = useAcceptConsent()
  const [ticks, setTicks] = useState<Record<string, boolean>>({})
  const firstTick = useRef<HTMLInputElement>(null)
  const doc = consent.data?.document ?? null
  const required = isConsentRequired(consent.data)

  useEffect(() => {
    if (doc) firstTick.current?.focus()
  }, [doc])

  // Nothing to accept (already accepted, switched off, or the read failed): carry on rather than trap the person here.
  if (consent.isError || (consent.data && (!required || !doc))) {
    if (accept.isSuccess) return null
    return <Navigate to={returnTo} replace />
  }

  const allTicked = Boolean(doc) && doc!.checkboxes.length > 0 && doc!.checkboxes.every((c) => ticks[c.id])
  const submit = () => {
    if (!doc) return
    accept.mutate({ version: doc.version, termsAccepted: true, nameVisibilityAccepted: true }, { onSuccess: () => navigate(returnTo, { replace: true }) })
  }

  return (
    <HubFrame title="Before You Start" maxWidth={760} testId="consent-page">
      {!doc ? (
        <Box aria-busy="true" aria-label="Loading the terms" sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Skeleton variant="text" width="60%" height={32} sx={{ bgcolor: creamAlpha(0.12) }} />
          <Skeleton variant="rounded" height={160} sx={{ bgcolor: creamAlpha(0.12) }} />
        </Box>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mx: 'auto', width: '100%', color: HUB.cream }}>
          <Box component="h2" sx={{ m: 0, fontFamily: HUB.display, fontWeight: 700, fontSize: { xs: 24, md: 28 }, lineHeight: 1.1, letterSpacing: '.04em', textTransform: 'uppercase' }}>
            {doc.title}
          </Box>
          <Box
            tabIndex={0}
            role="region"
            aria-label={doc.title}
            data-testid="consent-body"
            sx={{ maxHeight: { xs: '42vh', md: '48vh' }, overflowY: 'auto', p: 2, border: 1, borderColor: HUB.line, bgcolor: HUB.panelDark, borderRadius: '4px', '&:focus-visible': { outline: `2px solid ${HUB.gold}`, outlineOffset: 2 } }}
          >
            <SafeMarkdown source={doc.bodyMarkdown} />
          </Box>
          <Box role="group" aria-label="Your agreement" sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {doc.checkboxes.map((c, i) => (
              <Box key={c.id} component="label" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, cursor: 'pointer', fontSize: 15, lineHeight: 1.45 }}>
                <Checkbox
                  checked={Boolean(ticks[c.id])}
                  inputRef={i === 0 ? firstTick : undefined}
                  onChange={(_, v) => setTicks((prev) => ({ ...prev, [c.id]: v }))}
                  sx={{ color: HUB.muted, mt: -0.75, '&.Mui-checked': { color: HUB.gold }, '&.Mui-focusVisible': { outline: `2px solid ${HUB.gold}` } }}
                />
                <span>{c.label}</span>
              </Box>
            ))}
          </Box>
          {accept.isError && <Alert severity="error">We could not save your agreement. Please try again.</Alert>}
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1, justifyContent: { sm: 'flex-end' } }}>
            <Button variant="secondary" size="compact" sx={{ ...hubOutlineButton, ...bigButton, alignSelf: { sm: 'auto' } }} onClick={() => signOut()}>
              Decline And Sign Out
            </Button>
            <Button size="compact" sx={{ ...bigButton, ...hubGoldButton }} disabled={!allTicked || accept.isPending} onClick={submit}>
              Accept And Continue
            </Button>
          </Box>
        </Box>
      )}
    </HubFrame>
  )
}
