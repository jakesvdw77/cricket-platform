import { Box, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Typography, useMediaQuery } from '@mui/material'
import { useTheme } from '@mui/material/styles'
import { BadgeChip } from '../../../components/RecordCard'
import { Button } from '../../../components/Button'
import { useMessage } from '../../../api/messageApi'
import type { MessageSummary } from '../../../api/messageApi'
import { formatInstantDateTime } from '../../../utils/formatInstantDate'
import { AUDIENCE_TONES } from './messageFormat'

export interface MessageDialogProps {
  clubId: string
  // The message to show, or null while closed.
  messageId: string | null
  // The row from the list when it is on the current page, so the header shows at once; the body always comes from the server.
  summary?: MessageSummary
  onClose: () => void
  onDelete: (message: MessageSummary) => void
}

// docs/specs/161-communication.md: the full message in a dialog (full screen on a phone). The body is plain text: shown exactly as typed with
// line breaks kept, never as HTML or Markdown, and never turned into links.
export function MessageDialog({ clubId, messageId, summary, onClose, onDelete }: MessageDialogProps) {
  const theme = useTheme()
  const phone = useMediaQuery(theme.breakpoints.down('sm'), { noSsr: true })
  const detail = useMessage(clubId, messageId)
  const message = detail.data ?? summary
  return (
    <Dialog open={Boolean(messageId)} onClose={onClose} fullWidth maxWidth="sm" fullScreen={phone} aria-labelledby="message-dialog-title">
      <DialogTitle id="message-dialog-title" sx={{ overflowWrap: 'anywhere' }}>
        {message?.subject ?? 'Message'}
      </DialogTitle>
      <DialogContent dividers>
        {!message && detail.isError && <Typography variant="body2">This message is no longer available.</Typography>}
        {!message && !detail.isError && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
            <CircularProgress size={24} aria-label="Loading message" />
          </Box>
        )}
        {message && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
              <BadgeChip entry={{ label: message.audienceLabel, tone: AUDIENCE_TONES[message.audienceType] }} />
              <Typography variant="body2" color="text.secondary">
                {`${formatInstantDateTime(message.sentAt)} by ${message.sentByName}`}
              </Typography>
            </Box>
            <Typography variant="body2" color="text.secondary">
              {`Read by ${message.readCount} of ${message.recipientCount}`}
            </Typography>
            {detail.data ? (
              <Typography variant="body1" data-testid="message-body" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                {detail.data.body}
              </Typography>
            ) : detail.isError ? (
              <Typography variant="body2" color="error.main">
                The message text could not be loaded.
              </Typography>
            ) : (
              <CircularProgress size={20} aria-label="Loading message text" />
            )}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        {message?.canDelete && (
          <Button size="compact" variant="ghost" onClick={() => onDelete(message)} sx={{ color: 'error.main', mr: 'auto' }}>
            Delete
          </Button>
        )}
        <Button size="compact" onClick={onClose}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  )
}
