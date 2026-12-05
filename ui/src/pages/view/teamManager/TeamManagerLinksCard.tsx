import { Box, TextField, Typography } from '@mui/material'
import { isAxiosError } from 'axios'
import { useState } from 'react'
import { Button } from '../../../components/Button'
import { HUB, darkFieldSx, hubGoldButton, hubOutlineButton } from '../myPlayers/hubStyle'
import { TeamManagerCard } from './TeamManagerCard'

// docs/specs/164 rule 20: the one edit a team manager has. The scoring page and the live stream are usually opened when the match
// starts, so both are set here, https only (the server checks again). A saved link shows an Open button; blank clears it.
const isHttps = (value: string) => value.trim() === '' || /^https:\/\/[^\s/]+/i.test(value.trim())

function errorText(error: unknown): string {
  if (isAxiosError(error)) {
    const message = (error.response?.data as { message?: string } | undefined)?.message
    if (message) return message
  }
  return 'The links could not be saved. Try again.'
}

// docs/specs/165: shared with the Match Scorer page, so the save mutation comes in as a prop (the team manager page passes
// useUpdateTeamManagerLinks, the scorer page useUpdateScorerLinks); both send the same two fields.
export interface LinksRequest {
  scoringUrl: string | null
  streamingUrl: string | null
}

export interface LinksSave {
  mutate: (request: LinksRequest) => void
  reset: () => void
  isPending: boolean
  isSuccess: boolean
  isError: boolean
  error: unknown
}

export interface LinksMatch {
  scoringUrl?: string | null
  streamingUrl?: string | null
}

export function TeamManagerLinksCard({ match, save }: { match: LinksMatch; save: LinksSave }) {
  const [scoring, setScoring] = useState(match.scoringUrl ?? '')
  const [streaming, setStreaming] = useState(match.streamingUrl ?? '')
  const valid = isHttps(scoring) && isHttps(streaming)
  const dirty = scoring.trim() !== (match.scoringUrl ?? '') || streaming.trim() !== (match.streamingUrl ?? '')

  const open = (url: string | null | undefined) => (url ? window.open(url, '_blank', 'noopener,noreferrer') : undefined)

  return (
    <TeamManagerCard title="Scoring And Streaming" testId="team-manager-links">
      <Box component="form" noValidate onSubmit={(e) => { e.preventDefault(); if (valid && dirty) save.mutate({ scoringUrl: scoring.trim() || null, streamingUrl: streaming.trim() || null }) }}
        sx={{ p: 2, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
        <TextField label="Scoring Link" value={scoring} onChange={(e) => { setScoring(e.target.value); save.reset() }} size="small" fullWidth sx={darkFieldSx}
          type="url" inputMode="url" autoComplete="off" error={!isHttps(scoring)} helperText={isHttps(scoring) ? 'The page where the match is scored' : 'Use a full https link'} inputProps={{ 'data-testid': 'scoring-link-input', maxLength: 1024 }} />
        <TextField label="Streaming Link" value={streaming} onChange={(e) => { setStreaming(e.target.value); save.reset() }} size="small" fullWidth sx={darkFieldSx}
          type="url" inputMode="url" autoComplete="off" error={!isHttps(streaming)} helperText={isHttps(streaming) ? 'Where the match is streamed live' : 'Use a full https link'} inputProps={{ 'data-testid': 'streaming-link-input', maxLength: 1024 }} />
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
          <Button type="submit" size="compact" disabled={!valid || !dirty || save.isPending} sx={[hubGoldButton, { minHeight: 44 }] as never}>{save.isPending ? 'Saving' : 'Save Links'}</Button>
          {match.scoringUrl && !dirty && <Button variant="secondary" size="compact" onClick={() => open(match.scoringUrl)} sx={[hubOutlineButton, { minHeight: 44 }] as never}>Open Scoring</Button>}
          {match.streamingUrl && !dirty && <Button variant="secondary" size="compact" onClick={() => open(match.streamingUrl)} sx={[hubOutlineButton, { minHeight: 44 }] as never}>Open Stream</Button>}
        </Box>
        {save.isSuccess && !dirty && <Typography role="status" data-testid="links-saved" sx={{ fontSize: 15, color: HUB.muted }}>Links saved</Typography>}
        {save.isError && <Typography role="alert" sx={{ fontSize: 15, color: HUB.sand }}>{errorText(save.error)}</Typography>}
      </Box>
    </TeamManagerCard>
  )
}
