import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PersonPickerFields } from './PersonPickerFields'
import type { PersonPickerFieldsProps, PersonPickerValue } from './PersonPickerFields'

// docs/specs/164 rule 22 and docs/specs/165 rule 10: the shared who-to-assign fields.
const meta: Meta<typeof PersonPickerFields> = {
  title: 'Components/PersonPickerFields',
  component: PersonPickerFields,
  args: {
    people: [
      { firstName: 'Cathy', lastName: 'Club', email: 'cathy@club.example', source: 'CLUB_MANAGER' },
      { firstName: 'Ann', lastName: 'Lee', email: 'ann@standin.example', source: 'USED_BEFORE' },
    ],
    value: { email: '', firstName: '', lastName: '' },
    onChange: () => undefined,
  },
  render: (args) => <Controlled {...args} />,
}
export default meta

function Controlled(args: PersonPickerFieldsProps) {
  const [value, setValue] = useState<PersonPickerValue>(args.value)
  return <PersonPickerFields {...args} value={value} onChange={setValue} />
}

type Story = StoryObj<typeof PersonPickerFields>

export const Default: Story = {}
export const NobodyPickedBefore: Story = { args: { people: [] } }
