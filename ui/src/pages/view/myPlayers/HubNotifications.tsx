import { useState } from 'react'
import { Alert, Box, Skeleton, ToggleButton, Typography } from '@mui/material'
import { useSearchParams } from 'react-router-dom'
import { Button } from '../../../components/Button'
import { CompactToggleGroup } from '../../../components/CompactToggleGroup'
import { ServerPager } from '../../../components/ServerPager'
import { MY_MESSAGES_PAGE_SIZE, useMarkAllMyMessagesRead, useMarkMyMessageRead, useMyMessages, useMyMessagesSummary } from '../../../api/myMessageApi'
import type { MyMessageDto, MyMessageFilter } from '../../../api/myMessageApi'
import { creamAlpha } from '../../../brandTokens'
import { formatInstantDate } from '../../../utils/formatInstantDate'
import { HubPageHeader } from './HubPageHeader'
import { HUB } from './hubStyle'

// docs/specs/161-communication.md, Hub: Notifications. The messages managers sent to the held player's club, one server page at a time
// (the page and the All or Unread filter live in the address: ?page= is 1-based there, ?filter=unread). A row is a flat card: a dot
// (filled while unread), the subject, the audience chip, the date and a one line snippet. Tapping it opens the full text in place and
// marks it read; tapping again closes it. The text is shown as plain text only (never HTML, never links).
function MessageRow({ message, open, onToggle }: { message: MyMessageDto; open: boolean; onToggle: () => void }) {
  const unread = !message.read
  return (
    <Box
      component="li"
      data-testid="notification-row"
      sx={{ listStyle: 'none', border: `1px solid ${HUB.lineSoft}`, borderRadius: '6px', bgcolor: creamAlpha(0.06), overflow: 'hidden' }}
    >
      <Box
        component="button"
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-label={`${message.subject}${unread ? ', unread' : ''}`}
        sx={{
          all: 'unset',
          boxSizing: 'border-box',
          display: 'grid',
          gridTemplateColumns: 'auto minmax(0, 1fr)',
          columnGap: 1.5,
          alignItems: 'start',
          width: '100%',
          p: 1.5,
          cursor: 'pointer',
          color: HUB.cream,
          '&:hover': { bgcolor: creamAlpha(0.06) },
          '&:focus-visible': { outline: `2px solid ${HUB.gold}`, outlineOffset: -2 },
        }}
      >
        <Box
          component="span"
          aria-hidden
          data-testid={unread ? 'notification-dot-unread' : 'notification-dot-read'}
          sx={{ mt: '6px', width: 10, height: 10, borderRadius: '50%', border: `2px solid ${unread ? HUB.gold : HUB.line}`, bgcolor: unread ? HUB.gold : 'transparent', boxSizing: 'border-box' }}
        />
        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap' }}>
            <Typography component="span" sx={{ fontWeight: unread ? 700 : 400, fontSize: 16, minWidth: 0, overflowWrap: 'anywhere' }}>{message.subject}</Typography>
            <Typography component="span" sx={{ fontSize: 13, color: HUB.muted, whiteSpace: 'nowrap' }}>{formatInstantDate(message.sentAt)}</Typography>
          </Box>
          <Box
            component="span"
            sx={{ display: 'inline-block', mt: 0.5, px: 1, py: '1px', border: `1px solid ${HUB.line}`, borderRadius: '10px', fontSize: 12, color: HUB.sand, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
          >
            {message.audienceLabel}
          </Box>
          {open ? (
            <Typography component="div" data-testid="notification-body" sx={{ mt: 1, fontSize: 15, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{message.body}</Typography>
          ) : (
            <Typography noWrap sx={{ mt: 0.5, fontSize: 14, color: HUB.muted }}>{message.body.replace(/\s+/g, ' ')}</Typography>
          )}
        </Box>
      </Box>
    </Box>
  )
}

export function HubNotifications({ playerKey }: { playerKey: string }) {
  const [search, setSearch] = useSearchParams()
  const filter: MyMessageFilter = search.get('filter') === 'unread' ? 'unread' : 'all'
  const urlPage = Number.parseInt(search.get('page') ?? '', 10)
  const page = Number.isFinite(urlPage) && urlPage > 0 ? urlPage - 1 : 0
  const messages = useMyMessages(playerKey, { filter, page, size: MY_MESSAGES_PAGE_SIZE })
  const summary = useMyMessagesSummary(playerKey)
  const markRead = useMarkMyMessageRead(playerKey)
  const markAll = useMarkAllMyMessagesRead(playerKey)
  const [openId, setOpenId] = useState<string | null>(null)
  const unreadCount = summary.data?.unreadCount ?? 0

  const update = (next: { filter?: MyMessageFilter; page?: number }) => {
    const params = new URLSearchParams(search)
    if (next.filter !== undefined) {
      if (next.filter === 'unread') params.set('filter', 'unread')
      else params.delete('filter')
      params.delete('page')
    }
    if (next.page !== undefined) {
      if (next.page > 0) params.set('page', String(next.page + 1))
      else params.delete('page')
    }
    setOpenId(null)
    setSearch(params, { replace: next.filter !== undefined })
  }

  const toggle = (message: MyMessageDto) => {
    const opening = openId !== message.id
    setOpenId(opening ? message.id : null)
    if (opening && !message.read) markRead.mutate(message.id)
  }

  const data = messages.data
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
      <HubPageHeader title="Notifications" />

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap' }}>
        <CompactToggleGroup<MyMessageFilter> value={filter} onChange={(next) => update({ filter: next })} ariaLabel="Show messages" tone="dark">
          <ToggleButton value="all">All</ToggleButton>
          <ToggleButton value="unread">{`Unread (${unreadCount})`}</ToggleButton>
        </CompactToggleGroup>
        <Button size="compact" variant="secondary" disabled={unreadCount <= 0 || markAll.isPending} onClick={() => markAll.mutate()}>
          Mark All Read
        </Button>
      </Box>

      {messages.isError && (
        <Alert severity="error" action={<Button variant="secondary" size="compact" onClick={() => messages.refetch()}>Retry</Button>}>
          The messages could not be loaded. Please try again.
        </Alert>
      )}
      {markRead.isError && <Alert severity="error">That message could not be marked as read. Please try again.</Alert>}
      {markAll.isError && <Alert severity="error">The messages could not be marked as read. Please try again.</Alert>}
      {messages.isLoading && <Skeleton variant="rounded" height={160} sx={{ bgcolor: creamAlpha(0.12) }} />}
      {data && data.content.length === 0 && (
        <Box data-testid="notifications-empty" sx={{ border: 1, borderStyle: 'dashed', borderColor: HUB.line, borderRadius: '4px', p: 2, color: HUB.muted }}>
          {filter === 'unread' ? (
            'No unread messages.'
          ) : (
            <>
              <Typography sx={{ fontWeight: 700, color: HUB.cream }}>No messages yet</Typography>
              <Typography sx={{ fontSize: 14 }}>Messages from the club will appear here.</Typography>
            </>
          )}
        </Box>
      )}
      {data && data.content.length > 0 && (
        <Box component="ul" aria-label="Messages" sx={{ m: 0, p: 0, display: 'grid', gap: 1 }}>
          {data.content.map((message) => (
            <MessageRow key={message.id} message={message} open={openId === message.id} onToggle={() => toggle(message)} />
          ))}
        </Box>
      )}
      {data && (
        <ServerPager page={data.number} totalPages={data.totalPages} totalElements={data.totalElements} size={data.size} onPageChange={(next) => update({ page: next })} />
      )}
    </Box>
  )
}
