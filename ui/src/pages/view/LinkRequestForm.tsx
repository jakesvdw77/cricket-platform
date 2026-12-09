import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { isAxiosError } from 'axios'
import { Alert, Box, MenuItem, Skeleton, Typography } from '@mui/material'
import { Button } from '../../components/Button'
import { Input } from '../../components/Input'
import { useClubSections, useCreateLinkRequest, useMyClubs } from '../../api/meApi'
import { currentClubSlug } from '../../utils/activeProfile'
import { HUB, darkFieldSx, darkMenuProps, hubGoldButton } from './myPlayers/hubStyle'

export interface LinkRequestPrefill {
  firstName?: string
  // Only set for "I Am A Player": the surname of the signed-in account (docs/specs/169 rule 9).
  lastName?: string
  // Only the first letter is known for a player found by the match; shown as a hint, never pre-filled.
  surnameInitial?: string
  clubId?: string
  clubName?: string
  // The opaque ref of the matched player (sent as targetPlayerRef).
  targetPlayerRef?: string
}

export interface LinkRequestFormProps {
  prefill?: LinkRequestPrefill
  onSent: () => void
  // Shown (as a filled Back button) when the form was opened from somewhere to return to.
  onBack?: () => void
  // The hub's dark field look (inside the console panel).
  dark?: boolean
  // Which button was pressed on the first step, recorded with the request.
  requesterRole?: 'PARENT' | 'PLAYER'
}

// docs/specs/169 rule 10: a section is shown with its parent ("Juniors › U15"), so the structure of the club reads properly.
const sectionPath = (section: { name: string; groupLabel?: string | null }) => (section.groupLabel ? `${section.groupLabel} › ${section.name}` : section.name)

const todayIso = () => new Date().toISOString().slice(0, 10)

