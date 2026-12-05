import { Box, IconButton, Typography } from '@mui/material'
import AddOutlinedIcon from '@mui/icons-material/AddOutlined'
import CloseIcon from '@mui/icons-material/Close'
import { Button } from '../Button'
import { Input } from '../Input'
import { NOTES_MAX_BULLETS, NOTES_MAX_LENGTH } from '../../api/teamManagerAssignmentApi'

export interface BulletNotesEditorProps {
  // One string per bullet (a row each). A new row starts empty.
  value: string[]
  onChange: (next: string[]) => void
  disabled?: boolean
  // Used in each row's accessible name.
  label?: string
}

// docs/specs/164 (rule 17): the notes a team manager reads, one bullet per row, at most 10 of 200 characters. Blank rows are dropped
// by `cleanNotes` when saving; the server checks the limits again.
export function BulletNotesEditor({ value, onChange, disabled = false, label = 'Note' }: BulletNotesEditorProps) {
  const setRow = (index: number, text: string) => onChange(value.map((row, at) => (at === index ? text : row)))
  const removeRow = (index: number) => onChange(value.filter((_, at) => at !== index))
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      {value.map((row, index) => (
        <Box key={index} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Typography component="span" aria-hidden color="text.secondary">
            •
          </Typography>
          <Input
            hiddenLabel
            label=""
            value={row}
            onChange={(event) => setRow(index, event.target.value)}
            disabled={disabled}
            inputProps={{ maxLength: NOTES_MAX_LENGTH, 'aria-label': `${label} ${index + 1}` }}
          />
          <IconButton size="small" aria-label={`Remove ${label.toLowerCase()} ${index + 1}`} onClick={() => removeRow(index)} disabled={disabled} sx={{ flex: 'none' }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
      ))}
      <Box>
        <Button size="compact" variant="secondary" startIcon={<AddOutlinedIcon />} onClick={() => onChange([...value, ''])} disabled={disabled || value.length >= NOTES_MAX_BULLETS}>
          Add Bullet
        </Button>
      </Box>
    </Box>
  )
}

// The bullets to send: trimmed, blank rows dropped.
export function cleanNotes(rows: string[]): string[] {
  return rows.map((row) => row.trim()).filter((row) => row !== '')
}
