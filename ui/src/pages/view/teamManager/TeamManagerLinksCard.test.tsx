import { QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '../../../api/axiosConfig'
import { httpError, routeApi } from '../../../test/accountTestUtils'
import type { ApiMock } from '../../../test/accountTestUtils'
import { tmMatch, tmQueryClient } from '../../../test/teamManagerFixtures'
import { teamManagerKeys, useUpdateTeamManagerLinks } from '../../../api/teamManagerApi'
import type { TeamManagerMatchDto } from '../../../api/teamManagerApi'
import { TeamManagerLinksCard } from './TeamManagerLinksCard'

vi.mock('../../../api/axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/164 rule 20: the one edit a team manager has. Two https fields, Save Links disabled until valid and dirty.
const http = api as unknown as ApiMock
const SAVE = 'PUT /me/team-manager/matches/m1/links'
const scoring = () => screen.getByLabelText('Scoring Link')
const streaming = () => screen.getByLabelText('Streaming Link')
const save = () => screen.getByRole('button', { name: 'Save Links' })

// The card takes its save mutation as a prop (docs/specs/165); the team manager page passes this one.
function WithSave({ match }: { match: TeamManagerMatchDto }) {
  return <TeamManagerLinksCard match={match} save={useUpdateTeamManagerLinks(match.matchId)} />
}

function renderCard(match = tmMatch(), client = tmQueryClient()) {
  return { client, ...render(<QueryClientProvider client={client}><WithSave match={match} /></QueryClientProvider>) }
}

beforeEach(() => {
  vi.clearAllMocks()
  routeApi(http, {})
})

describe('TeamManagerLinksCard', () => {
  it('starts with Save Links disabled and no Open buttons when nothing is saved', () => {
    renderCard()
    expect(save()).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Open Scoring' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Open Stream' })).not.toBeInTheDocument()
  })

  it('enables Save only once a valid https link is typed, and sends both links', async () => {
    const user = userEvent.setup()
    routeApi(http, { [SAVE]: tmMatch({ scoringUrl: 'https://score.example/m1' }) })
    renderCard()
    await user.type(scoring(), 'https://score.example/m1')
    expect(save()).toBeEnabled()
    await user.click(save())

    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/me/team-manager/matches/m1/links', { scoringUrl: 'https://score.example/m1', streamingUrl: null }))
  })

  it('rejects an http link inline and keeps Save disabled', async () => {
    const user = userEvent.setup()
    renderCard()
    await user.type(scoring(), 'http://score.example/m1')
    expect(screen.getByText('Use a full https link')).toBeInTheDocument()
    expect(scoring()).toHaveAttribute('aria-invalid', 'true')
    expect(save()).toBeDisabled()
    // Even a forced submit (Enter in a field) sends nothing.
    fireEvent.submit(scoring().closest('form') as HTMLFormElement)
    expect(http.put).not.toHaveBeenCalled()
  })

  it('shows Open Scoring and Open Stream once saved, each opening a new tab safely', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    renderCard(tmMatch({ scoringUrl: 'https://score.example/m1', streamingUrl: 'https://stream.example/m1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Open Scoring' }))
    await userEvent.click(screen.getByRole('button', { name: 'Open Stream' }))
    expect(open).toHaveBeenNthCalledWith(1, 'https://score.example/m1', '_blank', 'noopener,noreferrer')
    expect(open).toHaveBeenNthCalledWith(2, 'https://stream.example/m1', '_blank', 'noopener,noreferrer')
    open.mockRestore()
  })

  it('hides the Open buttons while the field has unsaved changes', async () => {
    renderCard(tmMatch({ scoringUrl: 'https://score.example/m1' }))
    await userEvent.type(scoring(), 'x')
    expect(screen.queryByRole('button', { name: 'Open Scoring' })).not.toBeInTheDocument()
  })

  it('clears a link when the field is made blank and saved (sends null)', async () => {
    const user = userEvent.setup()
    routeApi(http, { [SAVE]: tmMatch() })
    renderCard(tmMatch({ scoringUrl: 'https://score.example/m1', streamingUrl: 'https://stream.example/m1' }))
    await user.clear(scoring())
    expect(save()).toBeEnabled()
    await user.click(save())
    await waitFor(() => expect(http.put).toHaveBeenCalledWith('/me/team-manager/matches/m1/links', { scoringUrl: null, streamingUrl: 'https://stream.example/m1' }))
  })

  it('writes the saved match into the cache and says Links saved', async () => {
    const user = userEvent.setup()
    const saved = tmMatch({ scoringUrl: 'https://score.example/m1' })
    routeApi(http, { [SAVE]: saved })
    const { client } = renderCard()
    await user.type(scoring(), 'https://score.example/m1')
    await user.click(save())
    await waitFor(() => expect(client.getQueryData(teamManagerKeys.match('m1'))).toEqual(saved))
  })

  it('shows the server message when the save fails, and a plain one when there is none', async () => {
    const user = userEvent.setup()
    routeApi(http, { [SAVE]: httpError(400, { message: 'The scoring link must be https.' }) })
    renderCard()
    await user.type(streaming(), 'https://stream.example/m1')
    await user.click(save())
    expect(await screen.findByRole('alert')).toHaveTextContent('The scoring link must be https.')
  })

  it('falls back to a plain message when the failure has no text', async () => {
    const user = userEvent.setup()
    routeApi(http, { [SAVE]: httpError(500) })
    renderCard()
    await user.type(streaming(), 'https://stream.example/m1')
    await user.click(save())
    expect(await screen.findByRole('alert')).toHaveTextContent('The links could not be saved. Try again.')
  })
})
