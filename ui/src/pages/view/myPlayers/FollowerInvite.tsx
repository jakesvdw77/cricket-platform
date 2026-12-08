import { useState } from 'react'
import type { FormEvent } from 'react'
import { isAxiosError } from 'axios'
import { Alert, Box, Typography } from '@mui/material'
import { alpha } from '@mui/material/styles'
import { Button } from '../../../components/Button'
import { Input } from '../../../components/Input'
import { useCreateFollowInvite } from '../../../api/followingApi'
import type { FollowInvitation } from '../../../api/followingApi'
import type { MyPlayer } from '../../../api/myPlayersApi'
import { HubLeaveConfirm, useHubLeaveGuard } from './hubLeaveGuard'
import { HubPageHeader } from './HubPageHeader'
import { HUB, darkFieldSx, hubGoldButton, hubOutlineButton } from './hubStyle'
import { blackAlpha } from '../../../brandTokens'

// docs/specs/171 (slice 2B), mockup 2: Invite A Follower. Following is invite-only, two ways: a Share Link (one person, 14 days) or Send By Email.
// The link is made when Share Link is chosen, not when the sheet opens, so browsing the choices does not use up the day's invitations. The share
// token and URL exist only in this component's state for as long as the sheet is open: never stored, never put in a query cache, never logged.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const LINK_NOTE = 'One person can use this link. It stops working after 14 days or once someone joins.'

type Way = 'link' | 'email'

function WayChoice({ title, text, selected, onSelect, disabled }: { title: string; text: string; selected: boolean; onSelect: () => void; disabled?: boolean }) {
  return (
    <Box
      component="button"
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      sx={{
        textAlign: 'left',
        font: 'inherit',
        color: HUB.cream,
        cursor: 'pointer',
        minHeight: 64,
        p: '12px 14px',
        display: 'grid',
        gap: 0.25,
        border: 1,
        borderColor: selected ? HUB.gold : HUB.line,
        borderRadius: '8px',
        bgcolor: selected ? alpha(HUB.gold, 0.12) : blackAlpha(0.2),
        '&:focus-visible': { outline: `2px solid ${HUB.gold}`, outlineOffset: 2 },
      }}
    >
      <Typography component="b" fontSize={17} fontWeight={600}>
        {title}
      </Typography>
      <Typography component="span" fontSize={13.5} sx={{ color: HUB.muted }}>
        {text}
      </Typography>
    </Box>
  )
}

function failureText(error: unknown): string {
  const status = isAxiosError(error) ? error.response?.status : undefined
  if (status === 429) return 'Too many invitations today. Please try again tomorrow.'
  if (status === 409) return 'That person is already following, connected or invited.'
  if (status === 400) return 'We could not send that invitation. Check the email address.'
  return 'We could not create the invitation. Please try again.'
}

export interface FollowerInviteProps {
  playerKey: string
  playerFirstName: string
  // The email field and "sent" live in the parent so its leave guard can see unsent input.
  email: string
  onEmailChange: (email: string) => void
  sent: string | null
  onSent: (maskedEmail: string | null) => void
}

