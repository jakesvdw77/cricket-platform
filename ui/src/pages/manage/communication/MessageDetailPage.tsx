import { useState } from 'react'
import { Alert, Box, ToggleButton, Typography } from '@mui/material'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline'
import { useOutletContext, useParams, useSearchParams, useLocation } from 'react-router-dom'
import { CompactToggleGroup } from '../../../components/CompactToggleGroup'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import { EmptyState } from '../../../components/EmptyState'
import { ManageMenu } from '../../../components/ManageMenu'
import { ManageScreenHeader } from '../../../components/ManageScreenHeader'
import { MessageRecipientTable } from '../../../components/MessageRecipientTable'
import { PageCounters } from '../../../components/PageCounters'
import { BadgeChip } from '../../../components/RecordCard'
import { ServerPager } from '../../../components/ServerPager'
import { ViewTabsRow } from '../../../components/ViewTabsRow'
import { MESSAGE_PAGE_SIZE, useDeleteMessage, useMessage, useMessageRecipients } from '../../../api/messageApi'
import type { RecipientStatus } from '../../../api/messageApi'
import { useAfterSave } from '../../../hooks/useReturnTo'
import { useUrlPage } from '../../../hooks/useUrlPage'
import { errorDetail } from '../../../utils/errorDetail'
import { formatInstantDateTime } from '../../../utils/formatInstantDate'
import { AUDIENCE_TONES } from './messageFormat'

type DetailTab = 'message' | 'readby'

