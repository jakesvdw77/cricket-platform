// docs/specs/171 (slice 2B): a follow link opened while signed out. The token is kept for this tab only (sessionStorage) while the visitor signs
// in or creates an account, then /post-login carries them back to /follow/:token. It is cleared as soon as the link is accepted, declined or
// found to be no longer valid, and is never written to localStorage or sent anywhere but the follow-invite endpoints.
export const PENDING_FOLLOW_KEY = 'pendingFollowToken'

export function storePendingFollowToken(token: string): void {
  try {
    window.sessionStorage.setItem(PENDING_FOLLOW_KEY, token)
  } catch {
    // Storage unavailable: the visitor opens the link again after signing in.
  }
}

export function readPendingFollowToken(): string | null {
  try {
    return window.sessionStorage.getItem(PENDING_FOLLOW_KEY)
  } catch {
    return null
  }
}

export function clearPendingFollowToken(): void {
  try {
    window.sessionStorage.removeItem(PENDING_FOLLOW_KEY)
  } catch {
    // Nothing to clear.
  }
}
