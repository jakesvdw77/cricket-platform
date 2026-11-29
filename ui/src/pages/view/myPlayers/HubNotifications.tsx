import { useEffect, useRef, useState } from 'react'
import { Alert, Box, IconButton, InputAdornment, Skeleton, TextField, Typography } from '@mui/material'
import ClearIcon from '@mui/icons-material/Clear'
import SearchIcon from '@mui/icons-material/Search'
import { Button } from '../../../components/Button'
import { ServerPager } from '../../../components/ServerPager'
import { MY_MESSAGES_PAGE_SIZE, useMarkAllMyMessagesRead, useMarkMyMessageRead, useMyMessages, useMyMessagesSummary } from '../../../api/myMessageApi'
import type { MyMessageDto, MyMessageScope } from '../../../api/myMessageApi'
import { creamAlpha } from '../../../brandTokens'
import { formatInstantDate } from '../../../utils/formatInstantDate'
import { HubPageHeader } from './HubPageHeader'
import { useUrlPage } from '../../../hooks/useUrlPage'
import { HUB, darkFieldSx } from './hubStyle'

// docs/specs/161-communication.md, Hub: Notifications. The messages managers sent to the held player's club, one server page at a time
// (the page lives in the address, ?page= 1-based; Recent and History are two Hub pages, History has a search kept in local state). A row is a flat card: a dot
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

export function HubNotifications({ playerKey, scope }: { playerKey: string; scope: MyMessageScope }) {
  const [page, setPage] = useUrlPage()
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const history = scope === 'history'
  const messages = useMyMessages(playerKey, { scope, q: history ? q : undefined, page, size: MY_MESSAGES_PAGE_SIZE })
  const summary = useMyMessagesSummary(playerKey)
  const markRead = useMarkMyMessageRead(playerKey)
  const markAll = useMarkAllMyMessagesRead(playerKey)
  const [openId, setOpenId] = useState<string | null>(null)
  const unreadCount = summary.data?.unreadCount ?? 0

  // The search is debounced (300 ms) and starts a fresh search at page 1; a switch between Recent and History drops it.
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 300)
    return () => clearTimeout(timer)
  }, [text])
  useEffect(() => {
    setText('')
    setQ('')
    setOpenId(null)
  }, [scope, playerKey])
  const firstRun = useRef(true)
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false
      return
    }
    setPage(0)
    setOpenId(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])

  const toggle = (message: MyMessageDto) => {
    const opening = openId !== message.id
    setOpenId(opening ? message.id : null)
    if (opening && !message.read) markRead.mutate(message.id)
  }

  const header = history ? (
    <HubPageHeader
      title="History"
      actions={
        <TextField
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            // Escape clears the text first; the page-level Escape (footer Back) only runs on an empty box.
            if (event.key === 'Escape' && text) {
              event.preventDefault()
              setText('')
            }
          }}
          placeholder="Search Messages"
          size="small"
          inputProps={{ 'aria-label': 'Search Messages', 'data-hub-escape': true }}
          InputProps={{
            startAdornment: <InputAdornment position="start"><SearchIcon sx={{ color: HUB.muted }} /></InputAdornment>,
            endAdornment: text ? (
              <InputAdornment position="end">
                <IconButton size="small" aria-label="Clear search" onClick={() => setText('')} sx={{ color: HUB.muted }}>
                  <ClearIcon fontSize="small" />
                </IconButton>
              </InputAdornment>
            ) : undefined,
          }}
          sx={{ ...darkFieldSx, width: { xs: 200, sm: 280 } }}
        />
      }
    />
  ) : (
    <HubPageHeader
      title="Recent"
      actions={
        <Button size="compact" variant="secondary" disabled={unreadCount <= 0 || markAll.isPending} onClick={() => markAll.mutate()}>
          Mark All Read
        </Button>
      }
    />
  )

  const data = messages.data
  const searching = history && q !== ''
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
      {header}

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
          {searching ? (
            'No messages match your search.'
          ) : history ? (
            <>
              <Typography sx={{ fontWeight: 700, color: HUB.cream }}>No messages yet</Typography>
              <Typography sx={{ fontSize: 14 }}>Messages from the club will appear here.</Typography>
            </>
          ) : (
            <>
              <Typography sx={{ fontWeight: 700, color: HUB.cream }}>No recent messages</Typography>
              <Typography sx={{ fontSize: 14 }}>Older messages are in History.</Typography>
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
        <ServerPager page={data.number} totalPages={data.totalPages} totalElements={data.totalElements} size={data.size} onPageChange={(next) => { setOpenId(null); setPage(next) }} />
      )}
    </Box>
  )
}
