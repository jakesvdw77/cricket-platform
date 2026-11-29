import { describe, expect, it } from 'vitest'
import { emptyInput, message } from '../../../../test/homeFixtures'
import { notificationsCard } from './notificationsCard'

// docs/specs/162 rule 5: shown when something is unread; the newest unread subject, audience and date, opening Notifications, Recent.
describe('notificationsCard', () => {
  it('is hidden when nothing is unread', () => {
    expect(notificationsCard({ unreadCount: 0, recent: [message()] }, emptyInput())).toBeNull()
  })

  it('still shows with a plain headline when the unread messages are not among the Recent rows it read', () => {
    expect(notificationsCard({ unreadCount: 3, recent: [message({ read: true })] }, emptyInput())).toMatchObject({ chip: '3 unread', headline: '3 unread messages', detail: undefined })
    expect(notificationsCard({ unreadCount: 1, recent: [] }, emptyInput())?.headline).toBe('1 unread message')
  })

  it('shows the count, the first unread subject, the audience and date, and opens Recent from Home', () => {
    const card = notificationsCard({ unreadCount: 3, recent: [message({ id: 'old', read: true, subject: 'Old news' }), message({ subject: 'Nets moved to Thursday' })] }, emptyInput())
    expect(card).toMatchObject({ id: 'notifications', tone: 'attention', chip: '3 unread', headline: 'Nets moved to Thursday', detail: 'Under 14 · 5 Nov 2026' })
    expect(card?.to).toBe('/account/players/k1/notifications/recent?from=home')
    expect(card?.action).toBeUndefined()
  })
})
