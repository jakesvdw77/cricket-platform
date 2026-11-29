import { ThemeProvider } from '@mui/material'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MessageRecipientTable } from './MessageRecipientTable'
import type { MessageRecipient } from '../../api/messageApi'
import { baseTheme } from '../../theme'
import { zebraTint } from '../../utils/zebraTint'

const recipient = (overrides: Partial<MessageRecipient> = {}): MessageRecipient => ({
  playerProfileId: 'p1',
  playerName: 'Sam Smith',
  read: false,
  readAt: null,
  ...overrides,
})

function renderTable(recipients: MessageRecipient[], props: Partial<React.ComponentProps<typeof MessageRecipientTable>> = {}) {
  render(
    <ThemeProvider theme={baseTheme}>
      <MessageRecipientTable recipients={recipients} {...props} />
    </ThemeProvider>,
  )
}

// docs/specs/161-communication.md (Read By tab)
describe('MessageRecipientTable', () => {
  it('has Player and Status headers and one row per recipient', () => {
    renderTable([recipient(), recipient({ playerProfileId: 'p2', playerName: 'Alex Jones' })])
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Player', 'Status'])
    expect(screen.getAllByTestId('message-recipient-row')).toHaveLength(2)
  })

  it('says Not Read, or Read with the time', () => {
    renderTable([recipient(), recipient({ playerProfileId: 'p2', playerName: 'Alex Jones', read: true, readAt: '2026-11-20T08:30:00Z' })])
    const [unread, read] = screen.getAllByTestId('message-recipient-row')
    expect(within(unread).getAllByText('Not Read').length).toBeGreaterThan(0)
    expect(within(read).queryByText('Not Read')).not.toBeInTheDocument()
    expect(within(read).getAllByText(/^Read, /).length).toBeGreaterThan(0)
  })

  it('says plain Read when the time is unknown', () => {
    renderTable([recipient({ read: true, readAt: null })])
    expect(screen.getAllByText('Read').length).toBeGreaterThan(0)
  })

  it('keeps the status column desktop-only and shows the status under the name on a phone', () => {
    renderTable([recipient()])
    const cells = within(screen.getByTestId('message-recipient-row')).getAllByRole('cell')
    expect(cells).toHaveLength(2)
    expect(within(cells[0]).getByText('Not Read')).toBeInTheDocument()
  })

  it('tints the second row so the first data row is white', () => {
    renderTable([recipient({ playerProfileId: 'a' }), recipient({ playerProfileId: 'b' }), recipient({ playerProfileId: 'c' })])
    const rows = screen.getAllByTestId('message-recipient-row')
    const tint = zebraTint(baseTheme)
    expect(rows[1]).toHaveStyle({ backgroundColor: tint })
    expect(rows[0]).not.toHaveStyle({ backgroundColor: tint })
    expect(rows[2]).not.toHaveStyle({ backgroundColor: tint })
  })

  it('fuses the toolbar with the table and shows the empty message in the same card', () => {
    renderTable([], { toolbar: <div>Switch here</div>, empty: <p>Nobody yet</p> })
    const card = screen.getByTestId('message-recipients-fused-card')
    expect(within(card).getByText('Switch here')).toBeInTheDocument()
    expect(within(card).getByText('Nobody yet')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })
})
