import { ThemeProvider } from '@mui/material'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { MessageTable } from './MessageTable'
import type { MessageTableProps } from './MessageTable'
import type { MessageSummary } from '../../api/messageApi'
import { baseTheme } from '../../theme'
import { zebraTint } from '../../utils/zebraTint'

function LocationProbe() {
  const location = useLocation()
  return <div>At: {location.pathname}</div>
}

const message = (overrides: Partial<MessageSummary> = {}): MessageSummary => ({
  id: 'm1',
  subject: 'Kit collection',
  audienceType: 'SECTION',
  audienceLabel: 'Section: U13',
  sentAt: '2026-11-20T08:30:00Z',
  sentByName: 'Pat Manager',
  recipientCount: 12,
  readCount: 5,
  snippet: 'Please collect kit on Friday',
  canDelete: true,
  ...overrides,
})

function renderTable(messages: MessageSummary[], props: Partial<MessageTableProps> = {}) {
  render(
    <ThemeProvider theme={baseTheme}>
      <MemoryRouter initialEntries={['/list']}>
        <Routes>
          <Route path="/list" element={<MessageTable messages={messages} viewTo={(m) => `/manage/communication/${m.id}`} {...props} />} />
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  )
}

// docs/specs/161-communication.md (manager list, List view)
describe('MessageTable', () => {
  it('has every column header and one row per message', () => {
    renderTable([message({ id: 'a' }), message({ id: 'b' })])
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Subject', 'Audience', 'Sent', 'Sent By', 'Read By', ''])
    expect(screen.getAllByTestId('message-row')).toHaveLength(2)
    expect(screen.getByRole('table', { name: 'Messages' })).toBeInTheDocument()
  })

  it('shows subject, snippet, audience, sender and Read By "n of m"', () => {
    renderTable([message()])
    const row = screen.getByTestId('message-row')
    expect(within(row).getByText('Kit collection')).toBeInTheDocument()
    expect(within(row).getByText('Please collect kit on Friday')).toBeInTheDocument()
    expect(within(row).getByTestId('message-audience-badge-desktop')).toHaveTextContent('Section: U13')
    expect(within(row).getByText('Pat Manager')).toBeInTheDocument()
    expect(within(row).getByText('5 of 12')).toBeInTheDocument()
  })

  it('has no snippet line when the server sends none', () => {
    renderTable([message({ snippet: null })])
    expect(screen.queryByText('Please collect kit on Friday')).not.toBeInTheDocument()
  })

  it('a phone keeps the subject (audience chip under it) and the button; the rest is desktop-only', () => {
    renderTable([message()])
    const headers = screen.getAllByRole('columnheader')
    expect(headers.filter((h) => h.hasAttribute('data-desktop-only')).map((h) => h.textContent)).toEqual(['Audience', 'Sent', 'Sent By', 'Read By'])
    expect(screen.getByTestId('message-audience-badge')).toHaveTextContent('Section: U13')
  })

  it('tints the second row so the first data row is white', () => {
    renderTable([message({ id: 'a' }), message({ id: 'b' }), message({ id: 'c' })])
    const rows = screen.getAllByTestId('message-row')
    const tint = zebraTint(baseTheme)
    expect(rows[1]).toHaveStyle({ backgroundColor: tint })
    expect(rows[0]).not.toHaveStyle({ backgroundColor: tint })
    expect(rows[2]).not.toHaveStyle({ backgroundColor: tint })
  })

  it('the subject is a link over a row holding the whole click area, and opens the message', async () => {
    renderTable([message({ id: 'm9' })])
    const link = screen.getByRole('link', { name: 'Kit collection' })
    expect(link).toHaveAttribute('href', '/manage/communication/m9')
    expect(screen.getByTestId('message-row')).toHaveStyle({ position: 'relative' })
    await userEvent.click(link)
    expect(await screen.findByText('At: /manage/communication/m9')).toBeInTheDocument()
  })

  it('renders the row actions in the last cell, and a click on them does not navigate', async () => {
    renderTable([message()], { rowActions: (m) => <button type="button" style={{ position: 'relative' }}>Actions {m.id}</button> })
    const cells = within(screen.getByTestId('message-row')).getAllByRole('cell')
    const button = within(cells[cells.length - 1]).getByRole('button', { name: 'Actions m1' })
    await userEvent.click(button)
    expect(screen.queryByText(/^At:/)).not.toBeInTheDocument()
  })

  it('fuses the toolbar into one card and shows the empty state inside it', () => {
    renderTable([], { toolbar: <div>Toolbar here</div>, empty: <p>No messages yet</p> })
    const card = screen.getByTestId('messages-fused-card')
    expect(within(card).getByText('Toolbar here')).toBeInTheDocument()
    expect(within(card).getByText('No messages yet')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })
})
