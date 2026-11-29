import { useEffect, useRef, useState } from 'react'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import { Alert, Box, IconButton, InputAdornment, Skeleton, TextField, Typography } from '@mui/material'
import ClearIcon from '@mui/icons-material/Clear'
import SearchIcon from '@mui/icons-material/Search'
import { Button } from '../../../components/Button'
import { ServerPager } from '../../../components/ServerPager'
import { MY_MESSAGES_PAGE_SIZE, useMarkAllMyMessagesRead, useMyMessages, useMyMessagesSummary } from '../../../api/myMessageApi'
import type { MyMessageDto, MyMessageScope } from '../../../api/myMessageApi'
import { alpha } from '@mui/material/styles'
import { creamAlpha } from '../../../brandTokens'
import { formatInstantDate } from '../../../utils/formatInstantDate'
import { HubPageHeader } from './HubPageHeader'
import { useUrlPage } from '../../../hooks/useUrlPage'
import { messagePath } from './notificationPath'
import { HUB, darkFieldSx } from './hubStyle'

// docs/specs/161-communication.md, Hub: Notifications, an email style inbox. The messages managers sent to the held player's club, one server page
// at a time (the page lives in the address, ?page= 1-based; Recent and History are two Hub pages, History has a search kept in local state).
// A row is a flat card and a link to the message page: the subject on the left, the date on the right with the audience quietly under it, and a
// one line preview of the text (plain text only, never HTML, never links). An unread message stands out (gold bar on the left, tinted card,
// bold subject, a New badge). Nothing is marked read from the list: opening the message page does that; Mark All Read marks every one.
function MessageRow({ message, to }: { message: MyMessageDto; to: string }) {
  const unread = !message.read
  return (
    <Box component="li" data-testid="notification-row" data-new={unread ? 'true' : 'false'} sx={{ listStyle: 'none' }}>
      <Box
        component={RouterLink}
        to={to}
        sx={{
          display: 'block',
          textDecoration: 'none',
          border: `1px solid ${unread ? alpha(HUB.gold, 0.5) : HUB.lineSoft}`,
          borderLeft: `4px solid ${unread ? HUB.gold : HUB.lineSoft}`,
          borderRadius: '6px',
          bgcolor: unread ? alpha(HUB.gold, 0.14) : creamAlpha(0.06),
          color: HUB.cream,
          p: 1.5,
          overflow: 'hidden',
          '&:hover': { bgcolor: unread ? alpha(HUB.gold, 0.2) : creamAlpha(0.1) },
          '&:focus-visible': { outline: `2px solid ${HUB.gold}`, outlineOffset: 2 },
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, minWidth: 0, flexWrap: 'wrap' }}>
            {unread && (
              <Box
                component="span"
                data-testid="notification-new"
                sx={{ px: 1, py: '1px', borderRadius: '10px', bgcolor: HUB.gold, color: HUB.ink, fontSize: 12, fontWeight: 700, lineHeight: 1.5 }}
              >
                New
              </Box>
            )}
            <Typography component="span" sx={{ fontWeight: unread ? 800 : 500, fontSize: 16, minWidth: 0, overflowWrap: 'anywhere' }}>{message.subject}</Typography>
          </Box>
          {/* The date with the audience quietly under it (owner, 2026-11-29: the audience is not the headline). */}
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', flexShrink: 0, minWidth: 0, maxWidth: '45%' }}>
            <Typography component="span" sx={{ fontSize: 13, color: HUB.muted, whiteSpace: 'nowrap' }}>{formatInstantDate(message.sentAt)}</Typography>
            <Typography component="span" data-testid="notification-audience" sx={{ fontSize: 12, color: HUB.muted, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {message.audienceLabel}
            </Typography>
          </Box>
        </Box>
        <Typography noWrap data-testid="notification-preview" sx={{ mt: 0.5, fontSize: 14, color: HUB.muted }}>{message.body.replace(/\s+/g, ' ')}</Typography>
      </Box>
    </Box>
  )
}

export function HubNotifications({ playerKey, scope }: { playerKey: string; scope: MyMessageScope }) {
  const [page, setPage] = useUrlPage()
  const [searchParams] = useSearchParams()
  // Coming back from a message page restores the search through ?q= (the list itself keeps the search in local state).
  const initialQ = scope === 'history' ? (searchParams.get('q') ?? '') : ''
  const [text, setText] = useState(initialQ)
  const [q, setQ] = useState(initialQ)
  const history = scope === 'history'
  const messages = useMyMessages(playerKey, { scope, q: history ? q : undefined, page, size: MY_MESSAGES_PAGE_SIZE })
  const summary = useMyMessagesSummary(playerKey)
  const markAll = useMarkAllMyMessagesRead(playerKey)
  const unreadCount = summary.data?.unreadCount ?? 0
  const anyUnread = unreadCount > 0 || Boolean(messages.data?.content.some((message) => !message.read))

  // The search is debounced (300 ms) and starts a fresh search at page 1; a switch between Recent and History drops it.
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 300)
    return () => clearTimeout(timer)
  }, [text])
  const scopeRun = useRef(true)
  useEffect(() => {
    if (scopeRun.current) {
      scopeRun.current = false
      return
    }
    setText('')
    setQ('')
  }, [scope, playerKey])
  const firstRun = useRef(true)
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false
      return
    }
    setPage(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])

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
          inputProps={{ 'aria-label': 'Search Messages', 'data-hub-escape': true, maxLength: 100 }}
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
        <Button size="compact" variant="secondary" disabled={!anyUnread || markAll.isPending} onClick={() => markAll.mutate()}>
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

      {/* Owner, 2026-11-29: the paging sits in the first row, above the messages, so long messages do not push it down. Nothing is shown when everything fits on one page. */}
      {data && data.totalPages > 1 && (
        <ServerPager page={data.number} totalPages={data.totalPages} totalElements={data.totalElements} size={data.size} onPageChange={setPage} />
      )}

      {messages.isError && (
        <Alert severity="error" action={<Button variant="secondary" size="compact" onClick={() => messages.refetch()}>Retry</Button>}>
          The messages could not be loaded. Please try again.
        </Alert>
      )}
      {markAll.isError && <Alert severity="error">The messages could not be marked as read. Please try again.</Alert>}
      {messages.isLoading && <Skeleton variant="rounded" height={160} sx={{ bgcolor: creamAlpha(0.12) }} />}
      {data && data.content.length === 0 && (
        <Box data-testid="notifications-empty" sx={{ border: 1, borderStyle: 'dashed', borderColor: HUB.line, borderRadius: '4px', p: 2, color: HUB.muted }}>
          {searching ? (
            'No messages match this search.'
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
            <MessageRow key={message.id} message={message} to={messagePath(playerKey, scope, message.id, page, history ? q : '')} />
          ))}
        </Box>
      )}
    </Box>
  )
}
