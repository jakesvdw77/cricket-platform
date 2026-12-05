import { Autocomplete, Box } from '@mui/material'
import type { TeamManagerPerson } from '../../api/teamManagerAssignmentApi'
import { Input } from '../Input'

export interface PersonPickerValue {
  email: string
  firstName: string
  lastName: string
}

export interface PersonPickerFieldsProps {
  // Club managers and people assigned before; the picker is left out when the list is empty.
  people: TeamManagerPerson[]
  value: PersonPickerValue
  onChange: (value: PersonPickerValue) => void
  disabled?: boolean
}

// docs/specs/164 rule 22 and docs/specs/165 rule 10: who to assign. A type-to-filter picker (Club Managers first, then Assigned Before) that
// fills the three fields below it, which can also be typed for a new person. A known person is NOT locked: the server links by email and
// never overwrites a name. Shared by the Assign Team Manager and Assign Scorer dialogs.
export function PersonPickerFields({ people, value, onChange, disabled = false }: PersonPickerFieldsProps) {
  return (
    <>
      {people.length > 0 && (
        <Autocomplete
          options={people}
          groupBy={(person) => (person.source === 'CLUB_MANAGER' ? 'Club Managers' : 'Assigned Before')}
          getOptionLabel={(person) => `${`${person.firstName} ${person.lastName}`.trim()} (${person.email})`}
          value={null}
          onChange={(_event, person) => {
            if (!person) return
            onChange({ email: person.email, firstName: person.firstName, lastName: person.lastName })
          }}
          disabled={disabled}
          blurOnSelect
          clearOnBlur
          noOptionsText="No one matches. Type a new person below."
          renderInput={(params) => <Input {...params} label="Find A Club Manager Or Someone Used Before" helperText="Type to search, or enter a new person below" />}
        />
      )}
      <Input label="Email" type="email" value={value.email} onChange={(event) => onChange({ ...value, email: event.target.value })} disabled={disabled} inputProps={{ maxLength: 254 }} />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
        <Input label="First Name" value={value.firstName} onChange={(event) => onChange({ ...value, firstName: event.target.value })} disabled={disabled} inputProps={{ maxLength: 100 }} />
        <Input label="Last Name" value={value.lastName} onChange={(event) => onChange({ ...value, lastName: event.target.value })} disabled={disabled} inputProps={{ maxLength: 100 }} />
      </Box>
    </>
  )
}
