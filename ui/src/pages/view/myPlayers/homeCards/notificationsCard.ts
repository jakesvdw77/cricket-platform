import { formatInstantDate } from '../../../../utils/formatInstantDate'
import { listPath } from '../notificationPath'
import { withFromHome } from './homeTypes'
import type { HomeBuilder, NotificationsData } from './homeTypes'

// docs/specs/162 rule 5: shown when something is unread; the headline is the newest unread message in the Recent list (none there, no card).
export const notificationsCard: HomeBuilder<NotificationsData> = (data, input) => {
  if (data.unreadCount <= 0) return null
  const newest = data.recent.find((message) => !message.read)
  if (!newest) return null
  return {
    id: 'notifications',
    kind: 'notifications',
    tone: 'attention',
    kicker: 'Notifications',
    chip: `${data.unreadCount} unread`,
    headline: newest.subject,
    detail: [newest.audienceLabel, formatInstantDate(newest.sentAt)].filter(Boolean).join(' · ') || undefined,
    accent: 'message',
    to: withFromHome(listPath(input.playerKey, 'recent', undefined, undefined)),
  }
}
