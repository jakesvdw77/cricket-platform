import type { ReactNode } from 'react'
import { Box, Chip, Link as MuiLink, Typography } from '@mui/material'
import { lighten } from '@mui/material/styles'
import type { Theme } from '@mui/material/styles'
import { Link as RouterLink } from 'react-router-dom'
import { badgeSx } from '../RecordCard'
import { ToolbarCard } from '../ToolbarCard'
import { AUDIENCE_TONES } from '../../pages/manage/communication/messageFormat'
import { formatInstantDateTime } from '../../utils/formatInstantDate'
import { zebraTint } from '../../utils/zebraTint'
import type { MessageSummary } from '../../api/messageApi'

export interface MessageTableProps {
  messages: MessageSummary[]
  // The address that opens a message's page, already carrying returnTo.
  viewTo: (message: MessageSummary) => string
  // The row's ONE actions button (the page's MessageRowMenu kebab), at the right end; it never navigates the row.
  rowActions?: (message: MessageSummary) => ReactNode
  // docs/standards/page-anatomy.md section 3: the page's filter bar. Given, the table renders ONE card: this toolbar, a hairline, then the
  // header and rows. Omitted, the table is its own bordered card.
  toolbar?: ReactNode
  // With a toolbar and no rows: this message replaces the table inside the same card, so the toolbar never remounts.
  empty?: ReactNode
}

// Desktop: Subject (the snippet muted under it), Audience, Sent, Sent By, Read By and the button. A phone keeps Subject (the audience chip
// moves under it) and the button.
const COLUMNS = {
  xs: 'minmax(0, 1fr) 44px',
  sm: 'minmax(220px, 2.4fr) 150px 150px minmax(120px, 1.2fr) 90px 44px',
}

const gridSx = {
  display: 'grid',
  gridTemplateColumns: COLUMNS,
  alignItems: 'center',
  columnGap: { xs: 0.75, sm: 1.5 },
  px: 1.5,
} as const

const desktopOnly = { display: { xs: 'none', sm: 'block' } } as const
// Marks those cells for assistive tooling and tests (jsdom does not evaluate responsive CSS).
const DESKTOP_ONLY = { 'data-desktop-only': 'true' } as const

// clip, not hidden: it rounds the corners without becoming a scroll container, so the sticky header still sticks
const cardSx = { border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper', boxShadow: 0, overflow: 'clip' } as const

const hoverTint = (theme: Theme) => lighten(theme.palette.primary.main, 0.86)

const textCellSx = { minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const

function MessageRow({ message, viewTo, actions }: { message: MessageSummary; viewTo: string; actions?: ReactNode }) {
  const chipSx = { ...badgeSx(AUDIENCE_TONES[message.audienceType]), height: 22, fontSize: '0.75rem' }
  return (
    <Box
      role="row"
      data-testid="message-row"
      sx={{
        ...gridSx,
        position: 'relative',
        minHeight: { xs: 56, sm: 52 },
        py: 0.5,
        // the header row is tinted, so the first data row is white and the second tinted (page-anatomy section 6)
        '&:nth-of-type(even)': { bgcolor: zebraTint },
        '&:hover': { bgcolor: hoverTint },
        '&:focus-within': { outline: (theme: Theme) => `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
      }}
    >
      <Box role="cell" sx={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.25 }}>
        <Typography variant="body2" fontWeight={600} noWrap component="div">
          {/* Stretched link over the whole row: the row is position: relative, so a click anywhere on it opens the message; the row's
              button sits above it and never navigates. No chevron (page-anatomy section 6). */}
          <MuiLink component={RouterLink} to={viewTo} color="inherit" underline="none" sx={{ '&::after': { content: '""', position: 'absolute', inset: 0 } }}>
            {message.subject}
          </MuiLink>
        </Typography>
        {message.snippet && (
          <Typography variant="caption" color="text.secondary" noWrap component="div" sx={{ display: { xs: 'none', sm: 'block' } }} {...DESKTOP_ONLY}>
            {message.snippet}
          </Typography>
        )}
        {/* On a phone the audience chip sits under the subject (the Audience column is dropped) */}
        <Box sx={{ display: { xs: 'block', sm: 'none' } }}>
          <Chip size="small" label={message.audienceLabel} sx={{ ...chipSx, height: 20, fontSize: '0.6875rem' }} data-testid="message-audience-badge" />
        </Box>
      </Box>
      <Box role="cell" sx={{ ...desktopOnly, minWidth: 0 }} {...DESKTOP_ONLY}>
        <Chip size="small" label={message.audienceLabel} sx={chipSx} data-testid="message-audience-badge-desktop" />
      </Box>
      <Typography component="div" role="cell" variant="body2" sx={{ ...textCellSx, ...desktopOnly }} {...DESKTOP_ONLY}>
        {formatInstantDateTime(message.sentAt)}
      </Typography>
      <Typography component="div" role="cell" variant="body2" sx={{ ...textCellSx, ...desktopOnly }} {...DESKTOP_ONLY}>
        {message.sentByName}
      </Typography>
      <Typography
        component="div"
        role="cell"
        variant="body2"
        sx={{ ...textCellSx, ...desktopOnly, fontVariantNumeric: 'tabular-nums' }}
        {...DESKTOP_ONLY}
      >
        {`${message.readCount} of ${message.recipientCount}`}
      </Typography>
      <Box role="cell" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', color: 'primary.main' }}>
        {actions}
      </Box>
    </Box>
  )
}

// docs/specs/161-communication.md: the list view of the Communication page, the shape of FieldTable and TeamTable. One flat card (hairline,
// no shadow) whose toolbar, when given, is its top row; a tinted header row that sticks to the top of the scrolling page, a white first row
// then tinted rows; the whole row opens the message, no chevron, and the row's one kebab sits above that link and never navigates.
export function MessageTable({ messages, viewTo, rowActions, toolbar, empty }: MessageTableProps) {
  const table = (
    <Box role="table" aria-label="Messages" sx={toolbar ? undefined : cardSx}>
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
        <Box role="columnheader">Subject</Box>
        <Box role="columnheader" sx={desktopOnly} {...DESKTOP_ONLY}>Audience</Box>
        <Box role="columnheader" sx={desktopOnly} {...DESKTOP_ONLY}>Sent</Box>
        <Box role="columnheader" sx={desktopOnly} {...DESKTOP_ONLY}>Sent By</Box>
        <Box role="columnheader" sx={desktopOnly} {...DESKTOP_ONLY}>Read By</Box>
        <Box role="columnheader" aria-label="Actions" />
      </Box>
      <Box role="rowgroup">
        {messages.map((message) => (
          <MessageRow key={message.id} message={message} viewTo={viewTo(message)} actions={rowActions?.(message)} />
        ))}
      </Box>
    </Box>
  )
  if (toolbar) {
    return (
      <Box data-testid="messages-fused-card" sx={cardSx}>
        <ToolbarCard fused>{toolbar}</ToolbarCard>
        {messages.length === 0 && empty ? empty : table}
      </Box>
    )
  }
  return table
}