// docs/specs/119 Part 3: "No player found" and "Ask the club to help". It always ends in the same confirmation whether
// or not the club has such a player (the server answers identically), so the form never reveals who is on file.
export function LinkRequestForm({ prefill, onSent, onBack, dark = false, requesterRole }: LinkRequestFormProps) {
  const clubs = useMyClubs()
  const create = useCreateLinkRequest()
  const [firstName, setFirstName] = useState(prefill?.firstName ?? '')
  const [lastName, setLastName] = useState(prefill?.lastName ?? '')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [clubId, setClubId] = useState('')
  const [contactNumber, setContactNumber] = useState('')
  const [sectionId, setSectionId] = useState('')
  const [message, setMessage] = useState('')
  const [touched, setTouched] = useState(false)

  // Preselect the only club, or the club of the player we are asking about.
  useEffect(() => {
    if (clubId || !clubs.data) return
    const byId = prefill?.clubId ? clubs.data.find((club) => club.id === prefill.clubId) : undefined
    const byName = prefill?.clubName ? clubs.data.find((club) => club.name === prefill.clubName) : undefined
    const only = clubs.data.length === 1 ? clubs.data[0] : undefined
    // The club of the address the person came from (irene.cricketlegend.co.za), so they never have to pick it (docs/specs/169 rule 9).
    const slug = currentClubSlug()
    const byAddress = slug ? clubs.data.find((club) => club.slug === slug) : undefined
    const chosen = byId ?? byName ?? byAddress ?? only
    if (chosen) setClubId(chosen.id)
  }, [clubs.data, clubId, prefill?.clubName, prefill?.clubId])

  const sections = useClubSections(clubId || undefined)
  // Only the lowest level can be chosen (a person is in U15, not in Juniors): a section that has another section below it is left out.
  const allSections = sections.data ?? []
  const hasChildren = (section: { name: string; groupLabel?: string | null }) =>
    allSections.some((other) => other.groupLabel && (other.groupLabel === sectionPath(section) || other.groupLabel.startsWith(`${sectionPath(section)} › `)))
  const sectionList = allSections.filter((section) => !hasChildren(section)).sort((a, b) => sectionPath(a).localeCompare(sectionPath(b), undefined, { sensitivity: 'base', numeric: true }))
  const hasSections = Boolean(clubId) && sectionList.length > 0
  // docs/specs/169 rule 10: the section is never required ("Not sure" sends none and the club places the player), so a person who does not
  // know the club's structure is not forced to guess.
  const missing = !firstName.trim() || !lastName.trim() || !dateOfBirth || !contactNumber.trim() || !clubId
  const submit = (event: FormEvent) => {
    event.preventDefault()
    setTouched(true)
    if (missing) return
    create.mutate(
      {
        clubId,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        dateOfBirth,
        contactNumber: contactNumber.trim(),
        ...(requesterRole ? { requesterRole } : {}),
        ...(hasSections && sectionId ? { sectionId } : {}),
        ...(message.trim() ? { message: message.trim() } : {}),
        ...(prefill?.targetPlayerRef ? { targetPlayerRef: prefill.targetPlayerRef } : {}),
      },
      { onSuccess: onSent },
    )
  }

  const tooMany = isAxiosError(create.error) && create.error.response?.status === 429
  return (
    <Box component="form" noValidate onSubmit={submit} aria-label="Ask the club to link a player" data-testid="link-request-form" sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, columnGap: 1.5, rowGap: 1.5, alignItems: 'start', ...(dark ? darkFieldSx : {}) }}>
      <Input
        label="First name"
        value={firstName}
        onChange={(event) => setFirstName(event.target.value)}
        error={touched && !firstName.trim()}
        helperText={touched && !firstName.trim() ? 'Enter the player\'s first name' : undefined}
        autoComplete="off"
      />
      <Input
        label="Surname"
        value={lastName}
        onChange={(event) => setLastName(event.target.value)}
        error={touched && !lastName.trim()}
        helperText={touched && !lastName.trim() ? 'Enter the player\'s surname' : prefill?.surnameInitial ? `Starts with ${prefill.surnameInitial.toUpperCase()}` : undefined}
        autoComplete="off"
      />
      <Input
        label="Date of birth"
        type="date"
        value={dateOfBirth}
        onChange={(event) => setDateOfBirth(event.target.value)}
        error={touched && !dateOfBirth}
        helperText={touched && !dateOfBirth ? 'Enter the full date of birth' : undefined}
        inputProps={{ max: todayIso() }}
        InputLabelProps={{ shrink: true }}
      />
      <Input
        label="Contact number"
        type="tel"
        value={contactNumber}
        onChange={(event) => setContactNumber(event.target.value)}
        error={touched && !contactNumber.trim()}
        helperText={touched && !contactNumber.trim() ? 'Enter a contact number' : 'So the club can follow up with you'}
        inputProps={{ maxLength: 30 }}
        autoComplete="tel"
      />
      {clubs.isPending ? (
        <Skeleton variant="rounded" height={40} />
      ) : (
        <Input
          select
          SelectProps={dark ? { MenuProps: darkMenuProps } : undefined}
          label="Club"
          value={clubId}
          onChange={(event) => {
            setClubId(event.target.value)
            setSectionId('')
          }}
          error={touched && !clubId}
          helperText={touched && !clubId ? 'Choose the club' : clubs.isError ? 'We could not load the clubs. Please try again later.' : undefined}
        >
          {(clubs.data ?? []).map((club) => (
            <MenuItem key={club.id} value={club.id}>
              {club.name}
            </MenuItem>
          ))}
        </Input>
      )}
      {!clubId || sections.isPending || hasSections ? (
        clubId && sections.isPending ? (
          <Skeleton variant="rounded" height={40} />
        ) : (
          <Input
            select
            SelectProps={dark ? { MenuProps: darkMenuProps } : undefined}
            label="Section"
            value={sectionId}
            disabled={!clubId}
            onChange={(event) => setSectionId(event.target.value)}
            helperText={!clubId ? 'Choose a club first' : 'Not sure? Leave it and the club will place the player.'}
          >
            <MenuItem value="">Not sure</MenuItem>
            {sectionList.map((section) => (
              <MenuItem key={section.id} value={section.id}>
                {sectionPath(section)}
              </MenuItem>
            ))}
          </Input>
        )
      ) : null}
      <Input
        label="Message (optional)"
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        multiline
        sx={{ gridColumn: '1 / -1' }}
        minRows={2}
        inputProps={{ maxLength: 500 }}
        placeholder="Anything that helps the club, for example the team or coach"
      />
      {create.isError && (
        <Alert severity="error" sx={{ gridColumn: '1 / -1' }}>{tooMany ? 'You have sent too many requests. Please try again later.' : 'We could not send your request. Please try again.'}</Alert>
      )}
      <Box sx={{ gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
        <Typography variant="caption" color={dark ? undefined : 'text.secondary'} sx={{ flex: '1 1 220px', ...(dark ? { color: HUB.muted } : {}) }}>
          The club checks every request before anyone is linked.
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column-reverse', sm: 'row' }, gap: 1, width: { xs: '100%', sm: 'auto' } }}>
          {onBack && (
            <Button onClick={onBack} disabled={create.isPending} sx={{ minHeight: { xs: 44, sm: 40 } }}>
              Back
            </Button>
          )}
          <Button type="submit" disabled={create.isPending} sx={{ minHeight: { xs: 44, sm: 40 }, ...(dark ? hubGoldButton : {}) }}>
            {create.isPending ? 'Sending…' : 'Send request'}
          </Button>
        </Box>
      </Box>
    </Box>
  )
}
