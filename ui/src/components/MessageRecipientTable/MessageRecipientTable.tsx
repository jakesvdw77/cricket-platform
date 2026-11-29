import type { ReactNode } from 'react'
import { Box, Typography } from '@mui/material'
import { ToolbarCard } from '../ToolbarCard'
import { formatInstantDateTime } from '../../utils/formatInstantDate'
import { zebraTint } from '../../utils/zebraTint'
import type { MessageRecipient } from '../../api/messageApi'

export interface MessageRecipientTableProps {
  recipients: MessageRecipient[]
  // docs/standards/page-anatomy.md section 3: the flat toolbar (the All | Read | Unread switch). Given, the table renders ONE card: this
  // toolbar, a hairline, then the header and rows. Omitted, the table is its own bordered card.
  toolbar?: ReactNode
  // With no rows: this message replaces the table inside the same card, so the toolbar never remounts.
  empty?: ReactNode
}

// Desktop: Player and Status columns. A phone keeps one column: the name with the status under it.
const COLUMNS = { xs: 'minmax(0, 1fr)', sm: 'minmax(180px, 2fr) minmax(160px, 1.5fr)' }

const gridSx = {
  display: 'grid',
  gridTemplateColumns: COLUMNS,
  alignItems: 'center',
  columnGap: 1.5,
  px: 1.5,
} as const

const desktopOnly = { display: { xs: 'none', sm: 'block' } } as const
const phoneOnly = { display: { xs: 'block', sm: 'none' } } as const

// clip, not hidden: it rounds the corners without becoming a scroll container, so the sticky header still sticks
const cardSx = { border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper', boxShadow: 0, overflow: 'clip' } as const

function statusText(recipient: MessageRecipient): string {
  if (!recipient.read) return 'Not Read'
  const when = formatInstantDateTime(recipient.readAt)
  return when ? `Read, ${when}` : 'Read'
}

function RecipientRow({ recipient }: { recipient: MessageRecipient }) {
  const status = statusText(recipient)
  return (
    <Box
      role="row"
      data-testid="message-recipient-row"
      sx={{
        ...gridSx,
        minHeight: { xs: 52, sm: 44 },
        py: 0.5,
        // the header row is tinted, so the first data row is white and the second tinted (page-anatomy section 6)
        '&:nth-of-type(even)': { bgcolor: zebraTint },
      }}
    >
      <Box role="cell" sx={{ minWidth: 0 }}>
        <Typography variant="body2" fontWeight={600} noWrap component="div">
          {recipient.playerName}
        </Typography>
        <Typography variant="caption" color={recipient.read ? 'text.secondary' : 'text.disabled'} noWrap component="div" sx={phoneOnly}>
          {status}
        </Typography>
      </Box>
      <Typography
        component="div"
        role="cell"
        variant="body2"
        color={recipient.read ? 'text.primary' : 'text.secondary'}
        noWrap
        sx={desktopOnly}
      >
        {status}
      </Typography>
    </Box>
  )
}

// docs/specs/161-communication.md (Read By tab): one flat card, a tinted header that sticks, a white first row then tinted rows, one row per
// recipient player with Read (and when) or Not Read. Display only: the page owns the filter, the page of rows and the pager.
export function MessageRecipientTable({ recipients, toolbar, empty }: MessageRecipientTableProps) {
  const table = (
    <Box role="table" aria-label="Read By" sx={toolbar ? undefined : cardSx}>
      <Box
        role="row"
        sx={{
          ...gridSx,
          position: 'sticky',
          top: 0,
          zIndex: 1,
          height: { xs: 36, sm: 40 },
          bgcolor: zebraTint,
          borderBottom: 1,
          borderColor: 'divider',
          fontSize: { xs: '0.6875rem', sm: '0.75rem' },
          fontWeight: 700,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
          color: 'text.secondary',
        }}
      >
        <Box role="columnheader">Player</Box>
        <Box role="columnheader" sx={desktopOnly}>
          Status
        </Box>
      </Box>
      <Box role="rowgroup">
        {recipients.map((recipient) => (
          <RecipientRow key={recipient.playerProfileId} recipient={recipient} />
        ))}
      </Box>
    </Box>
  )
  if (toolbar) {
    return (
      <Box data-testid="message-recipients-fused-card" sx={cardSx}>
        <ToolbarCard fused>{toolbar}</ToolbarCard>
        {recipients.length === 0 && empty ? empty : table}
      </Box>
    )
  }
  return table
}
