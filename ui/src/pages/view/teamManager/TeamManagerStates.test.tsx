import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { LocationProbe } from '../../../test/LocationProbe'
import { BlockedState, EndedState, LoadFailed, NotFoundState, PageSkeleton } from './TeamManagerStates'

// docs/specs/164 rule 8: the answers a page gives instead of a content error.
describe('TeamManagerStates', () => {
  it('EndedState explains and leads back to My Matches', async () => {
    render(<MemoryRouter initialEntries={['/x']}><EndedState title="Access To This Match Has Ended" text="Access closes soon." /><LocationProbe /></MemoryRouter>)
    expect(screen.getByRole('heading', { name: 'Access To This Match Has Ended' })).toBeInTheDocument()
    expect(screen.getByText('Access closes soon.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Back To My Matches' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/account/team-manager')
  })

  it('NotFoundState and BlockedState are calm info alerts', () => {
    render(<><NotFoundState what="This squad" /><BlockedState text="Squad access is for season and league team managers" /></>)
    expect(screen.getByTestId('team-manager-missing')).toHaveTextContent('This squad is not available')
    expect(screen.getByTestId('team-manager-blocked')).toHaveTextContent('Squad access is for season and league team managers')
  })

  it('LoadFailed names what failed and retries', async () => {
    const retry = vi.fn()
    render(<LoadFailed what="the squad" onRetry={retry} />)
    expect(screen.getByText('We could not load the squad. Please try again.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('PageSkeleton is busy', () => {
    const { container } = render(<PageSkeleton />)
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument()
  })
})
