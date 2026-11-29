import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ServerPager } from './ServerPager'

// docs/specs/161-communication.md: the Previous / Next pager under a server-paged list. The page is 0-based and owned by the caller.
function renderPager(props: Partial<React.ComponentProps<typeof ServerPager>> = {}) {
  const onPageChange = vi.fn()
  render(<ServerPager page={0} totalPages={3} totalElements={45} size={20} onPageChange={onPageChange} {...props} />)
  return onPageChange
}

describe('ServerPager', () => {
  it('shows the row range and the page number', () => {
    renderPager({ page: 1 })
    expect(screen.getByText('21 to 40 of 45')).toBeInTheDocument()
    expect(screen.getByText('Page 2 of 3')).toBeInTheDocument()
  })

  it('caps the last range at the total', () => {
    renderPager({ page: 2 })
    expect(screen.getByText('41 to 45 of 45')).toBeInTheDocument()
  })

  it('disables Previous on the first page and reports the next page', async () => {
    const onPageChange = renderPager({ page: 0 })
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(onPageChange).toHaveBeenCalledWith(1)
  })

  it('disables Next on the last page and reports the previous page', async () => {
    const onPageChange = renderPager({ page: 2 })
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }))
    expect(onPageChange).toHaveBeenCalledWith(1)
  })

  it('treats a single page as both ends', () => {
    renderPager({ totalPages: 1, totalElements: 5 })
    expect(screen.getByText('1 to 5 of 5')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('renders nothing for an empty list', () => {
    renderPager({ totalElements: 0, totalPages: 0 })
    expect(screen.queryByTestId('server-pager')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
