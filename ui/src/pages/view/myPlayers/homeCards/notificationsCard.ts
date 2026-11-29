import { formatInstantDate } from '../../../../utils/formatInstantDate'
import { listPath } from '../notificationPath'
import { withFromHome } from './homeTypes'
import type { HomeBuilder, NotificationsData } from './homeTypes'

// docs/specs/162 rule 5: shown when something is unread. The headline is the newest unread message among the Recent rows read for the card; when
// none of those rows is unread (an older message is), the card still shows, with a plain "N unread messages" headline.
export const notificationsCard: HomeBuilder<NotificationsData> = (data, input) => {
  if (data.unreadCount <= 0) return null
  const newest = data.recent.find((message) => !message.read)
  return {
    id: 'notifications',
    kind: 'notifications',
    tone: 'attention',
    kicker: 'Notifications',
    chip: `${data.unreadCount} unread`,
    headline: newest ? newest.subject : data.unreadCount === 1 ? '1 unread message' : `${data.unreadCount} unread messages`,
    detail: newest ? [newest.audienceLabel, formatInstantDate(newest.sentAt)].filter(Boolean).join(' · ') || undefined : undefined,
    accent: 'message',
    to: withFromHome(listPath(input.playerKey, 'recent', undefined, undefined)),
  }
}
