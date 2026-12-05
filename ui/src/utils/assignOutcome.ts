// docs/specs/164 and 165: what the server did after an assignment, in words (as the Access screen's Add New Person says it). Shared by the
// Assign Team Manager and Assign Scorer dialogs. subject names what the person was assigned to ("Riverside U15 A", "this match").
export interface AssignOutcomeFlags {
  name: string
  accountExisted: boolean
  invitationSent: boolean
  invitationFailed: boolean
}

export function assignOutcomeMessage(result: AssignOutcomeFlags, subject: string): { severity: 'success' | 'warning'; text: string } {
  const { name } = result
  if (result.invitationFailed) {
    return { severity: 'warning', text: `${name} is now assigned to ${subject}, but the invitation email could not be sent. Remove and assign again, or ask them to use Forgot Password.` }
  }
  if (result.accountExisted) {
    return { severity: 'success', text: `${name} is now assigned to ${subject}. They already have an account and have been emailed.` }
  }
  if (result.invitationSent) {
    return { severity: 'success', text: `${name} is now assigned to ${subject}. An invitation to set a password has been emailed.` }
  }
  return { severity: 'success', text: `${name} is now assigned to ${subject}.` }
}

export function hoursText(hours: number): string {
  return hours === 1 ? '1 hour' : `${hours} hours`
}
