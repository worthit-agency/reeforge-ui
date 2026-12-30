import { ApiError, errorMessage } from '../api/client'
import { asSentence, taxCoreRejection } from '../api/taxcore'
import type { Invoice } from '../api/types'

/** external_id nexo-bk gives a cancellation (InvoiceCancellation::EXTERNAL_PREFIX): internal, never shown. */
export const CANCELLATION_PREFIX = 'nexo-cancel:'

/**
 * Same rule as nexo-bk: only an invoice TaxCore rejected for good was never signed.
 * Fiscalized, pending and retryable failures may be (or become) signed, so they are never deleted.
 */
export function canDeleteInvoice(invoice: Pick<Invoice, 'status' | 'error'>): boolean {
  return invoice.status === 'failed' && invoice.error?.retryable === false
}

/** How the lists call an invoice: its external ID, or what it cancels. */
export function invoiceName(invoice: Pick<Invoice, 'external_id' | 'cancels'>): string {
  if (invoice.cancels?.invoice_number) return `Cancellation of ${invoice.cancels.invoice_number}`
  return invoice.external_id.startsWith(CANCELLATION_PREFIX) ? 'Cancellation' : invoice.external_id
}

/** An invoice is cancelled only once its cancellation is signed; until then it can be tried again. */
export function cancellationState(invoice: Pick<Invoice, 'cancelled_by'>): 'none' | 'unfinished' | 'cancelled' {
  if (!invoice.cancelled_by) return 'none'
  return invoice.cancelled_by.status === 'fiscalized' ? 'cancelled' : 'unfinished'
}

const vanuatuDay = (date: Date) => date.toLocaleDateString('en-CA', { timeZone: 'Pacific/Efate' })

/** Whether it was signed today in Vanuatu, wherever the browser is. */
export function fiscalizedToday(invoice: Pick<Invoice, 'fiscalized_at'>, now = new Date()): boolean {
  return !!invoice.fiscalized_at && vanuatuDay(new Date(invoice.fiscalized_at)) === vanuatuDay(now)
}

/** Why a cancellation did not go through, and what is true now. */
export function cancelFailure(error: unknown): { tone: 'warning' | 'danger'; title: string; text: string } {
  const rejection = taxCoreRejection(error)

  // No answer from us or from TaxCore: it may be signed, and repeating it is safe.
  if (rejection?.retryable || !(error instanceof ApiError) || error.status >= 500) {
    return {
      tone: 'warning',
      title: 'The cancellation is not finished.',
      text: `${rejection ? `${asSentence(rejection.message)} ` : ''}Try again: it is never signed twice.`,
    }
  }
  if (rejection) {
    return {
      tone: 'danger',
      title: rejection.notSent ? 'The cancellation was not sent to TaxCore.' : 'TaxCore rejected the cancellation.',
      text: `${asSentence(rejection.message)} Nothing was signed: the invoice is not cancelled.`,
    }
  }
  return { tone: error.status === 409 ? 'warning' : 'danger', title: 'The invoice was not cancelled.', text: errorMessage(error) }
}
