import { useEffect, useState } from 'react'
import { Alert, Box } from '@mui/material'
import { useLocation, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { BrandIcon } from '../../../components/BrandIcon'
import { Button } from '../../../components/Button'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import { EmptyState, EmptyStateLink } from '../../../components/EmptyState'
import { FilterBar } from '../../../components/FilterBar'
import { ManageScreenHeader } from '../../../components/ManageScreenHeader'
import { RecordCard } from '../../../components/RecordCard'
import { ServerPager } from '../../../components/ServerPager'
import { ToolbarCard } from '../../../components/ToolbarCard'
import { usePermissions } from '../../../auth/permissions'
import { MESSAGE_PAGE_SIZE, useDeleteMessage, useMessages } from '../../../api/messageApi'
import type { MessageAudienceType, MessageSummary } from '../../../api/messageApi'
import { useUrlPage } from '../../../hooks/useUrlPage'
import { dynamicCardGridSx } from '../../../utils/cardGrid'
import { errorDetail } from '../../../utils/errorDetail'
import { formatInstantDateTime } from '../../../utils/formatInstantDate'
import { currentOrigin, withReturnTo } from '../../../utils/returnTo'
import { MessageDialog } from './MessageDialog'
import { MessageRowMenu } from './MessageRowMenu'
import { AUDIENCE_LABELS, AUDIENCE_TONES, AUDIENCE_TYPES, isAudienceType } from './messageFormat'

const SEARCH_DEBOUNCE_MS = 300
const AUDIENCE_OPTIONS = AUDIENCE_TYPES.map((type) => ({ value: type, label: AUDIENCE_LABELS[type] }))

type Notice = { message: string; severity: 'success' | 'error' }

// docs/specs/161-communication.md (manager side) and docs/standards/page-anatomy.md: title row with ONE filled Create New Message (only with
// Send access), ONE flat toolbar (search and an Audience select) as a card of its own above the flat message cards, then the server pager.
// The list is paged by the SERVER, 20 to a page, never sliced in the browser. The page (`?page=`), the Audience filter (`?audience=`) and the
// open message (`?message=`) live in the address, so Back restores the view; the search text is per visit (never persisted). A View link in a
// card or its kebab simply adds `?message=<id>`, which opens the dialog.
export default function CommunicationPage() {
  const { clubId } = useOutletContext<{ clubId?: string }>()
  const canSend = usePermissions().can('COMMUNICATION_SEND')
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const [page, setPage] = useUrlPage()
  const audienceParam = params.get('audience')
  const audience: MessageAudienceType | null = isAudienceType(audienceParam) ? audienceParam : null
  const openMessageId = params.get('message')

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
  const closeMessage = () =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('message')
        return next
      },
      { replace: true },
    )
  const viewPath = (messageId: string) => {
    const next = new URLSearchParams(params)
    next.set('message', messageId)
    return `${location.pathname}?${next.toString()}`
  }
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
        if (openMessageId === target.id) closeMessage()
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

      <ToolbarCard>
        <FilterBar
          density="compact"
          bare
          inCard
          searchValue={search}
          onSearchChange={changeSearch}
          searchPlaceholder="Search by subject"
          extraSelects={[
            { key: 'audience', label: 'Audience', allLabel: 'All audiences', options: AUDIENCE_OPTIONS, value: audience ?? '', onChange: setAudience },
          ]}
          onClearAll={clearFilters}
        />
      </ToolbarCard>

      {emptyState}

      {rows.length > 0 && (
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
                headerActions={<MessageRowMenu message={message} viewTo={viewTo} onDelete={setDeleting} />}
                fields={[
                  { label: 'Sent', value: formatInstantDateTime(message.sentAt) },
                  { label: 'Sent by', value: message.sentByName },
                  { label: 'Read by', value: `${message.readCount} of ${message.recipientCount}` },
                ]}
                footerActions={null}
              />
            )
          })}
        </Box>
      )}

      <ServerPager page={data.number} totalPages={data.totalPages} totalElements={data.totalElements} size={data.size} onPageChange={setPage} />

      <MessageDialog
        clubId={clubId}
        messageId={openMessageId}
        summary={rows.find((message) => message.id === openMessageId)}
        onClose={closeMessage}
        onDelete={setDeleting}
      />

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
