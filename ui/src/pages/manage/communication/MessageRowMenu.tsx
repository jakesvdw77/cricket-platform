import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline'
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined'
import { ManageMenu } from '../../../components/ManageMenu'
import type { ManageMenuItem } from '../../../components/ManageMenu'
import type { MessageSummary } from '../../../api/messageApi'

export interface MessageRowMenuProps {
  message: MessageSummary
  // The address of this message's page (already carrying returnTo).
  viewTo: string
  onDelete: (message: MessageSummary) => void
  testId?: string
}

// docs/standards/page-anatomy.md section 6: the ONE actions button of a card, a dense kebab. View opens the message; Delete only when the
// server says this caller may (`canDelete`), in the error colour.
export function MessageRowMenu({ message, viewTo, onDelete, testId = 'message-actions' }: MessageRowMenuProps) {
  const items: ManageMenuItem[] = [
    { id: 'view', title: 'View', icon: <VisibilityOutlinedIcon fontSize="small" />, to: viewTo },
    ...(message.canDelete
      ? [{ id: 'delete', title: 'Delete', icon: <DeleteOutlineIcon fontSize="small" />, tone: 'error' as const, onClick: () => onDelete(message) }]
      : []),
  ]
  return (
    <ManageMenu
      trigger="kebab"
      dense
      label={`Actions for ${message.subject}`}
      testId={`${testId}-${message.id}`}
      groups={[{ id: 'actions', heading: 'Actions', items }]}
    />
  )
}
