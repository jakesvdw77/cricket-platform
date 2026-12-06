import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import api from './axiosConfig'
import { consentKeys, isConsentRequired, useAcceptConsent, useConsent } from './consentApi'
import type { ConsentDocument, ConsentStatus } from './consentApi'
import { httpError } from '../test/accountTestUtils'
import type { ApiMock } from '../test/accountTestUtils'

vi.mock('./axiosConfig', () => ({ default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }))

// docs/specs/168: the server decides "required"; the UI follows it and never traps a person on an error.
const http = api as unknown as ApiMock
const document: ConsentDocument = { key: 'terms', version: '2026-12', title: 'Terms', bodyMarkdown: 'Hello', checkboxes: [{ id: 'terms', label: 'I agree' }] }

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  return { client, wrapper }
}

describe('consentApi', () => {
  beforeEach(() => {
    http.get.mockReset()
    http.post.mockReset()
  })
  afterEach(() => vi.restoreAllMocks())

  describe('isConsentRequired', () => {
    it('is true only when the server says required and sent a document', () => {
      expect(isConsentRequired({ personKnown: true, required: true, document })).toBe(true)
      expect(isConsentRequired({ personKnown: true, required: true, document: null })).toBe(false)
      expect(isConsentRequired({ personKnown: true, required: false, document })).toBe(false)
      expect(isConsentRequired(undefined)).toBe(false)
    })
  })

  describe('useConsent', () => {
    it('reads the status from /me/consent', async () => {
      http.get.mockResolvedValue({ data: { personKnown: true, required: true, document } })
      const { wrapper } = setup()
      const { result } = renderHook(() => useConsent(), { wrapper })
      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(http.get).toHaveBeenCalledWith('/me/consent')
      expect(isConsentRequired(result.current.data)).toBe(true)
    })

    it('does not cache a no-person answer: the next mount reads again', async () => {
      http.get.mockResolvedValueOnce({ data: { personKnown: false, required: false, document: null } }).mockResolvedValue({ data: { personKnown: true, required: true, document } })
      const { wrapper } = setup()
      const first = renderHook(() => useConsent(), { wrapper })
      await waitFor(() => expect(first.result.current.isSuccess).toBe(true))
      first.unmount()
      const second = renderHook(() => useConsent(), { wrapper })
      await waitFor(() => expect(isConsentRequired(second.result.current.data)).toBe(true))
      expect(http.get).toHaveBeenCalledTimes(2)
    })

    it('keeps a known-person answer for the session', async () => {
      http.get.mockResolvedValue({ data: { personKnown: true, required: false, document: null } })
      const { wrapper } = setup()
      const first = renderHook(() => useConsent(), { wrapper })
      await waitFor(() => expect(first.result.current.isSuccess).toBe(true))
      first.unmount()
      const second = renderHook(() => useConsent(), { wrapper })
      await waitFor(() => expect(second.result.current.isSuccess).toBe(true))
      expect(http.get).toHaveBeenCalledTimes(1)
    })

    it('does not retry a 4xx, and logs a warning', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      http.get.mockRejectedValue(httpError(403))
      const { wrapper } = setup()
      const { result } = renderHook(() => useConsent(), { wrapper })
      await waitFor(() => expect(result.current.isError).toBe(true))
      expect(http.get).toHaveBeenCalledTimes(1)
      expect(warn).toHaveBeenCalled()
      expect(isConsentRequired(result.current.data)).toBe(false)
    })

    it('retries a 5xx once', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      http.get.mockRejectedValue(httpError(503))
      const { wrapper } = setup()
      const { result } = renderHook(() => useConsent(), { wrapper })
      await waitFor(() => expect(result.current.isError).toBe(true))
      expect(http.get).toHaveBeenCalledTimes(2)
    })

    it('does not fetch while disabled', () => {
      const { wrapper } = setup()
      renderHook(() => useConsent(false), { wrapper })
      expect(http.get).not.toHaveBeenCalled()
    })
  })

  describe('useAcceptConsent', () => {
    it('posts the acceptance and caches "not required" so the gate never asks again', async () => {
      http.post.mockResolvedValue({ data: { version: '2026-12', acceptedAt: '2026-12-06T10:00:00Z' } })
      const { client, wrapper } = setup()
      client.setQueryData<ConsentStatus>(consentKeys.all, { personKnown: true, required: true, document })
      const { result } = renderHook(() => useAcceptConsent(), { wrapper })
      await act(async () => {
        await result.current.mutateAsync({ version: '2026-12', termsAccepted: true, nameVisibilityAccepted: true })
      })
      expect(http.post).toHaveBeenCalledWith('/me/consent', { version: '2026-12', termsAccepted: true, nameVisibilityAccepted: true })
      expect(client.getQueryData(consentKeys.all)).toEqual({ personKnown: true, required: false, document: null })
    })

    it('leaves the cache alone when the post fails, and does not retry', async () => {
      http.post.mockRejectedValue(httpError(500))
      const { client, wrapper } = setup()
      client.setQueryData<ConsentStatus>(consentKeys.all, { personKnown: true, required: true, document })
      const { result } = renderHook(() => useAcceptConsent(), { wrapper })
      await act(async () => {
        await result.current.mutateAsync({ version: '2026-12', termsAccepted: true, nameVisibilityAccepted: true }).catch(() => undefined)
      })
      expect(http.post).toHaveBeenCalledTimes(1)
      expect((client.getQueryData(consentKeys.all) as ConsentStatus).required).toBe(true)
    })
  })
})