const LIST_PATH = '/manage/communication'
const cardSx = { border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper', boxShadow: 0 } as const

function statusFrom(value: string | null): RecipientStatus {
  return value === 'read' || value === 'unread' ? value : 'all'
}

// docs/specs/161-communication.md (Message page) and docs/standards/page-anatomy.md: a message opens as its own page. Back alone on top (through
// `returnTo`, so the list comes back with its filters and page), a title row with the subject, the audience chip and "Sent By", ONE filled Manage
// Message menu (Delete Message), the figure cards Reached, Read and Not Read, then the tabs Message (the full text, plain) and Read By (a server-paged
// table of the recipient players). The tab (`?tab=`), the status filter (`?status=`) and the page (`?page=`) live in the address.
export default function MessageDetailPage() {
  const { clubId } = useOutletContext<{ clubId?: string }>()
  const { messageId } = useParams<{ messageId: string }>()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const [page, setPage] = useUrlPage()
  const afterDelete = useAfterSave(LIST_PATH)
  const tab: DetailTab = params.get('tab') === 'readby' ? 'readby' : 'message'
  const status = statusFrom(params.get('status'))

  const messageQuery = useMessage(clubId, messageId ?? null)
  const recipients = useMessageRecipients(clubId, tab === 'readby' ? messageId : undefined, { status, page, size: MESSAGE_PAGE_SIZE })
  const remove = useDeleteMessage(clubId ?? '')
  const [confirming, setConfirming] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  if (!clubId) return <EmptyState title="Not authorized" description="No club is associated with your account." />
  // A deleted message is gone for the refetch the delete triggers; the page is already on its way back to the list.
  if (remove.isSuccess || messageQuery.isPending) return null
  const message = messageQuery.data
  if (messageQuery.isError || !message) {
    return <EmptyState title="Couldn't load this message" description="This message is no longer available, or something went wrong loading it." />
  }

  const notRead = Math.max(message.recipientCount - message.readCount, 0)

  // Changes the query values in place (replace, so Back leaves the page, not each switch). Any change of tab or status starts at the first page.
  const update = (changes: { tab?: DetailTab; status?: RecipientStatus }) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (changes.tab) {
          if (changes.tab === 'readby') next.set('tab', 'readby')
          else next.delete('tab')
        }
        if (changes.status) {
          if (changes.status === 'all') next.delete('status')
          else next.set('status', changes.status)
        }
        next.delete('page')
        return next
      },
      { replace: true },
    )

  const tabTo = (value: DetailTab) => {
    const next = new URLSearchParams(params)
    next.delete('page')
    if (value === 'readby') next.set('tab', 'readby')
    else next.delete('tab')
    return { pathname: location.pathname, search: `?${next.toString()}` }
  }

  const confirmDelete = () => {
    remove.mutate(message.id, {
      onSuccess: () => {
        setConfirming(false)
        afterDelete({ state: { notice: 'Message deleted' } })
      },
      onError: (error) => {
        setConfirming(false)
        setDeleteError(errorDetail(error, 'This message could not be deleted. Please try again.'))
      },
    })
  }

  const manageMenu = message.canDelete ? (
    <ManageMenu
      label="Manage Message"
      testId="manage-message"
      fixedWidth
      groups={[
        {
          id: 'message',
          heading: 'Message',
          items: [
            {
              id: 'delete',
              title: 'Delete Message',
              description: 'Remove it from every inbox.',
              icon: <DeleteOutlineIcon fontSize="small" />,
              tone: 'error',
              onClick: () => setConfirming(true),
            },
          ],
        },
      ]}
    />
  ) : undefined

  const readByActive = tab === 'readby'
  const data = recipients.data
  const rows = data?.content ?? []

  const toolbar = (
    <Box sx={{ display: 'flex', alignItems: 'center', minHeight: 36 }}>
      <CompactToggleGroup<RecipientStatus> value={status} onChange={(next) => update({ status: next })} ariaLabel="Show recipients" toolbar>
        <ToggleButton value="all" aria-label="All">
          All
        </ToggleButton>
        <ToggleButton value="read" aria-label="Read">
          Read
        </ToggleButton>
        <ToggleButton value="unread" aria-label="Unread">
          Unread
        </ToggleButton>
      </CompactToggleGroup>
    </Box>
  )

  const emptyText = status === 'read' ? 'Nobody has read this message yet.' : status === 'unread' ? 'Everyone has read this message.' : 'This message reached nobody.'
  const empty = (
    <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: 'center' }} data-testid="message-recipients-empty">
      {emptyText}
    </Typography>
  )

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, md: 2 } }}>
      <ManageScreenHeader
        title={message.subject}
        backTo={LIST_PATH}
        backLabel="Back to Communication"
        titleAdornment={<BadgeChip entry={{ label: message.audienceLabel, tone: AUDIENCE_TONES[message.audienceType] }} />}
        subtitle={`Sent By ${message.sentByName}, ${formatInstantDateTime(message.sentAt)}`}
        action={manageMenu}
      />

      {deleteError && (
        <Alert severity="error" onClose={() => setDeleteError(null)}>
          {deleteError}
        </Alert>
      )}

      <PageCounters
        density="compact"
        items={[
          {
            id: 'reached',
            testId: 'message-figure-reached',
            value: String(message.recipientCount),
            label: 'Reached',
            onSelect: () => update({ status: 'all' }),
            active: readByActive && status === 'all',
          },
          {
            id: 'read',
            testId: 'message-figure-read',
            value: String(message.readCount),
            label: 'Read',
            onSelect: () => update({ tab: 'readby', status: 'read' }),
            active: readByActive && status === 'read',
          },
          {
            id: 'not-read',
            testId: 'message-figure-not-read',
            value: String(notRead),
            label: 'Not Read',
            onSelect: () => update({ tab: 'readby', status: 'unread' }),
            active: readByActive && status === 'unread',
          },
        ]}
      />

      <ViewTabsRow
        aria-label="Message views"
        value={tab}
        replace
        tabs={[
          { value: 'message', label: 'Message', to: tabTo('message') },
          { value: 'readby', label: 'Read By', to: tabTo('readby') },
        ]}
      />

      {tab === 'message' && (
        <Box sx={{ ...cardSx, p: { xs: 1.5, sm: 2 } }}>
          {/* Plain text only: shown as typed with line breaks kept, never as HTML or Markdown, never turned into links. */}
          <Typography variant="body1" data-testid="message-body" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {message.body}
          </Typography>
        </Box>
      )}

      {tab === 'readby' && (
        <>
          {recipients.isError ? (
            <EmptyState title="Couldn't load who read this" description="Something went wrong loading the recipients. Please try again." />
          ) : recipients.isPending ? (
            <Box sx={{ ...cardSx, minHeight: 120 }} aria-busy="true" />
          ) : (
            <MessageRecipientTable recipients={rows} toolbar={toolbar} empty={empty} />
          )}
          {data && (
            <ServerPager page={data.number} totalPages={data.totalPages} totalElements={data.totalElements} size={data.size} onPageChange={setPage} />
          )}
          <Typography variant="caption" color="text.secondary" data-testid="message-read-note">
            A message counts as read when someone with access to the player opens it.
          </Typography>
        </>
      )}

      <ConfirmDialog
        open={confirming}
        title="Delete this message?"
        description="It disappears from every inbox, including those who already read it."
        destructive
        confirmLabel="Delete Message"
        pendingLabel="Deleting…"
        pending={remove.isPending}
        onClose={() => setConfirming(false)}
        onConfirm={confirmDelete}
      />
    </Box>
  )
}
