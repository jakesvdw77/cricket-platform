import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import api from './axiosConfig'

// docs/specs/168: the platform terms, waiver and name-visibility consent. The server decides `required` (the setting is
// backend only); the UI follows it. The read is asked once per session and cached, except a "no person yet" answer.
export interface ConsentCheckbox {
  id: string
  label: string
}

export interface ConsentDocument {
  key: string
  version: string
  title: string
  bodyMarkdown: string
  checkboxes: ConsentCheckbox[]
}

export interface ConsentStatus {
  // False when the caller has no Person yet (required is then false too); that answer must not be cached.
  personKnown: boolean
  required: boolean
  document: ConsentDocument | null
}

export interface AcceptConsentRequest {
  version: string
  termsAccepted: true
  nameVisibilityAccepted: true
}

export interface ConsentAcceptance {
  version: string
  acceptedAt: string
}

export const consentKeys = { all: ['me', 'consent'] as const }

export async function fetchConsent(): Promise<ConsentStatus> {
  try {
    const { data } = await api.get<ConsentStatus>('/me/consent')
    return data
  } catch (error) {
    // A failed read must never lock a person out: callers treat an error as "not required".
    console.warn('Could not read the consent status; continuing without it.', error)
    throw error
  }
}

export async function acceptConsent(body: AcceptConsentRequest): Promise<ConsentAcceptance> {
  const { data } = await api.post<ConsentAcceptance>('/me/consent', body)
  return data
}

export function useConsent(enabled = true) {
  return useQuery({
    queryKey: consentKeys.all,
    queryFn: fetchConsent,
    enabled,
    staleTime: (query) => (query.state.data?.personKnown === false ? 0 : Infinity),
    gcTime: Infinity,
    refetchOnWindowFocus: false,
    // One retry for a network or 5xx failure, none for a 4xx.
    retry: (count, error) => !(isAxiosError(error) && error.response && error.response.status < 500) && count < 1,
  })
}

// True only when the server said so; loading and error both count as not required.
export function isConsentRequired(data: ConsentStatus | undefined): boolean {
  return Boolean(data?.required && data.document)
}

export function useAcceptConsent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: acceptConsent,
    retry: false,
    onSuccess: () => {
      queryClient.setQueryData<ConsentStatus>(consentKeys.all, { personKnown: true, required: false, document: null })
    },
  })
}
