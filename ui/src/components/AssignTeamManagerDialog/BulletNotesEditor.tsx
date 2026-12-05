import { Autocomplete, Box, IconButton, Typography } from '@mui/material'
import AddOutlinedIcon from '@mui/icons-material/AddOutlined'
import CloseIcon from '@mui/icons-material/Close'
import { Button } from '../Button'
import { Input } from '../Input'
import { NOTES_MAX_BULLETS, NOTES_MAX_LENGTH } from '../../api/teamManagerAssignmentApi'
import type { TeamManagerRecentNote } from '../../api/teamManagerAssignmentApi'

export interface BulletNotesEditorProps {
  // One string per bullet (a row each). A new row starts empty.
  value: string[]
  onChange: (next: string[]) => void
  disabled?: boolean
  // Used in each row's accessible name.
  label?: string
  // Notes used before, already ordered by the server. Each row offers those matching what is typed (free text still works).
  suggestions?: TeamManagerRecentNote[]
}

// docs/specs/164 (rule 17): the notes a team manager reads, one bullet per row, at most 10 of 200 characters. Blank rows are dropped
// by `cleanNotes` when saving; the server checks the limits again.
export function BulletNotesEditor({ value, onChange, disabled = false, label = 'Note', suggestions = [] }: BulletNotesEditorProps) {
  const setRow = (index: number, text: string) => onChange(value.map((row, at) => (at === index ? text : row)))
  const removeRow = (index: number) => onChange(value.filter((_, at) => at !== index))
  const suggestionsFor = (index: number) => {
    const used = new Set(value.filter((_, at) => at !== index).map((row) => row.trim().toLowerCase()))
    const seen = new Set<string>()
    const open = suggestions.filter((option) => {
      const key = option.text.trim().toLowerCase()
      if (used.has(key) || seen.has(key)) return false
      seen.add(key)
      return true
    })
    // Grouping needs the groups together: this team's first, order within each group kept.
    return [...open.filter((option) => option.sameTeam), ...open.filter((option) => !option.sameTeam)]
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      {value.map((row, index) => (
        <Box key={index} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Typography component="span" aria-hidden color="text.secondary">
            •
          </Typography>
          <Autocomplete<TeamManagerRecentNote, false, true, true>
            freeSolo
            fullWidth
            disableClearable
            // A bullet already in another row is not offered again; "This Team" first, then "Used Before".
            options={suggestionsFor(index)}
            groupBy={(option) => (option.sameTeam ? 'This Team' : 'Used Before')}
            getOptionLabel={(option) => (typeof option === 'string' ? option : option.text)}
            filterOptions={(options, state) => {
              const typed = state.inputValue.trim().toLowerCase()
              return options.filter((option) => option.text.toLowerCase().includes(typed) && option.text.toLowerCase() !== typed)
            }}
            inputValue={row}
            onInputChange={(_event, text, reason) => {
              if (reason === 'input' || reason === 'reset') setRow(index, text)
            }}
            disabled={disabled}
            noOptionsText="No earlier notes match"
            ListboxProps={{ sx: { '& .MuiAutocomplete-option': { minHeight: 44 } } }}
            renderOption={(props, option) => (
              <li {...props} key={`${option.sameTeam}-${option.text}`}>
                {option.text}
              </li>
            )}
            renderInput={(params) => (
              <Input {...params} hiddenLabel label="" inputProps={{ ...params.inputProps, maxLength: NOTES_MAX_LENGTH, 'aria-label': `${label} ${index + 1}` }} />
            )}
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
