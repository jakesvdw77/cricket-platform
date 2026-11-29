import { useEffect, useRef } from 'react'
import { isAxiosError } from 'axios'
import { Alert, Box, Skeleton, Typography } from '@mui/material'
import { Button } from '../../../components/Button'
import { useMarkMyMessageRead, useMyMessage } from '../../../api/myMessageApi'
import { creamAlpha } from '../../../brandTokens'
import { formatInstantDateTime } from '../../../utils/formatInstantDate'
import { HubPageHeader } from './HubPageHeader'
import { HUB } from './hubStyle'

// docs/specs/161-communication.md, Hub: the message page, the leaf of Notifications > Recent or History. The subject is the page title, the date
// and the audience sit under it, then the full text in a flat card (line breaks kept, plain text only, never HTML, never links). Opening it marks
// the message read, once (the optimistic update drops the menu pill and quiets the row in the cached lists). A message that is not this player's, or
// is deleted, is a 404, shown as "This message is not available". The footer's Back (hubBack) returns to the list with its page and search.
export function HubNotification({ playerKey, messageId }: { playerKey: string; messageId: string }) {
  const query = useMyMessage(playerKey, messageId)
  const { mutate: markRead } = useMarkMyMessageRead(playerKey)
  const message = query.data
  const unread = message ? !message.read : false
  // The message ids already sent for marking, so a re-render, a refetch or a strict-mode double effect posts once.
  const requested = useRef(new Set<string>())
  useEffect(() => {
    if (!message || !unread || requested.current.has(message.id)) return
    requested.current.add(message.id)
    markRead(message.id, { onError: () => requested.current.delete(message.id) })
  }, [message, unread, markRead])

  if (query.isError) {
    const missing = isAxiosError(query.error) && query.error.response?.status === 404
    return (
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
        <HubPageHeader title="Message" />
        {missing ? (
          <Alert severity="info" data-testid="hub-notification-missing">This message is not available</Alert>
        ) : (
          <Alert severity="error" action={<Button variant="secondary" size="compact" onClick={() => query.refetch()}>Retry</Button>}>
            The message could not be loaded. Please try again.
          </Alert>
        )}
      </Box>
    )
  }
  if (!message) {
    return (
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }} aria-busy="true" data-testid="hub-notification-loading">
        <HubPageHeader title="Message" />
        <Skeleton variant="rounded" height={160} sx={{ bgcolor: creamAlpha(0.12) }} />
      </Box>
    )
  }

  return (
    <Box data-testid="hub-notification" sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', minWidth: 0, gap: 1.5 }}>
      <HubPageHeader title={message.subject} />
      <Typography data-testid="hub-notification-meta" sx={{ fontSize: 13, color: HUB.muted, overflowWrap: 'anywhere' }}>
        {[formatInstantDateTime(message.sentAt), message.audienceLabel].filter(Boolean).join(' · ')}
      </Typography>
      <Box sx={{ border: `1px solid ${HUB.lineSoft}`, borderRadius: '6px', bgcolor: creamAlpha(0.06), color: HUB.cream, p: 1.5 }}>
        <Typography component="div" data-testid="notification-body" sx={{ fontSize: 15, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{message.body}</Typography>
      </Box>
    </Box>
  )
}
