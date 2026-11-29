import { useEffect, useState } from 'react'
import { Alert, Box, useMediaQuery } from '@mui/material'
import { useTheme } from '@mui/material/styles'
import { useLocation, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { AddCard } from '../../../components/AddCard'
import { BrandIcon } from '../../../components/BrandIcon'
import { Button } from '../../../components/Button'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import { EmptyState, EmptyStateLink } from '../../../components/EmptyState'
import { FilterBar } from '../../../components/FilterBar'
import { ListViewToggle } from '../../../components/ListViewToggle'
import { ManageScreenHeader } from '../../../components/ManageScreenHeader'
import { MessageTable } from '../../../components/MessageTable'
import { RecordCard } from '../../../components/RecordCard'
import { ServerPager } from '../../../components/ServerPager'
import { ToolbarCard } from '../../../components/ToolbarCard'
import { usePermissions } from '../../../auth/permissions'
import { MESSAGE_PAGE_SIZE, useDeleteMessage, useMessages } from '../../../api/messageApi'
import type { MessageAudienceType, MessageSummary } from '../../../api/messageApi'
import { useListViewPreference } from '../../../hooks/useListViewPreference'
import { useUrlPage } from '../../../hooks/useUrlPage'
import { dynamicCardGridSx } from '../../../utils/cardGrid'
import { errorDetail } from '../../../utils/errorDetail'
import { formatInstantDateTime } from '../../../utils/formatInstantDate'
import { currentOrigin, withReturnTo } from '../../../utils/returnTo'
import { MessageRowMenu } from './MessageRowMenu'
import { AUDIENCE_LABELS, AUDIENCE_TONES, AUDIENCE_TYPES, isAudienceType } from './messageFormat'

const SEARCH_DEBOUNCE_MS = 300
const AUDIENCE_OPTIONS = AUDIENCE_TYPES.map((type) => ({ value: type, label: AUDIENCE_LABELS[type] }))

type Notice = { message: string; severity: 'success' | 'error' }

// docs/specs/161-communication.md (manager side) and docs/standards/page-anatomy.md: title row with ONE filled Create New Message (only with
// Send access), ONE flat toolbar (search, an Audience select, then Cards | List last; no Sort, the order is fixed newest first). Cards view: the
// toolbar is a card of its own above the flat message cards; List view (the default): the toolbar is fused into the table's card. Then the server pager.
// The list is paged by the SERVER, 20 to a page, never sliced in the browser. The page (`?page=`) and the Audience filter (`?audience=`)
// live in the address, so Back restores the view; the search text is per visit (never persisted). A message opens its own page
// (`/manage/communication/<id>`), reached with `returnTo` set to this list's address so Back restores the filters and the page.
export default function CommunicationPage() {
  const { clubId } = useOutletContext<{ clubId?: string }>()
  const canSend = usePermissions().can('COMMUNICATION_SEND')
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const [page, setPage] = useUrlPage()
  const audienceParam = params.get('audience')
  const audience: MessageAudienceType | null = isAudienceType(audienceParam) ? audienceParam : null
  const phone = useMediaQuery(useTheme().breakpoints.down('sm'), { noSsr: true })
  // Cards or List, remembered per page in the browser (default List, like Players); only changes how the same messages are shown.
  const [view, setView] = useListViewPreference('communicationList:view', 'list')

  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  useEffect(() => {
    const handle = setTimeout(() => setDebouncedSearch(search.trim()), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(handle)
  }, [search])

  // The notice a send carries back in router state ("Message sent to 42 players"), shown until dismissed; the state is then cleared so a
  // reload does not repeat it (same convention as the Matches list).
  const [notice, setNotice] = useState<Notice | null>(() => {
    const carried = (location.state as { notice?: unknown } | null)?.notice
    return typeof carried === 'string' ? { message: carried, severity: 'success' } : null
  })
  useEffect(() => {
    if ((location.state as { notice?: unknown } | null)?.notice) {
      navigate(location.pathname + location.search, { replace: true, state: null })
    }
  }, [location, navigate])

  const query = useMessages(clubId, { page, size: MESSAGE_PAGE_SIZE, audienceType: audience, q: debouncedSearch })
  const remove = useDeleteMessage(clubId ?? '')
  const [deleting, setDeleting] = useState<MessageSummary | null>(null)

  const data = query.data
  // A page past the end (the last message of the last page was deleted, or an old address) steps back to the last real page.
  useEffect(() => {
    if (!data || data.content.length > 0 || page === 0) return
    setPage(Math.max(data.totalPages - 1, 0))
  }, [data, page, setPage])

  if (!clubId) return <EmptyState title="Not authorized" description="No club is associated with your account." />
  if (query.isPending) return null
  if (query.isError || !data) {
    return <EmptyState title="Couldn't load messages" description="Something went wrong loading the messages. Please try again." />
  }

  const setAudience = (value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value) next.set('audience', value)
        else next.delete('audience')
        next.delete('page')
        return next
      },
      { replace: true },
    )
  const viewPath = (messageId: string) =>
    withReturnTo(`/manage/communication/${messageId}`, currentOrigin(location), 'Communication')
  const changeSearch = (value: string) => {
    setSearch(value)
    if (page > 0) setPage(0)
  }
  const clearFilters = () => {
    setSearch('')
    setDebouncedSearch('')
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('audience')
        next.delete('page')
        return next
      },
      { replace: true },
    )
  }

  const createPath = withReturnTo('/manage/communication/new', currentOrigin(location), 'Communication')
  const isFiltering = Boolean(audience || debouncedSearch)
  const rows = data.content
  const icon = <BrandIcon name="nav/communication" size={48} />

  const confirmDelete = () => {
    if (!deleting) return
    const target = deleting
    remove.mutate(target.id, {
      onSuccess: () => {
        setDeleting(null)
        setNotice({ message: 'Message deleted', severity: 'success' })
      },
      onError: (error) => {
        setDeleting(null)
        setNotice({ message: errorDetail(error, 'This message could not be deleted. Please try again.'), severity: 'error' })
      },
    })
  }

  const emptyState =
    rows.length > 0 ? null : isFiltering ? (
      <EmptyState
        icon={icon}
        title="No matching messages"
        description="No messages match these filters."
        action={<EmptyStateLink onClick={clearFilters}>Clear Filters</EmptyStateLink>}
      />
    ) : (
      <EmptyState
        icon={icon}
        title="No messages yet"
        description={canSend ? 'Messages you send to players will appear here.' : 'Messages sent to players will appear here.'}
        action={canSend ? <EmptyStateLink onClick={() => navigate(createPath)}>Create New Message</EmptyStateLink> : undefined}
      />
    )

  const rowMenu = (message: MessageSummary) => <MessageRowMenu message={message} viewTo={viewPath(message.id)} onDelete={setDeleting} />

  // page-anatomy section 3: search, Audience, then Cards | List last (no Sort here). A phone: the toggle moves into the sheet, full width.
  const bar = (
    <FilterBar
      density="compact"
      bare
      inCard
      viewControlsInline
      searchValue={search}
      onSearchChange={changeSearch}
      searchPlaceholder="Search by subject"
      extraSelects={[
        { key: 'audience', label: 'Audience', allLabel: 'All audiences', options: AUDIENCE_OPTIONS, value: audience ?? '', onChange: setAudience },
      ]}
      viewControls={
        phone ? (
          <Box sx={{ width: '100%' }}>
            <ListViewToggle value={view} onChange={setView} fullWidth />
          </Box>
        ) : (
          <ListViewToggle value={view} onChange={setView} variant="toolbar" />
        )
      }
      onClearAll={clearFilters}
    />
  )
  // List view: the bar is fused into the table's card in every state. Cards view: a standalone toolbar card.
  const fused = view === 'list'

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, md: 2 } }}>
      <ManageScreenHeader
        title="Communication"
        action={
          canSend ? (
            <Button size="compact" onClick={() => navigate(createPath)} sx={{ flex: 'none' }}>
              Create New Message
            </Button>
          ) : undefined
        }
      />

      {notice && (
        <Alert severity={notice.severity} onClose={() => setNotice(null)}>
          {notice.message}
        </Alert>
      )}

      {!fused && <ToolbarCard>{bar}</ToolbarCard>}

      {fused && <MessageTable messages={rows} viewTo={(message) => viewPath(message.id)} rowActions={rowMenu} toolbar={bar} empty={emptyState} />}

      {!fused && emptyState}

      {!fused && rows.length > 0 && (
        <Box sx={dynamicCardGridSx}>
          {rows.map((message) => {
            const viewTo = viewPath(message.id)
            return (
              <RecordCard
                key={message.id}
                flat
                title={message.subject}
                titleWrap
                viewTo={viewTo}
                badgesBelow
                badges={[{ label: message.audienceLabel, tone: AUDIENCE_TONES[message.audienceType] }]}
                description={message.snippet || undefined}
                headerActions={rowMenu(message)}
                fields={[
                  { label: 'Sent', value: formatInstantDateTime(message.sentAt) },
                  { label: 'Sent By', value: message.sentByName },
                  { label: 'Read By', value: `${message.readCount} of ${message.recipientCount}` },
                ]}
                footerActions={null}
              />
            )
          })}
          {/* The grid ends with a dashed Add card (same action as the title-row button); with no cards it is not shown. */}
          {canSend && <AddCard label="Create New Message" onClick={() => navigate(createPath)} testId="add-message-card" />}
        </Box>
      )}

      <ServerPager page={data.number} totalPages={data.totalPages} totalElements={data.totalElements} size={data.size} onPageChange={setPage} />

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this message?"
        description="It disappears from every inbox, including those who already read it."
        destructive
        confirmLabel="Delete Message"
        pendingLabel="Deleting…"
        pending={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </Box>
  )
}
