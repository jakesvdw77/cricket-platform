import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Box, IconButton, InputAdornment, Skeleton, TextField, Typography } from '@mui/material'
import ClearIcon from '@mui/icons-material/Clear'
import SearchIcon from '@mui/icons-material/Search'
import { Button } from '../../../components/Button'
import { ServerPager } from '../../../components/ServerPager'
import { MY_MESSAGES_PAGE_SIZE, useMarkMyMessageRead, useMyMessages } from '../../../api/myMessageApi'
import type { MyMessageDto, MyMessageScope } from '../../../api/myMessageApi'
import { alpha } from '@mui/material/styles'
import { creamAlpha } from '../../../brandTokens'
import { formatInstantDate } from '../../../utils/formatInstantDate'
import { HubPageHeader } from './HubPageHeader'
import { useUrlPage } from '../../../hooks/useUrlPage'
import { useMarkReadOnView } from '../../../hooks/useMarkReadOnView'
import { HUB, darkFieldSx } from './hubStyle'

// docs/specs/161-communication.md, Hub: Notifications. The messages managers sent to the held player's club, one server page at a time
// (the page lives in the address, ?page= 1-based; Recent and History are two Hub pages, History has a search kept in local state). A row is a flat
// card showing the whole message: subject, audience chip, date and the full text (plain text only, never HTML, never links). Nothing is clicked:
// a message is read once it has been in view (see useMarkReadOnView). Messages that were new when the page loaded keep a highlight (gold bar on
// the left, tinted card, bold subject, a New badge) while the reader stays on that page, even after they are marked read.
function MessageRow({ message, highlight, onSeen }: { message: MyMessageDto; highlight: boolean; onSeen: (id: string) => void }) {
  const ref = useRef<HTMLLIElement>(null)
  useMarkReadOnView(ref, !message.read, () => onSeen(message.id))
  return (
    <Box
      component="li"
      ref={ref}
      data-testid="notification-row"
      data-new={highlight ? 'true' : 'false'}
      sx={{
        listStyle: 'none',
        border: `1px solid ${highlight ? alpha(HUB.gold, 0.5) : HUB.lineSoft}`,
        borderLeft: `4px solid ${highlight ? HUB.gold : HUB.lineSoft}`,
        borderRadius: '6px',
        bgcolor: highlight ? alpha(HUB.gold, 0.14) : creamAlpha(0.06),
        color: HUB.cream,
        p: 1.5,
        overflow: 'hidden',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap' }}>
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, minWidth: 0, flexWrap: 'wrap' }}>
          {highlight && (
            <Box
              component="span"
              data-testid="notification-new"
              sx={{ px: 1, py: '1px', borderRadius: '10px', bgcolor: HUB.gold, color: HUB.ink, fontSize: 12, fontWeight: 700, lineHeight: 1.5 }}
            >
              New
            </Box>
          )}
          <Typography component="span" sx={{ fontWeight: highlight ? 800 : 500, fontSize: 16, minWidth: 0, overflowWrap: 'anywhere' }}>{message.subject}</Typography>
        </Box>
        {/* The date with the audience quietly under it (owner, 2026-11-29: the audience is not the headline). */}
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: { xs: 'flex-start', sm: 'flex-end' }, minWidth: 0, maxWidth: '100%' }}>
          <Typography component="span" sx={{ fontSize: 13, color: HUB.muted, whiteSpace: 'nowrap' }}>{formatInstantDate(message.sentAt)}</Typography>
          <Typography component="span" data-testid="notification-audience" sx={{ fontSize: 12, color: HUB.muted, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {message.audienceLabel}
          </Typography>
        </Box>
      </Box>
      <Typography component="div" data-testid="notification-body" sx={{ mt: 1, fontSize: 15, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{message.body}</Typography>
    </Box>
  )
}

export function HubNotifications({ playerKey, scope }: { playerKey: string; scope: MyMessageScope }) {
  const [page, setPage] = useUrlPage()
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const history = scope === 'history'
  const messages = useMyMessages(playerKey, { scope, q: history ? q : undefined, page, size: MY_MESSAGES_PAGE_SIZE })
  const markRead = useMarkMyMessageRead(playerKey)
  const { mutate: markReadMutate } = markRead
  // Ids already sent for marking, so a row seen twice (or re-rendered mid request) posts once.
  const requested = useRef(new Set<string>())
  const onSeen = useCallback(
    (id: string) => {
      if (requested.current.has(id)) return
      requested.current.add(id)
      markReadMutate(id, { onError: () => requested.current.delete(id) })
    },
    [markReadMutate],
  )
  // Messages that were unread when this page of results loaded keep their highlight while the reader stays on the page, even after they are
  // marked read. The set is replaced when the page, scope or search changes (and dies with the component).
  const resultsKey = `${playerKey}|${scope}|${history ? q : ''}|${page}`
  const [fresh, setFresh] = useState<{ key: string; ids: ReadonlySet<string> }>({ key: resultsKey, ids: new Set() })
  const loaded = messages.data
  const placeholder = messages.isPlaceholderData
  useEffect(() => {
    if (!loaded || placeholder) return
    const unreadNow = loaded.content.filter((message) => !message.read).map((message) => message.id)
    setFresh((current) => {
      const keep = current.key === resultsKey ? current.ids : new Set<string>()
      if (current.key === resultsKey && unreadNow.every((id) => keep.has(id))) return current
      return { key: resultsKey, ids: new Set([...keep, ...unreadNow]) }
    })
  }, [loaded, placeholder, resultsKey])
  const freshIds = fresh.key === resultsKey ? fresh.ids : undefined

  // The search is debounced (300 ms) and starts a fresh search at page 1; a switch between Recent and History drops it.
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 300)
    return () => clearTimeout(timer)
  }, [text])
  useEffect(() => {
    setText('')
    setQ('')
    requested.current.clear()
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
    <HubPageHeader title="Recent" />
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
            <MessageRow key={message.id} message={message} highlight={!message.read || Boolean(freshIds?.has(message.id))} onSeen={onSeen} />
          ))}
        </Box>
      )}
      {data && (
        <ServerPager page={data.number} totalPages={data.totalPages} totalElements={data.totalElements} size={data.size} onPageChange={setPage} />
      )}
    </Box>
  )
}