export function FollowerInvite({ playerKey, playerFirstName, email, onEmailChange, sent, onSent }: FollowerInviteProps) {
  const create = useCreateFollowInvite(playerKey)
  const [way, setWay] = useState<Way | null>(null)
  const [link, setLink] = useState<FollowInvitation | null>(null)
  const [copied, setCopied] = useState(false)
  const [emailError, setEmailError] = useState<string | undefined>()
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  const chooseLink = () => {
    setWay('link')
    if (link || create.isPending) return
    create.mutate(undefined, {
      onSuccess: (made) => {
        setLink(made)
        // The mutation cache keeps a result until it is collected; the token must live only in this component.
        create.reset()
      },
    })
  }

  const chooseEmail = () => {
    setWay('email')
    setLink(null)
    create.reset()
  }

  const copy = async () => {
    if (!link?.shareUrl) return
    try {
      await navigator.clipboard.writeText(link.shareUrl)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  const share = async () => {
    if (!link?.shareUrl) return
    try {
      await navigator.share({ title: `Follow ${playerFirstName}`, text: `Follow ${playerFirstName} on Cricket Legend`, url: link.shareUrl })
    } catch {
      // The person closed the share sheet: nothing to do.
    }
  }

  const send = (event: FormEvent) => {
    event.preventDefault()
    const address = email.trim().toLowerCase()
    if (!EMAIL.test(address)) {
      setEmailError('Enter a valid email address')
      return
    }
    setEmailError(undefined)
    create.mutate(address, { onSuccess: (made) => onSent(made.maskedEmail ?? address) })
  }

  return (
    <Box data-testid="follower-invite" sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
      <Typography fontSize={14} sx={{ color: HUB.muted }}>
        {`A follower sees ${playerFirstName}'s stats and results only.`}
      </Typography>
      <Box role="radiogroup" aria-label="How to invite" sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1 }}>
        <WayChoice title="Share Link" text="Send it by WhatsApp, message or copy it" selected={way === 'link'} onSelect={chooseLink} disabled={create.isPending} />
        <WayChoice title="Send By Email" text="Invite one person by email" selected={way === 'email'} onSelect={chooseEmail} disabled={create.isPending} />
      </Box>

      {way === 'link' && (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.25 }}>
          {create.isPending && <Typography fontSize={14} sx={{ color: HUB.muted }}>Making the link…</Typography>}
          {create.isError && <Alert severity="error">{failureText(create.error)}</Alert>}
          {link?.shareUrl && (
            <>
              <Box data-testid="share-url" sx={{ border: 1, borderColor: HUB.line, borderRadius: '6px', bgcolor: blackAlpha(0.28), p: '10px 12px', fontSize: 14, overflowWrap: 'anywhere', userSelect: 'all' }}>
                {link.shareUrl}
              </Box>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                <Button variant="secondary" size="compact" sx={hubOutlineButton} onClick={() => void copy()}>
                  {copied ? 'Copied' : 'Copy Link'}
                </Button>
                {canShare && (
                  <Button size="compact" sx={hubGoldButton} onClick={() => void share()}>
                    Share
                  </Button>
                )}
              </Box>
              <Typography fontSize={13.5} sx={{ color: HUB.muted }}>
                {LINK_NOTE}
              </Typography>
            </>
          )}
        </Box>
      )}

      {way === 'email' && !sent && (
        <Box component="form" noValidate onSubmit={send} sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5, ...darkFieldSx }}>
          <Input label="Email address" type="email" value={email} onChange={(e) => onEmailChange(e.target.value)} error={Boolean(emailError)} helperText={emailError} autoComplete="off" />
          <Box data-testid="follower-preset" sx={{ border: 1, borderStyle: 'dashed', borderColor: HUB.gold, borderRadius: '6px', p: '10px 12px', fontSize: 14, lineHeight: 1.45 }}>
            <Box component="small" sx={{ display: 'block', color: HUB.gold, fontFamily: HUB.display, fontWeight: 600, fontSize: 12, letterSpacing: '.14em', textTransform: 'uppercase' }}>
              Starting access
            </Box>
            Follower: stats and results only. The emailed link works the same way: one person, 14 days.
          </Box>
          {create.isError && <Alert severity="error">{failureText(create.error)}</Alert>}
          <Box>
            <Button type="submit" size="compact" sx={hubGoldButton} disabled={create.isPending}>
              {create.isPending ? 'Sending…' : 'Send Invitation'}
            </Button>
          </Box>
        </Box>
      )}
      {way === 'email' && sent && (
        <Box role="alert" sx={{ border: 1, borderColor: HUB.gold, borderRadius: '4px', p: 1.5, bgcolor: blackAlpha(0.3) }}>
          <Typography fontSize={15}>{`Invitation sent to ${sent}. It shows on the Followers page until it is used, and expires after 14 days.`}</Typography>
        </Box>
      )}
    </Box>
  )
}

// docs/specs/171 (owner, 2026-12-07): the invite sheet is the Followers page's own edit view, following/followers/edit. Back (the Hub footer) returns to the Followers page.
export function EditFollowersView({ player }: { player: MyPlayer }) {
  // The email and "sent" live here so the leave guard sees unsent input.
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState<string | null>(null)
  useHubLeaveGuard(email.trim() !== '' && !sent)
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }} data-testid="follower-invite-view">
      <HubLeaveConfirm />
      <HubPageHeader title="Invite Followers" />
      {player.canManageAgents && <FollowerInvite playerKey={player.key} playerFirstName={player.firstName} email={email} onEmailChange={setEmail} sent={sent} onSent={setSent} />}
    </Box>
  )
}
