import { ApiError, errorMessage } from '../api/client'
import { asSentence, taxCoreRejection } from '../api/taxcore'
import type { Invoice } from '../api/types'

/** external_id nexo-bk gives a cancellation (InvoiceCancellation::EXTERNAL_PREFIX): internal, never shown. */
export const CANCELLATION_PREFIX = 'nexo-cancel:'

export const isFromXero = (invoice: Pick<Invoice, 'external_id'>) => invoice.external_id.startsWith('xero:')

/**
 * Same rule as nexo-bk: only an invoice TaxCore rejected for good was never signed.
 * Fiscalized, pending and retryable failures may be (or become) signed, so they are never deleted.
 */
export function canDeleteInvoice(invoice: Pick<Invoice, 'status' | 'error'>): boolean {
  return invoice.status === 'failed' && invoice.error?.retryable === false
}

/** How the lists call an invoice: what it cancels, its number in Xero (its external ID there is a long internal code), or its external ID. */
export function invoiceName(invoice: Pick<Invoice, 'external_id' | 'source_number' | 'cancels'>): string {
  if (invoice.cancels?.invoice_number) return `Cancellation of ${invoice.cancels.invoice_number}`
  if (invoice.external_id.startsWith(CANCELLATION_PREFIX)) return 'Cancellation'
  return (isFromXero(invoice) && invoice.source_number) || invoice.external_id
}

/** An invoice is cancelled only once its cancellation is signed; until then it can be tried again. */
export function cancellationState(invoice: Pick<Invoice, 'cancelled_by'>): 'none' | 'unfinished' | 'cancelled' {
  if (!invoice.cancelled_by) return 'none'
  return invoice.cancelled_by.status === 'fiscalized' ? 'cancelled' : 'unfinished'
}

/** YYYY-MM-DD in Vanuatu, wherever the browser is. */
export const vanuatuDay = (date: Date) => date.toLocaleDateString('en-CA', { timeZone: 'Pacific/Efate' })

/** Whether it was signed today in Vanuatu, wherever the browser is. */
export function fiscalizedToday(invoice: Pick<Invoice, 'fiscalized_at'>, now = new Date()): boolean {
  return !!invoice.fiscalized_at && vanuatuDay(new Date(invoice.fiscalized_at)) === vanuatuDay(now)
}

/** nexo-bk refuses (409) a second request while the first is still with TaxCore. */
const isBeingSent = (error: ApiError) => error.status === 409 && error.message.includes('already being sent')

export interface CancelFailure {
  tone: 'warning' | 'danger'
  title: string
  text: string
  /** True while it is not known whether TaxCore signed it. */
  inDoubt: boolean
}

/**
 * Why a cancellation did not go through, and what is true now. `wasInDoubt`: an earlier attempt may
 * have been signed, so a refusal of this one proves nothing; only an answer of TaxCore settles it
 * (nexo-bk marks it retryable while an earlier attempt may be signed).
 */
export function cancelFailure(error: unknown, wasInDoubt = false): CancelFailure {
  const rejection = taxCoreRejection(error)

  if (rejection && !rejection.retryable) {
    return {
      tone: 'danger',
      title: rejection.notSent ? 'The cancellation was not sent to TaxCore.' : 'TaxCore rejected the cancellation.',
      text: `${asSentence(rejection.message)} Nothing was signed: the invoice is not cancelled.`,
      inDoubt: false,
    }
  }
  const refused = error instanceof ApiError && error.status < 500 && !rejection
  if (refused && !wasInDoubt && !isBeingSent(error)) {
    return { tone: error.status === 409 ? 'warning' : 'danger', title: 'The invoice was not cancelled.', text: errorMessage(error), inDoubt: false }
  }
  const reason = rejection?.message ?? (refused ? errorMessage(error) : '')
  return {
    tone: 'warning',
    title: 'The cancellation is not finished.',
    text: `${reason ? `${asSentence(reason)} ` : ''}Wait a moment and try again: it is never signed twice.`,
    inDoubt: true,
  }
}
