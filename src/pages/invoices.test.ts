import { describe, expect, it } from 'vitest'
import { ApiError } from '../api/client'
import { canDeleteInvoice, cancelFailure, cancellationState, fiscalizedToday, invoiceName } from './invoices'

describe('canDeleteInvoice', () => {
  it('allows only a failed invoice whose error is not retryable', () => {
    expect(canDeleteInvoice({ status: 'failed', error: { retryable: false } })).toBe(true)
  })
  it('refuses a retryable failure or one without a stated reason', () => {
    expect(canDeleteInvoice({ status: 'failed', error: { retryable: true } })).toBe(false)
    expect(canDeleteInvoice({ status: 'failed', error: { message: 'x' } })).toBe(false)
    expect(canDeleteInvoice({ status: 'failed', error: null })).toBe(false)
  })
  it('never allows a fiscalized or pending invoice', () => {
    expect(canDeleteInvoice({ status: 'fiscalized', error: null })).toBe(false)
    expect(canDeleteInvoice({ status: 'pending', error: { retryable: false } })).toBe(false)
  })
})

const linked = (status: 'pending' | 'fiscalized' | 'failed') => ({ id: '01m7', invoice_number: status === 'fiscalized' ? 'A-B-46' : null, status })

describe('invoiceName', () => {
  it('names a cancellation by the invoice it cancels, never by its internal id', () => {
    expect(invoiceName({ external_id: 'nexo-cancel:01m7', source_number: null, cancels: linked('fiscalized') })).toBe('Cancellation of A-B-46')
    expect(invoiceName({ external_id: 'nexo-cancel:01m7', source_number: null, cancels: null })).toBe('Cancellation')
  })
  it('uses the number in Xero, and the external ID the client chose', () => {
    expect(invoiceName({ external_id: 'xero:0a1b', source_number: 'INV-0035', cancels: null })).toBe('INV-0035')
    expect(invoiceName({ external_id: 'xero:0a1b', source_number: null, cancels: null })).toBe('xero:0a1b')
    expect(invoiceName({ external_id: 'ORD-1', source_number: 'F-9', cancels: null })).toBe('ORD-1')
  })
})

describe('cancellationState', () => {
  it('is cancelled only once the cancellation is signed', () => {
    expect(cancellationState({ cancelled_by: null })).toBe('none')
    expect(cancellationState({ cancelled_by: linked('pending') })).toBe('unfinished')
    expect(cancellationState({ cancelled_by: linked('failed') })).toBe('unfinished')
    expect(cancellationState({ cancelled_by: linked('fiscalized') })).toBe('cancelled')
  })
})

describe('fiscalizedToday', () => {
  it('compares the days of Vanuatu (UTC+11), not those of the browser or UTC', () => {
    // 29 Dec 13:30 UTC is already 30 Dec in Vanuatu.
    expect(fiscalizedToday({ fiscalized_at: '2026-12-29T13:30:00Z' }, new Date('2026-12-30T02:00:00Z'))).toBe(true)
    expect(fiscalizedToday({ fiscalized_at: '2026-12-29T12:30:00Z' }, new Date('2026-12-29T13:30:00Z'))).toBe(false)
    expect(fiscalizedToday({ fiscalized_at: null })).toBe(false)
  })
})

describe('cancelFailure', () => {
  const failed = (status: number, error: object) => new ApiError(status, `Request failed (${status})`, {}, { data: { error } })

  it('says why the API refused it', () => {
    const f = cancelFailure(new ApiError(409, 'A-B-46 has a refund (A-B-41): cancel that refund first.'))
    expect(f).toEqual({ tone: 'warning', title: 'The invoice was not cancelled.', text: 'A-B-46 has a refund (A-B-41): cancel that refund first.', inDoubt: false })
  })
  it('calls it unfinished, not failed, when it may have been signed', () => {
    const f = cancelFailure(failed(503, { message: 'TaxCore did not answer', retryable: true }))
    expect(f.title).toBe('The cancellation is not finished.')
    expect(f.text).toBe('TaxCore did not answer. Wait a moment and try again: it is never signed twice.')
    // A cut connection or a proxy error leaves the same doubt.
    expect(cancelFailure(new TypeError('Failed to fetch')).title).toBe('The cancellation is not finished.')
    expect(cancelFailure(new ApiError(504, 'Request failed (504)')).title).toBe('The cancellation is not finished.')
  })
  it('never denies it while an attempt may still be signed', () => {
    const sending = new ApiError(409, 'This invoice is already being sent to TaxCore.')
    for (const f of [cancelFailure(sending), cancelFailure(sending, true), cancelFailure(new ApiError(429, 'Too Many Attempts.'), true)]) {
      expect(f.title).toBe('The cancellation is not finished.')
      expect(f.inDoubt).toBe(true)
    }
    expect(cancelFailure(new ApiError(429, 'Too Many Attempts.')).title).toBe('The invoice was not cancelled.')
    // A final answer of TaxCore settles the doubt.
    expect(cancelFailure(failed(422, { message: 'Invalid buyer', retryable: false }), true).inDoubt).toBe(false)
  })
  it('says nothing was signed when TaxCore rejects it or it was never sent', () => {
    expect(cancelFailure(failed(422, { message: 'Invalid buyer', retryable: false }))).toEqual({
      tone: 'danger', title: 'TaxCore rejected the cancellation.', text: 'Invalid buyer. Nothing was signed: the invoice is not cancelled.', inDoubt: false,
    })
    expect(cancelFailure(failed(422, { code: 'certificate_unavailable', message: 'No certificate', retryable: false })).title).toBe('The cancellation was not sent to TaxCore.')
  })
})
